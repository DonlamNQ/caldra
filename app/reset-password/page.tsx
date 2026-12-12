'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { AuthShell, Arrow, Check } from '@/components/site/SiteKit'

export default function ResetPasswordPage() {
  const [password,  setPassword]  = useState('')
  const [confirm,   setConfirm]   = useState('')
  const [loading,   setLoading]   = useState(false)
  const [done,      setDone]      = useState(false)
  const [error,     setError]     = useState('')
  const [noSession, setNoSession] = useState(false)

  // Arrivée sans session (lien expiré, ou page ouverte directement) : on le dit tout de
  // suite au lieu d'échouer à l'enregistrement.
  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setNoSession(!data.user)).catch(() => {})
  }, [])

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
      const m = (err.message || '').toLowerCase()
      setError(m.includes('different from the old')
        ? 'Choisis un mot de passe différent de l’ancien.'
        : m.includes('session') || err.status === 401
        ? 'Ta session de réinitialisation a expiré. Redemande un lien depuis « Mot de passe oublié ».'
        : m.includes('weak') || m.includes('at least')
        ? 'Ce mot de passe est trop faible : allonge-le ou mélange lettres, chiffres et symboles.'
        : 'La mise à jour n’a pas abouti. Réessaie dans un instant.')
    } else {
      setDone(true)
      setTimeout(() => { window.location.href = '/dashboard' }, 2000)
    }
  }

  const mismatch = confirm.length > 0 && confirm !== password

  return (
    <AuthShell
      aside={{
        title: <>Encore une étape <em>et tu retrouves ton tableau de bord.</em></>,
        text: 'Tes règles, tes alertes et ton historique sont toujours là.',
      }}
      top={<a href="/login" className="tlink"><Arrow back />Retour à la connexion</a>}
    >
      {done ? (
        <>
          <div className="done-ic"><Check /></div>
          <h2 className="am-h">Mot de passe mis à jour</h2>
          <p className="am-sub">C’est enregistré. Ouverture de ton tableau de bord…</p>
        </>
      ) : noSession ? (
        <>
          <h2 className="am-h">Lien expiré</h2>
          <p className="am-sub">Ce lien de réinitialisation n’est plus valable : il a expiré ou il a déjà servi. Un nouveau lien prend dix secondes.</p>
          <div className="am-form">
            <a className="btn btn-p" href="/forgot-password">Recevoir un nouveau lien</a>
          </div>
          <p className="am-alt"><a href="/login">Retour à la connexion</a></p>
        </>
      ) : (
        <>
          <h2 className="am-h">Nouveau mot de passe</h2>
          <p className="am-sub">Choisis un mot de passe d&apos;au moins 8 caractères.</p>

          <form className="am-form" onSubmit={handleSubmit}>
            <div className="fld">
              <label htmlFor="password">Nouveau mot de passe</label>
              <input id="password" className="inp" type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="new-password" />
            </div>

            <div className="fld">
              <label htmlFor="confirm">Confirmer</label>
              <input id="confirm" className={mismatch ? 'inp bad' : 'inp'} type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required autoComplete="new-password" />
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
