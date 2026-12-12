/*
 * Caldra pour Tradovate : service worker.
 *
 * - garde la liaison au compte Caldra (clé d'ingest dédiée, reçue depuis la page
 *   /connect/tradovate de Caldra) ;
 * - envoie chaque ouverture / clôture de trade à /api/ingest, une seule fois (registre
 *   des envois + file d'attente avec reprises si le réseau coupe) ;
 * - signale à Caldra que le flux Tradovate est actif (heartbeat, 1 par minute au plus).
 */
'use strict'

const VERSION = chrome.runtime.getManifest().version
const DEFAULT_API = 'https://caldra-sable.vercel.app'
const API_ALLOW = ['https://caldra-sable.vercel.app', 'https://getcaldra.com', 'https://www.getcaldra.com', 'http://localhost:3000']
const APP_ALLOW = ['https://getcaldra.com', 'https://www.getcaldra.com', 'https://caldra-sable.vercel.app', 'http://localhost:3000']
const TV_HOSTS = ['trader.tradovate.com', 'web.ninjatrader.com', 'web-trader.ninjatrader.com']
const CONNECT_URL = 'https://getcaldra.com/connect/tradovate'
const LIVE_MS = 3 * 60_000
const KEEP_POSTED_MS = 10 * 86_400_000

// ── Stockage (sérialisé : plusieurs onglets peuvent écrire en même temps) ──────
let lock = Promise.resolve()
function locked(fn) { const p = lock.then(fn, fn); lock = p.catch(() => {}); return p }
const read = keys => chrome.storage.local.get(keys)
const write = obj => chrome.storage.local.set(obj)

function originOf(url) { try { return new URL(url).origin } catch (e) { return '' } }
function hostOf(url) { try { return new URL(url).host } catch (e) { return '' } }

// ── Cycle de vie ───────────────────────────────────────────────────────────────
chrome.runtime.onInstalled.addListener(details => {
  chrome.alarms.create('tick', { periodInMinutes: 1 })
  refreshBadge()
  if (details.reason === 'install') chrome.tabs.create({ url: CONNECT_URL + '?ext=installed' })
})
chrome.runtime.onStartup.addListener(() => { chrome.alarms.create('tick', { periodInMinutes: 1 }); refreshBadge() })
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'tick') { drain(); refreshBadge() } })

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  route(msg || {}, sender).then(reply, e => reply({ ok: false, error: String((e && e.message) || e) }))
  return true
})

async function route(m, sender) {
  const fromPopup = !sender.tab && originOf(sender.url) === originOf(chrome.runtime.getURL('/'))
  const fromTradovate = sender.tab && TV_HOSTS.includes(hostOf(sender.url))
  const fromCaldra = sender.tab && APP_ALLOW.includes(originOf(sender.url))

  if (fromTradovate && m.type === 'tv:trade') return onTrade(m)
  if (fromTradovate && m.type === 'tv:hb') return onHeartbeat(m)
  if (fromCaldra && m.type === 'caldra:pair') return onPair(m, originOf(sender.url))
  if ((fromCaldra || fromPopup) && m.type === 'caldra:unpair') return onUnpair()
  if ((fromCaldra || fromPopup) && m.type === 'caldra:status') return publicState()
  if (fromPopup && m.type === 'popup:follow') return setFollow(m.follow)
  return { ok: false, error: 'unknown' }
}

// ── Liaison au compte Caldra ───────────────────────────────────────────────────
async function onPair(m, origin) {
  const key = String(m.key || '')
  if (!/^cal_[a-f0-9]{40}$/.test(key)) return { ok: false, error: 'key' }
  const apiBase = API_ALLOW.includes(m.apiBase) ? m.apiBase : DEFAULT_API
  await locked(() => write({
    link: { key, apiBase, appOrigin: origin, email: String(m.email || '').slice(0, 160), pairedAt: Date.now() },
    queue: [], hbAt: 0,
  }))
  refreshBadge()
  return { ok: true, version: VERSION }
}

