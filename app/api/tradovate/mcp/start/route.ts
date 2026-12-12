export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSessionClient } from '@/lib/supabase/server'
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'crypto'
import { encryptSecret } from '@/lib/secretCrypto'
import { authorizeUrl, getClientId, isTvEnv, pkcePair, tvConfig } from '@/lib/tradovateMcp'

const service = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

// Étape 1 de la connexion directe Tradovate / NinjaTrader : prépare l'autorisation OAuth
// (client Caldra, PKCE, state) et renvoie l'adresse de la page NinjaTrader à ouvrir.
// Une connexion déjà active n'est pas touchée tant que la nouvelle n'a pas abouti.
export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin')
  if (origin && origin !== req.nextUrl.origin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = await createSessionClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const env = body?.env
  if (!isTvEnv(env)) return NextResponse.json({ error: 'Type de compte inconnu.' }, { status: 400 })

  const db = service()
  let clientId: string
  try {
    clientId = await getClientId(db, env)
  } catch (e: any) {
    console.error('[tradovate/mcp/start] inscription', e?.message)
    return NextResponse.json({ error: 'NinjaTrader ne répond pas pour le moment. Réessaie dans quelques minutes.' }, { status: 502 })
  }

  const cfg = await tvConfig(env)
  const { verifier, challenge } = pkcePair()
  const state = randomBytes(24).toString('base64url')
  // Le vérificateur et le client utilisés restent liés à CETTE demande (chiffrés).
  const pending = {
    oauth_state: state,
    pkce_verifier_enc: encryptSecret(JSON.stringify({ v: verifier, c: clientId })),
    pending_expires_at: new Date(Date.now() + 20 * 60_000).toISOString(),
    updated_at: new Date().toISOString(),
  }

  const { data: existing } = await db.from('tradovate_mcp_connections').select('id')
    .eq('user_id', user.id).eq('environment', env).maybeSingle()
  const { error } = existing
    ? await db.from('tradovate_mcp_connections').update(pending).eq('id', existing.id)
    : await db.from('tradovate_mcp_connections').insert({ user_id: user.id, environment: env, status: 'pending', ...pending })
  if (error) {
    console.error('[tradovate/mcp/start] db', error.message)
    return NextResponse.json({ error: 'Impossible de préparer la connexion, réessaie.' }, { status: 500 })
  }

  return NextResponse.json({ url: authorizeUrl(cfg, clientId, state, challenge) })
}
