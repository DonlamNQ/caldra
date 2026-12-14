import { groupNotif, alertNotif, notifIcon } from './notifContent'
import { alertLabel } from './alertLabels'
import { isAllowedWebhookUrl, isTelegramBotToken, isTelegramChatId } from './validate'
import { LEGAL } from './legal'
import { emailLayout, kicker, h1, p, button, stats as statRow, note, quote, esc, money, APP_URL, SUPPORT_EMAIL } from './emailLayout'

// Envoi Brevo commun. Les réponses aux emails partent vers le support (replyTo) :
// l'utilisateur peut répondre à n'importe quel email de Caldra.
async function brevoSend(payload: Record<string, unknown>, tag: string): Promise<boolean> {
  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey) return false
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      console.error(`[brevo] ${tag} HTTP ${res.status}:`, await res.text().catch(() => ''))
      return false
    }
    return true
  } catch (err) {
    console.error(`[brevo] ${tag} fetch error:`, err)
    return false
  }
}

const SENDER = { name: 'Caldra', email: 'noreply@getcaldra.com' }
const REPLY_TO = { email: SUPPORT_EMAIL, name: 'Caldra' }

interface WeeklyReportEmailOpts {
  to: string
  weekLabel: string
  weekStart: string
  pdfBase64: string
  kind?: 'week' | 'month'   // hebdomadaire (défaut) ou mensuel
  firstName?: string | null
  stats: {
    avgScore: number
    totalPnl: number
    winRate: number
    totalTrades: number
    totalAlerts: number
    criticalAlerts: number
  }
}

