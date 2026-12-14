'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '@/lib/supabase/client'
import type { AlertRow } from '@/components/dashboard/AlertFeed'
import type { TradeRow } from '@/components/dashboard/TradeLog'
import type { DaySession } from './page'
import { alertLabel } from '@/lib/alertLabels'
import { alertTechnical } from '@/lib/alertTechnical'
import { noteOfTheDay } from '@/lib/coachNotes'
import { isMaxPlan, isPaidPlan, MAX_ONLY_DETECTORS } from '@/lib/plans'
import { DETECTOR_DEFS } from '@/lib/detectors'
import { ALERT_ICONS } from '@/lib/alertIcons'
import { alertNotif } from '@/lib/notifContent'
import { ALERT_FAMILIES, alertFamily } from '@/lib/alertFamilies'
import { PROPFIRM_PRESETS, PROPFIRM_PHASES, targetForPhase, resolvePropFirm, readCustomPropFirm, customPreset, phasesFor, CUSTOM_PROPFIRM_ID, CUSTOM_DEFAULTS, type PropFirmPhase } from '@/lib/propfirms'
import { rulesTz, tzOffsetMin, detectTz, TZ_GROUPS, tzLabel } from '@/lib/tz'
// ── Palette ────────────────────────────────────────────────────────────────────
const C_DARK = {
  red: '#9984d8', rd: 'rgba(153,132,216,.14)', rb: 'rgba(153,132,216,.32)', rg: 'rgba(153,132,216,.07)',
  bg: '#000000', sf: '#0c0d10', sf2: '#15161a',  // cartes éclaircies (2026-12-12) : visibles aussi sur écran d'ordinateur
  b: 'rgba(255,255,255,.08)', b2: 'rgba(255,255,255,.13)', b3: 'rgba(255,255,255,.24)',
  tx: '#ffffff', tm: 'rgba(255,255,255,.86)', td: 'rgba(255,255,255,.64)', te: 'rgba(255,255,255,.50)',  // te : 5,3:1 sur le noir (minimum 4,5:1)
  g: '#3fcb7f', o: '#f5a623',
  pnl: '#e8eaee',
  btn: '#ffffff', btnTx: '#000000',
  // Profondeur : en sombre, les bordures suffisent ; en clair, des ombres douces.
  sh: 'none',                                   // cartes
  shTip: '0 4px 14px rgba(0,0,0,.4)',           // info-bulles des graphiques
  shPop: '0 16px 44px rgba(0,0,0,.55)',         // panneaux, notifications, fenêtres
  ov: 'rgba(0,0,0,.62)',                        // voile derrière une fenêtre
  hv: 'rgba(255,255,255,.06)',                  // survol des lignes et boutons discrets
  up: '#3fcb7f', down: '#ef6f5e',               // courbes : au-dessus / en dessous du départ
}
// Mode clair (refait le 2026-12-13) : gris neutre sans teinte bleue, cartes blanches
// posées par une ombre légère, violet plus franc pour rester lisible sur blanc.
const C_LIGHT = {
  red: '#6b55cf', rd: 'rgba(107,85,207,.09)', rb: 'rgba(107,85,207,.26)', rg: 'rgba(107,85,207,.05)',
  bg: '#f4f4f6', sf: '#ffffff', sf2: '#f6f6f8',
  b: 'rgba(12,12,16,.08)', b2: 'rgba(12,12,16,.13)', b3: 'rgba(12,12,16,.26)',
  tx: '#0c0c10', tm: 'rgba(12,12,16,.84)', td: 'rgba(12,12,16,.72)', te: 'rgba(12,12,16,.60)',  // te : 4,7:1 sur le fond, 5,2:1 sur les cartes
  g: '#0b7a4b', o: '#b35309',
  pnl: '#0c0c10',
  btn: '#0c0c10', btnTx: '#ffffff',
  sh: '0 1px 2px rgba(12,12,16,.05), 0 2px 8px -2px rgba(12,12,16,.06)',
  shTip: '0 6px 18px rgba(12,12,16,.12), 0 1px 3px rgba(12,12,16,.08)',
  shPop: '0 22px 50px -12px rgba(12,12,16,.22), 0 4px 12px rgba(12,12,16,.06)',
  ov: 'rgba(12,12,16,.34)',
  hv: 'rgba(12,12,16,.045)',
  up: '#14965a', down: '#dc4b3b',
}
type Palette = typeof C_DARK
const ThemeCtx = createContext<Palette>(C_DARK)
// Geist partout, comme le site public (titres, interface, chiffres).
// Aucune police monospace : les chiffres s'alignent via tabular-nums.
const SANS = "var(--font-geist-sans), 'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif"
const DISPLAY = SANS
const MONO = SANS

// ── Types ──────────────────────────────────────────────────────────────────────
interface TradingRules {
  max_daily_drawdown_pct: number
  max_consecutive_losses: number
  min_time_between_entries_sec: number
  session_start: string
  session_end: string
  max_trades_per_session: number
  max_risk_per_trade_pct: number
  account_size: number
  slack_webhook_url: string | null
  tz_offset_hours: number
  timezone?: string
  telegram_bot_token?: string | null
  telegram_chat_id?: string | null
  max_leverage?: number
  require_stop_loss?: boolean
}

interface SessionStats { total_trades: number; total_pnl: number; wins: number; losses: number }

export interface JournalTrade {
  symbol: string
  direction: string
  size: number
  entry_price: number | null
  exit_price: number | null
  pnl: number | null
  entry_time: string
  exit_time: string | null
  stop_loss: number | null
}

