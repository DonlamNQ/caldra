// Tests de la reconstruction des trades Tradovate (extension/tradovate/core.js).
// Lancer : npm run test:tradovate
import { createRequire } from 'module'
import assert from 'assert/strict'

const require = createRequire(import.meta.url)
const Core = require('../extension/tradovate/core.js')

let n = 0
const test = (name, fn) => { fn(); n++; console.log('ok  ' + name) }

const T0 = Date.parse('2026-12-14T14:30:00.000Z')
const at = s => new Date(T0 + s * 1000).toISOString()
const TD = { year: 2026, month: 12, day: 14 }
let fid = 1000
const fill = (orderId, action, qty, price, s, extra) =>
  ({ id: ++fid, orderId, contractId: 1, timestamp: at(s), tradeDate: TD, action, qty, price, active: true, ...extra })
const NQ = { name: 'NQZ6', root: 'NQ', pv: 20 }

function tracker(accounts = { 1: 11 }) {
  const t = Core.createTracker({ env: 'demo' })
  for (const [orderId, accountId] of Object.entries(accounts)) t.setOrder({ id: Number(orderId), accountId })
  return t
}

test('racine des contrats', () => {
  assert.equal(Core.rootSymbol('NQZ6'), 'NQ')
  assert.equal(Core.rootSymbol('MNQH7'), 'MNQ')
  assert.equal(Core.rootSymbol('6EZ6'), '6E')
  assert.equal(Core.rootSymbol('M6EZ6'), 'M6E')
  assert.equal(Core.rootSymbol('MBTF7'), 'MBT')
  assert.equal(Core.rootSymbol('ZNH7'), 'ZN')
  assert.equal(Core.rootSymbol('HEG7'), 'HE')
  assert.equal(Core.rootSymbol('SILH7'), 'SIL')
  assert.equal(Core.rootSymbol('QMF7'), 'QM')
  assert.equal(Core.rootSymbol('ESZ26'), 'ES')
  assert.equal(Core.rootSymbol('ESZ6-ESH7'), 'ESZ6-ESH7')
  assert.equal(Core.pointValue('MNQ'), 2)
  assert.equal(Core.pointValue('NQ', 20), 20)
  assert.equal(Core.pointValue('XYZ'), null)
})

test('long simple : ouverture puis clôture en direct', () => {
  const t = tracker()
  const e1 = t.addFills([fill(1, 'Buy', 2, 21000, 0)])
  assert.equal(e1.length, 1)
  assert.equal(e1[0].type, 'open')
  const o = Core.openPayload(e1[0], NQ)
  assert.deepEqual(o, { symbol: 'NQ', direction: 'long', size: 2, entry_price: 21000, entry_time: at(0) })
  const e2 = t.addFills([fill(1, 'Sell', 2, 21001.5, 90)])
  assert.equal(e2.length, 1)
  assert.equal(e2[0].type, 'close')
  const c = Core.closePayload(e2[0].rt, NQ)
  assert.equal(c.pnl, 60)            // 1,5 pt × 2 × 20 $
  assert.equal(c.entry_time, o.entry_time)
  assert.equal(c.exit_time, at(90))
  assert.equal(c.size, 2)
})

test('short gagnant', () => {
  const t = tracker()
  t.addFills([fill(1, 'Sell', 1, 100, 0)])
  const [e] = t.addFills([fill(1, 'Buy', 1, 98.5, 30)])
  const c = Core.closePayload(e.rt, NQ)
  assert.equal(c.direction, 'short')
  assert.equal(c.pnl, 30)
})

test('entrée en deux fois : un seul trade, prix moyen', () => {
  const t = tracker()
  const a = t.addFills([fill(1, 'Buy', 1, 100, 0)])
  const b = t.addFills([fill(1, 'Buy', 1, 102, 10)])
  assert.equal(a.length, 1)
  assert.equal(b.length, 0)          // le renfort n'ouvre pas un 2e trade
  const [e] = t.addFills([fill(1, 'Sell', 2, 103, 20)])
  const c = Core.closePayload(e.rt, NQ)
  assert.equal(c.entry_price, 101)
  assert.equal(c.size, 2)
  assert.equal(c.pnl, 80)
  assert.equal(Core.openPayload(a[0], NQ).size, 1)
})

test('sorties partielles : clôture quand la position revient à zéro', () => {
  const t = tracker()
  t.addFills([fill(1, 'Buy', 3, 100, 0)])
  assert.equal(t.addFills([fill(1, 'Sell', 1, 101, 10)]).length, 0)
  const [e] = t.addFills([fill(1, 'Sell', 2, 99, 20)])
  const c = Core.closePayload(e.rt, NQ)
  assert.equal(c.size, 3)
  assert.equal(c.pnl, -20)
  assert.equal(c.exit_price, 99.666667)
})

