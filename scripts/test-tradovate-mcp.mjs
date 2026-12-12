// Test de bout en bout du worker Tradovate MCP (worker/tradovate-mcp-worker.js), sans
// NinjaTrader : un faux serveur reproduit l'OAuth (renouvellement rotatif) et le serveur MCP
// (sessions, outils, ressources, réponses JSON ou SSE), un faux /api/ingest enregistre ce
// que Caldra recevrait, une base en mémoire remplace Supabase.
//
//   node scripts/test-tradovate-mcp.mjs
import assert from 'node:assert/strict'
import http from 'node:http'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const W = require('../worker/tradovate-mcp-worker.js')

const iso = t => new Date(t).toISOString()
const NOW = Date.now()
const T0 = NOW - 3_600_000            // connexion il y a une heure (repère)
const at = min => iso(T0 + min * 60_000)

// ── Faux NinjaTrader (OAuth + MCP) ───────────────────────────────────────────────
const nt = {
  access: 'AT1', refresh: 'RT1', seq: 1, sessions: new Set(),
  fills: [], format: 'json', sse: false, expireSessionOnce: false, refreshMode: 'ok',
  refreshBodies: [], calls: [], initCount: 0,
  accounts: [{ id: 101, name: 'DEMO1001', active: true }, { id: 102, name: 'DEMO1002', active: true }],
  products: [{ name: 'MNQ', valuePerPoint: 2 }, { name: 'ES', valuePerPoint: 50 }],
}

function readBody(req) {
  return new Promise(res => { let b = ''; req.on('data', c => (b += c)); req.on('end', () => res(b)) })
}

const ntServer = http.createServer(async (req, res) => {
  const raw = await readBody(req)
  const body = raw ? JSON.parse(raw) : {}
  const json = (status, obj, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(obj)) }

  if (req.url === '/auth/oauthtoken') {
    nt.refreshBodies.push(body)
    if (nt.refreshMode === 'invalid') return json(200, { error: 'invalid_grant', error_description: 'refresh token expired' })
    if (body.grant_type !== 'refresh_token' || body.refresh_token !== nt.refresh || !body.client_id || !body.resource) return json(200, { error: 'invalid_grant' })
    nt.seq++
    nt.access = `AT${nt.seq}`
    nt.refresh = `RT${nt.seq}`
    return json(200, { access_token: nt.access, refresh_token: nt.refresh, expires_in: 4800, token_type: 'Bearer' })
  }

  if (req.url === '/mcp') {
    if (req.headers.authorization !== `Bearer ${nt.access}`) return json(401, { error: 'invalid_token' })
    if (body.method === 'initialize') {
      nt.initCount++
      const sid = `S${nt.initCount}`
      nt.sessions.add(sid)
      return json(200, { jsonrpc: '2.0', id: body.id, result: { protocolVersion: '2025-06-18', serverInfo: { name: 'fake-ninjatrader', version: '1' }, capabilities: {} } }, { 'Mcp-Session-Id': sid })
    }
    if (body.method === 'notifications/initialized') { res.writeHead(202); return res.end() }
    const sid = req.headers['mcp-session-id']
    if (!nt.sessions.has(sid)) return json(404, { error: 'session not found' })
    if (nt.expireSessionOnce) { nt.expireSessionOnce = false; nt.sessions.delete(sid); return json(404, { error: 'session expired' }) }

    let result
    if (body.method === 'tools/call') {
      nt.calls.push(body.params.name)
      if (body.params.name === 'fill_history') {
        const data = nt.format === 'columns'
          ? { columns: Object.keys(nt.fills[0] || { id: 0 }), rows: nt.fills.map(f => Object.values(f)) }
          : { fills: nt.fills }
        result = { content: [{ type: 'text', text: JSON.stringify(data) }] }
      } else result = { isError: true, content: [{ type: 'text', text: 'unknown tool' }] }
    } else if (body.method === 'resources/read') {
      const uri = body.params.uri
      nt.calls.push(uri)
      const data = uri === 'tradovate://account-list' ? nt.accounts : uri === 'tradovate://product-catalog' ? nt.products : null
      result = { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(data) }] }
    } else return json(200, { jsonrpc: '2.0', id: body.id, error: { code: -32601, message: 'method not found' } })

    const msg = { jsonrpc: '2.0', id: body.id, result }
    if (nt.sse) { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); return res.end(`event: message\ndata: ${JSON.stringify(msg)}\n\n`) }
    return json(200, msg)
  }
  json(404, { error: 'not found' })
})

