'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { saveRulesAction } from './actions'
import { detectTz, tzOffsetMin } from '@/lib/tz'
import { CUSTOM_DEFAULTS, CUSTOM_PROPFIRM_ID, type PropFirmCustom } from '@/lib/propfirms'

// ── Onboarding « une question par écran » ─────────────────────────────────────
// Chaque écran pose UNE question, donne UNE info ou propose UN choix ; on répond, puis on
// appuie sur Continuer (Retour pour corriger). Les réponses deviennent de vrais garde-fous (trading_rules),
// enregistrés au récapitulatif. Même langage visuel que le dashboard : noir, Geist,
// boutons blancs, violet réservé aux données, aucune police monospace.

const C = {
  v: '#9984d8',
  sf: '#0c0d10', sf2: '#15161a',
  b: 'rgba(255,255,255,.08)', b2: 'rgba(255,255,255,.13)', b3: 'rgba(255,255,255,.24)',
  tm: 'rgba(255,255,255,.86)', td: 'rgba(255,255,255,.58)', te: 'rgba(255,255,255,.40)',
  g: '#3fcb7f', danger: '#ef6f5e',
}
const SANS = "var(--font-geist-sans), 'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif"

// ── Modèle ─────────────────────────────────────────────────────────────────────
type AccountKind = 'perso' | 'challenge' | 'funded'
type Style = 'scalp' | 'day' | 'swing'
type Pain = 'reentry' | 'sizing' | 'overtrade' | 'stop' | 'streak'
type StepId = 'welcome' | 'how' | 'account' | 'steps' | 'size' | 'pfrules' | 'style' | 'pains'
  | 'daily' | 'risk' | 'losses' | 'hours' | 'recap' | 'notif' | 'platform'
type NotifState = 'idle' | 'asking' | 'granted' | 'denied' | 'unsupported' | 'ios'
type PfVals = { daily: number; total: number; target1: number; target2: number }
type PfDraft = { daily: string; total: string; target1: string; target2: string }

interface Answers {
  account: AccountKind | null
  steps: 1 | 2 | null          // challenge en 1 ou 2 étapes
  phase: 'p1' | 'p2'
  pf: PfVals | null            // règles du challenge saisies (null = valeurs les plus courantes)
  size: number | null
  style: Style | 'own' | null  // 'own' : le trader fixe lui-même son rythme
  ownTrades: number | null     // rythme personnalisé : trades max par session
  ownGap: number | null        // rythme personnalisé : délai entre deux entrées, en secondes
  pains: Pain[]
  daily: number | null
  risk: number | null
  losses: number | null
  hours: string | null         // id de session, ou 'custom'
  start: string
  end: string
}

const EMPTY: Answers = {
  account: null, steps: null, phase: 'p1', pf: null, size: null, style: null, ownTrades: null, ownGap: null, pains: [],
  daily: null, risk: null, losses: null, hours: null, start: '09:00', end: '17:30',
}

const ACCOUNTS: { id: AccountKind; label: string; sub: string }[] = [
  { id: 'perso', label: 'Mon propre capital', sub: 'Un compte chez un broker, avec ton argent.' },
  { id: 'challenge', label: 'Un challenge prop firm', sub: 'Une évaluation en 1 ou 2 étapes, quelle que soit ta prop firm.' },
  { id: 'funded', label: 'Un compte financé', sub: 'Tu as validé le challenge et tu trades le capital de la firme.' },
]

// Style → rythme par défaut ; une difficulté déclarée resserre le garde-fou concerné.
const STYLES: { id: Style; label: string; sub: string; trades: number; gap: number; tightTrades: number; tightGap: number }[] = [
  { id: 'scalp', label: 'Scalping', sub: 'Beaucoup de trades courts, quelques minutes chacun.', trades: 20, gap: 60, tightTrades: 12, tightGap: 180 },
  { id: 'day', label: 'Day trading', sub: 'Quelques trades par jour, fermés avant le soir.', trades: 8, gap: 120, tightTrades: 5, tightGap: 300 },
  { id: 'swing', label: 'Swing', sub: 'Peu de trades, gardés plusieurs jours.', trades: 4, gap: 300, tightTrades: 3, tightGap: 600 },
]

const PAINS: { id: Pain; label: string }[] = [
  { id: 'reentry', label: 'Je reprends un trade juste après une perte' },
  { id: 'sizing', label: "J'augmente la taille pour me refaire" },
  { id: 'overtrade', label: 'Je prends trop de trades' },
  { id: 'stop', label: "Je déplace ou j'enlève mon stop" },
  { id: 'streak', label: "J'enchaîne les pertes sans m'arrêter" },
]

const STEP_OPTS: { v: 1 | 2; label: string; sub: string }[] = [
  { v: 1, label: 'En 1 étape', sub: 'Une seule évaluation, puis le compte financé.' },
  { v: 2, label: 'En 2 étapes', sub: 'Une phase 1, puis une phase 2, puis le compte financé.' },
]

const SIZES = [5000, 10000, 25000, 50000, 100000, 200000]
const DAILY = [{ v: 1, sub: 'Très prudent' }, { v: 2, sub: 'Prudent' }, { v: 3, sub: 'Standard' }, { v: 5, sub: 'Large' }]
const RISK = [{ v: 0.25, sub: 'Très prudent' }, { v: 0.5, sub: 'Prudent' }, { v: 1, sub: 'Standard' }, { v: 2, sub: 'Large' }]
const LOSSES = [2, 3, 4, 5]

// Réponses libres : mêmes bornes que le formulaire Règles du dashboard.
type FreeKey = 'daily' | 'risk' | 'losses'
const BOUNDS = {
  daily: { min: 0.1, max: 20 },
  risk: { min: 0.1, max: 10 },
  losses: { min: 1, max: 20 },
  trades: { min: 1, max: 100 },
  gap: { min: 0, max: 60 },   // minutes
}

// Sessions de marché exprimées dans LEUR fuseau, converties dans celui du trader.
const HOURS: { id: string; label: string; from: [string, string]; to: [string, string] }[] = [
  { id: 'london', label: 'Session de Londres', from: ['08:00', 'Europe/London'], to: ['16:30', 'Europe/London'] },
  { id: 'ny', label: 'Session de New York', from: ['09:30', 'America/New_York'], to: ['16:00', 'America/New_York'] },
  { id: 'both', label: 'Londres puis New York', from: ['08:00', 'Europe/London'], to: ['16:00', 'America/New_York'] },
]

const PLATFORMS = [
  { id: 'mt5', logo: 'MT5', label: 'MetaTrader 5', sub: 'Ton numéro de compte, ton mot de passe investisseur et ton serveur.', href: '/connect/mt5' },
  { id: 'ctrader', logo: 'CT', label: 'cTrader', sub: 'Connexion en un clic avec ton compte cTrader.', href: '/api/ctrader/connect' },
  { id: 'ibkr', logo: 'IBKR', label: 'Interactive Brokers', sub: 'Un token Flex en lecture seule. Gratuit, rien à installer.', href: '/connect/ibkr' },
  { id: 'tradovate', logo: 'TRD', label: 'Tradovate', sub: 'Futures et prop firms : tu autorises Caldra sur la page officielle NinjaTrader. Aucun mot de passe partagé.', href: '/connect/tradovate' },
]

