'use client'

import { useState } from 'react'

/* Calculateur public de perte journalière : même logique que les garde-fous de
   l'app (perte du jour) et que l'alerte « Dernière cartouche » de lib/engine.ts.
   Marge restante = limite du jour + P&L du jour (un gain du jour éloigne la limite,
   une perte la rapproche). Pertes possibles = pertes au risque maximum encaissables
   en restant au-dessus de la limite. */

const NBSP = '\u00a0'
const num = (s: string) => {
  const v = parseFloat(s.replace(/\s/g, '').replace(',', '.').replace('−', '-'))
  return Number.isFinite(v) ? v : NaN
}
const eur = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(Math.round(v)).toLocaleString('fr-FR')}${NBSP}€`
const pct = (v: number) => `${(Math.round(v * 100) / 100).toLocaleString('fr-FR')}${NBSP}%`

export default function Calculator() {
  const [capital, setCapital] = useState('10 000')
  const [limitPct, setLimitPct] = useState('5')
  const [pnl, setPnl] = useState('-200')
  const [riskPct, setRiskPct] = useState('1')

  const c = num(capital), l = num(limitPct), p = num(pnl), r = num(riskPct)
  const valid = c > 0 && l > 0 && l <= 100 && r > 0 && r <= 100 && Number.isFinite(p)
  const limit = valid ? c * l / 100 : 0
  const risk = valid ? c * r / 100 : 0
  const margin = limit + (valid ? p : 0)
  const used = valid && limit > 0 ? Math.min(100, Math.max(0, (limit - margin) / limit * 100)) : 0
  // Pertes au risque max encaissables en restant au-dessus de la limite.
  const losses = valid && margin > 0 ? Math.max(0, Math.ceil(margin / risk) - 1) : 0

  let verdict = ''
  if (valid) {
    if (margin <= 0) verdict = `Limite du jour atteinte : ${eur(-p)} de perte pour une limite de ${eur(limit)}. Chez une prop firm, c’est en général l’échec du challenge ou la fin de la journée de trading.`
    else if (losses === 0) verdict = `Dernière cartouche : une perte de plus au risque maximum (${eur(risk)}) atteint ta limite du jour. C’est le moment de fermer la plateforme.`
    else verdict = `Tu peux encaisser ${losses} perte${losses > 1 ? 's' : ''} à ${eur(risk)} et rester au-dessus de la limite. La ${losses + 1}${losses + 1 === 1 ? 're' : 'e'} la touche.`
  }
  const keep3 = valid && margin > 0 ? margin / 3 : 0

  const field = (id: string, label: string, value: string, set: (v: string) => void, unit: string) => (
    <div className="fld">
      <label htmlFor={id}>{label}</label>
      <div className="calc-in">
        <input id={id} className="inp" type="text" inputMode="decimal" autoComplete="off" value={value} onChange={e => set(e.target.value)} />
        <span aria-hidden="true">{unit}</span>
      </div>
    </div>
  )

  return (
    <div className="calc">
      <style dangerouslySetInnerHTML={{ __html: CALC_CSS }} />
      <form className="calc-form" onSubmit={e => e.preventDefault()} aria-label="Données du compte">
        {field('capital', 'Capital du compte', capital, setCapital, '€')}
        {field('limit', 'Limite de perte du jour', limitPct, setLimitPct, '% du capital')}
        {field('pnl', 'P&L du jour (négatif si tu perds)', pnl, setPnl, '€')}
        {field('risk', 'Risque maximum par trade', riskPct, setRiskPct, '% du capital')}
      </form>

      <div className="calc-out" aria-live="polite">
        {!valid ? (
          <p className="calc-err">Renseigne un capital positif, une limite et un risque entre 0 et 100 %.</p>
        ) : (
          <>
            <div className="calc-kpis">
              <div><small>Marge restante</small><b>{eur(Math.max(0, margin))}</b><span>{pct(Math.max(0, margin) / c * 100)} du capital</span></div>
              <div><small>Pertes possibles</small><b>{losses}</b><span>à {eur(risk)} par trade</span></div>
            </div>
            <div className="calc-bar" role="img" aria-label={`Limite du jour utilisée à ${Math.round(used)} %`}>
              <i style={{ width: `${used}%`, background: used >= 80 ? 'var(--violet)' : 'rgba(255,255,255,.38)' }} />
            </div>
            <div className="calc-bar-l"><span>Limite utilisée : {Math.round(used)}{NBSP}%</span><span>Limite du jour : {eur(limit)}</span></div>
            <p className="calc-v">{verdict}</p>
            {margin > 0 && <p className="calc-tip">Pour pouvoir encaisser 3 pertes sans toucher la limite, garde un risque sous {eur(keep3)} par trade, soit {pct(keep3 / c * 100)} du capital.</p>}
          </>
        )}
      </div>
    </div>
  )
}

const CALC_CSS = `
.calc{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:16px;margin-top:8px}
.calc-form{display:grid;gap:16px;align-content:start;padding:22px;border:1px solid var(--line);border-radius:16px;background:var(--card)}
.calc-in{position:relative}
.calc-in .inp{padding-right:118px;font-variant-numeric:tabular-nums}
.calc-in span{position:absolute;right:14px;top:50%;transform:translateY(-50%);font-size:13.5px;color:var(--steel);pointer-events:none}
.calc-out{padding:22px;border:1px solid var(--line);border-radius:16px;background:var(--card)}
.calc-kpis{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.calc-kpis small{display:block;font-size:13px;color:var(--steel)}
.calc-kpis b{display:block;margin-top:8px;font-size:clamp(30px,4vw,40px);line-height:1;font-weight:600;letter-spacing:-.03em;color:#fff;font-variant-numeric:tabular-nums}
.calc-kpis span{display:block;margin-top:8px;font-size:13.5px;color:var(--ash)}
.calc-bar{margin-top:22px;height:6px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden}
.calc-bar i{display:block;height:100%;border-radius:3px;transition:width .35s var(--ease),background-color .35s}
.calc-bar-l{display:flex;justify-content:space-between;gap:12px;margin-top:8px;font-size:13px;color:var(--steel)}
.ct-body .calc-v{margin-top:18px;font-size:16px;line-height:1.6;color:#fff}
.ct-body .calc-tip{margin-top:10px;font-size:15px;line-height:1.6}
.ct-body .calc-err{margin:0;font-size:15px}
@media (max-width:800px){.calc{grid-template-columns:1fr}}
`
