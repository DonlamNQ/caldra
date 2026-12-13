'use client'

import { useEffect, useState } from 'react'

/* Parcours « Résilier votre contrat » (articles L215-1-1 et D215-1-1 et suivants du
   Code de la consommation) : accessible sans connexion. Connecté, le contrat est
   déjà identifié : récapitulatif puis « Notifier la résiliation ». Sans connexion :
   nom, prénom, email du compte, contrat, récapitulatif, puis notification. */

type Summary =
  | { state: 'anonymous' }
  | { state: 'none'; email?: string }
  | { state: 'live' | 'scheduled'; email?: string; planName: string; amount: string; status: string; endsAt: string | null }

const frDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }) : null

const FLOW_CSS = `
.rs-card{margin-top:18px;padding:22px;border:1px solid var(--line-2);border-radius:14px;background:var(--card)}
.rs-card .am-form{margin-top:4px}
.rs-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.rs-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
.rs-actions .btn{width:auto}
.rs-dl{display:grid;grid-template-columns:auto 1fr;gap:8px 18px;margin-top:4px;font-size:15px}
.rs-dl dt{color:var(--steel)}
.rs-dl dd{color:#fff}
@media (max-width:560px){.rs-two{grid-template-columns:1fr}.rs-actions .btn{width:100%}}
`

export default function ResiliationFlow() {
  const [sum, setSum] = useState<Summary | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState<string | null>(null)

  // Formulaire sans connexion
  const [step, setStep] = useState<'form' | 'recap'>('form')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [contract, setContract] = useState('pro')

  useEffect(() => {
    fetch('/api/billing/cancel', { cache: 'no-store' })
      .then(async r => {
        if (r.status === 401) return setSum({ state: 'anonymous' })
        const d = await r.json().catch(() => null)
        if (!r.ok || !d?.state) { setErr(d?.error || 'Abonnement indisponible pour le moment.'); return setSum({ state: 'anonymous' }) }
        setSum(d)
      })
      .catch(() => setSum({ state: 'anonymous' }))
  }, [])

  async function notifyConnected() {
    setBusy(true); setErr('')
    try {
      const r = await fetch('/api/billing/cancel', { method: 'POST' })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(d.error || 'La résiliation n’a pas pu être enregistrée. Réessaie dans un instant.'); return }
      const end = frDate(d.endsAt)
      setDone(d.immediate
        ? `Résiliation enregistrée : ton abonnement est arrêté dès maintenant, sans autre prélèvement. Une confirmation est envoyée à ${d.email}.`
        : `Résiliation enregistrée. Ton abonnement reste actif jusqu’au ${end ?? 'terme de la période en cours'}, puis s’arrête sans autre prélèvement. Une confirmation est envoyée à ${d.email}.`)
    } catch {
      setErr('La résiliation n’a pas pu être enregistrée. Réessaie dans un instant.')
    } finally { setBusy(false) }
  }

  function toRecap(e: React.FormEvent) {
    e.preventDefault(); setErr('')
    if (!firstName.trim() || !lastName.trim()) return setErr('Indique ton prénom et ton nom.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setErr('Adresse email invalide.')
    setStep('recap')
  }

  async function notifyForm() {
    setBusy(true); setErr('')
    try {
      const r = await fetch('/api/billing/cancel-request', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), contract }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(d.error || 'La demande n’a pas pu être envoyée. Réessaie dans un instant.'); return }
      setDone(`Demande de résiliation envoyée le ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}. Si un abonnement en cours est lié à ${email.trim()}, il est résilié et une confirmation est envoyée à cette adresse, avec la date de fin. Sinon, le support te répond à cette adresse sous 2 jours ouvrés.`)
    } catch {
      setErr('La demande n’a pas pu être envoyée. Réessaie, ou écris à contact@getcaldra.com.')
    } finally { setBusy(false) }
  }

  const css = <style dangerouslySetInnerHTML={{ __html: FLOW_CSS }} />

  if (done) return <>{css}<div className="msg msg-ok" role="status" style={{ marginTop: 18 }}>{done}</div></>
  if (!sum) return <>{css}<p>Chargement…</p></>

  if (sum.state === 'live' || sum.state === 'scheduled') {
    const end = frDate(sum.endsAt)
    const trial = sum.status === 'trialing'
    return (
      <>
        {css}
        <div className="rs-card">
          <dl className="rs-dl">
            <dt>Contrat</dt><dd>Abonnement Caldra {sum.planName}</dd>
            <dt>Prix</dt><dd>{sum.amount} par mois</dd>
            <dt>Compte</dt><dd>{sum.email}</dd>
            <dt>{trial ? 'Fin de l’essai' : 'Fin de la période payée'}</dt><dd>{end ?? 'non disponible'}</dd>
          </dl>
          {sum.state === 'scheduled' ? (
            <div className="msg msg-info" style={{ marginTop: 18 }}>Cet abonnement est déjà résilié. Il reste actif jusqu’au {end ?? 'terme de la période en cours'}, sans autre prélèvement.</div>
          ) : (
            <>
              <p>{trial
                ? `En résiliant maintenant, ton essai continue jusqu’au ${end ?? 'terme prévu'} et aucun prélèvement n’aura lieu.`
                : `En résiliant maintenant, ton accès reste ouvert jusqu’au ${end ?? 'terme de la période payée'}, puis l’abonnement s’arrête sans autre prélèvement. Tes données restent disponibles tant que ton compte existe.`}</p>
              {err && <div className="msg msg-err" role="alert" style={{ marginTop: 14 }}>{err}</div>}
              <div className="rs-actions">
                <button className="btn btn-p" onClick={notifyConnected} disabled={busy}>{busy ? 'Envoi…' : 'Notifier la résiliation'}</button>
                <a className="btn btn-o" href="/dashboard">Garder mon abonnement</a>
              </div>
            </>
          )}
        </div>
        <DataTools />
      </>
    )
  }

  if (sum.state === 'none') {
    return (
      <>
        {css}
        <div className="msg msg-info" style={{ marginTop: 18 }}>Aucun abonnement en cours n’est lié au compte {sum.email}. Si tu as souscrit avec une autre adresse, déconnecte-toi puis remplis le formulaire de cette page, ou écris à contact@getcaldra.com.</div>
        <DataTools />
      </>
    )
  }

  // Sans connexion
  return (
    <>
      {css}
      <p>Tu as un compte&nbsp;? <a href="/login?next=/resiliation">Connecte-toi</a> : ton contrat s’affiche et la résiliation se fait en un clic. Sinon, remplis ce formulaire.</p>
      <div className="rs-card">
        {step === 'form' ? (
          <form className="am-form" onSubmit={toRecap} noValidate>
            <div className="rs-two">
              <div className="fld">
                <label htmlFor="rs-first">Prénom</label>
                <input id="rs-first" className="inp" value={firstName} onChange={e => setFirstName(e.target.value)} autoComplete="given-name" maxLength={80} required />
              </div>
              <div className="fld">
                <label htmlFor="rs-last">Nom</label>
                <input id="rs-last" className="inp" value={lastName} onChange={e => setLastName(e.target.value)} autoComplete="family-name" maxLength={80} required />
              </div>
            </div>
            <div className="fld">
              <label htmlFor="rs-email">Email du compte Caldra</label>
              <input id="rs-email" className="inp" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" maxLength={254} required />
            </div>
            <div className="fld">
              <label htmlFor="rs-contract">Contrat</label>
              <select id="rs-contract" className="inp" value={contract} onChange={e => setContract(e.target.value)}>
                <option value="pro">Abonnement Pro</option>
                <option value="max">Abonnement Max</option>
                <option value="inconnu">Je ne sais pas</option>
              </select>
            </div>
            {err && <div className="msg msg-err" role="alert">{err}</div>}
            <div className="rs-actions" style={{ marginTop: 4 }}>
              <button className="btn btn-p" type="submit">Continuer</button>
            </div>
          </form>
        ) : (
          <>
            <dl className="rs-dl">
              <dt>Nom</dt><dd>{firstName.trim()} {lastName.trim()}</dd>
              <dt>Compte</dt><dd>{email.trim()}</dd>
              <dt>Contrat</dt><dd>{contract === 'pro' ? 'Abonnement Pro' : contract === 'max' ? 'Abonnement Max' : 'Abonnement Caldra'}</dd>
            </dl>
            <p>La résiliation prend effet à la fin de la période déjà payée, ou à la fin de l’essai gratuit, sans autre prélèvement. La confirmation est envoyée à l’adresse du compte.</p>
            {err && <div className="msg msg-err" role="alert" style={{ marginTop: 14 }}>{err}</div>}
            <div className="rs-actions">
              <button className="btn btn-p" onClick={notifyForm} disabled={busy}>{busy ? 'Envoi…' : 'Notifier la résiliation'}</button>
              <button className="btn btn-o" onClick={() => setStep('form')} disabled={busy}>Modifier</button>
            </div>
          </>
        )}
      </div>
    </>
  )
}

