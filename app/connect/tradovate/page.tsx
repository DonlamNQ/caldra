'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ConnectShell, Trust, P, Ico, C } from '../ConnectShell'

// ── Connexion directe Tradovate / NinjaTrader (serveur MCP officiel de NinjaTrader) ──
// 1) type de compte (démo et prop firm, ou réel), 2) autorisation sur la page NinjaTrader,
// 3) le trader colle l'adresse de la page d'arrivée (127.0.0.1…?code=…) : NinjaTrader
// n'accepte le retour automatique que vers une application installée, pas vers un site.
// Ensuite le worker lit les exécutions côté serveur. L'extension Chrome reste proposée en
// secours (/connect/tradovate/extension).

type Env = 'demo' | 'live'
type Row = { environment: Env; status: string; account_names: string[] | null; last_sync_at: string | null; last_error: string | null }

const ENV_LABEL: Record<Env, string> = { demo: 'Démo, évaluation et prop firm', live: 'Compte réel' }

export default function ConnectTradovate() {
  const supabase = useRef(createClient()).current
  const uid = useRef<string | null>(null)
  const [env, setEnv] = useState<Env>('demo')
  const [rows, setRows] = useState<Row[] | null>(null)
  const [opening, setOpening] = useState(false)
  const [authUrl, setAuthUrl] = useState<string | null>(null)
  const [via, setVia] = useState<'tab' | 'copy'>('tab')
  const [copy, setCopy] = useState<null | 'ok' | 'manual'>(null)
  const [pasted, setPasted] = useState('')
  const [checking, setChecking] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState<{ env: Env; accounts: string[] } | null>(null)
  const [mobile, setMobile] = useState(false)

  const load = useCallback(async () => {
    if (!uid.current) {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      uid.current = user.id
    }
    const { data, error } = await supabase
      .from('tradovate_mcp_connections')
      .select('environment, status, account_names, last_sync_at, last_error')
      .eq('user_id', uid.current)
    if (!error) setRows((data as Row[]) ?? [])
  }, [supabase])

  useEffect(() => {
    setMobile(/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent))
    load()
  }, [load])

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
    setCopy(null)
    setVia('tab')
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

  // Fenêtre privée : NinjaTrader réutilise sans rien demander le compte déjà connecté dans
  // le navigateur (souvent un compte perso ouvert avec Google, sans compte de trading). Ouvert
  // dans une fenêtre privée, le lien force la page de connexion.
  async function privateLink() {
    if (opening) return
    // Lien déjà prêt : on le recopie tel quel. En demander un nouveau rendrait caduc celui
    // que le trader a peut-être déjà ouvert dans sa fenêtre privée.
    if (authUrl && via === 'copy') {
      try { await navigator.clipboard.writeText(authUrl); setCopy('ok') } catch { setCopy('manual') }
      return
    }
    setErr(null)
    setDone(null)
    setCopy(null)
    setVia('copy')
    setOpening(true)
    try {
      const url = await startAuth()
      if (url) {
        try { await navigator.clipboard.writeText(url); setCopy('ok') } catch { setCopy('manual') }
      }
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
        if (j.restart) { setAuthUrl(null); setPasted(''); setCopy(null) }
        setErr(r.status === 401 ? 'Ta session Caldra a expiré. Reconnecte-toi puis recommence.'
          : r.status === 429 ? 'Trop de tentatives. Réessaie dans une minute.'
          : j.error || 'Connexion impossible, recommence à l\'étape 2.')
        return
      }
      setDone({ env: j.env, accounts: j.accounts || [] })
      setPasted('')
      setAuthUrl(null)
      await load()
    } catch {
      setErr('Erreur réseau, réessaie.')
    } finally {
      setChecking(false)
    }
  }

  async function disconnect(which: Env) {
    if (!confirm(`Déconnecter le type de compte « ${ENV_LABEL[which]} » ? Caldra ne recevra plus ces trades.`)) return
    await fetch('/api/tradovate/mcp/disconnect', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ env: which }),
    }).catch(() => {})
    setDone(null)
    await load()
  }

  const active = (rows ?? []).filter(r => r.status !== 'pending')

  return (
    <ConnectShell
      logo="TRD"
      kicker="Tradovate · NinjaTrader · futures"
      title="Connecte Tradovate"
      sub={<>Connexion directe par le service officiel de NinjaTrader : Caldra lit tes exécutions depuis ses serveurs, <b>ordinateur éteint compris</b>. Tu autorises Caldra sur la page NinjaTrader, sans lui donner ton mot de passe. Environ une minute.</>}
    >
      <style dangerouslySetInnerHTML={{ __html: css }} />

      {mobile && (
        <div className="cn-err tv-note" role="note">
          L'autorisation NinjaTrader se fait sur ordinateur. Ouvre cette page sur ton ordinateur pour la connexion.
        </div>
      )}

      {active.length > 0 && !done && (
        <section className="cn-card">
          <p className="cn-card-h">Déjà connecté</p>
          {active.map(r => (
            <div className="tv-row" key={r.environment}>
              <div style={{ minWidth: 0 }}>
                <b>{ENV_LABEL[r.environment]}</b>
                <span>{statusText(r)}</span>
              </div>
              <button type="button" className="tv-link" onClick={() => disconnect(r.environment)}>Déconnecter</button>
            </div>
          ))}
        </section>
      )}

      {done ? (
        <section className="cn-card">
          <StepHead n={3} title="Tradovate est connecté" state="ok" label="Connecté" />
          <p className="tv-p">
            {done.accounts.length} compte{done.accounts.length > 1 ? 's' : ''} : <b>{done.accounts.slice(0, 5).join(', ')}{done.accounts.length > 5 ? '…' : ''}</b>.
            Caldra lit tes exécutions toutes les 15 secondes et analyse chaque trade à l'ouverture et à la clôture. Les trades d'avant la connexion ne sont pas importés.
          </p>
          <a className="cn-btn tv-a" href="/dashboard?tradovate=connected">Aller au tableau de bord</a>
          <p className="tv-small">Un autre type de compte à relier ? <button type="button" className="tv-link" onClick={() => setDone(null)}>Ajouter un compte</button></p>
        </section>
      ) : (
        <>
          {/* 1. Type de compte */}
          <section className="cn-card">
            <StepHead n={1} title="Choisis le type de compte" state="ok" label={env === 'demo' ? 'Prop firm, démo' : 'Compte réel'} />
            <div className="tv-opts" role="radiogroup" aria-label="Type de compte">
              <EnvOpt on={env === 'demo'} onClick={() => setEnv('demo')} title="Prop firm, évaluation ou démo"
                text="Argent fictif : Tradeify, Lucid, My Funded Futures, Take Profit Trader… et comptes démo Tradovate." />
              <EnvOpt on={env === 'live'} onClick={() => setEnv('live')} title="Compte réel"
                text="Argent réel : ton propre compte Tradovate ou NinjaTrader." />
            </div>
          </section>

          {/* 2. Autorisation NinjaTrader */}
          <section className="cn-card">
            <StepHead n={2} title="Autorise Caldra sur NinjaTrader" state={authUrl ? 'ok' : 'todo'} label={authUrl ? (via === 'copy' ? 'Lien prêt' : 'Page ouverte') : 'À faire'} />
            <ol className="cn-steps">
              <li><span>Connecte-toi avec tes identifiants Tradovate{env === 'demo' ? <> (pour une prop firm, <b>ceux qu'elle t'a donnés</b>)</> : null}.</span></li>
              <li><span>Si NinjaTrader le demande, signe l'accord d'utilisation de l'API.</span></li>
              <li><span>Laisse les accès en lecture cochés et <b>décoche les trois actions</b> : Trade, Manage Alerts, Manage Risk Settings. La page indique « NinjaTrader MCP » : c'est le nom du service officiel.</span></li>
              <li><span>Clique <b>Approve</b>.</span></li>
            </ol>
            <button type="button" className="cn-btn" onClick={open} disabled={opening}>{opening && via === 'tab' ? 'Ouverture…' : authUrl && via === 'tab' ? 'Rouvrir la page NinjaTrader' : 'Ouvrir la page NinjaTrader'}</button>
            {authUrl && via === 'tab' && <p className="tv-small">La page ne s'est pas ouverte ? <a className="tv-link" href={authUrl} target="_blank" rel="noopener noreferrer">Ouvre-la ici</a>.</p>}
            <div className="tv-private">
              <p className="tv-p2">
                <b>NinjaTrader saute la connexion et affiche tout de suite «&nbsp;Ce site est inaccessible&nbsp;»&nbsp;?</b> Il reprend le compte déjà connecté dans ce navigateur{env === 'demo' ? ', souvent ton compte NinjaTrader perso au lieu de celui de ta prop firm' : ''}.
                Copie le lien, ouvre une fenêtre privée (Ctrl+Maj+N dans Chrome, Cmd+Maj+N sur Mac), colle-le dans la barre d'adresse et connecte-toi avec le bon identifiant.
                Colle ensuite à l'étape 3 l'adresse de la page d'arrivée de cette fenêtre.
              </p>
              <button type="button" className="tv-ghost" onClick={privateLink} disabled={opening}>
                {opening && via === 'copy' ? 'Préparation…' : copy === 'ok' ? 'Lien copié' : 'Copier le lien pour une fenêtre privée'}
              </button>
              {copy === 'manual' && authUrl && (
                <div className="cn-field tv-field">
                  <label htmlFor="tv-link">Lien à copier dans la fenêtre privée</label>
                  <input id="tv-link" className="cn-input" type="text" readOnly value={authUrl} onFocus={e => e.currentTarget.select()} />
                </div>
              )}
            </div>
          </section>

          {/* 3. Adresse de la page d'arrivée */}
          <section className={`cn-card${authUrl || err ? '' : ' tv-off'}`}>
            <StepHead n={3} title="Colle l'adresse de la page d'arrivée" state={checking ? 'wait' : 'todo'} label={checking ? 'Vérification…' : 'À faire'} />
            <p className="tv-p">
              Après Approve, ton navigateur affiche <b>« Ce site est inaccessible »</b> à l'adresse 127.0.0.1 : c'est normal, rien n'est installé sur ton ordinateur.
              Clique dans la barre d'adresse de cet onglet, copie l'adresse entière et colle-la ici, tout de suite (le code expire en quelques minutes).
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
        <summary>Pourquoi coller une adresse ?<Ico d={P.chev} /></summary>
        <div className="cn-help-b"><p>NinjaTrader ne renvoie automatiquement vers une application que si elle est installée sur ton ordinateur. Copier l'adresse remplace ce retour, une seule fois. Le code qu'elle contient expire en quelques minutes et ne sert à rien sans la clé que Caldra garde de son côté.</p></div>
      </details>
      <details className="cn-help">
        <summary>Caldra peut-il passer des ordres ?<Ico d={P.chev} /></summary>
        <div className="cn-help-b"><p>Non. Caldra lit seulement tes comptes, ordres et exécutions. En décochant Trade sur la page NinjaTrader, l'écriture n'est même pas autorisée. Tu peux retirer l'accès à tout moment dans Tradovate : Classic Web Trader, Application Settings, App Permissions.</p></div>
      </details>
      <details className="cn-help">
        <summary>Ma prop firm est-elle compatible ?<Ico d={P.chev} /></summary>
        <div className="cn-help-b"><p>Les comptes prop firm Tradovate tournent sur l'environnement de démo : choisis « Prop firm, évaluation ou démo » et connecte-toi avec l'identifiant Tradovate que ta prop firm t'a donné, dans une fenêtre privée si ton navigateur est déjà connecté à un autre compte NinjaTrader. NinjaTrader ne les annonce pas encore officiellement. Si la connexion est refusée ou si aucun compte n'apparaît, utilise l'extension Chrome (lien en bas de page).</p></div>
      </details>
      <details className="cn-help">
        <summary>J'ai un compte réel et un compte prop firm<Ico d={P.chev} /></summary>
        <div className="cn-help-b"><p>Relie-les l'un après l'autre : choisis un type de compte, termine les trois étapes, puis recommence avec l'autre. Avec plusieurs comptes du même type (copieur de trades), Caldra les suit tous et compte une seule fois un trade copié à l'identique.</p></div>
      </details>

      <Trust items={[
        { icon: P.eye, title: 'Lecture seule', text: 'Aucun ordre passé, aucun accès aux retraits.' },
        { icon: P.lock, title: 'Aucun mot de passe', text: 'Tu te connectes sur la page officielle NinjaTrader.' },
        { icon: P.power, title: 'Révocable', text: 'Déconnecte ici ou depuis Tradovate.' },
      ]} />

      <p className="tv-foot">Autre méthode : <a className="tv-link" href="/connect/tradovate/extension">l'extension Chrome</a>, qui lit la plateforme web Tradovate dans ton navigateur.</p>
    </ConnectShell>
  )
}

function statusText(r: Row): string {
  const n = r.account_names?.length ?? 0
  const acc = n ? `${n} compte${n > 1 ? 's' : ''} : ${r.account_names!.slice(0, 3).join(', ')}${n > 3 ? '…' : ''}` : 'aucun compte lu'
  if (r.status === 'auth_failed') return 'Autorisation expirée : refais les trois étapes.'
  if (r.status === 'error') return r.last_error || 'Erreur de lecture : refais les trois étapes.'
  if (!r.last_sync_at) return `${acc}. Première lecture en cours.`
  return `${acc}. Dernière lecture ${new Date(r.last_sync_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.`
}

function EnvOpt({ on, onClick, title, text }: { on: boolean; onClick: () => void; title: string; text: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={`tv-opt${on ? ' on' : ''}`} onClick={onClick}>
      <i aria-hidden="true" />
      <span><b>{title}</b><small>{text}</small></span>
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
  .tv-opts{display:flex;flex-direction:column;gap:8px;margin-top:16px}
  .tv-opt{display:flex;align-items:flex-start;gap:12px;width:100%;padding:13px 14px;border-radius:12px;border:1px solid ${C.b2};background:#000;color:#fff;font:inherit;text-align:left;cursor:pointer;transition:border-color .15s,background .15s}
  .tv-opt:hover{border-color:${C.b3}}
  .tv-opt.on{border-color:${C.v};background:rgba(153,132,216,.07)}
  .tv-opt i{flex-shrink:0;width:16px;height:16px;margin-top:2px;border-radius:50%;border:1.5px solid ${C.b3}}
  .tv-opt.on i{border:5px solid ${C.v}}
  .tv-opt b{display:block;font-size:14px;font-weight:500}
  .tv-opt small{display:block;margin-top:3px;font-size:12.5px;line-height:1.45;color:${C.td}}
  .tv-row{display:flex;align-items:center;justify-content:space-between;gap:14px}
  .tv-row+.tv-row{margin-top:12px;padding-top:12px;border-top:1px solid ${C.b}}
  .tv-row b{display:block;font-size:14px;font-weight:500;color:#fff}
  .tv-row span{display:block;margin-top:3px;font-size:12.5px;line-height:1.45;color:${C.td}}
  .tv-link{padding:0;border:0;background:none;color:${C.tm};font:inherit;font-size:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer;white-space:nowrap}
  .tv-link:hover{color:#fff}
  .tv-note{margin-top:20px;border-color:rgba(245,158,11,.35);background:rgba(245,158,11,.08);color:#f5c26b}
  .tv-private{margin-top:18px;padding-top:16px;border-top:1px solid ${C.b}}
  .tv-p2{margin:0;font-size:13px;line-height:1.55;color:${C.td}}
  .tv-p2 b{color:#fff;font-weight:500}
  .tv-ghost{width:100%;height:46px;margin-top:14px;border:1px solid ${C.b2};border-radius:13px;background:transparent;color:#fff;font:inherit;font-size:14px;font-weight:500;cursor:pointer;transition:border-color .15s,background .15s}
  .tv-ghost:hover{border-color:${C.b3};background:rgba(255,255,255,.03)}
  .tv-ghost:disabled{opacity:.5;cursor:default}
  .tv-ghost:focus-visible{outline:2px solid ${C.v};outline-offset:2px}
  .tv-foot{margin:18px 0 0;text-align:center;font-size:13px;line-height:1.5;color:${C.te}}
  .tv-opt:focus-visible,.tv-link:focus-visible{outline:2px solid ${C.v};outline-offset:2px}
`
