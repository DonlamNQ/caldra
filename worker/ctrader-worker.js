'use strict'

const { CTraderConnection } = require('@reiryoku/ctrader-layer')
const { createClient }      = require('@supabase/supabase-js')

// Charge .env si présent (exécution locale)
try {
  require('fs').readFileSync('.env', 'utf8').split('\n').forEach(l => {
    const eq = l.indexOf('=')
    if (eq > 0) process.env[l.slice(0, eq).trim()] = l.slice(eq + 1).trim()
  })
} catch {}

const {
  CTRADER_CLIENT_ID,
  CTRADER_CLIENT_SECRET,
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  // Domaine Vercel direct (PAS getcaldra.com, qui est derrière Cloudflare et dont
  // le "Bot Fight Mode" challenge les POST du worker → 403 "Just a moment").
  CALDRA_INGEST_URL     = 'https://caldra-sable.vercel.app/api/ingest',
} = process.env

// Un SEUL worker gère les deux environnements dans le même processus.
// C'est volontaire : un seul jeton OAuth couvre démo + live, et le rafraîchir
// depuis deux processus concurrents fait que cTrader détecte la réutilisation
// du refresh_token (rotation OAuth) et révoque toute l'autorisation.
// CTRADER_ENV peut restreindre à un seul env si besoin (ex. 'demo' ou 'live'),
// sinon les deux sont lancés.
const HOSTS = { demo: 'demo.ctraderapi.com', live: 'live.ctraderapi.com' }
const PORT  = 5035
const ENVS  = (process.env.CTRADER_ENV && HOSTS[process.env.CTRADER_ENV])
  ? [process.env.CTRADER_ENV]
  : ['demo', 'live']

const HEARTBEAT_MS = 10_000
const TOKEN_REFRESH_BUFFER_MS = 10 * 60_000   // rafraîchit le token 10 min avant expiration

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

const forceRefreshUsers = new Set() // user_id dont le token doit être rafraîchi de force (après invalidation)
let   noAccountsLogged   = false     // ne logger "aucune ligne" qu'une fois

// État par environnement — une connexion CTraderConnection isolée chacune.
function makeEnvState(env) {
  return {
    env,
    host:           HOSTS[env],
    conn:           null,
    appAuthed:      false,
    authed:         new Map(),  // ctid -> { userId, ingestKey }
    symbolNames:    new Map(),  // `${ctid}:${symbolId}` -> 'EURUSD'
    lotSizes:       new Map(),  // `${ctid}:${symbolId}` -> lotSize (volume d'1 lot)
    openPositions:  new Map(),  // positionId -> { entry_time }
    loggedAccounts: new Set(),  // ctid déjà logués — évite la répétition toutes les 30s
    timers:         [],
    restarting:     false,
  }
}

const envStates = ENVS.map(makeEnvState)
const envByName = Object.fromEntries(envStates.map(s => [s.env, s]))

async function loadSymbols(state, ctid) {
  const res = await state.conn.sendCommand('ProtoOASymbolsListReq', {
    ctidTraderAccountId: ctid, includeArchivedSymbols: false,
  })
  for (const s of res.symbol || []) {
    state.symbolNames.set(`${ctid}:${s.symbolId}`, s.symbolName)
  }
}

// lotSize (volume d'un lot) propre à chaque symbole, récupéré à la demande puis
// mis en cache. ProtoOASymbolsListReq (light) ne le contient pas → ProtoOASymbolByIdReq.
// Indispensable pour convertir le volume cTrader en lots : le forex a un lotSize
// de ~10 000 000 (100 000 unités), un indice ~100 — d'où le besoin d'un diviseur
// par symbole et non d'un /100 codé en dur.
async function getLotSize(state, ctid, symbolId) {
  const key = `${ctid}:${symbolId}`
  if (state.lotSizes.has(key)) return state.lotSizes.get(key)
  try {
    const res = await withTimeout(state.conn.sendCommand('ProtoOASymbolByIdReq', {
      ctidTraderAccountId: ctid, symbolId: [Number(symbolId)],
    }), 10_000, 'symbolById')
    const sym = (res.symbol || [])[0]
    const ls  = sym && Number(sym.lotSize) > 0 ? Number(sym.lotSize) : null
    if (ls) state.lotSizes.set(key, ls)
    return ls
  } catch (e) {
    console.error('[ctrader] lotSize introuvable', symbolId, e?.message)
    return null
  }
}

