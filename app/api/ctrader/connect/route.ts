export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { randomBytes } from 'crypto'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/login`)
  }

  // CSRF : `state` = nonce aléatoire (PAS le user.id, qui serait devinable). Le nonce + le
  // user.id sont déposés dans un cookie httpOnly, vérifiés au callback (anti-CSRF OAuth).
  const nonce = randomBytes(16).toString('hex')
  const params = new URLSearchParams({
    client_id: process.env.CTRADER_CLIENT_ID!,
    redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL}/api/ctrader/callback`,
    scope: 'accounts',
    state: nonce,
  })

  const res = NextResponse.redirect(`https://openapi.ctrader.com/apps/auth?${params}`)
  res.cookies.set('ctrader_oauth', `${nonce}.${user.id}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 600,
  })
  return res
}
