export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createHash } from 'crypto'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-caldra-key',
}

export async function OPTIONS() {
  return new Response(null, { status: 200, headers: CORS_HEADERS })
}

// Signal de présence de l'extension « Caldra pour Tradovate » : un onglet Tradovate est
// ouvert et son flux de trading est lu (au plus un appel par minute). Sert au statut
// « Connecté » du dashboard et à la règle « session propre » (surveillance continue).
export async function POST(req: NextRequest) {
  const rawKey = req.headers.get('x-caldra-key') ?? ''
  if (!/^cal_[a-f0-9]{40}$/.test(rawKey)) {
    return NextResponse.json({ error: 'Invalid key' }, { status: 401, headers: CORS_HEADERS })
  }

  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const keyHash = createHash('sha256').update(rawKey).digest('hex')
  const { data: apiKey } = await db
    .from('api_keys')
    .select('user_id, label')
    .eq('key_hash', keyHash)
    .maybeSingle()
  if (!apiKey || apiKey.label !== 'Tradovate') {
    return NextResponse.json({ error: 'Invalid key' }, { status: 401, headers: CORS_HEADERS })
  }

  let body: any = {}
  try { body = await req.json() } catch {}
  const envs = Array.isArray(body.envs) ? body.envs.filter((e: unknown) => e === 'live' || e === 'demo') : []
  const accounts = Array.isArray(body.accounts)
    ? body.accounts.filter((a: unknown) => typeof a === 'string' && a.length > 0).map((a: string) => a.slice(0, 64)).slice(0, 50)
    : []
  const version = typeof body.version === 'string' && /^[0-9.]{1,20}$/.test(body.version) ? body.version : null

  const { error } = await db.from('tradovate_accounts').upsert({
    user_id: apiKey.user_id,
    mode: 'extension',
    status: 'connected',
    last_sync_at: new Date().toISOString(),
    environment: envs.length ? [...new Set(envs)].join(',') : null,
    ...(accounts.length ? { account_names: accounts } : {}),
    ...(version ? { extension_version: version } : {}),
  }, { onConflict: 'user_id' })
  if (error) {
    console.error('[tradovate/heartbeat]', error.message)
    return NextResponse.json({ error: 'db' }, { status: 500, headers: CORS_HEADERS })
  }

  return NextResponse.json({ ok: true }, { headers: CORS_HEADERS })
}
