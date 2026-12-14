import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { sendSupportMessage } from '@/lib/brevo'

export const dynamic = 'force-dynamic'

// Deux origines : l'onglet Aide du tableau de bord (compte connecté, sans champ email)
// et la page publique /support (avec ou sans compte ; sans compte, l'email saisi sert
// à répondre). Le middleware limite déjà /api/support à 5 envois par minute et par IP.

// 5 messages / 10 min par compte, ou par adresse IP pour un visiteur sans compte
const rateStore = new Map<string, { count: number; resetAt: number }>()

function checkLimit(key: string): boolean {
  const now = Date.now()
  const entry = rateStore.get(key)
  if (!entry || now > entry.resetAt) {
    rateStore.set(key, { count: 1, resetAt: now + 600_000 })
    return true
  }
  if (entry.count >= 5) return false
  entry.count++
  return true
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Texte sur une ligne (pas de retour à la ligne dans un objet ou un nom d'email). */
const oneLine = (v: unknown, max: number) => (typeof v === 'string' ? v : '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max)

function clientIp(req: NextRequest): string {
  return req.headers.get('cf-connecting-ip')
    || req.headers.get('x-real-ip')
    || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || 'inconnue'
}

const TOO_MANY = 'Plusieurs messages viennent de partir. Réessaie dans quelques minutes.'

export async function POST(req: NextRequest) {
  let body: { subject?: unknown; message?: unknown; name?: unknown; email?: unknown; website?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 })
  }

  // Champ piège de la page /support rempli : un robot. Réponse normale, rien n'est envoyé.
  if (typeof body.website === 'string' && body.website.trim()) return NextResponse.json({ ok: true })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const fromPage = typeof body.email === 'string'
  // Onglet Aide sans session : même réponse qu'avant.
  if (!user && !fromPage) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  if (!checkLimit(user ? `u:${user.id}` : `ip:${clientIp(req)}`)) {
    return NextResponse.json({ error: TOO_MANY }, { status: 429 })
  }

  const message = (typeof body.message === 'string' ? body.message : '').trim()
  // Sujet sur une ligne, 150 caractères au plus.
  const subject = oneLine(body.subject, 150)
  if (!message) return NextResponse.json({ error: 'Écris ton message avant de l\'envoyer.' }, { status: 400 })
  if (message.length > 5000) return NextResponse.json({ error: 'Message trop long : 5 000 caractères au maximum.' }, { status: 400 })

  let sent: boolean
  if (user) {
    // Récupère le plan pour donner du contexte au support (best-effort)
    let plan: string | undefined
    try {
      const service = createServiceClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      const { data: profile } = await service.from('user_profiles').select('plan').eq('user_id', user.id).single()
      plan = profile?.plan ?? undefined
    } catch { /* contexte optionnel */ }

    const meta = user.user_metadata ?? {}
    const fromName = (meta.full_name || `${meta.first_name ?? ''} ${meta.last_name ?? ''}`.trim() || undefined) as string | undefined

    sent = await sendSupportMessage({
      fromEmail: user.email ?? '',
      fromName,
      subject,
      message,
      plan,
      userId: user.id,
    })
  } else {
    // Visiteur sans compte : email obligatoire (c'est l'adresse de réponse), jamais
    // d'accusé de réception, pour que le formulaire ne serve pas à écrire à un tiers.
    const email = oneLine(body.email, 254)
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: 'Indique une adresse email valide : la réponse part à cette adresse.', field: 'email' }, { status: 400 })
    }
    sent = await sendSupportMessage({
      fromEmail: email,
      fromName: oneLine(body.name, 80) || undefined,
      subject,
      message,
      ack: false,
    })
  }

  if (!sent) {
    return NextResponse.json(
      { error: "Le message n'a pas pu partir. Réessaie dans un instant ou écris directement à contact@getcaldra.com." },
      { status: 502 }
    )
  }

  return NextResponse.json({ ok: true })
}
