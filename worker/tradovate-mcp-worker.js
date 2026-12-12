'use strict'

/*
 * Worker Tradovate / NinjaTrader : connexion directe par le serveur MCP officiel.
 *
 * Le trader autorise Caldra sur la page NinjaTrader (OAuth 2.1 + PKCE, page
 * /connect/tradovate) ; les jetons sont stockés chiffrés dans tradovate_mcp_connections.
 * Ce worker, pour chaque connexion active :
 *   1. renouvelle le jeton d'accès (~80 min) avec le refresh token rotatif (~26 h
 *      glissantes), un seul processus à la fois (verrou refresh_lock_until) ;
 *   2. lit les exécutions des derniers jours (outil MCP fill_history) ;
 *   3. reconstruit les allers-retours avec le même code que l'extension Chrome
 *      (extension/tradovate/core.js) et poste ouverture + clôture à /api/ingest.
 * Ordinateur du trader éteint compris. Rien n'est importé avant connected_at.
 *
 * Environnement : SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, MT5_ENC_KEY (identique à
 * Vercel), CALDRA_INGEST_URL (défaut caldra-sable.vercel.app), TRADOVATE_POLL_SECONDS (15).
 * Lu dans le .env du dossier, puis dans C:\caldra-worker\.env (worker MT5, même VPS) pour
 * les clés qui manquent ; autre fichier possible avec CALDRA_SHARED_ENV.
 * UN SEUL processus à la fois (comme le worker cTrader) : deux workers qui renouvellent le
 * même jeton se feraient révoquer l'autorisation par la rotation du refresh token.
 */

const crypto = require('crypto')

let core
try { core = require('./tradovate-core.js') } catch { core = require('../extension/tradovate/core.js') }

const TABLE = 'tradovate_mcp_connections'
const PROTOCOL = '2025-06-18'
const VERSION = '1.0.0'
const LOOKBACK_MS = 4 * 86_400_000          // fenêtre d'exécutions relue à chaque passage
const REFRESH_MARGIN_MS = 12 * 60_000       // renouvelle le jeton 12 min avant expiration
const SESSION_MAX_MS = 45 * 60_000          // session MCP rouverte toutes les 45 min
const HEARTBEAT_MS = 60_000                 // last_sync_at écrit au plus une fois par minute
const ACCOUNTS_MS = 10 * 60_000
const CATALOG_MS = 12 * 3_600_000
const KEEP_POSTED_MS = 10 * 86_400_000

// ── Chiffrement (même schéma que lib/secretCrypto.ts : iv(12) || ct || tag(16)) ──
function makeCrypto(secret) {
  const key = crypto.createHash('sha256').update(String(secret || '')).digest()
  return {
    enc(plain) {
      const iv = crypto.randomBytes(12)
      const c = crypto.createCipheriv('aes-256-gcm', key, iv)
      const e = Buffer.concat([c.update(String(plain), 'utf8'), c.final()])
      return Buffer.concat([iv, e, c.getAuthTag()]).toString('base64')
    },
    dec(b64) {
      const d = Buffer.from(String(b64), 'base64')
      const dc = crypto.createDecipheriv('aes-256-gcm', key, d.subarray(0, 12))
      dc.setAuthTag(d.subarray(d.length - 16))
      return Buffer.concat([dc.update(d.subarray(12, d.length - 16)), dc.final()]).toString('utf8')
    },
  }
}

function defaultConfig(env) {
  const api = `https://${env}.tradovateapi.com`
  return { token: `${api}/auth/oauthtoken`, resource: `https://mcp-${env}.tradovateapi.com/mcp` }
}

// ── Réponses MCP ─────────────────────────────────────────────────────────────
function sseFind(text, id) {
  for (const block of String(text).split(/\r?\n\r?\n/)) {
    const data = block.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n')
    if (!data) continue
    try { const m = JSON.parse(data); if (m && m.id === id) return m } catch {}
  }
  return null
}

function textOf(result) {
  const parts = [...((result && result.content) || []), ...((result && result.contents) || [])]
  return parts.map(p => (p && typeof p.text === 'string' ? p.text : '')).join('\n')
}

function payloadOf(result) {
  if (!result) return null
  if (result.structuredContent != null) return result.structuredContent
  const parts = [...(result.content || []), ...(result.contents || [])]
  for (const p of parts) {
    if (p && typeof p.text === 'string') { try { return JSON.parse(p.text) } catch { return p.text } }
  }
  return null
}

