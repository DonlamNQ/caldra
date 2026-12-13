import Stripe from 'stripe'
import type { SupabaseClient } from '@supabase/supabase-js'
import { PLAN_PRICES, TRIAL_DAYS, euros } from './legal'
import { sendTrialEndingEmail } from './brevo'

// Outils Stripe partagés (checkout, portail, webhook, cron) : client, plans,
// origine sûre des redirections et rappel de fin d'essai gratuit.

export function stripeClient(): Stripe {
  return new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2026-03-25.dahlia' })
}

export type PaidPlan = 'pro' | 'max'

export function priceIdFor(plan: PaidPlan): string | undefined {
  return plan === 'pro'
    ? process.env.STRIPE_PRO_PRICE_ID
    : (process.env.STRIPE_MAX_PRICE_ID ?? process.env.STRIPE_SENTINEL_PRICE_ID ?? process.env.STRIPE_TEAM_PRICE_ID)
}

export function planForPrice(priceId: string | undefined | null): PaidPlan | null {
  if (!priceId) return null
  if (priceId === process.env.STRIPE_PRO_PRICE_ID) return 'pro'
  if (priceId === (process.env.STRIPE_MAX_PRICE_ID ?? process.env.STRIPE_SENTINEL_PRICE_ID)) return 'max'
  return null
}

export const LIVE_STATUSES = new Set(['active', 'trialing', 'past_due', 'unpaid', 'incomplete', 'paused'])

/** Abonnement encore en cours pour ce client Stripe (le plus récent), sinon null. */
export async function liveSubscription(stripe: Stripe, customerId: string): Promise<Stripe.Subscription | null> {
  const subs = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 20 })
  return subs.data.find(s => LIVE_STATUSES.has(s.status)) ?? null
}

/**
 * Origine des adresses de retour Stripe. Jamais l'en-tête Origin tel quel : seules
 * les adresses de Caldra (et localhost en développement) sont acceptées.
 */
export function safeOrigin(req: Request): string {
  const fallback = process.env.NEXT_PUBLIC_APP_URL || 'https://getcaldra.com'
  const raw = req.headers.get('origin')
  if (!raw) return fallback
  try {
    const u = new URL(raw)
    const host = u.hostname.toLowerCase()
    const ok = (u.protocol === 'https:' && (host === 'getcaldra.com' || host === 'www.getcaldra.com'))
      || (process.env.NODE_ENV !== 'production' && (host === 'localhost' || host === '127.0.0.1'))
    return ok ? u.origin : fallback
  } catch {
    return fallback
  }
}

/**
 * Texte affiché au-dessus du bouton de paiement Stripe : rappelle que la commande
 * entraîne une obligation de paiement (Code de la consommation, art. L221-14), le
 * prix, l'essai gratuit, le renouvellement et la résiliation.
 */
export function checkoutNotice(plan: PaidPlan, withTrial: boolean): string {
  const p = PLAN_PRICES[plan]
  const start = withTrial
    ? `Commande avec obligation de paiement : ${TRIAL_DAYS} jours d’essai gratuit, puis ${euros(p.monthly)} par mois prélevés automatiquement à la fin de l’essai.`
    : `Commande avec obligation de paiement : ${euros(p.monthly)} par mois prélevés automatiquement.`
  return `${start} Abonnement mensuel sans engagement, résiliable à tout moment depuis Caldra (menu Abonnement). Droit de rétractation de 14 jours dans les conditions des CGV (getcaldra.com/cgv). TVA non applicable, art. 293 B du CGI.`
}

/**
 * Rappel avant la fin de l'essai gratuit, une seule fois par abonnement (repère
 * stocké dans les métadonnées Stripe). Appelé par le webhook trial_will_end s'il
 * est activé, et chaque jour par le cron daily-nudges.
 */
