import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'
import { cookies } from 'next/headers'
import { stripeClient, priceIdFor, planForPrice, liveSubscription, safeOrigin, checkoutNotice, type PaidPlan } from '@/lib/billing'
import { TRIAL_DAYS, LEGAL } from '@/lib/legal'

export const dynamic = 'force-dynamic'

async function getUser() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(s) { try { s.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) } catch {} },
      },
    }
  )
  return supabase.auth.getUser()
}

function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

// Récupère (ou crée) le customer Stripe lié au user, et le mémorise en base.
async function ensureCustomer(stripe: Stripe, service: ReturnType<typeof serviceClient>, userId: string, email: string | undefined) {
  const { data: profile } = await service
    .from('user_profiles')
    .select('stripe_customer_id')
    .eq('user_id', userId)
    .single()

  let customerId = profile?.stripe_customer_id
  if (!customerId) {
    const customer = await stripe.customers.create({ email, metadata: { user_id: userId } })
    customerId = customer.id
    await service
      .from('user_profiles')
      .upsert({ user_id: userId, stripe_customer_id: customerId }, { onConflict: 'user_id' })
  }
  return customerId as string
}

function normalizePlan(raw: unknown): PaidPlan | null {
  const p = raw === 'sentinel' ? 'max' : raw
  return p === 'pro' || p === 'max' ? p : null
}

// Preuve du consentement (CGV acceptées, accès immédiat demandé pendant le délai de
// rétractation, art. L221-25), gardée sur l'abonnement Stripe avec les factures.
type Consent = { source: 'signup' | 'pricing' | 'app'; at: string; version: string }

function consentMeta(c: Consent): Record<string, string> {
  return { cgv_version: c.version, cgv_accepted_at: c.at, immediate_start: 'requested', consent_source: c.source }
}

function checkoutParams(customerId: string, priceId: string, plan: PaidPlan, userId: string, origin: string, cancelPath: string, consent: Consent): Stripe.Checkout.SessionCreateParams {
  return {
    customer: customerId,
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    subscription_data: { trial_period_days: TRIAL_DAYS, metadata: { user_id: userId, plan, ...consentMeta(consent) } },
    payment_method_collection: 'always',
    billing_address_collection: 'required',
    allow_promotion_codes: true,
    locale: 'fr',
    custom_text: { submit: { message: checkoutNotice(plan, true) } },
    success_url: `${origin}/billing?success=1`,
    cancel_url: `${origin}${cancelPath}`,
    metadata: { user_id: userId, plan },
  }
}

// ── POST : appelé en fetch depuis le dashboard (abonnement ou changement de plan) ──
// Retourne { url } pour redirection côté client, ou { switched: true } quand un
// abonnement existant a simplement changé de plan.
export async function POST(req: NextRequest) {
  const { data: { user } } = await getUser()
  if (!user) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const plan = normalizePlan(body?.plan)
  if (!plan) return NextResponse.json({ error: 'Plan inconnu.' }, { status: 400 })
  const priceId = priceIdFor(plan)
  if (!priceId) return NextResponse.json({ error: 'Plan indisponible pour le moment.' }, { status: 400 })

  try {
    const stripe = stripeClient()
    const service = serviceClient()
    const customerId = await ensureCustomer(stripe, service, user.id, user.email ?? undefined)

    // Déjà abonné : on change le plan de l'abonnement existant (jamais un second
    // abonnement, ni un second essai). Le changement est immédiat, la différence
    // est calculée au prorata sur la prochaine facture.
    const live = await liveSubscription(stripe, customerId)
    if (live) {
      const item = live.items.data[0]
      if (planForPrice(item?.price.id) === plan) return NextResponse.json({ switched: true, unchanged: true })
      await stripe.subscriptions.update(live.id, {
        items: [{ id: item.id, price: priceId }],
        proration_behavior: 'create_prorations',
        metadata: { ...(live.metadata ?? {}), plan },
      })
      return NextResponse.json({ switched: true })
    }

    if (body?.consent !== true) {
      return NextResponse.json({ error: 'Coche la case pour accepter les CGV et demander l’accès immédiat au service.' }, { status: 400 })
    }
    const session = await stripe.checkout.sessions.create(
      checkoutParams(customerId, priceId, plan, user.id, safeOrigin(req), '/billing?canceled=1',
        { source: 'app', at: new Date().toISOString(), version: LEGAL.termsVersion })
    )
    return NextResponse.json({ url: session.url })
  } catch (e) {
    console.error('[checkout POST]', (e as Error)?.message)
    return NextResponse.json({ error: 'Le paiement est indisponible pour le moment. Réessaie dans un instant.' }, { status: 502 })
  }
}