// Premier tableau d'objets d'une réponse ; gère le format compact { columns, rows }.
function firstObjectArray(v, depth = 0) {
  if (depth > 4 || v == null) return null
  if (Array.isArray(v)) return v.length === 0 || (v[0] && typeof v[0] === 'object') ? v : null
  if (typeof v === 'object') {
    if (Array.isArray(v.columns) && Array.isArray(v.rows)) {
      return v.rows.map(row => Object.fromEntries(v.columns.map((c, i) => [typeof c === 'string' ? c : (c && c.name), row[i]])))
    }
    for (const k of Object.keys(v)) { const a = firstObjectArray(v[k], depth + 1); if (a) return a }
  }
  return null
}

// ── Client MCP (transport Streamable HTTP, réponses JSON ou SSE) ─────────────────
class McpClient {
  constructor(resource, fetchImpl) {
    this.resource = resource
    this.fetch = fetchImpl
    this.session = null
    this.protocol = PROTOCOL
    this.id = 0
    this.initAt = 0
  }

  async post(token, body) {
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }
    if (this.session) { headers['Mcp-Session-Id'] = this.session; headers['MCP-Protocol-Version'] = this.protocol }
    const r = await this.fetch(this.resource, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) })
    const sid = r.headers.get('mcp-session-id')
    if (sid) this.session = sid
    if (body.id == null) { await r.text().catch(() => {}); return null }
    const text = await r.text()
    if (!r.ok) { const e = new Error(`mcp_http_${r.status}: ${text.slice(0, 200)}`); e.status = r.status; throw e }
    const msg = (r.headers.get('content-type') || '').includes('text/event-stream') ? sseFind(text, body.id) : JSON.parse(text)
    if (!msg) throw new Error('mcp_empty')
    if (msg.error) { const e = new Error(`mcp_error: ${msg.error.message || JSON.stringify(msg.error).slice(0, 200)}`); e.rpc = msg.error; throw e }
    return msg.result
  }

  async init(token) {
    this.session = null
    const res = await this.post(token, {
      jsonrpc: '2.0', id: ++this.id, method: 'initialize',
      params: { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'Caldra', version: VERSION } },
    })
    if (res && typeof res.protocolVersion === 'string') this.protocol = res.protocolVersion
    await this.post(token, { jsonrpc: '2.0', method: 'notifications/initialized' }).catch(() => {})
    this.initAt = Date.now()
    return res
  }

  async request(token, method, params) {
    if (!this.session || Date.now() - this.initAt > SESSION_MAX_MS) await this.init(token)
    try {
      return await this.post(token, { jsonrpc: '2.0', id: ++this.id, method, params })
    } catch (e) {
      // Session close côté serveur (inactivité, redéploiement) : on en rouvre une.
      if (e.status === 404 || (e.status === 400 && /session/i.test(e.message))) {
        await this.init(token)
        return await this.post(token, { jsonrpc: '2.0', id: ++this.id, method, params })
      }
      throw e
    }
  }

  async tool(token, name, args) {
    const res = await this.request(token, 'tools/call', { name, arguments: args || {} })
    if (res && res.isError) { const e = new Error(`tool_error: ${textOf(res).slice(0, 300)}`); e.toolError = true; throw e }
    return payloadOf(res)
  }

  async read(token, uri) {
    return payloadOf(await this.request(token, 'resources/read', { uri }))
  }
}

// ── Normalisation des exécutions (format MCP encore non figé : lecture tolérante) ──
const numOrNull = v => {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null
  const n = Number(v)
  return isFinite(n) ? n : null
}
const stableId = s => parseInt(crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 12), 16)
const ymd = ms => new Date(ms).toISOString().slice(0, 10)

function rootOf(name) {
  const n = String(name == null ? '' : name).toUpperCase().replace(/\s+/g, '')
  const m = /^([A-Z0-9]{1,6}?)([FGHJKMNQUVXZ])(\d{1,4})$/.exec(n)
  return m ? m[1] : core.rootSymbol(n)
}

function pickTime(f) {
  for (const v of [f.timestamp, f.time, f.fillTime, f.executionTime, f.dateTime, f.transactTime, f.date]) {
    if (v == null || v === '') continue
    const n = typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(v)
    if (isFinite(n) && n > 0) return n
  }
  return null
}