export async function notifyTrialEnding(stripe: Stripe, service: SupabaseClient, sub: Stripe.Subscription): Promise<boolean> {
  if (sub.status !== 'trialing' || !sub.trial_end) return false
  if (sub.metadata?.caldra_trial_reminder === '1') return false
  if (sub.cancel_at_period_end || sub.cancel_at) return false // déjà résilié : aucun prélèvement à venir

  const { data: profile } = await service
    .from('user_profiles').select('user_id').eq('stripe_customer_id', String(sub.customer)).maybeSingle()
  if (!profile?.user_id) return false
  const { data } = await service.auth.admin.getUserById(profile.user_id)
  const user = data?.user
  if (!user?.email) return false

  const price = sub.items.data[0]?.price
  const plan = planForPrice(price?.id) ?? 'pro'
  const amount = price?.unit_amount != null ? euros(price.unit_amount / 100) : euros(PLAN_PRICES[plan].monthly)
  const discounted = Array.isArray((sub as any).discounts) && (sub as any).discounts.length > 0
  const ok = await sendTrialEndingEmail({
    email: user.email,
    name: (user.user_metadata as any)?.first_name ?? null,
    planName: PLAN_PRICES[plan].name,
    amount: discounted ? `${amount} avant ta remise` : amount,
    chargeDate: new Date(sub.trial_end * 1000),
  })
  if (ok) {
    await stripe.subscriptions.update(sub.id, { metadata: { ...(sub.metadata ?? {}), caldra_trial_reminder: '1' } })
  }
  return ok
}

/** Cron : rappelle les essais qui se terminent dans les 3 prochains jours. */
export async function remindEndingTrials(service: SupabaseClient): Promise<number> {
  if (!process.env.STRIPE_SECRET_KEY) return 0
  const stripe = stripeClient()
  const now = Math.floor(Date.now() / 1000)
  const horizon = now + 3 * 86400
  let sent = 0
  let startingAfter: string | undefined
  for (let page = 0; page < 10; page++) {
    const res = await stripe.subscriptions.list({ status: 'trialing', limit: 100, ...(startingAfter ? { starting_after: startingAfter } : {}) })
    for (const sub of res.data) {
      if (!sub.trial_end || sub.trial_end <= now || sub.trial_end > horizon) continue
      if (await notifyTrialEnding(stripe, service, sub).catch(() => false)) sent++
    }
    if (!res.has_more || !res.data.length) break
    startingAfter = res.data[res.data.length - 1].id
  }
  return sent
}

/** Fin de la période en cours (fin d'essai ou de mois payé), en secondes Unix. */
export function periodEnd(sub: Stripe.Subscription): number | null {
  if (sub.status === 'trialing' && sub.trial_end) return sub.trial_end
  return sub.cancel_at ?? (sub.items.data[0] as any)?.current_period_end ?? null
}

export type CancelOutcome = { endsAt: number | null; immediate: boolean; already: boolean }

/**
 * Résiliation demandée par l'abonné (art. L215-1-1 du Code de la consommation).
 * Essai ou abonnement à jour : fin à l'échéance, sans autre prélèvement, l'accès
 * reste ouvert jusque-là. Impayé ou incomplet : arrêt immédiat et factures
 * ouvertes annulées, pour qu'aucune relance de paiement ne parte ensuite.
 * L'email de confirmation part du webhook (customer.subscription.updated/deleted).
 */
export async function scheduleCancellation(stripe: Stripe, sub: Stripe.Subscription, source: 'app' | 'form'): Promise<CancelOutcome> {
  if (sub.cancel_at_period_end || sub.cancel_at) {
    return { endsAt: periodEnd(sub), immediate: false, already: true }
  }
  if (sub.status === 'trialing' || sub.status === 'active') {
    const updated = await stripe.subscriptions.update(sub.id, {
      cancel_at_period_end: true,
      cancellation_details: { comment: `caldra_cancel_${source}` },
    })
    return { endsAt: periodEnd(updated), immediate: false, already: false }
  }
  await stripe.subscriptions.cancel(sub.id, {
    invoice_now: false,
    prorate: false,
    cancellation_details: { comment: `caldra_cancel_${source}` },
  })
  const open = await stripe.invoices.list({ subscription: sub.id, status: 'open', limit: 10 })
  for (const inv of open.data) {
    if (inv.id) await stripe.invoices.voidInvoice(inv.id).catch(() => null)
  }
  return { endsAt: null, immediate: true, already: false }
}