async function onUnpair() {
  await locked(() => chrome.storage.local.remove(['link', 'queue', 'hbAt']))
  refreshBadge()
  return { ok: true }
}

async function setFollow(follow) {
  const v = typeof follow === 'string' && follow ? follow.slice(0, 80) : 'all'
  await write({ prefs: { follow: v } })
  return { ok: true }
}

async function publicState() {
  const { link, status = {}, prefs = { follow: 'all' }, queue = [] } = await read(['link', 'status', 'prefs', 'queue'])
  const live = !!(status.live && status.liveAt && Date.now() - status.liveAt < LIVE_MS)
  return {
    ok: true, version: VERSION,
    paired: !!(link && link.key && !link.invalid), invalid: !!(link && link.invalid),
    email: link ? link.email : null, appOrigin: link ? link.appOrigin : null, pairedAt: link ? link.pairedAt : null,
    live, envs: status.envs || [], accounts: status.accounts || [], liveAt: status.liveAt || null,
    lastTrade: status.lastTrade || null, lastError: status.lastError || null,
    pending: queue.length, follow: prefs.follow || 'all',
  }
}

// ── Trades : file d'attente, une seule fois par ouverture / clôture ────────────
async function onTrade(m) {
  if (m.kind !== 'open' && m.kind !== 'close') return { ok: false, error: 'kind' }
  if (!m.key || !m.payload) return { ok: false, error: 'payload' }
  const r = await locked(async () => {
    const { link, posted = {}, queue = [] } = await read(['link', 'posted', 'queue'])
    if (!link || !link.key || link.invalid) return { ok: false, error: 'not_linked' }
    const p = posted[m.key] || {}
    if (p.c || (m.kind === 'open' && p.o)) return { ok: true, duplicate: true }
    if (queue.some(x => x.key === m.key && x.kind === m.kind)) return { ok: true, queued: true }
    // Une clôture rend inutile une ouverture pas encore partie : /api/ingest lance aussi
    // les détecteurs d'entrée sur une clôture sans ouverture connue.
    const q = m.kind === 'close' ? queue.filter(x => !(x.key === m.key && x.kind === 'open')) : queue
    q.push({ id: crypto.randomUUID(), kind: m.kind, key: m.key, payload: m.payload, account: m.account || null, tries: 0, next: 0, at: Date.now() })
    await write({ queue: q.slice(-500) })
    return { ok: true, queued: true }
  })
  drain()
  return r
}

let draining = null
function drain() {
  if (!draining) draining = (async () => { try { await drainLoop() } finally { draining = null } })()
  return draining
}

async function drainLoop() {
  for (let i = 0; i < 200; i++) {
    const { link, queue = [] } = await read(['link', 'queue'])
    if (!link || !link.key || link.invalid || !queue.length) return
    const now = Date.now()
    // Première entrée prête dont aucune entrée plus ancienne de la même clé n'attend
    // (une clôture ne part jamais avant son ouverture).
    const item = queue.find((x, idx) => x.next <= now && !queue.slice(0, idx).some(y => y.key === x.key))
    if (!item) return
    const res = await send(link, item)
    await locked(async () => {
      const st = await read(['queue', 'posted', 'status', 'link'])
      let q = (st.queue || []).filter(x => x.id !== item.id)
      const status = st.status || {}
      if (res.ok) {
        const posted = prune(st.posted || {})
        const p = posted[item.key] || {}
        if (item.kind === 'open') p.o = Date.now(); else p.c = Date.now()
        posted[item.key] = p
        status.lastTrade = {
          kind: item.kind, symbol: item.payload.symbol, direction: item.payload.direction,
          pnl: item.payload.pnl ?? null, account: item.account, at: Date.now(),
          alerts: res.alerts || 0,
        }
        status.lastError = null
        await write({ queue: q, posted, status })
      } else if (res.invalidKey) {
        // Clé révoquée côté Caldra (déconnexion ou nouvelle liaison) : on s'arrête là.
        await write({ queue: [], status: { ...status, lastError: 'Liaison révoquée depuis Caldra.' }, link: st.link ? { ...st.link, invalid: true } : st.link })
      } else if (res.retry && item.tries < 12 && Date.now() - item.at < 86_400_000) {
        q = (st.queue || []).map(x => x.id === item.id ? { ...x, tries: x.tries + 1, next: Date.now() + Math.min(30 * 60_000, 15_000 * 2 ** x.tries) } : x)
        await write({ queue: q, status: { ...status, lastError: res.error || 'Réseau indisponible, nouvel essai bientôt.' } })
      } else {
        await write({ queue: q, status: { ...status, lastError: res.error || 'Trade refusé par Caldra.' } })
      }
    })
    if (res.invalidKey) { refreshBadge(); return }
    if (res.retry) return
  }
}