// « 2026-12-07 » → « du 7 au 13 décembre » (ou « du 29 décembre au 4 janvier »).
function weekRange(weekStart: string): string | null {
  const [y, m, d] = String(weekStart || '').split('-').map(Number)
  if (!y || !m || !d) return null
  const start = new Date(Date.UTC(y, m - 1, d))
  const end = new Date(Date.UTC(y, m - 1, d + 6))
  const sm = MONTHS[start.getUTCMonth()], em = MONTHS[end.getUTCMonth()]
  return sm === em
    ? `du ${start.getUTCDate()} au ${end.getUTCDate()} ${em}`
    : `du ${start.getUTCDate()} ${sm} au ${end.getUTCDate()} ${em}`
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

export async function sendWeeklyReportEmail(opts: WeeklyReportEmailOpts): Promise<void> {
  if (!opts.to) return
  const { stats } = opts
  const month = opts.kind === 'month'
  const range = month ? null : weekRange(opts.weekStart)
  const period = month ? opts.weekLabel : (range ? `semaine ${range}` : `semaine du ${opts.weekLabel}`)
  const subject = month ? `Ton bilan de ${opts.weekLabel}` : `Ton bilan de la ${period}`
  const filename = `caldra-rapport-${month ? 'mensuel' : 'hebdo'}-${opts.weekStart}.pdf`

  const activity = stats.totalTrades > 0
    ? `${plural(stats.totalTrades, 'trade', 'trades')}, ${stats.totalAlerts > 0
        ? `${plural(stats.totalAlerts, 'alerte', 'alertes')}${stats.criticalAlerts > 0 ? ` dont ${stats.criticalAlerts} ${stats.criticalAlerts > 1 ? 'graves' : 'grave'}` : ''}`
        : 'aucune alerte'}.`
    : `Aucun trade ${month ? 'ce mois-ci' : 'cette semaine'}.`
  const hello = opts.firstName ? `${esc(opts.firstName)}, voici` : 'Voici'

  const body = [
    kicker(month ? 'Rapport mensuel' : 'Rapport hebdomadaire'),
    h1(month ? `Ton mois de ${esc(opts.weekLabel)}` : `Ta ${esc(period)}`),
    p(`${hello} l'essentiel ${month ? 'du mois' : 'de la semaine'}. ${activity}`),
    statRow([
      { label: 'Score moyen', value: String(stats.avgScore), unit: '/100' },
      { label: 'P&L', value: money(stats.totalPnl) },
      { label: 'Réussite', value: `${stats.winRate}\u00a0%` },
    ]),
    note(`Le rapport complet est en pièce jointe (PDF) : score ${month ? 'semaine par semaine' : 'jour par jour'}, journal des trades et détail de chaque alerte.`),
    button('Ouvrir Caldra', `${APP_URL}/dashboard`),
  ].join('\n')

  await brevoSend({
    sender: SENDER,
    replyTo: REPLY_TO,
    to: [{ email: opts.to }],
    subject,
    attachment: [{ content: opts.pdfBase64, name: filename }],
    htmlContent: emailLayout({
      preheader: esc(`Score moyen ${stats.avgScore}/100, P&L ${money(stats.totalPnl)}. ${activity}`),
      body,
      footer: `Tu reçois ce rapport ${month ? 'chaque mois' : 'chaque semaine'} avec ton abonnement Caldra.`,
    }),
  }, 'sendWeeklyReportEmail')
}

interface AlertEmailOpts {
  to: string
  alertType: string
  level: number
  message: string
  sessionDate: string
  detail?: Record<string, unknown>
  extraAlerts?: { type: string; level: number; message: string }[]
}

export async function sendAlertEmail(opts: AlertEmailOpts): Promise<void> {
  if (!opts.to) return
  const { title, body } = alertNotif({ type: opts.alertType, level: opts.level, message: opts.message, detail: opts.detail })
  // Les autres alertes du même trade, nommées comme dans les notifications.
  const others = Array.from(new Set((opts.extraAlerts ?? [])
    .filter(a => a.type !== opts.alertType)
    .map(a => alertLabel(a.type).toLowerCase())))
  const tail = others.length === 0 ? ''
    : others.length === 1 ? `Sur ce trade aussi : ${others[0]}.`
    : `Sur ce trade aussi : ${others.slice(0, -1).join(', ')} et ${others[others.length - 1]}.`

  const html = [
    kicker(`Alerte grave · session du ${sessionDay(opts.sessionDate)}`),
    h1(esc(title)),
    p(esc(body)),
    tail ? p(esc(tail), true) : '',
    p('Prends quelques minutes loin de l\u2019écran avant de décider de la suite. Le détail du trade et de ta session est dans Caldra.', true),
    button('Voir ma session', `${APP_URL}/dashboard`),
  ].filter(Boolean).join('\n')

  await brevoSend({
    sender: SENDER,
    replyTo: REPLY_TO,
    to: [{ email: opts.to }],
    subject: `Alerte grave : ${title}`,
    htmlContent: emailLayout({
      preheader: esc(body),
      body: html,
      footer: 'Tu reçois cet email car une alerte de niveau 3 a été détectée sur ton compte. Un seul email par type d\u2019alerte et par jour, toutes les autres alertes restent dans l\u2019app et tes notifications.',
    }),
  }, 'sendAlertEmail')
}

interface SupportMessageOpts {
  fromEmail: string
  fromName?: string
  subject?: string
  message: string
  plan?: string
  userId?: string
  /** false : pas d'accusé de réception (visiteur sans compte, adresse non vérifiée). */
  ack?: boolean
}

/**
 * Envoie un message du formulaire d'aide (onglet Aide ou page /support) vers la boîte
 * support, puis, pour un compte, un accusé de réception (copie de son message,
 * réponse possible par email). Retourne true si le message est parti vers le support.
 */
export async function sendSupportMessage(opts: SupportMessageOpts): Promise<boolean> {
  if (!opts.message) return false
  const supportInbox = process.env.SUPPORT_INBOX_EMAIL || SUPPORT_EMAIL
  // Sans compte, l'adresse n'est pas vérifiée : on le voit dès l'objet.
  const tag = opts.userId ? '[Support]' : '[Support, sans compte]'
  const subject = opts.subject?.trim() ? `${tag} ${opts.subject.trim()}` : `${tag} Nouveau message`

  const row = (k: string, v?: string) => v
    ? `<tr><td style="padding:3px 14px 3px 0;color:#6b7280;white-space:nowrap;vertical-align:top">${k}</td><td style="padding:3px 0;color:#111827">${v}</td></tr>`
    : ''
  const sent = await brevoSend({
    sender: { name: 'Caldra Support', email: 'noreply@getcaldra.com' },
    to: [{ email: supportInbox }],
    replyTo: { email: opts.fromEmail, name: opts.fromName || opts.fromEmail },
    subject,
    htmlContent: `<!DOCTYPE html><html lang="fr"><body style="margin:0;padding:24px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#111827;font-size:14px;line-height:1.6">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="font-size:13px;margin-bottom:16px">
    ${row('De', `${esc(opts.fromName || '')} &lt;${esc(opts.fromEmail)}&gt;`)}
    ${row('Plan', opts.plan ? esc(opts.plan) : undefined)}
    ${row('Compte', opts.userId ? esc(opts.userId) : 'Visiteur non connecté, adresse non vérifiée')}
    ${row('Sujet', opts.subject ? esc(opts.subject) : undefined)}
  </table>
  <div style="border-top:1px solid #e5e7eb;padding-top:16px;white-space:pre-wrap">${esc(opts.message)}</div>
  <p style="margin:20px 0 0;font-size:12px;color:#9ca3af">Répondre à cet email écrit directement à l'utilisateur.</p>
</body></html>`,
  }, 'sendSupportMessage')
  if (!sent) return false

  // Accusé de réception (best effort : un échec n'annule pas l'envoi au support).
  if (opts.fromEmail && opts.ack !== false) {
    const first = opts.fromName?.trim().split(/\s+/)[0]
    await brevoSend({
      sender: SENDER,
      replyTo: REPLY_TO,
      to: [{ email: opts.fromEmail }],
      subject: 'On a bien reçu ton message',
      htmlContent: emailLayout({
        preheader: 'Ton message est arrivé au support Caldra. On te répond par email.',
        body: [
          kicker('Support Caldra'),
          h1('Message bien reçu'),
          p(`${first ? `Merci ${esc(first)}, ton` : 'Merci, ton'} message est arrivé. On te répond par email à cette adresse, sous 24 h ouvrées.`),
          p('Pour ajouter une précision ou une capture, réponds simplement à cet email.', true),
          opts.subject?.trim() ? p(`<span style="color:#ffffff;font-weight:500">${esc(opts.subject.trim())}</span>`) : '',
          quote(esc(opts.message)),
        ].filter(Boolean).join('\n'),
        footer: 'Tu reçois cet email car tu as écrit au support depuis ton espace Caldra.',
      }),
    }, 'sendSupportAck')
  }
  return true
}

// ── Notifications groupées (un trade = un message par canal) ────────────────
// Mêmes textes que le push (lib/notifContent.ts) : titre = alerte principale,
// message naturel avec le chiffre clé, autres alertes nommées en fin de message.
// Pas d'emoji : couleur violette selon la gravité et icône de l'alerte (Discord).

export type AlertDigestItem = { type: string; level: number; message: string; detail?: Record<string, unknown> | null }

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

// « 2026-12-12 » → « 12 décembre »
function sessionDay(date: string): string {
  const [y, m, d] = String(date || '').split('-').map(Number)
  if (!y || !m || !d) return date
  return `${d} ${MONTHS[m - 1]}`
}

const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// Webhook Slack/Discord : une seule notification groupée pour le trade.
export async function sendWebhookAlertGroup(
  webhookUrl: string,
  alerts: AlertDigestItem[],
  sessionDate: string
): Promise<void> {
  if (!webhookUrl || !alerts.length) return
  // Jamais d'appel vers une adresse libre : Slack ou Discord officiels seulement (SSRF).
  if (!isAllowedWebhookUrl(webhookUrl)) return

  const { title, body, level, type } = groupNotif(alerts)
  const isDiscord = /discord(app)?\.com/.test(webhookUrl)
  const payload = isDiscord
    ? {
        username: 'Caldra',
        avatar_url: `${APP_URL}/icon-192.png`,
        embeds: [{
          color: level >= 3 ? 0x6d4fd6 : level >= 2 ? 0x9984d8 : 0x5c6070,
          title,
          description: body,
          thumbnail: { url: `${APP_URL}${notifIcon(type)}` },
          footer: { text: `Session du ${sessionDay(sessionDate)}` },
          url: `${APP_URL}/dashboard`,
        }],
      }
    : {
        username: 'Caldra',
        icon_url: `${APP_URL}/icon-192.png`,
        text: `*${escHtml(title)}*\n${escHtml(body)}\n<${APP_URL}/dashboard|Ouvrir Caldra>`,
      }

  await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  }).catch(() => {})
}

