'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { AuthShell, Arrow, Check } from '@/components/site/SiteKit'
import { resendConfirmationAction } from '../login/actions'
import { LEGAL } from '@/lib/legal'

/** Erreurs Supabase traduites (les messages bruts sont en anglais). */
function signupError(err: { message?: string; status?: number; code?: string }): string {
  const m = (err.message || '').toLowerCase()
  if (err.code === 'user_already_exists' || m.includes('already registered')) {
    return 'Un compte existe déjà avec cette adresse. Connecte-toi, ou passe par « Mot de passe oublié » si besoin.'
  }
  if (err.status === 429 || m.includes('rate limit')) {
    return 'Trop d’inscriptions en peu de temps depuis cette connexion. Patiente quelques minutes avant de réessayer.'
  }
  if (m.includes('invalid') && m.includes('email')) return 'Cette adresse email n’est pas valide.'
  if (m.includes('password')) return 'Ce mot de passe est refusé : choisis-en un plus long, avec lettres et chiffres.'
  return 'L’inscription n’a pas abouti. Réessaie dans un instant ; si ça persiste, écris-nous à contact@getcaldra.com.'
}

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
  const [resend,    setResend]    = useState<'idle' | 'sending' | 'sent' | 'wait'>('idle')
  const [accepted,  setAccepted]  = useState(false)

  const strength = password.length === 0 ? 0 : password.length < 8 ? 1 : password.length < 12 ? 2 : 3
  const strengthLabel = ['', 'Trop court', 'Correct', 'Fort']
  const strengthColor = ['', 'var(--err)', 'var(--violet)', 'var(--mint)']
  const mismatch = confirm.length > 0 && confirm !== password

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!firstName.trim()) { setError('Le prénom est requis.'); return }
    if (password.length < 8) { setError('Le mot de passe doit contenir au moins 8 caractères.'); return }
    if (password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return }
    if (!accepted) { setError(alpha ? 'Coche la case pour accepter les conditions.' : 'Coche la case pour accepter les conditions et démarrer l’essai.'); return }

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
          // Preuve d'acceptation (CGU, confidentialité, majorité ; CGV et accès
          // immédiat pendant le délai de rétractation hors phase de test).
          terms_accepted_at: new Date().toISOString(),
          terms_version: LEGAL.termsVersion,
          adult_confirmed: true,
          ...(alpha ? {} : { immediate_start_requested: true }),
        },
      },
    })

    if (authError) { setError(signupError(authError)); setLoading(false); return }
    // Adresse déjà inscrite et confirmée : Supabase répond « succès » sans envoyer d'email
    // (pour ne pas révéler les comptes existants) ; on évite d'attendre un email qui ne viendra pas.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setError(signupError({ code: 'user_already_exists' })); setLoading(false); return
    }
    // Session immédiate (confirmation email désactivée) : onboarding en phase de test,
    // checkout CB sinon. Cas normal : confirmation par email, puis /auth/callback.
    if (data.session) { window.location.href = alpha ? '/onboarding' : `/api/billing/checkout?plan=${plan}`; return }
    setSent(true); setLoading(false)
  }

  async function handleResend() {
    setResend('sending')
    const res = await resendConfirmationAction(email)
    setResend(res.ok ? 'sent' : 'wait')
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
          Dernière étape : confirme ton adresse. Le lien vient de partir à <b>{email}</b>
          {alpha
            ? ". Un clic, et la configuration de ton compte démarre (deux minutes, gratuit pendant la phase de test)."
            : ', puis enregistre ta carte pour démarrer ton essai gratuit de 7 jours.'}
        </p>
        <div className="msg msg-info" style={{ marginTop: 24 }}>
          Le lien s’ouvre sur n’importe quel appareil, téléphone compris. Rien reçu d’ici quelques minutes&nbsp;? Regarde dans les spams ou l’onglet Promotions.
        </div>
        <div className="am-form" style={{ marginTop: 20 }}>
          {resend === 'sent' ? (
            <div className="msg msg-ok" role="status">Nouveau lien envoyé à <b>{email}</b>.</div>
          ) : resend === 'wait' ? (
            <div className="msg msg-err" role="alert">Trop de demandes en peu de temps. Patiente quelques minutes avant de redemander un lien.</div>
          ) : (
            <button type="button" className="btn btn-o" onClick={handleResend} disabled={resend === 'sending'}>
              {resend === 'sending' ? 'Envoi…' : 'Renvoyer le lien'}
            </button>
          )}
        </div>
        <p className="am-alt">Mauvaise adresse&nbsp;? <a href="/signup" onClick={e => { e.preventDefault(); setSent(false); setResend('idle') }}>Corriger l’email</a></p>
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
            <input id="first" className="inp" type="text" value={firstName} onChange={e => setFirstName(e.target.value)} required autoComplete="given-name" />
          </div>
          <div className="fld">
            <label htmlFor="last">Nom <small>(optionnel)</small></label>
            <input id="last" className="inp" type="text" value={lastName} onChange={e => setLastName(e.target.value)} autoComplete="family-name" />
          </div>
        </div>

        <div className="fld">
          <label htmlFor="email">Email</label>
          <input id="email" className="inp" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
        </div>

        <div className="fld">
          <label htmlFor="phone">Téléphone <small>(optionnel)</small></label>
          <input id="phone" className="inp" type="tel" value={phone} onChange={e => setPhone(e.target.value)} autoComplete="tel" />
        </div>

        <div className="fld">
          <label htmlFor="address">Adresse <small>(optionnel)</small></label>
          <input id="address" className="inp" type="text" value={address} onChange={e => setAddress(e.target.value)} autoComplete="street-address" />
        </div>

        <div className="grid-cp">
          <div className="fld">
            <label htmlFor="postal">Code postal <small>(optionnel)</small></label>
            <input id="postal" className="inp" type="text" value={postal} onChange={e => setPostal(e.target.value)} autoComplete="postal-code" />
          </div>
          <div className="fld">
            <label htmlFor="city">Ville <small>(optionnel)</small></label>
            <input id="city" className="inp" type="text" value={city} onChange={e => setCity(e.target.value)} autoComplete="address-level2" />
          </div>
        </div>

        <div className="fld">
          <label htmlFor="country">Pays</label>
          <select id="country" className="inp" value={country} onChange={e => setCountry(e.target.value)} autoComplete="country-name">
            {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="fld">
          <label htmlFor="password">Mot de passe <span style={{ opacity: .55, fontWeight: 400 }}>(8 caractères minimum)</span></label>
          <input id="password" className="inp" type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="new-password" />
          {password.length > 0 && (
            <div className="meter">
              <div className="meter-b"><i style={{ width: `${(strength / 3) * 100}%`, background: strengthColor[strength] }} /></div>
              <span style={{ color: strengthColor[strength] }}>{strengthLabel[strength]}</span>
            </div>
          )}
        </div>

        <div className="fld">
          <label htmlFor="confirm">Confirmer le mot de passe</label>
          <input id="confirm" className={mismatch ? 'inp bad' : 'inp'} type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required autoComplete="new-password" />
          {mismatch && <span className="hint bad">Les mots de passe ne correspondent pas</span>}
        </div>

        <label className="consent">
          <input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} required />
          {alpha ? (
            <span>J’ai 18 ans ou plus et j’accepte les <a href="/cgu" target="_blank" rel="noopener">CGU</a> et la <a href="/confidentialite" target="_blank" rel="noopener">politique de confidentialité</a>.</span>
          ) : (
            <span>J’ai 18 ans ou plus, j’accepte les <a href="/cgu" target="_blank" rel="noopener">CGU</a>, les <a href="/cgv" target="_blank" rel="noopener">CGV</a> et la <a href="/confidentialite" target="_blank" rel="noopener">politique de confidentialité</a>, et je demande l’accès au service dès maintenant, pendant le délai de rétractation de 14 jours.</span>
          )}
        </label>

        {error && <div className="msg msg-err" role="alert">{error}</div>}

        <button className="btn btn-p" type="submit" disabled={loading}>
          {loading ? 'Création…' : 'Créer mon compte'}
        </button>

        <p className="am-legal">
          Caldra ne fournit aucun conseil en investissement. Le trading avec effet de levier comporte un risque élevé de perte en capital.
        </p>
      </form>

      <p className="am-alt">Déjà un compte&nbsp;? <a href="/login">Se connecter</a></p>
    </AuthShell>
  )
}
