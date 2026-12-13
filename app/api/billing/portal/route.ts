import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { stripeClient, safeOrigin } from '@/lib/billing'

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

// Portail client Stripe : factures, carte bancaire, réactivation d'un abonnement
// résilié avant son échéance. La résiliation elle-même passe par /resiliation.
export async function POST(req: NextRequest) {
  const { data: { user } } = await getUser()
  if (!user) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  const service = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: profile } = await service
    .from('user_profiles')
    .select('stripe_customer_id')
    .eq('user_id', user.id)
    .single()

  if (!profile?.stripe_customer_id) {
    return NextResponse.json({ error: 'Aucun abonnement payant n’est lié à ce compte.' }, { status: 404 })
  }

  const returnUrl = `${safeOrigin(req)}/dashboard?tab=billing`

  try {
    const stripe = stripeClient()
    const session = await stripe.billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: returnUrl,
      locale: 'fr',
    })
    return NextResponse.json({ url: session.url })
  } catch (e) {
    console.error('[billing/portal]', (e as Error)?.message)
    return NextResponse.json({ error: 'Le portail d’abonnement est indisponible. Réessaie, ou écris à contact@getcaldra.com.' }, { status: 502 })
  }
}