// Telegram (Bot API, canal Max) : une seule notification groupée pour le trade.
export async function sendTelegramAlertGroup(
  botToken: string,
  chatId: string,
  alerts: AlertDigestItem[],
  sessionDate: string
): Promise<void> {
  if (!botToken || !chatId || !alerts.length) return
  if (!isTelegramBotToken(botToken) || !isTelegramChatId(chatId)) return
  const { title, body } = groupNotif(alerts)
  const text = `<b>${escHtml(title)}</b>\n${escHtml(body)}\n\n<i>Session du ${sessionDay(sessionDate)}</i>`
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  }).catch(() => {})
}

// ── Emails de cycle de vie du compte (audit conformité du 2026-12-13) ─────────
// Support durable exigé par le Code de la consommation : confirmation de
// résiliation (art. L215-1-1), rappel avant la fin de l'essai gratuit, et
// confirmation d'effacement des données (RGPD, art. 17 et 19).

function firstNameOf(name?: string | null): string {
  return (name ?? '').trim().split(/\s+/)[0] ?? ''
}

function frDate(d: Date): string {
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

export async function sendAccountDeletedEmail(opts: { email: string; name?: string | null; subscriptionCanceled: boolean }): Promise<boolean> {
  if (!opts.email) return false
  const first = firstNameOf(opts.name)
  return brevoSend({
    sender: SENDER,
    replyTo: REPLY_TO,
    to: [{ email: opts.email }],
    subject: 'Ton compte Caldra est supprimé',
    htmlContent: emailLayout({
      preheader: 'Ton compte et tes données de trading ont été effacés.',
      body: [
        kicker('Compte'),
        h1('Compte supprimé'),
        p(`${first ? `${esc(first)}, ton` : 'Ton'} compte Caldra a été supprimé à ta demande. Ton profil, tes règles, tes trades, tes alertes, tes clés d’API et tes connexions de plateforme sont effacés de notre base.`),
        opts.subscriptionCanceled
          ? p('Ton abonnement est résilié : aucun nouveau prélèvement ne sera fait.')
          : '',
        p('Les factures déjà émises restent conservées par notre prestataire de paiement pendant la durée imposée par la loi (10 ans). Les sauvegardes techniques sont écrasées en quelques jours.', true),
        p('Si tu n’es pas à l’origine de cette suppression, réponds tout de suite à cet email.', true),
      ].filter(Boolean).join('\n'),
      footer: 'Tu reçois cet email car le compte Caldra lié à cette adresse vient d’être supprimé.',
    }),
  }, 'sendAccountDeletedEmail')
}

export async function sendTrialEndingEmail(opts: { email: string; name?: string | null; planName: string; amount: string; chargeDate: Date }): Promise<boolean> {
  if (!opts.email) return false
  const first = firstNameOf(opts.name)
  return brevoSend({
    sender: SENDER,
    replyTo: REPLY_TO,
    to: [{ email: opts.email }],
    subject: `Ton essai se termine le ${frDate(opts.chargeDate)}`,
    htmlContent: emailLayout({
      preheader: `Premier prélèvement de ${opts.amount} le ${frDate(opts.chargeDate)}, sauf résiliation avant.`,
      body: [
        kicker('Abonnement'),
        h1('Ton essai gratuit se termine bientôt'),
        p(`${first ? `${esc(first)}, ton` : 'Ton'} essai du plan ${esc(opts.planName)} se termine le ${frDate(opts.chargeDate)}. Ce jour-là, ta carte sera débitée de ${esc(opts.amount)}, puis chaque mois à la même date.`),
        p('Pour ne pas être prélevé, résilie avant cette date en deux clics : Caldra, menu Abonnement, puis « Résilier mon abonnement ». Tu gardes l’accès jusqu’à la fin de l’essai.'),
        button('Gérer mon abonnement', `${APP_URL}/dashboard`),
      ].join('\n'),
      footer: 'Tu reçois cet email car tu as commencé un essai gratuit de Caldra avec cette adresse.',
    }),
  }, 'sendTrialEndingEmail')
}

export async function sendSubscriptionCanceledEmail(opts: { email: string; name?: string | null; planName: string; accessUntil: Date | null }): Promise<boolean> {
  if (!opts.email) return false
  const first = firstNameOf(opts.name)
  const until = opts.accessUntil && opts.accessUntil.getTime() > Date.now()
    ? `Tu gardes l’accès jusqu’au ${frDate(opts.accessUntil)} inclus, puis aucun nouveau prélèvement ne sera fait. Jusqu’à cette date, tu peux réactiver ton abonnement dans « Gérer l’abonnement ».`
    : 'Aucun nouveau prélèvement ne sera fait.'
  return brevoSend({
    sender: SENDER,
    replyTo: REPLY_TO,
    to: [{ email: opts.email }],
    subject: 'Résiliation de ton abonnement Caldra confirmée',
    htmlContent: emailLayout({
      preheader: 'Ta demande de résiliation est enregistrée.',
      body: [
        kicker('Abonnement'),
        h1('Résiliation confirmée'),
        p(`${first ? `${esc(first)}, ta` : 'Ta'} résiliation du plan ${esc(opts.planName)} est enregistrée le ${frDate(new Date())}. ${until}`),
        p('Ton compte et ton historique restent disponibles. Tu peux te réabonner quand tu veux depuis le menu Abonnement.', true),
        p('Si tu n’es pas à l’origine de cette résiliation, réponds à cet email.', true),
      ].join('\n'),
      footer: 'Tu reçois cet email car un abonnement Caldra lié à cette adresse vient d’être résilié. Garde-le : il fait foi de ta résiliation.',
    }),
  }, 'sendSubscriptionCanceledEmail')
}

/**
 * Confirmation du contrat sur support durable (Code de la consommation, art. L221-13) :
 * reprend les informations essentielles des CGV et le formulaire de rétractation,
 * envoyée dès la souscription (avant le premier prélèvement).
 */
export async function sendSubscriptionConfirmationEmail(opts: {
  email: string; name?: string | null; planName: string; amount: string
  trialEnd: Date | null; subscribedAt: Date; discounted: boolean
}): Promise<boolean> {
  if (!opts.email) return false
  const first = firstNameOf(opts.name)
  const seller = `${LEGAL.brand}, ${esc(LEGAL.publisher)}, ${esc(LEGAL.status)}, SIREN ${LEGAL.siren}, ${esc(LEGAL.address)}, ${LEGAL.email}`
  const trial = opts.trialEnd
    ? `Ton essai gratuit court jusqu’au ${frDate(opts.trialEnd)}. Le premier prélèvement de ${esc(opts.amount)}${opts.discounted ? ' (remise de ton code promo déduite)' : ''} aura lieu ce jour-là, puis chaque mois à la même date. Un rappel t’est envoyé avant.`
    : `Le prélèvement de ${esc(opts.amount)}${opts.discounted ? ' (remise de ton code promo déduite)' : ''} a lieu aujourd’hui, puis chaque mois à la même date.`
  const mediator = LEGAL.mediator
    ? `En cas de litige non résolu avec nous, tu peux saisir gratuitement le médiateur de la consommation : ${esc(LEGAL.mediator.name)}, ${esc(LEGAL.mediator.address)}, ${esc(LEGAL.mediator.url)}.`
    : ''
  const form = [
    `À l’attention de ${LEGAL.publisher} (${LEGAL.brand}), ${LEGAL.address}, ${LEGAL.email} :`,
    'Je vous notifie par la présente ma rétractation du contrat portant sur la prestation de services ci-dessous :',
    `Abonnement ${opts.planName}, commandé le ${frDate(opts.subscribedAt)}.`,
    'Nom du consommateur :',
    'Adresse du consommateur :',
    'Signature du consommateur (uniquement en cas de notification sur papier) :',
    'Date :',
  ].map(l => esc(l)).join('<br>')

  return brevoSend({
    sender: SENDER,
    replyTo: REPLY_TO,
    to: [{ email: opts.email }],
    subject: `Ton abonnement Caldra ${opts.planName} est confirmé`,
    htmlContent: emailLayout({
      preheader: `Abonnement ${opts.planName} : ${opts.amount} par mois, sans engagement. Garde cet email.`,
      body: [
        kicker('Abonnement'),
        h1(`Bienvenue dans le plan ${esc(opts.planName)}`),
        p(`${first ? `${esc(first)}, ton` : 'Ton'} abonnement est confirmé le ${frDate(opts.subscribedAt)}. Garde cet email : il récapitule ton contrat.`),
        statRow([
          { label: 'Plan', value: esc(opts.planName) },
          { label: 'Prix', value: esc(opts.amount), unit: ' / mois' },
        ]),
        p(trial),
        p(`Abonnement mensuel sans engagement, renouvelé automatiquement chaque mois. Résiliation à tout moment, en ligne : menu Abonnement, « Résilier mon abonnement », ou la page <a href="${APP_URL}/resiliation" style="color:#ffffff">getcaldra.com/resiliation</a>. Elle prend effet à la fin de la période en cours, sans autre prélèvement.`),
        p(`<b style="color:#ffffff;font-weight:500">Droit de rétractation.</b> Tu disposes de 14 jours à compter du ${frDate(opts.subscribedAt)} pour te rétracter, sans motif, par email à ${LEGAL.email} ou avec le formulaire ci-dessous. Tu as demandé l’accès au service dès maintenant : pendant l’essai gratuit, rien n’est dû ; après le premier prélèvement, on te rembourse sous 14 jours, déduction faite des jours d’abonnement payant déjà écoulés.`),
        note(`<b style="color:#ffffff;font-weight:500">Formulaire de rétractation</b><br>(à remplir et renvoyer seulement si tu veux te rétracter)<br><br>${form}`),
        p(`Conditions générales de vente en vigueur (version ${LEGAL.termsVersion}) : <a href="${APP_URL}/cgv" style="color:#ffffff">getcaldra.com/cgv</a>. ${LEGAL.vat}.`, true),
        mediator ? p(mediator, true) : '',
        p(`Vendeur : ${seller}.`, true),
        button('Ouvrir Caldra', `${APP_URL}/dashboard`),
      ].filter(Boolean).join('\n'),
      footer: 'Tu reçois cet email car tu viens de souscrire un abonnement Caldra avec cette adresse.',
    }),
  }, 'sendSubscriptionConfirmationEmail')
}

/**
 * Copie au support d'une demande de résiliation faite sans connexion (page
 * /resiliation) : trace de la notification et suivi manuel si l'email saisi ne
 * correspond à aucun abonnement en cours.
 */
export async function sendCancellationRequestToSupport(opts: {
  firstName: string; lastName: string; email: string; contract: string; outcome: string
}): Promise<boolean> {
  const supportInbox = process.env.SUPPORT_INBOX_EMAIL || SUPPORT_EMAIL
  const at = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })
  return brevoSend({
    sender: SENDER,
    to: [{ email: supportInbox }],
    replyTo: { email: opts.email, name: `${opts.firstName} ${opts.lastName}`.slice(0, 120) },
    subject: `Résiliation demandée en ligne : ${opts.email}`,
    htmlContent: emailLayout({
      preheader: `Demande de résiliation sans connexion, ${at}.`,
      body: [
        kicker('Résiliation'),
        h1('Demande de résiliation reçue'),
        p(`Reçue le ${esc(at)} (heure de Paris) depuis la page Résilier votre contrat.`),
        note([
          `Nom : ${esc(opts.firstName)} ${esc(opts.lastName)}`,
          `Email du compte : ${esc(opts.email)}`,
          `Contrat indiqué : ${esc(opts.contract)}`,
          `Traitement automatique : ${esc(opts.outcome)}`,
        ].join('<br>')),
        p('Si aucun abonnement n’a été trouvé, réponds à cet email pour retrouver le compte et confirmer la résiliation par écrit.', true),
      ].join('\n'),
      footer: 'Email interne envoyé au support de Caldra.',
    }),
  }, 'sendCancellationRequestToSupport')
}
