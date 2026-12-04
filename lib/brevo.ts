import { alertLabel } from './alertLabels'

interface WeeklyReportEmailOpts {
  to: string
  weekLabel: string
  weekStart: string
  pdfBase64: string
  kind?: 'week' | 'month'   // hebdomadaire (défaut) ou mensuel
  stats: {
    avgScore: number
    totalPnl: number
    winRate: number
    totalTrades: number
    totalAlerts: number
    criticalAlerts: number
  }
}

export async function sendWeeklyReportEmail(opts: WeeklyReportEmailOpts): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey || !opts.to) return

  const { stats } = opts
  const kind = opts.kind ?? 'week'
  const periodWord = kind === 'month' ? 'mensuel' : 'hebdomadaire'
  const binWord = kind === 'month' ? 'du mois' : 'de la semaine'
  const granWord = kind === 'month' ? 'semaine par semaine' : 'jour par jour'
  const pnlSign = stats.totalPnl >= 0 ? '+' : ''
  const pnlColor = stats.totalPnl >= 0 ? '#00d17a' : '#ff5a3d'
  const scoreColor = stats.avgScore >= 70 ? '#00d17a' : stats.avgScore >= 40 ? '#ffab00' : '#ff5a3d'
  const filename = `caldra-rapport-${kind === 'month' ? 'mensuel' : 'hebdo'}-${opts.weekStart}.pdf`

  await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Caldra', email: 'noreply@getcaldra.com' },
      to: [{ email: opts.to }],
      subject: `Rapport ${periodWord} · ${opts.weekLabel}`,
      attachment: [{ content: opts.pdfBase64, name: filename }],
      htmlContent: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="background:#06060c;margin:0;padding:32px 16px;font-family:'DM Sans',system-ui,sans-serif">
  <div style="max-width:520px;margin:0 auto">

    <div style="margin-bottom:24px">
      <span style="font-size:11px;letter-spacing:3px;color:#7c3aed;text-transform:uppercase">Caldra</span>
      <span style="font-size:11px;color:#475569;margin-left:12px">Rapport ${periodWord}</span>
    </div>

    <div style="background:#10101e;border:1px solid #1e1e35;border-radius:12px;padding:28px;position:relative;overflow:hidden;margin-bottom:16px">
      <div style="position:absolute;top:0;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent,#7c3aedcc,transparent)"></div>

      <div style="font-size:13px;font-weight:400;color:#94a3b8;margin-bottom:6px;letter-spacing:.3px">${opts.weekLabel}</div>
      <div style="font-size:24px;font-weight:300;color:#eae8f5;margin-bottom:20px">Votre bilan ${binWord}</div>

      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:20px">
        <div style="background:#0d0d1a;border:1px solid #1e1e35;border-radius:8px;padding:14px;text-align:center">
          <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px">Score</div>
          <div style="font-size:26px;font-weight:300;color:${scoreColor}">${stats.avgScore}<span style="font-size:12px;color:#475569">/100</span></div>
        </div>
        <div style="background:#0d0d1a;border:1px solid #1e1e35;border-radius:8px;padding:14px;text-align:center">
          <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px">PnL</div>
          <div style="font-size:26px;font-weight:300;color:${pnlColor}">${pnlSign}€${Math.abs(stats.totalPnl).toFixed(0)}</div>
        </div>
        <div style="background:#0d0d1a;border:1px solid #1e1e35;border-radius:8px;padding:14px;text-align:center">
          <div style="font-size:10px;color:#475569;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px">Win rate</div>
          <div style="font-size:26px;font-weight:300;color:#eae8f5">${stats.winRate}%</div>
        </div>
      </div>

      <div style="font-size:12px;color:#64748b;margin-bottom:20px;text-align:center">
        ${stats.totalTrades} trade${stats.totalTrades > 1 ? 's' : ''} · ${stats.totalAlerts} alerte${stats.totalAlerts > 1 ? 's' : ''}${stats.criticalAlerts > 0 ? ` · <span style="color:#ff5a3d">${stats.criticalAlerts} critique${stats.criticalAlerts > 1 ? 's' : ''}</span>` : ''}
      </div>

      <div style="font-size:11px;color:#64748b;background:#0a0a18;border:1px solid #1e1e35;border-radius:6px;padding:10px 14px;margin-bottom:20px">
        📎 Rapport complet en pièce jointe — score ${granWord}, journal des trades, détail des alertes comportementales.
      </div>

      <a href="https://getcaldra.com/dashboard"
         style="display:block;text-align:center;padding:13px;background:rgba(124,58,237,.08);border:1px solid rgba(124,58,237,.25);border-radius:8px;color:#7c3aed;text-decoration:none;font-size:13px;letter-spacing:.5px">
        Ouvrir le dashboard →
      </a>
    </div>

    <div style="text-align:center;font-size:10px;color:#334155">
      Caldra · <a href="https://getcaldra.com" style="color:#334155;text-decoration:none">getcaldra.com</a>
    </div>

  </div>
