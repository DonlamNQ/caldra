'use strict'

const $ = id => document.getElementById(id)
const APP = 'https://getcaldra.com'
const money = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function ago(t) {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000))
  if (s < 60) return "à l'instant"
  const m = Math.round(s / 60)
  if (m < 60) return `il y a ${m} min`
  const h = Math.round(m / 60)
  return h < 24 ? `il y a ${h} h` : `il y a ${Math.round(h / 24)} j`
}

const envLabel = e => (e === 'live' ? 'Réel' : 'Démo et prop')
const open = url => chrome.tabs.create({ url })

async function state() {
  try { return await chrome.runtime.sendMessage({ type: 'caldra:status' }) } catch (e) { return null }
}

async function render() {
  const s = await state()
  if (!s) { $('link-txt').textContent = 'Extension indisponible, rouvre la fenêtre.'; return }
  $('ver').textContent = 'v' + s.version
  const app = s.appOrigin || APP

  // Liaison Caldra
  $('link-dot').className = 'dot ' + (s.paired ? 'ok' : 'wait')
  $('link-txt').textContent = s.paired
    ? `Relié${s.email ? ' à ' + s.email : ''}`
    : s.invalid ? 'Liaison révoquée depuis Caldra. Relie à nouveau ton compte.' : 'Pas encore relié à ton compte Caldra.'
  $('link-btn').hidden = s.paired
  $('link-btn').onclick = () => open(app + '/connect/tradovate')
  $('unlink').hidden = !s.paired
  $('open-caldra').onclick = e => { e.preventDefault(); open(app + '/dashboard') }

  // Flux Tradovate
  const n = (s.accounts || []).length
  $('feed-dot').className = 'dot ' + (s.live ? 'ok' : '')
  $('feed-txt').textContent = s.live
    ? `Flux actif · ${(s.envs || []).map(envLabel).join(', ')}${n ? ` · ${n} compte${n > 1 ? 's' : ''}` : ''}`
    : "Ouvre Tradovate dans ce navigateur et garde l'onglet ouvert pendant ta session."
  $('feed-btn').hidden = s.live
  $('feed-btn').onclick = () => open('https://trader.tradovate.com/')

  // Comptes suivis
  const sel = $('follow')
  sel.textContent = ''
  const add = (value, label) => { const o = document.createElement('option'); o.value = value; o.textContent = label; sel.appendChild(o) }
  add('all', 'Tous les comptes')
  for (const a of s.accounts || []) add(a.key, `${a.name} · ${envLabel(a.env)}`)
  if (s.follow && s.follow !== 'all' && ![...sel.options].some(o => o.value === s.follow)) add(s.follow, 'Compte choisi (hors ligne)')
  sel.value = s.follow || 'all'
  $('follow-card').hidden = n < 2 && (s.follow || 'all') === 'all'
  sel.onchange = async () => { await chrome.runtime.sendMessage({ type: 'popup:follow', follow: sel.value }); render() }

  // Dernier envoi
  const t = s.lastTrade
  $('last-card').hidden = !t
  if (t) {
    const dir = t.direction === 'long' ? 'long' : 'short'
    const pnl = t.kind === 'close' && t.pnl != null ? ` · ${t.pnl >= 0 ? '+' : ''}${money.format(t.pnl)} $` : ''
    $('last-txt').textContent = `${t.symbol} ${dir} ${t.kind === 'close' ? 'fermé' : 'ouvert'}${pnl} · ${ago(t.at)}${s.pending ? ` · ${s.pending} en attente` : ''}`
  }

  $('err').hidden = !s.lastError
  $('err').textContent = s.lastError || ''
}

$('unlink').onclick = async e => {
  e.preventDefault()
  await chrome.runtime.sendMessage({ type: 'caldra:unpair' })
  render()
}

render()
setInterval(render, 5000)