// Une connexion app-authed quelconque suffit pour lister les comptes du token.
function listerConn() {
  return envStates.find(s => s.appAuthed)?.conn || null
}

async function resolveAndAuth(row) {
  const lister = listerConn()
  if (!lister) return   // aucune connexion prête à ce tick

  const res = await lister.sendCommand('ProtoOAGetAccountListByAccessTokenReq', {
    accessToken: row.access_token,
  })
  const accounts = res.ctidTraderAccount || []

  let resolvedAny = false
  let hadConflict = false
  for (const acc of accounts) {
    const ctid = Number(acc.ctidTraderAccountId)
    const env  = acc.isLive ? 'live' : 'demo'
    const state = envByName[env]

    // Cet environnement n'est pas géré par ce worker (CTRADER_ENV restreint) → ignoré.
    if (!state) {
      if (!_loggedSkip.has(ctid)) {
        console.log(`[ctrader] compte ${ctid} ignoré (compte ${env}, non géré par ce worker)`)
        _loggedSkip.add(ctid)
      }
      continue
    }
    // La connexion de cet env n'est pas encore prête → on réessaiera au prochain tick.
    if (!state.appAuthed) continue

    // Garde-fou : un compte cTrader (ctid) ne peut être relié qu'à UN SEUL compte
    // Caldra. S'il appartient déjà à un autre user en base, on refuse la connexion.
    // IMPORTANT : ce contrôle DOIT passer AVANT le bloc state.authed.has(ctid),
    // sinon un ctid déjà authentifié par le 1er user serait « rafraîchi » au profit
    // du 2e (hijack) avant même d'être vérifié.
    const { data: owner } = await supabase
      .from('ctrader_accounts')
      .select('user_id')
      .eq('ctid_trader_account_id', ctid)
      .neq('user_id', row.user_id)
      .limit(1)
      .maybeSingle()
    if (owner) {
      hadConflict = true
      if (!_conflictLogged.has(ctid)) {
        console.warn(`[ctrader:${env}] compte ${ctid} déjà relié à un autre compte Caldra (user ${String(owner.user_id).slice(0, 8)}) — connexion refusée pour ${row.user_id.slice(0, 8)}`)
        _conflictLogged.add(ctid)
      }
      continue
    }

    // Déjà authentifié sur la socket : pas besoin de ré-auth, mais on RAFRAÎCHIT le
    // contexte. Une déconnexion/reconnexion OAuth régénère l'ingest_key — sans ça, le
    // worker garderait l'ancienne clé (supprimée au /disconnect) → /api/ingest 401.
    if (state.authed.has(ctid)) {
      state.authed.set(ctid, { userId: row.user_id, ingestKey: row.ingest_key })
      resolvedAny = true
      continue
    }

    try {
      await withTimeout(state.conn.sendCommand('ProtoOAAccountAuthReq', {
        accessToken: row.access_token, ctidTraderAccountId: ctid,
      }), 10_000, `${env} account auth`)
    } catch (e) {
      // Reconnexion sans redémarrage worker : le compte est encore loggué sur la
      // socket → ALREADY_LOGGED_IN n'est pas une erreur, on enregistre quand même.
      const msg = `${e?.message || ''} ${JSON.stringify(e)}`
      if (!/ALREADY_LOGGED_IN/i.test(msg)) {
        console.error(`[ctrader:${env}] échec ProtoOAAccountAuthReq compte ${ctid}:`, JSON.stringify(e))
        continue
      }
      console.log(`[ctrader:${env}] compte ${ctid} déjà loggué — contexte rafraîchi`)
    }
    state.authed.set(ctid, { userId: row.user_id, ingestKey: row.ingest_key })
    await loadSymbols(state, ctid)

    // Persiste le ctid résolu AVEC son vrai environnement (le callback écrit un
    // placeholder 'live' par défaut — on le corrige ici selon isLive).
    await supabase.from('ctrader_accounts').upsert({
      user_id:                  row.user_id,
      environment:              env,
      ctid_trader_account_id:   ctid,
      access_token:             row.access_token,
      refresh_token:            row.refresh_token ?? null,
      token_expires_at:         row.token_expires_at ?? null,
      ingest_key:               row.ingest_key,
    }, { onConflict: 'user_id,ctid_trader_account_id' })

    resolvedAny = true
    state.loggedAccounts.add(ctid)
    console.log(`[ctrader:${env}] compte ${ctid} (user ${row.user_id.slice(0, 8)}) authentifié`)
  }

  // Supprime la ligne placeholder (ctid null) du callback une fois au moins un
  // compte résolu — un seul worker, donc plus de race entre environnements.
  if (resolvedAny) {
    await supabase.from('ctrader_accounts')
      .delete()
      .eq('user_id', row.user_id)
      .is('ctid_trader_account_id', null)
    // Heartbeat de synchro : prouve au cron « session propre » que la surveillance
    // était vivante (cf. app/api/cron/daily-nudges). Tolère l'absence de la colonne
    // last_sync_at tant que la migration n'est pas appliquée (erreur ignorée, pas de throw).
    await supabase.from('ctrader_accounts')
      .update({ last_sync_at: new Date().toISOString() })
      .eq('user_id', row.user_id)
      .not('ctid_trader_account_id', 'is', null)
  } else if (hadConflict) {
    // Aucun compte résolu et au moins un ctid déjà pris par un autre user → on
    // marque le placeholder en conflit pour que le dashboard affiche l'erreur.
    await supabase.from('ctrader_accounts')
      .update({ status: 'conflict' })
      .eq('user_id', row.user_id)
      .is('ctid_trader_account_id', null)
  }
}
const _loggedSkip = new Set()
const _conflictLogged = new Set()  // ctid déjà relié à un autre compte Caldra — log une seule fois

