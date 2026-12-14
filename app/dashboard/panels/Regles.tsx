'use client'
import { useState, useRef, useContext } from 'react'
import { isMaxPlan, MAX_ONLY_DETECTORS } from '@/lib/plans'
import { DETECTOR_DEFS } from '@/lib/detectors'
import { PROPFIRM_PRESETS, PROPFIRM_PHASES, targetForPhase, readCustomPropFirm, customPreset, phasesFor, CUSTOM_PROPFIRM_ID, CUSTOM_DEFAULTS, type PropFirmPhase } from '@/lib/propfirms'
import { detectTz, TZ_GROUPS, tzLabel } from '@/lib/tz'
import { createPortal } from 'react-dom'
import { ThemeCtx, type TradingRules, PropFirmChip, DANGER } from '../ui'

// ── ReglesPanel ────────────────────────────────────────────────────────────────
// IMPORTANT : RuleGroup/RuleField sont au niveau MODULE (pas dans ReglesPanel). Définis
// à l'intérieur, ils étaient recréés à chaque frappe → React remontait l'input → perte
// du focus à chaque caractère.
function RuleGroup({ title, desc, children, tour, right }: { title: string; desc?: string; children: React.ReactNode; tour?: string; right?: React.ReactNode }) {
  return (
    <div className="sl-card" data-tour={tour}>
      <div className="sl-ct" style={desc ? { marginBottom: 6 } : undefined}><h2>{title}</h2>{right}</div>
      {desc && <p className="rg-desc">{desc}</p>}
      <div className="fm-rows">{children}</div>
    </div>
  )
}

function RuleField({ label, hint, unit, sw, children }: { label: string; hint?: string | null; unit?: string; sw?: boolean; children: React.ReactNode }) {
  return (
    <div className={`fm-row${sw ? ' sw' : ''}`}>
      <div className="fm-l"><span>{label}</span>{hint && <small>{hint}</small>}</div>
      <div className="fm-in">{children}{unit !== undefined && <span className="fm-unit">{unit}</span>}</div>
    </div>
  )
}

