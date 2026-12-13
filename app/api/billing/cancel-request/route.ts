import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { stripeClient, LIVE_STATUSES, scheduleCancellation } from '@/lib/billing'
import { sendCancellationRequestToSupport } from '@/lib/brevo'

export const dynamic = 'force-dynamic'

// Résiliation sans connexion (art. L215-1-1 et D215-1-1 du Code de la consommation) :
// nom, prénom, email du compte et contrat. Si l'email correspond à un compte avec un
// abonnement en cours, la résiliation est enregistrée et la confirmation part vers
// l'adresse du compte (jamais vers une autre). Réponse identique dans tous les cas,
// pour ne pas révéler qui a un compte. Copie systématique au support.

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/
const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max)

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const firstName = clean(body?.firstName, 80)
  const lastName = clean(body?.lastName, 80)
  const email = clean(body?.email, 254).toLowerCase()
  const contract = ['pro', 'max'].includes(body?.contract) ? String(body.contract) : 'inconnu'

  if (!firstName || !lastName) return NextResponse.json({ error: 'Indique ton prénom et ton nom.' }, { status: 400 })
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: 'Adresse email invalide.' }, { status: 400 })

  let outcome = 'aucun abonnement en cours trouvé pour cet email'
  try {
    if (process.env.STRIPE_SECRET_KEY) {
      const stripe = stripeClient()
      const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
      const customers = await stripe.customers.list({ email, limit: 10 })
      for (const c of customers.data) {
        const { data: profile } = await service.from('user_profiles').select('user_id').eq('stripe_customer_id', c.id).maybeSingle()
        if (!profile?.user_id) continue
        const { data } = await service.auth.admin.getUserById(profile.user_id)
        if ((data?.user?.email ?? '').toLowerCase() !== email) continue
        const subs = await stripe.subscriptions.list({ customer: c.id, status: 'all', limit: 20 })
        const sub = subs.data.find(s => LIVE_STATUSES.has(s.status))
        if (!sub) continue
        const out = await scheduleCancellation(stripe, sub, 'form')
        outcome = out.already
          ? 'déjà résilié, fin prévue à l’échéance'
          : out.immediate ? 'abonnement impayé arrêté immédiatement' : 'résiliation enregistrée, fin à l’échéance'
        break
      }
    }
  } catch (e) {
    outcome = 'erreur Stripe, à traiter à la main'
    console.error('[billing/cancel-request]', (e as Error)?.message)
  }

  await sendCancellationRequestToSupport({ firstName, lastName, email, contract, outcome }).catch(() => false)
  return NextResponse.json({ ok: true })
}
