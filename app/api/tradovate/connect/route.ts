export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { randomBytes } from 'crypto'

// Connexion Tradovate.
// Voie par défaut : l'extension Chrome « Caldra pour Tradovate » (page /connect/tradovate).
// Voie OAuth (plus tard) : seulement quand des identifiants partenaire NinjaTrader /
// Tradovate sont configurés (TRADOVATE_CLIENT_ID + TRADOVATE_CLIENT_SECRET). Tradovate ne
// délivre ces identifiants qu'aux partenaires validés de l'écosystème NinjaTrader.
export async function GET() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://getcaldra.com'
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.redirect(`${appUrl}/login?next=/connect/tradovate`)
  }

  if (!process.env.TRADOVATE_CLIENT_ID || !process.env.TRADOVATE_CLIENT_SECRET) {
    return NextResponse.redirect(`${appUrl}/connect/tradovate`)
  }

  // CSRF : `state` = nonce aléatoire (PAS le user.id, qui serait devinable). Le nonce + le
  // user.id sont déposés dans un cookie httpOnly, vérifiés au callback (anti-CSRF OAuth).
  // Endpoint d'autorisation documenté : https://trader.tradovate.com/oauth
  const nonce = randomBytes(16).toString('hex')
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.TRADOVATE_CLIENT_ID,
    redirect_uri: `${appUrl}/api/tradovate/callback`,
    state: nonce,
  })

  const res = NextResponse.redirect(`https://trader.tradovate.com/oauth?${params}`)
  res.cookies.set('tradovate_oauth', `${nonce}.${user.id}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 600,
  })
  return res
}
