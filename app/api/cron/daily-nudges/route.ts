export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { sendPushToUser } from '@/lib/push'
import { notifIcon } from '@/lib/notifContent'
import { isMaxPlan, isVip } from '@/lib/plans'
import { remindEndingTrials } from '@/lib/billing'

// Cron quotidien « nudges » : envoie sur le téléphone (push serveur, même app fermée)
// les jalons de streak, la reprise après une session difficile, l'inactivité et le
// bilan hebdo. Déduplication via la table notif_state. Tourne uniquement pour les
// utilisateurs ayant au moins un abonnement push.

function computeScore(alerts: { level?: number }[]): number {
  const d = alerts.reduce((s, a) => { const l = a.level ?? 1; return s + (l === 3 ? 18 : l === 2 ? 8 : 3) }, 0)
  return Math.max(0, 100 - d)
}

// warn = nb d'alertes de niveau 2 ; critical = nb de niveau 3. Une session est
// « propre » si elle n'a AUCUNE alerte de niveau 2 ou 3.
type Day = { date: string; score: number; trades: number; warn: number; critical: number; types: Set<string> }

function buildDays(trades: { entry_time?: string }[], alerts: { type?: string; level?: number; session_date?: string }[]): Day[] {
  const byDate = new Map<string, Day>()
  for (const t of trades) {
    const d = (t.entry_time || '').slice(0, 10)
    if (!d) continue
    if (!byDate.has(d)) byDate.set(d, { date: d, score: 100, trades: 0, warn: 0, critical: 0, types: new Set() })
    byDate.get(d)!.trades++
  }
  const aByDate = new Map<string, { type?: string; level?: number }[]>()
  for (const a of alerts) {
    const d = a.session_date
    if (!d) continue
    if (!aByDate.has(d)) aByDate.set(d, [])
    aByDate.get(d)!.push(a)
  }
  for (const [d, day] of byDate) {
    const da = aByDate.get(d) || []
    day.score = computeScore(da)
    day.warn = da.filter(a => (a.level ?? 1) === 2).length
    day.critical = da.filter(a => (a.level ?? 1) === 3).length
    for (const a of da) if (a.type) day.types.add(a.type)
  }
  return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date)) // plus récent d'abord
}

// Session propre = aucune alerte de niveau 2 ou 3.
const cleanDay = (d: Day): boolean => d.warn === 0 && d.critical === 0

// « Score moyen de 72/100, avec 3 sessions propres sur 4. »
function weeklyRecap(avg: number, clean: number, total: number): string {
  const sessions = clean > 1 ? 'sessions propres' : 'session propre'
  return `Score moyen de ${avg}/100, avec ${clean} ${sessions} sur ${total}.`
}
// Nb de sessions (jours de trading) propres consécutives, les plus récentes d'abord.
const cleanSessionStreak = (days: Day[]): number => {
  let s = 0
  for (const d of days) { if (d.trades > 0 && cleanDay(d)) s++; else break }
  return s
}

// Surveillance CONTINUE pendant `dayDate` ? On ne peut pas crier « session propre »
// si le worker a été coupé (l'absence d'alerte ne prouverait rien). Preuve via
// last_sync_at des comptes connectés : au moins un compte synchronisait encore
// APRÈS la fin du jour (worker vivant), et aucun compte ne s'est arrêté EN PLEIN
// jour. Les comptes sans last_sync_at (cTrader avant heartbeat) ne prouvent rien →
// ignorés (si c'est le seul compte, on s'abstient). Jour évalué = la veille (terminé).
function monitoringContinuous(accts: { status?: string; last_sync_at?: string | null }[], dayDate: string): boolean {
  const startMs = Date.parse(dayDate + 'T00:00:00Z')
  const endMs = Date.parse(dayDate + 'T23:59:59Z')
  let live = false, interrupted = false
  for (const a of accts) {
    const lsa = a.last_sync_at ? Date.parse(a.last_sync_at) : null
    if (lsa == null || isNaN(lsa)) continue
    if (lsa >= endMs) live = true
    else if (lsa >= startMs && lsa < endMs) interrupted = true
  }
  return live && !interrupted
}