</body>
</html>`,
    }),
  }).catch(() => {})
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
  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey || !opts.to) return

  const typeFmt = opts.alertType.replace(/_/g, ' ')
  const subject = `⛔ Alerte Caldra — ${opts.message}`

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Caldra', email: 'noreply@getcaldra.com' },
      to: [{ email: opts.to }],
      subject,
      htmlContent: `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f6f6f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#111827;font-size:15px;line-height:1.6">
  <div style="max-width:560px;margin:0 auto;padding:40px 16px">

    <!-- Header -->
    <div style="background:#ffffff;border-radius:8px 8px 0 0;border:1px solid #e5e7eb;border-bottom:none;padding:20px 28px">
      <span style="font-size:13px;font-weight:700;letter-spacing:8px;color:#7c3aed;text-transform:uppercase">CALDRA</span>
      <span style="font-size:7px;font-weight:600;letter-spacing:3px;color:#9ca3af;text-transform:uppercase;margin-left:8px;vertical-align:middle">SESSION</span>
    </div>

    <!-- Body -->
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-top:2px solid #dc3218;border-bottom:none;padding:28px 28px 24px">
      <p style="margin:0 0 16px">Bonjour,</p>

      <p style="margin:0 0 16px">Une alerte critique vient d'être détectée sur ta session du <strong>${opts.sessionDate}</strong>.</p>

      <p style="margin:0 0 16px"><strong>${opts.message}</strong> — ${typeFmt} (niveau ${opts.level}/3).</p>

      <p style="margin:0 0 16px">C'est le signal de t'arrêter pour aujourd'hui. Continuer dans cet état augmente le risque de prises de décisions impulsives et de pertes supplémentaires.</p>

      <p style="margin:0 0 28px">Consulte ton dashboard pour le détail complet de ta session : <a href="https://getcaldra.com/dashboard" style="color:#7c3aed;text-decoration:none;font-weight:500">getcaldra.com/dashboard</a></p>

      <p style="margin:0 0 4px">Bonne discipline,</p>
      <p style="margin:0;color:#6b7280">L'équipe Caldra</p>
    </div>

    <!-- Footer -->
    <div style="background:#fafafa;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px;padding:14px 28px">
      <p style="margin:0;font-size:11px;color:#9ca3af">
        Caldra · <a href="https://getcaldra.com" style="color:#9ca3af;text-decoration:none">getcaldra.com</a>
        &nbsp;·&nbsp; <a href="https://getcaldra.com/settings/rules" style="color:#9ca3af;text-decoration:none">Gérer les alertes</a>
      </p>
    </div>

  </div>
</body>
</html>`,
    }),
  }).catch(err => console.error('[brevo] sendAlertEmail fetch error:', err))
  if (res && !res.ok) {
    const body = await res.text().catch(() => '')
    console.error(`[brevo] sendAlertEmail HTTP ${res.status}:`, body)
  }
}

interface SupportMessageOpts {
  fromEmail: string
  fromName?: string
  subject?: string
  message: string
  plan?: string
}

/**
 * Envoie un message du formulaire d'aide in-app vers la boîte support.
 * Retourne true si l'email est parti, false sinon (clé manquante ou erreur HTTP).
 */
export async function sendSupportMessage(opts: SupportMessageOpts): Promise<boolean> {
  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey || !opts.message) return false

  const supportInbox = process.env.SUPPORT_INBOX_EMAIL || 'contact@getcaldra.com'
  const subject = opts.subject?.trim()
    ? `[Support] ${opts.subject.trim()}`
    : '[Support] Nouveau message depuis le dashboard'

  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Caldra Support', email: 'noreply@getcaldra.com' },
        to: [{ email: supportInbox }],
        replyTo: { email: opts.fromEmail, name: opts.fromName || opts.fromEmail },
        subject,
        htmlContent: `<!DOCTYPE html><html><body style="font-family:-apple-system,Segoe UI,sans-serif;color:#111827;font-size:14px;line-height:1.6">
  <p style="margin:0 0 8px"><strong>De :</strong> ${esc(opts.fromName || '')} &lt;${esc(opts.fromEmail)}&gt;</p>
  ${opts.plan ? `<p style="margin:0 0 8px"><strong>Plan :</strong> ${esc(opts.plan)}</p>` : ''}
  ${opts.subject ? `<p style="margin:0 0 8px"><strong>Sujet :</strong> ${esc(opts.subject)}</p>` : ''}
  <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0">
  <p style="white-space:pre-wrap;margin:0">${esc(opts.message)}</p>
