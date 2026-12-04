// Source unique des détecteurs : libellé, appartenance Max, et seuils réglables.
// Stockés par utilisateur dans trading_rules.detector_config (jsonb) :
//   { [type]: { enabled?: boolean, <seuil>?: number } }
// Lu avec défauts côté moteur (lib/engine.ts) et édité dans l'onglet Règles (Max).

export type DetectorThreshold = {
  key: string
  label: string
  unit?: string
  def: number
  min: number
  max: number
  step: number
}

export type DetectorDef = {
  type: string
  label: string
  max?: boolean
  thresholds?: DetectorThreshold[]
}

export const DETECTOR_DEFS: DetectorDef[] = [
  { type: 'outside_session', label: 'Hors horaires' },
  { type: 'immediate_reentry', label: 'Re-entrée immédiate' },
  { type: 'overtrading', label: 'Overtrading' },
  { type: 'end_of_day_desperation', label: 'Désespoir de fin de session', thresholds: [{ key: 'minutes', label: 'Avant clôture', unit: 'min', def: 10, min: 1, max: 60, step: 1 }] },
  { type: 'unfamiliar_symbol', label: 'Actif inhabituel' },
  { type: 'consecutive_losses', label: 'Pertes consécutives' },
  { type: 'drawdown_alert', label: 'Drawdown' },
  { type: 'stop_not_respected', label: 'Stop non respecté' },
  { type: 'risk_exceeded', label: 'Risk dépassé' },
  { type: 'overleverage', label: 'Sur-exposition' },
  { type: 'no_stop', label: 'Aucun stop' },
  { type: 'revenge_sizing', label: 'Revenge sizing', max: true, thresholds: [{ key: 'ratio', label: 'Ratio de taille', unit: '×', def: 1.5, min: 1.1, max: 5, step: 0.1 }] },
  { type: 'euphoria_sizing', label: "Sizing d'euphorie", max: true, thresholds: [{ key: 'ratio', label: 'Ratio de taille', unit: '×', def: 1.5, min: 1.1, max: 5, step: 0.1 }] },
  { type: 'averaging_down', label: 'Acharnement directionnel', max: true, thresholds: [{ key: 'losses', label: 'Pertes avant alerte', def: 2, min: 1, max: 5, step: 1 }] },
  { type: 'accelerating_frequency', label: "Cadence qui s'emballe", max: true },
  { type: 'cut_winners_hold_losers', label: 'Tu coupes tes gains', max: true },
  { type: 'drawdown_override', label: 'Drawdown franchi', max: true },
  { type: 'news_trading', label: 'Trade pendant news', max: true, thresholds: [{ key: 'window', label: 'Fenêtre news', unit: 'min', def: 10, min: 1, max: 60, step: 1 }] },
  // Prop firm uniquement (ne se déclenchent qu'en challenge actif).
  { type: 'consistency_rule', label: 'Règle de consistance', max: true, thresholds: [{ key: 'share', label: 'Part max d\'une journée', unit: '%', def: 40, min: 10, max: 100, step: 5 }] },
  { type: 'near_target_oversizing', label: "Ligne d'arrivée", max: true },
  // Chantier 2 — nouvelles alertes négatives.
  { type: 'last_cartridge', label: 'Dernière cartouche' },
  { type: 'hot_reversal', label: 'Retournement à chaud', thresholds: [{ key: 'window_sec', label: 'Fenêtre', unit: 's', def: 300, min: 10, max: 3600, step: 10 }] },
  { type: 'profit_giveback', label: 'Gains rendus', max: true, thresholds: [
    { key: 'peak_pct', label: 'Pic min', unit: '%', def: 1.5, min: 0.2, max: 20, step: 0.1 },
    { key: 'giveback_pct', label: 'Part rendue', unit: '%', def: 50, min: 10, max: 95, step: 5 },
  ] },
  { type: 'daily_target_reached', label: 'Objectif du jour atteint', max: true, thresholds: [{ key: 'target', label: 'Objectif gain/jour', unit: '€', def: 0, min: 0, max: 1000000, step: 10 }] },
  { type: 'position_stacking', label: 'Empilement', max: true, thresholds: [{ key: 'positions', label: 'Positions simultanées', def: 3, min: 2, max: 20, step: 1 }] },
]

type Cfg = Record<string, { enabled?: boolean; [k: string]: unknown }> | null | undefined

/** true sauf si explicitement désactivé. */
export function detectorEnabled(config: Cfg, type: string): boolean {
  return config?.[type]?.enabled !== false
}

/** Seuil réglé pour ce détecteur, sinon le défaut. */
export function detectorThreshold(config: Cfg, type: string, key: string, def: number): number {
  const v = Number(config?.[type]?.[key])
  return isFinite(v) && v > 0 ? v : def
}