function pickAction(f) {
  const a = String(f.action ?? f.side ?? f.buySell ?? f.direction ?? '').trim().toLowerCase()
  if (['buy', 'b', 'bot', 'bought', 'long'].includes(a)) return 'Buy'
  if (['sell', 's', 'sld', 'sold', 'short'].includes(a)) return 'Sell'
  return null
}

function pickContractName(f) {
  const c = f.contract
  const v = f.symbol ?? f.contractName ?? f.contractSymbol ?? f.instrument
    ?? (c && typeof c === 'object' ? (c.name ?? c.symbol) : (typeof c === 'string' ? c : null))
    ?? (typeof f.name === 'string' ? f.name : null)
  return v == null ? null : String(v).toUpperCase().replace(/\s+/g, '')
}

function pickAccount(f) {
  const a = f.account
  if (a && typeof a === 'object') return { id: numOrNull(a.id), name: a.name != null ? String(a.name) : null }
  const id = numOrNull(f.accountId) ?? (typeof a === 'number' ? a : null)
  const name = f.accountName ?? f.accountSpec ?? f.accountNickname ?? (typeof a === 'string' ? a : null)
  return { id, name: name != null ? String(name) : null }
}

// Exécutions MCP → forme attendue par core.createTracker (id, orderId, contractId,
// timestamp, action, qty, price). L'ordre réel n'est pas nécessaire : orderId = compte.
function normalizeFills(list, ctx) {
  const fills = []
  const skipped = []
  for (const f of list || []) {
    if (!f || typeof f !== 'object') continue
    if (f.active === false || /bust|cancel|correct/i.test(String(f.status ?? ''))) continue
    const action = pickAction(f)
    const qty = Math.abs(numOrNull(f.qty ?? f.quantity ?? f.filledQty ?? f.fillQty ?? f.size) || 0)
    const price = numOrNull(f.price ?? f.fillPrice ?? f.avgPrice ?? f.executionPrice)
    const ts = pickTime(f)
    const name = pickContractName(f)
    const acc = pickAccount(f)
    if (!action || !(qty > 0) || !(price > 0) || ts == null || !name) {
      if (skipped.length < 3) skipped.push(f)
      continue
    }
    const accountId = acc.id != null ? acc.id
      : acc.name ? (ctx.accountIdByName.get(acc.name) ?? stableId(`acc:${acc.name}`))
      : (ctx.defaultAccountId ?? 0)
    const contractId = numOrNull(f.contractId) ?? stableId(`ct:${name}`)
    const id = numOrNull(f.id ?? f.fillId) ?? stableId(['f', accountId, name, ts, action, qty, price].join('|'))
    fills.push({ id, orderId: accountId, accountId, contractId, timestamp: ts, action, qty, price, active: true, name })
  }
  return { fills, skipped }
}

function parseAccounts(payload) {
  const list = (payload && typeof payload === 'object' && Array.isArray(payload.accounts)) ? payload.accounts : firstObjectArray(payload)
  const out = []
  for (const a of list || []) {
    if (!a || typeof a !== 'object') continue
    const name = a.name ?? a.accountName ?? a.nickname
    const id = numOrNull(a.id ?? a.accountId)
    if (name == null && id == null) continue
    out.push({ id, name: name != null ? String(name) : String(id), active: a.active !== false })
  }
  return out
}

function parseCatalog(payload) {
  const map = new Map()
  for (const p of firstObjectArray(payload) || []) {
    if (!p || typeof p !== 'object') continue
    const name = p.name ?? p.symbol ?? p.product ?? p.productName
    const pv = numOrNull(p.valuePerPoint ?? p.pointValue ?? p.value_per_point)
    if (name != null && pv > 0) map.set(String(name).toUpperCase(), pv)
  }
  return map
}

