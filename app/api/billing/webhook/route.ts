import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import Stripe from 'stripe'
import { stripeClient, planForPrice, notifyTrialEnding, periodEnd } from '@/lib/billing'
import { PLAN_PRICES, euros } from '@/lib/legal'
import { sendSubscriptionConfirmationEmail, sendSubscriptionCanceledEmail } from '@/lib/brevo'

export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function contactFor(service: SupabaseClient, userId: string): Promise<{ email: string; name: string | null } | null> {
  const { data } = await service.auth.admin.getUserById(userId)
  const u = data?.user
  if (!u?.email) return null
  return { email: u.email, name: ((u.user_metadata as any)?.first_name as string) ?? null }
}

async function profileByCustomer(service: SupabaseClient, customerId: string) {
  const { data } = await service.from('user_profiles').select('user_id').eq('stripe_customer_id', customerId).maybeSingle()
  return data
}

function planName(sub: Stripe.Subscription): string {
  const plan = planForPrice(sub.items.data[0]?.price.id) ?? 'pro'
  return PLAN_PRICES[plan].name
}

export async function POST(req: Request) {
  const stripe = stripeClient()

  const service = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const rawBody  = await req.text()
  const headersList = await headers()
  const signature = headersList.get('stripe-signature') as string

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const userId = session.metadata?.user_id
    // 'sentinel' = ancien nom du plan Max — normalisé pour compat des sessions en vol.
    const rawPlan = session.metadata?.plan
    const plan = rawPlan === 'sentinel' ? 'max' : (rawPlan as 'pro' | 'max' | undefined)

    if (userId && UUID_RE.test(userId) && plan && ['pro', 'max'].includes(plan)) {
      await service
        .from('user_profiles')
        .upsert(
          {
            user_id: userId,
            plan,
            // Checkout démarre toujours par un essai 7j → accès accordé.
            subscription_status: 'trialing',
            stripe_customer_id: session.customer as string,
            stripe_subscription_id: session.subscription as string,
          },
          { onConflict: 'user_id' }
        )

      // Confirmation du contrat sur support durable (art. L221-13), avec le
      // formulaire de rétractation. Best effort : n'empêche jamais l'accusé à Stripe.
      try {
        const contact = await contactFor(service, userId)
        if (contact && session.subscription) {
          const sub = await stripe.subscriptions.retrieve(String(session.subscription))
          const price = sub.items.data[0]?.price
          await sendSubscriptionConfirmationEmail({
            email: contact.email,
            name: contact.name,
            planName: planName(sub),
            amount: price?.unit_amount != null ? euros(price.unit_amount / 100) : euros(PLAN_PRICES[plan].monthly),
            trialEnd: sub.trial_end ? new Date(sub.trial_end * 1000) : null,
            subscribedAt: new Date((sub.start_date ?? Math.floor(Date.now() / 1000)) * 1000),
            discounted: Array.isArray((sub as any).discounts) && (sub as any).discounts.length > 0,
          })
        }
      } catch (e) {
        console.error('[webhook] confirmation abonnement', (e as Error)?.message)
      }
    }
  }

  if (event.type === 'customer.subscription.updated') {
    const sub = event.data.object as Stripe.Subscription
    const plan = planForPrice(sub.items.data[0]?.price.id) ?? 'pro'
    const profile = await profileByCustomer(service, sub.customer as string)

    if (profile) {
      await service
        .from('user_profiles')
        .update({ plan, subscription_status: sub.status, stripe_subscription_id: sub.id })
        .eq('user_id', profile.user_id)

      // Résiliation programmée à l'instant (bouton « Résilier mon abonnement ») :
      // confirmation écrite avec la date de fin d'accès (art. L215-1-1).
      const prev = (event.data.previous_attributes ?? {}) as Partial<Stripe.Subscription>
      const nowScheduled = !!(sub.cancel_at_period_end || sub.cancel_at)
      const wasScheduled = ('cancel_at_period_end' in prev ? !!prev.cancel_at_period_end : !!sub.cancel_at_period_end)
        || ('cancel_at' in prev ? !!prev.cancel_at : !!sub.cancel_at)
      if (nowScheduled && !wasScheduled) {
        const contact = await contactFor(service, profile.user_id).catch(() => null)
        const end = periodEnd(sub)
        const until = end ? new Date(end * 1000) : null
        if (contact) {
          await sendSubscriptionCanceledEmail({ email: contact.email, name: contact.name, planName: planName(sub), accessUntil: until }).catch(() => false)
        }
      }
    }
  }

  if (event.type === 'customer.subscription.trial_will_end') {
    const sub = event.data.object as Stripe.Subscription
    await notifyTrialEnding(stripe, service, sub).catch(e => { console.error('[webhook] rappel essai', e?.message); return false })
  }

  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object as Stripe.Subscription
    const profile = await profileByCustomer(service, sub.customer as string)

    if (profile) {
      // Abonnement résilié → on coupe l'accès (le gate renverra au checkout).
      // On laisse `plan` tel quel (la contrainte interdit NULL) ; c'est
      // subscription_status qui décide de l'accès.
      await service
        .from('user_profiles')
        .update({ subscription_status: 'canceled', stripe_subscription_id: null })
        .eq('user_id', profile.user_id)

      // Résiliation immédiate demandée par le client (sans passage par une fin de
      // période programmée, déjà confirmée plus haut) : confirmation écrite.
      // Suppression de compte : l'email de suppression suffit, pas de second message.
      const requested = sub.cancellation_details?.reason === 'cancellation_requested'
      const accountDeleted = sub.cancellation_details?.comment === 'caldra_account_deleted'
      if (requested && !accountDeleted && !sub.cancel_at_period_end) {
        const contact = await contactFor(service, profile.user_id).catch(() => null)
        if (contact) {
          await sendSubscriptionCanceledEmail({ email: contact.email, name: contact.name, planName: planName(sub), accessUntil: null }).catch(() => false)
        }
      }
    }
  }

  return NextResponse.json({ received: true })
}
