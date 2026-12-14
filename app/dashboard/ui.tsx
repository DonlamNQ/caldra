'use client'
// Code partagé par le tableau de bord et ses onglets chargés à la demande (panels/) :
// palettes, thème, polices, formats des montants, icônes.
import { useContext, createContext } from 'react'
import { ALERT_ICONS } from '@/lib/alertIcons'

// ── Palette ────────────────────────────────────────────────────────────────────
export const C_DARK = {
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
export const C_LIGHT = {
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

export type Palette = typeof C_DARK

export const ThemeCtx = createContext<Palette>(C_DARK)

// Geist partout, comme le site public (titres, interface, chiffres).
// Aucune police monospace : les chiffres s'alignent via tabular-nums.
export const SANS = "var(--font-geist-sans), 'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif"

export const DISPLAY = SANS

export const MONO = SANS

// ── Types ──────────────────────────────────────────────────────────────────────
export interface TradingRules {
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

// P&L déjà réalisé AVANT la fenêtre chargée (30 jours), pour que la courbe de capital
// parte du bon montant : tout l'historique, ou seulement le challenge en cours.
export type CapitalBase = { before: number; beforeProp: number; propStart: string | null }

// Montants au format français : « +60 € », « −42 € », « 10 000 € », avec le vrai signe
// moins et une espace insécable avant l'euro. Décimales avec une virgule (« 1,85 »).
export const NBSP = '\u00a0'

export function fmtInt(v: number) { return Math.abs(Math.round(v)).toLocaleString('fr-FR') }

export function fmtEur(v: number) { const r = Math.round(v); return r === 0 ? `0${NBSP}€` : `${r > 0 ? '+' : '−'}${fmtInt(r)}${NBSP}€` }

export function fmtCapital(v: number) { return `${Math.round(v) < 0 ? '−' : ''}${fmtInt(v)}${NBSP}€` }

export function fmtDec(v: number, digits: number) {
  return `${v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

// ── Icône d'alerte (glyphes de lib/alertIcons.ts, partagés avec les notifications) ──
export function AlertIcon({ type, size = 13 }: { type: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ALERT_ICONS[type] ?? ALERT_ICONS.averaging_down }} />
  )
}

// ── PropFirmChip — pastille « Compte prop firm · depuis <date> » (mode actif) ────
// `start` (prop_firm_started_at) n'est renseigné QUE quand le mode est actif → sa
// présence suffit à savoir qu'on est en mode prop firm.
export function PropFirmChip({ start }: { start?: string | null }) {
  const C = useContext(ThemeCtx)
  if (!start) return null
  return (
    <span style={{ fontSize: 12, fontWeight: 500, color: C.red, background: C.rd, border: `.5px solid ${C.rb}`, borderRadius: 6, padding: '2px 8px', fontFamily: SANS, whiteSpace: 'nowrap' as const }}>
      Prop firm
    </span>
  )
}

// ── Refonte 2026-12 : icônes, styles du shell et écran Session live ─────────────
// Shell façon site public : barre latérale fine, en-tête discret, contenu aéré.
// Les styles vivent dans des classes (survol, responsive) générées depuis la palette.
export const ICON_PATHS: Record<string, string> = {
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

export function Ico({ name, size = 16 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON_PATHS[name] ?? ''} />
    </svg>
  )
}

export const DANGER = '#ef6f5e'
