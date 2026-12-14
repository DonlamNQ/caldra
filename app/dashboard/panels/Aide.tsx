'use client'
import { useState, useContext } from 'react'
import { alertLabel } from '@/lib/alertLabels'
import { MAX_ONLY_DETECTORS } from '@/lib/plans'
import { ThemeCtx, AlertIcon, Ico, DANGER } from '../ui'

export default function SupportPanel({ userEmail, onReplayGuide }: { userEmail: string; onReplayGuide?: () => void }) {
  const C = useContext(ThemeCtx)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<'idle'|'sending'|'sent'|'error'>('idle')
  const [errMsg, setErrMsg] = useState('')
  const [showAll, setShowAll] = useState<{ brokers?: boolean; props?: boolean; dets?: boolean }>({})
  const toggleAll = (k: 'brokers' | 'props' | 'dets') => setShowAll(s => ({ ...s, [k]: !s[k] }))

  async function send() {
    if (!message.trim()) return
    setStatus('sending'); setErrMsg('')
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, message }),
      })
      if (res.ok) {
        setStatus('sent'); setSubject(''); setMessage('')
      } else {
        const data = await res.json().catch(() => ({}))
        setErrMsg(data.error || "Une erreur s'est produite. Écris-nous à contact@getcaldra.com.")
        setStatus('error')
      }
    } catch {
      setErrMsg("Connexion impossible. Écris-nous à contact@getcaldra.com.")
      setStatus('error')
    }
  }

  const faq: Array<{ q: string; a: string }> = [
    { q: 'Mes trades n’apparaissent pas, que faire ?', a: "Commence par l'onglet Intégrations : la carte de ta plateforme doit indiquer Connecté, et le haut de l'onglet donne l'heure du dernier trade reçu. Avec MetaTrader 5, un refus vient presque toujours du mot de passe ou du nom exact du serveur. Avec Tradovate, la première lecture arrive dans la minute qui suit l'autorisation. Avec Interactive Brokers, compte quelques minutes, le temps qu'IBKR publie la confirmation. Si rien ne bouge, écris-nous avec le formulaire de cette page." },
    { q: 'Caldra peut-il passer des ordres sur mon compte ?', a: "Non. Toutes les connexions sont en lecture seule : mot de passe investisseur pour MetaTrader 5 (stocké chiffré), autorisation en lecture pour cTrader, token Flex pour Interactive Brokers, autorisation en lecture chez NinjaTrader pour Tradovate. Caldra lit tes trades, il ne peut ni ouvrir ni fermer une position. Tes données ne sont visibles que par toi, et tu peux les exporter ou tout supprimer depuis l'onglet Profil." },
    { q: 'Pourquoi mon score baisse alors que je suis en gain ?', a: "Parce que le score mesure ta discipline, pas ton résultat. Un trade gagnant pris en revenge sizing ou hors de ta fenêtre reste un écart, et il coûte des points. Chaque jour tu repars de 100 : une alerte de niveau 1 retire 3 points, une de niveau 2 en retire 8, une de niveau 3 en retire 18." },
    { q: 'Que faire quand une alerte tombe ?', a: "L'alerte dit ce qui vient de se passer, chiffres à l'appui. Au niveau 1, ralentis et relis ton plan avant la prochaine entrée. Au niveau 2, fais une vraie pause de quelques minutes. Au niveau 3, arrête la session pour aujourd'hui. Les alertes du jour restent dans l'onglet Session, celles des jours passés dans le Calendrier." },
    { q: 'Comment régler mes limites ?', a: "Dans l'onglet Règles : perte maximale du jour, nombre de trades, pertes d'affilée, risque par trade, horaires de session et capital. Les garde-fous de l'onglet Session et les alertes suivent ces réglages dès l'enregistrement, à partir du trade suivant. Avec le plan Max, tu peux aussi activer ou couper chaque détecteur et régler ses seuils." },
    { q: 'Je ne reçois pas les notifications sur mon téléphone', a: "Sur iPhone, Caldra doit être installé sur l'écran d'accueil (Partager, puis « Sur l'écran d'accueil ») : ouvre l'app depuis cette icône et appuie sur Activer les notifications. Sur Android et sur ordinateur, autorise les notifications de Caldra dans ton navigateur. Tu reçois une seule notification par trade, même s'il déclenche plusieurs alertes." },
    { q: 'Comment fonctionne le mode prop firm ?', a: "Dans l'onglet Règles (plan Max), choisis ta prop firm ou des règles personnalisées, puis ta phase. Caldra suit alors ta marge de perte journalière et totale, ton objectif et, si la firme l'impose, la règle de consistance. Ton score comportemental, lui, reste calculé sur toute ton activité." },
  ]

  // Les 6 premiers sont affichés d'emblée, le reste derrière « voir plus ».
  const detectors: Array<{ type: string; desc: string }> = [
    { type: 'revenge_sizing', desc: 'Tu augmentes ta taille après une perte.' },
    { type: 'immediate_reentry', desc: 'Tu te repositionnes trop vite après une sortie.' },
    { type: 'consecutive_losses', desc: 'Série de pertes d’affilée sur la session.' },
    { type: 'drawdown_alert', desc: 'Tu approches ou atteins ta limite de perte du jour.' },
    { type: 'overtrading', desc: 'Tu approches ou dépasses ton nombre max de trades.' },
    { type: 'outside_session', desc: 'Trade ouvert en dehors de ta fenêtre de session.' },
    { type: 'end_of_day_desperation', desc: 'Trade dans les dernières minutes, déjà en perte.' },
    { type: 'unfamiliar_symbol', desc: 'Symbole hors de tes instruments habituels.' },
    { type: 'stop_not_respected', desc: 'Perte réalisée au-delà de ton risque par trade.' },
    { type: 'risk_exceeded', desc: 'Position trop grande pour ton risque par trade.' },
    { type: 'overleverage', desc: 'Levier au-delà de ton seuil maximum.' },
    { type: 'no_stop', desc: 'Trade fermé sans stop-loss (option à activer).' },
    { type: 'last_cartridge', desc: 'Une perte de plus au risque max atteindrait ta limite du jour.' },
    { type: 'hot_reversal', desc: 'Retour rapide sur le même actif en sens inverse après une perte.' },
    { type: 'euphoria_sizing', desc: 'Tu augmentes ta taille après un gain.' },
    { type: 'averaging_down', desc: 'Tu réattaques le même sens après 2 pertes.' },
    { type: 'accelerating_frequency', desc: 'Tes entrées s’accélèrent alors que tu perds.' },
    { type: 'cut_winners_hold_losers', desc: 'Gagnants tenus bien moins longtemps que les perdants.' },
    { type: 'drawdown_override', desc: 'Tu continues à trader après avoir dépassé ta limite.' },
    { type: 'news_trading', desc: 'Entrée à ±10 min d’une news à fort impact.' },
    { type: 'profit_giveback', desc: 'Tu rends une bonne partie de ton pic de gain du jour.' },
    { type: 'daily_target_reached', desc: 'Tu continues alors que ton objectif de gain du jour est atteint.' },
    { type: 'position_stacking', desc: 'Plusieurs positions ouvertes en même temps, même actif, même sens.' },
  ]
  const FIRST = 6
  const shownDets = showAll.dets ? detectors : detectors.slice(0, FIRST)

  // ⚠️ Listes dérivées des serveurs connus des terminaux MT5 installés sur le VPS.
  // À ajuster si on ajoute/retire un terminal broker.
  const mt5Brokers = ['Vantage', 'Pepperstone', 'IC Markets', 'OANDA', 'FxPro', 'Fusion Markets', 'Admirals', 'ThinkMarkets', 'PU Prime', 'XM (XMGlobal)', 'Deriv']
  const propFirms  = ['FundedNext', 'FundingPips', 'Goat Funded', 'Funded Trading Plus', 'IC Funded', 'Vega Funded', 'WeGetFunded', 'Shark Funded', 'Kudo Funded', 'Moneta Funded', 'FundedVerse', 'OANDA Prop Trader']

  return (
    <div className="sl sl-narrow">
      <div className="sl-top">
        <div>
          <h1>Aide et support</h1>
          <p>Une question, un bug, une suggestion : on répond sous 24 h ouvrées.</p>
        </div>
        {onReplayGuide && (
          <div className="sl-top-r">
            <button className="btn btn-s" onClick={onReplayGuide}>Revoir la visite guidée</button>
          </div>
        )}
      </div>

      <section className="an-two" style={{ alignItems: 'start' }}>
        <div className="sl-card">
          <div className="sl-ct"><h2>Nous écrire</h2><span>réponse à {userEmail}</span></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="fm-field">
              <label htmlFor="sup-subject">Sujet</label>
              <input id="sup-subject" className="fm-input" value={subject} onChange={e => setSubject(e.target.value)} />
            </div>
            <div className="fm-field">
              <label htmlFor="sup-msg">Message</label>
              <textarea id="sup-msg" className="fm-input" value={message} onChange={e => { setMessage(e.target.value); if (status !== 'sending') setStatus('idle') }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button className="btn btn-p" onClick={send} disabled={status === 'sending' || !message.trim()}>{status === 'sending' ? 'Envoi…' : 'Envoyer'}</button>
              {status === 'sent' && <span className="fm-msg" style={{ color: C.g }}>Message envoyé. Une copie arrive dans ta boîte mail, réponse sous 24 h ouvrées.</span>}
              {status === 'error' && <span className="fm-msg" style={{ color: DANGER }}>{errMsg}</span>}
            </div>
          </div>
        </div>

        <div className="sl-card">
          <div className="sl-ct"><h2>Questions fréquentes</h2></div>
          <div className="faq">
            {faq.map((f, i) => (
              <details key={i} open={i === 0}>
                <summary>{f.q}<span className="chev" style={{ display: 'flex' }}><Ico name="chev" size={14} /></span></summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <div className="sl-card">
        <div className="sl-ct"><h2>Brokers et prop firms compatibles</h2><span>MetaTrader 5</span></div>
        <div className="chips-k">Brokers</div>
        <div className="chips">
          {(showAll.brokers ? mt5Brokers : mt5Brokers.slice(0, FIRST)).map(b => <span key={b}>{b}</span>)}
          {mt5Brokers.length > FIRST && <button type="button" className="chip-more" onClick={() => toggleAll('brokers')}>{showAll.brokers ? 'Voir moins' : `+${mt5Brokers.length - FIRST} autres`}</button>}
        </div>
        <div className="chips-k">Prop firms</div>
        <div className="chips">
          {(showAll.props ? propFirms : propFirms.slice(0, FIRST)).map(b => <span key={b}>{b}</span>)}
          {propFirms.length > FIRST && <button type="button" className="chip-more" onClick={() => toggleAll('props')}>{showAll.props ? 'Voir moins' : `+${propFirms.length - FIRST} autres`}</button>}
        </div>
        <div className="callout" style={{ marginTop: 18 }}>
          <div>Ton broker n’apparaît pas, ou tu vois le statut « Broker bientôt disponible » ? <a href="mailto:contact@getcaldra.com?subject=Broker%20non%20disponible" style={{ color: C.tx }}>Écris-nous</a> avec son nom : on l’active en général sous 24 à 48 h.</div>
        </div>
      </div>

      <div className="sl-card">
        <div className="sl-ct"><h2>Les 23 détecteurs</h2><span>14 dans Pro, les 23 dans Max</span></div>
        <p className="rg-desc">Caldra repère ces schémas en direct. Les seuils chiffrés se règlent dans l’onglet Règles, les autres suivent une logique fixe.</p>
        <div className="det-cat">
          {shownDets.map(d => (
            <div key={d.type}>
              <b><span className="det-ic"><AlertIcon type={d.type} size={14} /></span>{alertLabel(d.type)}{MAX_ONLY_DETECTORS.has(d.type) && <span className="tag max">Max</span>}</b>
              <p>{d.desc}</p>
            </div>
          ))}
        </div>
        <button type="button" className="see-more" onClick={() => toggleAll('dets')}>
          {showAll.dets ? 'Voir moins' : `Voir les ${detectors.length - FIRST} autres détecteurs`}
          <span style={{ display: 'flex', transform: showAll.dets ? 'rotate(-90deg)' : 'rotate(90deg)', transition: 'transform .2s' }}><Ico name="chev" size={13} /></span>
        </button>
      </div>

      <div className="callout">
        <span style={{ display: 'flex', color: C.tm, marginTop: 1 }}><Ico name="aide" size={16} /></span>
        <div>Tu préfères l’email ? Écris à <a href="mailto:contact@getcaldra.com" style={{ color: C.tx }}>contact@getcaldra.com</a>, réponse sous 24 h ouvrées.</div>
      </div>
    </div>
  )
}
