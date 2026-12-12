export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSessionClient } from '@/lib/supabase/server'
import { createClient } from '@supabase/supabase-js'
import { createHash, randomBytes } from 'crypto'

const service = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

// Adresse que l'extension appelle (/api/ingest, /api/tradovate/heartbeat). Par défaut le
// domaine Vercel : sur getcaldra.com, le Bot Fight Mode de Cloudflare peut bloquer les
// appels qui ne viennent pas d'une page (même cas que le worker cTrader).
function apiBase(req: NextRequest): string {
  const env = process.env.CALDRA_EXTENSION_API_BASE
  if (env) return env.replace(/\/+$/, '')
  if (req.nextUrl.origin === 'http://localhost:3000') return req.nextUrl.origin
  return 'https://caldra-sable.vercel.app'
}

// Relie l'extension « Caldra pour Tradovate » au compte connecté : crée une clé d'ingest
// dédiée (label 'Tradovate', remplace la précédente) que la page /connect/tradovate remet
// à l'extension. La clé n'est renvoyée qu'ici, une seule fois ; seul son hash est stocké.
export async function POST(req: NextRequest) {
  // Anti-CSRF : la liaison ne se fait que depuis une page Caldra (même origine).
  const origin = req.headers.get('origin')
  if (origin && origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const supabase = await createSessionClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  const db = service()
  const plain     = `cal_${randomBytes(20).toString('hex')}`
  const keyHash   = createHash('sha256').update(plain).digest('hex')
  const keyPrefix = `${plain.slice(0, 12)}...`

  await db.from('api_keys').delete().eq('user_id', user.id).eq('label', 'Tradovate')
  const { error: keyErr } = await db.from('api_keys').insert({
    user_id: user.id, key_hash: keyHash, key_prefix: keyPrefix, label: 'Tradovate',
  })
  if (keyErr) {
    console.error('[tradovate/link] api_keys', keyErr.message)
    return NextResponse.json({ error: 'Impossible de créer la liaison, réessaie.' }, { status: 500 })
  }

  // Une ligne par user. « pending » jusqu'au premier signal de l'extension (heartbeat).
  const { error: rowErr } = await db.from('tradovate_accounts').upsert({
    user_id: user.id, mode: 'extension', status: 'pending', last_sync_at: null,
    environment: null, account_names: null, extension_version: null,
    access_token: null, refresh_token: null, token_expires_at: null, refresh_expires_at: null, ingest_key: null,
  }, { onConflict: 'user_id' })
  if (rowErr) {
    console.error('[tradovate/link] tradovate_accounts', rowErr.message)
    return NextResponse.json({ error: 'Impossible de créer la liaison, réessaie.' }, { status: 500 })
  }

  // Une seule méthode à la fois : l'extension remplace la connexion directe (sinon chaque
  // trade arriverait deux fois). Silencieux si la table n'existe pas encore.
  await db.from('tradovate_mcp_connections').delete().eq('user_id', user.id).then(() => {}, () => {})
  await db.from('api_keys').delete().eq('user_id', user.id).in('label', ['Tradovate-MCP-demo', 'Tradovate-MCP-live']).then(() => {}, () => {})

  return NextResponse.json({ key: plain, apiBase: apiBase(req), email: user.email ?? null })
}
