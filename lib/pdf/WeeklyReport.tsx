import React from 'react'
import path from 'path'
import fs from 'fs'
import {
  Document, Page, View, Text, StyleSheet, Font,
  Svg, Rect, Path, Line, Circle, Polygon, Defs, LinearGradient, Stop,
} from '@react-pdf/renderer'

// Rapport mensuel / hebdomadaire de Caldra, aux couleurs de l'app : fond noir, cartes
// carbone, chiffres en blanc, violet réservé aux données (score, barres qui deviennent
// « trop », alertes graves), vert et rouge seulement sur la courbe de capital. Police
// Geist, aucune police mono. Utilisé par /api/report/weekly (à la demande) et par les
// crons weekly-report / monthly-report (envoi par email).

export interface DayData {
  date: string   // '2026-05-04'
  label: string  // 'Lun 04/05'
  score: number
  pnl: number
  tradeCount: number
  wins: number
  alertCount: number
}

export interface AlertTypeData {
  type: string
  label: string
  count: number
  maxLevel: number
  family?: string   // libellé de la famille d'alertes
}

export interface TradeItem {
  date: string
  time: string
  symbol: string
  direction: 'long' | 'short'
  size: number
  pnl: number
  alertCount: number
}

export interface PerfMetrics {
  profitFactor: number | null   // gains bruts / |pertes brutes| (null si pas de perte)
  expectancy: number            // PnL moyen par trade
  avgWin: number
  avgLoss: number               // négatif
  payoff: number | null         // gain moyen / |perte moyenne|
  bestTrade: number
  worstTrade: number
  maxWinStreak: number
  maxLossStreak: number
  avgDurationMin: number | null
  grossProfit: number
  grossLoss: number             // négatif
}

export interface SideStat { trades: number; wins: number; pnl: number }
export interface SymbolStat { symbol: string; trades: number; wins: number; pnl: number }

export interface PropFirmInfo {
  name: string
  phase: string
  progressPct: number | null     // avancement vers l'objectif (si phase à objectif)
  bestDayShare: number | null    // part de la meilleure journée dans le profit total
  consistencyMax: number | null  // seuil de consistance de la firme (si applicable)
}

export interface ComparisonRow { label: string; prev: string; cur: string; better: boolean | null }
export interface Comparison {
  hasPrev: boolean
  prevLabel: string          // 'semaine précédente' | 'mois précédent'
  rows: ComparisonRow[]
  points: string[]           // axes d'amélioration / progrès
}

// Une case du calendrier du mois (rapport mensuel).
export interface CalDay {
  date: string
  day: number        // 1..31
  dow: number        // 0 = lundi … 6 = dimanche
  trades: number
  pnl: number
  score: number
  alerts: number
  critical: number   // alertes de niveau 3
}

// Une branche du profil comportemental (6 familles d'alertes).
export interface FamilyStat {
  id: string
  label: string
  desc: string
  count: number      // alertes de la famille sur la période
  score: number      // moyenne par jour tradé : 100, moins 15 / 25 / 40 par alerte N1 / N2 / N3
  tracked: boolean   // false si aucun détecteur de la famille n'est inclus dans le plan
}

export interface WeeklyReportData {
  weekLabel: string
  periodTitle?: string   // 'RAPPORT HEBDOMADAIRE' (défaut) | 'RAPPORT MENSUEL'
  bucketUnit?: string    // 'JOUR' (défaut) | 'SEMAINE'
  generatedAt: string
  userEmail: string
  days: DayData[]
  summary: {
    avgScore: number
    totalPnl: number
    winRate: number
    totalTrades: number
    totalAlerts: number
    criticalAlerts: number
    wins?: number
    tradingDays?: number
    cleanDays?: number      // jours tradés à 70 ou plus, sans alerte de niveau 3
  }
  prevAvgScore: number | null    // période précédente → tendance de discipline
  comparison: Comparison         // comparaison détaillée avec la période précédente
  narrative: string              // synthèse rédigée de la période
  metrics: PerfMetrics
  bySide: { long: SideStat; short: SideStat }
  bySymbol: SymbolStat[]         // top symboles
  recommendations: string[]
  propFirm?: PropFirmInfo | null
  alertsByType: AlertTypeData[]
  trades: TradeItem[]
  // Ajouts de la refonte (optionnels pour rester compatibles)
  kind?: 'week' | 'month'
  firstName?: string | null
  capital?: { start: number; end: number; pct: number } | null
  equity?: number[]              // P&L cumulé après chaque trade fermé (départ à 0)
  equityFrom?: string            // date du premier trade fermé
  equityTo?: string              // date du dernier
  calendar?: CalDay[]            // mois : une case par jour
  families?: FamilyStat[]
}

// ── Polices ─────────────────────────────────────────────────────────────────────
// Geist embarquée depuis lib/pdf/fonts (incluse dans les fonctions serverless par
// outputFileTracingIncludes, cf. next.config.js). Repli Helvetica si un fichier manque :
// un rapport ne doit jamais échouer à cause d'une police.
const FONT_DIR = path.join(process.cwd(), 'lib', 'pdf', 'fonts')
const GEIST_FILES: [string, number][] = [
  ['Geist-Regular.ttf', 400], ['Geist-Medium.ttf', 500], ['Geist-SemiBold.ttf', 600], ['Geist-Bold.ttf', 700],
]
let FONT = 'Helvetica'
try {
  if (GEIST_FILES.every(([f]) => fs.existsSync(path.join(FONT_DIR, f)))) {
    Font.register({ family: 'Geist', fonts: GEIST_FILES.map(([f, w]) => ({ src: path.join(FONT_DIR, f), fontWeight: w })) })
    FONT = 'Geist'
  }
} catch { /* repli Helvetica */ }
// Pas de césure automatique : elle coupait les mots avec des tirets en fin de ligne.
Font.registerHyphenationCallback(word => [word])

