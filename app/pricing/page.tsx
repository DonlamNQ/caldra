'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'
import { SiteStyle, SiteNav, SiteFooter, FinalCta, SkipLink, Check, useSiteMotion, vi } from '@/components/site/SiteKit'
import { ALPHA_OPEN } from '@/lib/plans'

// Mêmes lignes que les plans de la landing (app/HomeClient.tsx).
const PRO = ['14 détecteurs comportementaux', 'Notifications sur téléphone et ordinateur', 'Tes limites du jour : perte, nombre de trades, horaires', 'Journal automatique et ses statistiques', 'Alertes Discord', 'Rapport mensuel', 'Historique illimité']
const MAX = ['23 détecteurs comportementaux', 'Chaque détecteur réglable : activé ou non, seuils', 'Mode prop firm', 'Débriefs IA : jour, semaine, mois', 'Alertes Telegram', 'Rapport hebdomadaire']

// Comparatif : mêmes lignes que les deux listes ci-dessus (Max = tout Pro + ses ajouts).
const ROWS: [string, string | boolean, string | boolean][] = [
  ['Détecteurs comportementaux', '14', '23'],
  ['Notifications sur téléphone et ordinateur', true, true],
  ['Tes limites du jour : perte, nombre de trades, horaires', true, true],
  ['Journal automatique et ses statistiques', true, true],
  ['Alertes Discord', true, true],
  ['Rapport mensuel', true, true],
  ['Historique illimité', true, true],
  ['Chaque détecteur réglable : activé ou non, seuils', false, true],
  ['Mode prop firm', false, true],
  ['Débriefs IA : jour, semaine, mois', false, true],
  ['Alertes Telegram', false, true],
  ['Rapport hebdomadaire', false, true],
]

// Questions sur l'abonnement. Pendant la phase de test (ALPHA_OPEN), aucune carte
// n'est demandée ; après le lancement, l'essai de 7 jours prend la carte au départ.
const FAQ: [string, ReactNode][] = [
  ...(ALPHA_OPEN ? [
    ['Combien dure la phase de test ?', 'Jusqu’au lancement des abonnements payants. Pendant ce temps, tu as tout le plan Max, gratuitement et sans carte bancaire.'],
    ['Que se passe-t-il à la fin de la phase de test ?', 'Rien n’est débité : tu n’as donné aucune carte. Avant la fin de la phase de test, tu reçois un email. Tu choisis alors un plan, Pro à 19 € ou Max à 29 € par mois, ou tu t’arrêtes là.'],
  ] as [string, ReactNode][] : [
    ['Comment marche l’essai gratuit ?', 'Tu as 7 jours pour tester le plan choisi. La carte est demandée au départ et rien n’est prélevé avant la fin de l’essai. Tu reçois un email 2 jours avant, et tu peux résilier d’ici là sans rien payer.'],
  ] as [string, ReactNode][]),
  ['Puis-je changer de plan ?', 'Oui, à tout moment depuis l’onglet Abonnement de ton tableau de bord. Le changement s’applique tout de suite et le montant est ajusté au prorata : tu ne paies jamais deux abonnements.'],
  ['Comment résilier ?', <>Depuis l’onglet Abonnement, ou sans te connecter sur la page <a href="/resiliation">Résilier votre contrat</a>. La résiliation prend effet à la fin de la période déjà payée et tu reçois un email de confirmation.</>],
  ['Quels moyens de paiement ?', 'Le paiement se fait sur la page sécurisée de Stripe, par carte bancaire. Caldra ne voit jamais ton numéro de carte.'],
]

function Cell({ v }: { v: string | boolean }) {
  if (typeof v === 'string') return <span className="cmp-v">{v}</span>
  return v ? <><Check /><span className="sr">Inclus</span></> : <><i className="no" aria-hidden="true" /><span className="sr">Non inclus</span></>
}

