/*
 * Caldra pour Tradovate : pont avec le site Caldra (page /connect/tradovate).
 *
 * Permet à la page de savoir si l'extension est installée et de la relier au compte
 * Caldra connecté (la page fournit une clé d'ingest dédiée). N'écoute que la page
 * elle-même (même origine) ; le service worker revérifie l'origine.
 */
(() => {
  'use strict'
  if (window.__caldraTvBridge) return
  window.__caldraTvBridge = true

  const VERSION = chrome.runtime.getManifest().version
  const say = (type, extra) => window.postMessage({ source: 'caldra-ext', type, version: VERSION, ...(extra || {}) }, location.origin)
  const ask = async msg => { try { return await chrome.runtime.sendMessage(msg) } catch (e) { return null } }
  const hello = async () => {
    const s = await ask({ type: 'caldra:status' })
    say('tv:hello', { paired: !!(s && s.paired), email: (s && s.email) || null, live: !!(s && s.live), accounts: (s && s.accounts) || [] })
  }

  window.addEventListener('message', async ev => {
    if (ev.source !== window || ev.origin !== location.origin) return
    const m = ev.data
    if (!m || m.source !== 'caldra-app' || typeof m.type !== 'string') return
    if (m.type === 'tv:ping') return hello()
    if (m.type === 'tv:pair') {
      const r = await ask({ type: 'caldra:pair', key: m.key, apiBase: m.apiBase, email: m.email })
      return say('tv:paired', { ok: !!(r && r.ok), error: (r && r.error) || (r ? null : 'extension') })
    }
    if (m.type === 'tv:unpair') { await ask({ type: 'caldra:unpair' }); return say('tv:unpaired') }
  })

  try { document.documentElement.setAttribute('data-caldra-tradovate', VERSION) } catch (e) {}
  hello()
})()
