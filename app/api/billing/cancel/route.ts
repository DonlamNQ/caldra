import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { stripeClient, liveSubscription, periodEnd, planForPrice, scheduleCancellation } from '@/lib/billing'
import { PLAN_PRICES, euros } from '@/lib/legal'

export const dynamic = 'force-dynamic'

// Résiliation en ligne pour un abonné connecté (page /resiliation).
// GET : récapitulatif du contrat ; POST : notification de la résiliation.

async function currentUser() {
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
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

async function customerOf(userId: string): Promise<string | null> {
  const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data } = await service.from('user_profiles').select('stripe_customer_id').eq('user_id', userId).maybeSingle()
  return (data?.stripe_customer_id as string | null) ?? null
}

const iso = (s: number | null) => (s ? new Date(s * 1000).toISOString() : null)

export async function GET() {
  const user = await currentUser()
  if (!user) return NextResponse.json({ state: 'anonymous' })

  const customerId = await customerOf(user.id)
  if (!customerId || !process.env.STRIPE_SECRET_KEY) return NextResponse.json({ state: 'none', email: user.email })

  try {
    const stripe = stripeClient()
    const sub = await liveSubscription(stripe, customerId)
    if (!sub) return NextResponse.json({ state: 'none', email: user.email })
    const price = sub.items.data[0]?.price
    const plan = planForPrice(price?.id) ?? 'pro'
    return NextResponse.json({
      state: sub.cancel_at_period_end || sub.cancel_at ? 'scheduled' : 'live',
      email: user.email,
      planName: PLAN_PRICES[plan].name,
      amount: price?.unit_amount != null ? euros(price.unit_amount / 100) : euros(PLAN_PRICES[plan].monthly),
      status: sub.status,
      endsAt: iso(periodEnd(sub)),
    })
  } catch (e) {
    console.error('[billing/cancel GET]', (e as Error)?.message)
    return NextResponse.json({ error: 'Abonnement indisponible pour le moment. Réessaie, ou écris à contact@getcaldra.com.' }, { status: 502 })
  }
}

export async function POST() {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  const customerId = await customerOf(user.id)
  if (!customerId || !process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: 'Aucun abonnement en cours à résilier.' }, { status: 404 })
  }
  try {
    const stripe = stripeClient()
    const sub = await liveSubscription(stripe, customerId)
    if (!sub) return NextResponse.json({ error: 'Aucun abonnement en cours à résilier.' }, { status: 404 })
    const out = await scheduleCancellation(stripe, sub, 'app')
    return NextResponse.json({ ok: true, endsAt: iso(out.endsAt), immediate: out.immediate, already: out.already, email: user.email })
  } catch (e) {
    console.error('[billing/cancel POST]', (e as Error)?.message)
    return NextResponse.json({ error: 'La résiliation n’a pas pu être enregistrée. Réessaie, ou écris à contact@getcaldra.com : la date de ton email fera foi.' }, { status: 502 })
  }
}