// ── Outils ─────────────────────────────────────────────────────────────────────
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
// Espace insécable avant € et % : jamais de symbole seul en début de ligne.
const eur = (n: number) => `${nf.format(Math.round(n))}\u00a0€`
const pct = (n: number) => `${String(n).replace('.', ',')}\u00a0%`
const gapLabel = (s: number) => (s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`)
const tzCity = (tz: string) => (tz.split('/').pop() || tz).replace(/_/g, ' ')
// « heure de Paris », « heure d’Istanbul ».
const tzHour = (tz: string) => { const c = tzCity(tz); return `heure ${/^[aeiouyàâéèêîôû]/i.test(c) ? `d’${c}` : `de ${c}`}` }

function convertTime(hhmm: string, fromTz: string, toTz: string): string {
  const now = Date.now()
  const [h, m] = hhmm.split(':').map(Number)
  let mins = h * 60 + m - tzOffsetMin(now, fromTz) + tzOffsetMin(now, toTz)
  mins = ((mins % 1440) + 1440) % 1440
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
}
const hoursRange = (h: typeof HOURS[number], tz: string) => ({ start: convertTime(h.from[0], h.from[1], tz), end: convertTime(h.to[0], h.to[1], tz) })

const isProp = (a: Answers) => a.account === 'challenge' || a.account === 'funded'
const styleOf = (a: Answers) => STYLES.find(s => s.id === a.style) ?? STYLES[1]
// Un compte financé a déjà passé l'évaluation : on garde le modèle 2 étapes par défaut.
const stepsOf = (a: Answers): 1 | 2 => (a.account === 'challenge' && a.steps === 1 ? 1 : 2)

// Règles du challenge (prop firm) : celles saisies par le trader, sinon les plus courantes.
function pfOf(a: Answers): PropFirmCustom | null {
  if (!isProp(a)) return null
  const steps = stepsOf(a)
  const d = CUSTOM_DEFAULTS[steps]
  const v = a.pf
  return {
    steps,
    daily: v?.daily ?? d.daily,
    total: v?.total ?? d.total,
    target1: v?.target1 ?? d.target1,
    target2: steps === 1 ? 0 : (v?.target2 || CUSTOM_DEFAULTS[2].target2),
    minDays: 0,
  }
}

const fmtNum = (n: number) => String(n).replace('.', ',')
const parsePct = (s: string) => { const t = s.replace(',', '.').trim(); return t === '' ? NaN : Number(t) }
function draftOf(a: Answers): PfDraft {
  const v = pfOf(a) ?? { ...CUSTOM_DEFAULTS[2] }
  return { daily: fmtNum(v.daily), total: fmtNum(v.total), target1: fmtNum(v.target1), target2: fmtNum(v.target2 || CUSTOM_DEFAULTS[2].target2) }
}
// null = valide ; '' = un champ est vide (bouton désactivé, sans message) ; sinon le message.
function draftError(d: PfDraft, a: Answers): string | null {
  const challenge = a.account === 'challenge'
  const keys: (keyof PfDraft)[] = ['daily', 'total']
  if (challenge) keys.push('target1')
  if (challenge && stepsOf(a) === 2) keys.push('target2')
  if (keys.some(k => d[k].trim() === '')) return ''
  const vals = keys.map(k => parsePct(d[k]))
  if (vals.some(x => !isFinite(x) || x <= 0)) return 'Indique un pourcentage positif dans chaque case.'
  if (parsePct(d.daily) > 50 || vals.some(x => x > 100)) return 'Un de ces pourcentages paraît trop élevé. Vérifie les règles de ta prop firm.'
  if (parsePct(d.daily) > parsePct(d.total)) return 'La perte max du jour ne peut pas dépasser la perte max totale.'
  return null
}

function computeFlow(a: Answers, skipNotif: boolean): StepId[] {
  const f: StepId[] = ['welcome', 'how', 'account']
  if (a.account === 'challenge') f.push('steps')
  f.push('size')
  if (isProp(a)) f.push('pfrules')   // prop firm : la limite du jour vient des règles du challenge
  f.push('style', 'pains')
  if (!isProp(a)) f.push('daily')
  f.push('risk', 'losses', 'hours', 'recap')
  if (!skipNotif) f.push('notif')
  f.push('platform')
  return f
}

function rulesOf(a: Answers) {
  const pf = pfOf(a)
  const st = styleOf(a)
  // Rythme personnalisé : les valeurs du trader priment, ses difficultés ne les resserrent pas.
  const own = a.style === 'own' && a.ownTrades != null && a.ownGap != null
  return {
    account_size: a.size ?? 10000,
    max_daily_drawdown_pct: pf ? pf.daily : (a.daily ?? 3),
    max_risk_per_trade_pct: a.risk ?? 1,
    max_consecutive_losses: a.losses ?? 3,
    max_trades_per_session: own ? a.ownTrades! : a.pains.includes('overtrade') ? st.tightTrades : st.trades,
    min_time_between_entries_sec: own ? a.ownGap! : a.pains.includes('reentry') ? st.tightGap : st.gap,
    session_start: a.start,
    session_end: a.end,
    require_stop_loss: a.pains.includes('stop'),
  }
}

// Demande l'autorisation ; l'abonnement push est (re)fait par le dashboard au chargement
// dès que la permission est accordée.
async function requestNotifications(): Promise<NotifState> {
  try {
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
    const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || (navigator as any).standalone === true
    if (isIOS && !standalone) return 'ios'
    if (typeof Notification === 'undefined') return 'unsupported'
    const perm = await Notification.requestPermission()
    return perm === 'granted' ? 'granted' : 'denied'
  } catch {
    return 'unsupported'
  }
}

// ── Briques d'interface ────────────────────────────────────────────────────────
const P = {
  back: 'M14.5 6l-6 6 6 6',
  chev: 'M9.5 6l6 6-6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chart: 'M4 19h16M6.5 15l3.5-4.5 3 3L18 7',
  pulse: 'M3 12h4l2.5-6 4.5 12 2.5-6H21',
  bell: 'M6.5 16.5V11a5.5 5.5 0 1 1 11 0v5.5l1.5 1.5h-14l1.5-1.5zM10 20.5a2 2 0 0 0 4 0',
}
const Ico = ({ d, className }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true"><path d={d} /></svg>
)

function Opt({ i, on, label, sub, aside, multi, lead, nav, soon, onClick }: {
  i: number; on?: boolean; label: ReactNode; sub?: ReactNode; aside?: ReactNode; multi?: boolean
  lead?: ReactNode; nav?: boolean; soon?: boolean; onClick?: () => void
}) {
  return (
    <button
      type="button"
      className={`ob-opt${on ? ' on' : ''}${multi ? ' multi' : ''}${soon ? ' soon' : ''}`}
      onClick={onClick}
      disabled={soon}
      aria-pressed={soon || nav ? undefined : !!on}
      style={{ '--i': i } as CSSProperties}
    >
      {lead ?? <span className="ob-k" aria-hidden="true">{i + 1}</span>}
      <span className="ob-ot"><b>{label}</b>{sub && <small>{sub}</small>}</span>
      {aside && <span className="ob-oa">{aside}</span>}
      {nav ? <Ico d={P.chev} className="ob-go" />
        : !soon && <span className="ob-ck" aria-hidden="true"><Ico d={P.check} /></span>}
    </button>
  )
}

function Notification1({ title, body, time, i }: { title: string; body: string; time: string; i: number }) {
  return (
    <div className="ob-nt" style={{ '--i': i } as CSSProperties}>
      <span className="ob-nt-ic">C</span>
      <div className="ob-nt-tx">
        <div className="ob-nt-h"><b>Caldra</b><small>{time}</small></div>
        <strong>{title}</strong>
        <p>{body}</p>
      </div>
    </div>
  )
}

interface Screen {
  kicker?: ReactNode
  title: ReactNode
  sub?: ReactNode
  body?: ReactNode
  options?: (() => void)[]
  cta?: { label: string; onClick: () => void; disabled?: boolean; ghost?: boolean }
  secondary?: { label: string; onClick: () => void }
  kbd?: boolean
}

// ── Composant ──────────────────────────────────────────────────────────────────
export default function OnboardingWizard({ userName, isMax, preview }: { userName: string; isMax: boolean; preview?: boolean }) {
  const [a, setA] = useState<Answers>(EMPTY)
  const aRef = useRef<Answers>(EMPTY)
  const [step, setStep] = useState<StepId>('welcome')
  const [dir, setDir] = useState<'f' | 'b'>('f')
  const [tz, setTz] = useState('Europe/Paris')
  const [skipNotif, setSkipNotif] = useState(false)
  const [customSize, setCustomSize] = useState('')
  const [free, setFree] = useState<Record<FreeKey, string>>({ daily: '', risk: '', losses: '' })
  const [own, setOwn] = useState({ trades: '', gap: '' })
  const cusRef = useRef<HTMLInputElement>(null)   // champ de réponse libre de l'écran affiché
  const [pfDraft, setPfDraft] = useState<PfDraft>({ daily: '', total: '', target1: '', target2: '' })
  const [customHours, setCustomHours] = useState(false)
  const [hoursErr, setHoursErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveErr, setSaveErr] = useState('')
  const [notif, setNotif] = useState<NotifState>('idle')
  const [leaving, setLeaving] = useState(false)
  const done = useRef<Set<StepId>>(new Set())
  const fromRecap = useRef(false)
  const busy = useRef(false)
  const savedSnap = useRef<string | null>(null)
  const h1Ref = useRef<HTMLHeadingElement>(null)
  const keys = useRef<{ options: (() => void)[]; primary?: () => void; back?: () => void }>({ options: [] })

  function update(p: Partial<Answers>): Answers {
    const n = { ...aRef.current, ...p }
    aRef.current = n
    setA(n)
    return n
  }

  // Fuseau du navigateur + horaires par défaut (session de Londres, convertie).
  useEffect(() => {
    const t = detectTz()
    setTz(t)
    update(hoursRange(HOURS[0], t))
    try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') setSkipNotif(true) } catch {}
  }, [])

  // Focus sur le titre à chaque écran : lecteurs d'écran + Entrée pour continuer.
  useEffect(() => { h1Ref.current?.focus({ preventScroll: true }) }, [step])

  // Clavier : 1 à 9 pour répondre, Entrée pour continuer, Échap pour revenir.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (/^[1-9]$/.test(e.key)) {
        const fn = keys.current.options[Number(e.key) - 1]
        if (fn) { e.preventDefault(); fn() }
      } else if (e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'A') return
        if (keys.current.primary) { e.preventDefault(); keys.current.primary() }
      } else if (e.key === 'Escape') {
        keys.current.back?.()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const flow = useMemo(() => computeFlow(a, skipNotif), [a, skipNotif])
  const idx = Math.max(0, flow.indexOf(step))
  const progress = idx / Math.max(1, flow.length - 1)
  const rules = rulesOf(a)
  const size = a.size ?? 10000

  // ── Navigation ──
  function go(to: StepId, d: 'f' | 'b') {
    busy.current = false
    // Règles du challenge : brouillon repris des réponses ; Retour l'abandonne, Continuer le valide.
    if (to === 'pfrules') setPfDraft(draftOf(aRef.current))
    setDir(d)
    setStep(to)
    window.scrollTo(0, 0)
  }

  function advance(from: StepId, ans: Answers) {
    const f = computeFlow(ans, skipNotif)
    if (fromRecap.current) {
      // Modification depuis le récap : on ne repose que les questions devenues nécessaires.
      const rest = f.slice(f.indexOf(from) + 1, f.indexOf('recap'))
      const pending = rest.find(s => !done.current.has(s))
      if (pending) return go(pending, 'f')
      fromRecap.current = false
      return go('recap', 'f')
    }
    const to = f[f.indexOf(from) + 1]
    if (to) go(to, 'f')
    else busy.current = false
  }

  // Réponse à un choix : la sélection s'affiche, le trader passe à la suite avec Continuer.
  // Un changement qui modifie la suite du parcours fait reposer les questions qui en dépendent.
  function choose(p: Partial<Answers>) {
    const prev = aRef.current
    if (p.account !== undefined && p.account !== prev.account) (['steps', 'pfrules'] as StepId[]).forEach(s => done.current.delete(s))
    if (p.steps !== undefined && p.steps !== prev.steps) done.current.delete('pfrules')
    update(p)
  }

  // Valide les règles du challenge saisies. Valeurs identiques aux valeurs courantes → null,
  // pour qu'elles suivent le nombre d'étapes si le trader le change ensuite.
  function commitPf() {
    const ans = aRef.current
    if (draftError(pfDraft, ans) !== null) return
    const v: PfVals = { daily: parsePct(pfDraft.daily), total: parsePct(pfDraft.total), target1: parsePct(pfDraft.target1), target2: parsePct(pfDraft.target2) }
    const steps = stepsOf(ans)
    const d = CUSTOM_DEFAULTS[steps]
    const same = v.daily === d.daily && v.total === d.total
      && (ans.account !== 'challenge' || (v.target1 === d.target1 && (steps === 1 || v.target2 === d.target2)))
    update({ pf: same ? null : v })
    proceed()
  }

  function typeCustomSize(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 9)
    setCustomSize(digits)
    const n = Number(digits)
    choose({ size: digits !== '' && n >= 100 && n <= 100000000 ? n : null })
  }

  // Réponse libre (perte du jour, risque par trade, pertes d'affilée) : la valeur saisie devient
  // la réponse dès qu'elle est dans les bornes. Un choix proposé efface la saisie.
  function typeFree(k: FreeKey, raw: string) {
    const v = k === 'losses' ? raw.replace(/\D/g, '').slice(0, 2) : raw.replace(/[^0-9.,]/g, '').slice(0, 5)
    setFree(f => ({ ...f, [k]: v }))
    const n = parsePct(v)
    const ok = isFinite(n) && n >= BOUNDS[k].min && n <= BOUNDS[k].max && (k !== 'losses' || Number.isInteger(n))
    choose({ [k]: ok ? n : null } as Partial<Answers>)
  }
  function pickPreset(k: FreeKey, v: number) {
    setFree(f => ({ ...f, [k]: '' }))
    choose({ [k]: v } as Partial<Answers>)
  }
  // Message seulement pour une valeur hors bornes (pas pendant la saisie de « 0, »).
  function freeErr(k: FreeKey): string {
    const n = parsePct(free[k])
    if (!isFinite(n) || (n === 0 && k !== 'losses')) return ''
    const { min, max } = BOUNDS[k]
    if (n >= min && n <= max && (k !== 'losses' || Number.isInteger(n))) return ''
    return k === 'losses' ? `Indique un nombre entre ${min} et ${max}.` : `Indique un pourcentage entre ${fmtNum(min)} et ${fmtNum(max)}\u00a0%.`
  }

  // Rythme personnalisé : pré-rempli avec le rythme actuel (celui du récap s'il existe déjà).
  function pickOwn() {
    const ans = aRef.current
    if (ans.style === 'own') return
    const r = rulesOf(ans)
    const trades = ans.ownTrades ?? r.max_trades_per_session
    const gap = ans.ownGap ?? r.min_time_between_entries_sec
    setOwn({ trades: String(trades), gap: fmtNum(Math.round(gap / 6) / 10) })
    choose({ style: 'own', ownTrades: trades, ownGap: gap })
  }
  function typeOwn(k: 'trades' | 'gap', raw: string) {
    const v = k === 'trades' ? raw.replace(/\D/g, '').slice(0, 3) : raw.replace(/[^0-9.,]/g, '').slice(0, 4)
    setOwn(o => ({ ...o, [k]: v }))
    const n = parsePct(v)
    const ok = isFinite(n) && n >= BOUNDS[k].min && n <= BOUNDS[k].max && (k !== 'trades' || Number.isInteger(n))
    choose(k === 'trades' ? { ownTrades: ok ? n : null } : { ownGap: ok ? Math.round(n * 60) : null })
  }
  function ownErr(): string {
    const t = parsePct(own.trades), g = parsePct(own.gap)
    if (own.trades !== '' && !(Number.isInteger(t) && t >= BOUNDS.trades.min && t <= BOUNDS.trades.max)) return `Indique entre ${BOUNDS.trades.min} et ${BOUNDS.trades.max} trades par session.`
    if (own.gap !== '' && !(isFinite(g) && g >= BOUNDS.gap.min && g <= BOUNDS.gap.max)) return `Indique un délai entre ${BOUNDS.gap.min} et ${BOUNDS.gap.max} minutes.`
    return ''
  }

  // Entrée dans un champ : même effet que le bouton Continuer (s'il est actif).
  const enterGo = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); keys.current.primary?.() } }
  const focusFree = () => cusRef.current?.focus()

  function proceed() {
    if (busy.current) return
    busy.current = true
    done.current.add(step)
    advance(step, aRef.current)
  }

  function back() {
    if (busy.current || step === 'welcome') return
    if (fromRecap.current) { fromRecap.current = false; return go('recap', 'b') }
    const prev = flow[idx - 1]
    if (prev) go(prev, 'b')
  }

  function edit(target: StepId) {
    fromRecap.current = true
    if (target === 'account') done.current.delete('steps')   // le compte se précise avec ses étapes
    if (target === 'hours') setCustomHours(aRef.current.hours === 'custom')
    go(target, 'b')
  }

  function togglePain(p: Pain) {
    const cur = aRef.current.pains
    update({ pains: cur.includes(p) ? cur.filter(x => x !== p) : [...cur, p] })
  }

  const customSizeNum = Number(customSize)

  function validateHours() {
    const { start, end } = aRef.current
    if (!start || !end || start >= end) { setHoursErr("L'heure de fin doit être après l'heure de début."); return }
    setHoursErr('')
    update({ hours: 'custom' })
    proceed()
  }

  async function saveRules() {
    if (saving) return
    const ans = aRef.current
    const r = rulesOf(ans)
    const pf = pfOf(ans)
    // Suivi du challenge (perte totale, objectif) : plan Max. Sinon les règles restent mémorisées.
    const usePF = !!(pf && isMax)
    const phase: 'p1' | 'p2' | 'funded' = ans.account === 'funded' ? 'funded' : (pf?.steps === 1 ? 'p1' : ans.phase)
    const snap = JSON.stringify([r, usePF, pf, phase, tz])
    if (savedSnap.current === snap) return proceed()   // retour arrière sans changement
    setSaving(true)
    setSaveErr('')
    try {
      if (preview) {
        await new Promise(res => setTimeout(res, 450))
      } else {
        const now = new Date().toISOString()
        const res = await saveRulesAction({
          ...r,
          timezone: tz,
          slack_webhook_url: null,
          prop_firm: usePF ? CUSTOM_PROPFIRM_ID : null,
          prop_firm_active: usePF,
          prop_firm_phase: phase,
          prop_firm_started_at: usePF ? now : null,
          prop_firm_phase_started_at: usePF ? now : null,
          ...(pf ? { detector_config: { __propfirm: pf } } : {}),
        })
        if ('error' in res) {
          setSaving(false)
          setSaveErr(`Enregistrement impossible (${res.error}). Réessaie dans un instant.`)
          return
        }
      }
      savedSnap.current = snap
      setSaving(false)
      proceed()
    } catch {
      setSaving(false)
      setSaveErr('Enregistrement impossible. Vérifie ta connexion et réessaie.')
    }
  }

  async function askNotif() {
    if (notif === 'asking') return
    if (preview) { setNotif('granted'); return }
    setNotif('asking')
    setNotif(await requestNotifications())
  }

  function leave(href: string) {
    if (leaving) return
    setLeaving(true)
    window.location.href = href
  }

  // ── Écrans ──
  function screen(): Screen {
    // Ligne « Autre » d'une liste de pourcentages : son champ est la réponse libre.
    const freeRow = (k: 'daily' | 'risk', i: number, aria: string) => {
      const on = free[k] !== '' && a[k] != null
      return (
        <label className={`ob-opt ob-free${on ? ' on' : ''}`} style={{ '--i': i } as CSSProperties}>
          <span className="ob-k" aria-hidden="true">{i + 1}</span>
          <span className="ob-ot"><b>Autre</b></span>
          {on && <span className="ob-oa">{eur(size * (a[k] as number) / 100)}</span>}
          <span className="ob-fin">
            <input ref={cusRef} inputMode="decimal" value={free[k]} aria-label={aria}
              onChange={e => typeFree(k, e.target.value)} onKeyDown={enterGo} />
            <i>%</i>
          </span>
        </label>
      )
    }
    switch (step) {
      case 'welcome':
        return {
          kicker: <span className="ob-badge"><i />{preview ? 'Aperçu, rien ne sera enregistré' : 'Compte créé'}</span>,
          title: <>{userName ? `Bienvenue ${userName}.` : 'Bienvenue sur Caldra.'}<span className="ob-h1-2">On règle Caldra sur ta façon de trader.</span></>,
          sub: 'Une dizaine de questions rapides, environ une minute. Tout reste modifiable ensuite dans Règles.',
          body: (
            <div className="ob-notifs" aria-hidden="true">
              <Notification1 i={0} time="il y a 3 min" title="Re-entrée impulsive" body="Nouveau trade 40 s après ta dernière sortie. Ton délai minimum est de 2 min." />
              <Notification1 i={1} time="maintenant" title="Perte max du jour à 80 %" body="Tu es à 800 € de pertes sur une limite de 1 000 €." />
            </div>
          ),
          cta: { label: 'Commencer', onClick: proceed },
        }

      case 'how':
        return {
          kicker: 'Comment ça marche',
          title: 'Caldra regarde chaque trade, pas seulement ton P&L.',
          body: (
            <ol className="ob-how">
              <li style={{ '--i': 0 } as CSSProperties}>
                <span className="ob-how-ic"><Ico d={P.chart} /></span>
                <div><b>Tu trades comme d'habitude</b><p>Sur ta plateforme, sans rien changer à ta méthode.</p></div>
              </li>
              <li style={{ '--i': 1 } as CSSProperties}>
                <span className="ob-how-ic"><Ico d={P.pulse} /></span>
                <div><b>Caldra lit chaque trade en direct</b><p>Taille, timing, séries de pertes, horaires : {isMax ? 23 : 14} comportements comparés à tes règles.</p></div>
              </li>
              <li style={{ '--i': 2 } as CSSProperties}>
                <span className="ob-how-ic"><Ico d={P.bell} /></span>
                <div><b>Une alerte au moment où ça compte</b><p>Dès que tu sors de tes règles, pendant la session. Pas le lendemain.</p></div>
              </li>
            </ol>
          ),
          cta: { label: 'Compris', onClick: proceed },
        }

      case 'account':
        return {
          kicker: 'Ton compte',
          title: 'Sur quel compte tu trades ?',
          body: (
            <div className="ob-opts">
              {ACCOUNTS.map((o, i) => <Opt key={o.id} i={i} on={a.account === o.id} label={o.label} sub={o.sub} onClick={() => choose({ account: o.id })} />)}
            </div>
          ),
          options: ACCOUNTS.map(o => () => choose({ account: o.id })),
          cta: { label: 'Continuer', onClick: proceed, disabled: !a.account },
          kbd: true,
        }

      case 'steps': {
        const pickSteps = (v: 1 | 2) => choose(v === 1 ? { steps: 1, phase: 'p1' } : { steps: 2 })
        return {
          kicker: 'Ton challenge',
          title: "Ton challenge se passe en combien d'étapes ?",
          body: (
            <>
              <div className="ob-opts">
                {STEP_OPTS.map((o, i) => <Opt key={o.v} i={i} on={a.steps === o.v} label={o.label} sub={o.sub} onClick={() => pickSteps(o.v)} />)}
              </div>
              {a.steps === 2 && (
                <div className="ob-seg-wrap">
                  <small id="ob-phase-l">Tu en es à quelle phase ?</small>
                  <div className="ob-seg" role="group" aria-labelledby="ob-phase-l">
                    {(['p1', 'p2'] as const).map(ph => (
                      <button key={ph} type="button" className={a.phase === ph ? 'on' : undefined} aria-pressed={a.phase === ph} onClick={() => choose({ phase: ph })}>
                        {ph === 'p1' ? 'Phase 1' : 'Phase 2'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ),
          options: STEP_OPTS.map(o => () => pickSteps(o.v)),
          cta: { label: 'Continuer', onClick: proceed, disabled: !a.steps },
        }
      }

      case 'size': {
        const ownSize = customSize !== '' ? !!a.size : !!a.size && !SIZES.includes(a.size)
        return {
          kicker: 'Ton compte',
          title: 'Quelle est la taille de ton compte ?',
          body: (
            <>
              <div className="ob-tiles">
                {SIZES.map((v, i) => (
                  <button key={v} type="button" className={`ob-tile${a.size === v && !ownSize ? ' on' : ''}`} style={{ '--i': i } as CSSProperties}
                    aria-pressed={a.size === v && !ownSize} onClick={() => { setCustomSize(''); choose({ size: v }) }}>{eur(v)}</button>
                ))}
              </div>
              <label className={`ob-custom${ownSize ? ' on' : ''}`}>
                <span className="ob-custom-l">Autre montant</span>
                <input ref={cusRef} className="ob-in" inputMode="numeric" aria-label="Autre montant, en euros"
                  value={customSize ? nf.format(customSizeNum) : (a.size && !SIZES.includes(a.size) ? nf.format(a.size) : '')}
                  onChange={e => typeCustomSize(e.target.value)} onKeyDown={enterGo} />
                <span className="ob-unit">€</span>
              </label>
            </>
          ),
          options: [...SIZES.map(v => () => { setCustomSize(''); choose({ size: v }) }), focusFree],
          cta: { label: 'Continuer', onClick: proceed, disabled: !a.size },
        }
      }

      case 'pfrules': {
        const funded = a.account === 'funded'
        const steps = stepsOf(a)
        const err = draftError(pfDraft, a)
        const field = (k: keyof PfDraft, label: string, hint: string, i: number) => {
          const n = parsePct(pfDraft[k])
          const ok = isFinite(n) && n > 0
          return (
            <label key={k} className="ob-pf-row" style={{ '--i': i } as CSSProperties}>
              <span className="ob-pf-l"><b>{label}</b><small className={ok ? 'v' : undefined}>{ok ? `soit ${eur(size * n / 100)}` : hint}</small></span>
              <span className="ob-pf-in">
                <input inputMode="decimal" value={pfDraft[k]} aria-label={`${label}, en pourcentage`}
                  onChange={e => { const v = e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5); setPfDraft(d => ({ ...d, [k]: v })) }}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitPf() } }} />
                <i>%</i>
              </span>
            </label>
          )
        }
        return {
          kicker: funded ? 'Ton compte financé' : 'Ton challenge',
          title: funded ? 'Quelles sont les limites de ton compte ?' : 'Quelles sont les règles de ton challenge ?',
          body: (
            <>
              <div className="ob-pf">
                {field('daily', 'Perte max sur une journée', 'Ce que la firme tolère en un jour.', 0)}
                {field('total', 'Perte max totale', 'Sur toute la durée du compte.', 1)}
                {!funded && field('target1', steps === 1 ? 'Objectif de profit' : 'Objectif de la phase 1', 'Le gain à atteindre pour valider.', 2)}
                {!funded && steps === 2 && field('target2', 'Objectif de la phase 2', 'Le gain à atteindre pour valider.', 3)}
              </div>
              {err && <p className="ob-err">{err}</p>}
              {!isMax && <p className="ob-note">Avec ton plan actuel, Caldra applique ta perte max du jour. Le suivi de la perte totale et de l'objectif fait partie du plan Max.</p>}
            </>
          ),
          cta: { label: 'Continuer', onClick: commitPf, disabled: err !== null },
        }
      }

      case 'style': {
        const err = a.style === 'own' ? ownErr() : ''
        return {
          kicker: 'Ta façon de trader',
          title: 'Comment tu trades ?',
          body: (
            <>
              <div className="ob-opts">
                {STYLES.map((o, i) => <Opt key={o.id} i={i} on={a.style === o.id} label={o.label} sub={o.sub} onClick={() => choose({ style: o.id })} />)}
                <Opt i={STYLES.length} on={a.style === 'own'} label="Mon propre rythme" onClick={pickOwn} />
              </div>
              {a.style === 'own' && (
                <div className="ob-pf ob-more">
                  <label className="ob-pf-row" style={{ '--i': 0 } as CSSProperties}>
                    <span className="ob-pf-l"><b>Trades max par session</b></span>
                    <span className="ob-pf-in">
                      <input ref={cusRef} inputMode="numeric" value={own.trades} aria-label="Trades max par session"
                        onChange={e => typeOwn('trades', e.target.value)} onKeyDown={enterGo} />
                    </span>
                  </label>
                  <label className="ob-pf-row" style={{ '--i': 1 } as CSSProperties}>
                    <span className="ob-pf-l"><b>Délai entre deux trades</b></span>
                    <span className="ob-pf-in">
                      <input inputMode="decimal" value={own.gap} aria-label="Délai minimum entre deux trades, en minutes"
                        onChange={e => typeOwn('gap', e.target.value)} onKeyDown={enterGo} />
                      <i>min</i>
                    </span>
                  </label>
                </div>
              )}
              {err && <p className="ob-err">{err}</p>}
            </>
          ),
          options: [...STYLES.map(o => () => choose({ style: o.id })), pickOwn],
          cta: { label: 'Continuer', onClick: proceed, disabled: !a.style || (a.style === 'own' && (a.ownTrades == null || a.ownGap == null)) },
        }
      }

      case 'pains':
        return {
          kicker: 'Ta façon de trader',
          title: "Qu'est-ce qui te coûte le plus ?",
          body: (
            <div className="ob-opts">
              {PAINS.map((p, i) => <Opt key={p.id} i={i} multi on={a.pains.includes(p.id)} label={p.label} onClick={() => togglePain(p.id)} />)}
            </div>
          ),
          options: PAINS.map(p => () => togglePain(p.id)),
          cta: { label: a.pains.length ? 'Continuer' : 'Rien de tout ça', onClick: proceed },
        }

      case 'daily':
        return {
          kicker: 'Ton risque',
          title: 'Combien tu acceptes de perdre sur une journée, au maximum ?',
          body: (
            <>
              <div className="ob-opts">
                {DAILY.map((o, i) => <Opt key={o.v} i={i} on={a.daily === o.v && !free.daily} label={pct(o.v)} sub={o.sub} aside={eur(size * o.v / 100)} onClick={() => pickPreset('daily', o.v)} />)}
                {freeRow('daily', DAILY.length, 'Autre perte max sur une journée, en pourcentage')}
              </div>
              {freeErr('daily') && <p className="ob-err">{freeErr('daily')}</p>}
            </>
          ),
          options: [...DAILY.map(o => () => pickPreset('daily', o.v)), focusFree],
          cta: { label: 'Continuer', onClick: proceed, disabled: !a.daily },
        }

      case 'risk':
        return {
          kicker: 'Ton risque',
          title: 'Et sur un seul trade ?',
          body: (
            <>
              <div className="ob-opts">
                {RISK.map((o, i) => <Opt key={o.v} i={i} on={a.risk === o.v && !free.risk} label={pct(o.v)} sub={o.sub} aside={eur(size * o.v / 100)} onClick={() => pickPreset('risk', o.v)} />)}
                {freeRow('risk', RISK.length, 'Autre risque par trade, en pourcentage')}
              </div>
              {freeErr('risk') && <p className="ob-err">{freeErr('risk')}</p>}
            </>
          ),
          options: [...RISK.map(o => () => pickPreset('risk', o.v)), focusFree],
          cta: { label: 'Continuer', onClick: proceed, disabled: !a.risk },
        }

      case 'losses':
        return {
          kicker: 'Ta discipline',
          title: "Après combien de pertes d'affilée veux-tu une alerte ?",
          body: (
            <>
              <div className="ob-tiles four">
                {LOSSES.map((n, i) => (
                  <button key={n} type="button" className={`ob-tile big${a.losses === n && !free.losses ? ' on' : ''}`} style={{ '--i': i } as CSSProperties}
                    aria-pressed={a.losses === n && !free.losses} onClick={() => pickPreset('losses', n)}>{n}<small>pertes</small></button>
                ))}
              </div>
              <label className={`ob-custom${free.losses !== '' && a.losses != null ? ' on' : ''}`}>
                <span className="ob-custom-l">Autre nombre</span>
                <input ref={cusRef} className="ob-in" inputMode="numeric" value={free.losses} aria-label="Autre nombre de pertes d'affilée"
                  onChange={e => typeFree('losses', e.target.value)} onKeyDown={enterGo} />
                <span className="ob-unit">{free.losses === '1' ? 'perte' : 'pertes'}</span>
              </label>
              {freeErr('losses') && <p className="ob-err">{freeErr('losses')}</p>}
            </>
          ),
          options: [...LOSSES.map(n => () => pickPreset('losses', n)), focusFree],
          cta: { label: 'Continuer', onClick: proceed, disabled: !a.losses },
        }

      case 'hours': {
        const presets = HOURS.map(h => ({ ...h, ...hoursRange(h, tz) }))
        const pickPresetHours = (h: typeof presets[number]) => { setCustomHours(false); setHoursErr(''); choose({ hours: h.id, start: h.start, end: h.end }) }
        const pickCustom = () => { setHoursErr(''); setCustomHours(true) }
        const onTimeKey = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); validateHours() } }
        return {
          kicker: `Ta session, ${tzHour(tz)}`,
          title: 'Quand est-ce que tu trades ?',
          body: (
            <>
              <div className="ob-opts">
                {presets.map((h, i) => (
                  <Opt key={h.id} i={i} on={!customHours && a.hours === h.id} label={h.label} aside={`${h.start} – ${h.end}`} onClick={() => pickPresetHours(h)} />
                ))}
                <label className={`ob-opt ob-free ob-free-h${customHours ? ' on' : ''}`} style={{ '--i': presets.length } as CSSProperties} onClick={pickCustom}>
                  <span className="ob-k" aria-hidden="true">{presets.length + 1}</span>
                  <span className="ob-ot"><b>Mes horaires</b></span>
                  <span className="ob-hrs">
                    <span className="ob-fin t">
                      <input ref={cusRef} type="time" value={a.start} aria-label="Début de ta session" onKeyDown={onTimeKey}
                        onChange={e => { pickCustom(); update({ start: e.target.value }) }} />
                    </span>
                    <span className="ob-hrs-sep" aria-hidden="true">–</span>
                    <span className="ob-fin t">
                      <input type="time" value={a.end} aria-label="Fin de ta session" onKeyDown={onTimeKey}
                        onChange={e => { pickCustom(); update({ end: e.target.value }) }} />
                    </span>
                  </span>
                </label>
              </div>
              {hoursErr && <p className="ob-err">{hoursErr}</p>}
            </>
          ),
          options: [...presets.map(h => () => pickPresetHours(h)), () => { pickCustom(); focusFree() }],
          cta: customHours ? { label: 'Continuer', onClick: validateHours } : { label: 'Continuer', onClick: proceed, disabled: !a.hours },
        }
      }

      case 'recap': {
        const pf = pfOf(a)
        const accLabel = a.account === 'perso' ? 'Capital personnel'
          : a.account === 'funded' ? 'Compte financé'
          : stepsOf(a) === 1 ? 'Challenge en 1 étape' : `Challenge en 2 étapes, phase ${a.phase === 'p2' ? 2 : 1}`
        const rows: { label: string; value: string; extra?: string; to: StepId }[] = [
          { label: 'Compte', value: accLabel, to: 'account' },
          { label: 'Taille du compte', value: eur(rules.account_size), to: 'size' },
          { label: 'Perte max par jour', value: pct(rules.max_daily_drawdown_pct), extra: eur(rules.account_size * rules.max_daily_drawdown_pct / 100), to: pf ? 'pfrules' : 'daily' },
          ...(pf ? [{ label: 'Perte max totale', value: pct(pf.total), extra: eur(rules.account_size * pf.total / 100), to: 'pfrules' as StepId }] : []),
          ...(pf && a.account === 'challenge'
            ? [{ label: 'Objectif de profit', value: pf.steps === 1 ? `+${pct(pf.target1)}` : `+${pct(pf.target1)} puis +${pct(pf.target2)}`, to: 'pfrules' as StepId }]
            : []),
          { label: 'Risque max par trade', value: pct(rules.max_risk_per_trade_pct), extra: eur(rules.account_size * rules.max_risk_per_trade_pct / 100), to: 'risk' },
          { label: "Pertes d'affilée avant alerte", value: String(rules.max_consecutive_losses), to: 'losses' },
          { label: 'Trades max par session', value: String(rules.max_trades_per_session), to: 'style' },
          { label: 'Délai entre deux trades', value: gapLabel(rules.min_time_between_entries_sec), to: 'style' },
          { label: 'Horaires', value: `${a.start} – ${a.end}`, extra: tzCity(tz), to: 'hours' },
        ]
        if (rules.require_stop_loss) rows.push({ label: 'Stop-loss exigé', value: 'Oui', to: 'pains' })
        const watch: Record<Pain, string> = {
          reentry: `Re-entrée impulsive : ${gapLabel(rules.min_time_between_entries_sec)} minimum entre deux trades.`,
          sizing: 'Sizing de revanche : alerte si ta taille augmente après une perte.',
          overtrade: `Overtrading : ${rules.max_trades_per_session} trades max par session.`,
          stop: 'Stop-loss : alerte pour chaque trade fermé sans stop.',
          streak: `Série de pertes : alerte dès ${rules.max_consecutive_losses} pertes d'affilée.`,
        }
        return {
          kicker: 'Récapitulatif',
          title: 'Tes garde-fous sont prêts.',
          sub: 'Touche une ligne pour la modifier.',
          body: (
            <>
              <div className="ob-sum">
                {rows.map((r, i) => (
                  <button key={r.label} type="button" className="ob-row" style={{ '--i': i } as CSSProperties} onClick={() => edit(r.to)} aria-label={`Modifier : ${r.label}`}>
                    <span>{r.label}</span>
                    <b>{r.value}{r.extra && <small>{r.extra}</small>}</b>
                    <Ico d={P.chev} />
                  </button>
                ))}
              </div>
              {a.pains.length > 0 && (
                <div className="ob-watch">
                  <h2>Surveillance renforcée</h2>
                  <ul>{a.pains.map(p => <li key={p}><Ico d={P.check} />{watch[p]}</li>)}</ul>
                </div>
              )}
              {saveErr && <p className="ob-err">{saveErr}</p>}
            </>
          ),
          cta: { label: saving ? 'Enregistrement…' : 'Enregistrer mes règles', onClick: saveRules, disabled: saving },
        }
      }

      case 'notif':
        return {
          kicker: 'Notifications',
          title: 'Sois prévenu même quand Caldra est fermé.',
          body: (
            <>
              <div className="ob-notifs one" aria-hidden="true">
                <Notification1 i={0} time="maintenant" title="Sizing de revanche" body="Taille ×2,5 juste après une perte. Ton risque sur ce trade : 2,4 %." />
              </div>
              {notif === 'granted' && <p className="ob-ok"><Ico d={P.check} />Notifications activées.</p>}
              {notif === 'ios' && <p className="ob-hint">Sur iPhone, ajoute d'abord Caldra à ton écran d'accueil (bouton Partager, puis « Sur l'écran d'accueil »). Tu activeras ensuite les notifications depuis l'app.</p>}
              {notif === 'denied' && <p className="ob-hint">Les notifications sont bloquées pour ce site. Tu pourras les autoriser plus tard dans les réglages du navigateur, puis avec la cloche du dashboard.</p>}
              {notif === 'unsupported' && <p className="ob-hint">Ce navigateur ne gère pas les notifications. Les alertes restent visibles dans le dashboard, et sur Discord ou Telegram si tu les connectes.</p>}
            </>
          ),
          cta: notif === 'idle' || notif === 'asking'
            ? { label: notif === 'asking' ? 'En attente de ta réponse…' : 'Activer les notifications', onClick: askNotif, disabled: notif === 'asking' }
            : { label: 'Continuer', onClick: proceed },
          secondary: notif === 'idle' ? { label: 'Plus tard', onClick: proceed } : undefined,
        }

      case 'platform':
        return {
          kicker: 'Dernière étape',
          title: "D'où viennent tes trades ?",
          body: (
            <div className="ob-opts">
              {PLATFORMS.map((p, i) => (
                <Opt key={p.id} i={i} nav lead={<span className="ob-lg">{p.logo}</span>} label={p.label} sub={p.sub} onClick={() => leave(p.href)} />
              ))}
            </div>
          ),
          options: PLATFORMS.map(p => () => leave(p.href)),
          cta: { label: leaving ? 'Ouverture…' : 'Je connecterai plus tard', onClick: () => leave('/dashboard'), ghost: true, disabled: leaving },
        }
    }
  }

  const s = screen()
  keys.current = { options: s.options ?? [], primary: s.cta && !s.cta.disabled ? s.cta.onClick : undefined, back }

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <main className="ob">
        <header className="ob-top">
          <div />
          <div className="ob-logo"><b>CALDRA</b><span>SESSION</span></div>
          <div className="ob-top-r">{preview && <span className="ob-pill">Aperçu</span>}</div>
        </header>
        <div className="ob-prog" role="progressbar" aria-label="Progression" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <i style={{ width: `${Math.max(3, progress * 100)}%` }} />
        </div>
        <div className="ob-stage">
          <section key={step} className={`ob-col ob-screen ${dir}`} aria-labelledby="ob-h1">
            {s.kicker && <div className="ob-kick">{s.kicker}</div>}
            <h1 id="ob-h1" ref={h1Ref} tabIndex={-1} className="ob-h1">{s.title}</h1>
            {s.sub && <p className="ob-sub">{s.sub}</p>}
            {s.body && <div className="ob-body">{s.body}</div>}
            {(s.cta || s.secondary || step !== 'welcome') && (
              <div className="ob-foot">
                <div className="ob-foot-row">
                  {step !== 'welcome' && (
                    <button type="button" className="ob-btn ghost ob-ret" onClick={back} aria-label={fromRecap.current ? 'Retour au récapitulatif' : 'Revenir à la question précédente'}>
                      <Ico d={P.back} />{fromRecap.current ? 'Retour au récap' : 'Retour'}
                    </button>
                  )}
                  {s.cta && (
                    <button type="button" className={`ob-btn ob-main${s.cta.ghost ? ' ghost' : ''}`} onClick={s.cta.onClick} disabled={s.cta.disabled}>{s.cta.label}</button>
                  )}
                </div>
                {s.secondary && <button type="button" className="ob-link" onClick={s.secondary.onClick}>{s.secondary.label}</button>}
              </div>
            )}
            {s.kbd && <p className="ob-kbd">Astuce : réponds avec les touches <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>, <kbd>Entrée</kbd> pour continuer, <kbd>Échap</kbd> pour revenir.</p>}
          </section>
        </div>
      </main>
    </>
  )
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const EASE = 'cubic-bezier(.2,.8,.2,1)'
const css = `
  html,body{background:#000;margin:0}
  .ob,.ob *,.ob *::before,.ob *::after{box-sizing:border-box}
  .ob{position:relative;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;background:#000;color:#fff;font-family:${SANS};-webkit-font-smoothing:antialiased}
  .ob::before{content:'';position:fixed;inset:0;pointer-events:none;background:radial-gradient(60% 40% at 50% -6%,rgba(255,255,255,.07),transparent 70%)}
  .ob svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}

  .ob-top{position:sticky;top:0;z-index:5;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;height:60px;padding:0 18px;background:rgba(0,0,0,.8);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
  .ob-top-r{display:flex;justify-content:flex-end}
  .ob-logo{display:flex;align-items:baseline;gap:9px}
  .ob-logo b{font-size:13px;letter-spacing:8px;font-weight:600;color:#fff}
  .ob-logo span{font-size:7px;letter-spacing:3px;color:${C.v};font-weight:600}
  .ob-pill{font-size:11.5px;color:${C.td};border:1px solid ${C.b};border-radius:999px;padding:5px 10px;white-space:nowrap}
  .ob-prog{position:sticky;top:60px;z-index:5;height:2px;background:rgba(255,255,255,.07)}
  .ob-prog i{display:block;height:100%;background:#fff;border-radius:0 2px 2px 0;transition:width .5s ${EASE}}

  .ob-stage{position:relative;flex:1;display:flex;justify-content:center;padding:clamp(32px,9vh,92px) 20px 56px}
  .ob-col{width:100%;max-width:540px;display:flex;flex-direction:column}
  .ob-screen.f{animation:obInF .45s ${EASE} both}
  .ob-screen.b{animation:obInB .45s ${EASE} both}
  @keyframes obInF{from{opacity:0;transform:translateX(26px)}to{opacity:1;transform:none}}
  @keyframes obInB{from{opacity:0;transform:translateX(-26px)}to{opacity:1;transform:none}}
  @keyframes obUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}

  .ob-kick{font-size:13px;color:${C.te};margin-bottom:12px}
  .ob-badge{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:${C.tm};border:1px solid ${C.b};border-radius:999px;padding:5px 12px 5px 10px;background:${C.sf}}
  .ob-badge i{width:7px;height:7px;border-radius:50%;background:${C.g};box-shadow:0 0 0 3px rgba(63,203,127,.15)}
  .ob-h1{font-size:31px;line-height:1.16;letter-spacing:-.022em;font-weight:600;margin:0;color:#fff;outline:none}
  .ob-h1-2{display:block;color:${C.td}}
  .ob-sub{font-size:15.5px;line-height:1.55;color:${C.td};margin:12px 0 0}
  .ob-body{margin-top:28px}

  .ob-opts{display:flex;flex-direction:column;gap:10px}
  .ob-opts.two{display:grid;grid-template-columns:1fr 1fr}
  .ob-opts>*,.ob-tiles>*,.ob-pf>*,.ob-sum>*{animation:obUp .45s ${EASE} both;animation-delay:calc(var(--i,0) * 40ms + 70ms)}
  .ob-opt{display:flex;align-items:center;gap:14px;width:100%;text-align:left;padding:15px 16px;border:1px solid ${C.b};border-radius:14px;background:${C.sf};color:#fff;font:inherit;cursor:pointer;transition:border-color .15s,background .15s,transform .15s}
  .ob-opt:hover{border-color:${C.b3};background:${C.sf2}}
  .ob-opt:active{transform:scale(.99)}
  .ob-opt:focus-visible,.ob-tile:focus-visible,.ob-row:focus-visible,.ob-btn:focus-visible,.ob-link:focus-visible{outline:2px solid ${C.v};outline-offset:2px}
  .ob-opt.on{border-color:#fff;background:rgba(255,255,255,.045)}
  .ob-k{flex-shrink:0;width:24px;height:24px;border-radius:7px;border:1px solid ${C.b2};display:inline-flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:500;color:${C.te};transition:all .15s}
  .ob-opt.on .ob-k{background:#fff;border-color:#fff;color:#000}
  .ob-ot{flex:1;min-width:0}
  .ob-ot b{display:block;font-size:15px;font-weight:500;line-height:1.3}
  .ob-ot small{display:block;font-size:13px;line-height:1.45;color:${C.td};margin-top:3px}
  .ob-oa{flex-shrink:0;font-size:14px;font-weight:500;color:${C.v};font-variant-numeric:tabular-nums;white-space:nowrap}
  .ob-ck{flex-shrink:0;width:20px;height:20px;border-radius:50%;border:1px solid ${C.b2};display:inline-flex;align-items:center;justify-content:center;transition:all .15s}
  .ob-opt.multi .ob-ck{border-radius:6px}
  .ob-ck svg{width:12px;height:12px;stroke:#000;stroke-width:2.8;opacity:0;transform:scale(.6);transition:all .18s}
  .ob-opt.on .ob-ck{background:#fff;border-color:#fff}
  .ob-opt.on .ob-ck svg{opacity:1;transform:none}
  .ob-go{flex-shrink:0;width:16px;height:16px;color:${C.te};transition:transform .15s,color .15s}
  .ob-opt:hover .ob-go{color:#fff;transform:translateX(2px)}
  .ob-lg{flex-shrink:0;width:42px;height:42px;border-radius:11px;border:1px solid ${C.b2};background:${C.sf2};display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;letter-spacing:.03em;color:${C.tm}}
  .ob-opt.soon{cursor:default;opacity:.45}
  .ob-opt.soon:hover{border-color:${C.b};background:${C.sf}}

  .ob-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
  .ob-tiles.four{grid-template-columns:repeat(4,1fr)}
  .ob-tile{padding:18px 10px;border:1px solid ${C.b};border-radius:14px;background:${C.sf};color:#fff;font:inherit;font-size:16px;font-weight:500;font-variant-numeric:tabular-nums;cursor:pointer;transition:border-color .15s,background .15s,transform .15s}
  .ob-tile:hover{border-color:${C.b3};background:${C.sf2}}
  .ob-tile:active{transform:scale(.98)}
  .ob-tile.on{border-color:#fff;background:rgba(255,255,255,.045)}
  .ob-tile.big{font-size:30px;font-weight:600;letter-spacing:-.02em;padding:20px 8px 16px}
  .ob-tile small{display:block;font-size:12px;font-weight:400;letter-spacing:0;color:${C.te};margin-top:4px}
  /* Réponse libre sous des tuiles : libellé à gauche, valeur à droite (pas de texte indicatif) */
  .ob-custom{display:flex;align-items:center;gap:10px;margin-top:12px;padding:5px 16px;border:1px solid ${C.b};border-radius:14px;background:${C.sf};cursor:text;transition:border-color .15s,background .15s;animation:obUp .45s ${EASE} .3s both}
  .ob-custom:hover{border-color:${C.b3}}
  .ob-custom:focus-within{border-color:${C.b3}}
  .ob-custom.on{border-color:#fff;background:rgba(255,255,255,.045)}
  .ob-custom-l{flex-shrink:0;font-size:15px;font-weight:500;color:#fff}
  .ob-in{flex:1;min-width:0;padding:10px 0;border:0;outline:0;background:transparent;color:#fff;font:inherit;font-size:16px;font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
  .ob-unit{font-size:14px;color:${C.te}}

  /* Réponse libre dans une liste : une ligne d'option qui porte son champ */
  .ob-free{cursor:text}
  .ob-free:active{transform:none}
  .ob-fin{flex-shrink:0;display:flex;align-items:center;gap:6px;width:92px;height:40px;padding:0 12px;border:1px solid ${C.b2};border-radius:11px;background:#000;transition:border-color .15s,box-shadow .15s}
  .ob-fin:focus-within{border-color:${C.v};box-shadow:0 0 0 3px rgba(153,132,216,.18)}
  .ob-fin input{width:100%;min-width:0;padding:0;border:0;outline:0;background:transparent;color:#fff;font:inherit;font-size:17px;font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
  .ob-fin i{font-style:normal;font-size:14px;color:${C.te}}
  .ob-fin.t{width:auto;padding:0 8px}
  .ob-fin.t input{width:auto;min-width:58px;font-size:16px;text-align:center;color-scheme:dark}
  .ob-free-h{flex-wrap:wrap;row-gap:10px}
  .ob-free-h .ob-ot{flex:1 0 auto}
  .ob-hrs{display:flex;align-items:center;gap:8px;margin-left:auto}
  .ob-hrs-sep{color:${C.te}}
  .ob-more{margin-top:12px;animation:obUp .35s ${EASE} both}

  .ob-notifs{display:flex;flex-direction:column;gap:10px}
  .ob-nt{display:flex;gap:12px;padding:14px 16px;border:1px solid ${C.b2};border-radius:18px;background:rgba(22,23,28,.92);box-shadow:0 18px 50px rgba(0,0,0,.5);animation:obDrop .7s ${EASE} both;animation-delay:calc(var(--i,0) * 700ms + 350ms)}
  .ob-notifs .ob-nt:first-child:not(:last-child){opacity:.62}
  @keyframes obDrop{from{opacity:0;transform:translateY(-14px) scale(.97)}to{transform:none}}
  .ob-nt-ic{flex-shrink:0;width:36px;height:36px;border-radius:10px;background:#fff;color:#000;display:inline-flex;align-items:center;justify-content:center;font-size:16px;font-weight:700}
  .ob-nt-tx{flex:1;min-width:0}
  .ob-nt-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
  .ob-nt-h b{font-size:12.5px;font-weight:500;color:${C.td}}
  .ob-nt-h small{font-size:11.5px;color:${C.te}}
  .ob-nt strong{display:block;font-size:14px;font-weight:600;margin-top:2px}
  .ob-nt p{margin:2px 0 0;font-size:13.5px;line-height:1.45;color:${C.tm}}

  .ob-how{list-style:none;margin:0;padding:0;border:1px solid ${C.b};border-radius:16px;background:${C.sf};overflow:hidden}
  .ob-how li{display:flex;gap:14px;padding:18px;border-top:1px solid ${C.b};animation:obUp .5s ${EASE} both;animation-delay:calc(var(--i,0) * 140ms + 120ms)}
  .ob-how li:first-child{border-top:0}
  .ob-how-ic{flex-shrink:0;width:38px;height:38px;border-radius:11px;border:1px solid ${C.b2};display:inline-flex;align-items:center;justify-content:center;color:#fff}
  .ob-how-ic svg{width:18px;height:18px;stroke-width:1.7}
  .ob-how b{display:block;font-size:15px;font-weight:500}
  .ob-how p{margin:4px 0 0;font-size:13.5px;line-height:1.5;color:${C.td}}

  .ob-seg-wrap{margin-top:18px;animation:obUp .35s ${EASE} both}
  .ob-seg-wrap>small{display:block;font-size:13.5px;color:${C.td};margin-bottom:10px}
  .ob-seg{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .ob-seg button{height:48px;border:1px solid ${C.b};border-radius:13px;background:${C.sf};color:${C.td};font:inherit;font-size:15px;font-weight:500;cursor:pointer;transition:border-color .15s,background .15s,color .15s}
  .ob-seg button:hover{border-color:${C.b3};color:#fff}
  .ob-seg button.on{border-color:#fff;color:#fff;background:rgba(255,255,255,.045)}
  .ob-seg button:focus-visible{outline:2px solid ${C.v};outline-offset:2px}

  .ob-pf{border:1px solid ${C.b};border-radius:16px;background:${C.sf};overflow:hidden}
  .ob-pf-row{display:flex;align-items:center;gap:14px;padding:14px 16px;border-top:1px solid ${C.b};cursor:text}
  .ob-pf-row:first-child{border-top:0}
  .ob-pf-l{flex:1;min-width:0}
  .ob-pf-l b{display:block;font-size:15px;font-weight:500;line-height:1.3}
  .ob-pf-l small{display:block;margin-top:3px;font-size:13px;line-height:1.4;color:${C.te}}
  .ob-pf-l small.v{color:${C.v};font-variant-numeric:tabular-nums}
  .ob-pf-in{flex-shrink:0;display:flex;align-items:center;gap:6px;width:100px;height:46px;padding:0 13px;border:1px solid ${C.b2};border-radius:12px;background:#000;transition:border-color .15s,box-shadow .15s}
  .ob-pf-in:focus-within{border-color:${C.v};box-shadow:0 0 0 3px rgba(153,132,216,.18)}
  .ob-pf-in input{width:100%;min-width:0;padding:0;border:0;outline:0;background:transparent;color:#fff;font:inherit;font-size:18px;font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
  .ob-pf-in i{font-style:normal;font-size:15px;color:${C.te}}
  .ob-note{margin:14px 0 0;font-size:12.5px;line-height:1.5;color:${C.te}}

  .ob-sum{border:1px solid ${C.b};border-radius:16px;background:${C.sf};overflow:hidden}
  .ob-row{display:flex;align-items:center;gap:12px;width:100%;padding:13px 16px;border:0;border-top:1px solid ${C.b};background:transparent;color:#fff;font:inherit;text-align:left;cursor:pointer;transition:background .15s}
  .ob-row:first-child{border-top:0}
  .ob-row:hover{background:${C.sf2}}
  .ob-row>span{flex:1;min-width:0;font-size:14px;color:${C.td}}
  .ob-row b{font-size:14.5px;font-weight:500;color:${C.v};font-variant-numeric:tabular-nums;text-align:right}
  .ob-row b small{margin-left:8px;font-size:13px;font-weight:400;color:${C.te}}
  .ob-row svg{flex-shrink:0;width:14px;height:14px;color:${C.te};transition:transform .15s,color .15s}
  .ob-row:hover svg{color:#fff;transform:translateX(2px)}
  .ob-watch{margin-top:14px;padding:16px;border:1px solid ${C.b};border-radius:16px;background:${C.sf};animation:obUp .45s ${EASE} .4s both}
  .ob-watch h2{margin:0 0 10px;font-size:13px;font-weight:500;color:${C.te}}
  .ob-watch ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px}
  .ob-watch li{display:flex;gap:10px;font-size:14px;line-height:1.45;color:${C.tm}}
  .ob-watch li svg{flex-shrink:0;width:16px;height:16px;margin-top:2px;color:${C.g};stroke-width:2.4}

  .ob-err{margin:12px 0 0;font-size:13.5px;line-height:1.5;color:${C.danger}}
  .ob-hint{margin:14px 0 0;padding:12px 14px;border:1px solid ${C.b};border-radius:12px;background:${C.sf};font-size:13.5px;line-height:1.5;color:${C.td}}
  .ob-ok{display:flex;align-items:center;gap:8px;margin:14px 0 0;font-size:14px;color:${C.g}}
  .ob-ok svg{width:16px;height:16px;stroke-width:2.4}

  .ob-foot{margin-top:28px;display:flex;flex-direction:column;align-items:stretch;gap:4px}
  .ob-foot-row{display:flex;gap:10px}
  .ob-foot-row .ob-main{flex:1;min-width:0}
  .ob-ret{flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 18px 0 13px}
  .ob-ret svg{width:16px;height:16px}
  .ob-btn{height:50px;padding:0 22px;border:0;border-radius:13px;background:#fff;color:#000;font:inherit;font-size:15px;font-weight:600;cursor:pointer;transition:opacity .15s,transform .15s}
  .ob-btn:hover{opacity:.9}
  .ob-btn:active{transform:scale(.99)}
  .ob-btn:disabled{opacity:.45;cursor:default;transform:none}
  .ob-btn.sm{height:38px;padding:0 16px;border-radius:10px;font-size:13.5px}
  .ob-btn.ghost{background:transparent;color:${C.td};border:1px solid ${C.b2};font-weight:500}
  .ob-btn.ghost:hover{color:#fff;border-color:${C.b3};opacity:1}
  .ob-link{height:44px;border:0;background:transparent;color:${C.td};font:inherit;font-size:14px;cursor:pointer}
  .ob-link:hover{color:#fff}
  .ob-kbd{margin:18px 0 0;font-size:12px;color:${C.te};text-align:center}
  .ob-kbd kbd{font:inherit;padding:1px 6px;border:1px solid ${C.b2};border-radius:5px;color:${C.td}}

  @media (max-width:640px){
    .ob-top{height:56px;padding:0 14px}
    .ob-prog{top:56px}
    .ob-stage{padding:26px 18px 0}
    .ob-col{min-height:calc(100dvh - 58px - 26px)}
    .ob-h1{font-size:25px}
    .ob-sub{font-size:15px}
    .ob-body{margin-top:22px}
    .ob-opts.two{grid-template-columns:1fr}
    .ob-tiles{grid-template-columns:repeat(2,1fr)}
    .ob-tiles.four{grid-template-columns:repeat(4,1fr)}
    .ob-tile.big{font-size:26px;padding:16px 4px 13px}
    .ob-opt{padding:14px}
    .ob-pf-row{padding:13px 14px}
    .ob-pf-in{width:92px}
    .ob-foot{position:sticky;bottom:0;z-index:4;margin-top:auto;padding:18px 0 calc(16px + env(safe-area-inset-bottom));background:linear-gradient(to top,#000 74%,rgba(0,0,0,0))}
    .ob-body + .ob-foot,.ob-sub + .ob-foot{margin-top:auto}
  }
  @media (hover:none){.ob-k{display:none}.ob-kbd{display:none}.ob-fin.t input::-webkit-calendar-picker-indicator{display:none}}
  @media (prefers-reduced-motion:reduce){.ob *,.ob *::before,.ob *::after{animation:none!important;transition:none!important}}
`
