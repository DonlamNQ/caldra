// Mise en page commune des emails Caldra (Brevo) : même style que l'app.
// Fond noir, carte #0c0d10, violet #9984d8 pour les données, bouton blanc, chiffres
// blancs, aucune police mono, pas d'emoji. Tables et styles en ligne pour Gmail,
// Outlook et Apple Mail. Les modèles d'authentification Supabase reprennent la même
// structure (docs/supabase-email-templates.md).

export const APP_URL = 'https://getcaldra.com'
export const SUPPORT_EMAIL = 'contact@getcaldra.com'

const FONT = "'Geist',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
const K = {
  bg: '#000000', card: '#0c0d10', cell: '#15161a', line: '#1f2026',
  tx: '#ffffff', tm: '#d9dbe0', td: '#9a9ca3', te: '#6b6e76', violet: '#9984d8',
}

/** Échappe un texte venu d'ailleurs (message, nom, sujet) avant de l'insérer. */
export function esc(s: unknown): string {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** « +€1 375 » / « −€385 » : signe, euro devant, espace insécable pour les milliers. */
export function money(v: number): string {
  const n = Math.round(Math.abs(v)).toLocaleString('fr-FR').replace(/[  \s]/g, ' ')
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}€${n}`
}

// ── Blocs ──────────────────────────────────────────────────────────────────────

export const kicker = (t: string) =>
  `<p style="margin:0 0 10px;font-size:11px;line-height:1.4;letter-spacing:.12em;text-transform:uppercase;font-weight:500;color:${K.violet}">${t}</p>`

export const h1 = (t: string) =>
  `<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-.01em;color:${K.tx}">${t}</h1>`

export const p = (html: string, muted = false) =>
  `<p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:${muted ? K.td : K.tm}">${html}</p>`

/** Bouton blanc (le seul appel à l'action de l'email). */
export const button = (label: string, href: string) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 6px">
  <tr><td bgcolor="#ffffff" style="border-radius:10px">
    <a href="${href}" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:14px;font-weight:500;line-height:1;color:#000000;text-decoration:none;border-radius:10px">${label}</a>
  </td></tr>
</table>`

/** Lien de secours sous un bouton (copier-coller si le bouton ne s'ouvre pas). */
export const fallbackLink = (href: string) =>
  `<p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:${K.te}">Si le bouton ne s'ouvre pas, copie ce lien dans ton navigateur :<br><a href="${href}" style="color:${K.td};word-break:break-all;text-decoration:underline">${href}</a></p>`

/** Rangée de chiffres (blancs) : jusqu'à 3 cases. */
export function stats(items: { label: string; value: string; unit?: string }[]): string {
  const cells = items.map((it, i) => `
    <td width="${Math.floor(100 / items.length)}%" valign="top" style="padding:${i === 0 ? '0 5px 0 0' : i === items.length - 1 ? '0 0 0 5px' : '0 5px'}">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td bgcolor="${K.cell}" style="background:${K.cell};border:1px solid ${K.line};border-radius:12px;padding:14px 14px 13px">
          <div style="font-size:10.5px;line-height:1.4;letter-spacing:.08em;text-transform:uppercase;color:${K.te};margin-bottom:6px">${it.label}</div>
          <div style="font-size:22px;line-height:1.15;font-weight:600;color:${K.tx};white-space:nowrap">${it.value}${it.unit ? `<span style="font-size:12px;font-weight:400;color:${K.te}">${it.unit}</span>` : ''}</div>
        </td></tr>
      </table>
    </td>`).join('')
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 16px"><tr>${cells}</tr></table>`
}

/** Encadré discret (précision, rappel). */
export const note = (html: string) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 14px">
  <tr><td style="border:1px solid ${K.line};border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.6;color:${K.td}">${html}</td></tr>
</table>`

/** Citation (copie d'un message de l'utilisateur), filet violet à gauche. */
export const quote = (html: string) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 16px">
  <tr><td style="border-left:2px solid ${K.violet};padding:4px 0 4px 14px;font-size:13.5px;line-height:1.65;color:${K.tm};white-space:pre-wrap">${html}</td></tr>
</table>`

/** Liste de points : titre blanc + précision. */
export const points = (items: [string, string][]) => items.map(([t, d]) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px">
  <tr><td style="border-left:2px solid ${K.violet};padding:2px 0 2px 14px">
    <div style="font-size:14px;line-height:1.5;font-weight:500;color:${K.tx}">${t}</div>
    <div style="font-size:13px;line-height:1.55;color:${K.td}">${d}</div>
  </td></tr>
</table>`).join('')

// ── Gabarit ────────────────────────────────────────────────────────────────────

/**
 * Email complet. `preheader` = texte d'aperçu dans la boîte de réception (invisible
 * dans l'email). `footer` = pourquoi la personne reçoit cet email.
 */
export function emailLayout(o: { preheader: string; body: string; footer?: string }): string {
  // Remplissage invisible : évite que le début du corps s'ajoute à l'aperçu.
  const pad = '&#847;&zwnj;&nbsp;'.repeat(40)
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>Caldra</title>
</head>
<body style="margin:0;padding:0;background:${K.bg};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px">${o.preheader}${pad}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${K.bg}" style="background:${K.bg}">
  <tr><td align="center" style="padding:36px 14px 40px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
      <tr><td style="padding:0 6px 20px;font-family:${FONT}">
        <a href="${APP_URL}" style="text-decoration:none"><span style="font-size:13px;font-weight:600;letter-spacing:8px;color:${K.tx}">CALDRA</span><span style="font-size:7px;font-weight:600;letter-spacing:3px;color:${K.violet};vertical-align:middle">SESSION</span></a>
      </td></tr>
      <tr><td bgcolor="${K.card}" style="background:${K.card};border:1px solid ${K.line};border-radius:16px;padding:30px 28px 26px;font-family:${FONT}">
${o.body}
      </td></tr>
      <tr><td style="padding:20px 6px 0;font-family:${FONT};font-size:12px;line-height:1.65;color:${K.te}">
        ${o.footer ? `${o.footer}<br><br>` : ''}Caldra · <a href="${APP_URL}" style="color:${K.te};text-decoration:underline">getcaldra.com</a> · <a href="mailto:${SUPPORT_EMAIL}" style="color:${K.te};text-decoration:underline">${SUPPORT_EMAIL}</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`
}