// ── Faux /api/ingest ─────────────────────────────────────────────────────────────
const ingest = { mode: 'ok', posts: [] }
const ingestServer = http.createServer(async (req, res) => {
  const body = JSON.parse(await readBody(req))
  const status = ingest.mode === 'ok' ? 200 : ingest.mode === 'unauth' ? 401 : 500
  if (status === 200) ingest.posts.push({ key: req.headers['x-caldra-key'], body })
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(status === 200 ? { success: true } : { error: 'x' }))
})

const listen = s => new Promise(r => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`)))
const ntBase = await listen(ntServer)
const ingestBase = await listen(ingestServer)

// ── Base en mémoire (même interface que supabaseStore) ──────────────────────────
const cr = W.makeCrypto('test-secret')
const db = {
  rows: [],
  async list() { return this.rows.filter(r => r.status === 'connected').map(r => structuredClone(r)) },
  async update(id, patch) { Object.assign(this.rows.find(r => r.id === id), structuredClone(patch)) },
  async lock(id, until, nowIso) {
    const r = this.rows.find(x => x.id === id)
    if (r.refresh_lock_until && r.refresh_lock_until >= nowIso) return null
    r.refresh_lock_until = until
    return { id, access_token_enc: r.access_token_enc, refresh_token_enc: r.refresh_token_enc, token_expires_at: r.token_expires_at }
  },
}
db.rows.push({
  id: 'r1', user_id: 'user-0001', environment: 'demo', status: 'connected', client_id: '15218',
  access_token_enc: cr.enc('AT1'), refresh_token_enc: cr.enc('RT1'),
  token_expires_at: iso(NOW + 60 * 60_000), refresh_expires_at: iso(NOW + 26 * 3_600_000), refresh_lock_until: null,
  ingest_key_enc: cr.enc('cal_testkey'), account_names: ['DEMO1001'], connected_at: iso(T0),
  last_sync_at: null, last_trade_at: null, last_error: null, sync_state: {}, diag: {},
})

const deps = {
  store: db, fetch: globalThis.fetch, now: () => Date.now(), crypto: cr,
  config: () => ({ token: `${ntBase}/auth/oauthtoken`, resource: `${ntBase}/mcp` }),
  ingestUrl: `${ingestBase}/api/ingest`, log: () => {},
}
const mem = {}
const poll = async () => { const [row] = await db.list(); return row ? W.syncOne(row, deps, mem) : null }
const posts = () => ingest.posts.map(p => p.body)

let fid = 1000
const fill = (account, symbol, action, qty, price, min, extra = {}) => ({
  id: ++fid, accountId: account.id, accountName: account.name, contractId: symbol === 'MNQZ6' ? 3001 : symbol === 'ESZ6' ? 3002 : 3003,
  symbol, action, qty, price, timestamp: at(min), active: true, ...extra,
})
const [A, B] = nt.accounts

let n = 0
async function test(name, fn) { await fn(); n++; console.log('ok ', name) }

// ── Scénarios ───────────────────────────────────────────────────────────────────
await test('ouverture : position longue MNQ postée avec la racine du contrat', async () => {
  nt.fills.push(fill(A, 'MNQZ6', 'Buy', 2, 21000, 1))
  const r = await poll()
  assert.equal(r.status, 'connected')
  assert.equal(ingest.posts.length, 1)
  assert.equal(ingest.posts[0].key, 'cal_testkey')
  assert.deepEqual(posts()[0], { symbol: 'MNQ', direction: 'long', size: 2, entry_price: 21000, entry_time: at(1) })
  assert.ok(db.rows[0].last_sync_at, 'last_sync_at écrit')
  assert.deepEqual(db.rows[0].account_names, ['DEMO1001', 'DEMO1002'])
})

await test('renfort puis clôture : P&L avec la valeur du point du catalogue, même heure d\'entrée', async () => {
  nt.fills.push(fill(A, 'MNQZ6', 'Buy', 1, 21003, 2), fill(A, 'MNQZ6', 'Sell', 3, 21010, 4))
  await poll()
  assert.equal(ingest.posts.length, 2)
  assert.deepEqual(posts()[1], {
    symbol: 'MNQ', direction: 'long', size: 3, entry_price: 21001, exit_price: 21010,
    entry_time: at(1), exit_time: at(4), pnl: 54,
  })
})

await test('rejeu des mêmes exécutions : aucun doublon', async () => {
  await poll()
  await poll()
  assert.equal(ingest.posts.length, 2)
})

await test('format compact columns/rows + aller-retour complet entre deux passages : clôture seule', async () => {
  nt.format = 'columns'
  nt.fills.push(fill(A, 'ESZ6', 'Sell', 1, 5000, 10), fill(A, 'ESZ6', 'Buy', 1, 4990, 11))
  await poll()
  assert.equal(ingest.posts.length, 3)
  assert.deepEqual(posts()[2], {
    symbol: 'ES', direction: 'short', size: 1, entry_price: 5000, exit_price: 4990,
    entry_time: at(10), exit_time: at(11), pnl: 500,
  })
  nt.format = 'json'
})

await test('copie sur un 2e compte (copieur de trades) : ignorée', async () => {
  nt.fills.push(fill(A, 'MNQZ6', 'Sell', 1, 21020, 20), fill(B, 'MNQZ6', 'Sell', 1, 21020, 20.02))
  await poll()
  assert.equal(ingest.posts.length, 4)
  assert.equal(posts()[3].direction, 'short')
  nt.fills.push(fill(A, 'MNQZ6', 'Buy', 1, 21015, 21), fill(B, 'MNQZ6', 'Buy', 1, 21015, 21.02))
  await poll()
  assert.equal(ingest.posts.length, 5, 'une seule clôture (compte principal)')
  assert.equal(posts()[4].pnl, 10)
})

await test('exécutions antérieures à la connexion : jamais importées', async () => {
  nt.fills.push(fill(A, 'MNQZ6', 'Buy', 1, 20900, -30), fill(A, 'MNQZ6', 'Sell', 1, 20950, -25))
  await poll()
  assert.equal(ingest.posts.length, 5)
})

await test('réponse SSE et session expirée côté serveur : session rouverte, lecture OK', async () => {
  nt.sse = true
  nt.expireSessionOnce = true
  const before = nt.initCount
  nt.fills.push(fill(A, 'MNQZ6', 'Buy', 1, 21030, 30))
  await poll()
  assert.ok(nt.initCount > before, 'nouvelle session ouverte')
  assert.equal(ingest.posts.length, 6)
  assert.equal(posts()[5].entry_time, at(30))
  nt.sse = false
})

await test('jeton proche de l\'expiration : renouvelé (rotation), verrou libéré, nouveau jeton utilisé', async () => {
  db.rows[0].token_expires_at = iso(Date.now() + 5 * 60_000)
  const oldRefreshEnc = db.rows[0].refresh_token_enc
  nt.fills.push(fill(A, 'MNQZ6', 'Sell', 1, 21040, 31))
  await poll()
  const rb = nt.refreshBodies.at(-1)
  assert.equal(rb.grant_type, 'refresh_token')
  assert.equal(rb.refresh_token, 'RT1')
  assert.equal(rb.client_id, '15218')
  assert.equal(rb.resource, `${ntBase}/mcp`)
  assert.equal(cr.dec(db.rows[0].access_token_enc), nt.access)
  assert.equal(cr.dec(db.rows[0].refresh_token_enc), nt.refresh)
  assert.notEqual(db.rows[0].refresh_token_enc, oldRefreshEnc)
  assert.equal(db.rows[0].refresh_lock_until, null)
  assert.ok(Date.parse(db.rows[0].token_expires_at) > Date.now() + 70 * 60_000)
  assert.equal(ingest.posts.length, 7, 'clôture postée avec le nouveau jeton')
  assert.equal(posts()[6].pnl, 20)
})

await test('Caldra indisponible (500) : rien n\'est marqué, renvoi au passage suivant', async () => {
  ingest.mode = 'fail'
  nt.fills.push(fill(A, 'ESZ6', 'Buy', 2, 5010, 40))
  await poll()
  assert.equal(ingest.posts.length, 7)
  ingest.mode = 'ok'
  await poll()
  assert.equal(ingest.posts.length, 8)
  assert.equal(posts()[7].size, 2)
  await poll()
  assert.equal(ingest.posts.length, 8)
})

await test('exécution illisible : écartée et gardée en diagnostic', async () => {
  nt.fills.push({ id: 9999, accountId: A.id, action: 'Buy', qty: 1, price: 100, timestamp: at(41) })   // pas de symbole
  await poll()
  assert.ok(db.rows[0].diag.skipped_sample.includes('9999'))
  assert.ok(db.rows[0].diag.fills_sample, 'échantillon brut gardé')
  assert.equal(ingest.posts.length, 8)
})

await test('clé Caldra révoquée (401) : connexion en erreur', async () => {
  ingest.mode = 'unauth'
  nt.fills.push(fill(A, 'ESZ6', 'Sell', 2, 5020, 42))
  const r = await poll()
  assert.equal(r.status, 'error')
  assert.equal(db.rows[0].status, 'error')
  ingest.mode = 'ok'
  db.rows[0].status = 'connected'
  db.rows[0].last_error = null
})

await test('autorisation retirée chez NinjaTrader (invalid_grant) : reconnexion demandée', async () => {
  nt.refreshMode = 'invalid'
  db.rows[0].token_expires_at = iso(Date.now() + 60_000)
  mem.forceRefresh = true
  const r = await poll()
  assert.equal(r.status, 'auth_failed')
  assert.equal(db.rows[0].status, 'auth_failed')
  assert.match(db.rows[0].last_error, /nouvelle connexion/)
  assert.equal(await poll(), null, 'plus suivie par le worker')
})

await test('normalisation : variantes de champs (compte objet, side, quantity, heure en secondes)', async () => {
  const { fills, skipped } = W.normalizeFills([
    { fillId: 1, account: { id: 7, name: 'APEX-1' }, contract: { name: 'nq z6' }, side: 'SELL', quantity: '2', fillPrice: '18000.5', time: Math.floor(T0 / 1000) },
    { id: 2, accountName: 'APEX-2', contractName: 'MESH7', buySell: 'B', qty: 1, price: 5000, timestamp: at(1), status: 'Busted' },
  ], { accountIdByName: new Map(), defaultAccountId: 0 })
  assert.equal(skipped.length, 0)
  assert.equal(fills.length, 1, 'exécution annulée (busted) écartée')
  assert.equal(fills[0].accountId, 7)
  assert.equal(fills[0].action, 'Sell')
  assert.equal(fills[0].qty, 2)
  assert.equal(fills[0].price, 18000.5)
  assert.equal(fills[0].timestamp, Math.floor(T0 / 1000) * 1000)
  assert.equal(W.rootOf(fills[0].name), 'NQ')
  assert.equal(W.rootOf('MNQZ2026'), 'MNQ')
})

// Fermeture propre (sockets keep-alive de fetch compris) avant de rendre la main.
for (const s of [ntServer, ingestServer]) { s.closeAllConnections(); s.close() }
console.log(`\n${n} tests OK`)
process.exitCode = 0