export async function GET(req: NextRequest) {
  const auth = req.headers.get('authorization')
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

  // Rappel par email avant la fin des essais gratuits (Code de la consommation),
  // indépendant des push. Ne bloque jamais les nudges.
  await remindEndingTrials(service).catch(e => { console.error('[cron] rappels fin d’essai', e?.message); return 0 })

  // Seulement les users abonnés au push (sinon rien à envoyer).
  const { data: subs } = await service.from('push_subscriptions').select('user_id')
  const userIds = [...new Set((subs || []).map(s => s.user_id))]
  if (userIds.length === 0) return NextResponse.json({ ok: true, sent: 0, users: 0 })

  // Plans + emails : pour la push du dimanche, Max = « rapport hebdo prêt », sinon récap.
  const [{ data: profiles }, listed] = await Promise.all([
    service.from('user_profiles').select('user_id, plan'),
    service.auth.admin.listUsers({ perPage: 1000 }),
  ])
  const planByUser = new Map((profiles ?? []).map(p => [p.user_id, p.plan as string]))
  const emailByUser = new Map((listed.data?.users ?? []).map(u => [u.id, u.email ?? '']))

  // Comptes de connexion (pour prouver la continuité de surveillance « session propre »)
  // + préférences (les notifications positives peuvent être coupées). ctrader_accounts
  // n'a last_sync_at qu'APRÈS la migration + redéploiement worker → on lit en tolérant.
  const [mt5Res, ibkrRes, rulesRes] = await Promise.all([
    service.from('mt5_accounts').select('user_id, status, last_sync_at'),
    service.from('ibkr_accounts').select('user_id, status, last_sync_at'),
    service.from('trading_rules').select('user_id, detector_config'),
  ])
  let ctrRows: { user_id: string; status?: string; last_sync_at?: string | null }[] = []
  {
    const r = await service.from('ctrader_accounts').select('user_id, status, last_sync_at')
    if (r.error) { const r2 = await service.from('ctrader_accounts').select('user_id, status'); ctrRows = (r2.data as any) ?? [] }
    else ctrRows = (r.data as any) ?? []
  }
  // Tradovate (extension) : last_sync_at avance tant qu'un onglet Tradovate est ouvert. Un
  // onglet fermé en cours de journée compte comme une interruption (prudent : des trades
  // passés depuis le mobile n'arrivent qu'à la réouverture de l'onglet).
  const tvRes = await service.from('tradovate_accounts').select('user_id, status, last_sync_at')
  const tvRows = tvRes.error ? [] : ((tvRes.data as any) ?? [])
  // Tradovate en connexion directe : le worker écrit last_sync_at au moins chaque minute.
  const tvmRes = await service.from('tradovate_mcp_connections').select('user_id, status, last_sync_at').neq('status', 'pending')
  const tvmRows = tvmRes.error ? [] : ((tvmRes.data as any) ?? [])
  const acctsByUser = new Map<string, { status?: string; last_sync_at?: string | null }[]>()
  for (const a of [...(mt5Res.data ?? []), ...(ibkrRes.data ?? []), ...ctrRows, ...tvRows, ...tvmRows] as any[]) {
    if (!acctsByUser.has(a.user_id)) acctsByUser.set(a.user_id, [])
    acctsByUser.get(a.user_id)!.push(a)
  }
  const cfgByUser = new Map((rulesRes.data ?? []).map((r: any) => [r.user_id, r.detector_config || {}]))

  const today = new Date()
  const todayStr = today.toISOString().slice(0, 10)
  const dow = today.getUTCDay() // 0 = dimanche, 1 = lundi
  const since = new Date(Date.now() - 45 * 86_400_000).toISOString().slice(0, 10)

  let sent = 0

  for (const uid of userIds) {
    const [{ data: trades }, { data: alerts }] = await Promise.all([
      service.from('trades').select('entry_time').eq('user_id', uid).gte('entry_time', since).order('entry_time'),
      service.from('alerts').select('type, level, session_date, created_at').eq('user_id', uid).gte('session_date', since),
    ])
    const days = buildDays(trades || [], alerts || [])
    if (days.length === 0) continue

    const { data: stateRows } = await service.from('notif_state').select('kind, value').eq('user_id', uid)
    const state = new Map((stateRows || []).map(r => [r.kind, r.value]))
    const setState = (kind: string, value: string) =>
      service.from('notif_state').upsert({ user_id: uid, kind, value, updated_at: new Date().toISOString() }, { onConflict: 'user_id,kind' })

    const last = days[0]
    const lastDaysAgo = Math.floor((Date.parse(todayStr) - Date.parse(last.date)) / 86_400_000)

    // ── Messages de SOUTIEN (neutres, pas des « positifs ») — hors quota ──────
    // 1) Reprise après une session difficile (récente).
    if (lastDaysAgo <= 2 && (last.score < 40 || last.critical > 0) && state.get('hard') !== last.date) {
      await sendPushToUser(uid, 'Après une session difficile', "Aujourd'hui, reprends calmement avec ta taille habituelle et dans tes horaires.", 1, '/dashboard', 'nudge-hard')
      await setState('hard', last.date)
      sent++
    }
    // 2) Inactivité ≥ 5 jours.
    if (lastDaysAgo >= 5 && state.get('idle') !== last.date) {
      await sendPushToUser(uid, 'Ça fait un moment', `${lastDaysAgo} jours sans trader. Avant de reprendre, relis tes règles et ton dernier bilan.`, 1, '/dashboard', 'nudge-idle')
      await setState('idle', last.date)
      sent++
    }

    // ── NOTIFICATIONS POSITIVES — AU MAXIMUM UNE PAR JOUR ─────────────────────
    // On félicite le COMPORTEMENT, jamais le gain. Ton sobre, sans superlatifs.
    // Conditions : positifs non désactivés par l'utilisateur, pas déjà envoyé un
    // positif aujourd'hui. Les messages QUOTIDIENS ne portent que sur la session
    // de la VEILLE (jour terminé), exigent au moins un trade et aucune alerte de
    // niveau 3 ce jour-là. Chaque jalon ne part qu'une fois (dédup notif_state).
    const positiveOn = (cfgByUser.get(uid) as any)?.__prefs?.positive_nudges !== false
    if (positiveOn && state.get('pos_day') !== todayStr) {
      type Pick = { title: string; body: string; kind: string; dedupKey?: string; dedupVal?: string }
      let picked: Pick | null = null

      // P0 — Bilan hebdomadaire (dimanche) : résume la semaine, ne double pas le
      // rapport hebdo PDF (Max = « rapport prêt » ; Pro = récap chiffré).
      if (dow === 0) {
        const monday = new Date(today); monday.setUTCDate(today.getUTCDate() - 6); monday.setUTCHours(0, 0, 0, 0)
        const weekKey = monday.toISOString().slice(0, 10)
        const wk = days.filter(d => d.date >= weekKey && d.date <= todayStr)
        if (wk.length > 0 && state.get('weekly') !== weekKey) {
          const isMax = isMaxPlan(planByUser.get(uid)) || isVip(emailByUser.get(uid))
          picked = isMax
            ? { title: 'Ton rapport hebdo est prêt', body: 'Ta semaine est bouclée. Ton rapport hebdomadaire t\'attend dans Caldra.', kind: 'nudge-weekly', dedupKey: 'weekly', dedupVal: weekKey }
            : { title: 'Bilan de ta semaine', body: weeklyRecap(Math.round(wk.reduce((s, d) => s + d.score, 0) / wk.length), wk.filter(cleanDay).length, wk.length), kind: 'nudge-weekly', dedupKey: 'weekly', dedupVal: weekKey }
        }
      }

      const evalDay = last
      const evalYesterday = lastDaysAgo === 1 && evalDay.trades > 0 && evalDay.critical === 0

      // P1 — Série de discipline : jalons 3/5/10/20 sessions propres d'affilée.
      if (!picked && evalYesterday) {
        const streak = cleanSessionStreak(days)
        const reached = [3, 5, 10, 20].filter(m => m <= streak).pop()
        if (reached && Number(state.get('clean_streak') || 0) < reached) {
          picked = { title: 'Série de discipline', body: `${reached} sessions propres d'affilée. Ton cadre tient, continue comme ça.`, kind: 'nudge-clean-streak', dedupKey: 'clean_streak', dedupVal: String(reached) }
        }
      }

      // P2 — Garde-fou respecté : la veille, une alerte de limite (niveau 2) s'est
      // déclenchée PUIS le trader s'est arrêté (aucun trade ensuite). Deux variantes.
      if (!picked && evalYesterday) {
        const GUARD = new Set(['overtrading', 'drawdown_alert', 'last_cartridge', 'consecutive_losses'])
        const dayAlerts = (alerts || []).filter((a: any) => a.session_date === evalDay.date && (a.level ?? 1) >= 2 && GUARD.has(a.type) && a.created_at)
        if (dayAlerts.length) {
          const firstGuardMs = Math.min(...dayAlerts.map((a: any) => Date.parse(a.created_at)))
          const tradedAfter = (trades || []).some((t: any) => (t.entry_time || '').slice(0, 10) === evalDay.date && Date.parse(t.entry_time) > firstGuardMs)
          if (!tradedAfter) {
            const coolOff = dayAlerts.some((a: any) => a.type === 'consecutive_losses')
            picked = coolOff
              ? { title: 'Sang-froid', body: "Après ta série de pertes d'hier, tu as su t'arrêter. C'est exactement la bonne réaction.", kind: 'nudge-guard', dedupKey: 'guard', dedupVal: evalDay.date }
              : { title: 'Limite respectée', body: "Hier, tu as atteint ta limite et tu as su t'arrêter. C'est le bon réflexe.", kind: 'nudge-guard', dedupKey: 'guard', dedupVal: evalDay.date }
          }
        }
      }

      // P3 — Session propre : aucune alerte de niveau 2/3 la veille, ET la
      // surveillance n'a pas été interrompue (sinon l'absence d'alerte ne prouve rien).
      if (!picked && evalYesterday && evalDay.warn === 0) {
        if (monitoringContinuous(acctsByUser.get(uid) || [], evalDay.date)) {
          picked = { title: 'Session propre', body: 'Aucune alerte hier : ton cadre a tenu, quel que soit le résultat.', kind: 'nudge-clean', dedupKey: 'clean', dedupVal: evalDay.date }
        }
      }

      if (picked && (!picked.dedupKey || state.get(picked.dedupKey) !== picked.dedupVal)) {
        await sendPushToUser(uid, picked.title, picked.body, 1, '/dashboard', picked.kind, notifIcon('positive'))
        if (picked.dedupKey) await setState(picked.dedupKey, picked.dedupVal!)
        await setState('pos_day', todayStr)
        sent++
      }
    }
  }

  return NextResponse.json({ ok: true, sent, users: userIds.length })
}