// Échange le refresh_token contre un nouvel access_token et le persiste.
// Renvoie les nouveaux champs token, ou null en cas d'échec.
async function refreshToken(row) {
  if (!row.refresh_token) return null

  const url = new URL('https://openapi.ctrader.com/apps/token')
  url.searchParams.set('grant_type',    'refresh_token')
  url.searchParams.set('refresh_token', row.refresh_token)
  url.searchParams.set('client_id',     CTRADER_CLIENT_ID)
  url.searchParams.set('client_secret', CTRADER_CLIENT_SECRET)

  const res = await fetch(url.toString(), { method: 'POST' })
  if (!res.ok) {
    console.error('[ctrader] refresh token échec', res.status, await res.text())
    return null
  }

  const json = await res.json()
  const { accessToken, refreshToken, expiresIn } = json
  if (!accessToken) {
    console.error('[ctrader] refresh token : pas d\'accessToken', json)
    return null
  }

  const tokenExpiresAt = new Date(Date.now() + (expiresIn ?? 3600) * 1000).toISOString()
  // Persiste sur toutes les lignes du user (un seul token OAuth couvre démo + live)
  await supabase.from('ctrader_accounts')
    .update({
      access_token:     accessToken,
      refresh_token:    refreshToken ?? row.refresh_token,
      token_expires_at: tokenExpiresAt,
    })
    .eq('user_id', row.user_id)

  console.log(`[ctrader] token rafraîchi (user ${row.user_id.slice(0, 8)}, expire ${tokenExpiresAt})`)
  return { access_token: accessToken, refresh_token: refreshToken ?? row.refresh_token, token_expires_at: tokenExpiresAt }
}

