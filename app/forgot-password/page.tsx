'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { AuthShell, Arrow, Check } from '@/components/site/SiteKit'

export default function ForgotPasswordPage() {
  const [email,   setEmail]   = useState('')
  const [loading, setLoading] = useState(false)
  const [sent,    setSent]    = useState(false)
  const [error,   setError]   = useState('')
  const [expired, setExpired] = useState(false)

  // Retour d'un lien de réinitialisation expiré ou déjà utilisé (/auth/callback).
  useEffect(() => { setExpired(new URLSearchParams(window.location.search).get('expired') === '1') }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const supabase = createClient()
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
    })
    setLoading(false)
    if (err) {
      setError(err.status === 429
        ? 'Trop de demandes en peu de temps. Patiente une minute avant de redemander un lien.'
        : 'L’envoi n’a pas abouti. Vérifie ton adresse email et réessaie.')
    } else {
      setSent(true)
    }
  }

  return (
    <AuthShell
      aside={{
        title: <>Mot de passe oublié, <em>ça arrive.</em></>,
        text: "Indique ton email, on t'envoie un lien pour en choisir un nouveau.",
      }}
      top={<a href="/login" className="tlink"><Arrow back />Retour à la connexion</a>}
    >
      {sent ? (
        <>
          <div className="done-ic"><Check /></div>
          <h2 className="am-h">Email envoyé</h2>
          <p className="am-sub">
            Si un compte existe pour <b>{email}</b>, un lien pour choisir un nouveau mot de passe vient de partir. Il reste valable une heure.
          </p>
          <div className="msg msg-info" style={{ marginTop: 24 }}>
            Rien reçu d’ici quelques minutes&nbsp;? Regarde dans les spams, puis vérifie l’orthographe de l’adresse.
          </div>
          <p className="am-alt"><a href="/login">Retour à la connexion</a></p>
        </>
      ) : (
        <>
          <h2 className="am-h">Mot de passe oublié</h2>
          <p className="am-sub">On t&apos;envoie un lien pour le réinitialiser.</p>

          <form className="am-form" onSubmit={handleSubmit}>
            {expired && (
              <div className="msg msg-err" role="alert">
                Ce lien de réinitialisation a expiré ou a déjà servi. Indique ton email pour en recevoir un nouveau.
              </div>
            )}
            <div className="fld">
              <label htmlFor="email">Email</label>
              <input id="email" className="inp" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
            </div>

            {error && <div className="msg msg-err" role="alert">{error}</div>}

            <button className="btn btn-p" type="submit" disabled={loading}>
              {loading ? 'Envoi…' : 'Envoyer le lien'}
            </button>
          </form>

          <p className="am-alt">Tu t&apos;en souviens&nbsp;? <a href="/login">Se connecter</a></p>
        </>
      )}
    </AuthShell>
  )
}
