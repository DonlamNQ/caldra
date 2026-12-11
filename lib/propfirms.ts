// Presets de prop firms : calent les garde-fous Caldra (drawdown journalier/total) et
// le suivi de challenge (objectif de profit par phase, jours min) sur les VRAIES règles
// du challenge choisi. L'utilisateur garde sa propre taille de compte (capital).
//
// Valeurs du challenge PHARE (2-step) de chaque firme — vérifiées sur leurs sites
// (juin 2026). Les variantes 1-step / Pro ont des seuils différents ; l'utilisateur
// ajuste manuellement si besoin (les champs restent éditables dans les Réglages).
//
// NB : « risk par trade » et « pertes consécutives » NE sont PAS des règles de prop
// firm — ce sont des garde-fous comportementaux propres à Caldra, laissés au choix de
// l'utilisateur et non écrasés par le preset.

export type PropFirmPhase = 'p1' | 'p2' | 'funded'

// Règle de consistance « best day » : aucune journée ne doit dépasser `maxDayShare` %
// du profit total. VÉRIFIÉE firme par firme (juin 2026, comptes forex/CFD) — elle est
// rarement présente sur l'évaluation et dépend du compte/payout exact, d'où :
//   - `maxDayShare` = défaut de la firme (l'utilisateur peut l'ajuster dans les Règles)
//   - `phases` = phases où la firme l'impose réellement (souvent 'funded' uniquement)
// Firmes SANS règle sur forex (FTMO 2-step, The5ers High Stakes, FundedNext CFD) → pas
// de champ `consistency` du tout (le détecteur reste muet).
export type PropFirmConsistency = { maxDayShare: number; phases: PropFirmPhase[] }

export type PropFirmPreset = {
  id: string
  name: string
  daily: number     // perte journalière max (% du compte) → max_daily_drawdown_pct
  total: number     // perte max totale du challenge (% du compte)
  target1: number   // objectif de profit Phase 1 (% du compte)
  target2: number   // objectif de profit Phase 2 (% du compte)
  minDays: number   // jours de trading minimum (0 = pas de minimum)
  consistency?: PropFirmConsistency   // règle best-day, si la firme l'impose
  steps?: 1 | 2     // nombre d'étapes avant le financé (absent = 2)
}

export const PROPFIRM_PRESETS: PropFirmPreset[] = [
  // FTMO 2-step / The5ers High Stakes / FundedNext CFD : pas de règle de consistance sur forex.
  { id: 'ftmo',        name: 'FTMO',                daily: 5, total: 10, target1: 10, target2: 5, minDays: 4 },
  { id: 'the5ers',     name: 'The5ers',             daily: 5, total: 10, target1: 8,  target2: 5, minDays: 3 },
  { id: 'fundednext',  name: 'FundedNext',          daily: 5, total: 10, target1: 8,  target2: 5, minDays: 5 },
  // E8 / Alpha : best-day 40 % UNIQUEMENT en financé (vérifié au payout). Funding Pips : ~45 %
  // sur l'évaluation ET le financé (varie selon le compte ; l'utilisateur ajuste si besoin).
  { id: 'e8',          name: 'E8 Markets',          daily: 4, total: 8,  target1: 8,  target2: 5, minDays: 0, consistency: { maxDayShare: 40, phases: ['funded'] } },
  { id: 'fundingpips', name: 'Funding Pips',        daily: 5, total: 10, target1: 8,  target2: 5, minDays: 0, consistency: { maxDayShare: 45, phases: ['p1', 'p2', 'funded'] } },
  { id: 'alpha',       name: 'Alpha Capital Group', daily: 5, total: 10, target1: 8,  target2: 5, minDays: 0, consistency: { maxDayShare: 40, phases: ['funded'] } },
]

// Phase du challenge : Phase 1 (challenge) → Phase 2 (vérification) → Funded (financé).