test('retournement : ferme le long et ouvre un short au même fill', () => {
  const t = tracker()
  t.addFills([fill(1, 'Buy', 2, 100, 0)])
  const ev = t.addFills([fill(1, 'Sell', 4, 101, 10)])
  assert.deepEqual(ev.map(e => e.type), ['close', 'open'])
  assert.equal(Core.closePayload(ev[0].rt, NQ).pnl, 40)
  assert.equal(ev[1].rt.dir, -1)
  assert.equal(ev[1].size, 2)
  const [c] = t.addFills([fill(1, 'Buy', 2, 100, 20)])
  const p = Core.closePayload(c.rt, NQ)
  assert.equal(p.direction, 'short')
  assert.equal(p.pnl, 40)
})

test('lot (snapshot) : trades fermés → close seul, position ouverte → open', () => {
  const t = tracker()
  const ev = t.addFills([
    fill(1, 'Sell', 1, 101, 60), fill(1, 'Buy', 1, 100, 0),   // désordonnés : triés par heure
    fill(1, 'Buy', 1, 105, 120),
  ], true)
  assert.deepEqual(ev.map(e => e.type), ['close', 'open'])
  assert.equal(Core.closePayload(ev[0].rt, NQ).pnl, 20)
  assert.equal(ev[1].size, 1)
  assert.equal(ev[1].price, 105)
})

test('copie de trades : le 2e compte ouvert dans la fenêtre est marqué copie', () => {
  const t = tracker({ 1: 11, 2: 22 })
  const a = t.addFills([fill(1, 'Buy', 1, 100, 0)])
  const b = t.addFills([fill(2, 'Buy', 1, 100.25, 0.3)])
  assert.equal(a[0].rt.mirror, false)
  assert.equal(b[0].rt.mirror, true)
  // Un trade indépendant plus tard sur le 2e compte n'est pas une copie.
  t.addFills([fill(1, 'Sell', 1, 101, 30), fill(2, 'Sell', 1, 101, 30.2)])
  const c = t.addFills([fill(2, 'Sell', 1, 102, 600)])
  assert.equal(c[0].rt.mirror, false)
})

test('position de la veille : rejouée depuis prevPos, jamais postée', () => {
  const t = tracker()
  t.setBaseline({ accountId: 11, contractId: 1, prevPos: 1, prevPrice: 99, tradeDate: TD, netPos: 0 })
  const old = fill(1, 'Buy', 1, 99, -86400, { tradeDate: { year: 2026, month: 12, day: 13 } })
  const ev = t.addFills([old, fill(1, 'Sell', 1, 101, 0), fill(1, 'Buy', 1, 102, 30), fill(1, 'Sell', 1, 103, 60)], true)
  const posted = ev.filter(e => !e.rt.carried)
  assert.equal(ev.length, 2)
  assert.equal(posted.length, 1)
  assert.equal(Core.closePayload(posted[0].rt, NQ).pnl, 20)
})

test('fill reçu avant son ordre : traité à l’arrivée de l’ordre', () => {
  const t = Core.createTracker({ env: 'demo' })
  assert.equal(t.addFills([fill(7, 'Buy', 1, 100, 0)]).length, 0)
  assert.equal(t.pendingCount(), 1)
  const ev = t.setOrder({ id: 7, accountId: 11 })
  assert.equal(ev.length, 1)
  assert.equal(ev[0].rt.accountId, 11)
})

test('doublons et fills annulés ignorés', () => {
  const t = tracker()
  const f = fill(1, 'Buy', 1, 100, 0)
  assert.equal(t.addFills([f]).length, 1)
  assert.equal(t.addFills([f]).length, 0)
  assert.equal(t.addFills([fill(1, 'Sell', 1, 101, 5, { active: false })]).length, 0)
  assert.equal(t.openTrades().length, 1)
})

test('recalage sur la position réelle si l’historique est incomplet', () => {
  const t = tracker()
  t.addFills([fill(1, 'Buy', 1, 100, 0)], true)
  assert.equal(t.reconcile({ accountId: 11, contractId: 1, netPos: 0 }), true)
  assert.equal(t.openTrades().length, 0)
  assert.equal(t.reconcile({ accountId: 11, contractId: 1, netPos: 0 }), false)
})

test('clés stables d’un rechargement à l’autre', () => {
  const fills = [fill(1, 'Buy', 1, 100, 0), fill(1, 'Sell', 1, 101, 10)]
  const k1 = tracker().addFills(fills, true)[0].rt.key
  const k2 = tracker().addFills(fills, true)[0].rt.key
  assert.equal(k1, k2)
  assert.match(k1, /^demo:11:1:\d+$/)
})

console.log(`\n${n} tests OK`)
