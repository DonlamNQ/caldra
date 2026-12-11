'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { AuthShell, Arrow, Check } from '@/components/site/SiteKit'

export default function ResetPasswordPage() {
  const [password,  setPassword]  = useState('')
  const [confirm,   setConfirm]   = useState('')
  const [loading,   setLoading]   = useState(false)
  const [done,      setDone]      = useState(false)
  const [error,     setError]     = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) { setError('Le mot de passe doit faire au moins 8 caractères.'); return }
    if (password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return }
    setLoading(true)
    const supabase = createClient()
    const { error: err } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (err) {
      setError(err.message ?? 'Une erreur est survenue.')
    } else {
      setDone(true)
      setTimeout(() => { window.location.href = '/dashboard' }, 2000)
    }
  }

  const mismatch = confirm.length > 0 && confirm !== password

  return (
    <AuthShell
      aside={{
        title: <>La discipline ne se force pas. <em>Elle se protège.</em></>,
        text: 'Choisis un nouveau mot de passe, puis retrouve ton tableau de bord.',
      }}
      top={<a href="/login" className="tlink"><Arrow back />Retour à la connexion</a>}
    >
      {done ? (
        <>
          <div className="done-ic"><Check /></div>
          <h2 className="am-h">Mot de passe mis à jour</h2>
          <p className="am-sub">Redirection vers le tableau de bord…</p>
        </>
      ) : (
        <>
          <h2 className="am-h">Nouveau mot de passe</h2>
          <p className="am-sub">Choisis un mot de passe d&apos;au moins 8 caractères.</p>

          <form className="am-form" onSubmit={handleSubmit}>
            <div className="fld">
              <label htmlFor="password">Nouveau mot de passe</label>
              <input id="password" className="inp" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="8 caractères minimum" required autoComplete="new-password" />
            </div>

            <div className="fld">
              <label htmlFor="confirm">Confirmer</label>
              <input id="confirm" className={mismatch ? 'inp bad' : 'inp'} type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Répète ton mot de passe" required autoComplete="new-password" />
              {mismatch && <span className="hint bad">Les mots de passe ne correspondent pas</span>}
            </div>

            {error && <div className="msg msg-err" role="alert">{error}</div>}

            <button className="btn btn-p" type="submit" disabled={loading}>
              {loading ? 'Mise à jour…' : 'Mettre à jour'}
            </button>
          </form>
        </>
      )}
    </AuthShell>
  )
}
