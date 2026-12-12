import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createClient as adminClient } from '@supabase/supabase-js'

// Export RGPD : renvoie à l'utilisateur TOUTES ses données personnelles en JSON
// téléchargeable. Ne contient AUCUN secret (ni key_hash, ni ingest_key, ni tokens
// OAuth, ni mot de passe chiffré, ni bot token Telegram) : on sélectionne des colonnes
// explicites pour les tables sensibles.
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  const db = adminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const uid = user.id

  // Chaque requête tolère l'absence de table (PGRST205) sans faire échouer l'export.
  const safe = async <T>(p: PromiseLike<{ data: T | null }>): Promise<T | []> => {
    try { const { data } = await p; return (data ?? []) as T } catch { return [] }
  }

  const [profile, rules, trades, alerts, apiKeys, mt5, ctrader, ibkr, tradovate, tradovateDirect] = await Promise.all([
    safe(db.from('user_profiles').select('plan, subscription_status, created_at').eq('user_id', uid)),
    safe(db.from('trading_rules').select('*').eq('user_id', uid)),
    safe(db.from('trades').select('symbol, direction, size, entry_price, exit_price, pnl, entry_time, exit_time, stop_loss, status, created_at').eq('user_id', uid).order('entry_time')),
    safe(db.from('alerts').select('type, level, message, detail, session_date, created_at').eq('user_id', uid).order('created_at')),
    safe(db.from('api_keys').select('key_prefix, label, created_at').eq('user_id', uid)),
    safe(db.from('mt5_accounts').select('mt5_login, mt5_server, status, created_at').eq('user_id', uid)),
    safe(db.from('ctrader_accounts').select('environment, ctid_trader_account_id, status, created_at').eq('user_id', uid)),
    safe(db.from('ibkr_accounts').select('status, created_at').eq('user_id', uid)),
    safe(db.from('tradovate_accounts').select('mode, environment, status, last_sync_at, account_names, extension_version, created_at').eq('user_id', uid)),
    safe(db.from('tradovate_mcp_connections').select('environment, status, account_names, connected_at, last_sync_at, last_trade_at, created_at').eq('user_id', uid)),
  ])

  // Les règles peuvent contenir un bot token Telegram (secret) → on le retire.
  const cleanRules = (rules as any[]).map(r => { const { telegram_bot_token, ...rest } = r || {}; return rest })

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const payload = {
    export_generated_at: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email,
      first_name: meta.first_name ?? null,
      last_name: meta.last_name ?? null,
      created_at: user.created_at,
    },
    profile: (profile as any[])[0] ?? null,
    trading_rules: cleanRules[0] ?? null,
    connected_platforms: { mt5, ctrader, ibkr, tradovate, tradovate_direct: tradovateDirect },
    api_keys: apiKeys,
    trades,
    alerts,
  }

  const filename = `caldra-export-${new Date().toISOString().slice(0, 10)}.json`
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