async function send(link, item) {
  try {
    const r = await fetch(link.apiBase + '/api/ingest', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-caldra-key': link.key },
      body: JSON.stringify(item.payload),
    })
    if (r.ok) { const j = await r.json().catch(() => ({})); return { ok: true, alerts: j.alerts_generated || 0 } }
    if (r.status === 401) return { invalidKey: true }
    if (r.status === 429 || r.status >= 500) return { retry: true, error: 'Caldra indisponible (' + r.status + '), nouvel essai bientôt.' }
    const t = await r.text().catch(() => '')
    return { error: 'Trade refusé (' + r.status + ') ' + t.slice(0, 160) }
  } catch (e) {
    return { retry: true, error: 'Réseau indisponible, nouvel essai bientôt.' }
  }
}

function prune(posted) {
  const lim = Date.now() - KEEP_POSTED_MS
  for (const k of Object.keys(posted)) {
    const p = posted[k]
    if (Math.max(p.o || 0, p.c || 0) < lim) delete posted[k]
  }
  return posted
}

// ── Présence du flux Tradovate ─────────────────────────────────────────────────
async function onHeartbeat(m) {
  const now = Date.now()
  await locked(async () => {
    const { status = {} } = await read('status')
    status.live = !!m.live
    status.envs = Array.isArray(m.envs) ? m.envs.slice(0, 4) : []
    if (Array.isArray(m.accounts) && m.accounts.length) status.accounts = m.accounts.slice(0, 100)
    status.host = m.host || null
    if (m.live) status.liveAt = now
    await write({ status })
  })
  if (m.live) await postHeartbeat(m)
  refreshBadge()
  drain()
  return { ok: true }
}

async function postHeartbeat(m) {
  const { link, hbAt = 0 } = await read(['link', 'hbAt'])
  if (!link || !link.key || link.invalid) return
  if (Date.now() - hbAt < 55_000) return
  await write({ hbAt: Date.now() })
  try {
    const r = await fetch(link.apiBase + '/api/tradovate/heartbeat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-caldra-key': link.key },
      body: JSON.stringify({
        version: VERSION,
        envs: m.envs || [],
        accounts: (m.accounts || []).map(a => a.name).filter(Boolean).slice(0, 50),
      }),
    })
    if (r.status === 401) await locked(async () => { const { link: l } = await read('link'); if (l) await write({ link: { ...l, invalid: true } }) })
  } catch (e) {}
}

// ── Badge de l'icône : « ! » tant que l'extension n'est pas reliée à Caldra ────
async function refreshBadge() {
  try {
    const { link } = await read('link')
    const bad = !link || !link.key || link.invalid
    await chrome.action.setBadgeText({ text: bad ? '!' : '' })
    if (bad) await chrome.action.setBadgeBackgroundColor({ color: '#f59e0b' })
  } catch (e) {}
}
