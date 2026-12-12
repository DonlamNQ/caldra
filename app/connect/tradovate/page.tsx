'use client'

import { useEffect, useState } from 'react'
import { ConnectShell, P, Ico, C } from '../ConnectShell'

// ── Connexion directe Tradovate / NinjaTrader (serveur MCP officiel de NinjaTrader) ──
// 1) type de compte (réel, ou démo : prop firms et évaluations compris), 2) autorisation sur la page NinjaTrader,
// 3) le trader colle l'adresse de la page d'arrivée (127.0.0.1…?code=…) : NinjaTrader
// n'accepte le retour automatique que vers une application installée, pas vers un site.
// Ensuite le worker lit les exécutions côté serveur. L'extension Chrome n'est plus proposée
// ici (2026-12-12) ; sa page /connect/tradovate/extension reste pour qui l'utilise déjà.
// La page n'affiche pas les connexions existantes : leur état et « Déconnecter » sont sur la
// carte Tradovate de l'onglet Intégrations du tableau de bord.

type Env = 'demo' | 'live'

const ENV_LABEL: Record<Env, string> = { demo: 'Compte démo', live: 'Compte réel' }

export default function ConnectTradovate() {
  const [env, setEnv] = useState<Env>('live')
  const [opening, setOpening] = useState(false)
  const [authUrl, setAuthUrl] = useState<string | null>(null)
  const [pasted, setPasted] = useState('')
  const [checking, setChecking] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState<{ env: Env; accounts: string[] } | null>(null)
  const [mobile, setMobile] = useState(false)

  useEffect(() => {
    setMobile(/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent))
  }, [])

  // Prépare une demande NinjaTrader (state + PKCE gardés côté serveur) et renvoie son lien.
  async function startAuth(): Promise<string | null> {
    try {
      const r = await fetch('/api/tradovate/mcp/start', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ env }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.url) {
        setErr(r.status === 401 ? 'Ta session Caldra a expiré. Reconnecte-toi puis réessaie.'
          : r.status === 429 ? 'Trop de tentatives. Réessaie dans une minute.'
          : j.error || 'Impossible de préparer la connexion, réessaie.')
        return null
      }
      setAuthUrl(j.url)
      return j.url
    } catch {
      setErr('Erreur réseau, réessaie.')
      return null
    }
  }

  async function open() {
    if (opening) return
    setErr(null)
    setDone(null)
    setOpening(true)
    // Onglet ouvert pendant le clic (sinon le navigateur le bloque comme pop-up), puis
    // dirigé vers NinjaTrader une fois l'adresse prête. Sans lien vers cette page.
    const w = window.open('', '_blank')
    if (w) { try { w.opener = null } catch {} }
    try {
      const url = await startAuth()
      if (url && w) w.location.href = url
      else if (!url) w?.close()
    } finally {
      setOpening(false)
    }
  }

  async function finish(text: string) {
    const value = text.trim()
    if (!value || checking) return
    setErr(null)
    setChecking(true)
    try {
      const r = await fetch('/api/tradovate/mcp/finish', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: value }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) {
        // Lien NinjaTrader devenu caduc (déjà utilisé, expiré…) : retour à l'étape 2.
        if (j.restart) { setAuthUrl(null); setPasted('') }
        setErr(r.status === 401 ? 'Ta session Caldra a expiré. Reconnecte-toi puis recommence.'
          : r.status === 429 ? 'Trop de tentatives. Réessaie dans une minute.'
          : j.error || 'Connexion impossible, recommence à l\'étape 2.')
        return
      }
      setDone({ env: j.env, accounts: j.accounts || [] })
      setPasted('')
      setAuthUrl(null)
    } catch {
      setErr('Erreur réseau, réessaie.')
    } finally {
      setChecking(false)
    }
  }

  return (
    <ConnectShell
      logo="TRD"
      kicker="Tradovate · NinjaTrader · futures"
      title="Connecte Tradovate"
      sub="Tu autorises Caldra sur la page officielle de NinjaTrader, en lecture seule. Environ une minute."
    >
      <style dangerouslySetInnerHTML={{ __html: css }} />

      {mobile && (
        <div className="cn-err tv-note" role="note">
          L'autorisation NinjaTrader se fait sur ordinateur. Ouvre cette page sur ton ordinateur pour la connexion.
        </div>
      )}

      {done ? (
        <section className="cn-card">
          <StepHead n={3} title="Tradovate est connecté" state="ok" label="Connecté" />
          <p className="tv-p">
            {done.accounts.length} compte{done.accounts.length > 1 ? 's' : ''} : <b>{done.accounts.slice(0, 5).join(', ')}{done.accounts.length > 5 ? '…' : ''}</b>.
            Les trades d'avant la connexion ne sont pas importés.
          </p>
          <a className="cn-btn tv-a" href="/dashboard?tradovate=connected">Aller au tableau de bord</a>
          <p className="tv-small">Un autre type de compte à relier ? <button type="button" className="tv-link" onClick={() => setDone(null)}>Ajouter un compte</button></p>
        </section>
      ) : (
        <>
          {/* 1. Type de compte */}
          <section className="cn-card">
            <StepHead n={1} title="Choisis le type de compte" state="ok" label={ENV_LABEL[env]} />
            <div className="tv-opts" role="radiogroup" aria-label="Type de compte">
              <EnvOpt on={env === 'live'} onClick={() => setEnv('live')} title={ENV_LABEL.live} />
              <EnvOpt on={env === 'demo'} onClick={() => setEnv('demo')} title={ENV_LABEL.demo} />
            </div>
          </section>

          {/* 2. Autorisation NinjaTrader */}
          <section className="cn-card">
            <StepHead n={2} title="Autorise Caldra sur NinjaTrader" state={authUrl ? 'ok' : 'todo'} label={authUrl ? 'Page ouverte' : 'À faire'} />
            <ol className="cn-steps">
              <li><span>Connecte-toi avec tes identifiants Tradovate{env === 'demo' ? ' ou ceux de ta prop firm' : ''}.</span></li>
              <li><span>Signe l'accord API si NinjaTrader le demande.</span></li>
              <li><span>Décoche Trade, Manage Alerts et Manage Risk Settings, puis clique <b>Approve</b>.</span></li>
            </ol>
            <button type="button" className="cn-btn" onClick={open} disabled={opening}>{opening ? 'Ouverture…' : authUrl ? 'Rouvrir la page NinjaTrader' : 'Ouvrir la page NinjaTrader'}</button>
            {authUrl && <p className="tv-small">La page ne s'est pas ouverte ? <a className="tv-link" href={authUrl} target="_blank" rel="noopener noreferrer">Ouvre-la ici</a>.</p>}
          </section>

          {/* 3. Adresse de la page d'arrivée */}
          <section className={`cn-card${authUrl || err ? '' : ' tv-off'}`}>
            <StepHead n={3} title="Colle l'adresse de la page d'arrivée" state={checking ? 'wait' : 'todo'} label={checking ? 'Vérification…' : 'À faire'} />
            <p className="tv-p">
              Après Approve, la page affiche <b>« Ce site est inaccessible »</b> : c'est normal. Copie son adresse (elle commence par 127.0.0.1) et colle-la ici.
            </p>
            <div className="cn-field tv-field">
              <label htmlFor="tv-url">Adresse de la page d'arrivée</label>
              <input
                id="tv-url" className="cn-input" type="text" inputMode="url" autoComplete="off" spellCheck={false}
                value={pasted}
                onChange={e => setPasted(e.target.value)}
                onPaste={e => {
                  const t = e.clipboardData.getData('text')
                  if (/[?&]code=/.test(t)) { e.preventDefault(); setPasted(t); finish(t) }
                }}
                onKeyDown={e => { if (e.key === 'Enter') finish(pasted) }}
              />
            </div>
            <button type="button" className="cn-btn" onClick={() => finish(pasted)} disabled={checking || !pasted.trim()}>
              {checking ? 'Vérification…' : 'Valider la connexion'}
            </button>
            {err && <div className="cn-err" role="alert">{err}</div>}
          </section>
        </>
      )}

      <details className="cn-help">
        <summary>Ma prop firm est-elle compatible ?<Ico d={P.chev} /></summary>
        <div className="cn-help-b"><p>Les comptes prop firm et d'évaluation sont des comptes démo : choisis « Compte démo » et connecte-toi avec l'identifiant Tradovate de ta prop firm.</p></div>
      </details>
      <details className="cn-help">
        <summary>Caldra peut-il passer des ordres ?<Ico d={P.chev} /></summary>
        <div className="cn-help-b"><p>Non. Caldra lit seulement tes comptes et tes exécutions, et tu peux retirer l'accès à tout moment.</p></div>
      </details>
    </ConnectShell>
  )
}

