// Source unique pour la logique de plan Caldra.
//
// Plans en base : 'pro' (19€/mois) et 'max' (39€/mois).
// 'sentinel' était l'ancien nom du plan Max — encore toléré en lecture le temps
// que la migration DB (UPDATE user_profiles SET plan='max' WHERE plan='sentinel')
// se propage et qu'aucun webhook en vol ne réécrive l'ancienne valeur.

export type Plan = 'pro' | 'max'

/** true si l'utilisateur a le plan Max (ou l'ancien 'sentinel'). */
export function isMaxPlan(plan: string | null | undefined): boolean {
  return plan === 'max' || plan === 'sentinel'
}

/** true si l'utilisateur a un plan payant (Pro ou Max). */
export function isPaidPlan(plan: string | null | undefined): boolean {
  return plan === 'pro' || isMaxPlan(plan)
}

// ── PHASE ALPHA ───────────────────────────────────────────────────────────────
// Tant que true : inscription en accès LIBRE, sans paiement. Tout le monde entre et
// teste le produit (le gate d'abonnement du middleware est court-circuité, les routes
// /api à coût sont ouvertes, et les nouveaux comptes sont mis en plan Max au signup).
// AU LANCEMENT PAYANT : repasser à false → le paiement/essai redevient obligatoire.
export const ALPHA_OPEN = true

/** true si l'abonnement donne droit à l'accès (essai, actif, ou impayé en sursis),
 * ou si l'email est VIP, ou pendant la phase alpha (accès libre). Même logique que le gate
 * du middleware : l'accès dépend du `subscription_status`, pas de la colonne `plan`. À
 * utiliser dans les routes /api (que le middleware ne protège pas) pour bloquer un résilié. */
export function isEntitled(status: string | null | undefined, email?: string | null): boolean {
  if (ALPHA_OPEN) return true
  if (isVip(email)) return true
  return status === 'trialing' || status === 'active' || status === 'past_due'
}

/** Normalise une valeur de plan reçue (ex. metadata Stripe) vers le nom canonique. */
export function normalizePlan(plan: string | null | undefined): Plan | null {
  if (plan === 'pro') return 'pro'
  if (isMaxPlan(plan)) return 'max'
  return null
}

// Détecteurs réservés au plan Max (6). Les 12 autres détecteurs comportementaux
// sont inclus dès le plan Pro — dont `revenge_sizing` (le problème n°1 des traders),
// volontairement dans Pro pour qu'il soit un vrai produit. Voir lib/engine.ts pour la
// logique de chaque détecteur et CLAUDE.md pour le tableau complet.
export const MAX_ONLY_DETECTORS = new Set<string>([
  'averaging_down',
  'euphoria_sizing',
  'accelerating_frequency',
  'cut_winners_hold_losers',
  'drawdown_override',
  'news_trading',
  // Spécifiques au mode prop firm (ne se déclenchent qu'en challenge actif).
  'consistency_rule',
  'near_target_oversizing',
  // Chantier 2 — nouvelles alertes Max (give-back, objectif du jour, empilement).
  'profit_giveback',
  'daily_target_reached',
  'position_stacking',
])

// Comptes VIP : accès complet traité comme plan Max, SANS abonnement (fondateur,
// testeurs). La liste n'est jamais écrite dans le code (le dépôt est public) : elle
// est lue dans la variable d'environnement serveur CALDRA_VIP_EMAILS (Vercel et
// .env.local). Format : emails séparés par des virgules, avec une date de fin
// facultative, incluse jusqu'à la fin du jour en UTC :
//   CALDRA_VIP_EMAILS="moi@exemple.com, testeur@exemple.com:2027-01-31"
// Côté navigateur la variable n'existe pas : isVip y renvoie toujours false.
function vipEntries(): Map<string, string | null> {
  const out = new Map<string, string | null>()
  const raw = typeof process !== 'undefined' ? process.env.CALDRA_VIP_EMAILS : undefined
  for (const item of (raw ?? '').split(',')) {
    const [email, until] = item.trim().toLowerCase().split(':')
    if (!email || !email.includes('@')) continue
    out.set(email, until && /^\d{4}-\d{2}-\d{2}$/.test(until) ? until : null)
  }
  return out
}

/** true si l'email est un compte VIP actif (permanent, ou temporaire non expiré). */
export function isVip(email: string | null | undefined): boolean {
  if (!email) return false
  const entries = vipEntries()
  const normalized = email.trim().toLowerCase()
  if (!entries.has(normalized)) return false
  const until = entries.get(normalized)
  // Actif jusqu'à la fin du jour d'expiration inclus.
  return !until || Date.now() < Date.parse(`${until}T23:59:59.999Z`)
}