</body></html>`,
      }),
    })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      console.error(`[brevo] sendSupportMessage HTTP ${res.status}:`, body)
      return false
    }
    return true
  } catch (err) {
    console.error('[brevo] sendSupportMessage fetch error:', err)
    return false
  }
}

// ── Notifications groupées (un trade = un message par canal) ────────────────
// Un même trade peut déclencher plusieurs alertes ; on n'envoie qu'UN message par
// canal, construit autour de l'alerte la plus grave (= principale) avec les autres
// nommées dans le corps. Au-delà de 3 alertes au total, le reste est résumé (le
// téléphone/Telegram coupent les messages longs).

export type AlertDigestItem = { type: string; level: number; message: string }

function lvlEmoji(level: number): string {
  return level >= 3 ? '🔴' : level >= 2 ? '🟠' : '🟡'
}

// Alerte principale (plus grave) + ligne « Aussi : … » nommant les autres.
function alertDigest(alerts: AlertDigestItem[]): { top: AlertDigestItem; extra: string } {
  const sorted = [...alerts].sort((a, b) => b.level - a.level)
  const top = sorted[0]
  const others = sorted.slice(1)
  const named = others.slice(0, 2).map(a => alertLabel(a.type))
  const remaining = others.length - named.length
  let extra = ''
  if (named.length) {
    extra = `Aussi : ${named.join(', ')}`
    if (remaining > 0) extra += ` + ${remaining} autre${remaining > 1 ? 's' : ''}`
  }
  return { top, extra }
}

// Webhook Slack/Discord — une seule notification groupée pour le trade.
export async function sendWebhookAlertGroup(
  webhookUrl: string,
  alerts: AlertDigestItem[],
  sessionDate: string
): Promise<void> {
  if (!webhookUrl || !alerts.length) return

  const { top, extra } = alertDigest(alerts)
  const emoji = lvlEmoji(top.level)
  const typeFmt = alertLabel(top.type)
  const desc = extra ? `${top.message}\n${extra}` : top.message

  const isDiscord = webhookUrl.includes('discord.com')
  const body = isDiscord
    ? {
        username: 'Caldra',
        embeds: [{
          color: top.level >= 3 ? 0xff5a3d : top.level >= 2 ? 0xffab00 : 0x94a3b8,
          title: `${emoji} L${top.level} · ${typeFmt}`,
          description: desc,
          footer: { text: `Caldra · Session ${sessionDate}` },
          url: 'https://getcaldra.com/dashboard',
        }],
      }
    : {
        username: 'Caldra',
        icon_emoji: ':bar_chart:',
        text: `${emoji} *L${top.level} · ${typeFmt}*\n${desc}\n<https://getcaldra.com/dashboard|Ouvrir le dashboard>`,
      }

  await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {})
}

// Telegram (Bot API, canal Max) — une seule notification groupée pour le trade.
export async function sendTelegramAlertGroup(
  botToken: string,
  chatId: string,
  alerts: AlertDigestItem[],
  sessionDate: string
): Promise<void> {
  if (!botToken || !chatId || !alerts.length) return
  const { top, extra } = alertDigest(alerts)
  const emoji = lvlEmoji(top.level)
  const typeFmt = alertLabel(top.type)
  const desc = extra ? `${top.message}\n${extra}` : top.message
  const text = `${emoji} *L${top.level} · ${typeFmt}*\n${desc}\n\nCaldra · Session ${sessionDate}`
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown', disable_web_page_preview: true }),
  }).catch(() => {})
}
