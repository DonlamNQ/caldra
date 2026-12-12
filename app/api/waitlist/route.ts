import { NextResponse } from 'next/server'
import { emailLayout, kicker, h1, p, points, button, APP_URL, SUPPORT_EMAIL } from '@/lib/emailLayout'

// Simplified RFC 5322 — rejects disposable/garbage patterns
const EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/

export async function POST(req: Request) {
  let body: Record<string, unknown>
  try { body = await req.json() } catch { body = {} }

  // Honeypot: bots fill hidden "website" field, humans don't
  if (body.website) return NextResponse.json({ ok: true })

  const email = body.email

  if (
    !email ||
    typeof email !== 'string' ||
    email.length > 320 ||
    !EMAIL_RE.test(email)
  ) {
    return NextResponse.json({ error: 'Email invalide' }, { status: 400 })
  }

  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey) {
    return NextResponse.json({ ok: true })
  }

  const normalized = email.toLowerCase().trim()

  const contactRes = await fetch('https://api.brevo.com/v3/contacts', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: normalized, updateEnabled: true }),
  })

  if (!contactRes.ok && contactRes.status !== 204) {
    return NextResponse.json({ error: 'Brevo error' }, { status: 500 })
  }

  await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Caldra', email: 'hello@getcaldra.com' },
      replyTo: { email: SUPPORT_EMAIL, name: 'Caldra' },
      to: [{ email: normalized }],
      subject: 'Tu es sur la liste Caldra',
      htmlContent: emailLayout({
        preheader: 'C\u2019est noté : tu recevras ton accès par email dès l\u2019ouverture.',
        body: [
          kicker('Liste d\u2019attente'),
          h1('C\u2019est noté, tu es sur la liste.'),
          p('Tu recevras ton accès par email dès l\u2019ouverture.'),
          p('Caldra suit chacun de tes trades en direct et te prévient dès que ton comportement s\u2019écarte de ton plan. Trois exemples de ce qu\u2019il surveille :'),
          points([
            ['Revenge sizing', 'Une taille qui grimpe juste après une perte.'],
            ['Re-entrée immédiate', 'Un nouveau trade quelques secondes après une sortie, sans nouvelle analyse.'],
            ['Limite de perte du jour', 'Une perte qui approche le seuil que tu t\u2019es fixé.'],
          ]),
          button('Découvrir Caldra', APP_URL),
        ].join('\n'),
        footer: 'Tu reçois cet email car cette adresse a été inscrite sur la liste d\u2019attente de getcaldra.com. Si ce n\u2019est pas toi, ignore-le simplement.',
      }),
    }),
  }).catch(() => {})

  return NextResponse.json({ ok: true })
}