// ── GET : démarrage d'essai gated CB (parcours signup) ──────────────────────────
// Redirige vers Stripe Checkout. Idempotent : si un abonnement actif/en essai
// existe déjà côté Stripe, on synchronise la base et on renvoie dans l'app
// (évite de créer un second essai et la boucle de redirection avec le gate).
export async function GET(req: NextRequest) {
  const origin = safeOrigin(req)

  const { data: { user } } = await getUser()
  if (!user) return NextResponse.redirect(`${origin}/login?next=/dashboard`)

  // plan : query (?plan=) en priorité, sinon métadonnée du signup, défaut 'pro'
  const params = new URL(req.url).searchParams
  const queryPlan = normalizePlan(params.get('plan'))
  const metaPlan  = normalizePlan((user.user_metadata as { plan?: string } | undefined)?.plan)

  // Consentement : case cochée à l'inscription (métadonnées) ou sur la page Tarifs
  // (?consent=1). Sans l'un ou l'autre, retour aux Tarifs pour cocher la case.
  const meta = (user.user_metadata ?? {}) as { terms_version?: string; terms_accepted_at?: string; immediate_start_requested?: boolean }
  const consent: Consent | null = params.get('consent') === '1'
    ? { source: 'pricing', at: new Date().toISOString(), version: LEGAL.termsVersion }
    : meta.immediate_start_requested === true && meta.terms_version
      ? { source: 'signup', at: meta.terms_accepted_at ?? new Date().toISOString(), version: meta.terms_version }
      : null
  const plan = queryPlan ?? metaPlan ?? 'pro'
  const priceId = priceIdFor(plan)
  if (!priceId) return NextResponse.redirect(`${origin}/pricing`)

  // Toute erreur Stripe/DB → on renvoie proprement vers /pricing (pas un 500 brut
  // sur un bouton de prix). Ex. déjà vu : produit Stripe inactif → checkout refusé.
  try {
    const stripe = stripeClient()
    const service = serviceClient()
    const customerId = await ensureCustomer(stripe, service, user.id, user.email ?? undefined)

    // Abonnement déjà actif/en essai ? → on synchronise et on entre dans l'app.
    const live = await liveSubscription(stripe, customerId)
    if (live && (live.status === 'trialing' || live.status === 'active' || live.status === 'past_due')) {
      const livePlan = planForPrice(live.items.data[0]?.price.id) ?? plan
      await service
        .from('user_profiles')
        .upsert(
          { user_id: user.id, plan: livePlan, subscription_status: live.status, stripe_customer_id: customerId, stripe_subscription_id: live.id },
          { onConflict: 'user_id' }
        )
      return NextResponse.redirect(`${origin}/onboarding`)
    }

    if (!consent) return NextResponse.redirect(`${origin}/pricing?consent=required&plan=${plan}`)
    const session = await stripe.checkout.sessions.create(
      checkoutParams(customerId, priceId, plan, user.id, origin, '/pricing?canceled=1', consent)
    )
    return NextResponse.redirect(session.url!)
  } catch (e) {
    console.error('[checkout GET] échec création session:', (e as Error)?.message)
    return NextResponse.redirect(`${origin}/pricing?error=checkout`)
  }
}