// ── Palette (celle du dashboard, en couleurs pleines) ───────────────────────────
const BG = '#000000'
const CARD = '#0c0d10'
const CARD2 = '#15161a'
const LINE = '#1f2023'      // bordure .08
const LINE2 = '#2b2c30'     // bordure .13
const BAR = '#3a3b3f'       // barre neutre
const TX = '#ffffff'
const TM = '#dcdcdd'
const TD = '#97989a'
const TE = '#6b6c6f'
const VIOLET = '#9984d8'
const VIOLET_BG = '#17161f'
const GREEN = '#3fcb7f'     // courbes uniquement
const RED = '#ef6f5e'       // courbes uniquement

function mixHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16))
  const k = Math.max(0, Math.min(1, t))
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('')
}
// Score en teintes de violet : pâle = bon, violet profond = mauvais (comme l'app).
function scoreTone(score: number): string {
  const s = Math.max(0, Math.min(100, score))
  return s >= 55 ? mixHex('#9984d8', '#d4cbf5', (s - 55) / 45) : mixHex('#7149ec', '#9984d8', s / 55)
}
// Barre neutre qui passe au violet dès 60 % de la plus grande.
const barTone = (pct: number) => pct >= 60 ? VIOLET : BAR

// Séparateur de milliers : Geist n'a pas l'espace fine insécable (U+202F) que produit
// toLocaleString('fr-FR') ; on la remplace par l'espace insécable classique (U+00A0).
const grp = (n: number) => n.toLocaleString('fr-FR').replace(/[  ]/g, ' ')
const fmtSigned = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}€${grp(Math.abs(Math.round(v)))}`
const fmtSigned2 = (v: number) => {
  const c = Math.round(Math.abs(v) * 100)
  return `${v > 0 ? '+' : v < 0 ? '-' : ''}€${grp(Math.floor(c / 100))},${String(c % 100).padStart(2, '0')}`
}
const fmtCap = (v: number) => `€${grp(Math.round(v))}`
const fmtPct = (v: number) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v).toFixed(1).replace('.', ',')} %`
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`
function fmtDur(min: number | null): string {
  if (min == null) return '—'
  if (min < 60) return `${Math.round(min)} min`
  const h = Math.floor(min / 60), m = Math.round(min % 60)
  return m > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

// ── Styles ──────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  page: { backgroundColor: BG, paddingTop: 30, paddingBottom: 56, paddingHorizontal: 36, fontFamily: FONT, fontSize: 9, color: TX },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10, marginBottom: 20, borderBottomWidth: 0.5, borderBottomColor: LINE, borderBottomStyle: 'solid' },
  logo: { fontSize: 9.5, fontWeight: 600, letterSpacing: 4.5, color: TX },
  logoSub: { fontSize: 5.5, fontWeight: 500, letterSpacing: 2.2, color: VIOLET, marginLeft: 6 },
  headerRight: { fontSize: 7.5, color: TE },
  footer: { position: 'absolute', bottom: 24, left: 36, right: 36, flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 0.5, borderTopColor: LINE, borderTopStyle: 'solid' },
  footerText: { fontSize: 7, color: TE },

  kicker: { fontSize: 7.5, fontWeight: 500, letterSpacing: 1.6, color: VIOLET, marginBottom: 8 },
  title: { fontSize: 27, fontWeight: 600, letterSpacing: -0.6, color: TX },
  subtitle: { fontSize: 9, color: TD, marginTop: 6 },

  card: { backgroundColor: CARD, borderWidth: 0.6, borderColor: LINE, borderStyle: 'solid', borderRadius: 10, padding: 14, marginBottom: 10 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 },
  h2: { fontSize: 11, fontWeight: 600, color: TX },
  h2sub: { fontSize: 7.5, color: TE },
  pageTitle: { fontSize: 15, fontWeight: 600, color: TX, marginBottom: 12, letterSpacing: -0.2 },

  kpiRow: { flexDirection: 'row', marginBottom: 10 },
  kpi: { flex: 1, backgroundColor: CARD, borderWidth: 0.6, borderColor: LINE, borderStyle: 'solid', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 13, marginRight: 8 },
  kpiLast: { marginRight: 0 },
  kpiLabel: { fontSize: 7.5, color: TD, marginBottom: 6 },
  kpiValue: { fontSize: 17, fontWeight: 600, color: TX, letterSpacing: -0.3 },
  kpiSub: { fontSize: 7, color: TE, marginTop: 4 },

  body: { fontSize: 9.5, color: TM, lineHeight: 1.6 },
  muted: { fontSize: 8, color: TD },
  small: { fontSize: 7, color: TE },

  row: { flexDirection: 'row', alignItems: 'center' },
  track: { height: 5, backgroundColor: CARD2, borderRadius: 3, overflow: 'hidden' },

  tableHead: { flexDirection: 'row', paddingBottom: 6, borderBottomWidth: 0.6, borderBottomColor: LINE2, borderBottomStyle: 'solid' },
  th: { fontSize: 7, color: TE, fontWeight: 500 },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5.5, borderBottomWidth: 0.5, borderBottomColor: LINE, borderBottomStyle: 'solid' },
  td: { fontSize: 8.5, color: TM },

  pill: { borderWidth: 0.6, borderStyle: 'solid', borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1.5 },
})

function LevelPill({ level }: { level: number }) {
  const st = level >= 3
    ? { backgroundColor: scoreTone(0), borderColor: scoreTone(0), color: TX }
    : level === 2 ? { backgroundColor: VIOLET_BG, borderColor: VIOLET, color: VIOLET }
    : { backgroundColor: CARD, borderColor: LINE2, color: TD }
  return (
    <View style={[s.pill, { backgroundColor: st.backgroundColor, borderColor: st.borderColor }]}>
      <Text style={{ fontSize: 6.5, fontWeight: 600, color: st.color }}>N{level}</Text>
    </View>
  )
}

function CardHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={s.cardHead}>
      <Text style={s.h2}>{title}</Text>
      {sub ? <Text style={s.h2sub}>{sub}</Text> : null}
    </View>
  )
}

function Bar({ pct, color, height = 5 }: { pct: number; color: string; height?: number }) {
  return (
    <View style={[s.track, { height }]}>
      <View style={{ width: `${Math.max(1.5, Math.min(100, pct))}%`, height, backgroundColor: color, borderRadius: 3 }} />
    </View>
  )
}

// ── Anneau du score (fin, sans graduations, teinte de violet) ───────────────────
function ScoreRing({ score, size = 92 }: { score: number; size?: number }) {
  const sw = 5, r = size / 2 - sw, cx = size / 2, cy = size / 2
  const col = scoreTone(score)
  const a = Math.max(0, Math.min(100, score)) / 100 * Math.PI * 2
  const ex = cx + r * Math.sin(a), ey = cy - r * Math.cos(a)
  const arc = `M ${cx} ${cy - r} A ${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`
  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={cx} cy={cy} r={r} stroke={LINE2} strokeWidth={sw} fill="none" />
        {score >= 100
          ? <Circle cx={cx} cy={cy} r={r} stroke={col} strokeWidth={sw} fill="none" />
          : score > 0 ? <Path d={arc} stroke={col} strokeWidth={sw} fill="none" strokeLinecap="round" /> : null}
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 24, fontWeight: 600, color: TX, letterSpacing: -0.6 }}>{score}</Text>
        <Text style={{ fontSize: 6.5, color: TE, marginTop: 1 }}>sur 100</Text>
      </View>
    </View>
  )
}

// ── Courbe de capital (ou P&L cumulé sans capital connu) ────────────────────────
function CapitalCurve({ equity, base, from, to }: { equity: number[]; base: number; from?: string; to?: string }) {
  const W = 492, H = 112, G = 56, PT = 8, PB = 18
  const DW = W - G - 6, DH = H - PT - PB
  const vals = [base, ...equity.map(v => base + v)]
  const rawMin = Math.min(...vals), rawMax = Math.max(...vals)
  const rawRange = rawMax - rawMin || 1
  const minV = rawMin - rawRange * 0.08, maxV = rawMax + rawRange * 0.08
  const n = vals.length
  const xOf = (i: number) => G + (n > 1 ? i / (n - 1) : 0) * DW
  const yOf = (v: number) => PT + DH - ((v - minV) / (maxV - minV)) * DH
  const y0 = yOf(base)
  const end = vals[n - 1]
  const col = end >= base ? GREEN : RED
  const pts = vals.map((v, i) => `${xOf(i).toFixed(1)} ${yOf(v).toFixed(1)}`)
  const line = `M ${pts.join(' L ')}`
  const fill = `${line} L ${xOf(n - 1).toFixed(1)} ${y0.toFixed(1)} L ${xOf(0).toFixed(1)} ${y0.toFixed(1)} Z`
  const zf = Math.max(0, Math.min(1, (y0 - PT) / DH))

  // Graduations rondes (au moins 3 quand c'est possible), libellés à gauche.
  const build = (rough: number) => {
    const mag = Math.pow(10, Math.floor(Math.log10(rough || 1)))
    const norm = rough / mag
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag
    const out: number[] = []
    for (let v = Math.ceil(minV / step) * step; v <= maxV + step * 0.001; v += step) out.push(Math.round(v))
    return out
  }
  const ticks = build(rawRange / 3).length >= 3 ? build(rawRange / 3) : build(rawRange / 5)
  const lbl = (v: number) => base > 0 ? fmtCap(v) : fmtSigned(v)

  return (
    <View style={{ width: W, height: H, position: 'relative' }}>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <Defs>
          <LinearGradient id="capfill" x1="0" y1={String(PT)} x2="0" y2={String(H - PB)} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={col} stopOpacity={0.24} />
            <Stop offset={String(zf)} stopColor={col} stopOpacity={0.02} />
            <Stop offset="1" stopColor={col} stopOpacity={0.24} />
          </LinearGradient>
        </Defs>
        {ticks.map(v => (
          <Line key={v} x1={String(G)} y1={String(yOf(v))} x2={String(W - 6)} y2={String(yOf(v))} stroke={LINE} strokeWidth={0.5} />
        ))}
        <Path d={fill} fill="url(#capfill)" />
        <Path d={line} stroke={col} strokeWidth={1.4} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={xOf(n - 1)} cy={yOf(end)} r={2.4} fill={col} />
      </Svg>
      {ticks.map(v => (
        <Text key={v} style={{ position: 'absolute', left: 0, width: G - 8, top: yOf(v) - 4, fontSize: 6.5, color: TE, textAlign: 'right' }}>{lbl(v)}</Text>
      ))}
      <Text style={{ position: 'absolute', left: G, bottom: 0, fontSize: 6.5, color: TE }}>{from ?? ''}</Text>
      <Text style={{ position: 'absolute', right: 6, bottom: 0, fontSize: 6.5, color: TE }}>{to ?? ''}</Text>
    </View>
  )
}

// ── Score par jour / par semaine ────────────────────────────────────────────────
function ScoreBars({ days }: { days: DayData[] }) {
  const H = 42
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      {days.map((d, i) => {
        const traded = d.tradeCount > 0
        const h = traded ? Math.max(3, d.score / 100 * H) : 2
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center', marginHorizontal: 4 }}>
            <Text style={{ fontSize: 8.5, fontWeight: 600, color: traded ? TX : TE, marginBottom: 4 }}>{traded ? d.score : '—'}</Text>
            <View style={{ width: '100%', height: H, justifyContent: 'flex-end', backgroundColor: CARD2, borderRadius: 4 }}>
              <View style={{ height: h, backgroundColor: traded ? scoreTone(d.score) : LINE2, borderRadius: 4 }} />
            </View>
            <Text style={{ fontSize: 7, color: TD, marginTop: 5 }}>{d.label}</Text>
            <Text style={{ fontSize: 6.5, color: TE, marginTop: 1 }}>{traded ? `${plural(d.tradeCount, 'trade', 'trades')} · ${fmtSigned(d.pnl)}` : 'pas de trade'}</Text>
          </View>
        )
      })}
    </View>
  )
}

// ── Calendrier du mois ──────────────────────────────────────────────────────────
function MonthCalendar({ days }: { days: CalDay[] }) {
  if (days.length === 0) return null
  const lead = days[0].dow
  const cells: (CalDay | null)[] = [...Array(lead).fill(null), ...days]
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (CalDay | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  const names = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
  return (
    <View>
      <View style={{ flexDirection: 'row', marginBottom: 4 }}>
        {names.map(n => <Text key={n} style={{ flex: 1, fontSize: 6.5, color: TE, textAlign: 'center' }}>{n}</Text>)}
      </View>
      {weeks.map((w, wi) => (
        <View key={wi} style={{ flexDirection: 'row' }}>
          {w.map((d, di) => !d ? <View key={di} style={{ flex: 1, height: 36, margin: 1.5 }} /> : (
            <View key={di} style={{ flex: 1, height: 36, margin: 1.5, borderRadius: 5, padding: 4,
              backgroundColor: d.trades > 0 ? CARD2 : CARD,
              borderWidth: 0.5, borderStyle: 'solid', borderColor: d.trades > 0 ? LINE2 : LINE }}>
              {(
                <>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 6.5, color: d.trades > 0 ? TD : TE }}>{d.day}</Text>
                    {d.critical > 0 && <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: scoreTone(0), marginTop: 1.5 }} />}
                  </View>
                  {d.trades > 0 && (
                    <>
                      <Text style={{ fontSize: 7.5, fontWeight: 600, color: TX, marginTop: 2 }}>{fmtSigned(d.pnl)}</Text>
                      <View style={{ height: 2.5, borderRadius: 2, backgroundColor: scoreTone(d.score), marginTop: 2.5, width: `${Math.max(12, d.score)}%` }} />
                    </>
                  )}
                </>
              )}
            </View>
          ))}
        </View>
      ))}
      <Text style={[s.small, { marginTop: 6 }]}>Barre = score du jour (pâle = discipline tenue, violet profond = journée difficile). Point violet = alerte de niveau 3.</Text>
    </View>
  )
}

// ── Profil comportemental : hexagone des 6 familles ─────────────────────────────
function FamilyRadar({ families }: { families: FamilyStat[] }) {
  const W = 236, H = 178, cx = 118, cy = 88, r = 56
  const ang = (i: number) => (-90 + i * 60) * Math.PI / 180
  const pt = (i: number, k: number) => [cx + Math.cos(ang(i)) * r * k, cy + Math.sin(ang(i)) * r * k]
  const ring = (k: number) => families.map((_, i) => pt(i, k).map(v => v.toFixed(1)).join(',')).join(' ')
  const tracked = families.filter(f => f.tracked)
  const avg = tracked.length ? Math.round(tracked.reduce((a, f) => a + f.score, 0) / tracked.length) : 100
  const col = scoreTone(avg)
  const shape = families.map((f, i) => pt(i, (f.tracked ? f.score : 100) / 100).map(v => v.toFixed(1)).join(',')).join(' ')
  return (
    <View style={{ width: W, height: H, position: 'relative' }}>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {[0.25, 0.5, 0.75, 1].map(k => <Polygon key={k} points={ring(k)} stroke={LINE2} strokeWidth={0.6} fill="none" />)}
        {families.map((_, i) => { const [x, y] = pt(i, 1); return <Line key={i} x1={String(cx)} y1={String(cy)} x2={String(x)} y2={String(y)} stroke={LINE} strokeWidth={0.5} /> })}
        <Polygon points={shape} fill={col} fillOpacity={0.16} stroke={col} strokeWidth={1.2} />
        {families.map((f, i) => { const [x, y] = pt(i, (f.tracked ? f.score : 100) / 100); return <Circle key={i} cx={x} cy={y} r={2} fill={col} /> })}
      </Svg>
      {families.map((f, i) => {
        const [x, y] = pt(i, 1)
        const c = Math.cos(ang(i))
        const side = Math.abs(c) < 0.1 ? 'mid' : c > 0 ? 'right' : 'left'
        const top = side === 'mid' ? (Math.sin(ang(i)) < 0 ? y - 22 : y + 4) : y - 9
        const pos = side === 'mid' ? { left: x - 45, width: 90, textAlign: 'center' as const }
          : side === 'right' ? { left: x + 7, width: 72, textAlign: 'left' as const }
          : { left: x - 79, width: 72, textAlign: 'right' as const }
        return (
          <View key={f.id} style={{ position: 'absolute', top, ...pos }}>
            <Text style={{ fontSize: 6.5, color: f.count > 0 ? TM : TD, textAlign: pos.textAlign }}>{f.label}</Text>
            <Text style={{ fontSize: 7.5, fontWeight: 600, color: f.tracked ? TX : TE, textAlign: pos.textAlign }}>{f.tracked ? f.score : 'Max'}</Text>
          </View>
        )
      })}
    </View>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={{ width: '16.66%', paddingVertical: 5, paddingRight: 6 }}>
      <Text style={{ fontSize: 7, color: TD, marginBottom: 4 }}>{label}</Text>
      <Text style={{ fontSize: 11.5, fontWeight: 600, color: TX }}>{value}</Text>
      {sub ? <Text style={{ fontSize: 6.5, color: TE, marginTop: 2 }}>{sub}</Text> : null}
    </View>
  )
}

function Chrome({ data }: { data: WeeklyReportData }) {
  const kindLabel = data.kind === 'month' ? 'Rapport mensuel' : 'Rapport hebdomadaire'
  return (
    <>
      <View style={s.header} fixed>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={s.logo}>CALDRA</Text>
          <Text style={s.logoSub}>SESSION</Text>
        </View>
        <Text style={s.headerRight}>{kindLabel} · {periodTitle(data)}</Text>
      </View>
      <View style={s.footer} fixed>
        <Text style={s.footerText}>getcaldra.com</Text>
        <Text style={s.footerText} render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
      </View>
    </>
  )
}

// « 30 novembre – 6 décembre 2026 » → « Du 30 novembre au 6 décembre 2026 » ;
// « novembre 2026 » → « Novembre 2026 ».
function periodTitle(data: WeeklyReportData): string {
  const l = data.weekLabel || ''
  if (l.includes(' – ')) { const [a, b] = l.split(' – '); return `Du ${a} au ${b}` }
  return l.charAt(0).toUpperCase() + l.slice(1)
}

// ── Document ────────────────────────────────────────────────────────────────────
export function WeeklyReport({ data }: { data: WeeklyReportData }) {
  const { summary: sum, metrics: mt } = data
  const isMonth = data.kind === 'month'
  const prevWord = isMonth ? 'au mois précédent' : 'à la semaine précédente'
  const trend = data.prevAvgScore != null ? sum.avgScore - data.prevAvgScore : null
  const tradingDays = sum.tradingDays ?? data.days.filter(d => d.tradeCount > 0).length
  const cleanDays = sum.cleanDays ?? null
  const hasTrades = sum.totalTrades > 0
  const verdict = sum.avgScore >= 70 ? 'Cadre tenu' : sum.avgScore >= 40 ? 'Cadre fragile' : 'Période difficile'
  const cleanPart = cleanDays == null ? ''
    : cleanDays === tradingDays ? (tradingDays > 1 ? ', tous sans écart grave' : ', sans écart grave')
    : cleanDays === 0 ? ', aucun sans écart grave'
    : `, dont ${cleanDays} sans écart grave`
  const trendPart = trend == null ? ''
    : trend === 0 ? `Score stable par rapport ${prevWord}.`
    : `${plural(Math.abs(trend), 'point', 'points')} de ${trend > 0 ? 'plus' : 'moins'} qu’${prevWord}.`
  const verdictLine = [`${plural(tradingDays, 'jour tradé', 'jours tradés')}${cleanPart}.`, trendPart].filter(Boolean).join(' ')
  const wins = sum.wins ?? Math.round(sum.winRate * sum.totalTrades / 100)
  const side = data.bySide
  const sideMax = Math.max(1, Math.abs(side.long.pnl), Math.abs(side.short.pnl))
  const symMax = Math.max(1, ...data.bySymbol.map(x => Math.abs(x.pnl)))
  const fams = data.families ?? []
  const famMax = Math.max(1, ...fams.map(f => f.count))
  const sideWR = (st: SideStat) => st.trades > 0 ? Math.round(st.wins / st.trades * 100) : 0

  return (
    <Document title={`Caldra · ${isMonth ? 'Rapport mensuel' : 'Rapport hebdomadaire'} · ${periodTitle(data)}`} author="Caldra">
      {/* ── Page 1 : synthèse ─────────────────────────────────────────────── */}
      <Page size="A4" style={s.page}>
        <Chrome data={data} />

        <View style={{ marginBottom: 20 }}>
          <Text style={s.kicker}>{isMonth ? 'RAPPORT MENSUEL' : 'RAPPORT HEBDOMADAIRE'}</Text>
          <Text style={s.title}>{periodTitle(data)}</Text>
          <Text style={s.subtitle}>{data.firstName ? `Préparé pour ${data.firstName}, le ${data.generatedAt}` : `Généré le ${data.generatedAt}`}</Text>
        </View>

        {!hasTrades ? (
          <View style={s.card}>
            <Text style={s.h2}>Aucun trade sur la période</Text>
            <Text style={[s.body, { marginTop: 8 }]}>{data.narrative}</Text>
          </View>
        ) : (
          <>
            <View style={[s.card, { flexDirection: 'row', alignItems: 'center', padding: 18 }]} wrap={false}>
              <ScoreRing score={sum.avgScore} />
              <View style={{ flex: 1, marginLeft: 20 }}>
                <Text style={s.muted}>Score comportemental moyen</Text>
                <Text style={{ fontSize: 17, fontWeight: 600, color: TX, marginTop: 4, letterSpacing: -0.3 }}>{verdict}</Text>
                <Text style={[s.muted, { marginTop: 6, lineHeight: 1.5 }]}>{verdictLine}</Text>
              </View>
            </View>

            <View style={s.kpiRow} wrap={false}>
              <View style={s.kpi}>
                <Text style={s.kpiLabel}>P&L net</Text>
                <Text style={s.kpiValue}>{fmtSigned(sum.totalPnl)}</Text>
                <Text style={s.kpiSub}>{data.capital ? `${fmtPct(data.capital.pct)} du capital` : `sur ${plural(sum.totalTrades, 'trade', 'trades')}`}</Text>
              </View>
              <View style={s.kpi}>
                <Text style={s.kpiLabel}>Trades</Text>
                <Text style={s.kpiValue}>{sum.totalTrades}</Text>
                <Text style={s.kpiSub}>{plural(tradingDays, 'jour de trading', 'jours de trading')}</Text>
              </View>
              <View style={s.kpi}>
                <Text style={s.kpiLabel}>Réussite</Text>
                <Text style={s.kpiValue}>{sum.winRate} %</Text>
                <Text style={s.kpiSub}>{wins} gagnant{wins > 1 ? 's' : ''} sur {sum.totalTrades}</Text>
              </View>
              <View style={[s.kpi, s.kpiLast]}>
                <Text style={s.kpiLabel}>Alertes</Text>
                <Text style={s.kpiValue}>{sum.totalAlerts}</Text>
                <Text style={s.kpiSub}>{sum.criticalAlerts > 0 ? `dont ${sum.criticalAlerts} de niveau 3` : 'aucune de niveau 3'}</Text>
              </View>
            </View>

            <View style={s.card} wrap={false}>
              <CardHead title="Synthèse" />
              <Text style={s.body}>{data.narrative}</Text>
            </View>

            {data.comparison.hasPrev && (
              <View style={s.card} wrap={false}>
                <CardHead title={`Par rapport ${prevWord}`} />
                {data.comparison.rows.map(r => (
                  <View key={r.label} style={[s.tr, { paddingVertical: 6 }]}>
                    <Text style={[s.td, { flex: 2, color: TD }]}>{r.label}</Text>
                    <Text style={[s.td, { flex: 1.3, color: TE }]}>{r.prev}</Text>
                    <Text style={[s.td, { flex: 1.3, color: TX, fontWeight: 600 }]}>{r.cur}</Text>
                    <View style={{ flex: 1.2, alignItems: 'flex-end' }}>
                      {r.better != null && (
                        <View style={[s.pill, { borderColor: r.better ? LINE2 : VIOLET, backgroundColor: r.better ? CARD : VIOLET_BG }]}>
                          <Text style={{ fontSize: 6.5, color: r.better ? TD : VIOLET }}>{r.better ? 'en progrès' : 'en recul'}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                ))}
                <View style={{ marginTop: 10 }}>
                  {data.comparison.points.map((p, i) => (
                    <View key={i} style={{ flexDirection: 'row', marginBottom: 4 }}>
                      <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: VIOLET, marginTop: 5, marginRight: 7 }} />
                      <Text style={[s.body, { flex: 1, fontSize: 8.5 }]}>{p}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </>
        )}
      </Page>

      {hasTrades && (
        <>
          {/* ── Page 2 : performance ────────────────────────────────────────── */}
          <Page size="A4" style={s.page}>
            <Chrome data={data} />
            <Text style={s.pageTitle}>Performance</Text>

            {(data.equity?.length ?? 0) >= 1 && (
              <View style={s.card} wrap={false}>
                <CardHead title="Évolution du capital"
                  sub={data.capital ? `${fmtCap(data.capital.start)} → ${fmtCap(data.capital.end)} (${fmtPct(data.capital.pct)})` : 'P&L cumulé, trade par trade'} />
                <CapitalCurve equity={data.equity!} base={data.capital?.start ?? 0} from={data.equityFrom} to={data.equityTo} />
              </View>
            )}

            <View style={s.card} wrap={false}>
              <CardHead title={isMonth ? 'Score par semaine' : 'Score par jour'} sub="barre = score comportemental" />
              <ScoreBars days={data.days} />
            </View>

            <View style={{ flexDirection: 'row' }} wrap={false}>
              <View style={[s.card, { flex: 1, marginRight: 6 }]}>
                <CardHead title="Long ou short" />
                {([['Long', side.long], ['Short', side.short]] as const).map(([k, st]) => (
                  <View key={k} style={{ marginBottom: 10 }}>
                    <View style={[s.row, { justifyContent: 'space-between', marginBottom: 5 }]}>
                      <Text style={{ fontSize: 8.5, color: TM }}>{k}</Text>
                      <Text style={{ fontSize: 9, fontWeight: 600, color: st.trades ? TX : TE }}>{st.trades ? fmtSigned(st.pnl) : '—'}</Text>
                    </View>
                    <Bar pct={st.trades ? Math.abs(st.pnl) / sideMax * 100 : 0} color={st.trades ? barTone(Math.abs(st.pnl) / sideMax * 100) : BAR} />
                    <Text style={[s.small, { marginTop: 4 }]}>{st.trades ? `${plural(st.trades, 'trade', 'trades')} · ${sideWR(st)} % de réussite` : 'aucun trade'}</Text>
                  </View>
                ))}
              </View>
              <View style={[s.card, { flex: 1.25, marginLeft: 6 }]}>
                <CardHead title="Par instrument" sub="barre = ampleur du P&L" />
                {data.bySymbol.slice(0, 5).map(sy => (
                  <View key={sy.symbol} style={{ marginBottom: 7 }}>
                    <View style={[s.row, { justifyContent: 'space-between', marginBottom: 4 }]}>
                      <Text style={{ fontSize: 8.5, color: TX, fontWeight: 600 }}>{sy.symbol} <Text style={{ fontWeight: 400, color: TE }}>· {plural(sy.trades, 'trade', 'trades')}</Text></Text>
                      <Text style={{ fontSize: 8.5, fontWeight: 600, color: TX }}>{fmtSigned(sy.pnl)}</Text>
                    </View>
                    <Bar pct={Math.abs(sy.pnl) / symMax * 100} color={barTone(Math.abs(sy.pnl) / symMax * 100)} height={4} />
                  </View>
                ))}
              </View>
            </View>

            <View style={s.card} wrap={false}>
              <CardHead title="Métriques du journal" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                <Stat label="Profit factor" value={mt.profitFactor == null ? '∞' : mt.profitFactor.toFixed(2).replace('.', ',')} sub="gains ÷ pertes" />
                <Stat label="Gain attendu" value={fmtSigned2(mt.expectancy)} sub="par trade" />
                <Stat label="R:R réalisé" value={mt.payoff == null ? '—' : mt.payoff.toFixed(2).replace('.', ',')} sub="gain ÷ perte moyens" />
                <Stat label="Durée moyenne" value={fmtDur(mt.avgDurationMin)} sub="par trade" />
                <Stat label="Série gagnante" value={String(mt.maxWinStreak)} sub="trades d’affilée" />
                <Stat label="Série perdante" value={String(mt.maxLossStreak)} sub="trades d’affilée" />
                <Stat label="Gain moyen" value={fmtSigned2(mt.avgWin)} />
                <Stat label="Perte moyenne" value={fmtSigned2(mt.avgLoss)} />
                <Stat label="Meilleur trade" value={fmtSigned2(mt.bestTrade)} />
                <Stat label="Pire trade" value={fmtSigned2(mt.worstTrade)} />
                <Stat label="Gains bruts" value={fmtSigned(mt.grossProfit)} />
                <Stat label="Pertes brutes" value={fmtSigned(mt.grossLoss)} />
              </View>
            </View>
          </Page>

          {/* ── Page 3 : comportement ───────────────────────────────────────── */}
          <Page size="A4" style={s.page}>
            <Chrome data={data} />
            <Text style={s.pageTitle}>Comportement</Text>

            {isMonth && (data.calendar?.length ?? 0) > 0 && (
              <View style={s.card} wrap={false}>
                <CardHead title="Le mois jour par jour" sub={`${plural(tradingDays, 'jour tradé', 'jours tradés')}`} />
                <MonthCalendar days={data.calendar!} />
              </View>
            )}

            {fams.length === 6 && (
              <View style={s.card} wrap={false}>
                <CardHead title="Profil comportemental" sub="moyenne par jour tradé, sur 100" />
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <FamilyRadar families={fams} />
                  <View style={{ flex: 1, marginLeft: 14 }}>
                    {fams.map(f => (
                      <View key={f.id} style={{ marginBottom: 6 }}>
                        <View style={[s.row, { justifyContent: 'space-between' }]}>
                          <Text style={{ fontSize: 8, fontWeight: 600, color: f.count > 0 ? TX : TD }}>{f.label}</Text>
                          <Text style={{ fontSize: 7.5, color: f.tracked ? (f.count > 0 ? TX : TE) : TE }}>{!f.tracked ? 'plan Max' : f.count > 0 ? plural(f.count, 'alerte', 'alertes') : 'aucune alerte'}</Text>
                        </View>
                        <Text style={{ fontSize: 6.5, color: TE, marginTop: 1, marginBottom: 3 }}>{f.desc}</Text>
                        <Bar pct={f.count / famMax * 100} color={f.count > 0 ? barTone(f.count / famMax * 100) : BAR} height={3} />
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            )}

            {data.alertsByType.length > 0 ? (
              <View style={s.card} wrap={false}>
                <CardHead title="Alertes de la période" sub={plural(sum.totalAlerts, 'alerte', 'alertes')} />
                <View style={s.tableHead}>
                  <Text style={[s.th, { flex: 3 }]}>Alerte</Text>
                  <Text style={[s.th, { flex: 2 }]}>Famille</Text>
                  <Text style={[s.th, { flex: 0.8, textAlign: 'right' }]}>Nombre</Text>
                  <Text style={[s.th, { flex: 1, textAlign: 'right' }]}>Niveau max</Text>
                </View>
                {data.alertsByType.map(a => (
                  <View key={a.type} style={s.tr} wrap={false}>
                    <Text style={[s.td, { flex: 3, color: TX }]}>{a.label}</Text>
                    <Text style={[s.td, { flex: 2, color: TD }]}>{a.family ?? ''}</Text>
                    <Text style={[s.td, { flex: 0.8, textAlign: 'right', color: TX, fontWeight: 600 }]}>{a.count}</Text>
                    <View style={{ flex: 1, alignItems: 'flex-end' }}><LevelPill level={a.maxLevel} /></View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={s.card} wrap={false}>
                <CardHead title="Alertes de la période" />
                <Text style={s.body}>Aucune alerte sur la période : ton cadre a tenu sur chaque trade.</Text>
              </View>
            )}

            {data.propFirm && (
              <View style={s.card} wrap={false}>
                <CardHead title={`Challenge ${data.propFirm.name}`} sub={data.propFirm.phase} />
                <View style={{ flexDirection: 'row' }}>
                  {data.propFirm.progressPct != null && (
                    <View style={{ flex: 1, marginRight: 12 }}>
                      <Text style={s.muted}>Avancement vers l’objectif</Text>
                      <Text style={{ fontSize: 14, fontWeight: 600, color: TX, marginTop: 4, marginBottom: 6 }}>{data.propFirm.progressPct} %</Text>
                      <Bar pct={data.propFirm.progressPct} color={TM} />
                    </View>
                  )}
                  {data.propFirm.bestDayShare != null && (
                    <View style={{ flex: 1 }}>
                      <Text style={s.muted}>Part de la meilleure journée</Text>
                      <Text style={{ fontSize: 14, fontWeight: 600, color: TX, marginTop: 4, marginBottom: 6 }}>{data.propFirm.bestDayShare} %</Text>
                      <Bar pct={data.propFirm.bestDayShare}
                        color={data.propFirm.consistencyMax != null && data.propFirm.bestDayShare >= data.propFirm.consistencyMax * 0.8 ? VIOLET : BAR} />
                      <Text style={[s.small, { marginTop: 4 }]}>{data.propFirm.consistencyMax != null ? `limite de la firme : ${data.propFirm.consistencyMax} % du profit` : 'du profit total du challenge'}</Text>
                    </View>
                  )}
                </View>
              </View>
            )}

            {data.recommendations.length > 0 && (
              <View style={s.card} wrap={false}>
                <CardHead title="Pour la suite" />
                {data.recommendations.map((r, i) => (
                  <View key={i} style={{ flexDirection: 'row', marginBottom: 7 }}>
                    <View style={{ width: 15, height: 15, borderRadius: 8, borderWidth: 0.6, borderStyle: 'solid', borderColor: VIOLET, alignItems: 'center', justifyContent: 'center', marginRight: 9 }}>
                      <Text style={{ fontSize: 7, fontWeight: 600, color: VIOLET }}>{i + 1}</Text>
                    </View>
                    <Text style={[s.body, { flex: 1, fontSize: 9 }]}>{r}</Text>
                  </View>
                ))}
              </View>
            )}
          </Page>

          {/* ── Page 4 et suivantes : journal ───────────────────────────────── */}
          <Page size="A4" style={s.page}>
            <Chrome data={data} />
            <View style={[s.cardHead, { marginBottom: 10 }]}>
              <Text style={s.pageTitle}>Journal des trades</Text>
              <Text style={s.h2sub}>{plural(data.trades.length, 'trade', 'trades')}</Text>
            </View>
            <View style={[s.tableHead, { marginBottom: 2 }]} fixed>
              <Text style={[s.th, { flex: 1.1 }]}>Date</Text>
              <Text style={[s.th, { flex: 0.9 }]}>Heure</Text>
              <Text style={[s.th, { flex: 1.6 }]}>Instrument</Text>
              <Text style={[s.th, { flex: 0.9 }]}>Sens</Text>
              <Text style={[s.th, { flex: 0.9, textAlign: 'right' }]}>Taille</Text>
              <Text style={[s.th, { flex: 1.3, textAlign: 'right' }]}>P&L</Text>
              <Text style={[s.th, { flex: 0.9, textAlign: 'right' }]}>Alertes</Text>
            </View>
            {data.trades.map((t, i) => (
              <View key={i} style={s.tr} wrap={false}>
                <Text style={[s.td, { flex: 1.1, color: TD }]}>{t.date}</Text>
                <Text style={[s.td, { flex: 0.9, color: TD }]}>{t.time}</Text>
                <Text style={[s.td, { flex: 1.6, color: TX, fontWeight: 600 }]}>{t.symbol}</Text>
                <Text style={[s.td, { flex: 0.9, color: TD }]}>{t.direction === 'long' ? 'Long' : 'Short'}</Text>
                <Text style={[s.td, { flex: 0.9, textAlign: 'right' }]}>{String(t.size).replace('.', ',')}</Text>
                <Text style={[s.td, { flex: 1.3, textAlign: 'right', color: TX, fontWeight: 600 }]}>{fmtSigned2(t.pnl)}</Text>
                <Text style={[s.td, { flex: 0.9, textAlign: 'right', color: t.alertCount > 0 ? VIOLET : TE }]}>{t.alertCount > 0 ? t.alertCount : '—'}</Text>
              </View>
            ))}
          </Page>
        </>
      )}
    </Document>
  )
}
