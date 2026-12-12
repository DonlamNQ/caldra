// Test de bout en bout de l'extension « Caldra pour Tradovate », sans navigateur :
// un onglet Tradovate simulé (core.js + content.js) envoie des trames du flux de trading,
// le service worker (background.js) les transforme en appels à Caldra (fetch simulé).
//
//   node scripts/test-tradovate-extension.mjs
import vm from 'node:vm'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { webcrypto } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const EXT = join(dirname(fileURLToPath(import.meta.url)), '..', 'extension', 'tradovate')
const src = f => readFileSync(join(EXT, f), 'utf8')
const sleep = t => new Promise(r => setTimeout(r, t))
const settle = () => sleep(60)

// ── chrome.* simulé (stockage partagé, messages vers le service worker) ─────────
const store = {}
const onChanged = []
const onMessage = []
const storage = {
  local: {
    async get(keys) {
      const ks = keys == null ? Object.keys(store) : Array.isArray(keys) ? keys : typeof keys === 'string' ? [keys] : Object.keys(keys)
      const o = {}
      for (const k of ks) if (k in store) o[k] = structuredClone(store[k])
      return o
    },
    async set(obj) {
      const ch = {}
      for (const [k, v] of Object.entries(obj)) { ch[k] = { oldValue: store[k], newValue: structuredClone(v) }; store[k] = structuredClone(v) }
      onChanged.forEach(fn => fn(ch, 'local'))
    },
    async remove(keys) {
      const ch = {}
      for (const k of [].concat(keys)) { ch[k] = { oldValue: store[k] }; delete store[k] }
      onChanged.forEach(fn => fn(ch, 'local'))
    },
  },
  onChanged: { addListener: fn => onChanged.push(fn) },
}
const sendFrom = sender => msg => new Promise(resolve => {
  for (const fn of onMessage) fn(structuredClone(msg), sender, r => resolve(r))
})
const baseRuntime = {
  getManifest: () => ({ version: '1.0.0' }),
  getURL: p => 'chrome-extension://caldra' + p,
}
const TV_SENDER = { tab: { id: 1 }, url: 'https://trader.tradovate.com/welcome' }
const CALDRA_SENDER = { tab: { id: 2 }, url: 'https://getcaldra.com/connect/tradovate' }

// ── fetch simulé (Caldra) ──────────────────────────────────────────────────────
const calls = []
let respond = () => ({ status: 200, body: { success: true, alerts_generated: 1 } })
async function fakeFetch(url, opts) {
  const call = { url, key: opts.headers['x-caldra-key'], body: JSON.parse(opts.body) }
  calls.push(call)
  const { status, body } = respond(call)
  return { ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) }
}
const ingest = () => calls.filter(c => c.url.endsWith('/api/ingest'))
const beats = () => calls.filter(c => c.url.endsWith('/api/tradovate/heartbeat'))

// ── Service worker ─────────────────────────────────────────────────────────────
const bgChrome = {
  runtime: { ...baseRuntime, onMessage: { addListener: fn => onMessage.push(fn) }, onInstalled: { addListener() {} }, onStartup: { addListener() {} } },
  storage,
  alarms: { create() {}, onAlarm: { addListener() {} } },
  action: { async setBadgeText() {}, async setBadgeBackgroundColor() {} },
  tabs: { create() {} },
}
vm.runInContext(src('background.js'), vm.createContext({
  chrome: bgChrome, fetch: fakeFetch, crypto: webcrypto, console, setTimeout, clearTimeout, URL, structuredClone,
}))

// ── Onglet Tradovate (monde isolé : core.js + content.js) ──────────────────────
const listeners = []
const tab = vm.createContext({
  chrome: { runtime: { ...baseRuntime, sendMessage: sendFrom(TV_SENDER) }, storage },
  console: { ...console, debug() {} }, setTimeout, clearTimeout, setInterval: () => 0,
  location: { origin: 'https://trader.tradovate.com', host: 'trader.tradovate.com' },
})
tab.window = tab
// Vu de l'intérieur du bac à sable, `window` est le proxy global du contexte (pas `tab`) :
// c'est lui qui doit être la source des messages, comme window dans un vrai onglet.
const tabGlobal = vm.runInContext('globalThis', tab)
tab.addEventListener = (type, fn) => { if (type === 'message') listeners.push(fn) }
tab.postMessage = data => { const ev = { source: tabGlobal, data: structuredClone(data), origin: 'https://trader.tradovate.com' }; setTimeout(() => listeners.forEach(fn => fn(ev)), 0) }
vm.runInContext(src('core.js'), tab)
vm.runInContext(src('content.js'), tab)

// Trames telles que inject.js les relaie depuis le WebSocket de la page.
const page = msg => tab.postMessage({ __caldra_tv__: 1, ...msg })
const frame = items => page({ k: 'frame', id: 1, env: 'demo', data: 'a' + JSON.stringify(items) })
const props = (entityType, entity) => frame([{ e: 'props', d: { entityType, eventType: 'Created', entity } }])
const t0 = Date.now() + 2000
const at = s => new Date(t0 + s * 1000).toISOString()
const fill = (id, orderId, action, qty, price, s) => ({ id, orderId, contractId: 10, action, qty, price, timestamp: at(s), active: true, tradeDate: { year: 2026, month: 12, day: 12 } })

let n = 0
async function test(name, fn) { await fn(); n++; console.log('ok ', name) }