// ── Jeton d'accès : renouvellement avec verrou (un seul renouvellement à la fois) ──
async function ensureToken(row, deps, mem) {
  const now = deps.now()
  const exp = Date.parse(row.token_expires_at || '') || 0
  const current = () => (row.access_token_enc && exp - now > 60_000 ? deps.crypto.dec(row.access_token_enc) : null)
  if (!mem.forceRefresh && row.access_token_enc && exp - now > REFRESH_MARGIN_MS) return deps.crypto.dec(row.access_token_enc)

  const locked = await deps.store.lock(row.id, new Date(now + 60_000).toISOString(), new Date(now).toISOString())
  if (!locked) return current()   // un autre processus renouvelle en ce moment
  mem.forceRefresh = false

  // Déjà renouvelé par un autre processus juste avant le verrou : on reprend son jeton.
  const lexp = Date.parse(locked.token_expires_at || '') || 0
  if (locked.access_token_enc && locked.access_token_enc !== row.access_token_enc && lexp - now > REFRESH_MARGIN_MS) {
    Object.assign(row, { access_token_enc: locked.access_token_enc, refresh_token_enc: locked.refresh_token_enc, token_expires_at: locked.token_expires_at })
    await deps.store.update(row.id, { refresh_lock_until: null })
    return deps.crypto.dec(locked.access_token_enc)
  }

  const refreshEnc = locked.refresh_token_enc || row.refresh_token_enc
  if (!refreshEnc) {
    await setStatus(row, deps, 'auth_failed', 'Autorisation NinjaTrader incomplète, nouvelle connexion nécessaire.')
    return null
  }

  const cfg = deps.config(row.environment)
  let j = {}
  let status = 0
  try {
    const r = await deps.fetch(cfg.token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: deps.crypto.dec(refreshEnc), client_id: row.client_id, resource: cfg.resource }),
      signal: AbortSignal.timeout(15_000),
    })
    status = r.status
    j = await r.json().catch(() => ({}))
  } catch (e) {
    await deps.store.update(row.id, { refresh_lock_until: null }).catch(() => {})
    return current()
  }

  if (j && j.access_token) {
    const patch = {
      access_token_enc: deps.crypto.enc(j.access_token),
      // Rotation : le nouveau refresh token remplace l'ancien, qui ne marche plus.
      refresh_token_enc: j.refresh_token ? deps.crypto.enc(j.refresh_token) : refreshEnc,
      token_expires_at: new Date(now + (numOrNull(j.expires_in) > 0 ? Number(j.expires_in) : 4800) * 1000).toISOString(),
      refresh_expires_at: new Date(now + (numOrNull(j.refresh_token_expires_in) > 0 ? Number(j.refresh_token_expires_in) : 26 * 3600) * 1000).toISOString(),
      refresh_lock_until: null,
    }
    Object.assign(row, patch)
    mem.unsaved = { ...patch }
    try { await deps.store.update(row.id, patch); mem.unsaved = null } catch (e) { deps.log(`[tradovate] ${row.environment} ${short(row.user_id)} jeton renouvelé mais non enregistré (réessai) : ${e.message}`) }
    return j.access_token
  }

  const err = String((j && j.error) || '')
  // Erreur réponse : on garde le jeton enregistré (le doc NinjaTrader insiste là-dessus).
  if (/invalid_grant|invalid_client|unauthorized_client|invalid_token/i.test(err) || status === 401) {
    await setStatus(row, deps, 'auth_failed', 'Autorisation NinjaTrader expirée ou retirée, nouvelle connexion nécessaire.')
    return null
  }
  await deps.store.update(row.id, { refresh_lock_until: null, last_error: `renouvellement : ${String((j && (j.error_description || j.error)) || `http_${status}`).slice(0, 160)}` }).catch(() => {})
  return current()
}

async function setStatus(row, deps, status, message) {
  row.status = status
  row.last_error = message
  await deps.store.update(row.id, { status, last_error: message, refresh_lock_until: null }).catch(() => {})
}

const short = id => String(id || '').slice(0, 8)

// ── Exécutions : variantes d'arguments essayées une fois, la bonne est retenue ─────
async function fetchFills(mcp, token, mem, accounts, startDate, now) {
  const tomorrow = ymd(now + 86_400_000)
  const variants = [
    { startDate, endDate: tomorrow },
    { startDate, endDate: 'today' },
    { startDate },
    {},
  ]
  const order = mem.fillVariant != null ? [mem.fillVariant, ...variants.keys()].filter((v, i, a) => a.indexOf(v) === i) : [...variants.keys()]
  let lastErr = null
  for (const vi of order) {
    const args = variants[vi]
    try {
      if (mem.fillPerAccount) {
        const all = []
        for (const a of accounts) {
          const p = await mcp.tool(token, 'fill_history', { ...args, account: a.name })
          for (const f of firstObjectArray(p) || []) if (f && typeof f === 'object') all.push(f.account == null && f.accountId == null && f.accountName == null ? { ...f, accountName: a.name } : f)
        }
        mem.fillVariant = vi
        return { list: all, raw: null }
      }
      const p = await mcp.tool(token, 'fill_history', args)
      mem.fillVariant = vi
      return { list: firstObjectArray(p) || [], raw: p }
    } catch (e) {
      lastErr = e
      if (!e.toolError) throw e
      // L'outil réclame un compte : on interroge compte par compte.
      if (!mem.fillPerAccount && /account/i.test(e.message) && accounts.length) { mem.fillPerAccount = true; return fetchFills(mcp, token, mem, accounts, startDate, now) }
    }
  }
  throw lastErr || new Error('fill_history indisponible')
}