// Renvoie row avec un token frais si l'expiration est proche ou si le refresh est forcé.
async function ensureFreshToken(row, force) {
  const expiresAt  = row.token_expires_at ? new Date(row.token_expires_at).getTime() : 0
  const nearExpiry = expiresAt > 0 && expiresAt - Date.now() < TOKEN_REFRESH_BUFFER_MS
  if (!force && !nearExpiry) return row
  const refreshed = await refreshToken(row)
  return refreshed ? { ...row, ...refreshed } : row
}

// Boucle CENTRALE unique : lit les tokens, les rafraîchit une seule fois, puis
// route chaque compte vers la connexion du bon environnement. Une seule boucle
// dans tout le processus → aucune rotation de refresh_token concurrente.
async function refreshAccounts() {
  const { data, error } = await supabase
    .from('ctrader_accounts')
    .select('user_id, access_token, refresh_token, ingest_key, ctid_trader_account_id, token_expires_at')
  if (error) { console.error('[supabase]', error.message); return }

  // Réconciliation : tout compte gardé en mémoire dont la clé d'ingestion n'existe
  // plus en base a été déconnecté (le /disconnect supprime la ligne + la clé).
  // On l'oublie → handleExecution l'ignore aussitôt → l'ingestion s'arrête net.
  const validKeys = new Set((data || []).map(r => r.ingest_key))
  for (const state of envStates) {
    for (const ctid of [...state.authed.keys()]) {
      if (!validKeys.has(state.authed.get(ctid).ingestKey)) {
        state.authed.delete(ctid)
        state.loggedAccounts.delete(ctid)
        _loggedSkip.delete(ctid)
        console.log(`[ctrader:${state.env}] compte ${ctid} oublié (déconnecté)`)
      }
    }
  }

  if ((data || []).length === 0) {
    if (!noAccountsLogged) { console.log('[ctrader] aucune ligne ctrader_accounts en base — en attente de connexion OAuth'); noAccountsLogged = true }
    return
  }
  noAccountsLogged = false

  const seen = new Set()
  for (let row of data || []) {
    if (seen.has(row.access_token)) continue
    seen.add(row.access_token)

    // Rafraîchit le token si proche de l'expiration ou invalidé par le serveur
    const force = forceRefreshUsers.has(row.user_id)
    row = await ensureFreshToken(row, force)
    forceRefreshUsers.delete(row.user_id)
    seen.add(row.access_token)   // marque aussi le nouveau token comme vu

    try { await resolveAndAuth(row) } catch (e) { console.error('[auth]', e?.message || JSON.stringify(e)) }
  }
}

// POST vers /api/ingest (un trade ouvert OU fermé selon le payload). Toujours sûr :
// log l'échec, ne jette jamais.
async function sendToIngest(state, ingestKey, payload, label) {
  try {
    const r = await fetch(CALDRA_INGEST_URL, {
      method:  'POST',
      headers: { 'content-type': 'application/json', 'x-caldra-key': ingestKey },
      body:    JSON.stringify(payload),
    })
    if (!r.ok) console.error('[ingest] échec', r.status, await r.text())
    else       console.log(`[ingest:${state.env}] ${label}`)
  } catch (e) {
    console.error('[ingest] erreur réseau', e?.message)
  }
}

