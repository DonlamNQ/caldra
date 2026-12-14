'use client'
import { useState, useContext } from 'react'
import type { AlertRow } from '@/components/dashboard/AlertFeed'
import type { DaySession } from '../page'
import { alertLabel } from '@/lib/alertLabels'
import { isMaxPlan } from '@/lib/plans'
import { ThemeCtx, SANS, type JournalTrade, type CapitalBase, NBSP, fmtInt, fmtEur, fmtCapital, fmtDec, PropFirmChip, Ico } from '../ui'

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
export default function AnalyticsPanel({ sessions: sessionsAll, todayAlerts, journalTrades: journalTradesAll, accountSize, allTimePatterns, plan, propFirm, propFirmStart, capitalBase }: { sessions: DaySession[]; todayAlerts: AlertRow[]; journalTrades: JournalTrade[]; accountSize: number; allTimePatterns?: Record<string, number>; plan?: string; propFirm?: string | null; propFirmStart?: string | null; capitalBase?: CapitalBase | null }) {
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
    : `${nJ} trade${nJ > 1 ? 's' : ''} fermé${nJ > 1 ? 's' : ''} sur ${sessions.length} session${sessions.length > 1 ? 's' : ''}${inProp ? ' du compte prop firm' : ''}. ${profitFactor >= 1 ? `Tes gains couvrent tes pertes ${fmtPF(profitFactor)} fois.` : 'Tes pertes dépassent encore tes gains.'} Score comportemental moyen\u00a0: ${avgScore}.`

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
