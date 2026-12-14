import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { isAllowedWebhookUrl, isTelegramBotToken, isTelegramChatId, clampNum, isClockTime, isTimeZone, isSmallJsonObject } from '@/lib/validate'

export const dynamic = 'force-dynamic'

const DEFAULTS = {
  max_daily_drawdown_pct: 3,
  max_consecutive_losses: 3,
  min_time_between_entries_sec: 120,
  session_start: '09:30',
  session_end: '16:00',
  max_trades_per_session: 10,
  max_risk_per_trade_pct: 1,
  account_size: 10000,
  slack_webhook_url: null as string | null,
  tz_offset_hours: 0,
  timezone: 'Europe/Paris',
  max_leverage: 30,
  require_stop_loss: false,
  telegram_bot_token: null as string | null,
  telegram_chat_id: null as string | null,
  detector_config: {} as Record<string, unknown>,
  prop_firm: null as string | null,
  prop_firm_started_at: null as string | null,
  prop_firm_phase_started_at: null as string | null,
  prop_firm_active: false,
  prop_firm_phase: 'p1',
}

async function getUser() {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

function service() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function GET(_req: NextRequest) {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  const { data } = await service()
    .from('trading_rules')
    .select('*')
    .eq('user_id', user.id)
    .single()

  return NextResponse.json(data ?? { ...DEFAULTS, user_id: user.id })
}

export async function PUT(req: NextRequest) {
  const user = await getUser()
  if (!user) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  let body: Record<string, any>
  try { body = await req.json() } catch { body = {} }
  if (!body || typeof body !== 'object') body = {}

  // Canaux de notification : seules des adresses officielles sont acceptées (voir lib/validate.ts).
  const webhook = typeof body.slack_webhook_url === 'string' ? body.slack_webhook_url.trim() : ''
  if (webhook && !isAllowedWebhookUrl(webhook)) {
    return NextResponse.json({ error: 'Adresse de webhook non reconnue. Colle l’adresse fournie par Slack ou Discord.' }, { status: 400 })
  }
  const tgToken = typeof body.telegram_bot_token === 'string' ? body.telegram_bot_token.trim() : ''
  if (tgToken && !isTelegramBotToken(tgToken)) {
    return NextResponse.json({ error: 'Jeton de bot Telegram non reconnu. Copie celui donné par BotFather.' }, { status: 400 })
  }
  const tgChat = typeof body.telegram_chat_id === 'string' || typeof body.telegram_chat_id === 'number' ? String(body.telegram_chat_id).trim() : ''
  if (tgChat && !isTelegramChatId(tgChat)) {
    return NextResponse.json({ error: 'Identifiant de conversation Telegram non reconnu.' }, { status: 400 })
  }
  if (body.detector_config != null && !isSmallJsonObject(body.detector_config)) {
    return NextResponse.json({ error: 'Réglages des détecteurs invalides.' }, { status: 400 })
  }

  const validDate = (v: unknown) => typeof v === 'string' && v.length <= 40 && !isNaN(Date.parse(v))
  const propFirm = typeof body.prop_firm === 'string' && body.prop_firm.trim() ? body.prop_firm.trim().slice(0, 40) : null

  const rules = {
    user_id: user.id,
    max_daily_drawdown_pct: clampNum(body.max_daily_drawdown_pct, DEFAULTS.max_daily_drawdown_pct, 0, 100),
    max_consecutive_losses: Math.round(clampNum(body.max_consecutive_losses, DEFAULTS.max_consecutive_losses, 2, 5)),   // alerte de 2 à 5 pertes d'affilée
    min_time_between_entries_sec: Math.round(clampNum(body.min_time_between_entries_sec, DEFAULTS.min_time_between_entries_sec, 0, 86400)),
    session_start: isClockTime(body.session_start) ? body.session_start : DEFAULTS.session_start,
    session_end: isClockTime(body.session_end) ? body.session_end : DEFAULTS.session_end,
    max_trades_per_session: Math.round(clampNum(body.max_trades_per_session, DEFAULTS.max_trades_per_session, 0, 10000)),
    max_risk_per_trade_pct: clampNum(body.max_risk_per_trade_pct, DEFAULTS.max_risk_per_trade_pct, 0, 100),
    account_size: clampNum(body.account_size, 0, 0, 1e10) || DEFAULTS.account_size,
    slack_webhook_url: webhook || null,
    tz_offset_hours: Math.round(clampNum(body.tz_offset_hours ?? 0, 0, -14, 14)),
    timezone: isTimeZone(body.timezone) ? body.timezone : 'Europe/Paris',
    max_leverage: clampNum(body.max_leverage, 0, 0, 10000) || DEFAULTS.max_leverage,
    require_stop_loss: body.require_stop_loss === true || body.require_stop_loss === 'true',
    telegram_bot_token: tgToken || null,
    telegram_chat_id: tgChat || null,
    detector_config: isSmallJsonObject(body.detector_config) ? body.detector_config : {},
    prop_firm: propFirm,
    // Horodatage d'activation prop firm : accepte une date (legacy) OU un timestamp ISO complet.
    prop_firm_started_at: (propFirm && validDate(body.prop_firm_started_at)) ? String(body.prop_firm_started_at) : null,
    // Début de la PHASE en cours (suivi de challenge) ; repli sur l'évaluation si absent.
    prop_firm_phase_started_at: (propFirm && validDate(body.prop_firm_phase_started_at)) ? String(body.prop_firm_phase_started_at) : ((propFirm && validDate(body.prop_firm_started_at)) ? String(body.prop_firm_started_at) : null),
    // Vue active : on n'est en vue prop firm que si une firme est configurée ET le flag est vrai.
    prop_firm_active: !!(propFirm && body.prop_firm_active),
    // Phase du challenge : p1 / p2 / funded (défaut p1).
    prop_firm_phase: ['p1', 'p2', 'funded'].includes(String(body.prop_firm_phase)) ? String(body.prop_firm_phase) : 'p1',
  }

  const { data, error } = await service()
    .from('trading_rules')
    .upsert(rules, { onConflict: 'user_id' })
    .select()
    .single()

  if (error) {
    console.error('[rules] upsert', error.message)
    return NextResponse.json({ error: 'Enregistrement impossible. Réessaie dans un instant.' }, { status: 500 })
  }
  return NextResponse.json(data)
}
