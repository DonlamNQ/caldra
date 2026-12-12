/*
 * Caldra pour Tradovate : écoute passive du flux de trading de la page.
 *
 * S'exécute dans le contexte de la page (world MAIN) avant ses scripts. La plateforme
 * web Tradovate (et NinjaTrader Web, même code) ouvre un WebSocket vers
 * live.tradovateapi.com ou demo.tradovateapi.com (/v1/websocket) et y reçoit, en temps
 * réel, les ordres, exécutions et positions de TOUS les comptes de l'utilisateur, d'où
 * que viennent les ordres (web, appli, mobile, TradingView).
 *
 * On ne modifie rien : on observe ce que la page reçoit déjà et on le transmet au
 * script de l'extension (content.js) par window.postMessage. Aucun ordre n'est jamais
 * passé. Le jeton de session Tradovate reste ici, dans la page : il ne sert qu'à lire la
 * fiche d'un contrat (nom, valeur du point) quand la page ne l'a pas déjà chargée, et
 * seul ce résultat est transmis à l'extension.
 */
(() => {
  'use strict'
  if (window.__caldraTvHooked) return
  window.__caldraTvHooked = true

  const TAG = '__caldra_tv__'
  const NativeWS = window.WebSocket
  if (typeof NativeWS !== 'function') return

  // Requêtes de la page dont on veut lire la réponse (snapshot, contrats, ordres).
  const WATCH = /^(user\/syncrequest|contract\/(item|items|find|ldeps|deps)|contractmaturity\/(item|items|deps)|product\/(item|items|find)|order\/(item|items|list)|account\/(item|items|list))$/i

  // live.tradovateapi.com → live ; demo.* → demo. Données de marché (md, md-demo),
  // replay et tryit ignorés : ce ne sont pas des trades réels du compte.
  function classify(url) {
    try {
      const u = new URL(url, location.href)
      if (!/\/v1\/websocket/i.test(u.pathname)) return null
      const label = u.hostname.split('.')[0].toLowerCase()
      if (label === 'live' || label.indexOf('live-') === 0) return { env: 'live', base: 'https://' + u.host }
      if (label === 'demo' || label.indexOf('demo-') === 0) return { env: 'demo', base: 'https://' + u.host }
      return null
    } catch (e) { return null }
  }

  let seq = 0
  const post = msg => { try { msg[TAG] = 1; window.postMessage(msg, location.origin) } catch (e) {} }
  const sessions = {}   // env → { base, token, renewRids:Set }

  function watch(ws, info) {
    const id = ++seq
    const s = sessions[info.env] || (sessions[info.env] = { base: info.base, token: null, renewRids: new Set() })
    s.base = info.base
    post({ k: 'open', id, env: info.env })

    ws.addEventListener('message', ev => {
      const d = ev.data
      if (typeof d !== 'string' || d.charCodeAt(0) !== 97 /* a */) return
      // Jeton renouvelé par la page : gardé ici pour les lectures de contrat.
      if (s.renewRids.size && d.indexOf('"accessToken"') !== -1) {
        try {
          for (const it of JSON.parse(d.slice(1))) {
            if (it && s.renewRids.has(String(it.i)) && it.d && it.d.accessToken) { s.token = it.d.accessToken; s.renewRids.delete(String(it.i)) }
          }
        } catch (e) {}
      }
      if (d.indexOf('"props"') === -1 && d.indexOf('"s":') === -1) return
      post({ k: 'frame', id, env: info.env, data: d })
    })
    ws.addEventListener('close', () => post({ k: 'close', id, env: info.env }))

    const send = ws.send
    ws.send = function (data) {
      try {
        if (typeof data === 'string' && data.charCodeAt(0) !== 91 /* [ */) {
          const parts = data.split('\n')
          const ep = parts[0].toLowerCase()
          if (ep === 'authorize') s.token = parts.slice(3).join('\n') || s.token
          else if (ep === 'auth/renewaccesstoken') s.renewRids.add(String(parts[1]))
          else if (WATCH.test(ep)) post({ k: 'req', id, env: info.env, ep, rid: parts[1] })
        }
      } catch (e) {}
      return send.apply(this, arguments)
    }
  }

  window.WebSocket = new Proxy(NativeWS, {
    construct(target, args, newTarget) {
      const ws = Reflect.construct(target, args, newTarget === window.WebSocket ? target : newTarget)
      try { const info = classify(String(args[0])); if (info) watch(ws, info) } catch (e) {}
      return ws
    },
  })

  // Fiche d'un contrat demandée par l'extension (nom + valeur du point). Lecture seule,
  // trois requêtes au plus par nouveau contrat, avec le jeton de la page.
  async function contractMeta(env, contractId) {
    const s = sessions[env]
    if (!s || !s.token || !s.base) return null
    const get = async path => {
      const r = await fetch(s.base + '/v1/' + path, { headers: { Authorization: 'Bearer ' + s.token, Accept: 'application/json' } })
      if (!r.ok) throw new Error(String(r.status))
      return r.json()
    }
    const c = await get('contract/item?id=' + Number(contractId))
    if (!c || !c.name) return null
    let pv = null, productId = null
    try {
      const m = await get('contractMaturity/item?id=' + Number(c.contractMaturityId))
      productId = m && m.productId
      const p = productId ? await get('product/item?id=' + Number(productId)) : null
      pv = p && Number(p.valuePerPoint) > 0 ? Number(p.valuePerPoint) : null
    } catch (e) {}
    return { name: String(c.name), pv, maturityId: c.contractMaturityId || null, productId }
  }

  window.addEventListener('message', ev => {
    const m = ev.data
    if (ev.source !== window || !m || m[TAG] !== 2 || m.k !== 'meta') return
    contractMeta(m.env, m.contractId)
      .then(meta => post({ k: 'meta-res', rid: m.rid, env: m.env, contractId: m.contractId, meta }))
      .catch(() => post({ k: 'meta-res', rid: m.rid, env: m.env, contractId: m.contractId, meta: null }))
  })
})()