function EnvOpt({ on, onClick, title }: { on: boolean; onClick: () => void; title: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={`tv-opt${on ? ' on' : ''}`} onClick={onClick}>
      <i aria-hidden="true" />
      <b>{title}</b>
    </button>
  )
}

function StepHead({ n, title, state, label }: { n: number; title: string; state: 'ok' | 'wait' | 'todo'; label: string }) {
  return (
    <div className="tv-head">
      <span className="tv-n">{n}</span>
      <b>{title}</b>
      <span className={`tv-st ${state}`}><i />{label}</span>
    </div>
  )
}

const css = `
  .tv-head{display:flex;align-items:center;gap:12px}
  .tv-head>b{font-size:15px;font-weight:500;color:#fff}
  .tv-n{flex-shrink:0;width:26px;height:26px;border-radius:8px;background:#fff;color:#000;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:600}
  .tv-st{margin-left:auto;display:inline-flex;align-items:center;gap:7px;font-size:12.5px;color:${C.te};white-space:nowrap}
  .tv-st i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.24)}
  .tv-st.ok{color:${C.tm}}
  .tv-st.ok i{background:${C.g};box-shadow:0 0 0 3px rgba(63,203,127,.15)}
  .tv-st.wait i{background:#f59e0b}
  .tv-p{margin:14px 0 0;font-size:14px;line-height:1.55;color:${C.td}}
  .tv-p b{color:#fff;font-weight:500}
  .cn-card .cn-steps{margin-top:16px}
  .tv-a{display:flex;align-items:center;justify-content:center;text-decoration:none}
  .tv-small{margin:12px 0 0;font-size:12.5px;color:${C.te}}
  .tv-off{opacity:.5}
  .tv-field{margin-top:16px}
  .tv-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px}
  .tv-opt{display:flex;align-items:center;gap:12px;width:100%;padding:13px 14px;border-radius:12px;border:1px solid ${C.b2};background:#000;color:#fff;font:inherit;text-align:left;cursor:pointer;transition:border-color .15s,background .15s}
  .tv-opt:hover{border-color:${C.b3}}
  .tv-opt.on{border-color:${C.v};background:rgba(153,132,216,.07)}
  .tv-opt i{flex-shrink:0;width:16px;height:16px;border-radius:50%;border:1.5px solid ${C.b3}}
  .tv-opt.on i{border:5px solid ${C.v}}
  .tv-opt b{font-size:14px;font-weight:500}
  .tv-link{padding:0;border:0;background:none;color:${C.tm};font:inherit;font-size:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer;white-space:nowrap}
  .tv-link:hover{color:#fff}
  .tv-note{margin-top:20px;border-color:rgba(245,158,11,.35);background:rgba(245,158,11,.08);color:#f5c26b}
  .tv-opt:focus-visible,.tv-link:focus-visible{outline:2px solid ${C.v};outline-offset:2px}
`
