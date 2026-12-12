'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ConnectShell, Trust, P } from '../ConnectShell'

export default function ConnectIbkr() {
  const router = useRouter()
  const [token, setToken] = useState('')
  const [queryId, setQueryId] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    if (saving) return
    setErr(null)
    const t = token.replace(/\s/g, ''), q = queryId.replace(/\s/g, '')
    if (!t || !q) { setErr('Renseigne le token et l\'ID de requête.'); return }
    // Mêmes formats que ceux vérifiés par /api/ibkr/connect.
    if (!/^[0-9]{6,40}$/.test(t)) { setErr('Le token Flex est une longue suite de chiffres. Vérifie que tu as collé le token, pas l\'ID de requête.'); return }
    if (!/^[0-9]{4,15}$/.test(q)) { setErr('L\'ID de requête est un nombre court (ex. 987654).'); return }
    setSaving(true)
    try {
      const r = await fetch('/api/ibkr/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: t, queryId: q }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(j.error || "La connexion n'a pas abouti. Vérifie les informations saisies et réessaie."); setSaving(false); return }
      router.push('/dashboard?ibkr=connected')
    } catch {
      setErr('Connexion internet indisponible. Vérifie ton réseau et réessaie.')
      setSaving(false)
    }
  }

  return (
    <ConnectShell
      logo="IBKR"
      kicker="Interactive Brokers"
      title="Connecte Interactive Brokers"
      sub={<>Par le Flex Web Service d'IBKR : gratuit, rien à installer, <b>en lecture seule</b>. Compte environ cinq minutes la première fois.</>}
    >
      <div className="cn-card">
        <p className="cn-card-h">Dans ton espace IBKR</p>
        <ol className="cn-steps">
          <li><span>Ouvre <b>Paramètres</b> puis <b>Flex Web Service</b>, et active le service.</span></li>
          <li><span>Crée une requête Flex de type <b>Trade Confirmation</b> qui inclut tes exécutions.</span></li>
          <li><span>Note l'<b>ID de requête</b> qui s'affiche, puis génère un <b>token Flex</b>.</span></li>
          <li><span>Colle les deux ci-dessous.</span></li>
        </ol>
      </div>

      <form className="cn-card" onSubmit={submit} noValidate>
        <div className="cn-field">
          <label htmlFor="ib-token">Token Flex</label>
          <input id="ib-token" className="cn-input" value={token} onChange={e => setToken(e.target.value)} inputMode="numeric" autoComplete="off" />
          <small>La longue suite de chiffres générée par le Flex Web Service.</small>
        </div>
        <div className="cn-field">
          <label htmlFor="ib-query">ID de requête</label>
          <input id="ib-query" className="cn-input" value={queryId} onChange={e => setQueryId(e.target.value)} inputMode="numeric" autoComplete="off" />
          <small>Le numéro de ta requête Trade Confirmation (Query ID).</small>
        </div>

        {err && <div className="cn-err" role="alert">{err}</div>}
        <button type="submit" className="cn-btn" disabled={saving}>{saving ? 'Connexion…' : 'Connecter mon compte'}</button>
      </form>

      <Trust items={[
        { icon: P.eye, title: 'Lecture seule', text: 'Le token Flex ne sert qu\'à lire tes rapports.' },
        { icon: P.lock, title: 'Chiffré', text: 'Token chiffré en AES-256-GCM.' },
        { icon: P.power, title: 'Révocable', text: 'Désactive le token dans IBKR quand tu veux.' },
      ]} />
    </ConnectShell>
  )
}