const catalogs = new Map()   // env → { at, map }

async function getCatalog(env, mcp, token, now) {
  const hit = catalogs.get(env)
  if (hit && now - hit.at < CATALOG_MS) return hit.map
  let map = new Map()
  try { map = parseCatalog(await mcp.read(token, 'tradovate://product-catalog')) } catch {}
  // Catalogue vide (accès refusé, panne) : nouvel essai dans 10 min, table de secours d'ici là.
  catalogs.set(env, { at: map.size ? now : now - CATALOG_MS + 10 * 60_000, map })
  return map
}

async function postIngest(deps, key, payload) {
  try {
    const r = await deps.fetch(deps.ingestUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-caldra-key': key },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    })
    if (r.ok) return 'ok'
    if (r.status === 401) return 'unauthorized'
    if (r.status >= 400 && r.status < 500 && r.status !== 429) return 'rejected'
    return 'retry'
  } catch { return 'retry' }
}

const PERMISSION_RE = /permission|denied|forbidden|not authori[sz]ed|access required|insufficient|scope/i

// ── Un passage pour une connexion ───────────────────────────────────────────────
async function syncOne(row, deps, mem) {
  const now = deps.now()
  const env = row.environment
  const cfg = deps.config(env)
  let token = await ensureToken(row, deps, mem)
  if (!token) return { status: row.status }
  if (!mem.mcp) mem.mcp = new McpClient(cfg.resource, deps.fetch)
  const mcp = mem.mcp

  // Un 401 en cours de route : jeton renouvelé une fois, puis on rejoue l'appel.
  const run = async fn => {
    try { return await fn(token) } catch (e) {
      if (e.status !== 401) throw e
      mem.forceRefresh = true
      token = await ensureToken(row, deps, mem)
      if (!token) throw e
      mcp.session = null
      return await fn(token)
    }
  }

  const patch = {}
  let diag = row.diag && typeof row.diag === 'object' ? { ...row.diag } : {}
  let diagChanged = false

  if (!mem.accountsAt || now - mem.accountsAt > ACCOUNTS_MS) {
    mem.accountsAt = now
    try {
      const list = parseAccounts(await run(t => mcp.read(t, 'tradovate://account-list')))
      if (list.length) {
        mem.accounts = list
        const names = list.filter(a => a.active).map(a => a.name).slice(0, 50)
        if (names.length && JSON.stringify(names) !== JSON.stringify(row.account_names || [])) { patch.account_names = names; row.account_names = names }
      }
    } catch (e) { if (e.status === 401) throw e }
  }
  const accounts = mem.accounts || (row.account_names || []).map(n => ({ id: null, name: n, active: true }))
  const accountIdByName = new Map(accounts.filter(a => a.id != null).map(a => [a.name, a.id]))
  const defaultAccountId = accounts.length === 1 ? (accounts[0].id ?? stableId(`acc:${accounts[0].name}`)) : 0

  const catalog = await getCatalog(env, mcp, token, now)

  let got
  try {
    got = await run(t => fetchFills(mcp, t, mem, accounts, ymd(now - LOOKBACK_MS), now))
  } catch (e) {
    if ((e.toolError && PERMISSION_RE.test(e.message)) || e.status === 403) {
      await setStatus(row, deps, 'error', 'Lecture des exécutions refusée par NinjaTrader : nouvelle connexion nécessaire, accès en lecture cochés.')
      return { status: 'error' }
    }
    throw e
  }

  const { fills, skipped } = normalizeFills(got.list, { accountIdByName, defaultAccountId })
  if (!diag.fills_sample && got.list.length) { diag.fills_sample = JSON.stringify(got.list.slice(0, 3)).slice(0, 2500); diagChanged = true }
  if (skipped.length && !diag.skipped_sample) { diag.skipped_sample = JSON.stringify(skipped).slice(0, 2000); diagChanged = true }

  // Reconstruction (même code que l'extension), comptes suivis : tous, copies ignorées.
  const tracker = core.createTracker({ env, mirrorWindowMs: 5000 })
  for (const accId of new Set(fills.map(f => f.accountId))) tracker.setOrder({ id: accId, accountId: accId }, true)
  const events = tracker.addFills(fills, true)

  const meta = new Map()
  for (const f of fills) {
    if (meta.has(f.contractId)) continue
    const root = rootOf(f.name)
    meta.set(f.contractId, { name: f.name, root, pv: core.pointValue(root, catalog.get(String(root).toUpperCase())) })
  }

  const watermark = Date.parse(row.connected_at || '') || now
  const posted = { ...((row.sync_state && row.sync_state.posted) || {}) }
  const key = row.ingest_key_enc ? deps.crypto.dec(row.ingest_key_enc) : null
  let changed = false
  let lastTrade = null
  let unauthorized = false

  for (const ev of events) {
    const rt = ev.rt
    if (rt.mirror || rt.carried) continue
    const m = meta.get(rt.contractId)
    const prev = posted[rt.key]
    let payload = null
    if (ev.type === 'open') {
      if (rt.entryTime < watermark || prev) continue
      payload = core.openPayload(ev, m)
    } else {
      if (!rt.exitTime || rt.exitTime < watermark || (prev && prev.s !== 'open')) continue
      payload = core.closePayload(rt, m)
      if (!payload) {
        const r = m && m.root ? m.root : '?'
        if (!diag.no_point_value || !diag.no_point_value.includes(r)) { diag.no_point_value = [...(diag.no_point_value || []), r].slice(0, 20); diagChanged = true }
        continue
      }
      // L'heure d'entrée de l'ouverture postée garantit l'appariement dans /api/ingest.
      if (prev && prev.t) payload.entry_time = prev.t
    }
    if (!payload || !key) continue
    const res = await postIngest(deps, key, payload)
    if (res === 'unauthorized') { unauthorized = true; break }
    if (res === 'retry') continue
    posted[rt.key] = { s: ev.type === 'open' ? 'open' : (res === 'ok' ? 'closed' : 'rejected'), t: payload.entry_time, at: now }
    changed = true
    if (res === 'ok') {
      lastTrade = payload.exit_time || payload.entry_time
      deps.log(`[tradovate] ${env} ${short(row.user_id)} ${ev.type === 'open' ? 'ouverture' : 'clôture'} ${payload.symbol} ${payload.direction} ${payload.size}${payload.pnl != null ? ` pnl=${payload.pnl}` : ''}`)
    }
  }

  if (unauthorized) {
    await setStatus(row, deps, 'error', 'Clé Caldra refusée, nouvelle connexion nécessaire.')
    return { status: 'error' }
  }

  // Ménage : on ne garde que les allers-retours récents.
  for (const k of Object.keys(posted)) if (now - (posted[k].at || 0) > KEEP_POSTED_MS) { delete posted[k]; changed = true }

  if (changed) { patch.sync_state = { ...(row.sync_state || {}), posted }; row.sync_state = patch.sync_state }
  if (lastTrade) { patch.last_trade_at = lastTrade; row.last_trade_at = lastTrade }
  if (diagChanged) { patch.diag = diag; row.diag = diag }
  if (row.last_error) { patch.last_error = null; row.last_error = null }
  if (Object.keys(patch).length || !mem.lastWrite || now - mem.lastWrite > HEARTBEAT_MS) {
    patch.last_sync_at = new Date(now).toISOString()
    await deps.store.update(row.id, patch)
    mem.lastWrite = now
  }
  return { status: 'connected', events: events.length, fills: fills.length }
}

// ── Accès base (service role) ───────────────────────────────────────────────────
function supabaseStore(db) {
  const cols = 'id, user_id, environment, status, client_id, access_token_enc, refresh_token_enc, token_expires_at, refresh_expires_at, ingest_key_enc, account_names, connected_at, last_sync_at, last_trade_at, last_error, sync_state, diag'
  return {
    async list() {
      const { data, error } = await db.from(TABLE).select(cols).eq('status', 'connected')
      if (error) throw new Error(error.message)
      return data || []
    },
    async update(id, patch) {
      const { error } = await db.from(TABLE).update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
      if (error) throw new Error(error.message)
    },
    async lock(id, untilIso, nowIso) {
      const { data, error } = await db.from(TABLE).update({ refresh_lock_until: untilIso })
        .eq('id', id).or(`refresh_lock_until.is.null,refresh_lock_until.lt."${nowIso}"`)
        .select('id, access_token_enc, refresh_token_enc, token_expires_at')
      if (error) throw new Error(error.message)
      return (data && data[0]) || null
    },
  }
}

// Variables déjà définies prioritaires : un fichier ne remplace jamais une valeur existante.
function loadEnvFile(file) {
  try {
    require('fs').readFileSync(file, 'utf8').split(/\r?\n/).forEach(l => {
      const eq = l.indexOf('=')
      if (eq > 0 && !l.trim().startsWith('#')) { const k = l.slice(0, eq).trim(); if (!process.env[k]) process.env[k] = l.slice(eq + 1).trim() }
    })
  } catch {}
}

async function main() {
  loadEnvFile(require('path').join(__dirname, '.env'))
  // Clés absentes du .env de ce dossier (MT5_ENC_KEY en général) : lues dans celui du worker
  // MT5, sans être recopiées (le .env du dossier cTrader peut être protégé en écriture).
  loadEnvFile(process.env.CALDRA_SHARED_ENV || 'C:\\caldra-worker\\.env')
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, MT5_ENC_KEY } = process.env
  const ingestUrl = process.env.CALDRA_INGEST_URL || 'https://caldra-sable.vercel.app/api/ingest'
  const pollMs = Math.max(5, Number(process.env.TRADOVATE_POLL_SECONDS) || 15) * 1000
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !MT5_ENC_KEY) {
    console.error('[tradovate] SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY et MT5_ENC_KEY sont requis (.env)')
    process.exit(1)
  }
  const { createClient } = require('@supabase/supabase-js')
  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const deps = { store: supabaseStore(db), fetch: globalThis.fetch, now: () => Date.now(), config: defaultConfig, crypto: makeCrypto(MT5_ENC_KEY), ingestUrl, log: (...a) => console.log(new Date().toISOString(), ...a) }

  const mems = new Map()
  let rows = []
  let rowsAt = 0
  let busy = false
  const tick = async () => {
    if (busy) return
    busy = true
    try {
      if (Date.now() - rowsAt > 30_000) {
        try { rows = await deps.store.list(); rowsAt = Date.now() } catch (e) { deps.log('[tradovate] lecture base impossible :', e.message); return }
        const ids = new Set(rows.map(r => r.id))
        for (const id of mems.keys()) if (!ids.has(id)) mems.delete(id)
      }
      for (const row of rows) {
        if (row.status !== 'connected') continue
        let mem = mems.get(row.id)
        if (!mem) { mem = {}; mems.set(row.id, mem) }
        if (mem.unsaved) Object.assign(row, mem.unsaved)   // jeton renouvelé pas encore enregistré
        if (mem.nextAt && Date.now() < mem.nextAt) continue
        try {
          await syncOne(row, deps, mem)
          mem.fail = 0
          mem.nextAt = Date.now() + pollMs
        } catch (e) {
          mem.fail = (mem.fail || 0) + 1
          mem.nextAt = Date.now() + Math.min(pollMs * 2 ** mem.fail, 5 * 60_000)
          deps.log(`[tradovate] ${row.environment} ${short(row.user_id)} échec (${mem.fail}) : ${String(e.message || e).slice(0, 200)}`)
          if (mem.fail === 3) await deps.store.update(row.id, { last_error: `lecture NinjaTrader : ${String(e.message || e).slice(0, 160)}` }).catch(() => {})
        }
      }
    } finally { busy = false }
  }
  deps.log(`[tradovate] worker MCP démarré, passage toutes les ${pollMs / 1000} s, ingest ${ingestUrl}`)
  tick()
  setInterval(tick, 3000)
}

module.exports = { loadEnvFile, McpClient, makeCrypto, normalizeFills, parseAccounts, parseCatalog, firstObjectArray, payloadOf, sseFind, ensureToken, syncOne, rootOf, defaultConfig, _catalogs: catalogs }

if (require.main === module) main()
