import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as adminClient } from '@supabase/supabase-js'
import Stripe from 'stripe'
import { sendAccountDeletedEmail } from '@/lib/brevo'

export const dynamic = 'force-dynamic'

// Suppression de compte (RGPD, droit à l'effacement).
// 1. Résilie d'abord tout abonnement Stripe encore actif : sinon le client serait
//    encore prélevé sans plus avoir de compte. En cas d'échec, rien n'est supprimé.
// 2. Supprime l'utilisateur Supabase : toutes ses lignes partent en cascade
//    (profil, règles, trades, alertes, clés, connexions, abonnements push).
// 3. Confirme par email. Le client Stripe et ses factures sont conservés : la loi
//    impose de garder les pièces comptables 10 ans (art. L123-22 du Code de commerce).
const LIVE_STATUSES = new Set(['active', 'trialing', 'past_due', 'unpaid', 'incomplete', 'paused'])

export async function DELETE() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  const admin = adminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: profile } = await admin
    .from('user_profiles')
    .select('stripe_customer_id')
    .eq('user_id', user.id)
    .maybeSingle()

  let subscriptionCanceled = false
  if (profile?.stripe_customer_id) {
    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json({ error: 'La suppression est indisponible pour le moment. Écris à contact@getcaldra.com.' }, { status: 503 })
    }
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2026-03-25.dahlia' })
      const subs = await stripe.subscriptions.list({ customer: profile.stripe_customer_id, status: 'all', limit: 100 })
      for (const sub of subs.data) {
        if (!LIVE_STATUSES.has(sub.status)) continue
        await stripe.subscriptions.cancel(sub.id, { invoice_now: false, prorate: false, cancellation_details: { comment: 'caldra_account_deleted' } })
        subscriptionCanceled = true
      }
      await stripe.customers.update(profile.stripe_customer_id, {
        metadata: { caldra_account_deleted_at: new Date().toISOString() },
      }).catch(() => {})
    } catch (e) {
      console.error('[account/delete] stripe', (e as Error)?.message)
      return NextResponse.json({ error: 'La résiliation de ton abonnement a échoué, ton compte n’a pas été supprimé. Réessaie ou écris à contact@getcaldra.com.' }, { status: 502 })
    }
  }

  const { error } = await admin.auth.admin.deleteUser(user.id)
  if (error) {
    console.error('[account/delete] auth', error.message)
    return NextResponse.json({ error: 'La suppression a échoué. Réessaie ou écris à contact@getcaldra.com.' }, { status: 500 })
  }

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const name = typeof meta.first_name === 'string' ? meta.first_name : null
  if (user.email) {
    await sendAccountDeletedEmail({ email: user.email, name, subscriptionCanceled }).catch(() => false)
  }

  return NextResponse.json({ ok: true })
}
