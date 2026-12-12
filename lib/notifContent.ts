// Textes des notifications d'alerte (push, Telegram, Discord/Slack, email).
// Une phrase naturelle avec le chiffre clé, puis un conseil simple. Pas d'emoji,
// pas de tiret, pas de jargon : le titre reprend le nom de l'alerte (le même que
// dans le dashboard), le corps se lit comme le message d'un coach posé.
// Un trade = UNE notification : alerte la plus grave en tête, les autres nommées
// à la fin du corps.

import { alertLabel } from './alertLabels'

export type NotifAlert = {
  type: string
  level: number
  message?: string
  detail?: Record<string, unknown> | null
}

const NB = ' '   // espace insécable (avant %, €…)

function num(v: unknown, digits = 1): string {
  const n = Number(v)
  if (!Number.isFinite(n)) return String(v ?? '')
  const p = 10 ** digits
  return String(Math.round(n * p) / p).replace('.', ',')
}

function pct(v: unknown, digits = 1): string {
  return `${num(v, digits)}${NB}%`
}

function money(v: unknown): string {
  const n = Math.round(Math.abs(Number(v) || 0))
  return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB)}${NB}€`
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n > 1 ? many : one}`
}

// 45 → « 45 secondes », 200 → « 3 minutes », 5400 → « 1 h 30 »
function duration(sec: unknown): string {
  const s = Math.max(0, Math.round(Number(sec) || 0))
  if (s < 60) return plural(s, 'seconde', 'secondes')
  const totalMin = Math.round(s / 60)
  if (totalMin < 90) return plural(totalMin, 'minute', 'minutes')
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return m ? `${h}${NB}h${NB}${String(m).padStart(2, '0')}` : plural(h, 'heure', 'heures')
}

// « 09:05 » → « 9h05 »
function hour(v: unknown): string {
  const [h, m] = String(v ?? '').split(':')
  if (!h) return ''
  return `${Number(h)}h${(m ?? '00').slice(0, 2).padStart(2, '0')}`
}

// « viens de doubler ta taille », « viens d'augmenter ta taille de 60 % »…
function viensDe(ratio: unknown): string {
  const r = Number(ratio)
  let verb: string
  if (!Number.isFinite(r) || r <= 1) verb = 'augmenter ta taille'
  else if (r >= 1.95 && r < 2.05) verb = 'doubler ta taille'
  else if (r >= 2.95 && r < 3.05) verb = 'tripler ta taille'
  else if (r < 1.95) verb = `augmenter ta taille de ${Math.round((r - 1) * 100)}${NB}%`
  else verb = `multiplier ta taille par ${num(r)}`
  return /^[aeiouyh]/.test(verb) ? `viens d'${verb}` : `viens de ${verb}`
}

