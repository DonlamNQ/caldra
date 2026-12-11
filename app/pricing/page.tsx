'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { SiteStyle, SiteNav, SiteFooter, FinalCta, Check, useSiteMotion, vi } from '@/components/site/SiteKit'

const PRO = ['14 détecteurs comportementaux', 'Dashboard temps réel', 'Alertes Discord', 'Personnalisation des règles', 'Rapport mensuel', 'Historique illimité']
const MAX = ['23 détecteurs comportementaux', 'Règles configurables (on/off + seuils)', 'Mode prop firm (FTMO, FundedNext…)', 'Débriefs IA : jour, semaine, mois', 'Alertes Telegram', 'Rapport hebdomadaire']

// Comparatif : mêmes lignes que les deux listes ci-dessus (Max = tout Pro + ses ajouts).
const ROWS: [string, string | boolean, string | boolean][] = [
  ['Détecteurs comportementaux', '14', '23'],
  ['Dashboard temps réel', true, true],
  ['Alertes Discord', true, true],
  ['Personnalisation des règles', true, true],
  ['Rapport mensuel', true, true],
  ['Historique illimité', true, true],
  ['Règles configurables (on/off + seuils)', false, true],
  ['Mode prop firm (FTMO, FundedNext…)', false, true],
  ['Débriefs IA : jour, semaine, mois', false, true],
  ['Alertes Telegram', false, true],
  ['Rapport hebdomadaire', false, true],
]

function Cell({ v }: { v: string | boolean }) {
  if (typeof v === 'string') return <span className="cmp-v">{v}</span>
  return v ? <><Check /><span className="sr">Inclus</span></> : <><i className="no" aria-hidden="true" /><span className="sr">Non inclus</span></>
}

export default function PricingPage() {
  const ref = useRef<HTMLDivElement>(null)
  const [authed, setAuthed] = useState<boolean | null>(null)
  useSiteMotion(ref)

  useEffect(() => {
    createClient().auth.getUser()
      .then(({ data }) => setAuthed(!!data.user))
      .catch(() => setAuthed(false))
  }, [])
  const logout = async () => { try { await createClient().auth.signOut() } catch {} ; window.location.href = '/' }

  // Connecté : les boutons des plans mènent au tableau de bord plutôt qu'à l'inscription.
  const cta = (plan: 'pro' | 'max') => authed
    ? { href: '/dashboard', label: 'Ouvrir mon tableau de bord' }
    : { href: `/signup?plan=${plan}`, label: 'Tester gratuitement' }
  const pro = cta('pro'), max = cta('max')

  return (
    <div className="st" ref={ref}>
      <SiteStyle />
      <SiteNav authed={authed} onLogout={logout} current="pricing" />

      <header className="phead night">
        <div className="ngrid" aria-hidden="true" />
        <div className="wrap phead-in stag">
          <span className="chip"><span className="live-dot" aria-hidden="true" />Phase de test ouverte</span>
          <h1 className="h1">Gratuit pendant la <em>phase de test.</em></h1>
          <p className="lead">L&apos;accès est libre et sans carte bancaire pendant toute la phase de test. Ces tarifs s&apos;appliqueront au lancement.</p>
        </div>
      </header>

      <section className="plans-sec">
        <div className="wrap">
          <div className="plans" data-reveal="kids">
            <div className="plan" data-spot style={vi(0)}>
              <div className="plan-name">Pro</div>
              <div className="plan-price">19€<small>/mois</small></div>
              <p className="plan-desc">Surveillance comportementale complète. Alertes immédiates dès qu&apos;un pattern dangereux est détecté.</p>
              <ul className="plan-f">
                {PRO.map((f, i) => <li key={f} style={vi(i)}><Check /><span>{f}</span></li>)}
              </ul>
              <a href={pro.href} className="btn btn-o">{pro.label}</a>
            </div>

            <div className="plan plan-max" data-spot style={vi(1)}>
              <i className="plan-top" aria-hidden="true" />
              <span className="plan-pop">Recommandé</span>
              <div className="plan-name">Max</div>
              <div className="plan-price">29€<small>/mois</small></div>
              <p className="plan-desc">Tout le plan Pro, avec la détection comportementale la plus poussée et un suivi hebdomadaire.</p>
              <ul className="plan-f">
                <li className="dim" style={vi(0)}><Check /><span>Tout le plan Pro, plus&nbsp;:</span></li>
                {MAX.map((f, i) => <li key={f} style={vi(i + 1)}><Check /><span>{f}</span></li>)}
              </ul>
              <a href={max.href} className="btn btn-p">{max.label}</a>
            </div>
          </div>

          <p className="price-note" data-reveal>
            Gratuit pendant la phase de test, aucune carte bancaire requise. Une question&nbsp;? <a href="mailto:contact@getcaldra.com">contact@getcaldra.com</a>
          </p>
        </div>
      </section>

      <div className="wrap"><div className="rule" /></div>

      <section className="sec">
        <div className="wrap">
          <div className="shead c" data-reveal>
            <span className="chip">Comparatif</span>
            <h2 className="h2">Ce que contient <em>chaque plan.</em></h2>
          </div>

          <div className="cmp-wrap" data-reveal>
            <table className="cmp-t">
              <colgroup><col className="c1" /><col /><col /></colgroup>
              <thead>
                <tr>
                  <th scope="col"><span className="sr">Fonctionnalité</span></th>
                  <th scope="col">Pro<small>19€/mois</small></th>
                  <th scope="col">Max<small>29€/mois</small></th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([name, p, m]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td><Cell v={p} /></td>
                    <td><Cell v={m} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <FinalCta />
      <SiteFooter />
    </div>
  )
}
