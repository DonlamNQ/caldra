'use server'

import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { readCustomPropFirm } from '@/lib/propfirms'

export async function saveRulesAction(rules: Record<string, unknown>): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Non authentifié' }

  const service = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const validDate = (v: unknown) => (typeof v === 'string' && !isNaN(Date.parse(v))) ? v : null
  const propFirm = rules.prop_firm ? String(rules.prop_firm) : null
  const propStart = propFirm ? (validDate(rules.prop_firm_started_at) ?? new Date().toISOString()) : null

  const base = {
    user_id: user.id,
    max_daily_drawdown_pct:       Number(rules.max_daily_drawdown_pct),
    max_consecutive_losses:       Math.min(5, Math.max(2, Math.round(Number(rules.max_consecutive_losses) || 3))),
    min_time_between_entries_sec: Math.round(Number(rules.min_time_between_entries_sec)),
    session_start:                String(rules.session_start),
    session_end:                  String(rules.session_end),
    max_trades_per_session:       Math.round(Number(rules.max_trades_per_session)),
    max_risk_per_trade_pct:       Number(rules.max_risk_per_trade_pct),
    account_size:                 Number(rules.account_size) || 10000,
    slack_webhook_url:            rules.slack_webhook_url ? String(rules.slack_webhook_url) : null,
  }
  // Règles du challenge saisies dans l'onboarding (1 ou 2 étapes, pourcentages) : rangées dans
  // detector_config.__propfirm, fusionnées avec une éventuelle config déjà présente.
  const pfIn = (rules.detector_config as any)?.__propfirm
  let detectorConfig: Record<string, unknown> | null = null
  if (pfIn && typeof pfIn === 'object') {
    const { data: cur } = await service.from('trading_rules').select('detector_config').eq('user_id', user.id).maybeSingle()
    detectorConfig = { ...(((cur as any)?.detector_config as Record<string, unknown>) || {}), __propfirm: readCustomPropFirm({ __propfirm: pfIn }) }
  }

  // Colonnes ajoutées par des migrations plus récentes : écrites si elles existent.
  const optional = {
    ...(detectorConfig ? { detector_config: detectorConfig } : {}),
    timezone:                   (typeof rules.timezone === 'string' && (rules.timezone as string).includes('/')) ? rules.timezone as string : 'Europe/Paris',
    require_stop_loss:          rules.require_stop_loss === true,
    prop_firm:                  propFirm,
    prop_firm_active:           !!(propFirm && rules.prop_firm_active),
    prop_firm_phase:            ['p1', 'p2', 'funded'].includes(String(rules.prop_firm_phase)) ? String(rules.prop_firm_phase) : 'p1',
    prop_firm_started_at:       propStart,
    prop_firm_phase_started_at: propFirm ? (validDate(rules.prop_firm_phase_started_at) ?? propStart) : null,
  }

  // Repli progressif si une colonne optionnelle n'existe pas encore (migration non appliquée) :
  // tout, puis sans les champs prop firm / stop-loss, puis le socle seul.
  const attempts = [{ ...base, ...optional }, { ...base, timezone: optional.timezone }, base]
  let error: { message: string } | null = null
  for (const row of attempts) {
    ;({ error } = await service.from('trading_rules').upsert(row, { onConflict: 'user_id' }))
    if (!error) break
  }

  if (error) return { error: error.message }
  return { ok: true }
}
