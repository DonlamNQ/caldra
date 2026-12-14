'use client'
import { useState } from 'react'
import { isMaxPlan } from '@/lib/plans'
import { Ico, DANGER } from '../ui'

// ── RapportsPanel ──────────────────────────────────────────────────────────────
export default function RapportsPanel({ plan, onUpgrade }: { plan: string; onUpgrade: () => void }) {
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
