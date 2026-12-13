// Validation des entrées côté serveur (audit sécurité du 2026-12-13).
//
// Règle : le serveur de Caldra n'appelle jamais une adresse choisie librement par
// un utilisateur. Webhooks, notifications push et bot Telegram passent par ces
// contrôles à l'enregistrement ET à l'envoi (une valeur ancienne en base ne
// contourne pas la règle). Sans ça, un compte pourrait faire appeler par nos
// serveurs une adresse interne ou un site tiers (SSRF).

const WEBHOOK_HOSTS = new Set([
  'hooks.slack.com',
  'discord.com',
  'discordapp.com',
  'ptb.discord.com',
  'canary.discord.com',
])

function parseHttps(raw: unknown, maxLen: number): URL | null {
  if (typeof raw !== 'string' || !raw || raw.length > maxLen) return null
  let u: URL
  try { u = new URL(raw.trim()) } catch { return null }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null
  return u
}

/** Webhook Slack ou Discord officiel uniquement. */
export function isAllowedWebhookUrl(raw: unknown): raw is string {
  const u = parseHttps(raw, 500)
  if (!u) return false
  const host = u.hostname.toLowerCase()
  if (!WEBHOOK_HOSTS.has(host)) return false
  if (host === 'hooks.slack.com') {
    return /^\/(services|workflows|triggers)\//.test(u.pathname)
  }
  return u.pathname.startsWith('/api/webhooks/')
}

/** Service de notification push des navigateurs (Chrome, Firefox, Safari, Edge). */
export function isAllowedPushEndpoint(raw: unknown): raw is string {
  const u = parseHttps(raw, 1000)
  if (!u) return false
  const host = u.hostname.toLowerCase()
  return host === 'fcm.googleapis.com'
    || host === 'android.googleapis.com'
    || host === 'updates.push.services.mozilla.com'
    || host === 'push.services.mozilla.com'
    || host === 'web.push.apple.com'
    || host.endsWith('.push.apple.com')
    || host.endsWith('.notify.windows.com')
}

/** Clés de chiffrement d'un abonnement push (base64 url, tailles standard). */
export function isPushKey(raw: unknown, min: number, max: number): raw is string {
  return typeof raw === 'string' && raw.length >= min && raw.length <= max && /^[A-Za-z0-9_\-=+/]+$/.test(raw)
}

/** Jeton de bot Telegram : « 123456789:AA… ». */
export function isTelegramBotToken(raw: unknown): raw is string {
  return typeof raw === 'string' && /^\d{5,15}:[A-Za-z0-9_-]{30,64}$/.test(raw)
}

/** Destinataire Telegram : identifiant numérique (groupe en négatif) ou @canal. */
export function isTelegramChatId(raw: unknown): raw is string {
  return typeof raw === 'string' && (/^-?\d{1,20}$/.test(raw) || /^@[A-Za-z0-9_]{4,40}$/.test(raw))
}

/** Nombre fini borné, sinon la valeur par défaut. */
export function clampNum(raw: unknown, def: number, min: number, max: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n)) return def
  return Math.min(max, Math.max(min, n))
}

/** Heure « HH:MM » ou « HH:MM:SS ». */
export function isClockTime(raw: unknown): raw is string {
  return typeof raw === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(raw)
}

/** Fuseau IANA reconnu par le moteur (ex. Europe/Paris). */
export function isTimeZone(raw: unknown): raw is string {
  if (typeof raw !== 'string' || raw.length > 64 || !raw.includes('/')) return false
  try { new Intl.DateTimeFormat('en-US', { timeZone: raw }); return true } catch { return false }
}

/** Objet JSON simple dont la taille sérialisée reste raisonnable. */
export function isSmallJsonObject(raw: unknown, maxBytes = 32_000): raw is Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
  try { return JSON.stringify(raw).length <= maxBytes } catch { return false }
}

/** Serveur MT5 tel qu'affiché par le terminal (ex. « ICMarketsSC-Demo »). */
export function isMt5Server(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[A-Za-z0-9][A-Za-z0-9 ._()\-]{1,79}$/.test(raw.trim())
}
