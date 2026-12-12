'use client'

import { useEffect, useState } from 'react'
import { loginAction, resendConfirmationAction } from './actions'
import { createClient } from '@/lib/supabase/client'
import { AuthShell } from '@/components/site/SiteKit'

type Notice = { tone: 'ok' | 'err' | 'info'; text: string; resend?: boolean }

// Messages au retour d'un lien d'email (/auth/callback, /auth/confirm) ou d'une redirection.
function noticeFromQuery(q: URLSearchParams): Notice | null {
  if (q.get('confirmed') === '1') {
    return { tone: 'ok', text: 'Ton adresse email est confirmée. Connecte-toi pour ouvrir ton espace : la configuration de ton compte démarre juste après.' }
  }
  const err = q.get('error')
  if (!err) return null
  if (err === 'otp_expired' || err === 'access_denied') {
    return { tone: 'err', resend: true, text: 'Ce lien a expiré ou a déjà servi. Si ton adresse est déjà confirmée, connecte-toi simplement. Sinon, saisis ton email ci-dessous pour recevoir un nouveau lien.' }
  }
  return { tone: 'err', text: 'Le lien n’a pas pu ouvrir ta session. Connecte-toi avec ton email et ton mot de passe.' }
}

export default function LoginPage() {
  const [error,   setError]   = useState('')
  const [loading, setLoading] = useState(false)
  const [email,   setEmail]   = useState('')
  const [next,    setNext]    = useState('')
  const [notice,  setNotice]  = useState<Notice | null>(null)
  const [signedAs, setSignedAs] = useState<string | null>(null)
  const [needsConfirm, setNeedsConfirm] = useState(false)
  const [resendState, setResendState]   = useState<'idle' | 'sending' | 'sent'>('idle')

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const n = noticeFromQuery(q)
    setNotice(n)
    if (n?.resend) setNeedsConfirm(true)
    setNext(q.get('next') ?? '')
    // Session déjà ouverte dans ce navigateur : on le dit, plutôt que de laisser croire
    // qu'il faut se reconnecter (le formulaire reste disponible pour changer de compte).
    createClient().auth.getSession().then(({ data }) => setSignedAs(data.session?.user?.email ?? null)).catch(() => {})
  }, [])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError('')
    setNotice(null)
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
    const res = await resendConfirmationAction(email)
    if (!res.ok && res.error) { setError(res.error); setResendState('idle'); return }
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

      {signedAs && !notice && (
        <div className="msg msg-info" style={{ marginTop: 24 }}>
          Tu es déjà connecté avec <b>{signedAs}</b>. <a href="/dashboard">Ouvrir mon espace</a>
        </div>
      )}

      <form className="am-form" onSubmit={handleSubmit}>
        {notice && <div className={`msg msg-${notice.tone}`} role={notice.tone === 'err' ? 'alert' : 'status'}>{notice.text}</div>}

        <input type="hidden" name="next" value={next} />

        <div className="fld">
          <label htmlFor="email">Email</label>
          <input id="email" className="inp" type="email" name="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
        </div>

        <div className="fld">
          <div className="fld-row">
            <label htmlFor="password">Mot de passe</label>
            <a href="/forgot-password">Mot de passe oublié&nbsp;?</a>
          </div>
          <input id="password" className="inp" type="password" name="password" required autoComplete="current-password" />
        </div>

        {error && <div className="msg msg-err" role="alert">{error}</div>}

        {needsConfirm && (
          resendState === 'sent' ? (
            <div className="msg msg-ok" role="status">Nouveau lien envoyé à <b>{email}</b>. Il arrive en général en moins d’une minute ; pense à regarder dans les spams.</div>
          ) : (
            <button type="button" className="btn btn-o" onClick={handleResend} disabled={resendState === 'sending' || !email}>
              {resendState === 'sending' ? 'Envoi…' : !email ? 'Saisis ton email pour recevoir un nouveau lien' : 'Recevoir un nouveau lien de confirmation'}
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