export const PROPFIRM_PHASES: { id: PropFirmPhase; label: string; short: string }[] = [
  { id: 'p1',     label: 'Phase 1',  short: 'P1' },
  { id: 'p2',     label: 'Phase 2',  short: 'P2' },
  { id: 'funded', label: 'Financé',  short: 'Funded' },
]

// Objectif de profit (%) pour une phase donnée. Funded = pas d'objectif (on protège les gains).
export function targetForPhase(p: PropFirmPreset, phase: PropFirmPhase): number {
  return phase === 'p1' ? p.target1 : phase === 'p2' ? p.target2 : 0
}

// ── Règles personnalisées ────────────────────────────────────────────────────────
// Le trader saisit lui-même les règles de son challenge (1 ou 2 étapes, perte du jour,
// perte totale, objectif par phase) au lieu de choisir une firme : c'est le parcours de
// l'onboarding. prop_firm = 'custom' ; les valeurs vivent dans
// trading_rules.detector_config.__propfirm (jsonb existant, aucune migration).
export const CUSTOM_PROPFIRM_ID = 'custom'

export type PropFirmCustom = {
  steps: 1 | 2
  daily: number     // perte journalière max (%)
  total: number     // perte max totale (%)
  target1: number   // objectif Phase 1 (%) ; seul objectif d'un challenge en 1 étape
  target2: number   // objectif Phase 2 (%) ; 0 en 1 étape
  minDays: number   // jours de trading minimum (0 = aucun)
}

// Pré-remplissage : les valeurs les plus courantes (2 étapes : 5 / 10, objectifs 8 puis 5 ;
// 1 étape : 3 / 6, objectif 10). Le trader les corrige avec celles de sa firme.
export const CUSTOM_DEFAULTS: Record<1 | 2, PropFirmCustom> = {
  2: { steps: 2, daily: 5, total: 10, target1: 8, target2: 5, minDays: 0 },
  1: { steps: 1, daily: 3, total: 6, target1: 10, target2: 0, minDays: 0 },
}

const inRange = (v: unknown, min: number, max: number, def: number) => {
  const n = Number(v)
  return isFinite(n) && n >= min && n <= max ? n : def
}

// Lit (et assainit) les règles personnalisées depuis detector_config.
export function readCustomPropFirm(detectorConfig: unknown): PropFirmCustom {
  const raw = ((detectorConfig as any)?.__propfirm || {}) as Record<string, unknown>
  const steps: 1 | 2 = Number(raw.steps) === 1 ? 1 : 2
  const d = CUSTOM_DEFAULTS[steps]
  return {
    steps,
    daily: inRange(raw.daily, 0.1, 50, d.daily),
    total: inRange(raw.total, 0.1, 100, d.total),
    target1: inRange(raw.target1, 0.1, 100, d.target1),
    target2: steps === 1 ? 0 : inRange(raw.target2, 0.1, 100, CUSTOM_DEFAULTS[2].target2),
    minDays: Math.round(inRange(raw.minDays, 0, 60, 0)),
  }
}

export function customPreset(c: PropFirmCustom): PropFirmPreset {
  return {
    id: CUSTOM_PROPFIRM_ID, name: 'Mon challenge', steps: c.steps,
    daily: c.daily, total: c.total, target1: c.target1, target2: c.steps === 1 ? 0 : c.target2, minDays: c.minDays,
  }
}

// Règles du challenge actif : preset d'une firme, ou règles personnalisées.
export function resolvePropFirm(id: unknown, detectorConfig?: unknown): PropFirmPreset | null {
  if (!id) return null
  if (id === CUSTOM_PROPFIRM_ID) return customPreset(readCustomPropFirm(detectorConfig))
  return PROPFIRM_PRESETS.find(p => p.id === id) ?? null
}

// Phases proposées : pas de Phase 2 pour un challenge en 1 étape.
export function phasesFor(p: PropFirmPreset | null) {
  return p?.steps === 1 ? PROPFIRM_PHASES.filter(ph => ph.id !== 'p2') : PROPFIRM_PHASES
}
