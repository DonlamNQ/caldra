'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ConnectShell, Trust, Ico, P } from '../ConnectShell'

export default function ConnectMt5() {
  const router = useRouter()
  const [login, setLogin] = useState('')
  const [server, setServer] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    if (saving) return
    setErr(null)
    const l = login.trim(), s = server.trim(), p = password.trim()
    if (!l || !s || !p) { setErr('Remplis les trois champs.'); return }
    if (!/^[0-9]{3,20}$/.test(l)) { setErr('Le numéro de compte ne contient que des chiffres (ex. 25584260).'); return }
    if (s.includes('@')) { setErr('Le champ « Serveur » attend le nom du serveur MT5 (ex. XMGlobal-MT5 15), pas ton adresse email.'); return }
    setSaving(true)
    try {
      const r = await fetch('/api/mt5/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: l, server: s, password: p }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(j.error || "La connexion n'a pas abouti. Vérifie les informations saisies et réessaie."); setSaving(false); return }
      router.push('/dashboard?mt5=connected')
    } catch {
      setErr('Connexion internet indisponible. Vérifie ton réseau et réessaie.')
      setSaving(false)
    }
  }

  return (
    <ConnectShell
      logo="MT5"
      kicker="MetaTrader 5"
      title="Connecte ton compte MetaTrader 5"
      sub={<>Trois informations à donner une seule fois. Ensuite chaque trade arrive tout seul dans Caldra, <b>en lecture seule</b>.</>}
    >
      <form className="cn-card" onSubmit={submit} noValidate>
        <div className="cn-field">
          <label htmlFor="mt5-login">Numéro de compte</label>
          <input id="mt5-login" className="cn-input" value={login} onChange={e => setLogin(e.target.value)} inputMode="numeric" autoComplete="off" />
        </div>
        <div className="cn-field">
          <label htmlFor="mt5-server">Serveur</label>
          <input id="mt5-server" className="cn-input" value={server} onChange={e => setServer(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
        </div>
        <div className="cn-field">
          <label htmlFor="mt5-pw">Mot de passe investisseur</label>
          <div className="cn-in-wrap">
            <input id="mt5-pw" className="cn-input pw" value={password} onChange={e => setPassword(e.target.value)} type={showPw ? 'text' : 'password'} autoComplete="off" />
            <button type="button" className="cn-eye" onClick={() => setShowPw(v => !v)} aria-pressed={showPw}>{showPw ? 'Masquer' : 'Afficher'}</button>
          </div>
          <small>Pas ton mot de passe principal : le mot de passe <b>investisseur</b> ne permet que de lire le compte. Caldra ne peut ni passer d'ordre ni retirer d'argent.</small>
        </div>

        <details className="cn-help">
          <summary>Où trouver le numéro de compte et le serveur ?<Ico d={P.chev} /></summary>
          <div className="cn-help-b">
            <p>Dans l'email de bienvenue de ton broker. Pour une prop firm (FTMO, FundedNext…), sur la page du compte dans ton espace client.</p>
            <p style={{ marginTop: 8 }}>Dans MetaTrader 5 : menu <b>Fichier</b>, puis <b>Connexion au compte de trading</b>. Le numéro et le serveur y sont déjà remplis.</p>
          </div>
        </details>
        <details className="cn-help">
          <summary>Comment obtenir le mot de passe investisseur ?<Ico d={P.chev} /></summary>
          <div className="cn-help-b">
            <p>Ton broker le fournit à l'ouverture du compte. Tu peux aussi en créer un nouveau :</p>
            <ul>
              <li>dans ton espace client broker, rubrique mots de passe ;</li>
              <li>ou dans MetaTrader 5 : clic droit sur ton compte dans le Navigateur, <b>Changer le mot de passe</b>, puis le type <b>Investisseur (lecture seule)</b>.</li>
            </ul>
          </div>
        </details>

        {err && <div className="cn-err" role="alert">{err}</div>}
        <button type="submit" className="cn-btn" disabled={saving}>{saving ? 'Connexion…' : 'Connecter mon compte'}</button>
      </form>

      <Trust items={[
        { icon: P.eye, title: 'Lecture seule', text: 'Caldra voit tes trades, rien de plus.' },
        { icon: P.lock, title: 'Chiffré', text: 'Mot de passe chiffré en AES-256-GCM.' },
        { icon: P.power, title: 'Sans engagement', text: 'Une déconnexion en un clic dans Intégrations.' },
      ]} />
    </ConnectShell>
  )
}