await test('liaison au compte Caldra (page Caldra → service worker)', async () => {
  const bad = await sendFrom(TV_SENDER)({ type: 'caldra:pair', key: 'cal_' + 'a'.repeat(40) })
  assert.equal(bad.ok, false, "un onglet Tradovate ne peut pas relier l'extension")
  const r = await sendFrom(CALDRA_SENDER)({ type: 'caldra:pair', key: 'cal_' + 'a'.repeat(40), apiBase: 'https://caldra-sable.vercel.app', email: 't@example.com' })
  assert.equal(r.ok, true)
  assert.equal(store.link.key, 'cal_' + 'a'.repeat(40))
  await settle()
})

await test('snapshot du flux → heartbeat avec les comptes', async () => {
  page({ k: 'open', id: 1, env: 'demo' })
  page({ k: 'req', id: 1, env: 'demo', ep: 'user/syncrequest', rid: '5' })
  frame([{ s: 200, i: 5, d: {
    accounts: [{ id: 1, name: 'TDY-001' }, { id: 2, name: 'TDY-002' }],
    contracts: [{ id: 10, name: 'NQZ6', contractMaturityId: 100 }],
    contractMaturities: [{ id: 100, productId: 1000 }],
    products: [{ id: 1000, name: 'NQ', valuePerPoint: 20 }],
    orders: [], positions: [], fills: [],
  } }])
  await settle()
  assert.equal(beats().length, 1)
  assert.deepEqual(beats()[0].body.accounts, ['TDY-001', 'TDY-002'])
  assert.deepEqual(beats()[0].body.envs, ['demo'])
})

await test('ouverture en temps réel → /api/ingest (trade ouvert)', async () => {
  props('order', { id: 500, accountId: 1, contractId: 10 })
  props('fill', fill(900, 500, 'Buy', 2, 21000, 1))
  await settle()
  assert.equal(ingest().length, 1)
  assert.deepEqual(ingest()[0].body, { symbol: 'NQ', direction: 'long', size: 2, entry_price: 21000, entry_time: at(1) })
})

await test('renfort puis clôture (fill reçu avant son ordre) → P&L exact', async () => {
  props('order', { id: 501, accountId: 1, contractId: 10 })
  props('fill', fill(901, 501, 'Buy', 1, 21003, 5))
  props('fill', fill(902, 502, 'Sell', 3, 21011, 20))   // l'ordre 502 arrive après
  await settle()
  assert.equal(ingest().length, 1, 'rien tant que le compte du fill est inconnu')
  props('order', { id: 502, accountId: 1, contractId: 10 })
  await settle()
  assert.equal(ingest().length, 2)
  // entrée moyenne (2×21000 + 21003) / 3 = 21001 ; (21011 − 21001) × 3 × 20 $ = 600 $
  assert.deepEqual(ingest()[1].body, { symbol: 'NQ', direction: 'long', size: 3, entry_price: 21001, exit_price: 21011, entry_time: at(1), exit_time: at(20), pnl: 600 })
})

await test('trame rejouée (reconnexion) → aucun doublon', async () => {
  props('fill', fill(902, 502, 'Sell', 3, 21011, 20))
  frame([{ s: 200, i: 6, d: { fills: [fill(900, 500, 'Buy', 2, 21000, 1), fill(902, 502, 'Sell', 3, 21011, 20)], orders: [{ id: 500, accountId: 1 }, { id: 502, accountId: 1 }], positions: [] } }])
  await settle()
  assert.equal(ingest().length, 2)
})

await test('copieur de trades : la copie sur le 2e compte est ignorée', async () => {
  props('order', { id: 600, accountId: 1, contractId: 10 })
  props('order', { id: 601, accountId: 2, contractId: 10 })
  props('fill', fill(950, 600, 'Sell', 1, 21020, 40))
  props('fill', fill(951, 601, 'Sell', 1, 21020, 41))
  await settle()
  const opens = ingest().slice(2)
  assert.equal(opens.length, 1)
  assert.equal(opens[0].body.direction, 'short')
})

await test('Caldra indisponible (500) → gardé en file pour un nouvel essai', async () => {
  respond = () => ({ status: 500, body: {} })
  props('fill', fill(960, 600, 'Buy', 1, 21010, 60))   // clôture du short du compte 1
  await settle()
  assert.equal(store.queue.length, 1)
  assert.equal(store.queue[0].tries, 1)
  assert.match(store.status.lastError, /indisponible/)
})

await test('clé révoquée (401) → liaison marquée invalide, file vidée', async () => {
  respond = () => ({ status: 401, body: { error: 'Invalid API key' } })
  store.queue[0].next = 0
  await sendFrom(TV_SENDER)({ type: 'tv:hb', live: true, envs: ['demo'], accounts: [] })   // relance l'envoi
  await settle()
  assert.equal(store.link.invalid, true)
  assert.equal(store.queue.length, 0)
  const st = await sendFrom(CALDRA_SENDER)({ type: 'caldra:status' })
  assert.equal(st.paired, false)
  assert.equal(st.invalid, true)
})

await test('fills sans ordre connu (compte unique) rejoués dans l’ordre chronologique', async () => {
  const Core = tab.CaldraTradovateCore
  const tr = Core.createTracker({ env: 'demo' })
  tr.addFills([
    { id: 1, orderId: 70, contractId: 10, action: 'Buy', qty: 1, price: 100, timestamp: 1000 },
    { id: 3, orderId: 70, contractId: 10, action: 'Sell', qty: 1, price: 103, timestamp: 3000 },
    { id: 2, orderId: 71, contractId: 10, action: 'Buy', qty: 1, price: 101, timestamp: 2000 },
  ], true)
  const ev = tr.assignPendingTo(1, true)
  // Buy 100, Buy 101, Sell 103 → position 1 encore ouverte (pas de clôture inventée)
  assert.equal(ev.length, 1)
  assert.equal(ev[0].type, 'open')
  assert.equal(ev[0].rt.entryQty, 2)
})

console.log(`\n${n} tests OK`)
process.exit(0)