/* Données du compte : export et suppression restent accessibles ici même sans
   abonnement en cours (le tableau de bord est réservé aux abonnés). */
function DataTools() {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function del() {
    if (!window.confirm('Supprimer définitivement ton compte ? Tes trades, alertes, règles et connexions sont effacés, et ton abonnement éventuel est résilié sans nouveau prélèvement. Cette action est irréversible.')) return
    setBusy(true); setErr('')
    try {
      const r = await fetch('/api/account/delete', { method: 'DELETE' })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(d.error || 'La suppression a échoué. Réessaie, ou écris à contact@getcaldra.com.'); return }
      window.location.href = '/'
    } catch {
      setErr('La suppression a échoué. Réessaie, ou écris à contact@getcaldra.com.')
    } finally { setBusy(false) }
  }
  return (
    <>
      <h2>Tes données</h2>
      <p>Tu peux télécharger toutes tes données à tout moment, ou supprimer ton compte : l’effacement est immédiat et résilie aussi l’abonnement.</p>
      {err && <div className="msg msg-err" role="alert" style={{ marginTop: 14 }}>{err}</div>}
      <div className="rs-actions">
        <a className="btn btn-o" href="/api/account/export">Exporter mes données</a>
        <button className="btn btn-o" onClick={del} disabled={busy}>{busy ? 'Suppression…' : 'Supprimer mon compte'}</button>
      </div>
    </>
  )
}
