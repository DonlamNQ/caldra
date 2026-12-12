'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ConnectShell, Trust, P, Ico, C } from '../../ConnectShell'

// ── Connexion Tradovate par l'extension Chrome « Caldra pour Tradovate » ────────
// L'extension lit le flux de la plateforme web Tradovate (trader.tradovate.com) dans le
// navigateur du trader : comptes réels, démo et prop firm, sans mot de passe partagé ni
// abonnement API. Cette page : 1) installe, 2) relie l'extension au compte Caldra (clé
// d'ingest dédiée remise par postMessage au pont de l'extension), 3) vérifie que le flux
// arrive (heartbeat → tradovate_accounts.last_sync_at).

type Ext = { version: string; paired: boolean; email: string | null; live: boolean; accounts: { key: string; name: string; env: string }[] }
type Row = { status: string | null; last_sync_at: string | null; account_names: string[] | null; extension_version: string | null }

const STORE_URL = process.env.NEXT_PUBLIC_TRADOVATE_EXTENSION_URL || ''
const ZIP_URL = '/downloads/caldra-tradovate.zip'
const LIVE_MS = 3 * 60_000

const say = (msg: Record<string, unknown>) => window.postMessage({ source: 'caldra-app', ...msg }, window.location.origin)

export default function ConnectTradovate() {
  const supabase = useRef(createClient()).current
  const [ext, setExt] = useState<Ext | null | 'missing'>(null)
  const [row, setRow] = useState<Row | null | undefined>(undefined)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const uid = useRef<string | null>(null)

  // Présence de l'extension : le pont répond « tv:hello » à chaque « tv:ping ».
  useEffect(() => {
    setMobile(/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent))
    const onMsg = (ev: MessageEvent) => {
      if (ev.source !== window) return
      const m = ev.data
      if (!m || m.source !== 'caldra-ext') return
      if (m.type === 'tv:hello') setExt({ version: m.version, paired: !!m.paired, email: m.email || null, live: !!m.live, accounts: m.accounts || [] })
    }
    window.addEventListener('message', onMsg)
    say({ type: 'tv:ping' })
    const miss = setTimeout(() => setExt(e => e ?? 'missing'), 2500)
    const t = setInterval(() => say({ type: 'tv:ping' }), 4000)
    return () => { window.removeEventListener('message', onMsg); clearTimeout(miss); clearInterval(t) }
  }, [])

  // État côté Caldra (dernier signal reçu de l'extension).
  const loadRow = useCallback(async () => {
    if (!uid.current) {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      uid.current = user.id
      setUserEmail(user.email ?? null)
    }
    const { data, error } = await supabase
      .from('tradovate_accounts')
      .select('status, last_sync_at, account_names, extension_version')
      .eq('user_id', uid.current)
      .maybeSingle()
    if (!error) setRow((data as Row) ?? null)
  }, [supabase])

  useEffect(() => {
    loadRow()
    const t = setInterval(() => { if (document.visibilityState === 'visible') { loadRow(); setNow(Date.now()) } }, 4000)
    return () => clearInterval(t)
  }, [loadRow])

  async function link() {
    if (linking) return
    setErr(null)
    setLinking(true)
    try {
      const r = await fetch('/api/tradovate/link', { method: 'POST' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.key) {
        setErr(r.status === 401 ? 'Ta session a expiré. Reconnecte-toi à Caldra puis réessaie.'
          : r.status === 429 ? 'Trop de tentatives. Réessaie dans une minute.'
          : j.error || 'Liaison impossible, réessaie.')
        return
      }
      const res = await new Promise<true | string>(resolve => {
        const done = (v: true | string) => { clearTimeout(t); window.removeEventListener('message', on); resolve(v) }
        const t = setTimeout(() => done('timeout'), 6000)
        function on(ev: MessageEvent) {
          if (ev.source !== window) return
          const m = ev.data
          if (m && m.source === 'caldra-ext' && m.type === 'tv:paired') done(m.ok ? true : String(m.error || 'refus'))
        }
        window.addEventListener('message', on)
        say({ type: 'tv:pair', key: j.key, apiBase: j.apiBase, email: j.email })
      })
      if (res !== true) {
        setErr(res === 'timeout'
          ? 'L\'extension ne répond pas. Recharge cette page puis réessaie.'
          : 'L\'extension a refusé la liaison. Mets-la à jour puis réessaie.')
        return
      }
      say({ type: 'tv:ping' })
      await loadRow()
    } catch {
      setErr('Erreur réseau, réessaie.')
    } finally {
      setLinking(false)
    }
  }

  async function disconnect() {
    if (!confirm('Déconnecter Tradovate ? Caldra ne recevra plus tes trades futures.')) return
    await fetch('/api/tradovate/disconnect', { method: 'POST' }).catch(() => {})
    say({ type: 'tv:unpair' })
    setTimeout(() => say({ type: 'tv:ping' }), 300)
    await loadRow()
  }

  function copy() {
    navigator.clipboard?.writeText('chrome://extensions').then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) }).catch(() => {})
  }

  const extOk = ext && ext !== 'missing' ? ext : null
  const otherAccount = !!(extOk?.paired && extOk.email && userEmail && extOk.email.toLowerCase() !== userEmail.toLowerCase())
  const linked = !!(extOk?.paired && row && !otherAccount)
  const lastSync = row?.last_sync_at ? new Date(row.last_sync_at).getTime() : 0
  const flowing = linked && lastSync > 0 && now - lastSync < LIVE_MS
  const accounts = (row?.account_names?.length ? row.account_names : extOk?.accounts.map(a => a.name)) || []

  return (
    <ConnectShell
      logo="TRD"
      kicker="Tradovate · futures"
      title="Connecte Tradovate"
      sub={<>Par l'extension Chrome Caldra : elle lit tes exécutions sur la plateforme web Tradovate et les envoie à Caldra en temps réel. Comptes réels, démo et <b>prop firm</b>, sans mot de passe partagé ni abonnement API. Environ deux minutes.</>}
    >
      <style dangerouslySetInnerHTML={{ __html: css }} />

      {mobile && (
        <div className="cn-err tv-note" role="note">
          L'extension fonctionne sur ordinateur (Chrome, Edge, Brave ou Arc). Ouvre cette page sur ton ordinateur pour la connexion.
        </div>
      )}

      {/* 1. Extension */}
      <section className="cn-card">
        <StepHead n={1} title="Installe l'extension" state={ext === null ? 'wait' : extOk ? 'ok' : 'todo'}
          label={ext === null ? 'Vérification…' : extOk ? `Installée · v${extOk.version}` : 'À faire'} />
        {!extOk && ext !== null && (
          STORE_URL ? (
            <>
              <p className="tv-p">Ajoute « Caldra pour Tradovate » à ton navigateur depuis le Chrome Web Store, puis reviens ici.</p>
              <a className="cn-btn tv-a" href={STORE_URL} target="_blank" rel="noopener noreferrer">Ajouter à Chrome</a>
            </>
          ) : (
            <>
              <ol className="cn-steps">
                <li><span><b>Télécharge</b> l'extension puis décompresse le fichier (clic droit, Extraire tout).</span></li>
                <li><span>Ouvre <b>chrome://extensions</b> dans un nouvel onglet <button type="button" className="tv-copy" onClick={copy}>{copied ? 'Copié' : 'Copier'}</button> et active le <b>Mode développeur</b> en haut à droite.</span></li>
                <li><span>Clique <b>Charger l'extension non empaquetée</b> et choisis le dossier décompressé.</span></li>
                <li><span>Reviens sur cette page : elle détecte l'extension toute seule.</span></li>
              </ol>
              <a className="cn-btn tv-a" href={ZIP_URL} download>Télécharger l'extension (22 Ko)</a>
            </>
          )
        )}
        {!extOk && ext !== null && <p className="tv-small">Déjà installée ? Recharge cette page. Fonctionne sur Chrome, Edge, Brave et Arc.</p>}
      </section>

      {/* 2. Liaison */}
      <section className={`cn-card${extOk ? '' : ' tv-off'}`}>
        <StepHead n={2} title="Relie-la à ton compte Caldra" state={linked ? 'ok' : 'todo'}
          label={linked ? 'Reliée' : 'À faire'} />
        {extOk && !linked && (
          <>
            <p className="tv-p">
              {otherAccount
                ? <>L'extension est reliée à un autre compte Caldra ({extOk.email}). Relie-la à celui-ci.</>
                : <>Un clic : Caldra remet à l'extension une clé qui ne sert qu'à envoyer tes trades sur ton compte.</>}
            </p>
            <button type="button" className="cn-btn" onClick={link} disabled={linking}>{linking ? 'Liaison…' : 'Relier l\'extension'}</button>
          </>
        )}
        {linked && <p className="tv-p">Reliée à {extOk?.email || 'ton compte'}. <button type="button" className="tv-link" onClick={link} disabled={linking}>Relier à nouveau</button></p>}
        {err && <div className="cn-err" role="alert">{err}</div>}
      </section>

      {/* 3. Flux Tradovate */}
      <section className={`cn-card${linked ? '' : ' tv-off'}`}>
        <StepHead n={3} title="Ouvre Tradovate" state={flowing ? 'ok' : linked ? 'wait' : 'todo'}
          label={flowing ? 'Flux reçu' : linked ? 'En attente' : 'À faire'} />
        {linked && !flowing && (
          <>
            <p className="tv-p">Connecte-toi à Tradovate dans ce navigateur, comme d'habitude. Dès que la plateforme est chargée, l'étape passe au vert. Onglet déjà ouvert ? Recharge-le (F5).</p>
            <a className="cn-btn tv-a" href="https://trader.tradovate.com/" target="_blank" rel="noopener noreferrer">Ouvrir Tradovate</a>
          </>
        )}
        {flowing && (
          <>
            <p className="tv-p">
              Caldra reçoit ton flux Tradovate{accounts.length ? <> : <b>{accounts.length} compte{accounts.length > 1 ? 's' : ''}</b> ({accounts.slice(0, 4).join(', ')}{accounts.length > 4 ? '…' : ''})</> : null}.
              Chaque trade est analysé à l'ouverture et à la clôture. Garde un onglet Tradovate ouvert pendant tes sessions.
            </p>
            <a className="cn-btn tv-a" href="/dashboard?tradovate=connected">Aller au tableau de bord</a>
          </>
        )}
      </section>

      <details className="cn-help">
        <summary>Je passe mes ordres depuis TradingView, le mobile ou l'appli de bureau<Ico d={P.chev} /></summary>
        <div className="cn-help-b"><p>Aucun souci. Tradovate envoie toutes les exécutions de tes comptes à la plateforme web, d'où qu'elles viennent. Garde simplement un onglet trader.tradovate.com ouvert sur ton ordinateur pendant ta session. S'il était fermé, les trades de la journée sont rattrapés à sa réouverture (les alertes arrivent alors en différé).</p></div>
      </details>
      <details className="cn-help">
        <summary>J'ai plusieurs comptes ou un copieur de trades<Ico d={P.chev} /></summary>
        <div className="cn-help-b"><p>Par défaut, Caldra suit tous tes comptes et ignore les copies simultanées (même contrat, même sens, à 5 secondes près) : un trade copié sur 5 comptes compte une seule fois. Pour suivre un seul compte, clique l'icône Caldra en haut de Chrome et choisis-le dans « Comptes suivis ».</p></div>
      </details>
      <details className="cn-help">
        <summary>Quelles prop firms sont compatibles ?<Ico d={P.chev} /></summary>
        <div className="cn-help-b"><p>Toutes celles dont les comptes s'ouvrent dans la plateforme Tradovate, par exemple Tradeify, My Funded Futures, Lucid Trading ou Take Profit Trader : évaluation, compte financé, démo et réel. NinjaTrader Web (même plateforme) fonctionne aussi.</p></div>
      </details>
      <details className="cn-help">
        <summary>L'extension peut-elle passer des ordres ?<Ico d={P.chev} /></summary>
        <div className="cn-help-b"><p>Non. Elle lit uniquement les exécutions que ta plateforme reçoit déjà et n'envoie à Caldra que les trades (symbole, sens, taille, prix, heures, P&amp;L). Ton mot de passe Tradovate n'est jamais saisi ni transmis : tu te connectes à Tradovate comme d'habitude.</p></div>
      </details>

      <Trust items={[
        { icon: P.eye, title: 'Lecture seule', text: 'Aucun ordre passé, aucun accès aux retraits.' },
        { icon: P.lock, title: 'Aucun mot de passe', text: 'Tu te connectes à Tradovate comme d\'habitude.' },
        { icon: P.power, title: 'Révocable', text: 'Déconnecte ici ou désinstalle l\'extension.' },
      ]} />

      {row && (
        <p className="tv-foot"><button type="button" className="tv-link" onClick={disconnect}>Déconnecter Tradovate</button></p>
      )}
    </ConnectShell>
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
  .tv-copy{margin:0 2px;height:24px;padding:0 9px;border-radius:7px;border:1px solid ${C.b2};background:transparent;color:${C.tm};font:inherit;font-size:12px;cursor:pointer}
  .tv-copy:hover{border-color:${C.b3};color:#fff}
  .tv-link{padding:0;border:0;background:none;color:${C.tm};font:inherit;font-size:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
  .tv-link:hover{color:#fff}
  .tv-link:disabled{opacity:.5;cursor:default}
  .tv-note{margin-top:20px;border-color:rgba(245,158,11,.35);background:rgba(245,158,11,.08);color:#f5c26b}
  .tv-foot{margin:18px 0 0;text-align:center;font-size:13px;color:${C.te}}
  .tv-copy:focus-visible,.tv-link:focus-visible{outline:2px solid ${C.v};outline-offset:2px}
`