export default function PricingPage() {
  const ref = useRef<HTMLDivElement>(null)
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [accepted, setAccepted] = useState(false)
  const [consentMsg, setConsentMsg] = useState(false)
  useSiteMotion(ref)

  useEffect(() => {
    createClient().auth.getUser()
      .then(({ data }) => setAuthed(!!data.user))
      .catch(() => setAuthed(false))
    if (new URLSearchParams(window.location.search).get('consent') === 'required') setConsentMsg(true)
  }, [])
  const logout = async () => { try { await createClient().auth.signOut() } catch {} ; window.location.href = '/' }

  // Connecté : tableau de bord en phase de test ; après le lancement, paiement du plan
  // choisi, une fois les CGV acceptées (case ci-dessous, transmise au checkout).
  const needsConsent = !!authed && !ALPHA_OPEN
  const cta = (plan: 'pro' | 'max') => !authed
    ? { href: `/signup?plan=${plan}`, label: 'Tester gratuitement' }
    : ALPHA_OPEN
      ? { href: '/dashboard', label: 'Ouvrir mon tableau de bord' }
      : { href: `/api/billing/checkout?plan=${plan}&consent=1`, label: 'Démarrer l’essai gratuit' }
  const pro = cta('pro'), max = cta('max')
  const guard = (e: React.MouseEvent) => {
    if (needsConsent && !accepted) { e.preventDefault(); setConsentMsg(true) }
  }

  return (
    <div className="st" ref={ref}>
      <SiteStyle />
      <SkipLink />
      <SiteNav authed={authed} onLogout={logout} current="pricing" />

      <main id="contenu" tabIndex={-1}>
        <header className="phead night">
          <div className="ngrid" aria-hidden="true" />
          <div className="wrap phead-in stag">
            <span className="chip"><span className="live-dot" aria-hidden="true" />Phase de test ouverte</span>
            <h1 className="h1">Gratuit pendant la <em>phase de test.</em></h1>
            <p className="lead">Pendant la phase de test, tu as tout le plan Max sans payer et sans carte bancaire. Ces tarifs s&apos;appliqueront au lancement, et un email te préviendra avant.</p>
          </div>
        </header>

        <section className="plans-sec">
          <div className="wrap">
            <div className="plans" data-reveal="kids">
              <div className="plan" data-spot style={vi(0)}>
                <div className="plan-name">Pro</div>
                <div className="plan-price">19&nbsp;€<small>/mois</small></div>
                <p className="plan-desc">Les 14 détecteurs essentiels, revenge sizing compris, avec une alerte dès le premier écart.</p>
                <ul className="plan-f">
                  {PRO.map((f, i) => <li key={f} style={vi(i)}><Check /><span>{f}</span></li>)}
                </ul>
                <a href={pro.href} onClick={guard} className="btn btn-o">{pro.label}</a>
              </div>

              <div className="plan plan-max" data-spot style={vi(1)}>
                <i className="plan-top" aria-hidden="true" />
                <span className="plan-pop">Recommandé</span>
                <div className="plan-name">Max</div>
                <div className="plan-price">29&nbsp;€<small>/mois</small></div>
                <p className="plan-desc">Les 23 détecteurs, le mode prop firm, les débriefs IA et un rapport chaque semaine.</p>
                <ul className="plan-f">
                  <li className="dim" style={vi(0)}><Check /><span>Tout le plan Pro, plus&nbsp;:</span></li>
                  {MAX.map((f, i) => <li key={f} style={vi(i + 1)}><Check /><span>{f}</span></li>)}
                </ul>
                <a href={max.href} onClick={guard} className="btn btn-p">{max.label}</a>
              </div>
            </div>

            {needsConsent && (
              <div className="price-consent">
                <label className="consent">
                  <input type="checkbox" checked={accepted} onChange={e => { setAccepted(e.target.checked); if (e.target.checked) setConsentMsg(false) }} />
                  <span>J’accepte les <a href="/cgv" target="_blank" rel="noopener">CGV</a> et je demande l’accès au service dès maintenant, pendant le délai de rétractation de 14 jours. Rien n’est prélevé pendant les 7 jours d’essai.</span>
                </label>
                {consentMsg && <div className="msg msg-err" role="alert">Coche la case pour accepter les CGV avant de choisir un plan.</div>}
              </div>
            )}

            <p className="price-note" data-reveal>
              Prix TTC par mois, sans engagement, TVA non applicable (art. 293 B du CGI). Conditions dans les <a href="/cgv">CGV</a>. Une question sur les plans&nbsp;? Écris-nous à <a href="mailto:contact@getcaldra.com">contact@getcaldra.com</a>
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
                    <th scope="col">Pro<small>19&nbsp;€/mois</small></th>
                    <th scope="col">Max<small>29&nbsp;€/mois</small></th>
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

        <div className="wrap"><div className="rule" /></div>

        <section className="sec" aria-labelledby="faq-t">
          <div className="wrap">
            <div className="shead c" data-reveal>
              <span className="chip">Questions</span>
              <h2 className="h2" id="faq-t">Abonnement, essai <em>et résiliation.</em></h2>
            </div>
            <div className="fq" data-reveal>
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}<i aria-hidden="true" /></summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  )
}
