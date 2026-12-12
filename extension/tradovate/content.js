/*
 * Caldra pour Tradovate : reconstruction des trades dans l'onglet Tradovate.
 *
 * Reçoit de inject.js les trames du flux de trading (snapshot initial puis événements
 * temps réel), reconstruit les allers-retours avec core.js et confie chaque ouverture et
 * chaque clôture au service worker (background.js), qui les envoie à Caldra.
 * Monde isolé : la page ne voit ni la clé Caldra ni ce script.
 */
(() => {
  'use strict'
  const Core = window.CaldraTradovateCore
  if (!Core || window.__caldraTvContent) return
  window.__caldraTvContent = true

  const TAG = '__caldra_tv__'
  const HB_MS = 60_000
  const envs = new Map()      // 'live' | 'demo' → état
  const sockets = new Map()   // id → { env, reqs: Map(rid → endpoint) }
  let link = null             // { pairedAt, … } : rien n'est envoyé avant la liaison à Caldra
  let prefs = { follow: 'all' }
  let dead = false            // extension rechargée : ce script n'a plus de contexte

  const log = (...a) => { try { console.debug('[Caldra]', ...a) } catch (e) {} }
  const sleep = t => new Promise(r => setTimeout(r, t))

  const ready = chrome.storage.local.get(['link', 'prefs']).then(r => {
    link = r.link || null
    prefs = r.prefs || { follow: 'all' }
  }).catch(() => {})
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local') return
    if (ch.prefs) prefs = ch.prefs.newValue || { follow: 'all' }
    if (ch.link) { link = ch.link.newValue || null; if (link) heartbeat() }
  })

  function bg(msg) {
    if (dead) return Promise.resolve(null)
    try {
      return chrome.runtime.sendMessage(msg).catch(e => {
        if (/context invalidated/i.test(String(e && e.message))) dead = true
        return null
      })
    } catch (e) { dead = true; return Promise.resolve(null) }
  }

  function envState(env) {
    let s = envs.get(env)
    if (!s) {
      s = {
        env, tracker: Core.createTracker({ env }), synced: false, early: [], sockets: new Set(),
        accounts: new Map(), contracts: new Map(), maturities: new Map(), products: new Map(),
      }
      envs.set(env, s)
    }
    return s
  }

  // ── Fiches (comptes, contrats, produits) ──────────────────────────────────────
  function learnAccount(s, a) {
    if (!a || a.id == null) return
    s.accounts.set(Number(a.id), { id: Number(a.id), name: String(a.name || a.nickname || a.id) })
  }
  function learnContract(s, c) {
    if (!c || c.id == null || !c.name) return
    const prev = s.contracts.get(Number(c.id)) || {}
    s.contracts.set(Number(c.id), { ...prev, name: String(c.name), maturityId: c.contractMaturityId != null ? Number(c.contractMaturityId) : prev.maturityId })
  }
  function learnMaturity(s, m) {
    if (m && m.id != null && m.productId != null) s.maturities.set(Number(m.id), { productId: Number(m.productId) })
  }
  function learnProduct(s, p) {
    if (p && p.id != null) s.products.set(Number(p.id), { name: p.name, pv: Number(p.valuePerPoint) > 0 ? Number(p.valuePerPoint) : null })
  }

  function metaOf(s, contractId) {
    const c = s.contracts.get(contractId)
    if (!c || !c.name) return null
    let pv = c.pv || null
    if (!pv && c.maturityId != null) {
      const m = s.maturities.get(c.maturityId)
      const p = m && s.products.get(m.productId)
      if (p && p.pv) pv = p.pv
    }
    const root = Core.rootSymbol(c.name)
    return { name: c.name, root, pv: Core.pointValue(root, pv) }
  }

  // Demande la fiche à la page (inject.js lit le contrat avec le jeton de la page).
  const waiters = new Map()
  const asked = new Map()
  let ridSeq = 0
  function askPage(env, contractId) {
    return new Promise(resolve => {
      const rid = 'm' + (++ridSeq)
      const t = setTimeout(() => { waiters.delete(rid); resolve(null) }, 8000)
      waiters.set(rid, meta => { clearTimeout(t); resolve(meta) })
      window.postMessage({ [TAG]: 2, k: 'meta', rid, env, contractId }, location.origin)
    })
  }

  async function getMeta(s, contractId, needPv) {
    let meta = metaOf(s, contractId)
    // La page charge elle-même la fiche pour l'afficher : on lui laisse un instant.
    for (let i = 0; i < 6 && !(meta && (meta.pv || !needPv)); i++) { await sleep(500); meta = metaOf(s, contractId) }
    if (meta && (meta.pv || !needPv)) return meta
    const k = s.env + ':' + contractId
    if (!asked.has(k)) {
      asked.set(k, askPage(s.env, contractId))
      setTimeout(() => asked.delete(k), 60_000)
    }
    const r = await asked.get(k)
    if (r && r.name) {
      const prev = s.contracts.get(contractId) || {}
      s.contracts.set(contractId, { ...prev, name: r.name, maturityId: r.maturityId != null ? Number(r.maturityId) : prev.maturityId, pv: r.pv || prev.pv || null })
    }
    return metaOf(s, contractId)
  }

  // ── Envoi ─────────────────────────────────────────────────────────────────────
  const chains = new Map()
  function emitAll(s, events) {
    for (const ev of events) {
      const k = ev.rt.key
      const next = (chains.get(k) || Promise.resolve()).then(() => emitOne(s, ev)).catch(e => log('envoi', e))
      chains.set(k, next)
      next.then(() => { if (chains.get(k) === next) chains.delete(k) })
    }
  }

  async function emitOne(s, ev) {
    await ready
    const rt = ev.rt
    if (rt.carried) return
    if (!link || !link.pairedAt || rt.entryTime < link.pairedAt) return   // antérieur à la liaison
    const follow = prefs && prefs.follow
    if (follow && follow !== 'all') { if (follow !== s.env + ':' + rt.accountId) return }
    else if (rt.mirror) return                                            // copie d'un autre compte
    const meta = await getMeta(s, rt.contractId, ev.type === 'close')
    if (!meta) { log('contrat introuvable', rt.contractId); return }
    const payload = ev.type === 'open' ? Core.openPayload(ev, meta) : Core.closePayload(rt, meta)
    if (!payload) { log('trade incomplet', rt.key, meta); return }
    const acc = s.accounts.get(rt.accountId)
    await bg({ type: 'tv:trade', kind: ev.type, key: rt.key, payload, account: acc ? acc.name : String(rt.accountId), env: s.env })
  }

  // ── Flux ──────────────────────────────────────────────────────────────────────
  window.addEventListener('message', ev => {
    if (ev.source !== window) return
    const m = ev.data
    if (!m || m[TAG] !== 1) return
    try { onPage(m) } catch (e) { log('erreur', e) }
  })

  function onPage(m) {
    switch (m.k) {
      case 'open':
        sockets.set(m.id, { env: m.env, reqs: new Map() })
        envState(m.env).sockets.add(m.id)
        return
      case 'close': {
        sockets.delete(m.id)
        const s = envs.get(m.env)
        if (s) s.sockets.delete(m.id)
        heartbeat()
        return
      }
      case 'req': {
        const so = sockets.get(m.id)
        if (!so) return
        so.reqs.set(String(m.rid), m.ep)
        if (so.reqs.size > 500) so.reqs.delete(so.reqs.keys().next().value)
        return
      }
      case 'frame': return onFrame(m)
      case 'meta-res': {
        const w = waiters.get(m.rid)
        if (w) { waiters.delete(m.rid); w(m.meta) }
      }
    }
  }

  function onFrame(m) {
    let items
    try { items = JSON.parse(m.data.slice(1)) } catch (e) { return }
    if (!Array.isArray(items)) return
    const s = envState(m.env)
    const so = sockets.get(m.id)
    for (const it of items) {
      if (!it || typeof it !== 'object') continue
      if (it.e === 'props' && it.d) {
        if (s.synced) onProps(s, it.d)
        else if (s.early.length < 2000) s.early.push(it.d)
      } else if (it.s != null && it.i != null) {
        const rid = String(it.i)
        const ep = so && so.reqs.get(rid)
        if (ep) so.reqs.delete(rid)
        if (it.s >= 200 && it.s < 300 && it.d) onResponse(s, ep, it.d)
      }
    }
  }

  const isSnapshot = d => d && !Array.isArray(d) && (Array.isArray(d.fills) || Array.isArray(d.positions) || Array.isArray(d.accounts))

  function onResponse(s, ep, d) {
    if (ep === 'user/syncrequest' || (!ep && isSnapshot(d))) return onSnapshot(s, d)
    if (!ep) return
    const list = Array.isArray(d) ? d : [d]
    if (ep.indexOf('contractmaturity/') === 0) list.forEach(x => learnMaturity(s, x))
    else if (ep.indexOf('contract/') === 0) list.forEach(x => learnContract(s, x))
    else if (ep.indexOf('product/') === 0) list.forEach(x => learnProduct(s, x))
    else if (ep.indexOf('account/') === 0) list.forEach(x => learnAccount(s, x))
    else if (ep.indexOf('order/') === 0) { let ev = []; for (const o of list) ev = ev.concat(s.tracker.setOrder(o)); emitAll(s, ev) }
  }

  // Snapshot (à chaque connexion du flux) : état de la journée. La 1re fois on part des
  // positions de la veille (prevPos) ; ensuite on rattrape les fills manqués (coupure
  // réseau, ordres passés depuis le mobile pendant que l'onglet était fermé…).
  function onSnapshot(s, d) {
    ;(d.accounts || []).forEach(a => learnAccount(s, a))
    ;(d.contracts || []).forEach(c => learnContract(s, c))
    ;(d.contractMaturities || []).forEach(x => learnMaturity(s, x))
    ;(d.products || []).forEach(x => learnProduct(s, x))
    const t = s.tracker
    let events = []
    for (const o of d.orders || []) events = events.concat(t.setOrder(o, true))
    if (!s.synced) for (const p of d.positions || []) t.setBaseline(p)
    events = events.concat(t.addFills(d.fills || [], true))
    if (t.pendingCount() && s.accounts.size === 1) events = events.concat(t.assignPendingTo([...s.accounts.keys()][0], true))
    let recaled = false
    for (const p of d.positions || []) if (t.reconcile(p)) recaled = true
    if (recaled) {
      // Une ouverture dont la position a été recalée n'existe plus : on ne la poste pas.
      events = events.filter(e => e.type !== 'open' || e.rt.closed || (t.books.get(e.rt.accountId + ':' + e.rt.contractId) || {}).rt === e.rt)
      log('positions recalées sur Tradovate')
    }
    s.synced = true
    emitAll(s, events)
    const early = s.early.splice(0)
    for (const e of early) onProps(s, e)
    heartbeat()
  }

  function onProps(s, d) {
    if (d.eventType === 'Deleted') return
    const list = Array.isArray(d.entity) ? d.entity : d.entity ? [d.entity] : []
    let events = []
    for (const x of list) {
      switch (d.entityType) {
        case 'account': learnAccount(s, x); break
        case 'order': events = events.concat(s.tracker.setOrder(x)); break
        case 'fill': events = events.concat(s.tracker.addFills([x])); break
        case 'contract': learnContract(s, x); break
        case 'contractMaturity': learnMaturity(s, x); break
        case 'product': learnProduct(s, x); break
      }
    }
    if (events.length) emitAll(s, events)
  }

  // ── Présence : l'extension signale au service worker que le flux est actif ─────
  function heartbeat() {
    const live = [...envs.values()].filter(s => s.synced && s.sockets.size > 0)
    const accounts = []
    for (const s of envs.values()) for (const a of s.accounts.values()) accounts.push({ key: s.env + ':' + a.id, name: a.name, env: s.env })
    bg({ type: 'tv:hb', live: live.length > 0, envs: live.map(s => s.env), accounts: accounts.slice(0, 100), host: location.host })
  }
  setInterval(() => { if (!dead) heartbeat() }, HB_MS)
})()