export default function ReglesPanel({ initial, plan, onSaved, onUpgrade }: { initial: TradingRules | null; plan?: string; onSaved?: (r: TradingRules) => void; onUpgrade?: () => void }) {
  const C = useContext(ThemeCtx)
  const isMaxRules = isMaxPlan(plan)
  const [detCfg, setDetCfg] = useState<Record<string, any>>((initial as any)?.detector_config || {})
  const detEnabled = (type: string) => detCfg[type]?.enabled !== false
  const setDetEnabled = (type: string, v: boolean) => { setDetCfg(p => ({ ...p, [type]: { ...p[type], enabled: v } })); setSave('idle') }
  const detThresh = (type: string, key: string, def: number) => { const x = Number(detCfg[type]?.[key]); return isFinite(x) && x > 0 ? x : def }
  const setDetThresh = (type: string, key: string, v: string) => { setDetCfg(p => ({ ...p, [type]: { ...p[type], [key]: v === '' ? undefined : Number(v) } })); setSave('idle') }
  // Préférence de notifications positives (stockée dans detector_config.__prefs,
  // pas une colonne DB → aucune migration). Activée par défaut, pour tous les plans.
  const positiveNudgesOn = (detCfg as any).__prefs?.positive_nudges !== false
  const setPositiveNudges = (v: boolean) => { setDetCfg(p => ({ ...p, __prefs: { ...(p.__prefs || {}), positive_nudges: v } })); setSave('idle') }
  const defaults: TradingRules = {
    max_daily_drawdown_pct: 3, max_consecutive_losses: 3,
    min_time_between_entries_sec: 120, session_start: '09:30',
    session_end: '16:00', max_trades_per_session: 10, max_risk_per_trade_pct: 1,
    account_size: 10000, slack_webhook_url: null, tz_offset_hours: 0, timezone: 'Europe/Paris',
    max_leverage: 30, require_stop_loss: false,
  }
  const [rules, setRules] = useState<TradingRules>(initial ?? defaults)
  const [save, setSave] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [propFirm, setPropFirm] = useState<string>((initial as any)?.prop_firm || '')
  // Horodatage de démarrage du compte prop firm : l'HEURE EXACTE d'activation/changement
  // de firme (timestamptz), conservée si on garde la même firme → la Session live repart
  // précisément à ce moment, et l'Analytique/Calendrier se scopent à partir de ce jour.
  const initialPropFirm = (initial as any)?.prop_firm || ''
  const initialPropStart = (initial as any)?.prop_firm_started_at || null
  // Début de la PHASE en cours (suivi de challenge live). Repli sur l'évaluation si absent.
  const initialPhaseStart = (initial as any)?.prop_firm_phase_started_at || initialPropStart
  const initialActive = (initial as any)?.prop_firm_active ?? !!(initial as any)?.prop_firm
  const [propFirmStart, setPropFirmStart] = useState<string | null>(initialPropStart)
  const [propFirmPhaseStart, setPropFirmPhaseStart] = useState<string | null>(initialPhaseStart)
  // Mode prop firm = on/off MÉMORISÉ : couper le mode garde la firme + la date d'activation
  // (rien n'est perdu). Fallback legacy : si le flag n'existe pas encore, on déduit de la firme.
  const [propActive, setPropActive] = useState<boolean>((initial as any)?.prop_firm_active ?? !!(initial as any)?.prop_firm)
  const [propPhase, setPropPhase] = useState<PropFirmPhase>(((initial as any)?.prop_firm_phase as PropFirmPhase) || 'p1')
  // Règles personnalisées (« Personnalisé », créées par l'onboarding) : 1 ou 2 étapes et les
  // pourcentages saisis par le trader, stockés dans detector_config.__propfirm. Valeurs brutes
  // pendant la saisie, assainies par readCustomPropFirm à l'affichage et à l'enregistrement.
  const [pfCustom, setPfCustom] = useState<Record<string, any>>(() => ({ ...readCustomPropFirm((initial as any)?.detector_config) }))
  const pfClean = () => readCustomPropFirm({ __propfirm: pfCustom })
  function setPfField(k: 'daily' | 'total' | 'target1' | 'target2' | 'minDays', v: string) {
    setPfCustom(p => ({ ...p, [k]: v }))
    if (k === 'daily') setRules(p => ({ ...p, max_daily_drawdown_pct: v as any }))   // une seule limite du jour
    setSave('idle')
  }
  function setPfSteps(n: 1 | 2) {
    setPfCustom(p => ({ ...p, steps: n, ...(n === 2 && !(Number(p.target2) > 0) ? { target2: CUSTOM_DEFAULTS[2].target2 } : {}) }))
    if (n === 1 && propPhase === 'p2') setPropPhase('p1')   // pas de Phase 2 en 1 étape
    setSave('idle')
  }
  // Confirmation in-app (modale Caldra) au lieu des boîtes natives du navigateur.
  const [confirmBox, setConfirmBox] = useState<{ title: string; body: string; confirmLabel: string; onConfirm: () => void } | null>(null)

  // Toggle on/off : activer sans firme encore choisie → l'utilisateur en sélectionne une ci-dessous ;
  // activer avec une firme déjà mémorisée sans date → on démarre maintenant ; couper ne perd rien.
  function togglePropMode(active: boolean) {
    setPropActive(active)
    if (active && propFirm && !propFirmStart) setPropFirmStart(new Date().toISOString())
    setSave('idle')
  }

  // Éditer à la main le drawdown journalier désélectionne le preset (la valeur diverge).
  const PROPFIRM_FIELDS: (keyof TradingRules)[] = ['max_daily_drawdown_pct']
  // En règles personnalisées, la limite du jour reste synchronisée au lieu de désélectionner.
  function set(k: keyof TradingRules, v: string) { setRules(p => ({ ...p, [k]: v })); if (PROPFIRM_FIELDS.includes(k)) { if (propFirm === CUSTOM_PROPFIRM_ID) setPfCustom(p => ({ ...p, daily: v })); else setPropFirm('') } setSave('idle') }
  function setBool(k: keyof TradingRules, v: boolean) { setRules(p => ({ ...p, [k]: v })); setSave('idle') }

  // Mode prop firm : cale le drawdown journalier max sur la règle de perte journalière
  // de la firme (seule vraie règle de prop firm reprise ; le reste = garde-fous Caldra).
  // Applique réellement le choix de firme (après confirmation si c'est un changement).
  // Mise à jour STAGÉE : l'utilisateur enregistre lui-même ensuite.
  function doApplyFirm(id: string) {
    let preset = id === CUSTOM_PROPFIRM_ID ? customPreset(pfClean()) : PROPFIRM_PRESETS.find(p => p.id === id)
    if (!preset) return
    // D'une firme connue vers « Personnalisé » : même challenge, on part des règles de la firme
    // (dates et phase conservées) pour les ajuster.
    const fromPreset = id === CUSTOM_PROPFIRM_ID ? PROPFIRM_PRESETS.find(p => p.id === propFirm) : undefined
    if (fromPreset) {
      const c = { steps: 2 as const, daily: fromPreset.daily, total: fromPreset.total, target1: fromPreset.target1, target2: fromPreset.target2, minDays: fromPreset.minDays }
      setPfCustom(c)
      preset = customPreset(c)
    }
    const isChange = !!propFirm && id !== propFirm && !fromPreset
    setPropFirm(id)
    setPropActive(true)   // choisir une firme = activer la vue prop firm
    if (isChange || (preset.steps === 1 && propPhase === 'p2')) setPropPhase('p1')   // nouvelle firme = nouveau challenge → Phase 1
    // Changement de firme = nouvelle évaluation + nouvelle phase → les DEUX dates repartent.
    // Même firme qu'avant (ou passage en Personnalisé) → on garde les horodatages.
    const sameFirm = id === initialPropFirm
    const now = new Date().toISOString()
    if (fromPreset) {
      setPropFirmStart(propFirmStart || now)
      setPropFirmPhaseStart(propFirmPhaseStart || propFirmStart || now)
    } else {
      setPropFirmStart(sameFirm ? (initialPropStart || now) : now)
      setPropFirmPhaseStart(sameFirm ? (initialPhaseStart || initialPropStart || now) : now)
    }
    const daily = preset.daily
    setRules(p => ({ ...p, max_daily_drawdown_pct: daily }))
    setSave('idle')
  }

  function applyPropFirm(id: string) {
    const known = id === CUSTOM_PROPFIRM_ID || PROPFIRM_PRESETS.some(p => p.id === id)
    if (!known) { setPropFirm(''); setPropFirmStart(null); setSave('idle'); return }
    // Changer de firme = nouveau challenge → confirmation via modale Caldra (pas la boîte
    // native). On STAGE le changement : l'utilisateur clique « Enregistrer » ensuite.
    // Passer d'une firme à « Personnalisé » garde le challenge en cours : pas de confirmation.
    const toCustomFromPreset = id === CUSTOM_PROPFIRM_ID && PROPFIRM_PRESETS.some(p => p.id === propFirm)
    if (propFirm && id !== propFirm && !toCustomFromPreset) {
      setConfirmBox({
        title: 'Changer de firme ?',
        body: 'Nouvelle firme = nouveau challenge. Ton objectif, tes marges, ton P&L de challenge, tes jours et ta phase repartent de zéro. Ton historique comportemental, lui, reste conservé.\n\nPense à enregistrer pour appliquer.',
        confirmLabel: 'Changer de firme',
        onConfirm: () => doApplyFirm(id),
      })
      return
    }
    doApplyFirm(id)
  }

  // Changer de phase = nouvelle évaluation (P1→P2→Funded) → objectif/marges/P&L/jours
  // repartent de zéro (nouvelle date de démarrage). Comportemental conservé. STAGÉ.
  function changePhase(ph: PropFirmPhase) {
    if (ph === propPhase) return
    const label = PROPFIRM_PHASES.find(p => p.id === ph)?.label ?? ph
    // Funded = nouveau stade (argent réel) → reset suivi de challenge ET Analytique (les 2
    // dates). P1→P2 = même évaluation qui continue → seul le suivi de challenge repart
    // (phase), l'Analytique garde toute l'évaluation (date d'éval inchangée).
    const isFunded = ph === 'funded'
    const body = isFunded
      ? 'Passage en compte financé = nouveau stade. Ton suivi de challenge ET ton Analytique repartent de zéro. Ton historique comportemental reste conservé.\n\nPense à enregistrer pour appliquer.'
      : 'Nouvelle phase = ton objectif, tes marges et ton P&L de challenge repartent de zéro. Ton Analytique, elle, garde toute ton évaluation (Phase 1 + 2). Ton historique comportemental reste conservé.\n\nPense à enregistrer pour appliquer.'
    setConfirmBox({
      title: `Passer en ${label} ?`,
      body,
      confirmLabel: `Passer en ${label}`,
      onConfirm: () => {
        const now = new Date().toISOString()
        setPropPhase(ph)
        setPropFirmPhaseStart(now)            // le suivi de challenge repart à chaque phase
        if (isFunded) setPropFirmStart(now)   // Funded = reset aussi l'évaluation (Analytique)
        setSave('idle')
      },
    })
  }

  // Recommencer un challenge sur la MÊME firme (échec, nouveau compte) : remet la date de
  // démarrage à maintenant + phase 1 → objectif/marges/P&L/jours repartent de zéro. Le
  // comportemental (all-time) reste intact. STAGÉ → l'utilisateur enregistre lui-même.
  function restartChallenge() {
    if (!propFirm) return
    setConfirmBox({
      title: 'Recommencer le challenge ?',
      body: 'Ton objectif, tes marges, ton P&L de challenge, tes jours et ta phase repartent de zéro à partir de maintenant. Ton historique comportemental, lui, reste conservé.\n\nPense à enregistrer pour appliquer.',
      confirmLabel: 'Recommencer',
      onConfirm: () => {
        const now = new Date().toISOString()
        setPropFirmStart(now)        // recommencer = nouvelle évaluation + nouvelle phase
        setPropFirmPhaseStart(now)
        setPropPhase('p1')
        setSave('idle')
      },
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setSave('saving')
    const payload = { ...rules, detector_config: propFirm === CUSTOM_PROPFIRM_ID ? { ...detCfg, __propfirm: pfClean() } : detCfg, prop_firm: propFirm || null, prop_firm_started_at: propFirm ? (propFirmStart || new Date().toISOString()) : null, prop_firm_phase_started_at: propFirm ? (propFirmPhaseStart || propFirmStart || new Date().toISOString()) : null, prop_firm_active: !!(propActive && propFirm), prop_firm_phase: propPhase }
    const res = await fetch('/api/rules', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    if (res.ok) savedSnap.current = snapshot()
    setSave(res.ok ? 'saved' : 'error')
    if (res.ok) {
      // Si la FENÊTRE de scope prop firm a changé (firme, activation/désactivation, date
      // de démarrage), la Session/Analytique/Calendrier doivent être re-fetchées côté
      // serveur (elles sont scopées à l'activation, props serveur non rafraîchies côté
      // client) → on recharge. Sinon, mise à jour live sans recharger (capital, seuils…).
      const scopeChanged =
        (payload.prop_firm || null) !== (initialPropFirm || null) ||
        payload.prop_firm_active !== initialActive ||
        (payload.prop_firm_started_at || null) !== (initialPropStart || null)
      if (scopeChanged) { window.location.reload(); return }
      // Remonte les règles fraîches au parent → la Session live se met à jour aussitôt.
      let saved: TradingRules = payload as TradingRules
      try { const d = await res.json(); if (d && typeof d === 'object') saved = { ...payload, ...d } } catch {}
      onSaved?.(saved)
      setTimeout(() => setSave('idle'), 3000)
    }
  }

  // Suivi des modifications non enregistrées (instantané de l'état au chargement / au dernier enregistrement).
  const snapshot = () => JSON.stringify([rules, detCfg, propFirm, propActive, propPhase, propFirmStart, propFirmPhaseStart, pfCustom])
  const savedSnap = useRef<string | null>(null)
  if (savedSnap.current === null) savedSnap.current = snapshot()
  const dirty = snapshot() !== savedSnap.current || !initial

  const acct = Number(rules.account_size) || 0
  const eur = (pct: unknown) => {
    const v = acct * Number(pct) / 100
    return acct > 0 && isFinite(v) && v > 0 ? `${Math.round(v).toLocaleString('fr-FR')} €` : null
  }
  const ddEur = eur(rules.max_daily_drawdown_pct)
  const riskEur = eur(rules.max_risk_per_trade_pct)
  const sw = (on: boolean, onClick: () => void, label: string) => (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`fm-sw${on ? ' on' : ''}`} onClick={onClick}><i /></button>
  )
  const maxExtra = DETECTOR_DEFS.filter(d => MAX_ONLY_DETECTORS.has(d.type) && d.type !== 'consistency_rule' && d.type !== 'near_target_oversizing')
  const activeCount = DETECTOR_DEFS.filter(d => detEnabled(d.type)).length
  const pfIsCustom = propFirm === CUSTOM_PROPFIRM_ID
  const pfPreset = pfIsCustom ? customPreset(pfClean()) : (propFirm ? (PROPFIRM_PRESETS.find(p => p.id === propFirm) ?? null) : null)
  const pfTarget = pfPreset ? targetForPhase(pfPreset, propPhase) : 0
  const pfSteps: 1 | 2 = pfPreset?.steps === 1 ? 1 : 2
  // Champ des règles personnalisées (appel de fonction, pas un composant : pas de remontage à la frappe).
  const pfInput = (k: 'daily' | 'total' | 'target1' | 'target2' | 'minDays', label: string, unit: string, max: number, step: number) => {
    const v = Number(pfCustom[k]); const amt = unit === '%' ? eur(v) : null
    return (
      <label className="pf-f" key={k}>
        <small>{label}</small>
        <span><input className="fm-input num" type="number" min={0} max={max} step={step} value={pfCustom[k] ?? ''} onChange={e => setPfField(k, e.target.value)} /><i>{unit}</i></span>
        {amt && <em>{amt}</em>}
      </label>
    )
  }

  return (
    <div className="sl sl-narrow">
      {/* Modale de confirmation Caldra (changement de firme, de phase, recommencer) */}
      {confirmBox && createPortal(
        <div className="modal-bg" onClick={() => setConfirmBox(null)}>
          <div className="modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <h3>{confirmBox.title}</h3>
            <p>{confirmBox.body}</p>
            <div className="modal-act">
              <button type="button" className="btn btn-s" onClick={() => setConfirmBox(null)}>Annuler</button>
              <button type="button" className="btn btn-p" onClick={() => { const fn = confirmBox.onConfirm; setConfirmBox(null); fn() }}>{confirmBox.confirmLabel}</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <div className="sl-top">
        <div>
          <h1>Règles</h1>
          <p>Tes garde-fous. Caldra compare chaque trade à ces seuils et t’alerte dès que tu t’en écartes. Tu peux les modifier à tout moment.</p>
        </div>
        <div className="sl-top-r">
          {propActive && propFirm && propFirmStart && <PropFirmChip start={propFirmStart} />}
          <span className="cd-pill">Fenêtre {(rules.session_start || '').slice(0, 5)}–{(rules.session_end || '').slice(0, 5)}</span>
        </div>
      </div>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <section className="rg-grid">
          <RuleGroup tour="rules" title="Gestion du risque" desc="Ce que tu acceptes de perdre, sur la journée et sur chaque trade.">
            <RuleField label="Taille du compte" hint="Base de calcul de tes limites en euros." unit="€">
              <input className="fm-input num" style={{ width: 120 }} type="number" min={100} max={10000000} step={100} value={rules.account_size ?? 10000} onChange={e => set('account_size', e.target.value)} />
            </RuleField>
            <RuleField label="Perte max par jour" hint={`Alerte à 80 % de la limite, alerte grave à 100 %.${ddEur ? ` Ici : ${ddEur}.` : ''}`} unit="%">
              <input className="fm-input num" type="number" min={0.1} max={20} step={0.1} value={rules.max_daily_drawdown_pct} onChange={e => set('max_daily_drawdown_pct', e.target.value)} />
            </RuleField>
            <RuleField label="Risque max par trade" hint={`Au-delà : alerte de risque dépassé ou de stop non tenu.${riskEur ? ` Ici : ${riskEur}.` : ''}`} unit="%">
              <input className="fm-input num" type="number" min={0.1} max={10} step={0.1} value={rules.max_risk_per_trade_pct} onChange={e => set('max_risk_per_trade_pct', e.target.value)} />
            </RuleField>
            <RuleField label="Levier max" hint="Au-delà : alerte de sur-exposition." unit="×">
              <input className="fm-input num" type="number" min={1} max={500} step={1} value={rules.max_leverage ?? 30} onChange={e => set('max_leverage', e.target.value)} />
            </RuleField>
            <RuleField sw label="Exiger un stop-loss" hint="Alerte quand un trade se ferme sans stop.">
              {sw(!!rules.require_stop_loss, () => setBool('require_stop_loss', !rules.require_stop_loss), 'Exiger un stop-loss')}
            </RuleField>
          </RuleGroup>

          <RuleGroup title="Discipline" desc="Le rythme que tu t’imposes pendant la session.">
            <RuleField label="Trades max par session" hint="Alerte à 80 % de ce nombre, puis à 100 %." unit="">
              <input className="fm-input num" type="number" min={1} max={100} step={1} value={rules.max_trades_per_session} onChange={e => set('max_trades_per_session', e.target.value)} />
            </RuleField>
            <RuleField label="Pertes d’affilée max" hint="Alerte dès que la série atteint ce nombre." unit="">
              <input className="fm-input num" type="number" min={2} max={5} step={1} value={rules.max_consecutive_losses} onChange={e => set('max_consecutive_losses', e.target.value)} />
            </RuleField>
            <RuleField label="Délai min entre deux trades" hint="Une entrée plus rapide après une sortie déclenche une alerte." unit="s">
              <input className="fm-input num" type="number" min={0} max={3600} step={10} value={rules.min_time_between_entries_sec} onChange={e => set('min_time_between_entries_sec', e.target.value)} />
            </RuleField>
          </RuleGroup>

          <RuleGroup title="Fenêtre de session" desc="Les heures où tu as prévu de trader.">
            <RuleField label="Début" hint="Un trade hors de la fenêtre déclenche une alerte.">
              <input className="fm-input time" type="time" value={(rules.session_start || '').slice(0, 5)} onChange={e => set('session_start', e.target.value)} />
            </RuleField>
            <RuleField label="Fin" hint="Une entrée juste avant la fin, sur une session perdante, est signalée.">
              <input className="fm-input time" type="time" value={(rules.session_end || '').slice(0, 5)} onChange={e => set('session_end', e.target.value)} />
            </RuleField>
            <RuleField label="Fuseau horaire" hint="Le fuseau de tes heures de session.">
              <select className="fm-input" style={{ width: 250 }} value={(rules as any).timezone || detectTz()} onChange={e => set('timezone' as any, e.target.value)}>
                {(() => {
                  const detected = detectTz()
                  return (
                    <>
                      <optgroup label="Détecté">
                        <option value={detected}>{tzLabel(detected)} · {detected}</option>
                      </optgroup>
                      {TZ_GROUPS.map(g => (
                        <optgroup key={g.label} label={g.label}>
                          {g.zones.map(tz => <option key={tz} value={tz}>{tzLabel(tz)} · {tz}</option>)}
                        </optgroup>
                      ))}
                    </>
                  )
                })()}
              </select>
            </RuleField>
          </RuleGroup>

          <RuleGroup title="Notifications" desc="Des retours positifs sobres, en plus des alertes.">
            <RuleField sw label="Notifications d’encouragement" hint="Au plus une par jour : sang-froid, limites respectées, session propre, série de discipline.">
              {sw(positiveNudgesOn, () => setPositiveNudges(!positiveNudgesOn), 'Notifications d’encouragement')}
            </RuleField>
          </RuleGroup>
        </section>

        {/* Mode prop firm — presets de garde-fous (plan Max) */}
        <RuleGroup title="Mode prop firm" right={!isMaxRules ? <span className="tag max">Max</span> : (propActive && pfPreset ? <span>{pfPreset.name}</span> : undefined)}
          desc="Aligne tes garde-fous sur les règles de ton challenge et suis ta progression jour après jour.">
          {!isMaxRules ? (
            <div className="upsell">
              <p>Le mode prop firm (FTMO, FundedNext, The5ers…) cale ta perte journalière sur celle de ta firme, suit ton objectif par phase et isole les chiffres de ton challenge. Il est inclus dans le plan <b>Max</b>.</p>
              {onUpgrade && <button type="button" className="btn btn-p btn-sm" onClick={onUpgrade}>Voir le plan Max</button>}
            </div>
          ) : (
            <>
              <RuleField sw label="Activer le mode prop firm" hint="Couper le mode ne perd rien : ta firme et ta date de départ restent mémorisées.">
                {sw(propActive, () => togglePropMode(!propActive), 'Activer le mode prop firm')}
              </RuleField>
              {propActive && (
                <div className="pf-body">
                  <div className="callout info">
                    <div>En mode prop firm, tes <b style={{ fontWeight: 500, color: C.tx }}>chiffres</b> (P&amp;L, drawdown, taux de réussite) repartent de zéro à l’activation du challenge. Ton <b style={{ fontWeight: 500, color: C.tx }}>historique comportemental</b>, lui, reste conservé sur toute ta durée.</div>
                  </div>
                  <div className="fm-field">
                    <label>Règles du challenge</label>
                    <div className="seg">
                      {[{ id: CUSTOM_PROPFIRM_ID, name: 'Personnalisé' }, ...PROPFIRM_PRESETS].map(pf => (
                        <button key={pf.id} type="button" className={propFirm === pf.id ? 'on' : undefined} onClick={() => applyPropFirm(pf.id)}>{pf.name}</button>
                      ))}
                    </div>
                  </div>
                  {pfIsCustom && (
                    <>
                      <div className="fm-field">
                        <label>Nombre d'étapes</label>
                        <div className="seg">
                          <button type="button" className={pfSteps === 1 ? 'on' : undefined} onClick={() => setPfSteps(1)}>1 étape</button>
                          <button type="button" className={pfSteps === 2 ? 'on' : undefined} onClick={() => setPfSteps(2)}>2 étapes</button>
                        </div>
                      </div>
                      <div className="pf-in">
                        {pfInput('daily', 'Perte max du jour', '%', 50, 0.1)}
                        {pfInput('total', 'Perte max totale', '%', 100, 0.1)}
                        {pfInput('target1', pfSteps === 1 ? 'Objectif de profit' : 'Objectif phase 1', '%', 100, 0.1)}
                        {pfSteps === 2 && pfInput('target2', 'Objectif phase 2', '%', 100, 0.1)}
                        {pfInput('minDays', 'Jours de trading min.', 'j', 60, 1)}
                      </div>
                    </>
                  )}
                  {pfPreset && (
                    <div className="fm-field">
                      <label>Phase du challenge</label>
                      <div className="seg">
                        {phasesFor(pfPreset).map(ph => {
                          const tgt = targetForPhase(pfPreset, ph.id)
                          return <button key={ph.id} type="button" className={propPhase === ph.id ? 'on' : undefined} onClick={() => changePhase(ph.id)}>{ph.label}{tgt > 0 ? ` · ${tgt} %` : ''}</button>
                        })}
                      </div>
                    </div>
                  )}
                  {pfPreset && !pfIsCustom && (
                    <>
                      <div className="pf-facts">
                        <div><small>Objectif {PROPFIRM_PHASES.find(p => p.id === propPhase)?.label}</small><b>{pfTarget > 0 ? `+${pfTarget} %` : 'aucun'}</b></div>
                        <div><small>Perte journalière max</small><b>{pfPreset.daily} %</b></div>
                        <div><small>Perte totale max</small><b>{pfPreset.total} %</b></div>
                      </div>
                      <p className="rg-desc" style={{ margin: 0 }}>Valeurs du challenge 2-step principal de la firme : vérifie selon ta variante exacte. Le suivi du challenge s’affiche dans l’onglet Session.</p>
                    </>
                  )}
                  {pfPreset && propFirmStart && (
                    <div><button type="button" className="btn btn-s btn-sm" onClick={restartChallenge}>Recommencer le challenge</button></div>
                  )}
                </div>
              )}
            </>
          )}
        </RuleGroup>

        {/* Détecteurs — on/off + seuils (plan Max) */}
        <RuleGroup title="Détecteurs" right={isMaxRules ? <span>{activeCount} actifs sur {DETECTOR_DEFS.length}</span> : <span className="tag max">Max</span>}
          desc="Coupe un détecteur qui ne colle pas à ta façon de trader, ou ajuste son seuil.">
          {!isMaxRules ? (
            <div className="upsell">
              <p>Le réglage de chaque détecteur (marche ou arrêt, seuils) est inclus dans le plan <b>Max</b>, avec {maxExtra.length} détecteurs de plus : {maxExtra.map(d => d.label).join(', ')}.</p>
              {onUpgrade && <button type="button" className="btn btn-p btn-sm" onClick={onUpgrade}>Voir le plan Max</button>}
            </div>
          ) : (
            <div className="det-list">
              {DETECTOR_DEFS.map(d => {
                const on = detEnabled(d.type)
                return (
                  <div key={d.type} className={`det-row${on ? '' : ' off'}`}>
                    <span>{d.label}{MAX_ONLY_DETECTORS.has(d.type) && <span className="tag max">Max</span>}</span>
                    <div className="det-th">
                      {on && d.thresholds?.map(th => (
                        <label key={th.key} className="det-th" title={th.label}>
                          <small>{th.label}</small>
                          <input className="fm-input num sm" type="number" min={th.min} max={th.max} step={th.step} value={detThresh(d.type, th.key, th.def)} onChange={e => setDetThresh(d.type, th.key, e.target.value)} />
                          {th.unit && <small>{th.unit}</small>}
                        </label>
                      ))}
                      {sw(on, () => setDetEnabled(d.type, !on), `${on ? 'Couper' : 'Activer'} ${d.label}`)}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </RuleGroup>

        <div className={`rg-save${dirty ? ' dirty' : ''}`}>
          <span className="cd-dot" style={{ background: save === 'error' ? DANGER : dirty ? C.o : C.g }} />
          <div>
            <b>{save === 'saving' ? 'Enregistrement…' : save === 'error' ? 'L’enregistrement a échoué' : dirty ? 'Modifications non enregistrées' : save === 'saved' ? 'Règles enregistrées' : 'Tes règles sont à jour'}</b>
            <small>{save === 'error' ? 'Vérifie ta connexion, puis réessaie.' : dirty ? 'Enregistre pour les appliquer à tes prochains trades.' : 'Caldra les applique à chaque trade analysé.'}</small>
          </div>
          <button type="submit" className="btn btn-p" disabled={save === 'saving' || (!dirty && save !== 'error')}>{save === 'saving' ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </div>
  )
}
