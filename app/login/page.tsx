'use client'

import { useState } from 'react'
import { loginAction, resendConfirmationAction } from './actions'
import { AuthShell } from '@/components/site/SiteKit'

export default function LoginPage() {
  const [error,   setError]   = useState('')
  const [loading, setLoading] = useState(false)
  const [email,   setEmail]   = useState('')
  const [needsConfirm, setNeedsConfirm] = useState(false)
  const [resendState, setResendState]   = useState<'idle' | 'sending' | 'sent'>('idle')

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setNeedsConfirm(false)
    setResendState('idle')
    setLoading(true)
    const fd = new FormData(e.currentTarget)
    const result = await loginAction(fd)
    if (result && 'error' in result) {
      setError(result.error)
      setNeedsConfirm(!!result.needsConfirmation)
      setLoading(false)
    }
  }

  async function handleResend() {
    if (!email) return
    setResendState('sending')
    await resendConfirmationAction(email)
    setResendState('sent')
  }

  return (
    <AuthShell
      aside={{
        title: <>Ta prochaine session, <em>sous surveillance.</em></>,
        text: 'Connecte-toi pour retrouver ton score, tes alertes et le détail de chaque trade.',
      }}
    >
      <h2 className="am-h">Connexion</h2>
      <p className="am-sub">Accède à ton espace Caldra.</p>

      <form className="am-form" onSubmit={handleSubmit}>
        <div className="fld">
          <label htmlFor="email">Email</label>
          <input id="email" className="inp" type="email" name="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="trader@exemple.com" required autoComplete="email" />
        </div>

        <div className="fld">
          <div className="fld-row">
            <label htmlFor="password">Mot de passe</label>
            <a href="/forgot-password">Mot de passe oublié&nbsp;?</a>
          </div>
          <input id="password" className="inp" type="password" name="password" placeholder="••••••••" required autoComplete="current-password" />
        </div>

        {error && <div className="msg msg-err" role="alert">{error}</div>}

        {needsConfirm && (
          resendState === 'sent' ? (
            <div className="msg msg-ok">Email de confirmation renvoyé à {email}. Pense à vérifier tes spams.</div>
          ) : (
            <button type="button" className="btn btn-o" onClick={handleResend} disabled={resendState === 'sending' || !email}>
              {resendState === 'sending' ? 'Envoi…' : "Renvoyer l'email de confirmation"}
            </button>
          )
        )}

        <button className="btn btn-p" type="submit" disabled={loading}>
          {loading ? 'Connexion…' : 'Se connecter'}
        </button>
      </form>

      <p className="am-alt">Pas encore de compte&nbsp;? <a href="/signup">Créer un compte</a></p>
    </AuthShell>
  )
}