/** Titre + corps d'une alerte seule. */
export function alertNotif(a: NotifAlert): { title: string; body: string } {
  const d = (a.detail ?? {}) as Record<string, any>
  const title = alertLabel(a.type)
  const body = (() => {
    switch (a.type) {
      case 'revenge_sizing':
        return `Tu ${viensDe(d.ratio)} juste après une perte. Prends une minute avant le prochain trade.`
      case 'euphoria_sizing':
        return `Tu ${viensDe(d.ratio)} juste après un gain. Reste sur la taille prévue par ton plan.`
      case 'near_target_oversizing':
        return `Tu es à ${pct(d.progress_pct, 0)} de ton objectif et tu ${viensDe(d.ratio)}. Reste sur ton risque habituel jusqu'à la validation.`
      case 'immediate_reentry':
        return `Nouvelle entrée ${duration(d.seconds_since_exit)} après ta sortie. Accorde-toi quelques minutes avant le prochain trade.`
      case 'hot_reversal':
        return `Tu repars sur ${d.symbol} dans l'autre sens ${duration(d.seconds_since_exit)} après une perte. Prends le temps de revoir ton analyse.`
      case 'consecutive_losses':
        return `${d.count} pertes d'affilée. C'est le bon moment pour faire une pause et relire tes derniers trades.`
      case 'drawdown_alert':
        return a.level >= 3
          ? `Tu as atteint ta limite de perte du jour (${pct(d.max_allowed)}). Le plus sage est d'arrêter pour aujourd'hui.`
          : `Ta perte du jour atteint ${pct(d.drawdown_pct)}, pour une limite fixée à ${pct(d.max_allowed)}. Réduis le rythme et la taille.`
      case 'drawdown_override':
        return `Ta limite de perte du jour (${pct(d.max_allowed)}) est déjà franchie et tu continues à trader. Arrête la session ici.`
      case 'last_cartridge':
        return d.remaining != null
          ? `Il te reste ${money(d.remaining)} avant ta limite du jour, soit une seule perte au risque max. Le plus sage est de t'arrêter ici.`
          : `Une perte de plus au risque max et tu atteins ta limite du jour. Le plus sage est de t'arrêter ici.`
      case 'outside_session':
        return `Trade pris à ${hour(d.entry_time)}, alors que ta fenêtre va de ${hour(d.session_start)} à ${hour(d.session_end)}. Tes horaires font partie de ton plan.`
      case 'overtrading': {
        const cur = Number(d.current), max = Number(d.max)
        if (cur > max) return `${cur} trades aujourd'hui pour un maximum de ${max}. Ta limite est dépassée, arrête la session ici.`
        if (cur === max) return `Tu as atteint ton maximum de ${max} trades pour aujourd'hui. La session peut s'arrêter là.`
        const left = max - cur
        return left === 1
          ? `${cur} trades sur les ${max} prévus aujourd'hui. Il t'en reste un, garde-le pour ton meilleur setup.`
          : `${cur} trades sur les ${max} prévus aujourd'hui. Il t'en reste ${left}, garde-les pour tes meilleurs setups.`
      }
      case 'stop_not_respected':
        return `Cette perte représente ${pct(d.loss_pct)} de ton capital, au-delà de ton risque max de ${pct(d.max_risk_pct)}. Ton stop n'a pas été tenu.`
      case 'risk_exceeded':
        return `Ce trade risquait ${pct(d.risk_pct)} de ton capital, au-delà de ton maximum de ${pct(d.max_risk_pct)}. Ajuste la taille au prochain.`
      case 'overleverage':
        return `Ce trade a un levier de ${num(d.leverage)}, pour un maximum fixé à ${num(d.max_leverage)}. Réduis la taille pour revenir dans ton cadre.`
      case 'no_stop':
        return `Ton trade sur ${d.symbol} a été fermé sans stop-loss. Place-le dès l'entrée pour borner ton risque.`
      case 'news_trading': {
        const mins = Number(d.minutes_from_event)
        const when = mins > 0 ? `à ${plural(mins, 'minute', 'minutes')} d'une annonce` : 'pendant une annonce'
        const what = d.title ? ` (${d.title}${d.currency ? `, ${d.currency}` : ''})` : ''
        return a.level >= 3
          ? `Trade ouvert ${when} à fort impact${what}. Beaucoup de prop firms l'interdisent pendant un challenge.`
          : `Trade ouvert ${when} à fort impact${what}. Le prix devient très instable autour de ces annonces.`
      }
      case 'averaging_down': {
        const n = Number(d.losses) || 2
        const what = d.direction === 'short' ? 'Nouvelle vente' : 'Nouvel achat'
        return `${what} sur ${d.symbol} après ${plural(n, 'perte', 'pertes')} sur ce même setup. Prends du recul avant d'insister.`
      }
      case 'accelerating_frequency':
        return `Seulement ${duration(d.last_gap_sec)} entre tes deux dernières entrées, contre ${duration(d.median_gap_sec)} d'habitude. Ralentis le rythme.`
      case 'cut_winners_hold_losers':
        return `Tu gardes tes gagnants ${duration(d.avg_win_sec)} en moyenne, contre ${duration(d.avg_loss_sec)} pour tes perdants. Laisse davantage courir tes gains.`
      case 'end_of_day_desperation':
        return `Trade ouvert ${plural(Number(d.minutes_to_close) || 0, 'minute', 'minutes')} avant la fin de ta session, sur une journée en perte. Évite de forcer pour te refaire.`
      case 'unfamiliar_symbol':
        return `${d.symbol} ne fait pas partie de tes instruments habituels. Vérifie que ce trade suit bien ton plan.`
      case 'profit_giveback':
        return `Tu as rendu ${pct(d.given_back_pct, 0)} de ton meilleur gain du jour. Pense à protéger ce qu'il reste.`
      case 'daily_target_reached':
        return d.target
          ? `Ton objectif du jour (${money(d.target)}) est atteint et tu continues à trader. Tu peux clôturer la journée sur ce résultat.`
          : `Ton objectif du jour est atteint et tu continues à trader. Tu peux clôturer la journée sur ce résultat.`
      case 'position_stacking': {
        const sens = d.direction === 'short' ? 'à la vente' : "à l'achat"
        return `${d.count} positions ${sens} ouvertes en même temps sur ${d.symbol}. Tout ton risque repose sur la même idée.`
      }
      case 'consistency_rule':
        return `Ta meilleure journée représente ${pct(d.day_share, 0)} de ton profit, la règle en autorise ${pct(d.max_share, 0)}. Répartis tes gains sur plusieurs sessions.`
      default:
        return a.message ?? ''
    }
  })()
  return { title, body }
}