async function handleExecution(state, event) {
  const ctid = Number(event.ctidTraderAccountId)
  const ctx  = state.authed.get(ctid)
  if (!ctx) return

  const deal = event.deal
  if (!deal) return

  // Opening/increasing deal — memorise entry timestamp + stop-loss for later
  if (!deal.closePositionDetail) {
    const positionId = Number(deal.positionId)
    if (!positionId) return
    const firstOpen = !state.openPositions.has(positionId)
    state.openPositions.set(positionId, {
      entry_time: deal.executionTimestamp
        ? new Date(Number(deal.executionTimestamp)).toISOString()
        : new Date().toISOString(),
      // Le stop-loss vit sur la position (prix). Présent si attaché à l'ordre.
      stop_loss: event.position?.stopLoss != null ? Number(event.position.stopLoss) : null,
    })

    // Premier deal d'ouverture de cette position → ALERTE D'ENTRÉE EN TEMPS RÉEL.
    // On poste un trade "ouvert" (sans exit/pnl) → /api/ingest lance analyzeOpenTrade
    // (hors-session, revenge sizing, overtrading…). À la fermeture, le POST de clôture
    // retrouve ce trade (même symbol+direction+entry_time) et le complète — pas de doublon.
    // Les deals de renforcement (même positionId) ne re-postent pas.
    if (firstOpen) {
      const symbol    = state.symbolNames.get(`${ctid}:${deal.symbolId}`) || String(deal.symbolId)
      const direction = deal.tradeSide === 'BUY' ? 'long' : 'short'
      const lotSize   = await getLotSize(state, ctid, deal.symbolId)
      const size      = lotSize ? (+deal.volume || 0) / lotSize : (+deal.volume || 0) / 100
      const op        = state.openPositions.get(positionId)
      const entryPx   = +deal.executionPrice || 0
      if (entryPx > 0 && size > 0) {
        await sendToIngest(state, ctx.ingestKey, {
          symbol, direction, size,
          entry_price: entryPx,
          entry_time:  op.entry_time,
          stop_loss:   op.stop_loss,
        }, `OPEN ${symbol} ${direction}`)
      }
    }
    return
  }

  // Closing deal — build the closed-trade payload
  const cpd       = deal.closePositionDetail
  const symbol    = state.symbolNames.get(`${ctid}:${deal.symbolId}`) || String(deal.symbolId)
  // SELL closes a long, BUY closes a short
  const direction = deal.tradeSide === 'SELL' ? 'long' : 'short'
  // grossProfit + swap + commission are in cents (moneyDigits=2) → divide by 100
  const pnl       = ((+cpd.grossProfit || 0) + (+cpd.swap || 0) + (+cpd.commission || 0)) / 100
  // Volume → lots : on divise par le lotSize DU SYMBOLE (forex ≈ 10 000 000,
  // indice ≈ 100). Repli sur /100 si le lotSize n'a pas pu être récupéré.
  const lotSize   = await getLotSize(state, ctid, deal.symbolId)
  const size      = lotSize ? (+deal.volume || 0) / lotSize : (+deal.volume || 0) / 100

  const exit_time = deal.executionTimestamp
    ? new Date(Number(deal.executionTimestamp)).toISOString()
    : new Date().toISOString()
  const op          = state.openPositions.get(Number(deal.positionId))
  const entry_time  = op?.entry_time || exit_time
  // Stop-loss capturé à l'ouverture ; sinon, dernier connu sur la position au close.
  const stop_loss   = op?.stop_loss ?? (event.position?.stopLoss != null ? Number(event.position.stopLoss) : null)
  state.openPositions.delete(Number(deal.positionId))

  const payload = {
    symbol,
    direction,
    size,
    entry_price:  +cpd.entryPrice    || null,
    exit_price:   +deal.executionPrice || null,
    entry_time,
    exit_time,
    pnl,
    stop_loss,
  }

  await sendToIngest(state, ctx.ingestKey, payload, `${symbol} ${direction} pnl=${pnl.toFixed(2)}`)
}

// La lib n'expose AUCUN événement de déconnexion (socket onClose vide) et ses
// commandes n'ont pas de timeout : une connexion morte « hang » sans rien signaler.
// withTimeout permet de détecter ces blocages.
function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, rej) => setTimeout(() => rej(new Error(`${label} timeout`)), ms)),
  ])
}

function clearTimers(state) {
  for (const t of state.timers) clearInterval(t)
  state.timers = []
}

