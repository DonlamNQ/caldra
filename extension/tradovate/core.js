/*
 * Caldra pour Tradovate : reconstruction des trades à partir des exécutions (fills).
 *
 * Fichier pur (aucun réseau, aucune API navigateur) : chargé tel quel par l'extension
 * (content script) et par Node pour les tests (scripts/test-tradovate-core.mjs).
 *
 * Un « trade » Caldra = un aller-retour complet sur un compte et un contrat : de
 * position nulle à position nulle. Les entrées en plusieurs fois (scaling in) et les
 * sorties partielles sont agrégées ; un retournement (long 2 puis vente de 4) ferme le
 * trade en cours et en ouvre un nouveau au même fill. Le P&L d'un aller-retour complet
 * ne dépend pas de la méthode d'appariement (FIFO, moyenne…) :
 *   P&L = (moyenne sortie − moyenne entrée) × quantité × sens × valeur du point.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.CaldraTradovateCore = factory()
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict'

  // Valeur d'un point en $ par racine de contrat. Secours uniquement : la valeur
  // officielle vient du produit Tradovate (product.valuePerPoint) quand on l'a lue.
  const POINT_VALUES = {
    ES: 50, MES: 5, NQ: 20, MNQ: 2, YM: 5, MYM: 0.5, RTY: 50, M2K: 5, EMD: 100, NKD: 5,
    CL: 1000, MCL: 100, QM: 500, NG: 10000, QG: 2500, MNG: 1000, RB: 42000, HO: 42000,
    GC: 100, MGC: 10, SI: 5000, SIL: 1000, HG: 25000, MHG: 2500, PL: 50, PA: 100,
    ZB: 1000, UB: 1000, ZN: 1000, TN: 1000, ZF: 1000, ZT: 2000,
    '6E': 125000, M6E: 12500, E7: 62500, '6B': 62500, M6B: 6250, '6J': 12500000,
    '6A': 100000, M6A: 10000, '6C': 100000, '6S': 125000, '6N': 100000, '6M': 500000,
    BTC: 5, MBT: 0.1, ETH: 50, MET: 0.1,
    ZC: 50, ZS: 50, ZW: 50, ZL: 600, ZM: 100, KE: 50, HE: 400, LE: 400, GF: 500,
  }

  // « NQZ6 » → « NQ », « MNQH7 » → « MNQ », « 6EZ6 » → « 6E ». La racine reste stable
  // d'un trimestre à l'autre (sinon chaque rollover ressemblerait à un nouvel actif).
  function rootSymbol(name) {
    const n = String(name == null ? '' : name).toUpperCase().replace(/\s+/g, '')
    const m = /^([A-Z0-9]{1,6}?)([FGHJKMNQUVXZ])(\d{1,2})$/.exec(n)
    if (m) return m[1]
    const clean = n.replace(/[^A-Z0-9./_-]/g, '').slice(0, 20)
    return clean || null
  }

  function pointValue(root, productValue) {
    const v = Number(productValue)
    if (isFinite(v) && v > 0) return v
    const s = POINT_VALUES[String(root || '').toUpperCase()]
    return s || null
  }

  const ms = t => {
    if (typeof t === 'number') return t
    const v = Date.parse(t)
    return isNaN(v) ? null : v
  }
  const r6 = x => Math.round(x * 1e6) / 1e6
  const r2 = x => Math.round(x * 100) / 100
  const iso = t => new Date(t).toISOString()

  // Fill Tradovate → forme interne. Rejette les fills annulés/corrigés (active=false).
  function normFill(f) {
    if (!f || f.id == null || f.orderId == null || f.contractId == null) return null
    if (f.active === false) return null
    const qty = Number(f.qty), price = Number(f.price), ts = ms(f.timestamp)
    const action = String(f.action || '').toLowerCase()
    if (!(qty > 0) || !(price > 0) || ts == null) return null
    if (action !== 'buy' && action !== 'sell') return null
    return {
      id: Number(f.id), orderId: Number(f.orderId), contractId: Number(f.contractId),
      ts, qty, price, signed: action === 'buy' ? qty : -qty, tradeDate: tradeDateKey(f.tradeDate),
    }
  }

  function tradeDateKey(td) {
    if (!td || td.year == null) return null
    return td.year * 10000 + (td.month || 0) * 100 + (td.day || 0)
  }

  /*
   * Suivi des positions et des allers-retours, pour TOUS les comptes d'un environnement
   * (live ou demo). Événements renvoyés : { type: 'open' | 'close', rt, size, price }.
   *   - mode direct (live) : chaque fill produit immédiatement ses événements ;
   *   - mode lot (snapshot / rattrapage) : seul l'état final compte → un aller-retour
   *     ouvert puis fermé dans le lot ne produit qu'un 'close'.
   * options.env : préfixe des clés ; options.mirrorWindowMs : fenêtre de détection des
   * copies (même contrat, même sens, comptes différents, ouverts à ±N ms) → rt.mirror.
   */
  function createTracker(options) {
    const opts = options || {}
    const env = opts.env || 'demo'
    const MIRROR_MS = opts.mirrorWindowMs == null ? 5000 : opts.mirrorWindowMs
    const orders = new Map()     // orderId → accountId
    const pending = new Map()    // orderId → [fill] en attente de leur ordre
    const seen = new Set()       // ids de fills déjà comptés
    const books = new Map()      // `${accountId}:${contractId}` → { accountId, contractId, pos, rt, started, minDate }

    function bookOf(accountId, contractId) {
      const k = accountId + ':' + contractId
      let b = books.get(k)
      if (!b) { b = { accountId, contractId, pos: 0, rt: null, started: false, minDate: null }; books.set(k, b) }
      return b
    }

    function carried(b, pos, price) {
      return {
        key: env + ':' + b.accountId + ':' + b.contractId + ':carry', env,
        accountId: b.accountId, contractId: b.contractId, dir: Math.sign(pos),
        entryTime: 0, entryQty: Math.abs(pos), entryValue: Math.abs(pos) * (Number(price) || 0),
        exitQty: 0, exitValue: 0, exitTime: null, maxPos: Math.abs(pos), closed: false,
        carried: true, mirror: false,
      }
    }

    // Position du snapshot. prevPos = position au début de la journée de trading : on
    // part de là, et seuls les fills de cette journée sont rejoués (sinon double compte).
    function setBaseline(p) {
      if (!p || p.accountId == null || p.contractId == null) return
      const b = bookOf(Number(p.accountId), Number(p.contractId))
      if (b.started) return
      b.minDate = tradeDateKey(p.tradeDate)
      const prev = Number(p.prevPos) || 0
      b.pos = prev
      b.rt = prev !== 0 ? carried(b, prev, p.prevPrice) : null
    }

    // Après le rejeu du snapshot : si notre calcul diverge de la position réelle
    // (historique incomplet), on se recale sur Tradovate sans rien inventer.
    function reconcile(p) {
      if (!p || p.accountId == null || p.contractId == null) return false
      const b = bookOf(Number(p.accountId), Number(p.contractId))
      const net = Number(p.netPos) || 0
      if (b.pos === net) return false
      b.pos = net
      b.rt = net !== 0 ? carried(b, net, p.netPrice) : null
      return true
    }

    function isMirror(rt) {
      if (!MIRROR_MS) return false
      for (const b of books.values()) {
        const o = b.rt
        if (!o || o === rt || o.carried || o.mirror) continue
        if (o.accountId === rt.accountId || o.contractId !== rt.contractId || o.dir !== rt.dir) continue
        if (Math.abs(o.entryTime - rt.entryTime) <= MIRROR_MS) return true
      }
      return false
    }

    function apply(f, accountId) {
      const b = bookOf(accountId, f.contractId)
      if (b.minDate != null && f.tradeDate != null && f.tradeDate < b.minDate) return []
      b.started = true
      const out = []
      let rem = f.signed

      // 1) Réduction (ou clôture) de la position en cours.
      if (b.pos !== 0 && Math.sign(rem) !== Math.sign(b.pos)) {
        const q = Math.min(Math.abs(rem), Math.abs(b.pos))
        const rt = b.rt
        if (rt) { rt.exitQty += q; rt.exitValue += q * f.price }
        b.pos += Math.sign(rem) * q
        rem -= Math.sign(rem) * q
        if (b.pos === 0) {
          if (rt) { rt.exitTime = f.ts; rt.closed = true; out.push({ type: 'close', rt }) }
          b.rt = null
        }
      }

      // 2) Ouverture (ou renfort) avec le reste.
      if (rem !== 0) {
        const q = Math.abs(rem)
        if (b.pos === 0) {
          const rt = {
            key: env + ':' + accountId + ':' + f.contractId + ':' + f.id, env,
            accountId, contractId: f.contractId, dir: Math.sign(rem),
            entryTime: f.ts, entryQty: q, entryValue: q * f.price,
            exitQty: 0, exitValue: 0, exitTime: null, maxPos: q, closed: false,
            carried: false, mirror: false,
          }
          rt.mirror = isMirror(rt)
          b.rt = rt
          out.push({ type: 'open', rt, size: q, price: f.price })
        } else if (b.rt) {
          b.rt.entryQty += q
          b.rt.entryValue += q * f.price
        }
        b.pos += rem
        if (b.rt) b.rt.maxPos = Math.max(b.rt.maxPos, Math.abs(b.pos))
      }
      return out
    }

    // Lot → événements finaux : 'close' pour les allers-retours fermés pendant le lot,
    // 'open' pour ceux encore ouverts à la fin (avec la taille/prix d'ouverture).
    function collapse(events) {
      const last = new Map()
      for (const e of events) {
        const prev = last.get(e.rt.key)
        if (e.type === 'open') last.set(e.rt.key, e)
        else last.set(e.rt.key, { type: 'close', rt: e.rt, size: prev && prev.size, price: prev && prev.price })
      }
      const out = []
      for (const e of last.values()) {
        if (e.type === 'open' && e.rt.closed) continue
        out.push(e)
      }
      return out.sort((a, b) => evTime(a) - evTime(b))
    }
    const evTime = e => (e.type === 'close' ? e.rt.exitTime : e.rt.entryTime) || 0

    function addFills(list, batch) {
      const fills = []
      for (const raw of list || []) {
        const f = normFill(raw)
        if (!f || seen.has(f.id)) continue
        fills.push(f)
      }
      fills.sort((a, b) => a.ts - b.ts || a.id - b.id)
      let out = []
      for (const f of fills) {
        const acc = orders.get(f.orderId)
        if (acc == null) {
          if (!pending.has(f.orderId)) pending.set(f.orderId, [])
          pending.get(f.orderId).push(f)
          continue
        }
        seen.add(f.id)
        out = out.concat(apply(f, acc))
      }
      return batch ? collapse(out) : out
    }

    // Ordre (snapshot ou événement) : on apprend à quel compte il appartient, et on
    // traite les fills qui l'attendaient.
    function setOrder(o, batch) {
      if (!o || o.id == null || o.accountId == null) return []
      const id = Number(o.id), acc = Number(o.accountId)
      orders.set(id, acc)
      const waiting = pending.get(id)
      if (!waiting) return []
      pending.delete(id)
      const out = []
      waiting.sort((a, b) => a.ts - b.ts || a.id - b.id)
      for (const f of waiting) {
        if (seen.has(f.id)) continue
        seen.add(f.id)
        out.push(...apply(f, acc))
      }
      return batch ? collapse(out) : out
    }

    // Comptes connus (via les ordres) : utile quand un seul compte existe.
    function pendingCount() { let n = 0; for (const l of pending.values()) n += l.length; return n }

    // Dernier recours : fills dont l'ordre reste inconnu alors qu'un seul compte existe.
    // Rejoués dans l'ordre chronologique global (pas ordre par ordre : deux ordres peuvent
    // avoir des exécutions entrelacées).
    function assignPendingTo(accountId, batch) {
      const all = []
      for (const [oid, list] of pending) { orders.set(oid, accountId); all.push(...list) }
      pending.clear()
      all.sort((a, b) => a.ts - b.ts || a.id - b.id)
      const out = []
      for (const f of all) {
        if (seen.has(f.id)) continue
        seen.add(f.id)
        out.push(...apply(f, accountId))
      }
      return batch ? collapse(out) : out
    }

    function openTrades() {
      const out = []
      for (const b of books.values()) if (b.rt && !b.rt.carried) out.push(b.rt)
      return out
    }

    return { setOrder, setBaseline, reconcile, addFills, assignPendingTo, pendingCount, openTrades, books, orders }
  }

  // ── Charges utiles pour /api/ingest ─────────────────────────────────────────
  function openPayload(ev, meta) {
    const rt = ev.rt
    const size = Number(ev.size) || rt.entryQty
    const price = Number(ev.price) || (rt.entryValue / rt.entryQty)
    const symbol = meta && (meta.root || rootSymbol(meta.name))
    if (!symbol || !(size > 0) || !(price > 0)) return null
    return {
      symbol, direction: rt.dir > 0 ? 'long' : 'short', size,
      entry_price: r6(price), entry_time: iso(rt.entryTime),
    }
  }

  function closePayload(rt, meta) {
    if (!rt.closed || !(rt.entryQty > 0) || !(rt.exitQty > 0)) return null
    const symbol = meta && (meta.root || rootSymbol(meta.name))
    const pv = meta && meta.pv
    if (!symbol || !(pv > 0)) return null
    const avgIn = rt.entryValue / rt.entryQty
    const avgOut = rt.exitValue / rt.exitQty
    const pnl = (avgOut - avgIn) * rt.exitQty * rt.dir * pv
    return {
      symbol, direction: rt.dir > 0 ? 'long' : 'short', size: rt.entryQty,
      entry_price: r6(avgIn), exit_price: r6(avgOut),
      entry_time: iso(rt.entryTime), exit_time: iso(rt.exitTime), pnl: r2(pnl),
    }
  }

  return { POINT_VALUES, rootSymbol, pointValue, normFill, createTracker, openPayload, closePayload }
})