interface DashboardClientProps {
  userId: string
  userEmail: string
  initialScore: number
  initialAlerts: AlertRow[]
  initialTrades: TradeRow[]
  initialStats: SessionStats
  yesterdayStats: { score: number; pnl: number; alerts: number } | null
  tradingRules: TradingRules | null
  apiKeyPrefix: string | null
  historicalSessions: DaySession[]
  journalTrades: JournalTrade[]
  plan: string
  userMeta: { first_name?: string; last_name?: string; phone?: string }
  ctraderConnected: boolean
  ctraderConflict?: boolean
  ctraderPending?: boolean
  lastTradeAt: string | null
  platformConnected?: boolean
  allTimePatterns?: Record<string, number>
  initialSeen?: Seen | null
  legacySeen?: boolean   // compte créé avant la mémoire sur le compte : anciennes clés locales reprises
  capitalBase?: CapitalBase | null
  initialTheme?: 'dark' | 'light'
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function computeScore(alerts: AlertRow[]): number {
  const deductions = alerts.reduce((sum, a) => {
    const level = a.level ?? a.severity ?? 1
    if (level === 3) return sum + 18
    if (level === 2) return sum + 8
    return sum + 3
  }, 0)
  return Math.max(0, 100 - deductions)
}

// Jours de trading CONSÉCUTIFS (du plus récent en remontant) avec session maîtrisée
// (score ≥ 70 ET 0 alerte critique). Jours sans trade = neutres. Sert à déclencher
// une notif de JALON ponctuelle (pas un badge permanent).
function computeDisciplineStreak(sessions: DaySession[]): number {
  const tradingDays = sessions
    .filter(s => s.tradeCount > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
  let streak = 0
  for (const s of tradingDays) {
    if (s.score >= 70 && s.criticalAlerts === 0) streak++
    else break
  }
  return streak
}
const MILESTONES = [3, 5, 7, 10, 14, 21, 30, 50, 100]

// Streaks de discipline (sobres) : jours de trading consécutifs, du plus récent, qui
// respectent une condition. Chacun déclenche bannière + notif aux paliers MILESTONES.
const STREAK_RISK_TYPES = new Set(['risk_exceeded', 'stop_not_respected', 'overleverage', 'no_stop', 'drawdown_alert', 'drawdown_override'])
const STREAK_TILT_TYPES = new Set(['revenge_sizing', 'immediate_reentry', 'averaging_down', 'euphoria_sizing', 'accelerating_frequency'])

function streakNoAlerts(sessions: DaySession[], badTypes: Set<string>): number {
  const days = sessions.filter(s => s.tradeCount > 0).sort((a, b) => b.date.localeCompare(a.date))
  let streak = 0
  for (const s of days) {
    if (s.alerts.some(a => badTypes.has(a.type))) break
    streak++
  }
  return streak
}

type StreakDef = { id: string; message: (n: number) => string; compute: (s: DaySession[]) => number }
const STREAK_DEFS: StreakDef[] = [
  { id: 'discipline', compute: computeDisciplineStreak,                  message: n => `Bravo, ${n} sessions maîtrisées d'affilée. Garde le cap.` },
  { id: 'risque',     compute: s => streakNoAlerts(s, STREAK_RISK_TYPES), message: n => `Solide, ${n} sessions sans dépasser ton risque. Ta gestion tient.` },
  { id: 'sangfroid',  compute: s => streakNoAlerts(s, STREAK_TILT_TYPES), message: n => `Beau sang-froid sur ${n} sessions sans réaction impulsive.` },
]

// ── Ce qui ne s'affiche qu'une fois ──────────────────────────────────────────────
// Message du jour (1 fois par jour), jalons (1 fois par palier atteint), rappels (1 fois
// par épisode), visite guidée et invite de connexion. Mémorisé sur le COMPTE
// (user_metadata.caldra_seen) ET sur l'appareil, et marqué dès l'affichage : une
// déconnexion, un autre navigateur ou l'app installée ne les refont pas apparaître.
type Seen = { note?: string; ms?: Record<string, number>; rem?: Record<string, string>; guide?: boolean; connect?: boolean }

function mergeSeen(a: Seen | null | undefined, b: Seen | null | undefined): Seen {
  const x = a ?? {}, y = b ?? {}
  const ms: Record<string, number> = { ...(x.ms ?? {}) }
  for (const [k, v] of Object.entries(y.ms ?? {})) ms[k] = Math.max(ms[k] ?? 0, Number(v) || 0)
  const rem: Record<string, string> = { ...(x.rem ?? {}) }
  for (const [k, v] of Object.entries(y.rem ?? {})) if (typeof v === 'string' && (!rem[k] || v > rem[k])) rem[k] = v
  const notes = [x.note, y.note].filter((n): n is string => typeof n === 'string').sort()
  return { note: notes.pop(), ms, rem, guide: !!(x.guide || y.guide), connect: !!(x.connect || y.connect) }
}

// Jour local AAAA-MM-JJ : le message du jour change à minuit chez l'utilisateur.
function localDay(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Mémoire de l'appareil : clé du compte + anciennes clés (avant la mémoire sur le compte).
// Les anciennes clés valent pour tout le navigateur, quel que soit le compte : elles ne
// sont reprises que pour les comptes qui existaient avant (withLegacy). Sinon un compte
// créé sur un appareil déjà utilisé ne verrait jamais sa visite guidée.
function readLocalSeen(userId: string, withLegacy: boolean): Seen {
  if (typeof window === 'undefined') return {}
  try {
    let own: Seen = {}
    try { own = JSON.parse(localStorage.getItem(`caldra_seen_${userId}`) || '{}') } catch {}
    if (!withLegacy) return mergeSeen(own, {})
    const legacy: Seen = { ms: {}, rem: {} }
    for (const d of STREAK_DEFS) {
      const v = Number(localStorage.getItem(`caldra_milestone_${d.id}_${userId}`) || 0)
      if (v) legacy.ms![d.id] = v
    }
    for (const k of ['idle', 'hard']) {
      const v = localStorage.getItem(`caldra_reminder_${k}_${userId}`)
      if (v) legacy.rem![k] = v
    }
    if (localStorage.getItem('caldra_note_dismissed') === new Date().toISOString().slice(0, 10)) legacy.note = localDay()
    if (localStorage.getItem('caldra_guide_seen')) legacy.guide = true
    if (localStorage.getItem('caldra-connect-hint') === 'dismissed') legacy.connect = true
    return mergeSeen(own, legacy)
  } catch { return {} }
}

// P&L déjà réalisé AVANT la fenêtre chargée (30 jours), pour que la courbe de capital
// parte du bon montant : tout l'historique, ou seulement le challenge en cours.
type CapitalBase = { before: number; beforeProp: number; propStart: string | null }

// Montants au format français : « +60 € », « −42 € », « 10 000 € », avec le vrai signe
// moins et une espace insécable avant l'euro. Décimales avec une virgule (« 1,85 »).
const NBSP = '\u00a0'
function fmtInt(v: number) { return Math.abs(Math.round(v)).toLocaleString('fr-FR') }
function fmtEur(v: number) { const r = Math.round(v); return r === 0 ? `0${NBSP}€` : `${r > 0 ? '+' : '−'}${fmtInt(r)}${NBSP}€` }
function fmtCapital(v: number) { return `${Math.round(v) < 0 ? '−' : ''}${fmtInt(v)}${NBSP}€` }
function fmtDec(v: number, digits: number) {
  return `${v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

function fmtDuration(entry: string, exit?: string | null): string {
  if (!exit) return '—'
  const diff = Math.round((new Date(exit).getTime() - new Date(entry).getTime()) / 1000)
  if (diff <= 0) return '—'
  const m = Math.floor(diff / 60), s = diff % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

function consecutiveLosses(trades: TradeRow[]): number {
  const sorted = [...trades].sort((a, b) => new Date(b.entry_time).getTime() - new Date(a.entry_time).getTime())
  let streak = 0
  for (const t of sorted) {
    if ((t.pnl ?? 0) < 0) streak++
    else break
  }
  return streak
}

// ── LiveClock ──────────────────────────────────────────────────────────────────
function LiveClock() {
  const C = useContext(ThemeCtx)
  const [time, setTime] = useState('')
  useEffect(() => {
    const update = () => setTime(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    update(); const id = setInterval(update, 1000); return () => clearInterval(id)
  }, [])
  return <span style={{ fontFamily: SANS, fontSize: 12, color: C.td }}>{time}</span>
}

// ── Icône d'alerte (glyphes de lib/alertIcons.ts, partagés avec les notifications) ──
function AlertIcon({ type, size = 13 }: { type: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ALERT_ICONS[type] ?? ALERT_ICONS.averaging_down }} />
  )
}

function trackedDetectors(plan: string | undefined, rules: TradingRules | null): string[] {
  const r = (rules ?? {}) as any
  const cfg = r.detector_config || {}
  const propActive = !!((r.prop_firm_active ?? !!r.prop_firm) && r.prop_firm)
  const max = isMaxPlan(plan)
  return DETECTOR_DEFS.map(d => d.type).filter(t =>
    (max || !MAX_ONLY_DETECTORS.has(t)) &&
    cfg?.[t]?.enabled !== false &&
    ((t !== 'consistency_rule' && t !== 'near_target_oversizing') || propActive) &&
    (t !== 'no_stop' || !!r.require_stop_loss) &&                                 // opt-in
    (t !== 'daily_target_reached' || Number(cfg?.daily_target_reached?.target) > 0) // sans objectif, jamais déclenché
  )
}

// ── Profil comportemental : hexagone des 6 familles d'alertes ─────────────────────
// Une branche par famille (lib/alertFamilies.ts). Chaque branche part de 100 et se
// creuse à chaque alerte de sa famille (N1 −15, N2 −25, N3 −40) ; la forme glisse vers
// son nouvel état quand une alerte arrive en direct.
const FAM_HIT: Record<number, number> = { 1: 15, 2: 25, 3: 40 }

function familyScores(alerts: AlertRow[]) {
  const scores = ALERT_FAMILIES.map(() => 100)
  const counts = ALERT_FAMILIES.map(() => new Map<string, number>())
  for (const a of alerts) {
    const t = a.type ?? (a as any).pattern ?? ''
    const i = ALERT_FAMILIES.findIndex(f => f.id === alertFamily(t))
    if (i < 0) continue
    const lvl = a.level ?? a.severity ?? 1
    scores[i] = Math.max(0, scores[i] - (FAM_HIT[lvl] ?? FAM_HIT[1]))
    counts[i].set(t, (counts[i].get(t) ?? 0) + 1)
  }
  return { scores, counts }
}

// Interpole les valeurs affichées vers la cible (700 ms) ; au premier rendu la forme
// part de l'hexagone plein.
function useTween(target: number[], ms = 700): number[] {
  const from = useRef<number[]>(target.map(() => 100))
  const [shown, setShown] = useState<number[]>(from.current)
  const key = target.join(',')
  useEffect(() => {
    const start = from.current
    if (start.join(',') === key) return
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms)
      const e = 1 - Math.pow(1 - k, 3)
      const cur = target.map((v, i) => start[i] + (v - start[i]) * e)
      from.current = cur
      setShown(cur)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return shown
}

function FamilyRadar({ alerts, plan, rules }: { alerts: AlertRow[]; plan?: string; rules: TradingRules | null }) {
  const C = useContext(ThemeCtx)
  const { scores, counts } = familyScores(alerts)
  const shown = useTween(scores)
  const tracked = new Set(trackedDetectors(plan, rules))
  const max = isMaxPlan(plan)
  const n = ALERT_FAMILIES.length, W = 260, H = 184, cx = 130, cy = 90, r = 54
  const ang = (i: number) => (i * 2 * Math.PI / n) - Math.PI / 2
  const pt = (i: number, rad: number): [number, number] => [cx + rad * Math.cos(ang(i)), cy + rad * Math.sin(ang(i))]
  const path = (rad: (i: number) => number) =>
    Array.from({ length: n }, (_, i) => { const [x, y] = pt(i, rad(i)); return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}` }).join(' ') + 'Z'
  const avg = shown.reduce((s, v) => s + v, 0) / n
  const col = scoreTone(avg, C)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Profil comportemental par famille d'alertes"
      style={{ width: '100%', maxWidth: 290, height: 'auto', display: 'block', margin: '2px auto 0', overflow: 'visible' }}>
      {[0.25, 0.5, 0.75, 1].map(lv => (
        <path key={lv} d={path(() => r * lv)} fill="none" stroke={lv === 1 ? C.b2 : C.b} strokeWidth={lv === 1 ? 0.8 : 0.5} />
      ))}
      {ALERT_FAMILIES.map((_, i) => { const [x, y] = pt(i, r); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={C.b} strokeWidth={0.5} /> })}
      <path d={path(i => r * Math.max(shown[i], 4) / 100)} fill={col} fillOpacity={0.13} stroke={col} strokeWidth={1.4} strokeLinejoin="round" />
      {shown.map((v, i) => { const [x, y] = pt(i, r * Math.max(v, 4) / 100); return <circle key={i} cx={x} cy={y} r={2.6} fill={col} /> })}
      {ALERT_FAMILIES.map((f, i) => {
        const [x, y] = pt(i, r + 14)
        const cos = Math.cos(ang(i)), sin = Math.sin(ang(i))
        const anchor = cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle'
        const on = f.types.some(t => tracked.has(t))
        const hit = scores[i] < 100
        const value = on ? String(Math.round(shown[i])) : f.types.some(t => !MAX_ONLY_DETECTORS.has(t)) || max ? '—' : 'Max'
        const words = f.label.split(' ')
        const label = anchor !== 'middle' && words.length > 1 ? [words[0], words.slice(1).join(' ')] : [f.label]
        const lines = [...label, value]
        const y0 = sin < -0.9 ? y + 2 - (lines.length - 1) * 12 : sin > 0.9 ? y + 8 : y - ((lines.length - 1) * 12) / 2 + 4
        const fired = [...counts[i].entries()].map(([t, c]) => `${alertLabel(t)}${c > 1 ? ` ×${c}` : ''}`)
        const tip = `${f.label} : ${f.desc}${!on ? (value === 'Max' ? '\nFamille suivie avec le plan Max.' : '\nAucune alerte active dans cette famille.') : fired.length ? `\nAujourd'hui : ${fired.join(', ')}.` : ''}`
        return (
          <g key={f.id} opacity={on ? 1 : 0.55}>
            <title>{tip}</title>
            {lines.map((ln, k) => {
              const isVal = k === lines.length - 1
              return (
                <text key={k} x={x} y={y0 + k * 12} textAnchor={anchor} fontFamily={SANS}
                  fontSize={isVal ? 11 : 10.5} fontWeight={isVal ? 600 : 400}
                  fill={isVal ? (hit ? C.tx : C.te) : (hit ? C.tm : C.td)}
                  style={{ fontVariantNumeric: 'tabular-nums' }}>{ln}</text>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}

// ── SessionLine — score comportemental dans le temps ──────────────────────────
const DAILY_RISK = 300

function llColor(score: number): string {
  if (score >= 70) return '#3fcb7f'
  if (score >= 40) return '#f5a623'
  return '#ef6f5e'
}

const LL_STATES: { pts: number[][]; idle?: boolean }[] = [
  { pts: [[0,22],[160,22],[320,22],[480,22],[640,22],[800,22]], idle: true },
  { pts: [[0,22],[130,22],[210,16],[320,9],[420,5],[500,3]] },
  { pts: [[0,22],[130,22],[210,16],[320,9],[420,5],[500,3],[590,12]] },
  { pts: [[0,22],[130,22],[210,16],[320,9],[420,5],[500,3],[590,12],[650,22]] },
  { pts: [[0,22],[130,22],[210,16],[320,9],[420,5],[500,3],[590,12],[650,22],[720,34]] },
  { pts: [[0,22],[130,22],[210,16],[320,9],[420,5],[500,3],[590,12],[650,22],[720,34],[790,41]] },
]

const MARKER_R = 3
const MARKER_MAX_X = 800 - 10  // garde le point dans le cadre (extrémité droite)

function ptsToPath(pts: number[][]): string {
  return pts.map((p, i) => (i === 0 ? 'M' : 'L') + p[0] + ' ' + p[1]).join(' ')
}
function ptsToFill(pts: number[][]): string {
  const l = pts[pts.length - 1]
  return ptsToPath(pts) + ` L${l[0]} 44 L0 44Z`
}

function SessionLine({ alerts, score, pnl }: { alerts: AlertRow[]; score: number; pnl: number }) {
  const scoreRef = useRef(score)
  const llStateRef = useRef(0)

  const pathRef = useRef<SVGPathElement>(null)
  const fillRef = useRef<SVGPathElement>(null)
  const startRef = useRef<SVGStopElement>(null)
  const endRef = useRef<SVGStopElement>(null)
  const curRef = useRef<SVGCircleElement>(null)

  useEffect(() => { scoreRef.current = score }, [score])

  useEffect(() => {
    llStateRef.current = Math.min(alerts.length, LL_STATES.length - 1)
  }, [alerts.length])

  useEffect(() => {
    let llT = 0
    let rafId: number

    function animateLine() {
      llT += 0.016
      const s = LL_STATES[llStateRef.current]
      const base = s.pts.map(p => [...p])
      let livePts: number[][]
      if (s.idle) {
        const wave = Math.sin(llT * 0.55) * 3.8 + Math.sin(llT * 1.35) * 1.4
        livePts = base.map(p => [p[0], Math.max(6, Math.min(38, p[1] + wave))])
      } else {
        const noise = Math.sin(llT * 1.4) * 1.0 + Math.sin(llT * 3.1) * 0.4
        const last = base[base.length - 1]
        const liveY = Math.max(6, Math.min(38, last[1] + noise))
        livePts = [...base.slice(0, -1), [last[0], liveY]]
      }
      // La ligne s'arrête où se trouve le point lumineux (le point EST la fin de la ligne).
      const li = livePts.length - 1
      livePts[li] = [Math.min(livePts[li][0], MARKER_MAX_X), livePts[li][1]]
      const lp = livePts[li]
      const c = llColor(scoreRef.current)
      pathRef.current?.setAttribute('d', ptsToPath(livePts))
      fillRef.current?.setAttribute('d', ptsToFill(livePts))
      pathRef.current?.setAttribute('stroke', c)
      startRef.current?.setAttribute('stop-color', c)
      endRef.current?.setAttribute('stop-color', c)
      curRef.current?.setAttribute('cx', String(lp[0]))
      curRef.current?.setAttribute('cy', String(lp[1]))
      curRef.current?.setAttribute('fill', c)
      rafId = requestAnimationFrame(animateLine)
    }

    rafId = requestAnimationFrame(animateLine)
    return () => cancelAnimationFrame(rafId)
  }, [])

  // Tracé initial = ligne centrée (idle) pour rester visible même avant le 1er frame.
  const c0 = llColor(score)
  const rawPts = LL_STATES[Math.min(alerts.length, LL_STATES.length - 1)].pts
  const initPts = rawPts.map((p, i) =>
    i === rawPts.length - 1
      ? [Math.min(p[0], MARKER_MAX_X), Math.max(6, Math.min(38, p[1]))]
      : p
  )
  const initEnd = initPts[initPts.length - 1]

  return (
    <svg width="100%" viewBox="0 0 800 44" preserveAspectRatio="none" height="44" style={{ display: 'block' }}>
      <defs>
        <linearGradient id="llg" x1="0" y1="0" x2="1" y2="0">
          <stop ref={startRef} offset="0%" stopColor={c0} stopOpacity="0.7" />
          <stop ref={endRef} offset="100%" stopColor={c0} stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <path ref={fillRef} d={ptsToFill(initPts)} fill="url(#llg)" opacity=".08" />
      <path ref={pathRef} d={ptsToPath(initPts)} fill="none" stroke={c0} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle ref={curRef} cx={initEnd[0]} cy={initEnd[1]} r={MARKER_R} fill={c0} />
    </svg>
  )
}

// ── AxisY — montants à gauche d'un graphique, en HTML à 12 px ───────────────────
// Largeur fixée par le plus long libellé (copie invisible), positions en % de la
// hauteur du tracé : le texte ne s'étire jamais, quelle que soit la taille de l'écran.
function AxisY({ labels }: { labels: { s: string; top: number }[] }) {
  const C = useContext(ThemeCtx)
  const longest = labels.reduce((a, l) => (l.s.length > a.length ? l.s : a), '')
  const txt: React.CSSProperties = { fontSize: 12, lineHeight: 1, color: C.te, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }
  return (
    <div style={{ position: 'relative', flexShrink: 0, paddingRight: 8 }}>
      <span aria-hidden="true" style={{ ...txt, display: 'block', height: 0, overflow: 'hidden', visibility: 'hidden' }}>{longest}</span>
      {labels.map((l, i) => (
        <span key={i} style={{ ...txt, position: 'absolute', right: 8, top: `${l.top}%`, transform: 'translateY(-50%)' }}>{l.s}</span>
      ))}
    </div>
  )
}

// ── PnlChart — cumulative SVG chart with Y/X axes ────────────────────────────
function PnlChart({ trades, drawdownAmt, baseline, multiDay }: { trades: TradeRow[]; drawdownAmt?: number; baseline?: number; multiDay?: boolean }) {
  const C = useContext(ThemeCtx)
  const [hover, setHover] = useState<number | null>(null)
  // Largeur réelle du tracé : décide combien d'heures tiennent en bas sans se chevaucher.
  const [plotW, setPlotW] = useState(0)
  const roRef = useRef<ResizeObserver | null>(null)
  const plotRef = useCallback((el: HTMLDivElement | null) => {
    roRef.current?.disconnect()
    roRef.current = null
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => setPlotW(e.contentRect.width))
    ro.observe(el)
    roRef.current = ro
  }, [])
  const sorted = [...trades]
    .filter(t => t.pnl != null && t.entry_time)
    .sort((a, b) => new Date(a.entry_time).getTime() - new Date(b.entry_time).getTime())

  // Mode prop firm : la courbe représente le SOLDE du compte (démarre au capital de
  // départ `baseline`) au lieu du P&L cumulé (qui démarre à 0). `base` = la référence.
  const base = baseline ?? 0
  const propMode = baseline != null

  const W = 600, H = 120
  // Montants (à gauche) et heures (en bas) en HTML à 12 px, hors du SVG : avec
  // preserveAspectRatio="none", un <text> SVG s'étirait et devenait illisible sur téléphone.
  const PXL = 2, PXR = 10, PYT = 6, PYB = 20
  const DW = W - PXL - PXR, DH = H - PYT - PYB
  const gridColor = C.b
  const fmtY = (v: number) => propMode ? fmtCapital(v) : fmtEur(v)

  if (sorted.length === 0) {
    const yMid = PYT + DH / 2
    return (
      <div style={{ display: 'flex', width: '100%', height: '100%' }}>
        <AxisY labels={[{ s: fmtY(base), top: (yMid / H) * 100 }]} />
        <svg viewBox={`0 0 ${W} ${H}`} style={{ flex: 1, minWidth: 0, height: '100%' }} preserveAspectRatio="none">
          <line x1={PXL} y1={PYT} x2={PXL} y2={H - PYB} stroke={gridColor} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <line x1={PXL} y1={H - PYB} x2={W - PXR} y2={H - PYB} stroke={gridColor} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    )
  }

  // La courbe est ancrée à l'origine (€0 en P&L cumulé, le capital de départ en
  // mode prop firm) puis évolue trade par trade — sinon elle « démarrerait » au
  // P&L du premier trade (ex. -23€ au lieu de 0€). Point d'origine sans marqueur
  // (pnl null → tooltip « Début de session »), même logique que l'EquityCurve.
  // Courbe d'un seul jour → libellés en heures ; courbe multi-jours (challenge prop
  // firm depuis le début) → libellés en dates (jj/mm).
  const fmtX = (iso: string) => multiDay
    ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
    : fmtTime(iso)
  const pts: { t: string; v: number; pnl: number | null; sym: string | null; dir: string | null }[] =
    [{ t: '', v: base, pnl: null, sym: null, dir: null }]
  let cum = 0
  for (const t of sorted) {
    cum += t.pnl ?? 0
    pts.push({ t: fmtX(t.entry_time), v: base + cum, pnl: t.pnl ?? null, sym: t.symbol ?? null, dir: t.direction ?? null })
  }

  const vals = pts.map(p => p.v)
  const rawMin = Math.min(base, ...vals), rawMax = Math.max(base, ...vals)
  const rawRange = rawMax - rawMin || 1
  const grace = rawRange * 0.08
  const minV = rawMin - grace, maxV = rawMax + grace
  const range = maxV - minV
  const n = pts.length
  const GREEN = C.up, RED = C.down
  const colorForV = (v: number) => (v >= base ? GREEN : RED)

  const xOf = (i: number) => PXL + (i / Math.max(n - 1, 1)) * DW
  const yOf = (v: number) => PYT + DH - ((v - minV) / range) * DH
  const y0 = yOf(base)
  // Fraction verticale de la ligne du zéro dans la zone de tracé → point de
  // bascule des dégradés (vert au-dessus du zéro, rouge en-dessous).
  const zf = Math.max(0, Math.min(1, (y0 - PYT) / DH))

  const xyPts = pts.map((p, i) => [xOf(i), yOf(p.v)] as [number, number])
  const polyPoints = xyPts.map(([x, y]) => `${x},${y}`).join(' ')
  const fillPath = `M${xyPts[0][0]} ${xyPts[0][1]} ${xyPts.slice(1).map(([x, y]) => `L${x} ${y}`).join(' ')} L${xOf(n - 1)} ${y0} L${xOf(0)} ${y0} Z`

  // Ticks Y équidistants : valeurs « rondes » multiples d'un pas, bornées à la
  // zone visible [minV, maxV] → écart constant entre les nombres, jamais hors cadre.
  const yTicks = (() => {
    if (rawRange < 1) return [0]
    const roughStep = rawRange / 4
    const mag = Math.pow(10, Math.floor(Math.log10(roughStep)))
    const norm = roughStep / mag
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag
    const start = Math.ceil(minV / step) * step
    const end = Math.floor(maxV / step) * step
    const ticks: number[] = []
    for (let v = start; v <= end + step * 0.001; v += step) ticks.push(Math.round(v * 1000) / 1000)
    return ticks.filter((v, i, a) => a.findIndex(x => Math.abs(x - v) < 0.01) === i)
  })()

  // Heures en bas : le point de départ n'a pas d'heure, et aucun libellé trop près du
  // dernier (ils se chevaucheraient).
  const maxLabels = plotW > 0 ? Math.max(2, Math.floor(plotW / 60)) : 4   // une heure fait ~35 px à 12 px
  const step = Math.max(1, Math.ceil((n - 1) / maxLabels))
  const xIdxSet = new Set([n - 1])
  for (let i = step; i < n - 1 - step / 2; i += step) xIdxSet.add(i)
  const xIdxs = [...xIdxSet].sort((a, b) => a - b).filter(i => pts[i].t)

  // Survol/scrub : à la souris on n'affiche l'info QUE si le curseur est sur la
  // ligne ou dans la zone colorée à cette position X ; au doigt (mobile) on suit
  // simplement la position X pour que l'info déroule pendant le glissement.
  const locate = (clientX: number, clientY: number, rect: DOMRect, isTouch: boolean) => {
    if (rect.width === 0 || rect.height === 0) return
    const xVB = ((clientX - rect.left) / rect.width) * W
    const yVB = ((clientY - rect.top) / rect.height) * H

    // Hors de la zone de tracé (gouttières / bandeau des heures) → rien.
    if (xVB < PXL || xVB > W - PXR) { setHover(null); return }

    const fi = Math.max(0, Math.min(n - 1, ((xVB - PXL) / DW) * (n - 1)))
    if (!isTouch) {
      if (yVB < PYT || yVB > H - PYB) { setHover(null); return }
      // Hauteur de la courbe interpolée à cette position X.
      const i0 = Math.floor(fi), i1 = Math.min(n - 1, i0 + 1)
      const yCurve = yOf(pts[i0].v) + (yOf(pts[i1].v) - yOf(pts[i0].v)) * (fi - i0)
      // Bande colorée = entre la courbe et la ligne du zéro, + tolérance.
      const TOL = 5
      if (yVB < Math.min(yCurve, y0) - TOL || yVB > Math.max(yCurve, y0) + TOL) { setHover(null); return }
    }
    setHover(Math.min(n - 1, Math.max(1, Math.round(fi))))   // jamais le point d'origine (index 0)
  }
  const onMove = (e: React.MouseEvent<HTMLDivElement>) => locate(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), false)
  const onTouch = (e: React.TouchEvent<HTMLDivElement>) => { const t = e.touches[0]; if (t) locate(t.clientX, t.clientY, e.currentTarget.getBoundingClientRect(), true) }

  const hp = hover != null ? pts[hover] : null
  const hx = hover != null ? xOf(hover) : 0
  const hyV = hover != null ? yOf(pts[hover].v) : 0

  // Montants de l'axe, sans doublon après arrondi à l'euro.
  const yLabels = yTicks
    .filter((v, i, a) => a.findIndex(x => fmtY(x) === fmtY(v)) === i)
    .map(v => ({ s: fmtY(v), top: (Math.max(PYT, Math.min(H - PYB, yOf(v))) / H) * 100 }))

  return (
    <div style={{ display: 'flex', width: '100%', height: '100%' }}>
      <AxisY labels={yLabels} />
      <div ref={plotRef} style={{ position: 'relative', flex: 1, minWidth: 0, touchAction: 'pan-y' }}
        onMouseMove={onMove} onMouseLeave={() => setHover(null)}
        onTouchStart={onTouch} onTouchMove={onTouch} onTouchEnd={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: '100%', display: 'block' }} preserveAspectRatio="none">
          <defs>
            {/* Ligne : la couleur suit la ligne du zéro, verte au-dessus de 0, rouge
                en dessous (bascule pile à zf). */}
            <linearGradient id="pnl-line" x1="0" y1={PYT} x2="0" y2={H - PYB} gradientUnits="userSpaceOnUse">
              <stop offset={0} stopColor={GREEN}/>
              <stop offset={zf} stopColor={GREEN}/>
              <stop offset={zf} stopColor={RED}/>
              <stop offset={1} stopColor={RED}/>
            </linearGradient>
            {/* Aplat : même bascule, faible opacité, estompé vers la ligne du zéro. */}
            <linearGradient id="pnl-fill" x1="0" y1={PYT} x2="0" y2={H - PYB} gradientUnits="userSpaceOnUse">
              <stop offset={0} stopColor={GREEN} stopOpacity="0.22"/>
              <stop offset={zf} stopColor={GREEN} stopOpacity="0.04"/>
              <stop offset={zf} stopColor={RED} stopOpacity="0.04"/>
              <stop offset={1} stopColor={RED} stopOpacity="0.22"/>
            </linearGradient>
          </defs>
          {yTicks.map(v => (
            <line key={`g${v}`} x1={PXL} y1={yOf(v)} x2={W - PXR} y2={yOf(v)} stroke={gridColor} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ))}
          <line x1={PXL} y1={PYT} x2={PXL} y2={H - PYB} stroke={gridColor} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <line x1={PXL} y1={H - PYB} x2={W - PXR} y2={H - PYB} stroke={gridColor} strokeWidth={1} vectorEffect="non-scaling-stroke" />
          {/* Mode prop firm : ligne de référence au capital de départ */}
          {propMode && <line x1={PXL} y1={y0} x2={W - PXR} y2={y0} stroke={C.b3} strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
          <path d={fillPath} fill="url(#pnl-fill)" />
          {/* Trait d'épaisseur constante (non-scaling-stroke) quelle que soit la largeur
              de l'écran ; `butt` aux extrémités, pas de pastille à l'origine. */}
          <polyline points={polyPoints} fill="none" stroke="url(#pnl-line)" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="butt" vectorEffect="non-scaling-stroke" />
          {hover != null && (
            <line x1={hx} y1={PYT} x2={hx} y2={H - PYB} stroke={C.b3} strokeWidth={1} strokeDasharray="2 2" vectorEffect="non-scaling-stroke" pointerEvents="none" />
          )}
        </svg>
        {xIdxs.map((i, k) => (
          <span key={i} style={{
            position: 'absolute', bottom: 0, left: `${(xOf(i) / W) * 100}%`,
            transform: k === xIdxs.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
            fontSize: 12, lineHeight: 1, color: C.te, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', pointerEvents: 'none',
          }}>{pts[i].t}</span>
        ))}
        {/* Point survolé en HTML : un <circle> s'étirerait en ovale. */}
        {hover != null && (
          <span style={{
            position: 'absolute', left: `${(hx / W) * 100}%`, top: `${(hyV / H) * 100}%`, width: 7, height: 7, borderRadius: '50%',
            transform: 'translate(-50%, -50%)', background: colorForV(pts[hover].v), border: `1.5px solid ${C.sf}`, pointerEvents: 'none',
          }} />
        )}
        {hp && (
          <div style={{
            position: 'absolute', left: `${Math.max(16, Math.min(84, (hx / W) * 100))}%`, top: `${(hyV / H) * 100}%`,
            transform: 'translate(-50%, calc(-100% - 10px))', pointerEvents: 'none', zIndex: 5,
            background: C.sf2, border: `.5px solid ${C.b2}`, borderRadius: 7, padding: '6px 9px',
            whiteSpace: 'nowrap', fontFamily: SANS, fontSize: 12, lineHeight: 1.45,
            boxShadow: C.shTip,
          }}>
            <div style={{ color: C.te, marginBottom: 1 }}>
              {hp.pnl == null ? (multiDay ? 'Début du challenge' : 'Début de session') : `${hp.t} · ${hp.sym} ${hp.dir}`}
            </div>
            <div><span style={{ color: C.te }}>{propMode ? 'Solde ' : 'Cumul '}</span><span style={{ color: C.tm }}>{fmtY(hp.v)}</span></div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Données de challenge prop firm (objectif, marges, jours) ─────────────────────
// Affichées directement sur la courbe « Solde du compte » (repères) + mini-bandeau,
// plus de bloc déroulant dédié. Les jalons/marges partent aussi en push (engine.ts).
type ChallengeData = {
  preset: typeof PROPFIRM_PRESETS[number]
  phase: PropFirmPhase
  capital: number
  cumPnl: number    // P&L cumulé depuis l'activation du challenge
  todayPnl: number  // P&L du jour
  daysTraded: number
}

// ── ChallengeBadge — pastille « firme · phase » cliquable → popover de suivi ──────
// Remplace le texte statique dans l'en-tête de la courbe. Au clic, ouvre un panneau
// (portal, façon débrief IA) avec l'objectif, les marges journalière/totale, le jalon
// et les jours. La courbe reste propre, le détail est à la demande.
function ChallengeBadge({ data }: { data: ChallengeData }) {
  const C = useContext(ThemeCtx)
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  const { preset, phase, capital, cumPnl, todayPnl, daysTraded } = data
  const phaseLabel = PROPFIRM_PHASES.find(p => p.id === phase)?.label ?? 'Phase 1'
  const targetPct = targetForPhase(preset, phase)
  const targetAmt = targetPct * capital / 100
  const dailyLimit = preset.daily * capital / 100
  const totalLimit = preset.total * capital / 100
  const todayLoss = Math.max(0, -todayPnl)
  const totalLoss = Math.max(0, -cumPnl)
  const dailyLeft = Math.max(0, dailyLimit - todayLoss)
  const totalLeft = Math.max(0, totalLimit - totalLoss)
  const progressPct = targetAmt > 0 ? Math.max(0, Math.min(100, Math.round(cumPnl / targetAmt * 100))) : 0
  const dailyUsedPct = dailyLimit > 0 ? Math.min(100, Math.round(todayLoss / dailyLimit * 100)) : 0
  const totalUsedPct = totalLimit > 0 ? Math.min(100, Math.round(totalLoss / totalLimit * 100)) : 0
  const fmt = fmtCapital
  // Chiffres en blanc ; la barre reste neutre tant que la marge est confortable et
  // passe au violet dès 80 % consommés (anti-biais : pas de vert sur l'écran Session).
  const barCol = (used: number) => used >= 80 ? C.red : C.b3

  const milestone = targetPct === 0
    ? 'Compte financé. Protège tes gains, respecte tes marges.'
    : progressPct >= 100 ? `Objectif ${phaseLabel} atteint. Sécurise et valide.`
    : progressPct >= 75 ? `Plus que ${fmt(Math.max(0, targetAmt - cumPnl))} pour valider la ${phaseLabel}.`
    : progressPct >= 50 ? 'À mi-chemin de ton objectif. Reste discipliné.'
    : cumPnl < 0 ? 'Tu es en repli, protège ta marge avant de viser l’objectif.'
    : `Objectif ${phaseLabel} : +${targetPct}% (${fmt(targetAmt)}).`

  const toggle = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect()
      const PW = 290
      setPos({ top: r.bottom + 8, left: Math.max(12, Math.min(window.innerWidth - PW - 12, r.right - PW)) })
    }
    setOpen(o => !o)
  }

  const Bar = ({ label, value, used, neutral }: { label: string; value: string; used: number; neutral?: boolean }) => (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
        <span style={{ fontSize: 12, color: C.td }}>{label}</span>
        <span style={{ fontSize: 12, fontFamily: SANS, color: C.tx, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
      </div>
      <div style={{ height: 7, background: C.b, borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${used}%`, background: neutral ? C.tm : barCol(used), borderRadius: 4, transition: 'width .4s' }} />
      </div>
    </div>
  )

  return (
    <>
      <button ref={btnRef} onClick={toggle} aria-expanded={open} style={{
        background: open ? C.rd : 'transparent', border: `.5px solid ${open ? C.red : C.rb}`,
        borderRadius: 6, padding: '2px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5,
        fontFamily: SANS, fontSize: 12, fontWeight: 500, color: C.red,
        whiteSpace: 'nowrap', transition: 'all .15s', WebkitTapHighlightColor: 'transparent',
      }}>
        {preset.name} · {phaseLabel}
        <span style={{ fontSize: 7, opacity: .8 }}>{open ? '▲' : '▼'}</span>
      </button>
      {open && pos && createPortal(
        <>
          <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 99998 }} />
          <div style={{
            position: 'fixed', top: pos.top, left: pos.left, width: 290, background: C.sf,
            border: `.5px solid ${C.b2}`, borderRadius: 16, overflow: 'hidden',
            boxShadow: C.shPop, zIndex: 99999, animation: 'fadeUp .18s ease', fontFamily: SANS,
          }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: 'linear-gradient(90deg, transparent, rgba(153,132,216,.9) 40%, transparent)' }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 14px', borderBottom: `.5px solid ${C.b}` }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 7 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: C.tx }}>{preset.name}</span>
                <span style={{ fontSize: 12, color: C.red, fontWeight: 600 }}>{phaseLabel}</span>
              </div>
              <button className="cd-icbtn" aria-label="Fermer" onClick={() => setOpen(false)} style={{ width: 26, height: 26 }}><Ico name="close" size={14} /></button>
            </div>
            <div style={{ padding: 14 }}>
              {targetPct > 0 && <Bar label="Objectif de profit" value={`${fmt(cumPnl)} / ${fmt(targetAmt)} · ${progressPct}${NBSP}%`} used={progressPct} neutral />}
              <Bar label="Marge avant perte journalière" value={fmt(dailyLeft)} used={dailyUsedPct} />
              <Bar label="Marge avant perte totale" value={fmt(totalLeft)} used={totalUsedPct} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 4 }}>
                <span style={{ fontSize: 12, color: C.tm, lineHeight: 1.45 }}>{milestone}</span>
                {preset.minDays > 0 && <span style={{ fontSize: 12, color: C.te, fontFamily: SANS, flexShrink: 0 }}>{daysTraded}/{preset.minDays} j</span>}
              </div>
            </div>
          </div>
        </>,
        document.body
      )}
    </>
  )
}

// ── PropFirmChip — pastille « Compte prop firm · depuis <date> » (mode actif) ────
// `start` (prop_firm_started_at) n'est renseigné QUE quand le mode est actif → sa
// présence suffit à savoir qu'on est en mode prop firm.
function PropFirmChip({ start }: { start?: string | null }) {
  const C = useContext(ThemeCtx)
  if (!start) return null
  return (
    <span style={{ fontSize: 12, fontWeight: 500, color: C.red, background: C.rd, border: `.5px solid ${C.rb}`, borderRadius: 6, padding: '2px 8px', fontFamily: SANS, whiteSpace: 'nowrap' as const }}>
      Prop firm
    </span>
  )
}

// ── CalendrierPanel ────────────────────────────────────────────────────────────
function CalendrierPanel({ sessions, propFirmStart }: { sessions: DaySession[]; propFirmStart?: string | null }) {
  const C = useContext(ThemeCtx)
  const inProp = !!propFirmStart
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [calOffset, setCalOffset] = useState(0)

  const now = new Date()
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const displayDate = new Date(now.getFullYear(), now.getMonth() + calOffset, 1)
  const year = displayDate.getFullYear()
  const month = displayDate.getMonth()
  const monthName = displayDate.toLocaleString('fr-FR', { month: 'long', year: 'numeric' })

  const firstDOW = (displayDate.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const sessionByDate: Record<string, DaySession> = {}
  for (const s of sessions) { sessionByDate[s.date] = s }

  function cellDate(d: number) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }

  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`
  const monthSessions = sessions.filter(s => (s.date || '').startsWith(monthKey)).sort((a, b) => a.date.localeCompare(b.date))
  const lastOfMonth = monthSessions[monthSessions.length - 1]
  const activeDate = selectedDate && sessionByDate[selectedDate] ? selectedDate : (lastOfMonth?.date ?? null)
  const sel = activeDate ? sessionByDate[activeDate] : null

  const weeks: { lbl: string; days: number[] }[] = []
  let weekDays: number[] = []
  let weekStart = 1
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = (new Date(year, month, d).getDay() + 6) % 7
    if (dow === 0 && weekDays.length > 0) {
      weeks.push({ lbl: `${weekStart} au ${d - 1}`, days: [...weekDays] })
      weekDays = []; weekStart = d
    }
    weekDays.push(d)
  }
  if (weekDays.length > 0) weeks.push({ lbl: `${weekStart} au ${daysInMonth}`, days: weekDays })

  const mAvg = monthSessions.length > 0 ? Math.round(monthSessions.reduce((s, d) => s + d.score, 0) / monthSessions.length) : null
  const mPnl = monthSessions.reduce((s, d) => s + d.pnl, 0)
  const mClean = monthSessions.filter(d => d.alertCount === 0).length
  const mCritical = monthSessions.filter(d => d.criticalAlerts > 0).length
  const bestDay = monthSessions.reduce<DaySession | null>((m, s) => (!m || s.score > m.score) ? s : m, null)

  const fmtDay = (iso: string) => { const t = new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); return t.charAt(0).toUpperCase() + t.slice(1) }
  const summary = monthSessions.length === 0
    ? 'Aucune session ce mois-ci. Chaque jour tradé apparaîtra ici avec son score et son P&L.'
    : `${monthSessions.length} session${monthSessions.length > 1 ? 's' : ''} ce mois-ci, ${mClean === 0 ? 'toutes avec au moins une alerte' : mClean === monthSessions.length ? 'toutes sans alerte' : `${mClean} sans alerte`}${bestDay ? `. Meilleur score : ${bestDay.score} le ${new Date(bestDay.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : ''}.`

  return (
    <div className="sl">
      <div className="sl-top">
        <div>
          <h1>Calendrier</h1>
          <p>{summary}</p>
        </div>
        <div className="sl-top-r">
          {inProp && <PropFirmChip start={propFirmStart} />}
          <div className="ca-legend">
            <span><i style={{ background: scoreTone(85, C) }} />70 et plus</span>
            <span><i style={{ background: scoreTone(55, C) }} />40 à 69</span>
            <span><i style={{ background: scoreTone(15, C) }} />moins de 40</span>
          </div>
        </div>
      </div>

      <section className="an-kpis">
        <div className="sl-card an-kpi"><div className="sl-k">Score moyen</div><b style={{ color: mAvg == null ? C.te : C.tx }}>{mAvg ?? '—'}</b><small>{mAvg == null ? 'pas encore de session' : 'sur 100'}</small></div>
        <div className="sl-card an-kpi"><div className="sl-k">Sessions</div><b>{monthSessions.length}</b><small>jours tradés</small></div>
        <div className="sl-card an-kpi"><div className="sl-k">Sessions propres</div><b>{mClean}</b><small>{mCritical > 0 ? `${mCritical} avec alerte grave` : 'aucune alerte grave'}</small></div>
        <div className="sl-card an-kpi"><div className="sl-k">P&amp;L du mois</div><b style={{ color: C.pnl }}>{monthSessions.length ? fmtEur(mPnl) : '—'}</b><small>réalisé</small></div>
      </section>

      <section className="ca-layout">
        <div className="sl-card" data-tour="calendar">
          <div className="sl-ct">
            <h2 style={{ textTransform: 'capitalize' }}>{monthName}</h2>
            <div style={{ display: 'flex', gap: 6 }}>
              {calOffset !== 0 && <button className="ca-nav ca-today" onClick={() => setCalOffset(0)}>Aujourd’hui</button>}
              <button className="ca-nav" aria-label="Mois précédent" onClick={() => setCalOffset(o => o - 1)}>‹</button>
              <button className="ca-nav" aria-label="Mois suivant" onClick={() => setCalOffset(o => o + 1)}>›</button>
            </div>
          </div>
          <div className="ca-grid ca-dow">
            {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d, i) => <div key={d} style={{ opacity: i >= 5 ? .5 : 1 }}>{d}</div>)}
          </div>
          <div className="ca-grid">
            {Array.from({ length: firstDOW }, (_, i) => <div key={`e${i}`} />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const d = i + 1
              const dateStr = cellDate(d)
              const dow = (new Date(year, month, d).getDay() + 6) % 7
              const s = sessionByDate[dateStr]
              const isToday = dateStr === todayStr
              const cls = ['ca-day', s ? 'has' : 'off', dow >= 5 && !s ? 'we' : '', activeDate === dateStr ? 'on' : '', isToday ? 'today' : ''].filter(Boolean).join(' ')
              if (!s) return <div key={d} className={cls}><span className="ca-n">{d}</span></div>
              const tone = scoreTone(s.score, C)
              return (
                <button key={d} className={cls} onClick={() => setSelectedDate(dateStr)}>
                  <span className="ca-n">{d}{s.alertCount > 0 && <i style={{ background: s.criticalAlerts > 0 ? scoreTone(0, C) : C.b3 }} />}</span>
                  <b>{s.score}</b>
                  <small>{fmtEur(s.pnl)}</small>
                  <span className="ca-bar" style={{ background: tone }} />
                  {inProp && dateStr >= propFirmStart!.slice(0, 10) && <span className="ca-pf">PF</span>}
                </button>
              )
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <div className="sl-card">
            <div className="sl-ct"><h2>Détail du jour</h2>{sel && <span>{fmtDay(activeDate!)}</span>}</div>
            {sel ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <ScoreDial score={sel.score} size={104} />
                  <div style={{ minWidth: 0 }}>
                    <div className="sl-k">P&amp;L de la session</div>
                    <div style={{ fontSize: 30, fontWeight: 500, letterSpacing: '-.03em', lineHeight: 1, color: C.pnl, fontVariantNumeric: 'tabular-nums' }}>{fmtEur(sel.pnl)}</div>
                  </div>
                </div>
                <div className="sl-sub">
                  <div><b>{sel.tradeCount}</b><small>trades</small></div>
                  <div><b>{sel.tradeCount > 0 ? `${Math.round(sel.wins / sel.tradeCount * 100)}${NBSP}%` : '—'}</b><small>réussite</small></div>
                  <div><b>{sel.alertCount}</b><small>alertes</small></div>
                </div>
                {sel.alerts.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
                    {groupAlerts(sel.alerts as any).slice(0, 4).map((a, i) => {
                      return (
                        <div key={i} className="sl-al">
                          <div className="sl-al-h" style={{ marginBottom: 0 }}>
                            <span className="sl-lvl" style={levelPill(a.level, C)}>N{a.level}</span>
                            <b>{alertLabel(a.type)}</b>
                            {a.count > 1 && <time>×{a.count}</time>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="sl-note" style={{ marginTop: 14 }}>Aucune alerte ce jour-là : session tenue de bout en bout.</div>
                )}
              </>
            ) : (
              <div className="sl-empty"><div className="ic"><Ico name="calendrier" /></div>Clique sur un jour tradé pour voir son score, son P&amp;L et ses alertes.</div>
            )}
          </div>

          <div className="sl-card">
            <div className="sl-ct"><h2>Semaine par semaine</h2><span>score moyen</span></div>
            {weeks.every(w => w.days.every(d => !sessionByDate[cellDate(d)])) ? (
              <div className="sl-note" style={{ marginTop: 0 }}>Les semaines se rempliront au fil de tes sessions.</div>
            ) : weeks.map(w => {
              const ws = w.days.map(d => sessionByDate[cellDate(d)]).filter(Boolean) as DaySession[]
              if (ws.length === 0) return null
              const avg = Math.round(ws.reduce((a, b) => a + b.score, 0) / ws.length)
              const wPnl = ws.reduce((a, b) => a + b.pnl, 0)
              return (
                <div key={w.lbl} className="sl-guard">
                  <div className="sl-guard-h"><span>Du {w.lbl} · {ws.length} session{ws.length > 1 ? 's' : ''} · <span style={{ color: C.pnl }}>{fmtEur(wPnl)}</span></span><b style={{ color: C.tx }}>{avg}</b></div>
                  <div className="sl-track"><div className="sl-fill" style={{ width: `${avg}%`, background: scoreTone(avg, C) }} /></div>
                </div>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}

// ── EquityCurve — courbe d'évolution du capital (style PnlChart) ────────────────
// Part du capital de départ (Règles, renseigné à l'onboarding) quand il est connu,
// sinon de €0. Couleur unique pilotée par la tendance des dernières sessions, rendue
// en dégradé + info par trade au survol. Pas de ligne du haut/bas ni de ligne de
// départ pointillée. Montants dans une gouttière en pixels, à gauche du tracé, assez
// large pour le plus long libellé (un capital peut faire 6 chiffres).
function EquityCurve({ trades, height, base = 0 }: { trades: JournalTrade[]; height?: number; base?: number }) {
  const C = useContext(ThemeCtx)
  const [hover, setHover] = useState<number | null>(null)
  const GREEN = C.up, RED = C.down

  const sorted = [...trades]
    .filter(t => t.pnl != null)
    .sort((a, b) => new Date(a.exit_time ?? a.entry_time).getTime() - new Date(b.exit_time ?? b.entry_time).getTime())

  if (sorted.length < 2) {
    return <div style={{ fontSize: 13, color: C.te, fontStyle: 'italic', padding: '24px 0' }}>Pas encore assez de trades fermés pour tracer la courbe.</div>
  }

  const fmtDT = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  const fmtD = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })

  // Points : départ au capital (pas de marqueur sur l'origine), puis trade par trade.
  const pts: { v: number; pnl: number | null; sym: string | null; dir: string | null; t: string }[] =
    [{ v: base, pnl: null, sym: null, dir: null, t: '—' }]
  let cum = base
  for (const tr of sorted) {
    cum += tr.pnl ?? 0
    pts.push({ v: cum, pnl: tr.pnl ?? null, sym: tr.symbol, dir: tr.direction, t: fmtDT(tr.exit_time ?? tr.entry_time) })
  }

  // Couleur = tendance des 3 dernières sessions : on additionne le résultat net
  // des 3 derniers jours de trading ; vert si la moyenne penche positif, rouge
  // si elle penche négatif. (Bucket de jour en epoch → tri numérique fiable.)
  const dayResults = new Map<number, number>()
  for (const t of sorted) {
    const d = new Date(t.exit_time ?? t.entry_time)
    const key = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
    dayResults.set(key, (dayResults.get(key) ?? 0) + (t.pnl ?? 0))
  }
  const last3 = [...dayResults.keys()].sort((a, b) => a - b).slice(-3)
  const trend = last3.reduce((a, k) => a + (dayResults.get(k) ?? 0), 0)
  const eqCol = trend > 0 ? GREEN : trend < 0 ? RED : C.tm

  const W = 600, H = 150, PXL = 2, PXR = 10, PYT = 12, PYB = 22
  const DW = W - PXL - PXR, DH = H - PYT - PYB
  const vals = pts.map(p => p.v)
  const rawMin = Math.min(base, ...vals), rawMax = Math.max(base, ...vals)
  const rawRange = rawMax - rawMin || 1
  const grace = rawRange * 0.08
  const minV = rawMin - grace, maxV = rawMax + grace
  const range = maxV - minV
  const n = pts.length
  const xOf = (i: number) => PXL + (i / (n - 1)) * DW
  const yOf = (v: number) => PYT + DH - ((v - minV) / range) * DH
  const y0 = yOf(base)
  const zf = Math.max(0, Math.min(1, (y0 - PYT) / DH))   // fraction du départ → bascule du dégradé

  const xyPts = pts.map((p, i) => [xOf(i), yOf(p.v)] as [number, number])
  const polyPoints = xyPts.map(([x, y]) => `${x},${y}`).join(' ')
  const fillPath = `M${xyPts[0][0]} ${xyPts[0][1]} ${xyPts.slice(1).map(([x, y]) => `L${x} ${y}`).join(' ')} L${xOf(n - 1)} ${y0} L${xOf(0)} ${y0} Z`

  // Ticks Y « ronds », équidistants, dans la zone visible ; au moins 3 quand c'est possible
  // (loin de zéro, un pas trop large n'en laissait parfois qu'un seul).
  const yTicks = (() => {
    if (rawRange < 1) return [Math.round(base)]
    const build = (rough: number) => {
      const mag = Math.pow(10, Math.floor(Math.log10(rough)))
      const norm = rough / mag
      const stp = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag
      const start = Math.ceil(minV / stp) * stp, end = Math.floor(maxV / stp) * stp
      const ticks: number[] = []
      for (let v = start; v <= end + stp * 0.001; v += stp) ticks.push(Math.round(v))
      return ticks.filter((v, i, a) => a.indexOf(v) === i)
    }
    const t = build(rawRange / 3)
    return t.length >= 3 ? t : build(rawRange / 5)
  })()
  // Avec un capital : montant du compte (10 240 €). Sans : P&L cumulé signé (+240 €).
  const fmtSigned = fmtEur
  const fmtY = (v: number) => base > 0 ? fmtCapital(v) : fmtSigned(v)
  const gutter = Math.round(Math.max(4, ...yTicks.map(v => fmtY(v).length)) * 7.2 + 10)  // libellés à 12 px

  // Survol/scrub : à la souris, on n'affiche l'info que si le curseur est sur la
  // ligne ou dans l'aplat ; au doigt (mobile), on suit simplement la position X
  // (la bande verticale est ignorée → le tooltip déroule pendant le glissement).
  const locate = (clientX: number, clientY: number, rect: DOMRect, isTouch: boolean) => {
    if (rect.width === 0 || rect.height === 0) return
    const xVB = ((clientX - rect.left) / rect.width) * W
    const yVB = ((clientY - rect.top) / rect.height) * H
    if (xVB < PXL || xVB > W - PXR) { setHover(null); return }
    const fi = Math.max(0, Math.min(n - 1, ((xVB - PXL) / DW) * (n - 1)))
    if (!isTouch) {
      if (yVB < PYT || yVB > H - PYB) { setHover(null); return }
      const i0 = Math.floor(fi), i1 = Math.min(n - 1, i0 + 1)
      const yCurve = yOf(pts[i0].v) + (yOf(pts[i1].v) - yOf(pts[i0].v)) * (fi - i0)
      const TOL = 6
      if (yVB < Math.min(yCurve, y0) - TOL || yVB > Math.max(yCurve, y0) + TOL) { setHover(null); return }
    }
    setHover(Math.min(n - 1, Math.max(1, Math.round(fi))))   // jamais le point d'origine (index 0)
  }
  const onMove = (e: React.MouseEvent<HTMLDivElement>) => locate(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), false)
  const onTouch = (e: React.TouchEvent<HTMLDivElement>) => { const t = e.touches[0]; if (t) locate(t.clientX, t.clientY, e.currentTarget.getBoundingClientRect(), true) }

  const hp = hover != null ? pts[hover] : null
  const hx = hover != null ? xOf(hover) : 0
  const hyV = hover != null ? yOf(pts[hover].v) : 0

  return (
    <div style={{ height: height ?? H, marginTop: 6, position: 'relative' }}>
      {/* Montants : gouttière en pixels à gauche du tracé, en HTML pour ne pas s'étirer. */}
      {yTicks.map(v => (
        <div key={v} style={{ position: 'absolute', left: 0, width: gutter, paddingRight: 8, boxSizing: 'border-box' as const, top: `${(Math.max(PYT, Math.min(H - PYB, yOf(v))) / H) * 100}%`, transform: 'translateY(-50%)', textAlign: 'right', fontSize: 12, fontFamily: SANS, color: C.te, lineHeight: 1, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{fmtY(v)}</div>
      ))}
      <div style={{ position: 'absolute', left: gutter, right: 0, top: 0, bottom: 0, touchAction: 'pan-y' }}
        onMouseMove={onMove} onMouseLeave={() => setHover(null)}
        onTouchStart={onTouch} onTouchMove={onTouch} onTouchEnd={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: '100%', display: 'block' }} preserveAspectRatio="none">
          <defs>
            {/* Aplat : dégradé d'une seule teinte, fort loin du départ, estompé à la ligne de départ. */}
            <linearGradient id="eq-fill" x1="0" y1={PYT} x2="0" y2={H - PYB} gradientUnits="userSpaceOnUse">
              <stop offset={0} stopColor={eqCol} stopOpacity="0.26" />
              <stop offset={zf} stopColor={eqCol} stopOpacity="0.02" />
              <stop offset={1} stopColor={eqCol} stopOpacity="0.26" />
            </linearGradient>
          </defs>
          <path d={fillPath} fill="url(#eq-fill)" />
          <polyline points={polyPoints} fill="none" stroke={eqCol} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {hover != null && (
            <g pointerEvents="none">
              <line x1={hx} y1={PYT} x2={hx} y2={H - PYB} stroke={C.b3} strokeWidth={0.6} strokeDasharray="2 2" />
            </g>
          )}
        </svg>
        {/* Point survolé en HTML : un <circle> s'étirerait en ovale (preserveAspectRatio="none"). */}
        {hover != null && <span style={{ position: 'absolute', left: `${(hx / W) * 100}%`, top: `${(hyV / H) * 100}%`, width: 7, height: 7, borderRadius: '50%', transform: 'translate(-50%, -50%)', background: eqCol, border: `1.5px solid ${C.sf}`, pointerEvents: 'none' }} />}
        {/* Dates début / fin */}
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, display: 'flex', justifyContent: 'space-between', paddingLeft: `${(PXL / W) * 100}%`, paddingRight: `${(PXR / W) * 100}%`, fontSize: 12, fontFamily: SANS, color: C.te }}>
          <span>{fmtD(sorted[0].exit_time ?? sorted[0].entry_time)}</span>
          <span>{fmtD(sorted[sorted.length - 1].exit_time ?? sorted[sorted.length - 1].entry_time)}</span>
        </div>
        {hp && (
          <div style={{
            position: 'absolute', left: `${Math.max(16, Math.min(84, (hx / W) * 100))}%`, top: `${(hyV / H) * 100}%`,
            transform: 'translate(-50%, calc(-100% - 9px))', pointerEvents: 'none', zIndex: 5,
            background: C.sf2, border: `.5px solid ${C.b2}`, borderRadius: 6, padding: '5px 8px',
            whiteSpace: 'nowrap', fontFamily: SANS, fontSize: 12, lineHeight: 1.5,
            boxShadow: C.shTip,
          }}>
            <div style={{ color: C.te, marginBottom: 1 }}>
              {hp.pnl == null ? 'Départ' : `${hp.t} · ${hp.sym} ${hp.dir}`}
            </div>
            {hp.pnl != null && (
              <div><span style={{ color: C.te }}>Trade </span><span style={{ color: hp.pnl > 0 ? GREEN : hp.pnl < 0 ? RED : C.tm }}>{fmtSigned(hp.pnl)}</span></div>
            )}
            <div><span style={{ color: C.te }}>{base > 0 ? 'Capital ' : 'Cumul '}</span><span style={{ color: C.tm }}>{fmtY(hp.v)}</span></div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── AnalyticsPanel ─────────────────────────────────────────────────────────────
function AnalyticsPanel({ sessions: sessionsAll, todayAlerts, journalTrades: journalTradesAll, accountSize, allTimePatterns, plan, propFirm, propFirmStart, capitalBase }: { sessions: DaySession[]; todayAlerts: AlertRow[]; journalTrades: JournalTrade[]; accountSize: number; allTimePatterns?: Record<string, number>; plan?: string; propFirm?: string | null; propFirmStart?: string | null; capitalBase?: CapitalBase | null }) {
  const C = useContext(ThemeCtx)
  // On affiche TOUJOURS la page — même sans aucune donnée. Chaque sous-bloc a son
  // propre état vide (placeholders), donc la structure reste lisible à zéro trade.

  // Mode prop firm : on scope toutes les métriques aux données depuis le démarrage du
  // compte prop firm (les données « repartent à 0 » à l'activation). Hors mode = tout.
  const inProp = !!(propFirm && propFirmStart)
  const propStartDate = propFirmStart ? propFirmStart.slice(0, 10) : ''   // prop_firm_started_at = timestamptz → on compare au jour pour l'Analytique
  const sessions = inProp ? sessionsAll.filter(s => (s.date || '') >= propStartDate) : sessionsAll
  const journalTrades = inProp ? journalTradesAll.filter(t => (t.entry_time || '').slice(0, 10) >= propStartDate) : journalTradesAll
  // Courbe de capital : part du capital des Règles (onboarding), plus le P&L déjà réalisé
  // avant la fenêtre chargée (30 jours) pour finir au capital réel. En prop firm : capital
  // du challenge, plus ce que le challenge en cours a déjà réalisé avant la fenêtre.
  const capBefore = inProp
    ? (capitalBase?.propStart && propFirmStart && Date.parse(capitalBase.propStart) === Date.parse(propFirmStart) ? capitalBase.beforeProp : 0)
    : (capitalBase?.before ?? 0)
  const capBase = accountSize > 0 ? accountSize + capBefore : 0
  // Ambiance prop firm : pas de contour coloré, seulement le filet lumineux du haut
  // (appliqué à TOUTES les cartes via la classe .ana-prop + .cflux, cf. <style> global).
  const ambBd = C.b
  const ambLn = inProp ? 'rgba(153,132,216,.9)' : C.b3

  const totalPnl = sessions.reduce((s, d) => s + d.pnl, 0)
  const avgScore = sessions.length > 0 ? Math.round(sessions.reduce((s, d) => s + d.score, 0) / sessions.length) : 0
  const sessionsAbove80 = sessions.filter(d => d.score >= 80).length
  const sessionsCritical = sessions.filter(d => d.score < 40).length
  const allAlerts = [...sessions.flatMap(d => d.alerts), ...todayAlerts.map(a => ({ type: a.type ?? '', level: a.level ?? 1 }))]

  // Patterns déclenchés sur TOUTE la durée (compteurs all-time fournis par le serveur),
  // sinon repli sur la fenêtre chargée (30 j).
  const winCounts: Record<string, number> = {}
  for (const a of allAlerts) {
    const t = a.type ?? ''
    if (t) winCounts[t] = (winCounts[t] ?? 0) + 1
  }
  // Le comportement est HUMAIN, pas lié à un compte : les patterns restent sur TOUTE
  // ta durée (all-time), même en mode prop firm. Seuls les chiffres financiers au-dessus
  // sont scopés au challenge. Repli sur la fenêtre chargée si pas de compteurs all-time.
  const patternCounts = (allTimePatterns && Object.keys(allTimePatterns).length) ? allTimePatterns : winCounts
  const allPatternEntries = Object.entries(patternCounts).sort((a, b) => b[1] - a[1])
  // Pro : 4 schémas max · Max : tous.
  const patIsMax = isMaxPlan(plan)
  const patterns = allPatternEntries.slice(0, patIsMax ? 12 : 4)
  const hiddenPatterns = patIsMax ? 0 : Math.max(0, allPatternEntries.length - 4)
  const maxCount = patterns[0]?.[1] ?? 1

  const totalTrades = sessions.reduce((s, d) => s + d.tradeCount, 0)
  const totalWins = sessions.reduce((s, d) => s + d.wins, 0)
  const winRate = totalTrades > 0 ? Math.round(totalWins / totalTrades * 100) : 0
  const totalAlerts = sessions.reduce((s, d) => s + d.alertCount, 0)
  const avgTrades = sessions.length > 0 ? fmtDec(totalTrades / sessions.length, 1) : '—'

  // Heatmap from weekday performance
  const dayNames = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven']
  const byDow: Record<number, DaySession[]> = { 0: [], 1: [], 2: [], 3: [], 4: [] }
  for (const s of sessions) {
    const dow = (new Date(s.date).getDay() + 6) % 7
    if (dow < 5) byDow[dow].push(s)
  }

  // Cumulative PnL chart
  const cumulPts = sessions.reduce<{ date: string; v: number }[]>((acc, s) => {
    const prev = acc[acc.length - 1]?.v ?? 0
    return [...acc, { date: s.date, v: prev + s.pnl }]
  }, [])

  // ── Journal de trading (métriques trade-level, 30j + aujourd'hui) ──────────────
  const jt = journalTrades.filter(t => t.pnl != null)
  const nJ = jt.length
  const jWins = jt.filter(t => (t.pnl ?? 0) > 0)
  const jLosses = jt.filter(t => (t.pnl ?? 0) < 0)
  const grossProfit = jWins.reduce((s, t) => s + (t.pnl ?? 0), 0)
  const grossLoss = Math.abs(jLosses.reduce((s, t) => s + (t.pnl ?? 0), 0))
  const jWinRate = nJ > 0 ? Math.round((jWins.length / nJ) * 100) : 0
  const avgWin = jWins.length > 0 ? grossProfit / jWins.length : 0
  const avgLoss = jLosses.length > 0 ? grossLoss / jLosses.length : 0
  const payoff = avgLoss > 0 ? avgWin / avgLoss : 0
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? Infinity : 0)
  const expectancy = nJ > 0 ? (grossProfit - grossLoss) / nJ : 0  // €/trade attendu
  const best = jt.reduce<JournalTrade | null>((m, t) => (m == null || (t.pnl ?? 0) > (m.pnl ?? 0)) ? t : m, null)
  const worst = jt.reduce<JournalTrade | null>((m, t) => (m == null || (t.pnl ?? 0) < (m.pnl ?? 0)) ? t : m, null)
  const longs = jt.filter(t => t.direction === 'long')
  const shorts = jt.filter(t => t.direction === 'short')
  const wr = (arr: JournalTrade[]) => arr.length > 0 ? Math.round(arr.filter(t => (t.pnl ?? 0) > 0).length / arr.length * 100) : 0
  // Par symbole : PnL et nb de trades
  const bySymbol = Object.entries(jt.reduce<Record<string, { pnl: number; n: number }>>((acc, t) => {
    const k = (t.symbol || '—').toUpperCase()
    acc[k] = acc[k] || { pnl: 0, n: 0 }
    acc[k].pnl += (t.pnl ?? 0); acc[k].n += 1
    return acc
  }, {})).sort((a, b) => b[1].pnl - a[1].pnl)
  const fmtPF = (v: number) => v === Infinity ? '∞' : fmtDec(v, 2)
  // Courbe d'equity trade-par-trade + max drawdown (sur l'equity réalisée)
  const jSorted = [...jt].sort((a, b) => new Date(a.exit_time ?? a.entry_time).getTime() - new Date(b.exit_time ?? b.entry_time).getTime())
  let cum = 0, peak = 0, maxDD = 0
  const equity = jSorted.map(t => { cum += t.pnl ?? 0; if (cum > peak) peak = cum; if (peak - cum > maxDD) maxDD = peak - cum; return cum })
  // Tous les chiffres en blanc (le signe + / − porte déjà le sens). Vert/rouge réservé
  // à la courbe d'equity ; les barres restent neutres et passent au violet quand
  // c'est « trop » (schémas les plus fréquents).
  const pnlCol = (_v: number) => C.tx
  const BAR = C.b3            // barres neutres
  const barTone = (pct: number) => pct >= 60 ? C.red : BAR   // violette dès 60 % de la plus grande
  const symMaxAbs = Math.max(1, ...bySymbol.map(([, d]) => Math.abs(d.pnl)))
  // Données des diagrammes additionnels
  const dowPnl = [0, 1, 2, 3, 4].map(i => (byDow[i] ?? []).reduce((a, d) => a + d.pnl, 0))
  const longPnl = longs.reduce((a, t) => a + (t.pnl ?? 0), 0)
  const shortPnl = shorts.reduce((a, t) => a + (t.pnl ?? 0), 0)

  // ── Statistiques de journal supplémentaires ──────────────────────────────────
  const maxDDpct = accountSize > 0 ? (maxDD / accountSize) * 100 : 0

  const netPnl = grossProfit - grossLoss
  const r = 22, circ = 2 * Math.PI * r
  const summary = nJ === 0
    ? (inProp ? 'Compte prop firm tout juste démarré : les métriques repartent de zéro.' : 'Aucun trade fermé pour l’instant. Tes statistiques se rempliront au fil de tes sessions.')
    : `${nJ} trade${nJ > 1 ? 's' : ''} fermé${nJ > 1 ? 's' : ''} sur ${sessions.length} session${sessions.length > 1 ? 's' : ''}${inProp ? ' du compte prop firm' : ''}. ${profitFactor >= 1 ? `Tes gains couvrent tes pertes ${fmtPF(profitFactor)} fois.` : 'Tes pertes dépassent encore tes gains.'} Score comportemental moyen : ${avgScore}.`

  return (
    <div className="sl">
      <div className="sl-top">
        <div>
          <h1>Analytique</h1>
          <p>{summary}</p>
        </div>
        <div className="sl-top-r">
          {inProp && <PropFirmChip start={propFirmStart} />}
          <span className="cd-pill">{sessions.length} session{sessions.length > 1 ? 's' : ''} · {nJ} trades</span>
        </div>
      </div>

      <section className="an-kpis">
        <div className="sl-card an-kpi">
          <div className="sl-k">P&amp;L net</div>
          <b style={{ color: pnlCol(netPnl) }}>{fmtEur(netPnl)}</b>
          <small>{nJ} trade{nJ > 1 ? 's' : ''} fermé{nJ > 1 ? 's' : ''}</small>
        </div>
        <div className="sl-card an-kpi an-donut">
          <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
            <circle cx="28" cy="28" r={r} fill="none" stroke={C.b} strokeWidth="6" />
            <circle cx="28" cy="28" r={r} fill="none" stroke={C.red} strokeWidth="6" strokeLinecap="round"
              strokeDasharray={`${circ * (jWinRate / 100)} ${circ}`} transform="rotate(-90 28 28)" />
          </svg>
          <div>
            <div className="sl-k">Taux de réussite</div>
            <b>{nJ ? `${jWinRate}${NBSP}%` : '—'}</b>
            <small>{jWins.length} gagnant{jWins.length > 1 ? 's' : ''} · {jLosses.length} perdant{jLosses.length > 1 ? 's' : ''}</small>
          </div>
        </div>
        <div className="sl-card an-kpi">
          <div className="sl-k">Profit factor</div>
          <b>{nJ ? fmtPF(profitFactor) : '—'}</b>
          <small>gains bruts ÷ pertes brutes</small>
        </div>
        <div className="sl-card an-kpi">
          <div className="sl-k">Gain attendu</div>
          <b style={{ color: nJ ? pnlCol(expectancy) : C.te }}>{nJ ? fmtEur(expectancy) : '—'}</b>
          <small>en moyenne par trade</small>
        </div>
      </section>

      <section className="an-eq">
        <div className="sl-card" data-tour="equity">
          <div className="sl-ct"><h2>Évolution du capital</h2><span>{capBase > 0 ? (capBefore !== 0 ? `sur 30 jours, depuis ${fmtCapital(capBase)}` : `capital de départ ${fmtCapital(capBase)}`) : 'P&L cumulé, trade par trade'}</span></div>
          <EquityCurve trades={jt} height={236} base={capBase} />
        </div>
        <div className="sl-card an-side">
          <div className="sl-ct"><h2>Risque et rendement</h2></div>
          {([
            { k: 'Drawdown max', v: maxDD > 0 ? fmtEur(-maxDD) : '—', s: maxDD > 0 ? `${fmtDec(maxDDpct, 1)}${NBSP}% du capital` : 'pire creux depuis un sommet' },
            { k: 'R:R réalisé', v: avgLoss > 0 ? fmtPF(payoff) : '—', s: 'gain moyen ÷ perte moyenne' },
            { k: 'Gain moyen', v: jWins.length ? fmtEur(avgWin) : '—', s: `sur ${jWins.length} gagnant${jWins.length > 1 ? 's' : ''}` },
            { k: 'Perte moyenne', v: jLosses.length ? fmtEur(-avgLoss) : '—', s: `sur ${jLosses.length} perdant${jLosses.length > 1 ? 's' : ''}` },
          ]).map(it => (
            <div key={it.k} className="an-row">
              <div><span>{it.k}</span><small>{it.s}</small></div>
              <b>{it.v}</b>
            </div>
          ))}
        </div>
      </section>

      <section className="an-two">
        <div className="sl-card">
          <div className="sl-ct"><h2>Par instrument</h2><span>barre = ampleur du P&amp;L</span></div>
          {bySymbol.length === 0 ? (
            <div className="sl-empty"><div className="ic"><Ico name="analytics" /></div>Aucun trade fermé pour l’instant.</div>
          ) : (
            <>
              {bySymbol.slice(0, 6).map(([sym, d]) => (
                <div key={sym} className="sl-guard">
                  <div className="sl-guard-h"><span>{sym} <span style={{ color: C.te }}>· {d.n} trade{d.n > 1 ? 's' : ''}</span></span><b style={{ color: pnlCol(d.pnl) }}>{fmtEur(d.pnl)}</b></div>
                  <div className="sl-track"><div className="sl-fill" style={{ width: `${Math.max(2, Math.abs(d.pnl) / symMaxAbs * 100)}%`, background: barTone(Math.abs(d.pnl) / symMaxAbs * 100) }} /></div>
                </div>
              ))}
              <div className="an-bw">
                <div><small>Meilleur trade</small><b style={{ color: best ? pnlCol(best.pnl ?? 0) : C.te }}>{best ? fmtEur(best.pnl ?? 0) : '—'}</b><span>{best?.symbol ?? ''}</span></div>
                <div><small>Pire trade</small><b style={{ color: worst ? pnlCol(worst.pnl ?? 0) : C.te }}>{worst ? fmtEur(worst.pnl ?? 0) : '—'}</b><span>{worst?.symbol ?? ''}</span></div>
              </div>
            </>
          )}
        </div>

        <div className="sl-card">
          <div className="sl-ct"><h2>Comportement</h2><span>score moyen {avgScore}</span></div>
          <div className="sl-k">Score moyen par jour de semaine</div>
          <div className="sl-mini" style={{ marginTop: 0, marginBottom: 20 }}>
            {dayNames.map((name, i) => {
              const ds = byDow[i] ?? []
              const avg = ds.length > 0 ? Math.round(ds.reduce((s, d) => s + d.score, 0) / ds.length) : null
              return (
                <div key={name}>
                  <b style={{ color: avg == null ? C.te : C.tx }}>{avg ?? '—'}</b>
                  <small>{name}</small>
                </div>
              )
            })}
          </div>
          <div className="sl-k">Schémas les plus fréquents</div>
          {patterns.length === 0 ? (
            <div className="sl-note" style={{ marginTop: 0 }}>Aucun schéma détecté pour l’instant.</div>
          ) : patterns.map(([type, count]) => {
            const pct = Math.round((count / maxCount) * 100)
            return (
              <div key={type} className="an-pat">
                <span title={alertLabel(type)}>{alertLabel(type)}</span>
                <div className="sl-track"><div className="sl-fill" style={{ width: `${pct}%`, background: barTone(pct) }} /></div>
                <b>{count}×</b>
              </div>
            )
          })}
          {hiddenPatterns > 0 && (
            <div className="sl-note">+ {hiddenPatterns} autre{hiddenPatterns > 1 ? 's' : ''} schéma{hiddenPatterns > 1 ? 's' : ''}, visible{hiddenPatterns > 1 ? 's' : ''} avec le plan <span style={{ color: C.tx }}>Max</span>.</div>
          )}
        </div>
      </section>

      <section className="an-two">
        <div className="sl-card">
          <div className="sl-ct"><h2>Long ou short</h2><span>P&amp;L et réussite par sens</span></div>
          {(() => {
            const m = Math.max(1, Math.abs(longPnl), Math.abs(shortPnl))
            return [
              { k: 'Long', pnl: longPnl, w: wr(longs), n: longs.length },
              { k: 'Short', pnl: shortPnl, w: wr(shorts), n: shorts.length },
            ].map(row => (
              <div key={row.k} className="an-ls">
                <div className="an-ls-h">
                  <span>{row.k}</span>
                  <b style={{ color: row.n ? pnlCol(row.pnl) : C.te }}>{row.n ? fmtEur(row.pnl) : '—'}</b>
                </div>
                <div className="sl-track" style={{ height: 8 }}><div className="sl-fill" style={{ width: `${Math.abs(row.pnl) / m * 100}%`, background: row.n ? barTone(Math.abs(row.pnl) / m * 100) : BAR }} /></div>
                <small>{row.n} trade{row.n > 1 ? 's' : ''} · {row.n ? `${row.w} % de réussite` : 'aucun trade'}</small>
              </div>
            ))
          })()}
        </div>

        <div className="sl-card">
          <div className="sl-ct"><h2>P&amp;L par jour de semaine</h2><span>sur la période</span></div>
          {(() => {
            const m = Math.max(1, ...dowPnl.map(v => Math.abs(v)))
            return (
              <div className="an-dow">
                {dayNames.map((name, i) => {
                  const v = dowPnl[i]
                  const h = Math.abs(v) / m * 100
                  return (
                    <div key={name}>
                      <span style={{ color: v === 0 ? C.te : pnlCol(v) }}>{Math.round(v) === 0 ? '0' : `${v > 0 ? '+' : '−'}${fmtInt(v)}`}</span>
                      <div className="an-dow-bar"><i style={{ height: `${Math.max(v === 0 ? 0 : 3, h)}%`, background: v === 0 ? BAR : barTone(h) }} /></div>
                      <small>{name}</small>
                    </div>
                  )
                })}
              </div>
            )
          })()}
        </div>
      </section>
    </div>
  )
}

// ── RapportsPanel ──────────────────────────────────────────────────────────────
function RapportsPanel({ plan, onUpgrade }: { plan: string; onUpgrade: () => void }) {
  const [loading, setLoading] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const isMax = isMaxPlan(plan)

  const toISODate = (d: Date) => d.toISOString().split('T')[0]

  function getWeekMonday(offsetWeeks = 0): Date {
    const now = new Date()
    const dow = now.getDay()
    const diff = dow === 0 ? -6 : 1 - dow
    const monday = new Date(now)
    monday.setDate(now.getDate() + diff + offsetWeeks * 7)
    monday.setHours(0, 0, 0, 0)
    return monday
  }
  function frWeekLabel(monday: Date): string {
    const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6)
    const fmtStart = monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
    const fmtEnd = sunday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    return `Du ${fmtStart} au ${fmtEnd}`
  }
  const getMonthStart = (offsetMonths = 0) => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1)
  }
  const toISOMonth = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  const frMonthLabel = (d: Date) => d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })

  async function download(key: string, query: string, filename: string) {
    setLoading(key); setFailed(null)
    try {
      const res = await fetch(`/api/report/weekly?${query}`)
      if (!res.ok) throw new Error('Erreur génération PDF')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = filename
      document.body.appendChild(a); a.click(); document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {
      setFailed(key)
    } finally {
      setLoading(null)
    }
  }

  const months = [getMonthStart(-1), getMonthStart(-2), getMonthStart(-3)]
  const weeks = [getWeekMonday(-1), getWeekMonday(-2), getWeekMonday(-3), getWeekMonday(-4)]

  // Appelée comme une fonction (pas comme un composant) : pas de remontage à chaque rendu.
  const row = (title: string, sub: string, k: string, query: string, filename: string) => (
    <div key={k} className="rp-row">
      <div className="rp-ic"><Ico name="rapports" /></div>
      <div>
        <b>{title.charAt(0).toUpperCase() + title.slice(1)}</b>
        <small style={failed === k ? { color: DANGER } : undefined}>{failed === k ? 'La génération a échoué. Réessaie dans un instant.' : sub}</small>
      </div>
      <button className="btn btn-s btn-sm" onClick={() => download(k, query, filename)} disabled={loading === k}>
        <Ico name="download" size={14} />{loading === k ? 'Génération…' : 'PDF'}
      </button>
    </div>
  )

  const contents = [
    { ic: 'session', t: 'Synthèse', d: 'Ton score moyen, ton P&L, ta réussite et tes alertes, un résumé rédigé et la comparaison avec la période précédente.' },
    { ic: 'analytics', t: 'Performance', d: 'L’évolution de ton capital, ton score au fil de la période, tes résultats par instrument et par sens, les métriques de ton journal.' },
    { ic: 'regles', t: 'Comportement', d: 'Tes journées de trading, ton profil sur les 6 familles d’alertes, le détail des alertes et des recommandations concrètes.' },
    { ic: 'calendrier', t: 'Journal', d: 'La liste complète de tes trades de la période, avec les alertes que chacun a déclenchées.' },
  ]

  return (
    <div className="sl sl-narrow">
      <div className="sl-top">
        <div>
          <h1>Rapports</h1>
          <p>Un PDF par période, généré à la demande : tes sessions, ton P&amp;L, tes alertes et le journal complet de tes trades.</p>
        </div>
      </div>

      <section className="an-two">
        <div className="sl-card" data-tour="reports">
          <div className="sl-ct"><h2>Rapports mensuels</h2></div>
          <div className="rp-list">
            {months.map((d, i) => row(
              frMonthLabel(d),
              i === 0 ? 'Mois précédent' : `Il y a ${i + 1} mois`,
              `month-${toISOMonth(d)}`,
              `period=month&month=${toISOMonth(d)}`,
              `caldra-rapport-mensuel-${toISOMonth(d)}.pdf`,
            ))}
          </div>
        </div>

        <div className="sl-card">
          <div className="sl-ct"><h2>Rapports hebdomadaires</h2>{!isMax && <span className="tag max">Max</span>}</div>
          {isMax ? (
            <div className="rp-list">
              {weeks.map((monday, i) => row(
                frWeekLabel(monday),
                i === 0 ? 'Semaine précédente' : `Il y a ${i + 1} semaines`,
                `week-${toISODate(monday)}`,
                `period=week&week_start=${toISODate(monday)}`,
                `caldra-rapport-hebdo-${toISODate(monday)}.pdf`,
              ))}
            </div>
          ) : (
            <div className="upsell">
              <p>Le rapport <b>hebdomadaire</b> fait le point chaque semaine au lieu de chaque mois, pour corriger un écart avant qu’il ne s’installe. Il est inclus dans le plan <b>Max</b>.</p>
              <button className="btn btn-p btn-sm" onClick={onUpgrade}>Voir le plan Max</button>
            </div>
          )}
        </div>
      </section>

      <div className="sl-card">
        <div className="sl-ct"><h2>Dans chaque rapport</h2></div>
        <div className="rp-what">
          {contents.map(c => (
            <div key={c.t}>
              <div className="rp-ic"><Ico name={c.ic} size={15} /></div>
              <b>{c.t}</b>
              <p>{c.d}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── IntegrationsPanel ──────────────────────────────────────────────────────────
// « 1 compte réel suivi », « 2 comptes suivis : 1 réel, 1 démo »
function ctEnvsLabel(envs: string[]): string {
  if (!envs.length) return 'Compte relié en lecture seule.'
  const live = envs.filter(e => e !== 'demo').length
  const demo = envs.length - live
  if (envs.length === 1) return live ? '1 compte réel suivi, en lecture seule.' : '1 compte démo suivi, en lecture seule.'
  const parts = [live && `${live} réel${live > 1 ? 's' : ''}`, demo && `${demo} démo`].filter(Boolean).join(', ')
  return `${envs.length} comptes suivis en lecture seule : ${parts}.`
}

function IntegrationsPanel({ apiKeyPrefix, initialWebhook, ctraderConn, setCtraderConn, ctraderConflict, ctraderPending, userId, lastTradeAt, plan, initialTgToken, initialTgChat, propFirmStart, onUpgrade }: { onUpgrade?: () => void; apiKeyPrefix: string | null; initialWebhook: string | null; ctraderConn: boolean; setCtraderConn: (v: boolean) => void; ctraderConflict?: boolean; ctraderPending?: boolean; userId: string; lastTradeAt: string | null; plan?: string; initialTgToken?: string | null; initialTgChat?: string | null; propFirmStart?: string | null }) {
  const C = useContext(ThemeCtx)

  // « à l'instant », « il y a 4 min », « il y a 2 h », « il y a 3 j »
  const relTime = (iso: string) => {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
    return mins < 1 ? "à l'instant" : mins < 60 ? `il y a ${mins} min` : mins < 1440 ? `il y a ${Math.floor(mins / 60)} h` : `il y a ${Math.floor(mins / 1440)} j`
  }

  // Indicateur de santé : « est-ce que Caldra reçoit bien tes trades ? »
  const health = (() => {
    if (!lastTradeAt) return { dot: C.b3, color: C.te, text: "Aucun trade reçu pour l'instant. Les trades apparaissent ici dès qu'une plateforme est connectée et qu'un trade est passé." }
    const diffMs = Date.now() - new Date(lastTradeAt).getTime()
    const rel = relTime(lastTradeAt)
    return diffMs < 86_400_000
      ? { dot: C.g, color: C.g, text: `Données actives · dernier trade reçu ${rel}.` }
      : { dot: '#f59e0b', color: '#f59e0b', text: `Dernier trade reçu ${rel}. En cas de session en cours, vérifier que la plateforme (ou l'EA) tourne bien.` }
  })()
  const [prefix, setPrefix]     = useState(apiKeyPrefix)
  const [newKey, setNewKey]     = useState<string|null>(null)
  const [keyCopied, setKeyCopied] = useState(false)
  const [keyLoading, setKeyLoading] = useState(false)
  const [keyConfirm, setKeyConfirm] = useState(false)
  const hasKey = !!prefix
  const [webhookUrl, setWebhookUrl] = useState(initialWebhook ?? '')
  const [tgToken, setTgToken] = useState(initialTgToken ?? '')
  const [tgChat, setTgChat] = useState(initialTgChat ?? '')
  const intIsMax = isMaxPlan(plan)
  const notifInp: React.CSSProperties = { width: '100%', background: C.bg, border: `.5px solid ${C.b2}`, borderRadius: 8, padding: '10px 13px', color: C.tx, fontSize: 12.5, fontFamily: SANS, boxSizing: 'border-box' }

  const [webhookSave, setWebhookSave] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [webhookErr, setWebhookErr] = useState('')
  const [savedHook, setSavedHook] = useState(!!initialWebhook)
  const [savedTg, setSavedTg] = useState(!!(initialTgToken && initialTgChat))

  const [ctDisconnecting, setCtDisconnecting] = useState(false)

  // Statut cTrader live : l'état serveur est figé au chargement de la page. Tant
  // que ce n'est pas résolu (ni connecté ni conflit), on poll pour faire basculer
  // "connexion en cours" → "connecté" ou "conflit" sans rafraîchir la page.
  const [ctLive, setCtLive] = useState<{ connected: boolean; pending: boolean; conflict: boolean }>(
    { connected: ctraderConn, pending: !!ctraderPending, conflict: !!ctraderConflict }
  )
  useEffect(() => {
    setCtLive({ connected: ctraderConn, pending: !!ctraderPending, conflict: !!ctraderConflict })
  }, [ctraderConn, ctraderPending, ctraderConflict])
  const [ctEnvs, setCtEnvs] = useState<string[]>([])   // environnement de chaque compte suivi (live / demo)
  useEffect(() => {
    // On arrête de poller UNIQUEMENT une fois connecté (une dernière lecture sert à
    // lister les comptes suivis). En conflit OU en attente, on continue : si le
    // conflit se libère côté worker, le dashboard bascule en "connecté" sans refresh.
    const supabase = createClient()
    let alive = true
    const poll = async () => {
      const { data } = await supabase.from('ctrader_accounts').select('ctid_trader_account_id,status,environment').eq('user_id', userId)
      if (!alive || !data) return
      const conflict = data.some((r: any) => r.status === 'conflict')
      const resolvedRows = data.filter((r: any) => r.ctid_trader_account_id != null)
      const connected = resolvedRows.length > 0 && !conflict
      setCtEnvs(resolvedRows.map((r: any) => String(r.environment || 'live')))
      setCtLive({ connected, pending: data.length > 0 && !resolvedRows.length && !conflict, conflict })
      if (connected) setCtraderConn(true)
    }
    poll()
    if (ctLive.connected) return () => { alive = false }
    const id = setInterval(poll, 5000)
    return () => { alive = false; clearInterval(id) }
  }, [ctLive.connected, setCtraderConn])

  async function disconnectCtrader() {
    setCtDisconnecting(true)
    await fetch('/api/ctrader/disconnect', { method: 'POST' })
    setCtraderConn(false)
    setCtLive({ connected: false, pending: false, conflict: false })
    setCtEnvs([])
    setCtDisconnecting(false)
  }

  // ── Tradovate : connexion directe (serveur MCP de NinjaTrader, lu par le worker) ou
  // extension Chrome « Caldra pour Tradovate » (secours). Une seule méthode à la fois : la
  // connexion directe délie l'extension, relier l'extension retire la connexion directe.
  // Extension : heartbeat (last_sync_at) au plus une fois par minute tant qu'un onglet
  // Tradovate est ouvert. Directe : last_sync_at écrit par le worker au moins chaque minute.
  // Colonnes listées une à une : seules les colonnes d'état sont lisibles côté client.
  const [tvRow, setTvRow] = useState<{ status: string | null; last_sync_at: string | null; account_names: string[] | null } | null>(null)
  const [tvMcp, setTvMcp] = useState<{ environment: string; status: string; last_sync_at: string | null; account_names: string[] | null; last_error: string | null }[]>([])
  const [tvChecked, setTvChecked] = useState(false)
  const [tvSaving, setTvSaving] = useState(false)
  useEffect(() => {
    const supabase = createClient()
    let alive = true
    const poll = async () => {
      const [ext, mcp] = await Promise.all([
        supabase.from('tradovate_accounts').select('status, last_sync_at, account_names').eq('user_id', userId),
        supabase.from('tradovate_mcp_connections').select('environment, status, last_sync_at, account_names, last_error').eq('user_id', userId),
      ])
      if (!alive) return
      if (!ext.error && ext.data) setTvRow(ext.data.length > 0 ? (ext.data[0] as any) : null)
      if (!mcp.error && mcp.data) setTvMcp((mcp.data as any[]).filter(r => r.status !== 'pending'))
      if (!ext.error || !mcp.error) setTvChecked(true)
    }
    poll()
    const id = setInterval(poll, 15000)
    return () => { alive = false; clearInterval(id) }
  }, [userId])

  async function disconnectTradovate() {
    if (!confirm('Déconnecter Tradovate ? Caldra ne recevra plus ces trades.')) return
    setTvSaving(true)
    if (tvMcp.length) await fetch('/api/tradovate/mcp/disconnect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {})
    if (tvRow) {
      await fetch('/api/tradovate/disconnect', { method: 'POST' }).catch(() => {})
      // Délie aussi l'extension si elle est installée dans ce navigateur.
      try { window.postMessage({ source: 'caldra-app', type: 'tv:unpair' }, window.location.origin) } catch {}
    }
    setTvRow(null)
    setTvMcp([])
    setTvSaving(false)
  }

  // ── MT5 par identifiants (worker Python) ──────────────────────────────────
  const [mt5Status, setMt5Status] = useState<string | null>(null)   // null | pending | connected | auth_failed | error | broker_unavailable
  const [mt5Has, setMt5Has] = useState(false)                        // une connexion existe en base
  const [mt5Info, setMt5Info] = useState<{ login: string; server: string; sync: string | null } | null>(null)
  const [mt5Saving, setMt5Saving] = useState(false)
  const [mt5Checked, setMt5Checked] = useState(false)   // 1re lecture faite (évite d'afficher le bouton au mauvais moment)
  useEffect(() => {
    const supabase = createClient()
    let alive = true
    const poll = async () => {
      const { data } = await supabase.from('mt5_accounts').select('status, mt5_login, mt5_server, last_sync_at').eq('user_id', userId)
      if (!alive || !data) return
      setMt5Has(data.length > 0)
      setMt5Status(data.length > 0 ? (data[0] as any).status ?? 'pending' : null)
      setMt5Info(data.length > 0 ? { login: (data[0] as any).mt5_login, server: (data[0] as any).mt5_server, sync: (data[0] as any).last_sync_at ?? null } : null)
      setMt5Checked(true)
    }
    poll()
    const id = setInterval(poll, 5000)
    return () => { alive = false; clearInterval(id) }
  }, [userId])

  async function disconnectMt5() {
    setMt5Saving(true)
    await fetch('/api/mt5/disconnect', { method: 'POST' })
    setMt5Has(false); setMt5Status(null); setMt5Info(null)
    setMt5Saving(false)
  }

  // ── Interactive Brokers via Flex Web Service (worker Node) ────────────────────
  const [ibkrStatus, setIbkrStatus] = useState<string | null>(null)   // null | pending | connected | auth_failed | error
  const [ibkrHas, setIbkrHas] = useState(false)
  const [ibkrSaving, setIbkrSaving] = useState(false)
  const [ibkrChecked, setIbkrChecked] = useState(false)
  const [ibkrSync, setIbkrSync] = useState<string | null>(null)
  useEffect(() => {
    const supabase = createClient()
    let alive = true
    const poll = async () => {
      const { data } = await supabase.from('ibkr_accounts').select('status, last_sync_at').eq('user_id', userId)
      if (!alive || !data) return
      setIbkrHas(data.length > 0)
      setIbkrStatus(data.length > 0 ? (data[0] as any).status ?? 'pending' : null)
      setIbkrSync(data.length > 0 ? (data[0] as any).last_sync_at ?? null : null)
      setIbkrChecked(true)
    }
    poll()
    const id = setInterval(poll, 5000)
    return () => { alive = false; clearInterval(id) }
  }, [userId])

  async function disconnectIbkr() {
    setIbkrSaving(true)
    await fetch('/api/ibkr/disconnect', { method: 'POST' })
    setIbkrHas(false); setIbkrStatus(null)
    setIbkrSaving(false)
  }

  async function genKey() {
    setKeyLoading(true); setNewKey(null); setKeyConfirm(false)
    const d = await fetch('/api/api-key', { method: 'POST' }).then(r => r.json())
    setNewKey(d.key); setPrefix(d.key_prefix); setKeyLoading(false)
  }
  async function revokeKey() {
    setKeyLoading(true)
    await fetch('/api/api-key', { method: 'DELETE' })
    setPrefix(null); setNewKey(null); setKeyLoading(false)
  }
  async function copyKey() {
    if (!newKey) return
    await navigator.clipboard.writeText(newKey)
    setKeyCopied(true); setTimeout(() => setKeyCopied(false), 2000)
  }

  function downloadBot() {
    const key = newKey ?? 'PASTE_YOUR_FULL_API_KEY_HERE'
    const cs = `using System;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using System.Globalization;
using cAlgo.API;

namespace CaldraBot
{
    [Robot(TimeZone = TimeZones.UTC, AccessRights = AccessRights.FullAccess)]
    public class CaldraBot : Robot
    {
        [Parameter("Caldra API Key", DefaultValue = "${key}")]
        public string CaldraApiKey { get; set; }

        private static readonly new HttpClient Http = new HttpClient();

        protected override void OnStart()
        {
            Http.DefaultRequestHeaders.Remove("x-caldra-key");
            Http.DefaultRequestHeaders.Add("x-caldra-key", CaldraApiKey);
            Positions.Closed += OnPositionClosed;
            Print("Caldra: bot démarré");
        }

        private void OnPositionClosed(PositionClosedEventArgs args)
        {
            var pos = args.Position;
            var direction = pos.TradeType == TradeType.Buy ? "long" : "short";
            var entryTime = pos.EntryTime.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ");
            var exitTime  = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ");
            // Prix de sortie calculé depuis le PnL brut et le volume
            var pips      = pos.GrossProfit / (pos.Quantity * pos.Symbol.PipValue);
            var exitPx    = pos.TradeType == TradeType.Buy
                ? pos.EntryPrice + pips * pos.Symbol.PipSize
                : pos.EntryPrice - pips * pos.Symbol.PipSize;
            var exitPrice = exitPx.ToString(CultureInfo.InvariantCulture);

            var json = string.Format(
                "{{\\"symbol\\":\\"{0}\\",\\"direction\\":\\"{1}\\",\\"size\\":{2},\\"entry_price\\":{3},\\"exit_price\\":{4},\\"entry_time\\":\\"{5}\\",\\"exit_time\\":\\"{6}\\",\\"pnl\\":{7}}}",
                pos.SymbolName, direction,
                pos.Quantity.ToString(CultureInfo.InvariantCulture),
                pos.EntryPrice.ToString(CultureInfo.InvariantCulture),
                exitPrice, entryTime, exitTime,
                pos.GrossProfit.ToString(CultureInfo.InvariantCulture)
            );

            Task.Run(async () => {
                try {
                    var res = await Http.PostAsync("https://getcaldra.com/api/ingest",
                        new StringContent(json, Encoding.UTF8, "application/json"));
                    Print(string.Format("Caldra: {0} {1} — PnL={2} ({3})",
                        pos.SymbolName, direction, pos.GrossProfit, (int)res.StatusCode));
                } catch (Exception e) { Print("Caldra erreur: " + e.Message); }
            });
        }

        protected override void OnStop() { }
    }
}`
    const blob = new Blob([cs], { type: 'text/plain' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = 'CaldraBot.cs'; a.click()
    URL.revokeObjectURL(url)
  }

  async function saveWebhook() {
    if (webhookSave === 'saving') return
    setWebhookSave('saving')
    try {
      const current = await fetch('/api/rules').then(r => r.json())
      const res = await fetch('/api/rules', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...current, slack_webhook_url: webhookUrl || null, telegram_bot_token: (intIsMax && tgToken) || null, telegram_chat_id: (intIsMax && tgChat) || null }),
      })
      setWebhookSave(res.ok ? 'saved' : 'error')
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setWebhookErr(typeof j?.error === 'string' ? j.error : '')
      }
      if (res.ok) {
        setSavedHook(!!webhookUrl)
        setSavedTg(!!(intIsMax && tgToken && tgChat))
        setTimeout(() => setWebhookSave('idle'), 3000)
      }
    } catch {
      setWebhookErr('')
      setWebhookSave('error')
    }
  }

  // ── Rendu ─────────────────────────────────────────────────────────────────────
  // Statuts : ok (vert), wait (orange, pulsé si en cours), err (rouge), off (neutre).
  type Tone = 'ok' | 'wait' | 'err' | 'off'
  const toneCol = (t: Tone) => t === 'ok' ? C.g : t === 'wait' ? C.o : t === 'err' ? DANGER : C.te
  const badge = (label: string, tone: Tone, pulse = false) => (
    <span className={`st${pulse ? ' pulse' : ''}`} style={{ color: toneCol(tone), borderColor: `${toneCol(tone)}40`, background: tone === 'off' ? 'transparent' : `${toneCol(tone)}10` }}><i />{label}</span>
  )

  // Badge uniquement quand une connexion existe (connectée, en cours ou en erreur).
  const mt5Badge = !mt5Checked || !mt5Has ? null
    : mt5Status === 'connected' ? badge('Connecté', 'ok')
    : mt5Status === 'auth_failed' ? badge('Identifiants refusés', 'err')
    : mt5Status === 'error' ? badge('Erreur', 'err')
    : mt5Status === 'broker_unavailable' ? badge('Broker bientôt disponible', 'wait')
    : badge('En attente', 'wait', true)
  const ctBadge = ctLive.conflict ? badge('Conflit', 'err')
    : ctLive.connected ? badge('Connecté', 'ok')
    : ctLive.pending ? badge('Connexion en cours', 'wait', true)
    : null
  const ibBadge = !ibkrChecked || !ibkrHas ? null
    : ibkrStatus === 'connected' ? badge('Connecté', 'ok')
    : ibkrStatus === 'auth_failed' ? badge('Token refusé', 'err')
    : ibkrStatus === 'error' ? badge('Erreur', 'err')
    : badge('En attente', 'wait', true)

  const tvLive = !!(tvRow?.last_sync_at && Date.now() - new Date(tvRow.last_sync_at).getTime() < 3 * 60_000)
  const tvDirect = tvMcp.length > 0
  const tvMcpBroken = tvMcp.find(r => r.status !== 'connected') ?? null
  const tvMcpLive = tvMcp.some(r => r.status === 'connected' && r.last_sync_at && Date.now() - new Date(r.last_sync_at).getTime() < 5 * 60_000)
  const tvMcpSync = tvMcp.map(r => r.last_sync_at).filter(Boolean).sort().pop() ?? null
  const tvBadge = !tvChecked ? null
    : tvDirect ? (tvMcpBroken ? badge('Reconnexion requise', 'err') : tvMcpLive ? badge('Connecté', 'ok') : badge('En attente', 'wait', true))
    : !tvRow ? null
    : tvLive ? badge('Connecté', 'ok')
    : !tvRow.last_sync_at ? badge('En attente', 'wait', true)
    : badge('En pause', 'off')
  const tvAccounts = tvDirect ? Array.from(new Set(tvMcp.flatMap(r => r.account_names ?? []))) : (tvRow?.account_names ?? [])
  const tvText = tvDirect
    ? (tvMcpBroken
      ? `${tvMcpBroken.environment === 'live' ? 'Compte réel' : 'Démo et prop firm'} : ${tvMcpBroken.last_error || 'autorisation NinjaTrader expirée ou retirée.'}`
      : tvMcpLive
      ? `Connexion directe${tvAccounts.length ? ` sur ${tvAccounts.length} compte${tvAccounts.length > 1 ? 's' : ''}` : ''}. Exécutions lues toutes les 15 secondes depuis les serveurs NinjaTrader, ordinateur éteint compris.`
      : tvMcpSync
      ? `Dernière lecture ${relTime(tvMcpSync)}. La lecture reprend automatiquement, les trades manqués sont rattrapés.`
      : 'Autorisation NinjaTrader enregistrée. Première lecture des comptes en cours.')
    : !tvRow
    ? 'Connexion par le service officiel de NinjaTrader, en lecture seule, comptes prop firm compris. Les exécutions sont lues depuis ses serveurs, sans mot de passe partagé ni abonnement API.'
    : tvLive
    ? `Extension Chrome : flux reçu${tvAccounts.length ? ` sur ${tvAccounts.length} compte${tvAccounts.length > 1 ? 's' : ''}` : ''}. Chaque trade est analysé à l’ouverture et à la clôture.`
    : !tvRow.last_sync_at
    ? 'Extension reliée. La carte passe au vert dès que Tradovate est ouvert et chargé dans ce navigateur.'
    : `Dernier signal de l’extension ${relTime(tvRow.last_sync_at)}. Un onglet Tradovate doit rester ouvert pendant la session ; à sa réouverture, les trades de la journée sont rattrapés.`

  const connectedCount = (mt5Status === 'connected' ? 1 : 0) + (ctLive.connected ? 1 : 0) + (ibkrStatus === 'connected' ? 1 : 0) + ((tvDirect && !tvMcpBroken) || tvRow?.last_sync_at ? 1 : 0)
  const healthTone: Tone = !lastTradeAt ? 'off' : (Date.now() - new Date(lastTradeAt).getTime() < 86_400_000) ? 'ok' : 'wait'

  return (
    <div className="sl sl-narrow">
      <div className="sl-top">
        <div>
          <h1>Intégrations</h1>
          <p>Une seule connexion par plateforme : chaque trade arrive ensuite automatiquement dans Caldra et il est analysé dans la seconde.</p>
        </div>
        <div className="sl-top-r">
          {propFirmStart && <PropFirmChip start={propFirmStart} />}
          <span className="cd-pill">{connectedCount === 0 ? 'Aucune plateforme connectée' : `${connectedCount} plateforme${connectedCount > 1 ? 's' : ''} connectée${connectedCount > 1 ? 's' : ''}`}</span>
        </div>
      </div>

      <div className={`callout${healthTone === 'ok' ? ' ok' : ''}`}>
        <span className={`cd-dot${healthTone === 'ok' ? ' live' : ''}`} style={{ background: healthTone === 'off' ? C.b3 : toneCol(healthTone) }} />
        <div><b style={{ color: C.tx, fontWeight: 500 }}>Réception des trades · </b>{health.text}</div>
      </div>

      <div className="sec-h"><h2>Plateformes</h2></div>
      <section className="int-grid" data-tour="integrations">
        {/* MetaTrader 5 — connexion par identifiants (page dédiée) */}
        <div className="sl-card int-card">
          <div className="int-h">
            <div className="int-logo">MT5</div>
            <div style={{ minWidth: 0 }}><h3>MetaTrader 5</h3></div>
            {mt5Badge}
          </div>
          <p className="int-p">
            {!mt5Has
              ? 'Connexion avec le numéro de compte, le nom du serveur et le mot de passe investisseur, qui donne un accès en lecture seule.'
              : mt5Status === 'auth_failed'
              ? 'Identifiants refusés par le broker. À vérifier en priorité : le mot de passe de ce compte (idéalement le mot de passe investisseur), puis le numéro et le serveur, au caractère près.'
              : mt5Status === 'broker_unavailable'
              ? 'Identifiants enregistrés. Ce broker n’est pas encore pris en charge : son activation est en cours et les trades remonteront automatiquement dès qu’elle sera terminée.'
              : mt5Status === 'error'
              ? 'La connexion au serveur du broker a échoué. Vérifier les identifiants ou réessayer dans quelques minutes.'
              : mt5Status === 'connected'
              ? (mt5Info?.sync ? `Dernière synchronisation ${relTime(mt5Info.sync)}.` : 'Première synchronisation en cours.')
              : 'Connexion au serveur du broker en cours. Cette carte se met à jour automatiquement.'}
          </p>
          {mt5Has && mt5Info && <div className="int-meta">Compte {mt5Info.login} · {mt5Info.server}</div>}
          <div className="int-act">
            {mt5Has ? (
              <>
                {(mt5Status === 'auth_failed' || mt5Status === 'error') && <a className="btn btn-p btn-sm" href="/connect/mt5">Corriger les identifiants</a>}
                <button className="btn btn-s btn-sm" onClick={disconnectMt5} disabled={mt5Saving}>{mt5Saving ? 'Déconnexion…' : 'Déconnecter'}</button>
              </>
            ) : mt5Checked ? (
              <a className="btn btn-p btn-sm" href="/connect/mt5">Se connecter</a>
            ) : null}
          </div>
        </div>

        {/* cTrader OAuth */}
        <div className="sl-card int-card">
          <div className="int-h">
            <div className="int-logo">CT</div>
            <div style={{ minWidth: 0 }}><h3>cTrader</h3></div>
            {ctBadge}
          </div>
          {ctLive.conflict && (
            <div className="callout warn" style={{ marginBottom: 14 }}>
              <div><b style={{ color: C.tx, fontWeight: 500 }}>Ce compte cTrader est déjà relié à un autre compte Caldra.</b> Un compte de trading ne peut être connecté qu’à un seul compte Caldra : il faut le déconnecter de l’autre compte, ou connecter un autre compte cTrader.</div>
            </div>
          )}
          {!ctLive.conflict && (
            <p className="int-p">
              {ctLive.connected
                ? ctEnvsLabel(ctEnvs)
                : ctLive.pending
                ? 'Autorisation reçue. Caldra récupère les comptes, cette carte se met à jour automatiquement.'
                : 'Connexion sur la page officielle de cTrader avec le cTrader ID, puis autorisation d’un accès en lecture seule aux comptes.'}
            </p>
          )}
          <div className="int-act">
            {ctLive.connected ? (
              <button className="btn btn-s btn-sm" onClick={disconnectCtrader} disabled={ctDisconnecting}>{ctDisconnecting ? 'Déconnexion…' : 'Déconnecter'}</button>
            ) : (
              <a className="btn btn-p btn-sm" href="/api/ctrader/connect">Se connecter</a>
            )}
          </div>
        </div>

        {/* Interactive Brokers — Flex Web Service (token, worker Node) */}
        <div className="sl-card int-card">
          <div className="int-h">
            <div className="int-logo">IBKR</div>
            <div style={{ minWidth: 0 }}><h3>Interactive Brokers</h3></div>
            {ibBadge}
          </div>
          <p className="int-p">
            {!ibkrHas
              ? 'Connexion avec un token Flex et l’identifiant d’une requête Flex « Trade Confirmation », à créer dans le portail client IBKR.'
              : ibkrStatus === 'auth_failed'
              ? 'Token Flex refusé par IBKR. Un token valide est nécessaire.'
              : ibkrStatus === 'error'
              ? 'La synchronisation avec IBKR a échoué. Vérifier le token et l’identifiant de requête, ou réessayer plus tard.'
              : ibkrStatus === 'connected'
              ? (ibkrSync ? `Dernière synchronisation ${relTime(ibkrSync)}.` : 'Première synchronisation en cours.')
              : 'Token enregistré. La première synchronisation est en cours.'}
          </p>
          <div className="int-act">
            {ibkrHas ? (
              <>
                {(ibkrStatus === 'auth_failed' || ibkrStatus === 'error') && <a className="btn btn-p btn-sm" href="/connect/ibkr">Corriger le token</a>}
                <button className="btn btn-s btn-sm" onClick={disconnectIbkr} disabled={ibkrSaving}>{ibkrSaving ? 'Déconnexion…' : 'Déconnecter'}</button>
              </>
            ) : ibkrChecked ? (
              <a className="btn btn-p btn-sm" href="/connect/ibkr">Se connecter</a>
            ) : null}
          </div>
        </div>

        {/* Tradovate — connexion directe NinjaTrader (MCP) ou extension Chrome en secours */}
        <div className="sl-card int-card">
          <div className="int-h">
            <div className="int-logo">TRD</div>
            <div style={{ minWidth: 0 }}><h3>Tradovate</h3></div>
            {tvBadge}
          </div>
          <p className="int-p">{tvText}</p>
          {tvAccounts.length > 0 && <div className="int-meta">{tvAccounts.slice(0, 3).join(' · ')}{tvAccounts.length > 3 ? ` · +${tvAccounts.length - 3}` : ''}</div>}
          <div className="int-act">
            {tvDirect || tvRow ? (
              <>
                {tvDirect && tvMcpBroken && <a className="btn btn-p btn-sm" href="/connect/tradovate">Se reconnecter</a>}
                {!tvDirect && tvRow && !tvRow.last_sync_at && <a className="btn btn-p btn-sm" href="/connect/tradovate/extension">Reprendre l’assistant</a>}
                {!tvDirect && tvRow?.last_sync_at && !tvLive && <a className="btn btn-p btn-sm" href="https://trader.tradovate.com/" target="_blank" rel="noopener noreferrer">Ouvrir Tradovate</a>}
                {tvDirect && !tvMcpBroken && <a className="btn btn-s btn-sm" href="/connect/tradovate">Gérer</a>}
                <button className="btn btn-s btn-sm" onClick={disconnectTradovate} disabled={tvSaving}>{tvSaving ? 'Déconnexion…' : 'Déconnecter'}</button>
              </>
            ) : tvChecked ? (
              <a className="btn btn-p btn-sm" href="/connect/tradovate">Se connecter</a>
            ) : null}
          </div>
        </div>
      </section>

      <div className="sec-h"><h2>Canaux d’alerte</h2><p>Alertes de niveau 2 et 3 envoyées en dehors de Caldra, un message par trade.</p></div>
      <section className="int-grid">
        {/* Discord */}
        <div className="sl-card int-card">
          <div className="int-h">
            <div className="int-logo">DC</div>
            <div style={{ minWidth: 0 }}><h3>Discord</h3></div>
            {savedHook && badge('Configuré', 'ok')}
          </div>
          <p className="int-p">URL du webhook du salon, à copier depuis Paramètres du salon, Intégrations, Webhooks.</p>
          <div className="fm-field" style={{ marginTop: 'auto' }}>
            <label htmlFor="int-discord">URL du webhook</label>
            <input id="int-discord" className="fm-input" value={webhookUrl} onChange={e => { setWebhookUrl(e.target.value); setWebhookSave('idle') }} />
          </div>
        </div>

        {/* Telegram (Max) */}
        <div className="sl-card int-card">
          <div className="int-h">
            <div className="int-logo">TG</div>
            <div style={{ minWidth: 0 }}><h3>Telegram {!intIsMax && <span className="tag max">Max</span>}</h3></div>
            {intIsMax && savedTg && badge('Configuré', 'ok')}
          </div>
          {intIsMax && <p className="int-p">Token du bot à obtenir auprès de @BotFather, Chat ID à récupérer avec @userinfobot.</p>}
          {intIsMax ? (
            <div className="fm-grid" style={{ marginTop: 'auto' }}>
              <div className="fm-field">
                <label htmlFor="int-tg-token">Token du bot</label>
                <input id="int-tg-token" className="fm-input" value={tgToken} onChange={e => { setTgToken(e.target.value); setWebhookSave('idle') }} />
              </div>
              <div className="fm-field">
                <label htmlFor="int-tg-chat">Chat ID</label>
                <input id="int-tg-chat" className="fm-input" value={tgChat} onChange={e => { setTgChat(e.target.value); setWebhookSave('idle') }} />
              </div>
            </div>
          ) : (
            <div className="upsell" style={{ marginTop: 'auto' }}>
              <p>Les alertes sur téléphone via un bot Telegram personnel sont incluses dans le plan <b>Max</b>.</p>
              {onUpgrade && <button className="btn btn-p btn-sm" onClick={onUpgrade}>Voir le plan Max</button>}
            </div>
          )}
        </div>
      </section>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button className="btn btn-p" onClick={saveWebhook} disabled={webhookSave === 'saving'}>{webhookSave === 'saving' ? 'Enregistrement…' : 'Enregistrer les canaux'}</button>
        {webhookSave === 'saved' && <span className="fm-msg" style={{ color: C.g }}>Canaux enregistrés.</span>}
        {webhookSave === 'error' && <span className="fm-msg" style={{ color: DANGER }}>{webhookErr || 'L’enregistrement a échoué. Réessaie.'}</span>}
      </div>

      {/* Avancé : clé API pour intégration sur-mesure (repliée par défaut) */}
      <details className="adv" style={{ marginTop: 10 }}>
        <summary>
          <span className="chev" style={{ display: 'flex' }}><Ico name="chev" size={14} /></span>
          Avancé · clé API
          <small>{hasKey ? 'clé active' : 'aucune clé'}</small>
        </summary>
        <div className="adv-body">
          <p className="int-p">Optionnel. La clé sert uniquement à envoyer des trades depuis une plateforme non listée, avec un script personnel (POST /api/ingest). Les connexions MetaTrader 5, cTrader et Interactive Brokers gèrent leur clé automatiquement.</p>
          {prefix ? (
            <div className="key">
              <code>{prefix}<span style={{ opacity: .35 }}>{'•'.repeat(18)}</span></code>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {keyConfirm ? (
                  <>
                    <span style={{ fontSize: 12.5, color: C.td, alignSelf: 'center' }}>L’ancienne clé cessera de fonctionner.</span>
                    <button className="btn btn-s btn-sm" onClick={() => setKeyConfirm(false)}>Annuler</button>
                    <button className="btn btn-d btn-sm" onClick={genKey} disabled={keyLoading}>{keyLoading ? 'Génération…' : 'Regénérer'}</button>
                  </>
                ) : (
                  <button className="btn btn-s btn-sm" onClick={() => setKeyConfirm(true)}>Regénérer</button>
                )}
              </div>
            </div>
          ) : (
            <div className="key">
              <span style={{ fontSize: 13, color: C.te }}>Aucune clé active</span>
              <button className="btn btn-p btn-sm" onClick={genKey} disabled={keyLoading}>{keyLoading ? 'Génération…' : 'Générer une clé'}</button>
            </div>
          )}
          {newKey && (
            <div className="callout ok" style={{ marginTop: 10, flexDirection: 'column', gap: 10 }}>
              <div>Clé à copier maintenant : elle ne sera plus affichée.</div>
              <div className="key" style={{ width: '100%', boxSizing: 'border-box' }}>
                <code>{newKey}</code>
                <button className="btn btn-s btn-sm" onClick={copyKey}>{keyCopied ? 'Copiée' : 'Copier'}</button>
              </div>
            </div>
          )}
        </div>
      </details>
    </div>
  )
}

// ── ReglesPanel ────────────────────────────────────────────────────────────────
// IMPORTANT : RuleGroup/RuleField sont au niveau MODULE (pas dans ReglesPanel). Définis
// à l'intérieur, ils étaient recréés à chaque frappe → React remontait l'input → perte
// du focus à chaque caractère.
function RuleGroup({ title, desc, children, tour, right }: { title: string; desc?: string; children: React.ReactNode; tour?: string; right?: React.ReactNode }) {
  return (
    <div className="sl-card" data-tour={tour}>
      <div className="sl-ct" style={desc ? { marginBottom: 6 } : undefined}><h2>{title}</h2>{right}</div>
      {desc && <p className="rg-desc">{desc}</p>}
      <div className="fm-rows">{children}</div>
    </div>
  )
}

function RuleField({ label, hint, unit, sw, children }: { label: string; hint?: string | null; unit?: string; sw?: boolean; children: React.ReactNode }) {
  return (
    <div className={`fm-row${sw ? ' sw' : ''}`}>
      <div className="fm-l"><span>{label}</span>{hint && <small>{hint}</small>}</div>
      <div className="fm-in">{children}{unit !== undefined && <span className="fm-unit">{unit}</span>}</div>
    </div>
  )
}

function ReglesPanel({ initial, plan, onSaved, onUpgrade }: { initial: TradingRules | null; plan?: string; onSaved?: (r: TradingRules) => void; onUpgrade?: () => void }) {
  const C = useContext(ThemeCtx)
  const isMaxRules = isMaxPlan(plan)
  const [detCfg, setDetCfg] = useState<Record<string, any>>((initial as any)?.detector_config || {})
  const detEnabled = (type: string) => detCfg[type]?.enabled !== false
  const setDetEnabled = (type: string, v: boolean) => { setDetCfg(p => ({ ...p, [type]: { ...p[type], enabled: v } })); setSave('idle') }
  const detThresh = (type: string, key: string, def: number) => { const x = Number(detCfg[type]?.[key]); return isFinite(x) && x > 0 ? x : def }
  const setDetThresh = (type: string, key: string, v: string) => { setDetCfg(p => ({ ...p, [type]: { ...p[type], [key]: v === '' ? undefined : Number(v) } })); setSave('idle') }
  // Préférence de notifications positives (stockée dans detector_config.__prefs,
  // pas une colonne DB → aucune migration). Activée par défaut, pour tous les plans.
  const positiveNudgesOn = (detCfg as any).__prefs?.positive_nudges !== false
  const setPositiveNudges = (v: boolean) => { setDetCfg(p => ({ ...p, __prefs: { ...(p.__prefs || {}), positive_nudges: v } })); setSave('idle') }
  const defaults: TradingRules = {
    max_daily_drawdown_pct: 3, max_consecutive_losses: 3,
    min_time_between_entries_sec: 120, session_start: '09:30',
    session_end: '16:00', max_trades_per_session: 10, max_risk_per_trade_pct: 1,
    account_size: 10000, slack_webhook_url: null, tz_offset_hours: 0, timezone: 'Europe/Paris',
    max_leverage: 30, require_stop_loss: false,
  }
  const [rules, setRules] = useState<TradingRules>(initial ?? defaults)
  const [save, setSave] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [propFirm, setPropFirm] = useState<string>((initial as any)?.prop_firm || '')
  // Horodatage de démarrage du compte prop firm : l'HEURE EXACTE d'activation/changement
  // de firme (timestamptz), conservée si on garde la même firme → la Session live repart
  // précisément à ce moment, et l'Analytique/Calendrier se scopent à partir de ce jour.
  const initialPropFirm = (initial as any)?.prop_firm || ''
  const initialPropStart = (initial as any)?.prop_firm_started_at || null
  // Début de la PHASE en cours (suivi de challenge live). Repli sur l'évaluation si absent.
  const initialPhaseStart = (initial as any)?.prop_firm_phase_started_at || initialPropStart
  const initialActive = (initial as any)?.prop_firm_active ?? !!(initial as any)?.prop_firm
  const [propFirmStart, setPropFirmStart] = useState<string | null>(initialPropStart)
  const [propFirmPhaseStart, setPropFirmPhaseStart] = useState<string | null>(initialPhaseStart)
  // Mode prop firm = on/off MÉMORISÉ : couper le mode garde la firme + la date d'activation
  // (rien n'est perdu). Fallback legacy : si le flag n'existe pas encore, on déduit de la firme.
  const [propActive, setPropActive] = useState<boolean>((initial as any)?.prop_firm_active ?? !!(initial as any)?.prop_firm)
  const [propPhase, setPropPhase] = useState<PropFirmPhase>(((initial as any)?.prop_firm_phase as PropFirmPhase) || 'p1')
  // Règles personnalisées (« Personnalisé », créées par l'onboarding) : 1 ou 2 étapes et les
  // pourcentages saisis par le trader, stockés dans detector_config.__propfirm. Valeurs brutes
  // pendant la saisie, assainies par readCustomPropFirm à l'affichage et à l'enregistrement.
  const [pfCustom, setPfCustom] = useState<Record<string, any>>(() => ({ ...readCustomPropFirm((initial as any)?.detector_config) }))
  const pfClean = () => readCustomPropFirm({ __propfirm: pfCustom })
  function setPfField(k: 'daily' | 'total' | 'target1' | 'target2' | 'minDays', v: string) {
    setPfCustom(p => ({ ...p, [k]: v }))
    if (k === 'daily') setRules(p => ({ ...p, max_daily_drawdown_pct: v as any }))   // une seule limite du jour
    setSave('idle')
  }
  function setPfSteps(n: 1 | 2) {
    setPfCustom(p => ({ ...p, steps: n, ...(n === 2 && !(Number(p.target2) > 0) ? { target2: CUSTOM_DEFAULTS[2].target2 } : {}) }))
    if (n === 1 && propPhase === 'p2') setPropPhase('p1')   // pas de Phase 2 en 1 étape
    setSave('idle')
  }
  // Confirmation in-app (modale Caldra) au lieu des boîtes natives du navigateur.
  const [confirmBox, setConfirmBox] = useState<{ title: string; body: string; confirmLabel: string; onConfirm: () => void } | null>(null)

  // Toggle on/off : activer sans firme encore choisie → l'utilisateur en sélectionne une ci-dessous ;
  // activer avec une firme déjà mémorisée sans date → on démarre maintenant ; couper ne perd rien.
  function togglePropMode(active: boolean) {
    setPropActive(active)
    if (active && propFirm && !propFirmStart) setPropFirmStart(new Date().toISOString())
    setSave('idle')
  }

  // Éditer à la main le drawdown journalier désélectionne le preset (la valeur diverge).
  const PROPFIRM_FIELDS: (keyof TradingRules)[] = ['max_daily_drawdown_pct']
  // En règles personnalisées, la limite du jour reste synchronisée au lieu de désélectionner.
  function set(k: keyof TradingRules, v: string) { setRules(p => ({ ...p, [k]: v })); if (PROPFIRM_FIELDS.includes(k)) { if (propFirm === CUSTOM_PROPFIRM_ID) setPfCustom(p => ({ ...p, daily: v })); else setPropFirm('') } setSave('idle') }
  function setBool(k: keyof TradingRules, v: boolean) { setRules(p => ({ ...p, [k]: v })); setSave('idle') }

  // Mode prop firm : cale le drawdown journalier max sur la règle de perte journalière
  // de la firme (seule vraie règle de prop firm reprise ; le reste = garde-fous Caldra).
  // Applique réellement le choix de firme (après confirmation si c'est un changement).
  // Mise à jour STAGÉE : l'utilisateur enregistre lui-même ensuite.
  function doApplyFirm(id: string) {
    let preset = id === CUSTOM_PROPFIRM_ID ? customPreset(pfClean()) : PROPFIRM_PRESETS.find(p => p.id === id)
    if (!preset) return
    // D'une firme connue vers « Personnalisé » : même challenge, on part des règles de la firme
    // (dates et phase conservées) pour les ajuster.
    const fromPreset = id === CUSTOM_PROPFIRM_ID ? PROPFIRM_PRESETS.find(p => p.id === propFirm) : undefined
    if (fromPreset) {
      const c = { steps: 2 as const, daily: fromPreset.daily, total: fromPreset.total, target1: fromPreset.target1, target2: fromPreset.target2, minDays: fromPreset.minDays }
      setPfCustom(c)
      preset = customPreset(c)
    }
    const isChange = !!propFirm && id !== propFirm && !fromPreset
    setPropFirm(id)
    setPropActive(true)   // choisir une firme = activer la vue prop firm
    if (isChange || (preset.steps === 1 && propPhase === 'p2')) setPropPhase('p1')   // nouvelle firme = nouveau challenge → Phase 1
    // Changement de firme = nouvelle évaluation + nouvelle phase → les DEUX dates repartent.
    // Même firme qu'avant (ou passage en Personnalisé) → on garde les horodatages.
    const sameFirm = id === initialPropFirm
    const now = new Date().toISOString()
    if (fromPreset) {
      setPropFirmStart(propFirmStart || now)
      setPropFirmPhaseStart(propFirmPhaseStart || propFirmStart || now)
    } else {
      setPropFirmStart(sameFirm ? (initialPropStart || now) : now)
      setPropFirmPhaseStart(sameFirm ? (initialPhaseStart || initialPropStart || now) : now)
    }
    const daily = preset.daily
    setRules(p => ({ ...p, max_daily_drawdown_pct: daily }))
    setSave('idle')
  }

  function applyPropFirm(id: string) {
    const known = id === CUSTOM_PROPFIRM_ID || PROPFIRM_PRESETS.some(p => p.id === id)
    if (!known) { setPropFirm(''); setPropFirmStart(null); setSave('idle'); return }
    // Changer de firme = nouveau challenge → confirmation via modale Caldra (pas la boîte
    // native). On STAGE le changement : l'utilisateur clique « Enregistrer » ensuite.
    // Passer d'une firme à « Personnalisé » garde le challenge en cours : pas de confirmation.
    const toCustomFromPreset = id === CUSTOM_PROPFIRM_ID && PROPFIRM_PRESETS.some(p => p.id === propFirm)
    if (propFirm && id !== propFirm && !toCustomFromPreset) {
      setConfirmBox({
        title: 'Changer de firme ?',
        body: 'Nouvelle firme = nouveau challenge. Ton objectif, tes marges, ton P&L de challenge, tes jours et ta phase repartent de zéro. Ton historique comportemental, lui, reste conservé.\n\nPense à enregistrer pour appliquer.',
        confirmLabel: 'Changer de firme',
        onConfirm: () => doApplyFirm(id),
      })
      return
    }
    doApplyFirm(id)
  }

  // Changer de phase = nouvelle évaluation (P1→P2→Funded) → objectif/marges/P&L/jours
  // repartent de zéro (nouvelle date de démarrage). Comportemental conservé. STAGÉ.
  function changePhase(ph: PropFirmPhase) {
    if (ph === propPhase) return
    const label = PROPFIRM_PHASES.find(p => p.id === ph)?.label ?? ph
    // Funded = nouveau stade (argent réel) → reset suivi de challenge ET Analytique (les 2
    // dates). P1→P2 = même évaluation qui continue → seul le suivi de challenge repart
    // (phase), l'Analytique garde toute l'évaluation (date d'éval inchangée).
    const isFunded = ph === 'funded'
    const body = isFunded
      ? 'Passage en compte financé = nouveau stade. Ton suivi de challenge ET ton Analytique repartent de zéro. Ton historique comportemental reste conservé.\n\nPense à enregistrer pour appliquer.'
      : 'Nouvelle phase = ton objectif, tes marges et ton P&L de challenge repartent de zéro. Ton Analytique, elle, garde toute ton évaluation (Phase 1 + 2). Ton historique comportemental reste conservé.\n\nPense à enregistrer pour appliquer.'
    setConfirmBox({
      title: `Passer en ${label} ?`,
      body,
      confirmLabel: `Passer en ${label}`,
      onConfirm: () => {
        const now = new Date().toISOString()
        setPropPhase(ph)
        setPropFirmPhaseStart(now)            // le suivi de challenge repart à chaque phase
        if (isFunded) setPropFirmStart(now)   // Funded = reset aussi l'évaluation (Analytique)
        setSave('idle')
      },
    })
  }

  // Recommencer un challenge sur la MÊME firme (échec, nouveau compte) : remet la date de
  // démarrage à maintenant + phase 1 → objectif/marges/P&L/jours repartent de zéro. Le
  // comportemental (all-time) reste intact. STAGÉ → l'utilisateur enregistre lui-même.
  function restartChallenge() {
    if (!propFirm) return
    setConfirmBox({
      title: 'Recommencer le challenge ?',
      body: 'Ton objectif, tes marges, ton P&L de challenge, tes jours et ta phase repartent de zéro à partir de maintenant. Ton historique comportemental, lui, reste conservé.\n\nPense à enregistrer pour appliquer.',
      confirmLabel: 'Recommencer',
      onConfirm: () => {
        const now = new Date().toISOString()
        setPropFirmStart(now)        // recommencer = nouvelle évaluation + nouvelle phase
        setPropFirmPhaseStart(now)
        setPropPhase('p1')
        setSave('idle')
      },
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave('saving')
    const payload = { ...rules, detector_config: propFirm === CUSTOM_PROPFIRM_ID ? { ...detCfg, __propfirm: pfClean() } : detCfg, prop_firm: propFirm || null, prop_firm_started_at: propFirm ? (propFirmStart || new Date().toISOString()) : null, prop_firm_phase_started_at: propFirm ? (propFirmPhaseStart || propFirmStart || new Date().toISOString()) : null, prop_firm_active: !!(propActive && propFirm), prop_firm_phase: propPhase }
    const res = await fetch('/api/rules', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    if (res.ok) savedSnap.current = snapshot()
    setSave(res.ok ? 'saved' : 'error')
    if (res.ok) {
      // Si la FENÊTRE de scope prop firm a changé (firme, activation/désactivation, date
      // de démarrage), la Session/Analytique/Calendrier doivent être re-fetchées côté
      // serveur (elles sont scopées à l'activation, props serveur non rafraîchies côté
      // client) → on recharge. Sinon, mise à jour live sans recharger (capital, seuils…).
      const scopeChanged =
        (payload.prop_firm || null) !== (initialPropFirm || null) ||
        payload.prop_firm_active !== initialActive ||
        (payload.prop_firm_started_at || null) !== (initialPropStart || null)
      if (scopeChanged) { window.location.reload(); return }
      // Remonte les règles fraîches au parent → la Session live se met à jour aussitôt.
      let saved: TradingRules = payload as TradingRules
      try { const d = await res.json(); if (d && typeof d === 'object') saved = { ...payload, ...d } } catch {}
      onSaved?.(saved)
      setTimeout(() => setSave('idle'), 3000)
    }
  }

  // Suivi des modifications non enregistrées (instantané de l'état au chargement / au dernier enregistrement).
  const snapshot = () => JSON.stringify([rules, detCfg, propFirm, propActive, propPhase, propFirmStart, propFirmPhaseStart, pfCustom])
  const savedSnap = useRef<string | null>(null)
  if (savedSnap.current === null) savedSnap.current = snapshot()
  const dirty = snapshot() !== savedSnap.current || !initial

  const acct = Number(rules.account_size) || 0
  const eur = (pct: unknown) => {
    const v = acct * Number(pct) / 100
    return acct > 0 && isFinite(v) && v > 0 ? `${Math.round(v).toLocaleString('fr-FR')} €` : null
  }
  const ddEur = eur(rules.max_daily_drawdown_pct)
  const riskEur = eur(rules.max_risk_per_trade_pct)
  const sw = (on: boolean, onClick: () => void, label: string) => (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`fm-sw${on ? ' on' : ''}`} onClick={onClick}><i /></button>
  )
  const maxExtra = DETECTOR_DEFS.filter(d => MAX_ONLY_DETECTORS.has(d.type) && d.type !== 'consistency_rule' && d.type !== 'near_target_oversizing')
  const activeCount = DETECTOR_DEFS.filter(d => detEnabled(d.type)).length
  const pfIsCustom = propFirm === CUSTOM_PROPFIRM_ID
  const pfPreset = pfIsCustom ? customPreset(pfClean()) : (propFirm ? (PROPFIRM_PRESETS.find(p => p.id === propFirm) ?? null) : null)
  const pfTarget = pfPreset ? targetForPhase(pfPreset, propPhase) : 0
  const pfSteps: 1 | 2 = pfPreset?.steps === 1 ? 1 : 2
  // Champ des règles personnalisées (appel de fonction, pas un composant : pas de remontage à la frappe).
  const pfInput = (k: 'daily' | 'total' | 'target1' | 'target2' | 'minDays', label: string, unit: string, max: number, step: number) => {
    const v = Number(pfCustom[k]); const amt = unit === '%' ? eur(v) : null
    return (
      <label className="pf-f" key={k}>
        <small>{label}</small>
        <span><input className="fm-input num" type="number" min={0} max={max} step={step} value={pfCustom[k] ?? ''} onChange={e => setPfField(k, e.target.value)} /><i>{unit}</i></span>
        {amt && <em>{amt}</em>}
      </label>
    )
  }

  return (
    <div className="sl sl-narrow">
      {/* Modale de confirmation Caldra (changement de firme, de phase, recommencer) */}
      {confirmBox && createPortal(
        <div className="modal-bg" onClick={() => setConfirmBox(null)}>
          <div className="modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <h3>{confirmBox.title}</h3>
            <p>{confirmBox.body}</p>
            <div className="modal-act">
              <button type="button" className="btn btn-s" onClick={() => setConfirmBox(null)}>Annuler</button>
              <button type="button" className="btn btn-p" onClick={() => { const fn = confirmBox.onConfirm; setConfirmBox(null); fn() }}>{confirmBox.confirmLabel}</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <div className="sl-top">
        <div>
          <h1>Règles</h1>
          <p>Tes garde-fous. Caldra compare chaque trade à ces seuils et t’alerte dès que tu t’en écartes. Tu peux les modifier à tout moment.</p>
        </div>
        <div className="sl-top-r">
          {propActive && propFirm && propFirmStart && <PropFirmChip start={propFirmStart} />}
          <span className="cd-pill">Fenêtre {(rules.session_start || '').slice(0, 5)}–{(rules.session_end || '').slice(0, 5)}</span>
        </div>
      </div>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <section className="rg-grid">
          <RuleGroup tour="rules" title="Gestion du risque" desc="Ce que tu acceptes de perdre, sur la journée et sur chaque trade.">
            <RuleField label="Taille du compte" hint="Base de calcul de tes limites en euros." unit="€">
              <input className="fm-input num" style={{ width: 120 }} type="number" min={100} max={10000000} step={100} value={rules.account_size ?? 10000} onChange={e => set('account_size', e.target.value)} />
            </RuleField>
            <RuleField label="Perte max par jour" hint={`Alerte à 80 % de la limite, alerte grave à 100 %.${ddEur ? ` Ici : ${ddEur}.` : ''}`} unit="%">
              <input className="fm-input num" type="number" min={0.1} max={20} step={0.1} value={rules.max_daily_drawdown_pct} onChange={e => set('max_daily_drawdown_pct', e.target.value)} />
            </RuleField>
            <RuleField label="Risque max par trade" hint={`Au-delà : alerte de risque dépassé ou de stop non tenu.${riskEur ? ` Ici : ${riskEur}.` : ''}`} unit="%">
              <input className="fm-input num" type="number" min={0.1} max={10} step={0.1} value={rules.max_risk_per_trade_pct} onChange={e => set('max_risk_per_trade_pct', e.target.value)} />
            </RuleField>
            <RuleField label="Levier max" hint="Au-delà : alerte de sur-exposition." unit="×">
              <input className="fm-input num" type="number" min={1} max={500} step={1} value={rules.max_leverage ?? 30} onChange={e => set('max_leverage', e.target.value)} />
            </RuleField>
            <RuleField sw label="Exiger un stop-loss" hint="Alerte quand un trade se ferme sans stop.">
              {sw(!!rules.require_stop_loss, () => setBool('require_stop_loss', !rules.require_stop_loss), 'Exiger un stop-loss')}
            </RuleField>
          </RuleGroup>

          <RuleGroup title="Discipline" desc="Le rythme que tu t’imposes pendant la session.">
            <RuleField label="Trades max par session" hint="Alerte à 80 % de ce nombre, puis à 100 %." unit="">
              <input className="fm-input num" type="number" min={1} max={100} step={1} value={rules.max_trades_per_session} onChange={e => set('max_trades_per_session', e.target.value)} />
            </RuleField>
            <RuleField label="Pertes d’affilée max" hint="Alerte dès que la série atteint ce nombre." unit="">
              <input className="fm-input num" type="number" min={2} max={5} step={1} value={rules.max_consecutive_losses} onChange={e => set('max_consecutive_losses', e.target.value)} />
            </RuleField>
            <RuleField label="Délai min entre deux trades" hint="Une entrée plus rapide après une sortie déclenche une alerte." unit="s">
              <input className="fm-input num" type="number" min={0} max={3600} step={10} value={rules.min_time_between_entries_sec} onChange={e => set('min_time_between_entries_sec', e.target.value)} />
            </RuleField>
          </RuleGroup>

          <RuleGroup title="Fenêtre de session" desc="Les heures où tu as prévu de trader.">
            <RuleField label="Début" hint="Un trade hors de la fenêtre déclenche une alerte.">
              <input className="fm-input time" type="time" value={(rules.session_start || '').slice(0, 5)} onChange={e => set('session_start', e.target.value)} />
            </RuleField>
            <RuleField label="Fin" hint="Une entrée juste avant la fin, sur une session perdante, est signalée.">
              <input className="fm-input time" type="time" value={(rules.session_end || '').slice(0, 5)} onChange={e => set('session_end', e.target.value)} />
            </RuleField>
            <RuleField label="Fuseau horaire" hint="Le fuseau de tes heures de session.">
              <select className="fm-input" style={{ width: 250 }} value={(rules as any).timezone || detectTz()} onChange={e => set('timezone' as any, e.target.value)}>
                {(() => {
                  const detected = detectTz()
                  return (
                    <>
                      <optgroup label="Détecté">
                        <option value={detected}>{tzLabel(detected)} · {detected}</option>
                      </optgroup>
                      {TZ_GROUPS.map(g => (
                        <optgroup key={g.label} label={g.label}>
                          {g.zones.map(tz => <option key={tz} value={tz}>{tzLabel(tz)} · {tz}</option>)}
                        </optgroup>
                      ))}
                    </>
                  )
                })()}
              </select>
            </RuleField>
          </RuleGroup>

          <RuleGroup title="Notifications" desc="Des retours positifs sobres, en plus des alertes.">
            <RuleField sw label="Notifications d’encouragement" hint="Au plus une par jour : sang-froid, limites respectées, session propre, série de discipline.">
              {sw(positiveNudgesOn, () => setPositiveNudges(!positiveNudgesOn), 'Notifications d’encouragement')}
            </RuleField>
          </RuleGroup>
        </section>

        {/* Mode prop firm — presets de garde-fous (plan Max) */}
        <RuleGroup title="Mode prop firm" right={!isMaxRules ? <span className="tag max">Max</span> : (propActive && pfPreset ? <span>{pfPreset.name}</span> : undefined)}
          desc="Aligne tes garde-fous sur les règles de ton challenge et suis ta progression jour après jour.">
          {!isMaxRules ? (
            <div className="upsell">
              <p>Le mode prop firm (FTMO, FundedNext, The5ers…) cale ta perte journalière sur celle de ta firme, suit ton objectif par phase et isole les chiffres de ton challenge. Il est inclus dans le plan <b>Max</b>.</p>
              {onUpgrade && <button type="button" className="btn btn-p btn-sm" onClick={onUpgrade}>Voir le plan Max</button>}
            </div>
          ) : (
            <>
              <RuleField sw label="Activer le mode prop firm" hint="Couper le mode ne perd rien : ta firme et ta date de départ restent mémorisées.">
                {sw(propActive, () => togglePropMode(!propActive), 'Activer le mode prop firm')}
              </RuleField>
              {propActive && (
                <div className="pf-body">
                  <div className="callout info">
                    <div>En mode prop firm, tes <b style={{ fontWeight: 500, color: C.tx }}>chiffres</b> (P&amp;L, drawdown, taux de réussite) repartent de zéro à l’activation du challenge. Ton <b style={{ fontWeight: 500, color: C.tx }}>historique comportemental</b>, lui, reste conservé sur toute ta durée.</div>
                  </div>
                  <div className="fm-field">
                    <label>Règles du challenge</label>
                    <div className="seg">
                      {[{ id: CUSTOM_PROPFIRM_ID, name: 'Personnalisé' }, ...PROPFIRM_PRESETS].map(pf => (
                        <button key={pf.id} type="button" className={propFirm === pf.id ? 'on' : undefined} onClick={() => applyPropFirm(pf.id)}>{pf.name}</button>
                      ))}
                    </div>
                  </div>
                  {pfIsCustom && (
                    <>
                      <div className="fm-field">
                        <label>Nombre d'étapes</label>
                        <div className="seg">
                          <button type="button" className={pfSteps === 1 ? 'on' : undefined} onClick={() => setPfSteps(1)}>1 étape</button>
                          <button type="button" className={pfSteps === 2 ? 'on' : undefined} onClick={() => setPfSteps(2)}>2 étapes</button>
                        </div>
                      </div>
                      <div className="pf-in">
                        {pfInput('daily', 'Perte max du jour', '%', 50, 0.1)}
                        {pfInput('total', 'Perte max totale', '%', 100, 0.1)}
                        {pfInput('target1', pfSteps === 1 ? 'Objectif de profit' : 'Objectif phase 1', '%', 100, 0.1)}
                        {pfSteps === 2 && pfInput('target2', 'Objectif phase 2', '%', 100, 0.1)}
                        {pfInput('minDays', 'Jours de trading min.', 'j', 60, 1)}
                      </div>
                    </>
                  )}
                  {pfPreset && (
                    <div className="fm-field">
                      <label>Phase du challenge</label>
                      <div className="seg">
                        {phasesFor(pfPreset).map(ph => {
                          const tgt = targetForPhase(pfPreset, ph.id)
                          return <button key={ph.id} type="button" className={propPhase === ph.id ? 'on' : undefined} onClick={() => changePhase(ph.id)}>{ph.label}{tgt > 0 ? ` · ${tgt} %` : ''}</button>
                        })}
                      </div>
                    </div>
                  )}
                  {pfPreset && !pfIsCustom && (
                    <>
                      <div className="pf-facts">
                        <div><small>Objectif {PROPFIRM_PHASES.find(p => p.id === propPhase)?.label}</small><b>{pfTarget > 0 ? `+${pfTarget} %` : 'aucun'}</b></div>
                        <div><small>Perte journalière max</small><b>{pfPreset.daily} %</b></div>
                        <div><small>Perte totale max</small><b>{pfPreset.total} %</b></div>
                      </div>
                      <p className="rg-desc" style={{ margin: 0 }}>Valeurs du challenge 2-step principal de la firme : vérifie selon ta variante exacte. Le suivi du challenge s’affiche dans l’onglet Session.</p>
                    </>
                  )}
                  {pfPreset && propFirmStart && (
                    <div><button type="button" className="btn btn-s btn-sm" onClick={restartChallenge}>Recommencer le challenge</button></div>
                  )}
                </div>
              )}
            </>
          )}
        </RuleGroup>

        {/* Détecteurs — on/off + seuils (plan Max) */}
        <RuleGroup title="Détecteurs" right={isMaxRules ? <span>{activeCount} actifs sur {DETECTOR_DEFS.length}</span> : <span className="tag max">Max</span>}
          desc="Coupe un détecteur qui ne colle pas à ta façon de trader, ou ajuste son seuil.">
          {!isMaxRules ? (
            <div className="upsell">
              <p>Le réglage de chaque détecteur (marche ou arrêt, seuils) est inclus dans le plan <b>Max</b>, avec {maxExtra.length} détecteurs de plus : {maxExtra.map(d => d.label).join(', ')}.</p>
              {onUpgrade && <button type="button" className="btn btn-p btn-sm" onClick={onUpgrade}>Voir le plan Max</button>}
            </div>
          ) : (
            <div className="det-list">
              {DETECTOR_DEFS.map(d => {
                const on = detEnabled(d.type)
                return (
                  <div key={d.type} className={`det-row${on ? '' : ' off'}`}>
                    <span>{d.label}{MAX_ONLY_DETECTORS.has(d.type) && <span className="tag max">Max</span>}</span>
                    <div className="det-th">
                      {on && d.thresholds?.map(th => (
                        <label key={th.key} className="det-th" title={th.label}>
                          <small>{th.label}</small>
                          <input className="fm-input num sm" type="number" min={th.min} max={th.max} step={th.step} value={detThresh(d.type, th.key, th.def)} onChange={e => setDetThresh(d.type, th.key, e.target.value)} />
                          {th.unit && <small>{th.unit}</small>}
                        </label>
                      ))}
                      {sw(on, () => setDetEnabled(d.type, !on), `${on ? 'Couper' : 'Activer'} ${d.label}`)}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </RuleGroup>

        <div className={`rg-save${dirty ? ' dirty' : ''}`}>
          <span className="cd-dot" style={{ background: save === 'error' ? DANGER : dirty ? C.o : C.g }} />
          <div>
            <b>{save === 'saving' ? 'Enregistrement…' : save === 'error' ? 'L’enregistrement a échoué' : dirty ? 'Modifications non enregistrées' : save === 'saved' ? 'Règles enregistrées' : 'Tes règles sont à jour'}</b>
            <small>{save === 'error' ? 'Vérifie ta connexion, puis réessaie.' : dirty ? 'Enregistre pour les appliquer à tes prochains trades.' : 'Caldra les applique à chaque trade analysé.'}</small>
          </div>
          <button type="submit" className="btn btn-p" disabled={save === 'saving' || (!dirty && save !== 'error')}>{save === 'saving' ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </div>
  )
}

// ── Toast notification system ──────────────────────────────────────────────────
interface ToastItem { id: string; alert: AlertRow; exiting: boolean }

function ToastCard({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: string) => void }) {
  const C = useContext(ThemeCtx)
  const level = toast.alert.level ?? toast.alert.severity ?? 1
  const type = toast.alert.type ?? (toast.alert as any).pattern ?? ''
  const { title, body } = alertNotif({ type, level, message: toast.alert.message, detail: (toast.alert as any).detail ?? null })
  return (
    <div
      onClick={() => onDismiss(toast.id)}
      style={{
        width: 330, maxWidth: 'calc(100vw - 32px)', boxSizing: 'border-box',
        display: 'flex', gap: 12, alignItems: 'flex-start',
        background: C.sf, border: `1px solid ${C.b2}`, borderRadius: 14,
        boxShadow: C.shPop,
        padding: '12px 14px', cursor: 'pointer', pointerEvents: 'auto' as const, fontFamily: SANS,
        animation: toast.exiting
          ? 'toastOut .28s cubic-bezier(.4,0,1,1) forwards'
          : 'toastIn .38s cubic-bezier(.16,1,.3,1)',
      }}
    >
      <span style={{ width: 34, height: 34, borderRadius: 9, background: C.sf2, border: `1px solid ${C.b}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.red, flexShrink: 0 }}>
        <AlertIcon type={type} size={17} />
      </span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
          <b style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 500, color: C.tx, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>{title}</b>
          <span className="sl-lvl" style={levelPill(level, C)}>N{level}</span>
        </div>
        <p style={{ margin: 0, color: C.td, fontSize: 12.5, lineHeight: 1.5 }}>{body}</p>
      </div>
    </div>
  )
}

function ToastContainer({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: string) => void }) {
  if (toasts.length === 0) return null
  return (
    <div style={{ position: 'fixed', top: 16, right: 16, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8, pointerEvents: 'none' }}>
      {toasts.map(t => <ToastCard key={t.id} toast={t} onDismiss={onDismiss} />)}
    </div>
  )
}

// ── DebriefMenu — icône dans la barre du haut + panneau (plan Max) ───────────────
// Hub des débriefs IA : Aujourd'hui (auto à la clôture, caché en cache) + 7 jours +
// 60 jours (à la demande). Pastille pulsante quand le débrief du jour est prêt,
// jusqu'au 1er clic. Toujours accessible (les 7/60 j ne dépendent pas de la session).
function DebriefMenu({ tradesToday, sessionEnd }: { tradesToday: number; sessionEnd: string | null }) {
  const C = useContext(ThemeCtx)
  const today = new Date().toISOString().slice(0, 10)
  const seenKey = `caldra_debrief_seen_${today}`
  const dayCacheKey = `caldra_debrief_${today}`

  const [open, setOpen] = useState(false)
  const [view, setView] = useState<'day' | '7' | '30'>('day')
  const [store, setStore] = useState<Record<string, { text?: string; loading?: boolean; error?: string }>>({})
  const [seen, setSeen] = useState(true)
  const [ended, setEnded] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState({ top: 54, right: 16 })

  useEffect(() => {
    if (!sessionEnd) { setEnded(false); return }
    const check = () => {
      const [h, m] = String(sessionEnd).split(':').map(Number)
      if (isNaN(h)) { setEnded(false); return }
      const now = new Date(); const end = new Date(); end.setHours(h, m || 0, 0, 0)
      setEnded(now >= end)
    }
    check()
    const id = setInterval(check, 60_000)
    return () => clearInterval(id)
  }, [sessionEnd])

  const dailyReady = tradesToday > 0 && ended

  const load = async (v: 'day' | '7' | '30') => {
    if (store[v]?.text || store[v]?.loading) return
    setStore(s => ({ ...s, [v]: { loading: true } }))
    // Jour → on cible explicitement AUJOURD'HUI (pas ?latest=1, qui retomberait sur
    // la dernière journée tradée = hier sur une séance neuve sans trade).
    const query = v === 'day' ? '' : `?period=${v}`
    try {
      const res = await fetch(`/api/debrief${query}`, { method: 'POST' })
      const data = await res.json()
      if (res.ok && data.debrief) {
        setStore(s => ({ ...s, [v]: { text: data.debrief } }))
        if (v === 'day') { try { localStorage.setItem(dayCacheKey, data.debrief) } catch {} }
      } else setStore(s => ({ ...s, [v]: { error: data.error ?? 'Débrief indisponible pour le moment. Réessaie un peu plus tard.' } }))
    } catch { setStore(s => ({ ...s, [v]: { error: 'Connexion impossible pour le moment. Vérifie ta connexion internet et réessaie.' } })) }
  }

  // Débrief du jour pré-généré à la clôture (cache localStorage) + pastille d'attention.
  useEffect(() => {
    if (!dailyReady) return
    let cached: string | null = null
    try { cached = localStorage.getItem(dayCacheKey) } catch {}
    if (cached) { setStore(s => ({ ...s, day: { text: cached! } })); try { setSeen(localStorage.getItem(seenKey) === '1') } catch {} ; return }
    setSeen(false)
    load('day')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dailyReady])

  const toggle = () => {
    const willOpen = !open
    setOpen(willOpen)
    if (willOpen) {
      // Sous le bouton, où qu'il soit (barre du haut sur ordinateur, barre mobile sur téléphone),
      // sans déborder de l'écran (largeur du panneau : min(380 px, écran − 24 px)).
      const r = btnRef.current?.getBoundingClientRect()
      if (r) {
        const vw = window.innerWidth
        const w = Math.min(380, vw - 24)
        setPos({ top: Math.round(r.bottom + 8), right: Math.round(Math.min(Math.max(12, vw - r.right), vw - w - 12)) })
      }
      if (avail(view) && !store[view]?.text && !store[view]?.loading) load(view)
      if (!seen) { setSeen(true); try { localStorage.setItem(seenKey, '1') } catch {} }
    }
  }
  const select = (v: 'day' | '7' | '30') => { setView(v); if (avail(v)) load(v) }

  // Le débrief Semaine n'est dispo qu'en fin de semaine : vendredi APRÈS la clôture de
  // la séance, puis samedi/dimanche. Le débrief Mois qu'au dernier jour du mois.
  const now0 = new Date()
  const dow0 = now0.getDay()
  const weekAvail = dow0 === 6 || dow0 === 0 || (dow0 === 5 && ended)
  const lastDom = new Date(now0.getFullYear(), now0.getMonth() + 1, 0).getDate()
  const monthAvail = now0.getDate() >= lastDom - 1   // avant-dernier jour ou après
  // Le débrief du jour n'est dispo qu'à la clôture de la séance ET s'il y a eu des trades.
  function avail(v: 'day' | '7' | '30') { return v === '7' ? weekAvail : v === '30' ? monthAvail : dailyReady }

  const cur = store[view] || {}
  const tabs: Array<{ k: 'day' | '7' | '30'; label: string }> = [
    { k: 'day', label: 'Aujourd’hui' }, { k: '7', label: 'Semaine' }, { k: '30', label: 'Mois' },
  ]

  return (
    <div style={{ position: 'relative', marginLeft: 6, fontFamily: SANS }}>
      <button ref={btnRef} className="cd-icbtn" onClick={toggle} title="Débriefs IA" aria-label="Débriefs IA" aria-expanded={open} style={{
        position: 'relative', background: open ? C.b2 : undefined, color: open || (!seen && dailyReady) ? C.tx : undefined,
        transition: 'color .15s, background .15s', WebkitTapHighlightColor: 'transparent',
      }}>
        <Ico name="debrief" size={17} />
        {!seen && dailyReady && (
          <span style={{ position: 'absolute', top: 3, right: 3, width: 7, height: 7, borderRadius: '50%', background: C.red, boxShadow: `0 0 0 2px ${C.sf}`, animation: 'pulse 1.6s infinite' }} />
        )}
      </button>
      {open && createPortal(
        <div style={{
          position: 'fixed', top: pos.top, right: pos.right, width: 'min(380px, calc(100vw - 24px))',
          maxHeight: '72vh', display: 'flex', flexDirection: 'column', background: C.sf,
          border: `.5px solid ${C.b2}`, borderRadius: 16, overflow: 'hidden',
          boxShadow: C.shPop, zIndex: 100000, animation: 'fadeUp .18s ease', fontFamily: SANS,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderBottom: `.5px solid ${C.b}`, flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <span style={{ width: 26, height: 26, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.rd, border: `1px solid ${C.rb}`, color: C.red }}>
                <Ico name="debrief" size={15} />
              </span>
              <span style={{ fontSize: 13, fontWeight: 500, color: C.tx }}>Débriefs IA</span>
            </div>
            <button className="cd-icbtn" onClick={() => setOpen(false)} aria-label="Fermer" style={{ width: 26, height: 26 }}><Ico name="close" size={14} /></button>
          </div>
          <div style={{ display: 'flex', gap: 6, padding: '10px 14px 0', flexShrink: 0 }}>
            {tabs.map(tb => (
              <button key={tb.k} onClick={() => select(tb.k)} style={{
                flex: 1, fontSize: 12, padding: '6px 0', borderRadius: 7, cursor: 'pointer', fontFamily: SANS,
                background: view === tb.k ? C.b2 : 'transparent', border: `.5px solid ${view === tb.k ? C.b2 : C.b}`,
                color: view === tb.k ? C.tx : C.td, transition: 'all .15s',
              }}>{tb.label}</button>
            ))}
          </div>
          <div style={{ padding: 14, overflowY: 'auto' }}>
            {!avail(view) && (
              <div style={{ fontSize: 12.5, color: C.td, fontStyle: 'italic', lineHeight: 1.5 }}>
                {view === '7'
                  ? 'Le débrief hebdomadaire sera disponible en fin de semaine.'
                  : view === '30'
                  ? "Le débrief mensuel sera disponible à l'avant-dernier jour du mois."
                  : ended
                  ? "Aucun trade sur cette séance, donc pas de débrief aujourd'hui."
                  : "Le débrief du jour s'affichera à la clôture de ta séance."}
              </div>
            )}
            {avail(view) && cur.loading && <div style={{ fontSize: 12.5, color: C.td, fontStyle: 'italic' }}>Analyse en cours…</div>}
            {avail(view) && !cur.loading && cur.error && <div style={{ fontSize: 12.5, color: C.td, fontStyle: 'italic' }}>{cur.error}</div>}
            {avail(view) && !cur.loading && cur.text && cur.text.split('\n').map((line, i) => {
              if (!line.trim()) return <div key={i} style={{ height: 6 }} />
              const parts = line.split(/\*\*(.*?)\*\*/g)
              return (
                <div key={i} style={{ fontSize: 13, color: C.tm, lineHeight: 1.7, fontWeight: 300, marginBottom: 3 }}>
                  {parts.map((p, j) => j % 2 === 1 ? <span key={j} style={{ fontWeight: 600, color: C.tx }}>{p}</span> : p)}
                </div>
              )
            })}
            {/* Transparence (règlement européen sur l'IA, art. 50) et absence de conseil en investissement */}
            {avail(view) && !cur.loading && cur.text && (
              <div style={{ marginTop: 12, paddingTop: 10, borderTop: `.5px solid ${C.b}`, fontSize: 12, color: C.te, lineHeight: 1.5 }}>
                Rédigé par une IA à partir de tes chiffres, à titre indicatif. Pas un conseil en investissement : les chiffres de l’application font foi.
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

// ── BillingPanel ───────────────────────────────────────────────────────────────
function BillingPanel({ plan: initialPlan }: { plan: string }) {
  const C = useContext(ThemeCtx)
  const [plan] = useState(initialPlan)
  const [loading, setLoading] = useState<string | null>(null)
  const [billErr, setBillErr] = useState('')
  const [accepted, setAccepted] = useState(false)

  async function checkout(planKey: string) {
    // Déjà abonné : le plan change sur l'abonnement en cours (jamais un second abonnement).
    if (isPaidPlan(plan)) {
      const name = planKey === 'max' ? 'Max (29 € par mois)' : 'Pro (19 € par mois)'
      if (!window.confirm(`Passer au plan ${name} ? Le changement est immédiat. La différence de prix est calculée au prorata des jours restants et apparaît sur ta prochaine facture.`)) return
    }
    else if (!accepted) { setBillErr('Coche la case pour accepter les CGV avant de choisir un plan.'); return }
    setLoading(planKey); setBillErr('')
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planKey, consent: accepted }),
      })
      const d = await res.json().catch(() => ({}))
      if (d.url) { window.location.href = d.url; return }
      if (d.switched) { window.location.href = '/dashboard?tab=billing'; return }
      setBillErr(typeof d.error === 'string' ? d.error : 'Le paiement est indisponible pour le moment. Réessaie dans un instant.')
    } catch {
      setBillErr('Le paiement est indisponible pour le moment. Réessaie dans un instant.')
    } finally { setLoading(null) }
  }

  async function portal() {
    setLoading('portal'); setBillErr('')
    try {
      const res = await fetch('/api/billing/portal', { method: 'POST' })
      const d = await res.json().catch(() => ({}))
      if (d.url) { window.location.href = d.url; return }
      setBillErr(typeof d.error === 'string' ? d.error : 'Le portail d’abonnement est indisponible. Réessaie dans un instant.')
    } catch {
      setBillErr('Le portail d’abonnement est indisponible. Réessaie dans un instant.')
    } finally { setLoading(null) }
  }

  const isPaid = isPaidPlan(plan)
  const current = isMaxPlan(plan) ? 'max' : plan

  const plans = [
    {
      id: 'pro', name: 'Pro', price: '19 €',
      sub: 'L’essentiel pour voir tes écarts en direct et garder une trace de chaque session.',
      features: ['14 détecteurs comportementaux, dont le revenge sizing', 'Dashboard en temps réel', 'Tes 4 schémas les plus fréquents', 'Alertes Discord', 'Règles personnalisées', 'Rapport mensuel en PDF', 'Historique illimité'],
    },
    {
      id: 'max', name: 'Max', price: '29 €',
      sub: 'Pour les challenges prop firm et un suivi au plus près, semaine après semaine.',
      features: ['Tout le plan Pro', '23 détecteurs comportementaux', 'Chaque détecteur réglable (marche, arrêt, seuils)', 'Mode prop firm', 'Débriefs IA (jour, semaine, mois)', 'Tous tes schémas récurrents', 'Alertes Telegram', 'Rapport hebdomadaire en PDF'],
    },
  ]
  const curName = current === 'max' ? 'Max' : current === 'pro' ? 'Pro' : null

  return (
    <div className="sl sl-narrow">
      <div className="sl-top">
        <div>
          <h1>Abonnement</h1>
          <p>{curName ? `Tu es sur le plan ${curName}.` : 'Choisis le plan qui correspond à ta façon de trader.'} {isPaid ? 'Change de plan ou résilie à tout moment, sans engagement.' : '7 jours d’essai gratuit sur les deux plans.'}</p>
        </div>
        {isPaid && (
          <div className="sl-top-r" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-s" onClick={portal} disabled={loading === 'portal'}>{loading === 'portal' ? 'Ouverture…' : 'Gérer l’abonnement'}</button>
            {/* Résiliation en ligne (art. L215-1-1 du Code de la consommation) */}
            <a className="btn btn-s" href="/resiliation">Résilier mon abonnement</a>
          </div>
        )}
      </div>
      {!isPaid && (
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 16, fontSize: 13.5, lineHeight: 1.55, color: C.tm, cursor: 'pointer' }}>
          <input type="checkbox" checked={accepted} onChange={e => { setAccepted(e.target.checked); if (e.target.checked) setBillErr('') }} style={{ flex: 'none', width: 16, height: 16, marginTop: 2, accentColor: C.tx, cursor: 'pointer' }} />
          <span>J’accepte les <a href="/cgv" target="_blank" rel="noopener" style={{ color: C.tx, textDecoration: 'underline', textUnderlineOffset: 3 }}>CGV</a> et je demande l’accès au service dès maintenant, pendant le délai de rétractation de 14 jours. Rien n’est prélevé pendant les 7 jours d’essai.</span>
        </label>
      )}
      {billErr && <div className="callout" style={{ marginBottom: 16, color: DANGER }}><div>{billErr}</div></div>}

      <section className="pl-grid">
        {plans.map(p => {
          const isCurrent = current === p.id
          const tone = p.id === 'max' ? C.red : C.g
          return (
            <div key={p.id} className={`sl-card pl-card${isCurrent ? ' cur' : ''}`}>
              <div className="pl-h">
                <h3>{p.name}</h3>
                {isCurrent && <span className="st" style={{ color: tone, borderColor: `${tone}44`, background: `${tone}10` }}><i />Plan actuel</span>}
              </div>
              <div className="pl-price">{p.price}<small>par mois</small></div>
              <p className="pl-sub">{p.sub}</p>
              <div className="pl-feat">
                {p.features.map(f => (
                  <div key={f}><span style={{ color: tone, display: 'flex' }}><Ico name="check" size={15} /></span>{f}</div>
                ))}
              </div>
              {isCurrent ? (
                <div className="pl-note">{isPaid ? 'Abonnement actif. Gère-le avec le bouton en haut de la page.' : 'Plan actif.'}</div>
              ) : (
                <button className={`btn ${p.id === 'max' ? 'btn-p' : 'btn-s'} btn-block`} onClick={() => checkout(p.id)} disabled={loading === p.id}>
                  {loading === p.id ? 'Redirection…' : `Passer à ${p.name}`}
                </button>
              )}
            </div>
          )
        })}
      </section>

      <div className="callout">
        <span style={{ display: 'flex', color: C.tm, marginTop: 1 }}><Ico name="billing" size={16} /></span>
        <div>{isPaid
          ? 'Paiement sécurisé par Stripe. Factures et carte bancaire dans « Gérer l’abonnement ». « Résilier mon abonnement » arrête les prélèvements à la fin de la période payée. Prix TTC, TVA non applicable (art. 293 B du CGI).'
          : '7 jours d’essai gratuit sur Pro et Max. La carte est demandée au départ et le premier débit a lieu à J+7, sauf résiliation avant. Sans engagement, prix TTC, TVA non applicable (art. 293 B du CGI). Détails dans les CGV.'}</div>
      </div>
    </div>
  )
}

// ── ProfilPanel ─────────────────────────────────────────────────────────────────
function ProfilPanel({ userEmail, userMeta, plan }: { userEmail: string; userMeta: { first_name?: string; last_name?: string; phone?: string }; plan: string }) {
  const C = useContext(ThemeCtx)
  const [firstName, setFirstName] = useState(userMeta.first_name ?? '')
  const [lastName,  setLastName]  = useState(userMeta.last_name  ?? '')
  const [phone,     setPhone]     = useState(userMeta.phone      ?? '')
  const [save,      setSave]      = useState<'idle'|'saving'|'saved'|'error'>('idle')
  const [pwSave,    setPwSave]    = useState<'idle'|'saving'|'sent'|'error'>('idle')
  const [emailSave, setEmailSave] = useState<'idle'|'saving'|'sent'|'error'>('idle')
  const [email,     setEmail]     = useState(userEmail)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleting,  setDeleting]  = useState(false)
  const [deleteErr, setDeleteErr] = useState('')

  async function saveProfile() {
    setSave('saving')
    try {
      const { createClient } = await import('@/lib/supabase/client')
      const { error } = await createClient().auth.updateUser({
        data: { first_name: firstName, last_name: lastName, phone, full_name: `${firstName} ${lastName}`.trim() },
      })
      setSave(error ? 'error' : 'saved')
      if (!error) setTimeout(() => setSave('idle'), 2500)
    } catch { setSave('error') }
  }

  async function sendPasswordReset() {
    setPwSave('saving')
    try {
      const { createClient } = await import('@/lib/supabase/client')
      const { error } = await createClient().auth.resetPasswordForEmail(userEmail, { redirectTo: `${window.location.origin}/reset-password` })
      setPwSave(error ? 'error' : 'sent')
      if (!error) setTimeout(() => setPwSave('idle'), 5000)
    } catch { setPwSave('error') }
  }

  async function changeEmail() {
    if (!email || email === userEmail) return
    setEmailSave('saving')
    try {
      const { createClient } = await import('@/lib/supabase/client')
      const { error } = await createClient().auth.updateUser({ email })
      setEmailSave(error ? 'error' : 'sent')
      if (!error) setTimeout(() => setEmailSave('idle'), 4000)
    } catch { setEmailSave('error') }
  }

  async function deleteAccount() {
    if (deleteConfirm !== 'SUPPRIMER') return
    setDeleting(true); setDeleteErr('')
    try {
      const res = await fetch('/api/account/delete', { method: 'DELETE' })
      if (res.ok) {
        const { createClient } = await import('@/lib/supabase/client')
        await createClient().auth.signOut()
        window.location.href = '/login'
      } else {
        const j = await res.json().catch(() => ({}))
        setDeleteErr(typeof j?.error === 'string' ? j.error : 'La suppression a échoué. Réessaie.')
        setDeleting(false)
      }
    } catch { setDeleteErr('La suppression a échoué. Réessaie.'); setDeleting(false) }
  }

  async function logout() {
    const { createClient } = await import('@/lib/supabase/client')
    await createClient().auth.signOut()
    window.location.href = '/login'
  }

  const initials = (firstName || lastName) ? `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase() : userEmail.slice(0, 2).toUpperCase()
  const fullName = `${firstName} ${lastName}`.trim()
  const isMax = isMaxPlan(plan)
  const planLabel = isMax ? 'Max' : plan === 'pro' ? 'Pro' : 'Free'
  const planColor = isMax ? C.red : plan === 'pro' ? C.g : C.te
  const profileDirty = firstName !== (userMeta.first_name ?? '') || lastName !== (userMeta.last_name ?? '') || phone !== (userMeta.phone ?? '')

  return (
    <div className="sl sl-narrow">
      <div className="sl-top">
        <div>
          <h1>Profil</h1>
          <p>Tes informations, la sécurité de ton compte et tes données.</p>
        </div>
      </div>

      <section className="pf-grid">
        <div className="sl-card pf-id">
          <div className="pf-av">{initials}</div>
          <h3>{fullName || 'Ton profil'}</h3>
          <small>{userEmail}</small>
          <span className="st" style={{ color: planColor, borderColor: `${planColor}44`, background: `${planColor}10` }}><i />Plan {planLabel}</span>
          <button className="btn btn-s btn-block" onClick={logout}><Ico name="logout" size={15} />Se déconnecter</button>
        </div>

        <div className="pf-col">
          <div className="sl-card">
            <div className="sl-ct"><h2>Informations personnelles</h2></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="fm-grid">
                <div className="fm-field"><label htmlFor="pf-first">Prénom</label><input id="pf-first" className="fm-input" value={firstName} onChange={e => { setFirstName(e.target.value); setSave('idle') }} autoComplete="given-name" /></div>
                <div className="fm-field"><label htmlFor="pf-last">Nom</label><input id="pf-last" className="fm-input" value={lastName} onChange={e => { setLastName(e.target.value); setSave('idle') }} autoComplete="family-name" /></div>
              </div>
              <div className="fm-field">
                <label htmlFor="pf-phone">Téléphone</label>
                <input id="pf-phone" className="fm-input" value={phone} onChange={e => { setPhone(e.target.value); setSave('idle') }} autoComplete="tel" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <button className="btn btn-p" onClick={saveProfile} disabled={save === 'saving' || (!profileDirty && save !== 'error')}>{save === 'saving' ? 'Enregistrement…' : 'Enregistrer'}</button>
                {save === 'saved' && <span className="fm-msg" style={{ color: C.g }}>Profil enregistré.</span>}
                {save === 'error' && <span className="fm-msg" style={{ color: DANGER }}>L’enregistrement a échoué. Réessaie.</span>}
              </div>
            </div>
          </div>

          <div className="sl-card">
            <div className="sl-ct"><h2>Adresse email</h2><span>sert à te connecter</span></div>
            <div className="fm-field">
              <label htmlFor="pf-email">Email</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input id="pf-email" className="fm-input" value={email} onChange={e => { setEmail(e.target.value); setEmailSave('idle') }} type="email" autoComplete="email" />
                <button className="btn btn-s" onClick={changeEmail} disabled={emailSave === 'saving' || !email || email === userEmail}>{emailSave === 'saving' ? 'Envoi…' : 'Changer'}</button>
              </div>
            </div>
            {emailSave === 'sent' && <p className="fm-msg" style={{ color: C.g, marginTop: 10 }}>Lien de confirmation envoyé. Le changement s’applique une fois le lien ouvert.</p>}
            {emailSave === 'error' && <p className="fm-msg" style={{ color: DANGER, marginTop: 10 }}>Le changement a échoué. Réessaie.</p>}
          </div>

          <div className="sl-card">
            <div className="sl-ct"><h2>Mot de passe</h2></div>
            <p className="rg-desc">Il se modifie avec un lien sécurisé envoyé à <span style={{ color: C.tx }}>{userEmail}</span>.</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button className="btn btn-s" onClick={sendPasswordReset} disabled={pwSave === 'saving'}>{pwSave === 'saving' ? 'Envoi…' : 'Recevoir le lien'}</button>
              {pwSave === 'sent' && <span className="fm-msg" style={{ color: C.g }}>Lien envoyé, regarde ta boîte mail.</span>}
              {pwSave === 'error' && <span className="fm-msg" style={{ color: DANGER }}>L’envoi a échoué. Réessaie.</span>}
            </div>
          </div>

          <div className="sl-card">
            <div className="sl-ct"><h2>Mes données</h2><span>format JSON</span></div>
            <p className="rg-desc">Télécharge tout ce que Caldra garde sur toi : profil, règles, trades et alertes. Aucun identifiant ni mot de passe n’est inclus.</p>
            <a className="btn btn-s" href="/api/account/export"><Ico name="download" size={15} />Exporter mes données</a>
          </div>

          <div className="sl-card pf-danger">
            <div className="sl-ct"><h2>Supprimer mon compte</h2></div>
            <p className="rg-desc">Action définitive : ton compte, tes trades, alertes, règles et connexions sont effacés, et ton abonnement en cours est résilié sans nouveau prélèvement. Les factures déjà émises restent conservées 10 ans par Stripe, comme la loi l’impose.</p>
            <div className="fm-field">
              <label htmlFor="pf-del">Pour confirmer, tape SUPPRIMER</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input id="pf-del" className="fm-input" style={{ maxWidth: 240 }} value={deleteConfirm} onChange={e => setDeleteConfirm(e.target.value)} autoComplete="off" />
                <button className="btn btn-d" onClick={deleteAccount} disabled={deleteConfirm !== 'SUPPRIMER' || deleting}>{deleting ? 'Suppression…' : 'Supprimer définitivement'}</button>
              </div>
              {deleteErr && <span className="fm-msg" style={{ color: DANGER }}>{deleteErr}</span>}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function SupportPanel({ userEmail, onReplayGuide }: { userEmail: string; onReplayGuide?: () => void }) {
  const C = useContext(ThemeCtx)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<'idle'|'sending'|'sent'|'error'>('idle')
  const [errMsg, setErrMsg] = useState('')
  const [showAll, setShowAll] = useState<{ brokers?: boolean; props?: boolean; dets?: boolean }>({})
  const toggleAll = (k: 'brokers' | 'props' | 'dets') => setShowAll(s => ({ ...s, [k]: !s[k] }))

  async function send() {
    if (!message.trim()) return
    setStatus('sending'); setErrMsg('')
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, message }),
      })
      if (res.ok) {
        setStatus('sent'); setSubject(''); setMessage('')
      } else {
        const data = await res.json().catch(() => ({}))
        setErrMsg(data.error || "Une erreur s'est produite. Écris-nous à contact@getcaldra.com.")
        setStatus('error')
      }
    } catch {
      setErrMsg("Connexion impossible. Écris-nous à contact@getcaldra.com.")
      setStatus('error')
    }
  }

  const faq: Array<{ q: string; a: string }> = [
    { q: 'Mes trades n’apparaissent pas, que faire ?', a: "Commence par l'onglet Intégrations : la carte de ta plateforme doit indiquer Connecté, et le haut de l'onglet donne l'heure du dernier trade reçu. Avec MetaTrader 5, un refus vient presque toujours du mot de passe ou du nom exact du serveur. Avec Tradovate, la première lecture arrive dans la minute qui suit l'autorisation. Avec Interactive Brokers, compte quelques minutes, le temps qu'IBKR publie la confirmation. Si rien ne bouge, écris-nous avec le formulaire de cette page." },
    { q: 'Caldra peut-il passer des ordres sur mon compte ?', a: "Non. Toutes les connexions sont en lecture seule : mot de passe investisseur pour MetaTrader 5 (stocké chiffré), autorisation en lecture pour cTrader, token Flex pour Interactive Brokers, autorisation en lecture chez NinjaTrader pour Tradovate. Caldra lit tes trades, il ne peut ni ouvrir ni fermer une position. Tes données ne sont visibles que par toi, et tu peux les exporter ou tout supprimer depuis l'onglet Profil." },
    { q: 'Pourquoi mon score baisse alors que je suis en gain ?', a: "Parce que le score mesure ta discipline, pas ton résultat. Un trade gagnant pris en revenge sizing ou hors de ta fenêtre reste un écart, et il coûte des points. Chaque jour tu repars de 100 : une alerte de niveau 1 retire 3 points, une de niveau 2 en retire 8, une de niveau 3 en retire 18." },
    { q: 'Que faire quand une alerte tombe ?', a: "L'alerte dit ce qui vient de se passer, chiffres à l'appui. Au niveau 1, ralentis et relis ton plan avant la prochaine entrée. Au niveau 2, fais une vraie pause de quelques minutes. Au niveau 3, arrête la session pour aujourd'hui. Les alertes du jour restent dans l'onglet Session, celles des jours passés dans le Calendrier." },
    { q: 'Comment régler mes limites ?', a: "Dans l'onglet Règles : perte maximale du jour, nombre de trades, pertes d'affilée, risque par trade, horaires de session et capital. Les garde-fous de l'onglet Session et les alertes suivent ces réglages dès l'enregistrement, à partir du trade suivant. Avec le plan Max, tu peux aussi activer ou couper chaque détecteur et régler ses seuils." },
    { q: 'Je ne reçois pas les notifications sur mon téléphone', a: "Sur iPhone, Caldra doit être installé sur l'écran d'accueil (Partager, puis « Sur l'écran d'accueil ») : ouvre l'app depuis cette icône et appuie sur Activer les notifications. Sur Android et sur ordinateur, autorise les notifications de Caldra dans ton navigateur. Tu reçois une seule notification par trade, même s'il déclenche plusieurs alertes." },
    { q: 'Comment fonctionne le mode prop firm ?', a: "Dans l'onglet Règles (plan Max), choisis ta prop firm ou des règles personnalisées, puis ta phase. Caldra suit alors ta marge de perte journalière et totale, ton objectif et, si la firme l'impose, la règle de consistance. Ton score comportemental, lui, reste calculé sur toute ton activité." },
  ]

  // Les 6 premiers sont affichés d'emblée, le reste derrière « voir plus ».
  const detectors: Array<{ type: string; desc: string }> = [
    { type: 'revenge_sizing', desc: 'Tu augmentes ta taille après une perte.' },
    { type: 'immediate_reentry', desc: 'Tu te repositionnes trop vite après une sortie.' },
    { type: 'consecutive_losses', desc: 'Série de pertes d’affilée sur la session.' },
    { type: 'drawdown_alert', desc: 'Tu approches ou atteins ta limite de perte du jour.' },
    { type: 'overtrading', desc: 'Tu approches ou dépasses ton nombre max de trades.' },
    { type: 'outside_session', desc: 'Trade ouvert en dehors de ta fenêtre de session.' },
    { type: 'end_of_day_desperation', desc: 'Trade dans les dernières minutes, déjà en perte.' },
    { type: 'unfamiliar_symbol', desc: 'Symbole hors de tes instruments habituels.' },
    { type: 'stop_not_respected', desc: 'Perte réalisée au-delà de ton risque par trade.' },
    { type: 'risk_exceeded', desc: 'Position trop grande pour ton risque par trade.' },
    { type: 'overleverage', desc: 'Levier au-delà de ton seuil maximum.' },
    { type: 'no_stop', desc: 'Trade fermé sans stop-loss (option à activer).' },
    { type: 'last_cartridge', desc: 'Une perte de plus au risque max atteindrait ta limite du jour.' },
    { type: 'hot_reversal', desc: 'Retour rapide sur le même actif en sens inverse après une perte.' },
    { type: 'euphoria_sizing', desc: 'Tu augmentes ta taille après un gain.' },
    { type: 'averaging_down', desc: 'Tu réattaques le même sens après 2 pertes.' },
    { type: 'accelerating_frequency', desc: 'Tes entrées s’accélèrent alors que tu perds.' },
    { type: 'cut_winners_hold_losers', desc: 'Gagnants tenus bien moins longtemps que les perdants.' },
    { type: 'drawdown_override', desc: 'Tu continues à trader après avoir dépassé ta limite.' },
    { type: 'news_trading', desc: 'Entrée à ±10 min d’une news à fort impact.' },
    { type: 'profit_giveback', desc: 'Tu rends une bonne partie de ton pic de gain du jour.' },
    { type: 'daily_target_reached', desc: 'Tu continues alors que ton objectif de gain du jour est atteint.' },
    { type: 'position_stacking', desc: 'Plusieurs positions ouvertes en même temps, même actif, même sens.' },
  ]
  const FIRST = 6
  const shownDets = showAll.dets ? detectors : detectors.slice(0, FIRST)

  // ⚠️ Listes dérivées des serveurs connus des terminaux MT5 installés sur le VPS.
  // À ajuster si on ajoute/retire un terminal broker.
  const mt5Brokers = ['Vantage', 'Pepperstone', 'IC Markets', 'OANDA', 'FxPro', 'Fusion Markets', 'Admirals', 'ThinkMarkets', 'PU Prime', 'XM (XMGlobal)', 'Deriv']
  const propFirms  = ['FundedNext', 'FundingPips', 'Goat Funded', 'Funded Trading Plus', 'IC Funded', 'Vega Funded', 'WeGetFunded', 'Shark Funded', 'Kudo Funded', 'Moneta Funded', 'FundedVerse', 'OANDA Prop Trader']

  return (
    <div className="sl sl-narrow">
      <div className="sl-top">
        <div>
          <h1>Aide et support</h1>
          <p>Une question, un bug, une suggestion : on répond sous 24 h ouvrées.</p>
        </div>
        {onReplayGuide && (
          <div className="sl-top-r">
            <button className="btn btn-s" onClick={onReplayGuide}>Revoir la visite guidée</button>
          </div>
        )}
      </div>

      <section className="an-two" style={{ alignItems: 'start' }}>
        <div className="sl-card">
          <div className="sl-ct"><h2>Nous écrire</h2><span>réponse à {userEmail}</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="fm-field">
              <label htmlFor="sup-subject">Sujet</label>
              <input id="sup-subject" className="fm-input" value={subject} onChange={e => setSubject(e.target.value)} />
            </div>
            <div className="fm-field">
              <label htmlFor="sup-msg">Message</label>
              <textarea id="sup-msg" className="fm-input" value={message} onChange={e => { setMessage(e.target.value); if (status !== 'sending') setStatus('idle') }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button className="btn btn-p" onClick={send} disabled={status === 'sending' || !message.trim()}>{status === 'sending' ? 'Envoi…' : 'Envoyer'}</button>
              {status === 'sent' && <span className="fm-msg" style={{ color: C.g }}>Message envoyé. Une copie arrive dans ta boîte mail, réponse sous 24 h ouvrées.</span>}
              {status === 'error' && <span className="fm-msg" style={{ color: DANGER }}>{errMsg}</span>}
            </div>
          </div>
        </div>

        <div className="sl-card">
          <div className="sl-ct"><h2>Questions fréquentes</h2></div>
          <div className="faq">
            {faq.map((f, i) => (
              <details key={i} open={i === 0}>
                <summary>{f.q}<span className="chev" style={{ display: 'flex' }}><Ico name="chev" size={14} /></span></summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <div className="sl-card">
        <div className="sl-ct"><h2>Brokers et prop firms compatibles</h2><span>MetaTrader 5</span></div>
        <div className="chips-k">Brokers</div>
        <div className="chips">
          {(showAll.brokers ? mt5Brokers : mt5Brokers.slice(0, FIRST)).map(b => <span key={b}>{b}</span>)}
          {mt5Brokers.length > FIRST && <button type="button" className="chip-more" onClick={() => toggleAll('brokers')}>{showAll.brokers ? 'Voir moins' : `+${mt5Brokers.length - FIRST} autres`}</button>}
        </div>
        <div className="chips-k">Prop firms</div>
        <div className="chips">
          {(showAll.props ? propFirms : propFirms.slice(0, FIRST)).map(b => <span key={b}>{b}</span>)}
          {propFirms.length > FIRST && <button type="button" className="chip-more" onClick={() => toggleAll('props')}>{showAll.props ? 'Voir moins' : `+${propFirms.length - FIRST} autres`}</button>}
        </div>
        <div className="callout" style={{ marginTop: 18 }}>
          <div>Ton broker n’apparaît pas, ou tu vois le statut « Broker bientôt disponible » ? <a href="mailto:contact@getcaldra.com?subject=Broker%20non%20disponible" style={{ color: C.tx }}>Écris-nous</a> avec son nom : on l’active en général sous 24 à 48 h.</div>
        </div>
      </div>

      <div className="sl-card">
        <div className="sl-ct"><h2>Les 23 détecteurs</h2><span>14 dans Pro, les 23 dans Max</span></div>
        <p className="rg-desc">Caldra repère ces schémas en direct. Les seuils chiffrés se règlent dans l’onglet Règles, les autres suivent une logique fixe.</p>
        <div className="det-cat">
          {shownDets.map(d => (
            <div key={d.type}>
              <b><span className="det-ic"><AlertIcon type={d.type} size={14} /></span>{alertLabel(d.type)}{MAX_ONLY_DETECTORS.has(d.type) && <span className="tag max">Max</span>}</b>
              <p>{d.desc}</p>
            </div>
          ))}
        </div>
        <button type="button" className="see-more" onClick={() => toggleAll('dets')}>
          {showAll.dets ? 'Voir moins' : `Voir les ${detectors.length - FIRST} autres détecteurs`}
          <span style={{ display: 'flex', transform: showAll.dets ? 'rotate(-90deg)' : 'rotate(90deg)', transition: 'transform .2s' }}><Ico name="chev" size={13} /></span>
        </button>
      </div>

      <div className="callout">
        <span style={{ display: 'flex', color: C.tm, marginTop: 1 }}><Ico name="aide" size={16} /></span>
        <div>Tu préfères l’email ? Écris à <a href="mailto:contact@getcaldra.com" style={{ color: C.tx }}>contact@getcaldra.com</a>, réponse sous 24 h ouvrées.</div>
      </div>
    </div>
  )
}

// ── Refonte 2026-12 : icônes, styles du shell et écran Session live ─────────────
// Shell façon site public : barre latérale fine, en-tête discret, contenu aéré.
// Les styles vivent dans des classes (survol, responsive) générées depuis la palette.
const ICON_PATHS: Record<string, string> = {
  session: 'M3 12h4l3-7 4 14 3-7h4',
  calendrier: 'M4 6.5h16V20H4zM4 10.5h16M8.5 3.5v5M15.5 3.5v5',
  analytics: 'M4 19.5h16M7 16v-5M12 16V6.5M17 16v-8',
  rapports: 'M6.5 3.5h8l4 4v13h-12zM14 3.5v4.5h4.5M9.5 12.5h6M9.5 16h4',
  integrations: 'M9 3.5v4M15 3.5v4M6.5 7.5h11v4a5.5 5.5 0 0 1-11 0zM12 17v3.5',
  regles: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1M15 5v4M9 10v4M17 15v4',
  billing: 'M3.5 6h17v12h-17zM3.5 10h17M7 14.5h4',
  profil: 'M12 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5zM4.5 20a7.5 7.5 0 0 1 15 0',
  aide: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM9.6 9.4a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.8-.9 1.4v.6M12 16.6v.1',
  logout: 'M14.5 4h4.5v16h-4.5M10 8l-4 4 4 4M6.5 12H16',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  download: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chev: 'M9.5 6l6 6-6 6',
  // Débriefs IA : deux étincelles (remplacent l'ancienne boussole, 2026-12-13).
  debrief: 'M10.5 6c.6 4.1 3.4 6.9 7.5 7.5-4.1.6-6.9 3.4-7.5 7.5-.6-4.1-3.4-6.9-7.5-7.5 4.1-.6 6.9-3.4 7.5-7.5zM18.5 2.5c.25 1.75 1.25 2.75 3 3-1.75.25-2.75 1.25-3 3-.25-1.75-1.25-2.75-3-3 1.75-.25 2.75-1.25 3-3z',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  flag: 'M5.5 21V4M5.5 4.8c2.2-1.2 4.3-1.2 6.5 0s4.3 1.2 6.5 0v8.4c-2.2 1.2-4.3 1.2-6.5 0s-4.3-1.2-6.5 0',
  clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2',
  config: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
}
// ── FloatNote — encart flottant (jalon, rappel, notifications, connexion) ──────────
// Aux couleurs du thème (plus de fond sombre codé en dur en mode clair), icône dessinée
// au lieu d'un émoji. Une seule forme pour tous les messages ponctuels de Caldra.
function FloatNote({ icon, kicker, tone = 'violet', bottom = false, action, onClose, children }: {
  icon: string; kicker: string; tone?: 'violet' | 'green'; bottom?: boolean
  action?: React.ReactNode; onClose: () => void; children: React.ReactNode
}) {
  const C = useContext(ThemeCtx)
  const accent = tone === 'green' ? C.g : C.red
  return (
    <div className={bottom ? 'cd-float-b' : undefined} role="status" style={{
      position: 'fixed', ...(bottom ? { bottom: 24 } : { top: 64 }), left: '50%', transform: 'translateX(-50%)', zIndex: 9998,
      display: 'flex', alignItems: 'center', gap: 12, maxWidth: 540, width: 'calc(100vw - 32px)', boxSizing: 'border-box',
      padding: '12px 12px 12px 12px', borderRadius: 16, background: C.sf, border: `1px solid ${C.b2}`, boxShadow: C.shPop,
      fontFamily: SANS, animation: 'fadeUp .3s ease',
    }}>
      <span style={{
        width: 36, height: 36, borderRadius: 10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: accent, background: tone === 'green' ? `${C.g}17` : C.rd, border: `1px solid ${tone === 'green' ? `${C.g}45` : C.rb}`,
      }}>
        <Ico name={icon} size={17} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 500, color: accent, marginBottom: 2 }}>{kicker}</div>
        <div style={{ fontSize: 13, lineHeight: 1.45, color: C.tm }}>{children}</div>
      </div>
      {action}
      <button className="cd-icbtn" aria-label="Fermer" onClick={onClose} style={{ width: 28, height: 28 }}><Ico name="close" size={14} /></button>
    </div>
  )
}

function Ico({ name, size = 16 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON_PATHS[name] ?? ''} />
    </svg>
  )
}

const DANGER = '#ef6f5e'

// Barre d'onglets mobile : fine et basse, 8 px au-dessus du bas de la page (dans Safari,
// juste au-dessus de sa barre d'outils). Dans l'app installée sur iPhone, la page descend
// jusqu'au bord de l'écran : la barre remonte alors au-dessus de la zone du geste
// d'accueil (34 px). Les éléments flottants (menu Configuration, toasts, barre
// d'enregistrement) suivent la même variable.
const TB_B = 'var(--tb-b)'

function shellCss(C: Palette) {
  const dark = C.bg === '#000000'
  const glass = dark ? 'rgba(16,17,21,.82)' : 'rgba(255,255,255,.86)'
  const glassRing = dark ? '#101115' : '#ffffff'
  return `
  :root{--tb-b:max(8px, calc(env(safe-area-inset-bottom) - 8px))}
  @media (display-mode: standalone){@supports (-webkit-touch-callout: none){:root{--tb-b:max(34px, calc(env(safe-area-inset-bottom) + 2px))}}}
  .cd-app{display:grid;grid-template-columns:240px minmax(0,1fr);height:100vh;background:${C.bg};color:${C.tx};font-family:${SANS};letter-spacing:-.011em;-webkit-font-smoothing:antialiased}
  :focus-visible{outline:2px solid ${C.red};outline-offset:2px}
  .cd-rail{display:flex;flex-direction:column;border-right:1px solid ${C.b};padding:20px 14px 14px;min-height:0;overflow-y:auto}
  .cd-logo{display:flex;align-items:baseline;gap:9px;padding:2px 10px 22px}
  .cd-logo b{font-size:13px;letter-spacing:8px;font-weight:600;color:${C.tx}}
  .cd-logo span{font-size:7px;letter-spacing:3px;color:${C.red};font-weight:600}
  .cd-status{display:flex;align-items:center;gap:10px;margin:0 2px 8px;padding:11px 12px;border:1px solid ${C.b};border-radius:12px;background:${C.sf};box-shadow:${C.sh};font-size:12.5px;color:${C.tm}}
  .cd-status small{display:block;font-size:12px;color:${C.te};margin-top:1px}
  .cd-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0}
  .cd-dot.live{background:${C.g};box-shadow:0 0 0 3px ${C.g}22;animation:pulse 2.4s infinite}
  .cd-grp{font-size:12px;font-weight:500;color:${C.te};padding:18px 10px 7px}
  .cd-nav{display:flex;align-items:center;gap:11px;width:100%;padding:8px 10px;border-radius:9px;font-size:13.5px;color:${C.td};background:none;border:0;cursor:pointer;text-align:left;font-family:inherit;letter-spacing:inherit;position:relative;transition:color .15s,background .15s}
  .cd-nav:hover{color:${C.tx};background:${C.hv}}
  .cd-nav.on{color:${C.tx};background:${dark ? C.sf2 : C.sf};box-shadow:${dark ? `inset 0 0 0 1px ${C.b}` : `${C.sh},inset 0 0 0 1px ${C.b}`}}
  .cd-nav.on::before{content:'';position:absolute;left:-14px;top:9px;bottom:9px;width:2px;border-radius:0 2px 2px 0;background:${C.red}}
  .cd-nav .cd-badge{margin-left:auto;font-size:12px;padding:1px 7px;border-radius:99px;background:${C.rd};color:${C.red};border:1px solid ${C.rb}}
  .cd-foot{margin-top:auto;padding-top:16px;display:flex;flex-direction:column;gap:6px}
  .cd-tool{display:flex;align-items:center;gap:10px;width:100%;padding:7px 10px;border-radius:9px;font-size:12.5px;color:${C.td};background:none;border:0;cursor:pointer;font-family:inherit;text-align:left}
  .cd-tool:hover{color:${C.tx};background:${C.hv}}
  .cd-tool.hot{color:${C.red}}
  .cd-user{display:flex;align-items:center;gap:10px;padding:10px;margin-top:6px;border:1px solid ${C.b};border-radius:12px;background:${C.sf};box-shadow:${C.sh}}
  .cd-av{width:32px;height:32px;border-radius:50%;background:${C.sf2};border:1px solid ${C.b2};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;flex-shrink:0;color:${C.tx}}
  .cd-user-t{min-width:0;flex:1}
  .cd-user-t div{font-size:12.5px;color:${C.tx};overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .cd-user-t small{font-size:12px;color:${C.te}}
  .cd-icbtn{width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;color:${C.td};background:none;border:0;cursor:pointer;flex-shrink:0}
  .cd-icbtn:hover{color:${C.tx};background:${C.hv}}
  .cd-main{display:flex;flex-direction:column;min-width:0;min-height:0}
  .cd-head{height:56px;flex-shrink:0;display:flex;align-items:center;gap:12px;padding:0 28px;border-bottom:1px solid ${C.b}}
  .cd-crumb{font-size:13px;color:${C.te};display:flex;align-items:center;gap:8px}
  .cd-crumb b{color:${C.tx};font-weight:500}
  .cd-head-r{margin-left:auto;display:flex;align-items:center;gap:10px}
  .cd-pill{display:inline-flex;align-items:center;gap:7px;padding:4px 11px;border-radius:99px;font-size:12px;border:1px solid ${C.b2};background:${dark ? 'transparent' : C.sf};color:${C.td};white-space:nowrap}
  .cd-body{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column}
  .cd-mtop,.cd-tabbar,.cd-sheet,.cd-sheet-bg{display:none}
  @media(max-width:900px){
    /* Pas d'effet élastique en bout de page : sur iPhone il entraînait la barre du bas avec lui. */
    html,body{overscroll-behavior-y:none}
    .cd-app{grid-template-columns:1fr;height:auto;min-height:100dvh}
    .cd-rail,.cd-head{display:none}
    .cd-mtop{display:flex;align-items:center;gap:10px;height:52px;padding:0 14px;position:sticky;top:0;z-index:60;background:${C.bg};border-bottom:1px solid ${C.b}}
    /* Navigation mobile : barre d'icônes flottante centrée en bas ; Configuration ouvre une feuille */
    .cd-tabbar{display:flex;align-items:center;gap:2px;position:fixed;left:50%;bottom:${TB_B};transform:translateX(-50%);z-index:80;padding:4px;border-radius:999px;background:${glass};border:1px solid ${C.b2};backdrop-filter:blur(18px) saturate(1.5);-webkit-backdrop-filter:blur(18px) saturate(1.5);box-shadow:0 12px 36px rgba(0,0,0,${dark ? '.5' : '.14'})}
    .cd-tb{position:relative;width:48px;height:36px;border:0;border-radius:999px;background:none;color:${C.td};display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:color .15s,background .2s,transform .12s}
    .cd-tb:active{transform:scale(.92)}
    .cd-tb.on{background:${C.tx};color:${C.bg}}
    .cd-tb-dot{position:absolute;top:6px;right:12px;width:7px;height:7px;border-radius:50%;background:${C.red};box-shadow:0 0 0 2px ${glassRing}}
    .cd-tb.on .cd-tb-dot{box-shadow:0 0 0 2px ${C.tx}}
    .cd-sheet-bg{display:block;position:fixed;inset:0;z-index:78;background:${C.ov};animation:fadeIn .15s}
    .cd-sheet{display:block;position:fixed;left:50%;bottom:calc(${TB_B} + 56px);z-index:79;width:min(330px,calc(100vw - 24px));transform:translateX(-50%);padding:6px;border-radius:18px;background:${C.sf};border:1px solid ${C.b2};box-shadow:0 20px 60px rgba(0,0,0,${dark ? '.55' : '.16'});animation:cdSheetIn .22s cubic-bezier(.2,.8,.2,1)}
    .cd-sheet-h{font-size:12px;font-weight:500;color:${C.te};padding:10px 12px 6px}
    .cd-sheet-it{display:flex;align-items:center;gap:12px;width:100%;padding:12px;border:0;border-radius:12px;background:none;color:${C.tm};font-family:inherit;font-size:14.5px;letter-spacing:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .cd-sheet-it:hover,.cd-sheet-it.on{background:${C.sf2};color:${C.tx}}
    .cd-sheet-go{margin-left:auto;display:flex;color:${C.te}}
    .cd-body{overflow:visible;padding-bottom:calc(${TB_B} + 66px)}
    .cd-float-b{bottom:calc(${TB_B} + 58px)!important}
  }
  @keyframes cdSheetIn{from{opacity:0;transform:translate(-50%,10px) scale(.98)}to{opacity:1;transform:translate(-50%,0)}}

  /* ── Session live ── */
  .sl{width:100%;max-width:1440px;margin:0 auto;padding:28px 28px 40px;display:flex;flex-direction:column;gap:14px}
  .sl-top{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:6px}
  .sl-top h1{font-size:26px;font-weight:500;letter-spacing:-.025em;line-height:1.15;color:${C.tx}}
  .sl-top p{font-size:14px;color:${C.td};margin-top:6px;max-width:640px;line-height:1.5}
  .sl-top-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .sl-card{background:${C.sf};border:1px solid ${C.b};border-radius:16px;padding:20px;min-width:0;position:relative;box-shadow:${C.sh}}
  .sl-ct{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:16px;min-height:22px}
  .sl-ct h2{font-size:13.5px;font-weight:500;color:${C.tx};letter-spacing:-.01em}
  .sl-ct span{font-size:12px;color:${C.te}}
  .sl-hero{display:grid;grid-template-columns:minmax(280px,1.05fr) minmax(240px,1fr) minmax(300px,1.25fr);gap:14px}
  .sl-grid{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(320px,1fr);gap:14px;align-items:stretch}
  .sl-score{display:flex;align-items:center;gap:22px}
  .sl-chip{display:inline-flex;align-items:center;gap:7px;padding:4px 11px;border-radius:99px;font-size:12px;font-weight:500;border:1px solid}
  .sl-chip i{width:6px;height:6px;border-radius:50%;background:currentColor}
  .sl-note{font-size:13px;color:${C.td};line-height:1.55;margin-top:10px}
  .sl-k{font-size:12px;color:${C.te};margin-bottom:8px}
  .sl-big{font-size:44px;font-weight:500;letter-spacing:-.035em;line-height:1;font-variant-numeric:tabular-nums;color:${C.pnl}}
  .sl-sub{display:flex;gap:18px;margin-top:18px;padding-top:16px;border-top:1px solid ${C.b};flex-wrap:wrap}
  .sl-sub div{min-width:62px}
  .sl-sub b{display:block;font-size:17px;font-weight:500;font-variant-numeric:tabular-nums;color:${C.tx};letter-spacing:-.02em}
  .sl-sub small{font-size:12px;color:${C.te}}
  .sl-guard{margin-bottom:15px}
  .sl-guard:last-child{margin-bottom:0}
  .sl-guard-h{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:7px;font-size:12.5px}
  .sl-guard-h span{color:${C.td}}
  .sl-guard-h b{font-weight:500;font-variant-numeric:tabular-nums}
  .sl-track{height:6px;border-radius:99px;background:${C.b};overflow:hidden}
  .sl-fill{height:100%;border-radius:99px;transition:width .5s cubic-bezier(.2,.8,.2,1),background .3s}
  .sl-strip{height:44px;border-radius:10px;overflow:hidden;border:1px solid ${C.b};margin-bottom:16px}
  .sl-chart{height:180px}
  .sl-feed{display:flex;flex-direction:column;gap:8px;max-height:392px;overflow-y:auto;margin:0 -4px;padding:0 4px}
  .sl-al{padding:12px 14px;border-radius:12px;border:1px solid ${C.b};background:${C.bg};animation:fadeUp .25s ease}
  .sl-al-h{display:flex;align-items:center;gap:8px;margin-bottom:5px}
  .sl-al-h b{font-size:12.5px;font-weight:500}
  .sl-al-h time{margin-left:auto;font-size:12px;color:${C.te};font-variant-numeric:tabular-nums}
  .sl-al p{font-size:13px;color:${C.tm};line-height:1.45}
  .sl-al em{display:block;font-style:normal;font-size:12px;color:${C.td};line-height:1.45;margin-top:7px;padding-top:7px;border-top:1px solid ${C.b}}
  .sl-lvl{font-size:12px;font-weight:600;padding:1px 6px;border-radius:5px;border:1px solid}
  .sl-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px;padding:36px 16px;color:${C.td};font-size:13px;line-height:1.5}
  .sl-empty .ic{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:1px solid ${C.b2};color:${C.tm}}
  .sl-tr{display:grid;grid-template-columns:52px minmax(90px,1.2fr) 70px 70px minmax(70px,.8fr) 44px;align-items:center;gap:10px;padding:11px 8px;border-radius:10px;cursor:pointer;font-size:13px;font-variant-numeric:tabular-nums}
  .sl-tr:hover{background:${C.hv}}
  .sl-tr.hd{cursor:default;font-size:12px;color:${C.te};padding-top:0;padding-bottom:8px;border-bottom:1px solid ${C.b};border-radius:0;margin-bottom:4px}
  .sl-tr.hd:hover{background:none}
  .sl-tr .r{text-align:right}
  .sl-tr .m{color:${C.td}}
  .sl-dir{font-size:12px;padding:2px 7px;border-radius:5px;border:1px solid ${C.b2};color:${C.td};margin-left:7px}
  .sl-det{display:flex;gap:22px;flex-wrap:wrap;margin:2px 8px 8px 62px;padding:12px 14px;border-radius:10px;background:${C.bg};border:1px solid ${C.b};animation:fadeIn .15s}
  .sl-det small{display:block;font-size:12px;color:${C.te};margin-bottom:2px}
  .sl-det span{font-size:12.5px;color:${C.tm};font-variant-numeric:tabular-nums}
  .sl-mini{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;width:100%;margin-top:10px}
  .sl-mini div{text-align:center;padding:8px 4px;border-radius:10px;background:${C.bg};border:1px solid ${C.b}}
  .sl-mini b{display:block;font-size:14px;font-weight:500;font-variant-numeric:tabular-nums}
  .sl-mini small{font-size:12px;color:${C.te}}
  .sl-toast{position:fixed;bottom:22px;right:22px;z-index:300;max-width:340px;background:${C.sf2};border:1px solid ${C.b2};border-radius:16px;padding:16px 18px;animation:fadeUp .35s ease}
  @media(max-width:1180px){.sl-hero{grid-template-columns:1fr 1fr}.sl-hero>:last-child{grid-column:1/-1}}
  @media(max-width:900px){
    .sl{padding:18px 14px 32px}
    .sl-toast{left:14px;right:14px;bottom:calc(${TB_B} + 58px);max-width:none}
    .sl-hero,.sl-grid{grid-template-columns:1fr}
    .sl-big{font-size:38px}
    .sl-tr{grid-template-columns:44px minmax(80px,1fr) 64px minmax(60px,.8fr) 36px}
    .sl-tr .hide-m{display:none}
    .sl-det{margin-left:8px}
  }

  /* ── Analytics + Calendrier ── */
  .an-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
  .an-kpi b{display:block;font-size:30px;font-weight:500;letter-spacing:-.03em;line-height:1.05;font-variant-numeric:tabular-nums;color:${C.tx}}
  .an-kpi small{display:block;font-size:12px;color:${C.te};margin-top:8px}
  .an-donut{display:flex;align-items:center;gap:16px}
  .an-donut svg{flex-shrink:0}
  .an-eq{display:grid;grid-template-columns:minmax(0,1.9fr) minmax(260px,1fr);gap:14px}
  .an-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid ${C.b}}
  .an-row:first-of-type{border-top:0;padding-top:0}
  .an-row span{display:block;font-size:13px;color:${C.tm}}
  .an-row small{display:block;font-size:12px;color:${C.te};margin-top:2px}
  .an-row b{font-size:17px;font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:${C.tx};white-space:nowrap}
  .an-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
  .an-bw{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}
  .an-bw div{padding:12px 14px;border-radius:12px;background:${C.bg};border:1px solid ${C.b}}
  .an-bw small{display:block;font-size:12px;color:${C.te};margin-bottom:4px}
  .an-bw b{font-size:18px;font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
  .an-bw span{font-size:12px;color:${C.td};margin-left:7px}
  .an-pat{display:grid;grid-template-columns:minmax(0,150px) 1fr 34px;align-items:center;gap:12px;margin-bottom:11px;font-size:12.5px}
  .an-pat>span{color:${C.td};overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .an-pat b{font-weight:500;text-align:right;color:${C.tm};font-variant-numeric:tabular-nums}
  .an-ls{margin-bottom:18px}
  .an-ls:last-child{margin-bottom:0}
  .an-ls-h{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px}
  .an-ls-h span{font-size:14px;color:${C.tx}}
  .an-ls-h b{font-size:17px;font-weight:500;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
  .an-ls small{display:block;font-size:12px;color:${C.te};margin-top:7px}
  .an-dow{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;height:170px}
  .an-dow>div{display:flex;flex-direction:column;align-items:center;gap:6px;min-height:0}
  .an-dow>div>span{font-size:12px;font-variant-numeric:tabular-nums}
  .an-dow-bar{flex:1;width:100%;max-width:44px;display:flex;align-items:flex-end;border-radius:8px;background:${C.bg};border:1px solid ${C.b};overflow:hidden}
  .an-dow-bar i{display:block;width:100%;border-radius:6px 6px 0 0;transition:height .5s cubic-bezier(.2,.8,.2,1)}
  .an-dow small{font-size:12px;color:${C.te}}
  .ca-legend{display:flex;gap:14px;font-size:12px;color:${C.td}}
  .ca-legend span{display:inline-flex;align-items:center;gap:6px}
  .ca-legend i{width:8px;height:8px;border-radius:50%}
  .ca-layout{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(300px,1fr);gap:14px;align-items:start}
  .ca-nav{height:30px;min-width:30px;padding:0 9px;border-radius:8px;border:1px solid ${C.b2};background:none;color:${C.td};font-size:15px;cursor:pointer;font-family:inherit}
  .ca-nav:hover{color:${C.tx};background:${C.hv}}
  .ca-today{font-size:12px}
  .ca-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
  .ca-dow{margin-bottom:6px}
  .ca-dow div{font-size:12px;color:${C.te};text-align:center;padding:2px 0}
  .ca-day{position:relative;min-height:86px;border-radius:12px;border:1px solid ${C.b};background:${C.bg};padding:9px 10px 12px;display:flex;flex-direction:column;align-items:flex-start;text-align:left;font-family:inherit;color:${C.tx};overflow:hidden}
  .ca-day.off{opacity:.5}
  .ca-day.we{opacity:.25}
  .ca-day.has{cursor:pointer;background:${C.sf2};transition:border-color .15s,transform .15s}
  .ca-day.has:hover{border-color:${C.b3}}
  .ca-day.on{border-color:${C.red};box-shadow:0 0 0 1px ${C.red}}
  .ca-day.today .ca-n{color:${C.tx};font-weight:600}
  .ca-n{display:flex;align-items:center;gap:6px;font-size:12px;color:${C.te};font-variant-numeric:tabular-nums}
  .ca-n i{width:5px;height:5px;border-radius:50%}
  .ca-day b{font-size:22px;font-weight:500;letter-spacing:-.03em;line-height:1;margin-top:auto;font-variant-numeric:tabular-nums}
  .ca-day small{font-size:12px;color:${C.td};margin-top:4px;font-variant-numeric:tabular-nums}
  .ca-bar{position:absolute;left:10px;right:10px;bottom:0;height:3px;border-radius:3px 3px 0 0}
  .ca-pf{position:absolute;top:8px;right:8px;font-size:8.5px;font-weight:600;letter-spacing:.04em;color:${C.red};border:1px solid ${C.rb};border-radius:4px;padding:0 4px}
  @media(max-width:1180px){.an-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.an-eq,.ca-layout{grid-template-columns:1fr}}
  @media(max-width:900px){
    .an-two{grid-template-columns:1fr}
    .an-kpi b{font-size:26px}
    .ca-grid{gap:4px}
    .ca-day{min-height:60px;padding:6px 6px 9px;border-radius:9px}
    .ca-day b{font-size:16px}
    .ca-day small,.ca-pf{display:none}
    .ca-bar{left:6px;right:6px}
    .ca-legend{display:none}
  }

  /* ── Réglages : champs, boutons, interrupteurs, badges ── */
  .sl-narrow{max-width:1180px}
  .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:38px;padding:0 16px;border-radius:9px;font-size:13px;font-weight:500;font-family:inherit;letter-spacing:inherit;cursor:pointer;border:1px solid transparent;text-decoration:none;white-space:nowrap;transition:opacity .15s,background .15s,border-color .15s,color .15s;box-sizing:border-box}
  .btn-p{background:${C.btn};color:${C.btnTx}}
  .btn-p:hover{opacity:.86}
  .btn-s{background:none;color:${C.tx};border-color:${C.b2}}
  .btn-s:hover{background:${C.hv};border-color:${C.b3}}
  .btn-d{background:none;color:${DANGER};border-color:${DANGER}55}
  .btn-d:hover{background:${DANGER}14}
  .btn:disabled{opacity:.4;cursor:not-allowed}
  .btn-sm{height:32px;padding:0 12px;font-size:12.5px;border-radius:8px}
  .btn-block{width:100%}
  .fm-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:13px 0;border-top:1px solid ${C.b}}
  .fm-rows>.fm-row:first-child{border-top:0;padding-top:2px}
  .fm-row:last-child{padding-bottom:0}
  .fm-l{min-width:0}
  .fm-l span{display:block;font-size:13.5px;color:${C.tx}}
  .fm-l small{display:block;font-size:12px;color:${C.te};margin-top:3px;line-height:1.45}
  .fm-in{display:flex;align-items:center;gap:8px;flex-shrink:0}
  .fm-unit{font-size:12px;color:${C.te};min-width:24px}
  .fm-input{background:${C.bg};border:1px solid ${C.b2};border-radius:9px;padding:0 12px;height:38px;font-size:13.5px;color:${C.tx};font-family:inherit;letter-spacing:inherit;outline:none;transition:border-color .15s,box-shadow .15s;width:100%;box-sizing:border-box}
  .fm-input:focus{border-color:${C.red};box-shadow:0 0 0 3px ${C.rd}}
  .fm-input:disabled{opacity:.5;cursor:not-allowed}
  .fm-input.num{width:96px;text-align:right;font-variant-numeric:tabular-nums}
  .fm-input.sm{width:70px;height:32px;font-size:13px}
  .fm-input.time{width:104px;text-align:center}
  textarea.fm-input{height:auto;min-height:150px;padding:11px 12px;resize:vertical;line-height:1.5}
  select.fm-input{appearance:none;-webkit-appearance:none;cursor:pointer;padding-right:30px;background-image:linear-gradient(45deg,transparent 50%,${C.td} 50%),linear-gradient(135deg,${C.td} 50%,transparent 50%);background-position:calc(100% - 16px) 16px,calc(100% - 11px) 16px;background-size:5px 5px;background-repeat:no-repeat}
  select.fm-input option,select.fm-input optgroup{background:${C.sf2};color:${C.tx}}
  .fm-field{display:flex;flex-direction:column;gap:7px;min-width:0}
  .fm-field>label{font-size:12.5px;color:${C.td}}
  .fm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
  .fm-msg{font-size:12.5px}
  .fm-sw{width:40px;height:23px;border-radius:99px;border:0;padding:2px;background:${C.b2};cursor:pointer;display:flex;align-items:center;transition:background .2s;flex-shrink:0}
  .fm-sw i{width:19px;height:19px;border-radius:50%;background:#fff;transition:transform .2s cubic-bezier(.2,.8,.2,1);box-shadow:0 1px 3px rgba(0,0,0,.35)}
  .fm-sw.on{background:${C.red}}
  .fm-sw.on i{transform:translateX(17px)}
  .fm-sw:disabled{opacity:.4;cursor:not-allowed}
  .seg{display:flex;flex-wrap:wrap;gap:8px}
  .seg button{height:34px;padding:0 13px;border-radius:9px;border:1px solid ${C.b2};background:none;color:${C.tm};font-size:13px;font-family:inherit;cursor:pointer;transition:border-color .15s,background .15s,color .15s}
  .seg button:hover{border-color:${C.b3};color:${C.tx}}
  .seg button.on{background:${C.btn};color:${C.btnTx};border-color:${C.btn}}
  .st{display:inline-flex;align-items:center;gap:7px;font-size:12px;padding:4px 10px;border-radius:99px;border:1px solid;white-space:nowrap;flex-shrink:0}
  .st i{width:6px;height:6px;border-radius:50%;background:currentColor}
  .st.pulse i{animation:pulse 1.5s infinite}
  .tag{display:inline-flex;align-items:center;font-size:12px;font-weight:500;padding:1px 7px;border-radius:5px;border:1px solid ${C.b2};color:${C.te};flex-shrink:0}
  .tag.max{color:${C.red};border-color:${C.rb}}
  .callout{display:flex;gap:11px;align-items:flex-start;padding:13px 15px;border-radius:12px;background:${C.bg};border:1px solid ${C.b};font-size:13px;color:${C.td};line-height:1.55}
  .callout.info{border-color:${C.rb};background:${C.rd};color:${C.tm}}
  .callout.warn{border-color:${DANGER}44;background:${DANGER}0d;color:${C.tm}}
  .callout.ok{border-color:${C.g}40;background:${C.g}0d;color:${C.tm}}
  .callout .cd-dot{margin-top:6px}
  .sec-h{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:12px 0 -2px;flex-wrap:wrap}
  .sec-h h2{font-size:16px;font-weight:500;letter-spacing:-.015em;color:${C.tx}}
  .sec-h p{font-size:13px;color:${C.te}}
  .upsell{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 18px;border-radius:12px;border:1px dashed ${C.b2};flex-wrap:wrap}
  .upsell p{font-size:13px;color:${C.td};line-height:1.55;flex:1;min-width:220px}
  .upsell b{color:${C.tx};font-weight:500}

  /* Intégrations */
  .int-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
  .int-card{display:flex;flex-direction:column}
  .int-card.soon{opacity:.55}
  .int-h{display:flex;align-items:center;gap:13px;margin-bottom:14px}
  .int-logo{width:44px;height:44px;border-radius:12px;background:${C.sf2};border:1px solid ${C.b2};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;color:${C.tx};flex-shrink:0;letter-spacing:.02em}
  .int-h h3{font-size:15px;font-weight:500;color:${C.tx};display:flex;align-items:center;gap:8px}
  .int-h .st{margin-left:auto}
  .int-p{font-size:13px;color:${C.td};line-height:1.6;margin-bottom:16px}
  .int-meta{font-size:12px;color:${C.te};margin:-6px 0 16px;font-variant-numeric:tabular-nums}
  .int-act{margin-top:auto;display:flex;gap:8px;flex-wrap:wrap}
  .int-act .btn{flex:1}
  .int-steps{display:flex;flex-direction:column;gap:9px}
  .int-steps div{display:flex;gap:10px;align-items:flex-start;font-size:12.5px;color:${C.td};line-height:1.5}
  .int-steps b{width:20px;height:20px;border-radius:50%;border:1px solid ${C.b2};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:500;color:${C.tm};flex-shrink:0}
  .adv{border:1px solid ${C.b};border-radius:16px;background:${C.sf};box-shadow:${C.sh}}
  .adv summary{list-style:none;display:flex;align-items:center;gap:12px;padding:16px 20px;cursor:pointer;font-size:13.5px;color:${C.tx}}
  .adv summary::-webkit-details-marker{display:none}
  .adv summary small{font-size:12px;color:${C.te};margin-left:auto}
  .adv summary .chev{transition:transform .2s;color:${C.te}}
  .adv[open] summary .chev{transform:rotate(90deg)}
  .adv-body{padding:0 20px 20px}
  .key{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 12px 10px 14px;border-radius:10px;background:${C.bg};border:1px solid ${C.b};flex-wrap:wrap}
  .key code{font-family:inherit;font-size:13px;color:${C.tm};word-break:break-all;font-variant-numeric:tabular-nums}

  /* Règles */
  .rg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}
  .det-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:32px}
  .det-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 0;border-top:1px solid ${C.b};min-height:56px;box-sizing:border-box}
  .det-row>span{display:flex;align-items:center;gap:8px;font-size:13px;color:${C.tm};min-width:0}
  .det-row.off>span{color:${C.te}}
  .det-th{display:flex;align-items:center;gap:6px}
  .det-th small{font-size:12px;color:${C.te}}
  .rg-save{position:sticky;bottom:16px;z-index:6;display:flex;align-items:center;gap:14px;padding:12px 12px 12px 18px;border-radius:14px;background:${C.sf2};border:1px solid ${C.b2};box-shadow:${C.shPop};margin-top:4px}
  .rg-save.dirty{border-color:${C.rb}}
  .rg-save>div{flex:1;min-width:0}
  .rg-save b{display:block;font-size:13.5px;font-weight:500;color:${C.tx}}
  .rg-save small{display:block;font-size:12px;color:${C.te};margin-top:2px}
  .rg-save .cd-dot{flex-shrink:0}
  .modal-bg{position:fixed;inset:0;background:${C.ov};display:flex;align-items:center;justify-content:center;z-index:100000;padding:20px;animation:fadeIn .15s}
  .modal{width:min(440px,100%);background:${C.sf};border:1px solid ${C.b2};border-radius:16px;padding:22px;box-shadow:${C.shPop};font-family:${SANS};animation:fadeUp .2s ease}
  .modal h3{font-size:16px;font-weight:500;color:${C.tx};margin-bottom:10px;letter-spacing:-.01em}
  .modal p{font-size:13px;color:${C.td};line-height:1.6;white-space:pre-line}
  .modal-act{display:flex;gap:10px;justify-content:flex-end;margin-top:22px}

  /* Rapports */
  .rp-row{display:flex;align-items:center;gap:14px;padding:13px 0;border-top:1px solid ${C.b}}
  .rp-list>.rp-row:first-child{border-top:0;padding-top:0}
  .rp-ic{width:38px;height:38px;border-radius:10px;background:${C.sf2};border:1px solid ${C.b2};display:flex;align-items:center;justify-content:center;color:${C.tm};flex-shrink:0}
  .rp-row>div:not(.rp-ic){flex:1;min-width:0}
  .rp-row b{display:block;font-size:13.5px;font-weight:500;color:${C.tx}}
  .rp-row small{display:block;font-size:12px;color:${C.te};margin-top:2px}
  .rp-what{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}
  .rp-what b{display:block;font-size:13.5px;font-weight:500;color:${C.tx};margin:10px 0 4px}
  .rp-what p{font-size:12.5px;color:${C.td};line-height:1.55}
  .rp-what .rp-ic{width:32px;height:32px;border-radius:9px}

  /* Abonnement */
  .pl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:stretch}
  .pl-card{display:flex;flex-direction:column;padding:24px}
  .pl-card.cur{border-color:${C.b3}}
  .pl-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px}
  .pl-h h3{font-size:17px;font-weight:500;color:${C.tx}}
  .pl-price{font-size:40px;font-weight:500;letter-spacing:-.035em;line-height:1.1;color:${C.tx};font-variant-numeric:tabular-nums}
  .pl-price small{font-size:14px;letter-spacing:0;color:${C.te};font-weight:400;margin-left:4px}
  .pl-sub{font-size:13px;color:${C.td};margin:6px 0 18px;line-height:1.5}
  .pl-feat{display:flex;flex-direction:column;gap:10px;padding-top:18px;border-top:1px solid ${C.b};margin-bottom:22px}
  .pl-feat div{display:flex;gap:10px;align-items:flex-start;font-size:13px;color:${C.tm};line-height:1.45}
  .pl-feat svg{flex-shrink:0;margin-top:1px}
  .pl-card .btn{margin-top:auto}
  .pl-note{font-size:12.5px;color:${C.te};text-align:center;margin-top:auto;padding-top:4px}

  /* Profil */
  .pf-grid{display:grid;grid-template-columns:300px minmax(0,1fr);gap:14px;align-items:start}
  .pf-id{display:flex;flex-direction:column;align-items:center;text-align:center;padding:28px 20px 20px;position:sticky;top:0}
  .pf-av{width:76px;height:76px;border-radius:50%;background:${C.sf2};border:1px solid ${C.b2};display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:500;color:${C.tx};letter-spacing:.02em;margin-bottom:14px}
  .pf-id h3{font-size:17px;font-weight:500;color:${C.tx}}
  .pf-id>small{font-size:12.5px;color:${C.te};margin-top:3px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .pf-id .st{margin:14px 0 18px}
  .pf-col{display:flex;flex-direction:column;gap:14px;min-width:0}
  .pf-danger{border-color:${DANGER}33}
  .pf-danger .sl-ct h2{color:${DANGER}}

  /* Aide */
  .faq details{border-top:1px solid ${C.b}}
  .faq details:first-child{border-top:0}
  .faq summary{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;cursor:pointer;font-size:13.5px;color:${C.tx}}
  .faq details:first-child summary{padding-top:0}
  .faq summary::-webkit-details-marker{display:none}
  .faq summary .chev{color:${C.te};transition:transform .2s;flex-shrink:0}
  .faq details[open] summary .chev{transform:rotate(90deg)}
  .faq details p{font-size:13px;color:${C.td};line-height:1.6;padding-bottom:14px}
  .det-cat{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  .det-cat>div{padding:13px 14px;border-radius:12px;background:${C.bg};border:1px solid ${C.b}}
  .det-cat b{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:500;color:${C.tx};margin-bottom:4px}
  .det-cat p{font-size:12.5px;color:${C.te};line-height:1.45}
  .chips{display:flex;flex-wrap:wrap;gap:7px}
  .chips span{font-size:12.5px;color:${C.tm};background:${C.bg};border:1px solid ${C.b2};border-radius:8px;padding:5px 10px}
  .chips-k{font-size:12px;color:${C.te};margin:16px 0 8px}
  .chips-k:first-child{margin-top:0}
  .chip-more{font:inherit;font-size:12.5px;color:${C.td};background:none;border:1px dashed ${C.b2};border-radius:8px;padding:5px 10px;cursor:pointer;transition:color .15s,border-color .15s}
  .chip-more:hover{color:${C.tx};border-color:${C.b3}}
  .det-ic{display:flex;color:${C.red};flex-shrink:0}
  .see-more{font:inherit;font-size:12.5px;color:${C.td};background:none;border:0;padding:0;margin-top:14px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:color .15s}
  .see-more:hover{color:${C.tx}}

  @media(max-width:1180px){
    .det-list{grid-template-columns:1fr}
    .rp-what{grid-template-columns:repeat(2,minmax(0,1fr))}
    .pf-grid{grid-template-columns:1fr}
    .pf-id{position:static}
    .det-cat{grid-template-columns:repeat(2,minmax(0,1fr))}
  }
  @media(max-width:900px){
    .int-grid,.rg-grid,.pl-grid,.fm-grid{grid-template-columns:1fr}
    .rp-what,.det-cat{grid-template-columns:1fr}
    .fm-row{align-items:flex-start;flex-direction:column;gap:10px}
    .fm-row.sw{flex-direction:row;align-items:center}
    .fm-row .fm-in{align-self:stretch}
    .fm-row .fm-in .fm-input.num,.fm-row .fm-in .fm-input.time{flex:1;width:auto;text-align:left}
    .fm-row .fm-in select.fm-input{flex:1}
    .det-row{flex-wrap:wrap}
    .rg-save{bottom:calc(${TB_B} + 56px)}
    .rg-save small{display:none}
  }
  .sl-ct .tag{font-size:12px}
  .rg-desc{font-size:13px;color:${C.td};line-height:1.55;margin-bottom:16px}
  .pf-body{display:flex;flex-direction:column;gap:16px;padding-top:16px;margin-top:13px;border-top:1px solid ${C.b}}
  .pf-facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  .pf-facts div{padding:12px 14px;border-radius:12px;background:${C.bg};border:1px solid ${C.b}}
  .pf-facts small{display:block;font-size:12px;color:${C.te};margin-bottom:4px}
  .pf-facts b{font-size:18px;font-weight:500;letter-spacing:-.02em;color:${C.tx};font-variant-numeric:tabular-nums}
  .pf-in{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:10px}
  .pf-f{display:flex;flex-direction:column;gap:7px;padding:12px 14px;border-radius:12px;background:${C.bg};border:1px solid ${C.b}}
  .pf-f small{font-size:12px;color:${C.te}}
  .pf-f span{display:flex;align-items:center;gap:8px}
  .pf-f .fm-input.num{width:100%;text-align:left}
  .pf-f i{font-style:normal;font-size:12px;color:${C.te};min-width:12px}
  .pf-f em{font-style:normal;font-size:12px;color:${C.td};font-variant-numeric:tabular-nums}
  @media(max-width:900px){.pf-facts{grid-template-columns:1fr}}
  `
}

// ── Teintes de violet (identité Caldra) ──────────────────────────────────────────
// Le violet porte l'attention : pâle et calme quand le score est bon, profond et saturé
// quand la session se dégrade. Interpolation continue entre trois teintes.
function mixHex(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  const k = Math.max(0, Math.min(1, t))
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')
}
function scoreTone(score: number, C: Palette): string {
  const [hi, mid, lo] = C.bg === C_DARK.bg ? ['#d4cbf5', '#9984d8', '#7149ec'] : ['#ab9de9', '#6b55cf', '#4527c2']
  const s = Math.max(0, Math.min(100, score))
  return s >= 55 ? mixHex(mid, hi, (s - 55) / 45) : mixHex(lo, mid, s / 55)
}

// ── ScoreDial — score comportemental, anneau fin ─────────────────────────────────
function ScoreDial({ score, size = 148 }: { score: number; size?: number }) {
  const C = useContext(ThemeCtx)
  const col = scoreTone(score, C)
  const sw = size >= 120 ? 4 : 3.5
  const r = size / 2 - sw
  const circ = 2 * Math.PI * r
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Score comportemental ${score} sur 100`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={C.b} strokeWidth={sw} />
        {score > 0 && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={sw} strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={circ * (1 - score / 100)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1), stroke .5s' }} />
        )}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontSize: size * 0.3, fontWeight: 500, letterSpacing: '-.04em', lineHeight: 1, color: C.tx, fontVariantNumeric: 'tabular-nums' }}>{score}</span>
        <span style={{ fontSize: 12, color: C.te, marginTop: 5 }}>sur 100</span>
      </div>
    </div>
  )
}

// Regroupe les alertes par type : une alerte qui se re-déclenche remonte en haut avec ×N.
function groupAlerts(alerts: AlertRow[]) {
  const map = new Map<string, { type: string; level: number; message: string; created_at: any; count: number; detail: any }>()
  for (const a of alerts) {
    const type = a.type ?? ''
    const at = (a as any).created_at ?? null
    const ex = map.get(type)
    if (!ex) {
      map.set(type, { type, level: a.level ?? 1, message: a.message, created_at: at, count: 1, detail: (a as any).detail ?? null })
    } else {
      ex.count += 1
      ex.level = Math.max(ex.level, a.level ?? 1)
      if (at && (!ex.created_at || new Date(at).getTime() > new Date(ex.created_at).getTime())) {
        ex.created_at = at; ex.message = a.message; ex.detail = (a as any).detail ?? null
      }
    }
  }
  return [...map.values()].sort((x, y) => (y.created_at ? new Date(y.created_at).getTime() : 0) - (x.created_at ? new Date(x.created_at).getTime() : 0))
}

// Niveaux d'alerte en violet : N3 plein (violet profond), N2 contour violet, N1 neutre.
function levelColor(lvl: number, C: Palette) { return lvl >= 3 ? scoreTone(0, C) : lvl >= 2 ? C.red : C.td }
function levelPill(lvl: number, C: Palette): React.CSSProperties {
  if (lvl >= 3) { const v = scoreTone(0, C); return { color: '#fff', borderColor: v, background: v } }
  if (lvl >= 2) return { color: C.red, borderColor: `${C.red}59`, background: `${C.red}14` }
  return { color: C.td, borderColor: C.b2, background: 'transparent' }
}
function levelBorder(lvl: number, C: Palette): string | undefined {
  return lvl >= 2 ? `${levelColor(lvl, C)}40` : undefined
}

// ── SessionLive — écran principal ─────────────────────────────────────────────────
function SessionLive({ trades, alerts, stats, financialPnl, yesterdayStats, rules, connected, challenge, challengeTrades, plan, dayNote, onCloseNote }: {
  trades: TradeRow[]; alerts: AlertRow[]; stats: SessionStats; financialPnl: number
  plan?: string
  dayNote?: string | null; onCloseNote?: () => void
  yesterdayStats: { score: number; pnl: number; alerts: number } | null
  rules: TradingRules | null; connected?: boolean
  challenge?: ChallengeData | null
  challengeTrades?: TradeRow[] | null
}) {
  const C = useContext(ThemeCtx)
  const [expandedTrade, setExpandedTrade] = useState<string | null>(null)

  const score = computeScore(alerts)
  const streak = consecutiveLosses(trades)
  const sortedTrades = [...trades].sort((a, b) => new Date(b.entry_time).getTime() - new Date(a.entry_time).getTime())
  const accountSize = rules?.account_size || 10000
  // Drawdown = couche FINANCIÈRE (scopée au challenge), donc basé sur financialPnl.
  const ddLimit = rules ? (rules.max_daily_drawdown_pct / 100) * accountSize : 0
  const ddLoss = Math.abs(Math.min(0, financialPnl))
  const ddPct = ddLimit > 0 ? Math.min(100, Math.round(ddLoss / ddLimit * 100)) : 0
  const maxTrades = rules?.max_trades_per_session ?? 0
  const maxCL = rules?.max_consecutive_losses ?? 0

  // Vue prop firm active uniquement si le flag est vrai (fallback legacy = firme configurée).
  const propActiveSaved = (rules as any)?.prop_firm_active ?? !!(rules as any)?.prop_firm
  const propFirmId = (propActiveSaved && (rules as any)?.prop_firm) ? ((rules as any).prop_firm as string) : null
  const propFirm = propFirmId ? resolvePropFirm(propFirmId, (rules as any)?.detector_config) : null
  const propFirmStart = propFirm ? ((rules as any)?.prop_firm_started_at as string | null) : null
  // En challenge, la courbe suit tout le challenge (challengeTrades même vide).
  const curveTrades = (challenge && challengeTrades) ? challengeTrades : trades
  const challengeMultiDay = !!(challenge && challengeTrades) && new Set(
    challengeTrades.filter(t => t.pnl != null && t.entry_time).map(t => t.entry_time.slice(0, 10))
  ).size > 1

  const tone = scoreTone(score, C)
  const status = score >= 70 ? 'Sous contrôle' : score >= 40 ? 'Vigilance' : 'Pause conseillée'
  const serious = alerts.filter(a => (a.level ?? a.severity ?? 1) >= 2).length
  const verdict = trades.length === 0 && alerts.length === 0
    ? (connected ? 'Aucun trade pour l’instant. Caldra surveille chaque entrée dès qu’elle arrive.' : 'Connecte ta plateforme dans Intégrations pour que Caldra suive ta session en direct.')
    : score >= 70 && serious === 0
    ? `Session propre : ${stats.total_trades} trade${stats.total_trades > 1 ? 's' : ''}, ${alerts.length === 0 ? 'aucune alerte' : `${alerts.length} alerte${alerts.length > 1 ? 's' : ''} mineure${alerts.length > 1 ? 's' : ''}`}. Continue sur ce rythme.`
    : score >= 70
    // Score encore haut mais une alerte de niveau 2 ou 3 : on ne parle plus d'alertes mineures.
    ? `${stats.total_trades} trade${stats.total_trades > 1 ? 's' : ''}, ${alerts.length} alerte${alerts.length > 1 ? 's' : ''} dont ${serious} de niveau 2 ou 3. Relis ton plan avant la prochaine entrée.`
    : score >= 40
    ? `${alerts.length} alerte${alerts.length > 1 ? 's' : ''} sur ${stats.total_trades} trade${stats.total_trades > 1 ? 's' : ''}. Un schéma se dessine : ralentis avant la prochaine entrée.`
    : `${alerts.length} alertes, dont des alertes graves. Ta session se dégrade : une pause vaut mieux qu’un trade de plus.`
  const note = score >= 70 && serious === 0
    ? 'Sizing et timing cohérents sur les derniers trades.'
    : score >= 40
    ? 'Un comportement à risque a été détecté. Reste attentif.'
    : 'Plusieurs alertes actives. Relis tes règles avant de continuer.'

  const famHit = familyScores(alerts).scores.filter(v => v < 100).length

  // Barre neutre, violette dès 80 % de la limite ; chiffres toujours en blanc.
  const guardCol = (pct: number) => pct >= 80 ? C.red : C.b3
  const fmtMoney = fmtCapital
  const guards = [
    { label: 'Perte du jour', value: ddLimit > 0 ? `${fmtMoney(ddLoss)} / ${fmtMoney(ddLimit)}` : '—', pct: ddPct },
    { label: 'Trades', value: maxTrades > 0 ? `${stats.total_trades} / ${maxTrades}` : String(stats.total_trades), pct: maxTrades > 0 ? Math.min(100, Math.round(stats.total_trades / maxTrades * 100)) : 0 },
    { label: 'Pertes d’affilée', value: maxCL > 0 ? `${streak} / ${maxCL}` : String(streak), pct: maxCL > 0 ? Math.min(100, Math.round(streak / maxCL * 100)) : 0 },
  ]
  const grouped = groupAlerts(alerts)
  const winRate = stats.total_trades > 0 ? Math.round(stats.wins / stats.total_trades * 100) : null

  return (
    <div className="sl">
      <div className="sl-top">
        <div>
          <h1>Session du jour</h1>
          <p>{verdict}</p>
        </div>
        <div className="sl-top-r">
          {propFirmStart && <PropFirmChip start={propFirmStart} />}
          {rules && <span className="cd-pill">Fenêtre {rules.session_start.slice(0, 5)}–{rules.session_end.slice(0, 5)}</span>}
        </div>
      </div>

      <section className="sl-hero">
        <div className="sl-card sl-score" data-tour="score">
          <ScoreDial score={score} />
          <div style={{ minWidth: 0 }}>
            <div className="sl-k">Score comportemental</div>
            <span className="sl-chip" style={{ color: tone, borderColor: `${tone}55`, background: `${tone}14` }}><i />{status}</span>
            <div className="sl-note">{note}</div>
          </div>
        </div>

        <div className="sl-card">
          <div className="sl-k">P&amp;L {propFirm ? 'du compte' : 'de session'}</div>
          <div className="sl-big">{fmtEur(financialPnl)}</div>
          <div className="sl-sub">
            <div><b>{stats.total_trades}</b><small>trades</small></div>
            <div><b>{winRate == null ? '—' : `${winRate}${NBSP}%`}</b><small>réussite</small></div>
            <div><b>{stats.wins}·{stats.losses}</b><small>gains·pertes</small></div>
            {yesterdayStats && <div><b style={{ color: C.td }}>{fmtEur(yesterdayStats.pnl)}</b><small>hier · {yesterdayStats.score} pts</small></div>}
          </div>
        </div>

        <div className="sl-card">
          <div className="sl-ct"><h2>Garde-fous</h2><span>tes limites du jour</span></div>
          {guards.map(g => (
            <div key={g.label} className="sl-guard">
              <div className="sl-guard-h"><span>{g.label}</span><b style={{ color: C.tx }}>{g.value}</b></div>
              <div className="sl-track"><div className="sl-fill" style={{ width: `${Math.max(g.pct, g.pct > 0 ? 3 : 0)}%`, background: guardCol(g.pct) }} /></div>
            </div>
          ))}
        </div>
      </section>

      <section className="sl-grid">
        <div className="sl-card">
          <div className="sl-ct">
            <h2>{propFirm ? 'Solde du compte' : 'Courbe de session'}</h2>
            {challenge ? <ChallengeBadge data={challenge} /> : <span>P&amp;L cumulé, trade après trade</span>}
          </div>
          <div className="sl-strip" data-tour="sessionline">
            <SessionLine alerts={alerts} score={score} pnl={stats.total_pnl} />
          </div>
          <div className="sl-chart">
            <PnlChart trades={curveTrades} drawdownAmt={rules ? ddLimit : undefined} baseline={propFirm ? accountSize : undefined} multiDay={challengeMultiDay} />
          </div>
        </div>

        <div className="sl-card" data-tour="alerts">
          <div className="sl-ct"><h2>Alertes</h2><span>{alerts.length > 0 ? `${alerts.length} aujourd’hui` : 'en direct'}</span></div>
          {grouped.length === 0 ? (
            <div className="sl-empty">
              <div className="ic"><Ico name="check" size={18} /></div>
              <div><b style={{ color: C.tx, fontWeight: 500 }}>Aucune alerte</b><br />Tes règles sont respectées jusqu’ici.</div>
            </div>
          ) : (
            <div className="sl-feed">
              {grouped.map(a => {
                const tech = alertTechnical(a.type, a.detail)
                return (
                  <div key={a.type} className="sl-al" style={{ borderColor: levelBorder(a.level, C) }}>
                    <div className="sl-al-h">
                      <span className="sl-lvl" style={levelPill(a.level, C)}>N{a.level}</span>
                      <b>{alertLabel(a.type)}</b>
                      {a.count > 1 && <span style={{ fontSize: 12, color: C.td }}>×{a.count}</span>}
                      {a.created_at && <time>{fmtTime(a.created_at)}</time>}
                    </div>
                    <p>{a.message}</p>
                    {tech && <em>{tech}</em>}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <section className="sl-grid">
        <div className="sl-card">
          <div className="sl-ct"><h2>Trades du jour</h2><span>{trades.length > 0 ? `${trades.length} trade${trades.length > 1 ? 's' : ''}` : ''}</span></div>
          {sortedTrades.length === 0 ? (
            <div className="sl-empty">
              <div className="ic"><Ico name="session" size={18} /></div>
              <div>{connected ? 'Aucun trade aujourd’hui pour l’instant.' : 'Aucun trade aujourd’hui. Connecte ta plateforme dans l’onglet Intégrations.'}</div>
            </div>
          ) : (
            <div>
              <div className="sl-tr hd">
                <span>Heure</span><span>Actif</span><span className="r">Taille</span><span className="r hide-m">Durée</span><span className="r">P&amp;L</span><span />
              </div>
              {sortedTrades.map((t, i) => {
                const tradeAlerts = alerts.filter(a =>
                  a.trade_id ? a.trade_id === t.id
                  : a.created_at && t.entry_time && Math.abs(new Date(a.created_at).getTime() - new Date(t.entry_time).getTime()) < 90000
                )
                const top = [...tradeAlerts].sort((a, b) => (b.level ?? b.severity ?? 1) - (a.level ?? a.severity ?? 1))[0]
                const lvl = top ? (top.level ?? top.severity ?? 1) : 0

                const isOpen = t.status === 'open' || t.exit_price == null
                const key = String(t.id ?? i)
                const open = expandedTrade === key
                const pts = t.entry_price && t.exit_price
                  ? (t.direction === 'long' ? t.exit_price - t.entry_price : t.entry_price - t.exit_price)
                  : null
                return (
                  <div key={key}>
                    <div className="sl-tr" role="button" tabIndex={0} aria-expanded={open}
                      onClick={() => setExpandedTrade(open ? null : key)}
                      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setExpandedTrade(open ? null : key) } }}
                      style={open ? { background: C.b } : undefined}>
                      <span className="m">{fmtTime(t.entry_time)}</span>
                      <span style={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
                        <span style={{ color: C.tx, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.symbol}</span>
                        <span className="sl-dir">{t.direction === 'long' ? 'Long' : 'Short'}</span>
                      </span>
                      <span className="r m">{t.size}</span>
                      <span className="r m hide-m">{isOpen ? 'en cours' : fmtDuration(t.entry_time, t.exit_time)}</span>
                      <span className="r" style={{ color: isOpen ? C.o : C.pnl }}>{isOpen ? 'ouvert' : fmtEur(t.pnl ?? 0)}</span>
                      <span className="r">{lvl > 0 && <span className="sl-lvl" style={levelPill(lvl, C)}>N{lvl}</span>}</span>
                    </div>
                    {open && (
                      <div className="sl-det">
                        <div><small>Entrée</small><span>{t.entry_price ?? '—'}</span></div>
                        <div><small>Sortie</small><span>{t.exit_price ?? '—'}</span></div>
                        <div><small>Durée</small><span>{fmtDuration(t.entry_time, t.exit_time)}</span></div>
                        <div><small>Taille</small><span>{t.size} lot</span></div>
                        {pts !== null && <div><small>Points / pips</small><span>{`${pts > 0 ? '+' : ''}${fmtDec(pts, 2)}`}</span></div>}
                        {tradeAlerts.slice(0, 3).map((a, ai) => (
                          <div key={ai}><small>Alerte</small><span style={{ color: levelColor(a.level ?? 1, C) }}>N{a.level ?? 1} · {alertLabel(a.type)}</span></div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="sl-card">
          <div className="sl-ct"><h2>Profil comportemental</h2><span>{famHit === 0 ? 'aucune famille touchée' : `${famHit} famille${famHit > 1 ? 's' : ''} touchée${famHit > 1 ? 's' : ''}`}</span></div>
          <FamilyRadar alerts={alerts} plan={plan} rules={rules} />
        </div>
      </section>

      {dayNote && (
        <div className="sl-toast">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: C.te }}>Message du jour</span>
            <button onClick={onCloseNote} aria-label="Fermer" className="cd-icbtn" style={{ width: 24, height: 24, fontSize: 16 }}>×</button>
          </div>
          <div style={{ fontSize: 14, color: C.tm, lineHeight: 1.5 }}>{dayNote}</div>
        </div>
      )}
    </div>
  )
}


// ── Main component ─────────────────────────────────────────────────────────────
const TABS: Array<{ id: string; label: string }> = [
  { id: 'session',     label: 'Session' },
  { id: 'calendrier', label: 'Calendrier' },
  { id: 'analytics',  label: 'Analytique' },
  { id: 'integrations',  label: 'Intégrations' },
]

const SETTINGS_ITEMS = [
  { id: 'profil',        label: 'Profil' },
  { id: 'regles',        label: 'Règles' },
  { id: 'rapports',   label: 'Rapports' },
  { id: 'billing',       label: 'Abonnement' },
]

type TabId = 'session' | 'calendrier' | 'analytics' | 'rapports' | 'integrations' | 'regles' | 'billing' | 'profil' | 'aide'

const NAV_GROUPS: { label: string; items: { id: TabId; label: string }[] }[] = [
  { label: 'Trading', items: [
    { id: 'session', label: 'Session' },
    { id: 'calendrier', label: 'Calendrier' },
    { id: 'analytics', label: 'Analytique' },
    { id: 'rapports', label: 'Rapports' },
  ] },
  { label: 'Configuration', items: [
    { id: 'integrations', label: 'Intégrations' },
    { id: 'regles', label: 'Règles' },
    { id: 'billing', label: 'Abonnement' },
    { id: 'profil', label: 'Profil' },
    { id: 'aide', label: 'Aide' },
  ] },
]

// ── FirstConnectionGuide — tour guidé « spotlight » de première connexion ────────
// Bascule sur l'onglet de l'étape ET met en surbrillance l'élément ciblé (data-tour) :
// la carte se déplace près de lui. S'affiche 1× (localStorage), rejouable depuis Aide.
const GUIDE_STEPS: { tab?: TabId; target?: string; highlight?: boolean; icon: string; title: string; body: string }[] = [
  { tab: 'session', icon: 'debrief', title: 'Bienvenue sur Caldra', body: "Caldra lit chaque trade de ta plateforme et t'alerte quand ta taille grimpe après une perte, quand tu enchaînes les entrées ou quand ta limite du jour approche." },
  { tab: 'session', target: 'score', highlight: true, icon: 'check', title: 'Le score de session', body: "Ta discipline notée sur 100. Tu pars de 100 et chaque alerte retire des points\u00a0: 3 au niveau 1, 8 au niveau 2, 18 au niveau 3. Le score ne dépend pas de ton P&L." },
  { tab: 'session', target: 'sessionline', highlight: true, icon: 'session', title: 'La ligne de session', body: "Ta séance en direct dans le temps. D'un coup d'œil tu vois si tu tiens ton cadre ou si ça commence à déraper." },
  { tab: 'session', target: 'alerts', highlight: true, icon: 'bell', title: 'Les alertes', body: "Dès qu'un comportement à risque se déclenche, l'alerte apparaît ici en temps réel, avec la conséquence à la clé pour t'aider à corriger." },
  { tab: 'calendrier', target: 'calendar', icon: 'calendrier', title: 'Calendrier', body: "Tes journées de trading en un coup d'œil. Le score et le résultat de chaque jour t'aident à repérer tes bonnes et mauvaises séries." },
  { tab: 'analytics', target: 'equity', icon: 'analytics', title: 'Analytique', body: "Tes vraies métriques : courbe d'évolution du capital, profit factor, performance par symbole, et tes patterns comportementaux récurrents." },
  { tab: 'rapports', target: 'reports', icon: 'rapports', title: 'Rapports', body: "Tes rapports hebdomadaire et mensuel en PDF : synthèse, métriques, comparaison avec la période précédente et recommandations." },
  { tab: 'regles', target: 'rules', icon: 'regles', title: 'Règles', body: "Règle tes garde-fous (perte du jour, horaires, taille de position) et active le mode prop firm si tu passes un challenge." },
  { tab: 'integrations', target: 'integrations', icon: 'integrations', title: 'Intégrations', body: "Connecte cTrader, MetaTrader 5, Interactive Brokers ou Tradovate, en lecture seule. Le tableau de bord se met à jour dès qu'un trade arrive." },
  { tab: 'session', icon: 'flag', title: 'À toi de jouer', body: "Connecte ta plateforme dans Intégrations et Caldra analysera chaque trade. Bon trading, et garde la discipline." },
]

function FirstConnectionGuide({ setActiveTab, onClose }: { setActiveTab: (t: TabId) => void; onClose: () => void }) {
  const C = useContext(ThemeCtx)
  const [step, setStep] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const cur = GUIDE_STEPS[step]
  const last = step === GUIDE_STEPS.length - 1

  // À chaque étape : bascule sur l'onglet, puis (si élément ciblé) le centre à l'écran et
  // mesure sa position. On retente vite (toutes les 40 ms) jusqu'à trouver l'élément → la
  // carte apparaît DIRECTEMENT sur la cible (pas de passage par le bas). Tant que la cible
  // n'est pas mesurée, on ne montre pas la carte (rect=null).
  useEffect(() => {
    if (cur.tab) setActiveTab(cur.tab)
    setRect(null)
    if (!cur.target) return
    let cancelled = false, tries = 0
    const tick = () => {
      if (cancelled) return
      const el = document.querySelector(`[data-tour="${cur.target}"]`) as HTMLElement | null
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'auto' })
        requestAnimationFrame(() => { if (!cancelled) setRect(el.getBoundingClientRect()) })
        return
      }
      if (tries++ < 25) setTimeout(tick, 40)
    }
    tick()
    return () => { cancelled = true }
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onR = () => {
      if (!cur.target) return
      const el = document.querySelector(`[data-tour="${cur.target}"]`) as HTMLElement | null
      if (el) setRect(el.getBoundingClientRect())
    }
    window.addEventListener('resize', onR)
    return () => window.removeEventListener('resize', onR)
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  const CARD_W = 360, CARD_H = 224
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const w = Math.min(CARD_W, vw - 24)
  const card: React.CSSProperties = rect
    ? (() => {
        const below = rect.bottom + 16 + CARD_H < vh
        const top = below ? rect.bottom + 16 : Math.max(12, rect.top - CARD_H - 16)
        const left = Math.max(12, Math.min(vw - w - 12, rect.left + rect.width / 2 - w / 2))
        return { position: 'fixed', top, left, width: w }
      })()
    : { position: 'fixed', top: Math.max(12, vh / 2 - CARD_H / 2), left: Math.max(12, vw / 2 - w / 2), width: w }   // bienvenue/outro = milieu

  // On n'affiche la carte que quand elle est prête (étape sans cible, OU cible mesurée) →
  // elle apparaît directement au bon endroit, jamais en transit depuis ailleurs.
  const cardReady = !cur.target || !!rect

  return createPortal(
    <>
      {cur.highlight && rect ? (
        // Surbrillance d'un élément précis (réservée aux 3 phares de Session).
        <div style={{ position: 'fixed', top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12, borderRadius: 16, boxShadow: `0 0 0 9999px ${C.ov}`, border: '1.5px solid #9984d8', pointerEvents: 'none', zIndex: 100000, transition: 'all .2s ease' }} />
      ) : (
        // Onglets / bienvenue : fond uniforme, pas de highlight. La carte se positionne
        // juste à des endroits variés (via l'élément cible quand il y en a un).
        <div style={{ position: 'fixed', inset: 0, background: C.ov, zIndex: 100000, pointerEvents: 'none' }} />
      )}
      {cardReady && <div style={{ ...card, background: C.sf, border: `.5px solid ${C.b2}`, borderRadius: 16, overflow: 'hidden', boxShadow: C.shPop, fontFamily: SANS, zIndex: 100001, animation: 'fadeUp .18s ease' }}>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: 'linear-gradient(90deg, transparent, rgba(153,132,216,.9) 40%, transparent)' }} />
        <div style={{ padding: '20px 22px 16px' }}>
          <span style={{ width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.red, background: C.rd, border: `1px solid ${C.rb}`, marginBottom: 12 }}><Ico name={cur.icon} size={17} /></span>
          <div style={{ fontSize: 15.5, fontWeight: 600, color: C.tx, marginBottom: 7 }}>{cur.title}</div>
          <div style={{ fontSize: 12.5, color: C.td, lineHeight: 1.6 }}>{cur.body}</div>
          <div style={{ display: 'flex', gap: 5, marginTop: 16 }}>
            {GUIDE_STEPS.map((_, i) => (
              <div key={i} style={{ width: i === step ? 16 : 6, height: 6, borderRadius: 3, background: i === step ? C.red : C.b3, transition: 'all .2s' }} />
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: C.te, fontSize: 12, fontFamily: SANS, cursor: 'pointer' }}>Passer</button>
            <div style={{ display: 'flex', gap: 8 }}>
              {step > 0 && <button onClick={() => setStep(s => Math.max(0, s - 1))} style={{ padding: '8px 14px', borderRadius: 8, background: 'transparent', color: C.td, border: `.5px solid ${C.b2}`, fontSize: 12.5, fontFamily: SANS, cursor: 'pointer' }}>Précédent</button>}
              <button onClick={() => last ? onClose() : setStep(s => s + 1)} style={{ padding: '8px 16px', borderRadius: 8, background: C.btn, color: C.btnTx, border: 'none', fontSize: 12.5, fontWeight: 600, fontFamily: SANS, cursor: 'pointer' }}>{last ? 'Terminer' : 'Suivant'}</button>
            </div>
          </div>
        </div>
      </div>}
    </>,
    document.body
  )
}

export default function DashboardClient({
  userId, userEmail, initialScore, initialAlerts, initialTrades, initialStats,
  yesterdayStats, tradingRules, apiKeyPrefix, historicalSessions, journalTrades, plan, userMeta,
  ctraderConnected, ctraderConflict, ctraderPending, lastTradeAt, platformConnected, allTimePatterns,
  initialSeen, legacySeen, capitalBase, initialTheme,
}: DashboardClientProps) {
  // Thème lu côté serveur dans le cookie `caldra-theme` : la page arrive directement
  // dans le bon mode (plus de passage par le sombre ni d'erreur d'hydratation en clair).
  const [theme, setTheme] = useState<'dark' | 'light'>(initialTheme ?? 'dark')
  const C = theme === 'dark' ? C_DARK : C_LIGHT
  const saveTheme = (t: 'dark' | 'light') => {
    document.cookie = `caldra-theme=${t}; path=/; max-age=31536000; samesite=lax`
    try { localStorage.setItem('caldra-theme', t) } catch {}
  }
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    saveTheme(next)
  }
  // Reprise de l'ancien réglage (localStorage seul, avant le cookie).
  useEffect(() => {
    if (document.cookie.includes('caldra-theme=')) return
    let stored: string | null = null
    try { stored = localStorage.getItem('caldra-theme') } catch {}
    if (stored === 'light' || stored === 'dark') {
      saveTheme(stored)
      if (stored !== theme) setTheme(stored)
    }
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  const [activeTab, setActiveTab] = useState<TabId>('session')
  const [settingsOpen, setSettingsOpen] = useState(false)
  // Guide de première connexion : 1× (localStorage), rejouable depuis l'onglet Aide.
  const [showGuide, setShowGuide] = useState(false)
  const [cfgOpen, setCfgOpen] = useState(false)   // feuille « Configuration » de la barre mobile
  useEffect(() => {
    if (!cfgOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setCfgOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cfgOpen])
  // Mémoire « déjà vu » (compte + appareil), lue au premier accès côté navigateur.
  const seenRef = useRef<Seen | null>(null)
  const seenTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const getSeen = useCallback((): Seen => {
    if (!seenRef.current) seenRef.current = mergeSeen(initialSeen, readLocalSeen(userId, !!legacySeen))
    return seenRef.current
  }, [initialSeen, legacySeen, userId])
  const markSeen = useCallback((patch: Seen) => {
    seenRef.current = mergeSeen(getSeen(), patch)
    try { localStorage.setItem(`caldra_seen_${userId}`, JSON.stringify(seenRef.current)) } catch {}
    // Une seule écriture sur le compte, même si plusieurs éléments sont marqués d'un coup.
    if (seenTimer.current) clearTimeout(seenTimer.current)
    seenTimer.current = setTimeout(() => {
      createClient().auth.updateUser({ data: { caldra_seen: seenRef.current } }).catch(() => {})
    }, 800)
  }, [getSeen, userId])

  // Ouverture : visite guidée (une seule fois) et message du jour (une fois par jour),
  // marqués dès l'affichage. Le message attend la fin de la visite s'il y en a une.
  const [dailyNote] = useState(() => noteOfTheDay())
  const [noteOpen, setNoteOpen] = useState(false)
  const noteAfterGuide = useRef(false)
  useEffect(() => {
    const seen = getSeen()
    const today = localDay()
    const patch: Seen = {}
    if (!seen.guide) { patch.guide = true; setShowGuide(true) }
    if (seen.note !== today) {
      patch.note = today
      if (patch.guide) noteAfterGuide.current = true
      else setNoteOpen(true)
    }
    // L'appareil en sait plus que le compte (anciennes clés) : on le recopie sur le compte.
    const accountKnows = JSON.stringify(mergeSeen(initialSeen, {})) === JSON.stringify(seen)
    if (patch.guide || patch.note || !accountKnows) markSeen(patch)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const closeGuide = () => {
    setShowGuide(false); setActiveTab('session')
    if (noteAfterGuide.current) { noteAfterGuide.current = false; setNoteOpen(true) }
  }
  // Règles vivantes : initialisées depuis le prop serveur, mises à jour quand l'utilisateur
  // sauvegarde dans l'onglet Règles → la Session live reflète tout de suite le nouveau
  // capital / preset prop firm sans recharger la page.
  const [liveRules, setLiveRules] = useState<TradingRules | null>(tradingRules)

  // Auto-switch to integrations tab after cTrader OAuth callback / Tradovate (extension ou OAuth)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    const ct = p.get('ctrader')
    const tv = p.get('tradovate')
    if (ct === 'connected' || ct === 'error') {
      setActiveTab('integrations')
      if (ct === 'error') {
        const reason = p.get('reason')
        alert(`Connexion cTrader échouée${reason ? ` : ${decodeURIComponent(reason)}` : ''}`)
      }
      window.history.replaceState({}, '', '/dashboard')
    } else if (tv === 'connected' || tv === 'error') {
      setActiveTab('integrations')
      if (tv === 'error') {
        const reason = p.get('reason')
        alert(`Connexion Tradovate échouée${reason ? ` : ${decodeURIComponent(reason)}` : ''}`)
      }
      window.history.replaceState({}, '', '/dashboard')
    } else if (p.get('mt5') === 'connected' || p.get('ibkr') === 'connected' || p.get('tab') === 'integrations') {
      // Retour depuis une page /connect/* (connexion faite ou abandonnée) : on rouvre Intégrations.
      setActiveTab('integrations')
      window.history.replaceState({}, '', '/dashboard')
    } else if (p.get('tab') === 'billing') {
      // Retour du portail Stripe ou changement de plan : on rouvre Abonnement.
      setActiveTab('billing')
      window.history.replaceState({}, '', '/dashboard')
    }
  }, [])
  const settingsRef = useRef<HTMLDivElement>(null)
  const [alerts, setAlerts] = useState<AlertRow[]>(initialAlerts)
  const [trades, setTrades] = useState<TradeRow[]>(initialTrades)
  const [stats, setStats] = useState<SessionStats>(initialStats)
  const [connected, setConnected] = useState(false)
  // État cTrader remonté ici pour survivre au démontage/remontage de l'onglet Intégrations
  const [ctraderConn, setCtraderConn] = useState(ctraderConnected)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [installPrompt, setInstallPrompt] = useState<any>(null)
  const [notifPerm, setNotifPerm] = useState<string>('default')
  const [notifHint, setNotifHint] = useState<string | null>(null)   // message d'aide si l'activation échoue (iOS / permission bloquée)
  const [milestone, setMilestone] = useState<{ id: string; text: string } | null>(null)   // jalon de streak à fêter
  const [reminder, setReminder] = useState<string | null>(null)   // rappel contextuel (session difficile / inactivité)
  const [connectHint, setConnectHint] = useState(false)   // invite à connecter une plateforme (aucun trade encore)
  // Invite encore à venir : le message du jour attend qu'elle soit fermée, pour ne pas
  // empiler deux encarts en bas de l'écran.
  const [hintPending, setHintPending] = useState(() => !(ctraderConnected || platformConnected || lastTradeAt) && !getSeen().connect)

  // Affiche l'invite de connexion (une seule fois) si aucune plateforme n'est connectée
  // et qu'aucun trade n'est encore arrivé.
  useEffect(() => {
    if (ctraderConn || platformConnected || lastTradeAt || getSeen().connect) { setHintPending(false); return }
    const t = setTimeout(() => setConnectHint(true), 1200)
    return () => clearTimeout(t)
  }, [ctraderConn, platformConnected, lastTradeAt, getSeen])
  function dismissConnectHint() {
    setConnectHint(false); setHintPending(false)
    markSeen({ connect: true })
  }

  const [topbarH, setTopbarH] = useState(0)   // hauteur de la topbar fixe sur mobile → décalage du contenu
  const topbarRef = useRef<HTMLDivElement>(null)
  // Même seuil que le CSS (900 px) : sous ce seuil la barre du haut est masquée et c'est la barre
  // mobile qui porte les icônes. Le menu des débriefs n'est rendu qu'à un endroit à la fois
  // (deux instances généreraient deux fois le débrief du jour).
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width:900px)')
    const upd = () => setNarrow(mq.matches)
    upd()
    mq.addEventListener('change', upd)
    return () => mq.removeEventListener('change', upd)
  }, [])

  const notifDelay = useRef(0)
  const notifReset = useRef<ReturnType<typeof setTimeout> | null>(null)
  const channelRef = useRef<any>(null)
  const toastTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const signOut = async () => {
    await createClient().auth.signOut()
    window.location.href = '/login'
  }
  const initials = userMeta.first_name
    ? `${userMeta.first_name[0]}${userMeta.last_name?.[0] ?? ''}`.toUpperCase()
    : userEmail.slice(0, 2).toUpperCase()

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  // Keyboard shortcuts: Alt+1…5 for main tabs
  useEffect(() => {
    const map: Record<string, TabId> = {
      '1': 'session', '2': 'calendrier', '3': 'analytics', '4': 'integrations'
    }
    function onKey(e: KeyboardEvent) {
      if (e.altKey && map[e.key]) { e.preventDefault(); setActiveTab(map[e.key]); setSettingsOpen(false) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Journée de session dans le FUSEAU de l'utilisateur (champ « Fuseau horaire ») : reset à
  // SON minuit, pas minuit UTC. `dayFloorUTC` = instant UTC de son minuit local. tz=0 = UTC.
  const tzOffMin = tzOffsetMin(Date.now(), rulesTz(liveRules))
  const today = new Date(Date.now() + tzOffMin * 60000).toISOString().split('T')[0]
  const dayFloorUTC = new Date(new Date(today + 'T00:00:00.000Z').getTime() - tzOffMin * 60000).toISOString()

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t))
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
      const timer = toastTimers.current.get(id)
      if (timer) { clearTimeout(timer); toastTimers.current.delete(id) }
    }, 320)
  }, [])

  const addToast = useCallback((alert: AlertRow) => {
    const id = `t-${Date.now()}`
    setToasts(prev => [{ id, alert, exiting: false }, ...prev].slice(0, 4))
    const timer = setTimeout(() => dismissToast(id), 5000)
    toastTimers.current.set(id, timer)
  }, [dismissToast])

  const score = computeScore(alerts)

  // Vue prop firm "active" : la vue scopée (Session/Calendrier/Analytique depuis l'activation)
  // n'est affichée que si prop_firm_active est vrai ET qu'une firme + une date sont configurées.
  // En Classique (active=false) le réglage reste mémorisé → on bascule sans rien perdre.
  const _lr: any = liveRules
  const _propActiveSaved = (_lr?.prop_firm_active ?? !!_lr?.prop_firm)
  const activePropFirm = (_propActiveSaved && _lr?.prop_firm) ? (_lr.prop_firm as string) : null
  // Deux scopes : ÉVALUATION (Analytique/Calendrier) vs PHASE en cours (suivi de challenge
  // live). La phase repart à chaque changement de phase ; l'évaluation seulement à
  // firme/recommencer/funded. Repli sur l'évaluation si la phase n'est pas renseignée.
  const activePropStart = (activePropFirm && _lr?.prop_firm_started_at) ? (_lr.prop_firm_started_at as string) : null
  const activePhaseStart = (activePropFirm && (_lr?.prop_firm_phase_started_at || _lr?.prop_firm_started_at))
    ? ((_lr.prop_firm_phase_started_at || _lr.prop_firm_started_at) as string) : null

  // Trades du challenge (depuis son activation, à l'horodatage EXACT) pour la courbe
  // « Solde du compte » ET les chiffres du suivi de challenge. Fenêtre ~30 derniers jours
  // chargés (suffisant pour la durée d'un challenge). Indépendant de la session du jour :
  // un redémarrage en cours de journée scope ces chiffres sans toucher la session/tape.
  const challengeTrades: TradeRow[] | null = (activePropFirm && activePhaseStart)
    ? (() => {
        const startMs = new Date(activePhaseStart).getTime()
        // Jours précédents depuis journalTrades (snapshot serveur) + trades du jour LIVE
        // (`trades`, mis à jour par poll/realtime) → la courbe « Solde du compte » et le
        // suivi de challenge se mettent à jour SANS recharger la page.
        const floorMs = new Date(dayFloorUTC).getTime()
        const priorDays = (journalTrades as any[]).filter(t => t.entry_time && new Date(t.entry_time).getTime() < floorMs)
        return [...priorDays, ...(trades as any[])]
          .filter(t => t.entry_time && new Date(t.entry_time).getTime() >= startMs)
          .sort((a, b) => new Date(a.entry_time).getTime() - new Date(b.entry_time).getTime()) as TradeRow[]
      })()
    : null

  // Suivi de challenge (carte Session) : dérivé des trades du challenge (scopés à
  // l'activation), PAS des stats de session (= jour complet) — sinon un redémarrage en
  // cours de journée compterait les trades d'avant le redémarrage.
  const challengeData: ChallengeData | null = (() => {
    if (!activePropFirm || !activePhaseStart || !challengeTrades) return null
    const preset = resolvePropFirm(activePropFirm, _lr?.detector_config)
    if (!preset) return null
    const phase = ((_lr?.prop_firm_phase as PropFirmPhase) || 'p1')
    const capital = liveRules?.account_size || 10000
    const floorMs = new Date(dayFloorUTC).getTime()
    const cumPnl = challengeTrades.reduce((s, t) => s + (t.pnl ?? 0), 0)
    const todayPnl = challengeTrades.filter(t => t.entry_time && new Date(t.entry_time).getTime() >= floorMs).reduce((s, t) => s + (t.pnl ?? 0), 0)
    const daysTraded = new Set(challengeTrades.map(t => (t.entry_time || '').slice(0, 10)).filter(Boolean)).size
    return { preset, phase, capital, cumPnl, todayPnl, daysTraded }
  })()

  // P&L FINANCIER (terminal P&L + drawdown) : couche financière, scopée au CHALLENGE. On
  // exclut les trades du jour faits AVANT l'activation (cas d'un (re)démarrage en cours de
  // journée → P&L/Drawdown repartent à 0). Hors prop firm, ou activation antérieure à
  // aujourd'hui : = P&L du jour (stats). Le comportemental (tape, compteur, consécutives…)
  // reste lui sur la journée.
  const financialPnl: number = (() => {
    const midnightMs = new Date(dayFloorUTC).getTime()
    const floorMs = (activePropFirm && activePhaseStart && new Date(activePhaseStart).getTime() > midnightMs)
      ? new Date(activePhaseStart).getTime() : midnightMs
    if (floorMs <= midnightMs) return stats.total_pnl
    return trades.filter(t => t.entry_time && new Date(t.entry_time).getTime() >= floorMs).reduce((s, t) => s + (t.pnl ?? 0), 0)
  })()

  // Jalons de streak : on fête le palier le plus haut atteint pour chaque streak, une
  // seule fois (mémoire « déjà vu » sur le compte) : un palier vu ne revient plus, même
  // si la série repart de zéro, seuls les paliers jamais atteints s'affichent. Un seul
  // palier à la fois pour ne pas tout montrer d'un coup.
  useEffect(() => {
    const seen = getSeen()
    for (const def of STREAK_DEFS) {
      const val = def.compute(historicalSessions)
      const reached = MILESTONES.filter(m => m <= val).pop()
      if (!reached) continue
      if (reached > (seen.ms?.[def.id] ?? 0)) {
        markSeen({ ms: { [def.id]: reached } })
        // Bannière in-app uniquement ; le push appareil (tél) est envoyé par le cron
        // serveur /api/cron/daily-nudges → pas de notif locale ici (évite le doublon).
        setMilestone({ id: def.id, text: def.message(reached) })
        break
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historicalSessions, userId])

  const dismissMilestone = useCallback(() => setMilestone(null), [])

  // Aperçu de test (DEV uniquement) : ?streak=discipline|risque|sangfroid force la
  // bannière du streak choisi (valeur 7), pour visualiser le rendu sans données réelles.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return
    const p = new URLSearchParams(window.location.search).get('streak')
    const def = STREAK_DEFS.find(d => d.id === p)
    if (!def) return
    setMilestone({ id: def.id, text: def.message(7) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Rappels contextuels (pas quotidiens — déclenchés par un événement) évalués à
  // l'ouverture : inactivité ≥ 5 j, ou dernière session difficile. Notif système +
  // bandeau, une fois par épisode (mémoire « déjà vu » sur la date de session concernée).
  useEffect(() => {
    const days = historicalSessions.filter(s => s.tradeCount > 0).sort((a, b) => b.date.localeCompare(a.date))
    if (days.length === 0) return
    const last = days[0]
    const daysSince = Math.floor((Date.now() - new Date(`${last.date}T00:00:00`).getTime()) / 86_400_000)

    if (daysSince >= 5) {
      if (getSeen().rem?.idle !== last.date) {
        markSeen({ rem: { idle: last.date } })
        setReminder('Ça fait quelques jours. Reprends le temps de revoir tes règles avant de te relancer.')
      }
      return
    }

    if (last.score < 40 || last.criticalAlerts > 0) {
      if (getSeen().rem?.hard !== last.date) {
        markSeen({ rem: { hard: last.date } })
        setReminder('Dernière session difficile. Reprends posément, respecte ta fenêtre et ton risque.')
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historicalSessions, userId])

  const _yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]
  const _dayBefore = new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0]
  const _ySess = historicalSessions.find(s => s.date === _yesterday)
  const _dbSess = historicalSessions.find(s => s.date === _dayBefore)
  const yesterdayTrend: number | null = (_ySess && _dbSess) ? _ySess.score - _dbSess.score : null

  useEffect(() => {
    const supabase = createClient()
    channelRef.current = supabase
      .channel('caldra-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alerts', filter: `user_id=eq.${userId}` }, (payload) => {
        const a = payload.new as AlertRow & { session_date?: string; created_at?: string; user_id?: string }
        // Scope au jour de l'utilisateur (fuseau) via created_at, pas session_date (UTC).
        if (a.created_at && new Date(a.created_at).getTime() < new Date(dayFloorUTC).getTime()) return
        setAlerts(prev => [a, ...prev])
        addToast(a)
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'trades', filter: `user_id=eq.${userId}` }, (payload) => {
        const t = payload.new as TradeRow & { user_id?: string }
        setTrades(prev => [t, ...prev])
        setStats(prev => ({
          total_trades: prev.total_trades + 1,
          total_pnl: prev.total_pnl + (t.pnl ?? 0),
          wins: prev.wins + ((t.pnl ?? 0) > 0 ? 1 : 0),
          losses: prev.losses + ((t.pnl ?? 0) < 0 ? 1 : 0),
        }))
      })
      .subscribe(s => setConnected(s === 'SUBSCRIBED'))
    return () => { channelRef.current?.unsubscribe() }
  }, [userId, dayFloorUTC, addToast])

  // Topbar fixe sur mobile : on mesure sa hauteur (variable car elle passe sur 2 lignes)
  // pour décaler le contenu d'autant. Sur desktop la topbar reste dans le flux → 0.
  useEffect(() => {
    const mq = window.matchMedia('(max-width:768px)')
    const update = () => {
      setTopbarH(mq.matches && topbarRef.current ? topbarRef.current.offsetHeight : 0)
    }
    update()
    const ro = new ResizeObserver(update)
    if (topbarRef.current) ro.observe(topbarRef.current)
    mq.addEventListener('change', update)
    return () => { ro.disconnect(); mq.removeEventListener('change', update) }
  }, [])

  useEffect(() => {
    if (typeof Notification !== 'undefined') {
      setNotifPerm(Notification.permission)
    }
    const handler = (e: Event) => { e.preventDefault(); setInstallPrompt(e) }
    window.addEventListener('beforeinstallprompt', handler as EventListener)

    // Register SW + re-subscribe if permission already granted (e.g. returning user)
    if ('serviceWorker' in navigator) {
      // Unregister stale service workers (e.g. OneSignal SW left over from a previous integration)
      navigator.serviceWorker.getRegistrations().then(regs => {
        regs.forEach(r => { if (!r.active?.scriptURL?.endsWith('/sw.js')) r.unregister() })
      }).catch(() => {})

      navigator.serviceWorker.register('/sw.js').then(async () => {
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
          if (!vapidKey) return
          try {
            const reg = await navigator.serviceWorker.ready
            const padding = '='.repeat((4 - vapidKey.length % 4) % 4)
            const b64 = (vapidKey + padding).replace(/-/g, '+').replace(/_/g, '/')
            const raw = window.atob(b64)
            const bytes = new Uint8Array(raw.length)
            for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
            // Force re-subscribe to ensure the subscription matches current VAPID key
            const existingSub = await reg.pushManager.getSubscription()
            if (existingSub) await existingSub.unsubscribe()
            const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes.buffer })
            if (sub) {
              const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
              await fetch('/api/push/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }),
              })
            }
          } catch {}
        }
      }).catch(() => {})
    }

    return () => window.removeEventListener('beforeinstallprompt', handler as EventListener)
  }, [])

  const pollFreshData = useCallback(async () => {
    const supabase = createClient()
    // Couche comportementale = la JOURNÉE (tape, compteur, alertes, score…). Le scoping
    // financier au challenge se fait à l'affichage (financialPnl), pas ici.
    const [aRes, tRes] = await Promise.all([
      supabase.from('alerts').select('*').eq('user_id', userId).gte('created_at', dayFloorUTC).order('created_at', { ascending: false }),
      supabase.from('trades').select('*').eq('user_id', userId).gte('entry_time', dayFloorUTC).order('entry_time', { ascending: false }),
    ])
    if (aRes.data) setAlerts(aRes.data)
    if (tRes.data) {
      const visible = tRes.data
      setTrades(visible)
      const pnl = visible.reduce((s: number, t: TradeRow) => s + (t.pnl ?? 0), 0)
      const wins = visible.filter((t: TradeRow) => (t.pnl ?? 0) > 0).length
      setStats({ total_trades: visible.length, total_pnl: pnl, wins, losses: visible.length - wins })
    }
  }, [userId, dayFloorUTC])

  useEffect(() => {
    const id = setInterval(pollFreshData, 30000)
    const onVisible = () => { if (document.visibilityState === 'visible') pollFreshData() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible) }
  }, [pollFreshData])

  function showPushNotif(title: string, body: string, tag: string, icon = '/icon-192.png') {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    notifDelay.current += 600
    const delay = notifDelay.current
    if (notifReset.current) clearTimeout(notifReset.current)
    notifReset.current = setTimeout(() => { notifDelay.current = 0 }, delay + 1500)
    setTimeout(() => {
      try { new Notification(title, { body, icon, badge: '/notif/badge.png', tag } as NotificationOptions) } catch {}
    }, delay)
  }

  async function requestNotifPermission() {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
    const isIOS = /iphone|ipad|ipod/i.test(ua)
    const standalone = typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true)

    // iOS n'autorise les notifications web QUE si l'app est installée sur l'écran
    // d'accueil (mode standalone). En onglet Safari, requestPermission renvoie denied
    // → on guide l'utilisateur au lieu d'afficher « désactivé ».
    if (typeof Notification === 'undefined' || (isIOS && !standalone)) {
      setNotifHint(isIOS
        ? "Sur iPhone/iPad, installe d'abord Caldra sur ton écran d'accueil (bouton Partager → « Sur l'écran d'accueil »), puis rouvre l'app pour activer les notifications."
        : "Ton navigateur ne supporte pas les notifications. Essaie d'installer Caldra comme application.")
      return
    }

    const perm = await Notification.requestPermission()
    setNotifPerm(perm)
    if (perm !== 'granted') {
      setNotifHint("Notifications bloquées. Autorise-les pour Caldra dans les réglages de ton navigateur (puis recharge la page).")
      return
    }

    // Subscribe to web push so the server can deliver alerts to this device
    try {
      const reg = await navigator.serviceWorker.ready
      let sub = await reg.pushManager.getSubscription()
      if (!sub) {
        const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
        if (vapidKey) {
          const padding = '='.repeat((4 - vapidKey.length % 4) % 4)
          const b64 = (vapidKey + padding).replace(/-/g, '+').replace(/_/g, '/')
          const raw = window.atob(b64)
          const bytes = new Uint8Array(raw.length)
          for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
          sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes.buffer })
        }
      }
      if (sub) {
        const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }),
        })
      }
    } catch {}

    showPushNotif('Notifications activées', "Caldra te préviendra ici dès qu'un trade déclenche une alerte.", 'caldra-welcome', '/notif/positive.png')
  }

  async function triggerInstall() {
    if (!installPrompt) return
    installPrompt.prompt()
    const result = await installPrompt.userChoice
    if (result.outcome === 'accepted') setInstallPrompt(null)
  }

  const MONTHS_FR = ['jan', 'fév', 'mar', 'avr', 'mai', 'juin', 'juil', 'aoû', 'sep', 'oct', 'nov', 'déc']
  const _now = new Date()
  const displayDate = `${_now.toLocaleDateString('fr-FR', { weekday: 'short' })} ${_now.getDate()} ${MONTHS_FR[_now.getMonth()]} ${_now.getFullYear()}`

  return (
    <ThemeCtx.Provider value={C}>
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        *{box-sizing:border-box;margin:0;padding:0;text-decoration:none}
        a{text-decoration:none!important}
        html,body{height:100%;background:${C.bg}}
        *{scrollbar-width:none;-ms-overflow-style:none}
        ::-webkit-scrollbar{width:0;height:0;display:none}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.15}}
        @keyframes sli{from{opacity:0;transform:translateX(-4px)}to{opacity:1;transform:none}}
        @keyframes toastIn{from{opacity:0;transform:translateX(28px) scale(.97)}to{opacity:1;transform:translateX(0) scale(1)}}
        @keyframes toastOut{from{opacity:1;transform:translateX(0) scale(1)}to{opacity:0;transform:translateX(28px) scale(.97)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes snRing{0%{transform:scale(.5);opacity:.65}70%{opacity:.1}100%{transform:scale(1.55);opacity:0}}
        @keyframes snGlow{0%,100%{box-shadow:0 0 26px 3px rgba(153,132,216,.4),inset 0 0 16px rgba(153,132,216,.45)}50%{box-shadow:0 0 44px 9px rgba(153,132,216,.62),inset 0 0 22px rgba(153,132,216,.68)}}
        @keyframes snScan{0%{transform:translateY(-120%)}100%{transform:translateY(120%)}}
        @keyframes snStream{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}
        @keyframes snDot{0%,20%{opacity:.18}50%{opacity:1}80%,100%{opacity:.18}}
        @keyframes snDrift{0%,100%{transform:translate(0,0)}50%{transform:translate(2%,-2%)}}
        .tab-nav{display:flex;align-items:center;background:${C.hv};border:.5px solid ${C.b};border-radius:11px;padding:3px;gap:2px}
        .tab-btn{display:flex;align-items:center;gap:6px;padding:7px 18px;border-radius:8px;font-size:12px;letter-spacing:.2px;color:${C.td};cursor:pointer;border:none;background:none;white-space:nowrap;font-weight:450;font-family:${SANS};transition:color .15s,background .15s,box-shadow .15s}
        .tab-btn:hover{color:${C.tm};background:${C.hv}}
        .tab-btn.active{color:${C.tx};background:${C.sf2};font-weight:500;box-shadow:inset 0 0 0 .5px ${C.b2}}
        textarea,input{box-sizing:border-box}
        input[type=number]::-webkit-inner-spin-button,input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
        input[type=number]{-moz-appearance:textfield}
        input[type=time]::-webkit-calendar-picker-indicator{filter:invert(.3)}
        .ana-prop .cflux{background:linear-gradient(90deg,transparent,rgba(153,132,216,.9) 40%,transparent)!important}
        .c-card{transition:border-color .18s,box-shadow .18s}
        .c-card:hover{border-color:${C.b3}!important}
        .c-row:hover{background:${C.hv}!important}
        @media(max-width:768px){
          .app-root{height:auto!important;min-height:100dvh}
          .topbar{flex-wrap:wrap;height:auto!important;min-height:46px;position:fixed!important;top:0;left:0;right:0;width:100vw;z-index:50}
          .nav-wrap{position:static!important;left:auto!important;transform:none!important;order:3;width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;padding:5px 8px;border-top:.5px solid rgba(255,255,255,.055)}
          .nav-wrap::-webkit-scrollbar{display:none}
          .tab-nav{border-radius:10px;width:max-content}
          .tab-btn{padding:6px 14px;font-size:12px}
          .date-lbl{display:none!important}
          .sidebar-col{display:none!important}
          .main-layout{grid-template-columns:1fr!important;overflow:visible!important;height:auto!important;flex:none!important}
          .panel-container{overflow:visible!important;height:auto!important;min-height:0!important;flex:none!important;display:block!important}
          .panel-container>*{height:auto!important;min-height:0!important;overflow:visible!important;flex:none!important}
          .resp-grid-2{grid-template-columns:1fr!important}
          .detectors-grid{grid-template-columns:repeat(2,1fr)!important}
          .kpi-grid{grid-template-columns:repeat(2,1fr)!important}
          .session-main-grid{grid-template-columns:1fr!important}
          .kpi-hero{grid-template-columns:repeat(2,1fr)!important}
          .rules-grid{grid-template-columns:1fr!important}
          .main-layout>.score-sidebar{overflow:visible!important;height:auto!important;border-radius:12px!important;margin:10px!important}
          .main-layout>.score-sidebar>div{height:auto!important;overflow:visible!important}
          .main-layout>.score-sidebar>div>div{flex:none!important;min-height:0!important}
        }
      ` }} />


      {milestone && (
        <FloatNote icon="flag" kicker="Jalon atteint" tone="green" onClose={dismissMilestone}>{milestone.text}</FloatNote>
      )}

      {reminder && !milestone && (
        <FloatNote icon="clock" kicker="Rappel" onClose={() => setReminder(null)}>{reminder}</FloatNote>
      )}

      {notifHint && (
        <FloatNote icon="bell" kicker="Notifications" onClose={() => setNotifHint(null)}>{notifHint}</FloatNote>
      )}

      {connectHint && !showGuide && activeTab !== 'integrations' && (
        <FloatNote icon="integrations" kicker="Dernière étape" bottom onClose={dismissConnectHint}
          action={<button className="btn btn-p btn-sm" style={{ flexShrink: 0 }} onClick={() => { setActiveTab('integrations'); dismissConnectHint() }}>Connecter</button>}>
          Connecte ta plateforme de trading : Caldra analysera chaque trade en temps réel, dès le prochain.
        </FloatNote>
      )}

      <style dangerouslySetInnerHTML={{ __html: shellCss(C) }} />
      <div className="cd-app">

        {/* ── Barre latérale ── */}
        <aside className="cd-rail">
          <div className="cd-logo"><b>CALDRA</b><span>SESSION</span></div>

          <div className="cd-status">
            <span className={`cd-dot${connected ? ' live' : ''}`} style={connected ? undefined : { background: C.o }} />
            <div style={{ minWidth: 0 }}>
              {connected ? 'Surveillance active' : 'Synchronisation…'}
              <small>{platformConnected || ctraderConn ? 'Plateforme connectée' : 'Aucune plateforme connectée'}</small>
            </div>
          </div>

          {NAV_GROUPS.map(g => (
            <div key={g.label}>
              <div className="cd-grp">{g.label}</div>
              {g.items.map(it => (
                <button key={it.id} className={`cd-nav${activeTab === it.id ? ' on' : ''}`} onClick={() => setActiveTab(it.id)}>
                  <Ico name={it.id} />
                  {it.label}
                  {it.id === 'session' && alerts.length > 0 && <span className="cd-badge">{alerts.length}</span>}
                </button>
              ))}
            </div>
          ))}

          <div className="cd-foot">
            {notifPerm !== 'granted' && notifPerm !== 'denied' && (
              <button className="cd-tool hot" onClick={requestNotifPermission}><Ico name="bell" />Activer les notifications</button>
            )}
            {installPrompt && (
              <button className="cd-tool" onClick={triggerInstall}><Ico name="download" />Installer l’application</button>
            )}
            <button className="cd-tool" onClick={toggleTheme}><Ico name={theme === 'dark' ? 'sun' : 'moon'} />{theme === 'dark' ? 'Mode clair' : 'Mode sombre'}</button>
            <div className="cd-user">
              <div className="cd-av">{initials}</div>
              <div className="cd-user-t">
                <div>{userMeta.first_name ? `${userMeta.first_name} ${userMeta.last_name ?? ''}`.trim() : userEmail}</div>
                <small>Plan {isMaxPlan(plan) ? 'Max' : 'Pro'}</small>
              </div>
              <button className="cd-icbtn" title="Déconnexion" aria-label="Déconnexion" onClick={signOut}><Ico name="logout" /></button>
            </div>
          </div>
        </aside>

        {/* ── Zone principale ── */}
        <div className="cd-main">
          <header className="cd-head">
            <div className="cd-crumb">
              {NAV_GROUPS.find(g => g.items.some(i => i.id === activeTab))?.label ?? 'Caldra'}
              <span style={{ opacity: .5 }}>/</span>
              <b>{NAV_GROUPS.flatMap(g => g.items).find(i => i.id === activeTab)?.label ?? ''}</b>
            </div>
            <div className="cd-head-r">
              {isMaxPlan(plan) && !narrow && <DebriefMenu tradesToday={stats.total_trades} sessionEnd={liveRules?.session_end ?? null} />}
              <span className="cd-pill" style={{ textTransform: 'capitalize' as const }}>{displayDate}</span>
              <span className="cd-pill" style={{ color: connected ? C.g : C.o, borderColor: connected ? `${C.g}40` : `${C.o}40` }}>
                <span className="cd-dot" style={{ background: 'currentColor', width: 6, height: 6 }} />{connected ? 'En direct' : 'Synchro'}
              </span>
            </div>
          </header>

          {/* Mobile : barre du haut ; la navigation est une barre d'icônes flottante en bas */}
          <div ref={topbarRef} className="cd-mtop">
            <div className="cd-logo" style={{ padding: 0 }}><b>CALDRA</b><span>SESSION</span></div>
            <span className="cd-dot" style={{ background: connected ? C.g : C.o, marginLeft: 4 }} />
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 2 }}>
              {notifPerm !== 'granted' && notifPerm !== 'denied' && (
                <button className="cd-icbtn" style={{ color: C.red }} aria-label="Activer les notifications" onClick={requestNotifPermission}><Ico name="bell" /></button>
              )}
              {isMaxPlan(plan) && narrow && <DebriefMenu tradesToday={stats.total_trades} sessionEnd={liveRules?.session_end ?? null} />}
              <button className="cd-icbtn" aria-label="Changer de thème" onClick={toggleTheme}><Ico name={theme === 'dark' ? 'sun' : 'moon'} /></button>
              <button className="cd-icbtn" aria-label="Déconnexion" onClick={signOut}><Ico name="logout" /></button>
            </div>
          </div>
          <nav className="cd-tabbar" aria-label="Navigation">
            {NAV_GROUPS[0].items.map(it => (
              <button key={it.id} type="button" className={`cd-tb${activeTab === it.id && !cfgOpen ? ' on' : ''}`} aria-label={it.label} title={it.label}
                aria-current={activeTab === it.id ? 'page' : undefined} onClick={() => { setCfgOpen(false); setActiveTab(it.id); window.scrollTo(0, 0) }}>
                <Ico name={it.id} size={19} />
                {it.id === 'session' && alerts.length > 0 && <span className="cd-tb-dot" />}
              </button>
            ))}
            <button type="button" className={`cd-tb${cfgOpen || NAV_GROUPS[1].items.some(i => i.id === activeTab) ? ' on' : ''}`} aria-label="Configuration" title="Configuration"
              aria-haspopup="menu" aria-expanded={cfgOpen} onClick={() => setCfgOpen(o => !o)}>
              <Ico name="config" size={19} />
            </button>
          </nav>
          {cfgOpen && (
            <>
              <div className="cd-sheet-bg" onClick={() => setCfgOpen(false)} />
              <div className="cd-sheet" role="menu" aria-label="Configuration">
                <div className="cd-sheet-h">Configuration</div>
                {NAV_GROUPS[1].items.map(it => (
                  <button key={it.id} type="button" role="menuitem" className={`cd-sheet-it${activeTab === it.id ? ' on' : ''}`}
                    onClick={() => { setActiveTab(it.id); setCfgOpen(false); window.scrollTo(0, 0) }}>
                    <Ico name={it.id} size={18} />{it.label}<span className="cd-sheet-go"><Ico name="chev" size={14} /></span>
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="cd-body panel-container">
            {activeTab === 'session' && (
              <SessionLive trades={trades} alerts={alerts} stats={stats} financialPnl={financialPnl} yesterdayStats={yesterdayStats} rules={liveRules} connected={!!platformConnected || ctraderConn} challenge={challengeData} challengeTrades={challengeTrades} plan={plan} dayNote={noteOpen && !connectHint && !hintPending ? dailyNote : null} onCloseNote={() => setNoteOpen(false)} />
            )}
            {activeTab === 'calendrier' && (
              <CalendrierPanel sessions={historicalSessions} propFirmStart={activePropStart} />
            )}
            {activeTab === 'analytics' && (
              <AnalyticsPanel sessions={historicalSessions} todayAlerts={alerts} journalTrades={journalTrades} accountSize={liveRules?.account_size || 10000} allTimePatterns={allTimePatterns} plan={plan} propFirm={activePropFirm} propFirmStart={activePropStart} capitalBase={capitalBase} />
            )}
            {activeTab === 'rapports' && (
              <RapportsPanel plan={plan} onUpgrade={() => setActiveTab('billing')} />
            )}
            {activeTab === 'integrations' && <IntegrationsPanel apiKeyPrefix={apiKeyPrefix} initialWebhook={tradingRules?.slack_webhook_url ?? null} ctraderConn={ctraderConn} setCtraderConn={setCtraderConn} ctraderConflict={!!ctraderConflict} ctraderPending={!!ctraderPending} userId={userId} lastTradeAt={lastTradeAt} plan={plan} initialTgToken={tradingRules?.telegram_bot_token ?? null} initialTgChat={tradingRules?.telegram_chat_id ?? null} propFirmStart={activePropStart} onUpgrade={() => setActiveTab('billing')} />}
            {activeTab === 'regles' && <ReglesPanel initial={liveRules} plan={plan} onSaved={setLiveRules} onUpgrade={() => setActiveTab('billing')} />}
            {activeTab === 'billing' && <BillingPanel plan={plan} />}
            {activeTab === 'profil' && <ProfilPanel userEmail={userEmail} userMeta={userMeta} plan={plan} />}
            {activeTab === 'aide' && <SupportPanel userEmail={userEmail} onReplayGuide={() => setShowGuide(true)} />}
            {showGuide && <FirstConnectionGuide setActiveTab={setActiveTab} onClose={closeGuide} />}
          </div>
        </div>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
    </ThemeCtx.Provider>
  )
}