// Formate une erreur cTrader lisible : .message si présent, sinon le PROTO_OA_ERROR_RES
// (errorCode + description) au lieu d'un inutile "[object Object]".
function fmtErr(e) {
  if (!e) return String(e)
  if (e.message) return e.message
  if (e.errorCode || e.description) return `${e.errorCode || ''} ${e.description || ''}`.trim()
  try { return JSON.stringify(e) } catch { return String(e) }
}

// Redémarre UNIQUEMENT la connexion de cet environnement — l'autre reste vivante.
function restartEnv(state, reason) {
  if (state.restarting) return
  state.restarting = true
  console.warn(`[ctrader:${state.env}] reconnexion dans 5s (${reason})`)
  clearTimers(state)
  state.appAuthed = false
  try { state.conn?.close() } catch {}
  setTimeout(() => { state.restarting = false; startEnv(state) }, 5_000)
}

async function startEnv(state) {
  clearTimers(state)
  state.appAuthed = false
  state.authed.clear()
  state.symbolNames.clear()
  state.lotSizes.clear()
  state.loggedAccounts.clear()

  state.conn = new CTraderConnection({ host: state.host, port: PORT })

  state.conn.on('ProtoOAExecutionEvent', (e) =>
    handleExecution(state, e).catch(console.error)
  )
  state.conn.on('ProtoOAAccountsTokenInvalidatedEvent', (e) => {
    const ctids = (e?.ctidTraderAccountIds || []).map(Number)
    console.warn(`[ctrader:${state.env}] token invalidé`, ctids)
    for (const ctid of ctids) {
      const ctx = state.authed.get(ctid)
      if (ctx) forceRefreshUsers.add(ctx.userId)
      state.authed.delete(ctid)
    }
    refreshAccounts().catch((err) => console.error('[refresh]', err?.message))
  })

  try {
    await withTimeout(state.conn.open(), 15_000, `${state.env} open`)
    console.log(`[ctrader:${state.env}] connecté ${state.host}:${PORT}`)

    // Heartbeat pour maintenir la connexion ouverte côté serveur
    state.timers.push(setInterval(() => {
      try { state.conn.sendHeartbeat() } catch (e) { restartEnv(state, 'heartbeat: ' + e?.message) }
    }, HEARTBEAT_MS))

    await withTimeout(state.conn.sendCommand('ProtoOAApplicationAuthReq', {
      clientId: CTRADER_CLIENT_ID, clientSecret: CTRADER_CLIENT_SECRET,
    }), 15_000, `${state.env} app auth`)
    state.appAuthed = true
    console.log(`[ctrader:${state.env}] application authentifiée`)

    // Watchdog : ProtoOAVersionReq doit répondre. Sinon la connexion est morte → reconnexion.
    state.timers.push(setInterval(async () => {
      try {
        await withTimeout(state.conn.sendCommand('ProtoOAVersionReq', {}), 10_000, 'ping')
      } catch (e) {
        restartEnv(state, 'watchdog: ' + (e?.message || 'ping échoué'))
      }
    }, 30_000))
  } catch (e) {
    restartEnv(state, 'démarrage: ' + fmtErr(e))
  }
}

let refreshLoopTimer = null

async function main() {
  // Ouvre toutes les connexions d'environnement en parallèle.
  await Promise.all(envStates.map(startEnv))

  // Boucle de rafraîchissement/résolution CENTRALE et unique.
  await refreshAccounts()
  refreshLoopTimer = setInterval(() => {
    refreshAccounts().catch((err) => console.error('[refresh]', err?.message))
  }, 30_000)
}

main().catch((e) => {
  console.error('[ctrader] fatal', e?.message || e)
  // Redémarre tout après 5s en cas d'échec global du démarrage.
  setTimeout(() => { if (refreshLoopTimer) clearInterval(refreshLoopTimer); main().catch(console.error) }, 5_000)
})
