'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { AuthShell, Arrow, Check } from '@/components/site/SiteKit'

const COUNTRIES = ['France', 'Belgique', 'Suisse', 'Luxembourg', 'Monaco', 'Canada', 'Maroc', 'Tunisie', 'Algérie', 'Autre']

/** `alpha` : phase de test en accès libre (ALPHA_OPEN, lu côté serveur dans page.tsx). */
export default function SignupForm({ alpha = true }: { alpha?: boolean }) {
  const [firstName, setFirstName] = useState('')
  const [lastName,  setLastName]  = useState('')
  const [phone,     setPhone]     = useState('')
  const [address,   setAddress]   = useState('')
  const [postal,    setPostal]    = useState('')
  const [city,      setCity]      = useState('')
  const [country,   setCountry]   = useState('France')
  const [email,     setEmail]     = useState('')
  const [password,  setPassword]  = useState('')
  const [confirm,   setConfirm]   = useState('')
  const [error,     setError]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [sent,      setSent]      = useState(false)

  const strength = password.length === 0 ? 0 : password.length < 8 ? 1 : password.length < 12 ? 2 : 3
  const strengthLabel = ['', 'Trop court', 'Correct', 'Fort']
  const strengthColor = ['', 'var(--err)', 'var(--violet)', 'var(--mint)']
  const mismatch = confirm.length > 0 && confirm !== password

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!firstName.trim()) { setError('Le prénom est requis.'); return }
    if (!address.trim()) { setError("L'adresse est requise."); return }
    if (!postal.trim()) { setError('Le code postal est requis.'); return }
    if (!city.trim()) { setError('La ville est requise.'); return }
    if (password.length < 8) { setError('Le mot de passe doit contenir au moins 8 caractères.'); return }
    if (password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return }

    setLoading(true)
    // Plan choisi sur la page Tarifs (/signup?plan=pro|max). Mémorisé en
    // métadonnée pour que le checkout (et le gate après confirmation email)
    // sache quel abonnement démarrer. Défaut : pro.
    const rawPlan = new URLSearchParams(window.location.search).get('plan')
    const plan = rawPlan === 'max' || rawPlan === 'sentinel' ? 'max' : 'pro'

    const supabase = createClient()
    const { data, error: authError } = await supabase.auth.signUp({
      email, password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: {
          first_name: firstName.trim(), last_name: lastName.trim(),
          phone: phone.trim(), full_name: `${firstName.trim()} ${lastName.trim()}`.trim(),
          address: address.trim(), postal_code: postal.trim(), city: city.trim(), country,
          plan,
        },
      },
    })

    if (authError) { setError(authError.message); setLoading(false); return }
    // Session immédiate (confirmation email désactivée) → direct au checkout CB.
    // Sinon, l'utilisateur confirme par email puis le gate l'enverra au checkout.
    if (data.session) { window.location.href = `/api/billing/checkout?plan=${plan}`; return }
    setSent(true); setLoading(false)
  }

  const aside = {
    title: <>Caldra t&apos;arrête pendant le trade, <em>pas le lendemain.</em></>,
    points: [
      'Connexion en lecture seule, aucun ordre passé',
      "Jusqu'à 23 détecteurs comportementaux",
      alpha ? 'Gratuit pendant la phase de test, sans carte bancaire' : 'Essai gratuit de 7 jours',
    ],
  }
  const toLogin = <span className="am-top-q">Déjà un compte&nbsp;? <a href="/login" className="tlink">Se connecter <Arrow /></a></span>

  if (sent) {
    return (
      <AuthShell aside={aside} top={toLogin}>
        <div className="done-ic"><Check /></div>
        <h2 className="am-h">{firstName ? `Bienvenue, ${firstName}.` : 'Bienvenue sur Caldra.'}</h2>
        <p className="am-sub">
          Un email de confirmation vient d&apos;être envoyé à <b>{email}</b>. Clique sur le lien pour activer ton compte
          {alpha
            ? ". L'accès est gratuit pendant la phase de test, sans carte bancaire."
            : ', puis enregistre ta carte pour démarrer ton essai gratuit de 7 jours.'}
        </p>
        <div className="msg msg-ok" style={{ marginTop: 24 }}>
          Pense à vérifier tes spams si tu ne le vois pas d&apos;ici quelques minutes. Caldra surveillera ensuite chaque trade en temps réel, dès la première connexion de ta plateforme.
        </div>
        <p className="am-alt"><a href="/login">Retour à la connexion</a></p>
      </AuthShell>
    )
  }

  return (
    <AuthShell aside={aside} top={toLogin}>
      <h2 className="am-h">Créer un compte</h2>
      <p className="am-sub">{alpha ? 'Accès gratuit pendant la phase de test, sans carte bancaire.' : 'Ton essai gratuit de 7 jours commence ici.'}</p>

      <form className="am-form" onSubmit={handleSubmit}>
        <div className="grid2">
          <div className="fld">
            <label htmlFor="first">Prénom</label>
            <input id="first" className="inp" type="text" value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Jean" required autoComplete="given-name" />
          </div>
          <div className="fld">
            <label htmlFor="last">Nom <small>(optionnel)</small></label>
            <input id="last" className="inp" type="text" value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Dupont" autoComplete="family-name" />
          </div>
        </div>

        <div className="fld">
          <label htmlFor="email">Email</label>
          <input id="email" className="inp" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="trader@exemple.com" required autoComplete="email" />
        </div>

        <div className="fld">
          <label htmlFor="phone">Téléphone <small>(optionnel)</small></label>
          <input id="phone" className="inp" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+33 6 00 00 00 00" autoComplete="tel" />
        </div>

        <div className="fld">
          <label htmlFor="address">Adresse</label>
          <input id="address" className="inp" type="text" value={address} onChange={e => setAddress(e.target.value)} placeholder="12 rue de la Bourse" required autoComplete="street-address" />
        </div>

        <div className="grid-cp">
          <div className="fld">
            <label htmlFor="postal">Code postal</label>
            <input id="postal" className="inp" type="text" value={postal} onChange={e => setPostal(e.target.value)} placeholder="75002" required autoComplete="postal-code" />
          </div>
          <div className="fld">
            <label htmlFor="city">Ville</label>
            <input id="city" className="inp" type="text" value={city} onChange={e => setCity(e.target.value)} placeholder="Paris" required autoComplete="address-level2" />
          </div>
        </div>

        <div className="fld">
          <label htmlFor="country">Pays</label>
          <select id="country" className="inp" value={country} onChange={e => setCountry(e.target.value)} autoComplete="country-name">
            {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="fld">
          <label htmlFor="password">Mot de passe</label>
          <input id="password" className="inp" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="8 caractères minimum" required autoComplete="new-password" />
          {password.length > 0 && (
            <div className="meter">
              <div className="meter-b"><i style={{ width: `${(strength / 3) * 100}%`, background: strengthColor[strength] }} /></div>
              <span style={{ color: strengthColor[strength] }}>{strengthLabel[strength]}</span>
            </div>
          )}
        </div>

        <div className="fld">
          <label htmlFor="confirm">Confirmer le mot de passe</label>
          <input id="confirm" className={mismatch ? 'inp bad' : 'inp'} type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Répète ton mot de passe" required autoComplete="new-password" />
          {mismatch && <span className="hint bad">Les mots de passe ne correspondent pas</span>}
        </div>

        {error && <div className="msg msg-err" role="alert">{error}</div>}

        <button className="btn btn-p" type="submit" disabled={loading}>
          {loading ? 'Création…' : 'Créer mon compte'}
        </button>

        <p className="am-legal">
          En créant un compte, tu acceptes nos <a href="/mentions-legales">CGU</a> et notre <a href="/confidentialite">politique de confidentialité</a>.
        </p>
      </form>

      <p className="am-alt">Déjà un compte&nbsp;? <a href="/login">Se connecter</a></p>
    </AuthShell>
  )
}