function lowerFirst(s: string): string {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s
}

/** Trie par gravité décroissante (ordre d'origine conservé à niveau égal). */
export function sortByLevel<T extends NotifAlert>(alerts: T[]): T[] {
  return alerts.map((a, i) => ({ a, i })).sort((x, y) => y.a.level - x.a.level || x.i - y.i).map(x => x.a)
}

/**
 * Notification groupée d'un trade : l'alerte la plus grave donne le titre et le
 * message ; les autres sont nommées en fin de corps, sans « Aussi ».
 */
export function groupNotif(alerts: NotifAlert[]): { title: string; body: string; level: number; type: string } {
  const sorted = sortByLevel(alerts)
  const top = sorted[0]
  const { title, body } = alertNotif(top)
  const names = Array.from(new Set(sorted.slice(1).map(a => lowerFirst(alertLabel(a.type)))))
    .filter(n => n !== lowerFirst(title))
  let tail = ''
  if (names.length === 1) tail = `Autre alerte sur ce trade : ${names[0]}.`
  else if (names.length === 2) tail = `Autres alertes sur ce trade : ${names[0]} et ${names[1]}.`
  else if (names.length > 2) tail = `Autres alertes sur ce trade : ${names[0]}, ${names[1]} et ${plural(names.length - 2, 'autre', 'autres')}.`
  return { title, body: tail ? `${body} ${tail}` : body, level: top.level, type: top.type }
}

// Une image par type dans public/notif (générées par scripts/gen-notif-icons.mjs
// depuis lib/alertIcons.ts), plus « positive » et « challenge ».
const NOTIF_ICON_TYPES = new Set([
  'revenge_sizing', 'immediate_reentry', 'consecutive_losses', 'drawdown_alert', 'outside_session',
  'overtrading', 'news_trading', 'stop_not_respected', 'risk_exceeded', 'averaging_down',
  'euphoria_sizing', 'overleverage', 'no_stop', 'accelerating_frequency', 'drawdown_override',
  'cut_winners_hold_losers', 'end_of_day_desperation', 'unfamiliar_symbol', 'consistency_rule',
  'near_target_oversizing', 'profit_giveback', 'last_cartridge', 'hot_reversal',
  'daily_target_reached', 'position_stacking', 'positive', 'challenge',
])

/** Icône de notification propre à l'alerte (Android et ordinateur ; l'iPhone affiche toujours le logo). */
export function notifIcon(type?: string | null): string {
  return type && NOTIF_ICON_TYPES.has(type) ? `/notif/${type}.png` : '/icon-192.png'
}

export const fmt = { num, pct, money, duration }
