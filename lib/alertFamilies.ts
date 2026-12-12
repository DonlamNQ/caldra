// Familles d'alertes : les 25 types regroupés selon ce qui les déclenche.
// Trois familles parlent des réactions du trader (tilt, euphorie, refus de perdre),
// trois de ses règles (risque par trade, limites du jour, cadre).
// Utilisées par l'hexagone « Profil comportemental » : une branche par famille.
// Tout nouveau détecteur doit être rangé dans une famille ici.

export type AlertFamilyId = 'tilt' | 'euphorie' | 'refus' | 'risque' | 'limites' | 'cadre'

export interface AlertFamily {
  id: AlertFamilyId
  label: string
  desc: string
  types: string[]
}

// Ordre = sens des aiguilles d'une montre depuis le haut de l'hexagone :
// réactions à droite, règles à gauche.
export const ALERT_FAMILIES: AlertFamily[] = [
  {
    id: 'tilt', label: 'Tilt',
    desc: 'Après une perte, tu veux te refaire tout de suite.',
    types: ['revenge_sizing', 'immediate_reentry', 'hot_reversal', 'averaging_down', 'accelerating_frequency', 'end_of_day_desperation'],
  },
  {
    id: 'euphorie', label: 'Euphorie',
    desc: 'Après un gain, tu te sens intouchable.',
    types: ['euphoria_sizing', 'profit_giveback', 'daily_target_reached', 'near_target_oversizing'],
  },
  {
    id: 'refus', label: 'Refus de perdre',
    desc: "Tu n'acceptes pas la perte, alors tu la laisses courir.",
    types: ['no_stop', 'stop_not_respected', 'cut_winners_hold_losers'],
  },
  {
    id: 'risque', label: 'Risque par trade',
    desc: 'Tu mets trop en jeu sur une seule position.',
    types: ['risk_exceeded', 'overleverage', 'position_stacking'],
  },
  {
    id: 'limites', label: 'Limites du jour',
    desc: 'Tu approches ou tu dépasses les compteurs de ta journée.',
    types: ['consecutive_losses', 'drawdown_alert', 'last_cartridge', 'drawdown_override', 'overtrading', 'consistency_rule'],
  },
  {
    id: 'cadre', label: 'Cadre',
    desc: 'Tu trades hors de ton plan, au mauvais moment ou sur le mauvais actif.',
    types: ['outside_session', 'news_trading', 'unfamiliar_symbol'],
  },
]

const BY_TYPE = new Map<string, AlertFamilyId>()
for (const f of ALERT_FAMILIES) for (const t of f.types) BY_TYPE.set(t, f.id)

/** Famille d'un type d'alerte. Les anciens noms sont rattachés par mot-clé ; null si inconnu. */
export function alertFamily(type?: string | null): AlertFamilyId | null {
  if (!type) return null
  const hit = BY_TYPE.get(type)
  if (hit) return hit
  if (/revenge|reentry|reversal/.test(type)) return 'tilt'
  if (/drawdown|consecutive|overtrad/.test(type)) return 'limites'
  if (/stop/.test(type)) return 'refus'
  if (/risk|leverage/.test(type)) return 'risque'
  if (/session|news|symbol/.test(type)) return 'cadre'
  return null
}
