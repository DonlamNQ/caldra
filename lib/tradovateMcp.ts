import { createHash, randomBytes } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'

// ── Tradovate / NinjaTrader : connexion directe par le serveur MCP officiel ─────────
// NinjaTrader publie un serveur MCP (docs.ninjatrader.com/mcp) protégé par OAuth 2.1 avec
// inscription automatique des clients (RFC 7591) : aucun accord partenaire, aucune clé API.
// Le trader autorise Caldra sur la page NinjaTrader ; Caldra garde les jetons (chiffrés) et
// le worker worker/tradovate-mcp-worker.js lit les exécutions côté serveur.
//
// Adresse de retour : NinjaTrader refuse les adresses web des applications tierces
// (« Redirect URI not allowed » pour getcaldra.com) et n'accepte que les adresses locales,
// celles des clients installés comme Claude Code ou Codex (RFC 8252). Rien n'écoute sur ce
// port : après l'accord, le navigateur affiche « site inaccessible » et l'adresse contient le
// code ; le trader la colle dans Caldra. Le code seul ne sert à rien sans le vérificateur
// PKCE gardé par Caldra.

export type TvEnv = 'demo' | 'live'
export const isTvEnv = (v: unknown): v is TvEnv => v === 'demo' || v === 'live'

export const TV_REDIRECT_URI = 'http://127.0.0.1:47917/caldra'
export const TV_SCOPE = 'mcp:connect'
export const TV_INGEST_LABEL = (env: TvEnv) => `Tradovate-MCP-${env}`

export type TvConfig = { issuer: string; authorize: string; token: string; register: string; resource: string }

// Valeurs publiées par /.well-known/oauth-authorization-server (relevées le 2026-12-12).
// On relit la découverte quand elle répond, ces valeurs ne servent qu'en secours.
function fallbackConfig(env: TvEnv): TvConfig {
  const api = `https://${env}.tradovateapi.com`
  return {
    issuer: api,
    authorize: `https://web.ninjatrader.com/oauth?env=${env}`,
    token: `${api}/auth/oauthtoken`,
    register: `${api}/auth/register`,
    resource: `https://mcp-${env}.tradovateapi.com/mcp`,
  }
}

const cfgCache = new Map<TvEnv, { at: number; cfg: TvConfig }>()

export async function tvConfig(env: TvEnv): Promise<TvConfig> {
  const hit = cfgCache.get(env)
  if (hit && Date.now() - hit.at < 3_600_000) return hit.cfg
  const base = fallbackConfig(env)
  let cfg = base
  try {
    const r = await fetch(`${base.issuer}/.well-known/oauth-authorization-server`, { signal: AbortSignal.timeout(8000), cache: 'no-store' })
    const j: any = await r.json()
    if (j && typeof j.authorization_endpoint === 'string' && typeof j.token_endpoint === 'string') {
      cfg = {
        issuer: typeof j.issuer === 'string' ? j.issuer : base.issuer,
        authorize: j.authorization_endpoint,
        token: j.token_endpoint,
        register: typeof j.registration_endpoint === 'string' ? j.registration_endpoint : base.register,
        resource: base.resource,
      }
    }
  } catch { /* secours */ }
  cfgCache.set(env, { at: Date.now(), cfg })
  return cfg
}

// Client OAuth de Caldra pour cet environnement : relu en base, sinon inscrit puis mémorisé.
export async function getClientId(db: SupabaseClient, env: TvEnv): Promise<string> {
  const { data } = await db.from('tradovate_oauth_clients').select('client_id')
    .eq('environment', env).eq('redirect_uri', TV_REDIRECT_URI).maybeSingle()
  if (data?.client_id) return String(data.client_id)

  const cfg = await tvConfig(env)
  const r = await fetch(cfg.register, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_name: 'Caldra',
      client_uri: 'https://www.getcaldra.com',
      redirect_uris: [TV_REDIRECT_URI],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: TV_SCOPE,
    }),
    signal: AbortSignal.timeout(10000),
  })
  const j: any = await r.json().catch(() => ({}))
  if (!j || j.client_id == null) throw new Error(`register: ${j?.error_description || j?.error || `http_${r.status}`}`)
  const clientId = String(j.client_id)
  await db.from('tradovate_oauth_clients').upsert({ environment: env, redirect_uri: TV_REDIRECT_URI, client_id: clientId })
  return clientId
}

export function pkcePair() {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

export function authorizeUrl(cfg: TvConfig, clientId: string, state: string, challenge: string): string {
  const p = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: TV_REDIRECT_URI,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    scope: TV_SCOPE,
    resource: cfg.resource,
  })
  return cfg.authorize + (cfg.authorize.includes('?') ? '&' : '?') + p.toString()
}

// Adresse collée par le trader → paramètres de retour OAuth. Tolérant : texte autour,
// adresse sans « http:// », paramètres dans le fragment.
export function parsePastedRedirect(text: string): { code?: string; state?: string; iss?: string; error?: string; errorDescription?: string } {
  const s = String(text || '').trim()
  const pick = (name: string) => {
    const m = new RegExp(`[?&#]${name}=([^&#\\s]+)`).exec(s)
    if (!m) return undefined
    try { return decodeURIComponent(m[1].replace(/\+/g, ' ')) } catch { return m[1] }
  }
  return { code: pick('code'), state: pick('state'), iss: pick('iss'), error: pick('error'), errorDescription: pick('error_description') }
}

export type TvTokens = { accessToken: string; refreshToken: string | null; expiresAt: string; refreshExpiresAt: string }

// Échange du code. Corps JSON comme dans la documentation NinjaTrader ; repli en
// formulaire si le serveur refuse le format (un code refusé pour son format n'est pas consommé).
export async function exchangeCode(cfg: TvConfig, args: { code: string; verifier: string; clientId: string }): Promise<TvTokens> {
  const fields: Record<string, string> = {
    grant_type: 'authorization_code',
    code: args.code,
    redirect_uri: TV_REDIRECT_URI,
    client_id: args.clientId,
    code_verifier: args.verifier,
    resource: cfg.resource,
  }
  const post = (asForm: boolean) => fetch(cfg.token, {
    method: 'POST',
    headers: { 'Content-Type': asForm ? 'application/x-www-form-urlencoded' : 'application/json', Accept: 'application/json' },
    body: asForm ? new URLSearchParams(fields).toString() : JSON.stringify(fields),
    signal: AbortSignal.timeout(12000),
  })
  let r = await post(false)
  let raw = await r.text()
  if (r.status === 415 || /content.?type|unsupported.?media/i.test(raw)) { r = await post(true); raw = await r.text() }
  let j: any = {}
  try { j = JSON.parse(raw) } catch {}
  if (j.error || !j.access_token) {
    const reason = j.error_description || j.errorText || j.error || `http_${r.status}`
    throw new TvOAuthError(String(reason), String(j.error || ''))
  }
  const now = Date.now()
  const expiresIn = Number(j.expires_in) > 0 ? Number(j.expires_in) : 80 * 60
  const refreshIn = Number(j.refresh_token_expires_in) > 0 ? Number(j.refresh_token_expires_in) : 26 * 3600
  return {
    accessToken: String(j.access_token),
    refreshToken: j.refresh_token ? String(j.refresh_token) : null,
    expiresAt: new Date(now + expiresIn * 1000).toISOString(),
    refreshExpiresAt: new Date(now + refreshIn * 1000).toISOString(),
  }
}

export class TvOAuthError extends Error {
  code: string
  constructor(message: string, code: string) { super(message); this.code = code }
}

// ── Client MCP minimal (transport « Streamable HTTP ») ─────────────────────────────
// Réponse JSON ou flux SSE selon le serveur : on gère les deux.
async function rpc(resource: string, token: string, session: { id: string | null }, body: any): Promise<any> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  }
  if (session.id) { headers['Mcp-Session-Id'] = session.id; headers['MCP-Protocol-Version'] = '2025-06-18' }
  const r = await fetch(resource, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) })
  const sid = r.headers.get('mcp-session-id')
  if (sid) session.id = sid
  if (body.id == null) return null   // notification : 202 sans corps
  const text = await r.text()
  if (!r.ok) throw new Error(`mcp_http_${r.status}: ${text.slice(0, 200)}`)
  const msg = (r.headers.get('content-type') || '').includes('text/event-stream') ? sseFind(text, body.id) : JSON.parse(text)
  if (!msg) throw new Error('mcp_empty')
  if (msg.error) throw new Error(`mcp_error: ${msg.error.message || JSON.stringify(msg.error).slice(0, 200)}`)
  return msg.result
}

function sseFind(text: string, id: number): any {
  for (const block of text.split(/\r?\n\r?\n/)) {
    const data = block.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trimStart()).join('\n')
    if (!data) continue
    try { const m = JSON.parse(data); if (m && m.id === id) return m } catch {}
  }
  return null
}

// Texte JSON d'un résultat d'outil ou d'une ressource MCP.
export function mcpPayload(result: any): any {
  if (!result) return null
  if (result.structuredContent != null) return result.structuredContent
  const parts = [...(result.content || []), ...(result.contents || [])]
  for (const p of parts) {
    if (typeof p?.text === 'string') { try { return JSON.parse(p.text) } catch { return p.text } }
  }
  return null
}

// Premier tableau d'objets trouvé dans une réponse (enveloppes { items }, { accounts }…).
export function firstObjectArray(v: any, depth = 0): any[] | null {
  if (depth > 4 || v == null) return null
  if (Array.isArray(v)) return v.length === 0 || typeof v[0] === 'object' ? v : null
  if (typeof v === 'object') {
    if (Array.isArray(v.columns) && Array.isArray(v.rows)) {
      return v.rows.map((row: any[]) => Object.fromEntries(v.columns.map((c: string, i: number) => [c, row[i]])))
    }
    for (const k of Object.keys(v)) { const a = firstObjectArray(v[k], depth + 1); if (a) return a }
  }
  return null
}

// Après l'accord : ouvre une session MCP et relève les comptes visibles, pour vérifier
// tout de suite que la connexion marche (le worker fait ensuite le suivi des trades).
// Texte brut d'une réponse MCP (diagnostic) : contenu texte + structuredContent.
function rawText(result: any, max: number): string {
  if (!result) return 'null'
  const parts = [...(result.content || []), ...(result.contents || [])].map((p: any) => (typeof p?.text === 'string' ? p.text : JSON.stringify(p)))
  if (result.structuredContent != null) parts.push(`structured: ${JSON.stringify(result.structuredContent)}`)
  return `${result.isError ? '[isError] ' : ''}${parts.join('\n')}`.slice(0, max)
}

export async function mcpProbe(resource: string, token: string): Promise<{ accounts: string[]; tools: string[]; server: string | null; sample: string | null; error: string | null; extra: Record<string, string> | null; identity: string | null; identityProvider: string | null }> {
  const session = { id: null as string | null }
  let id = 0
  const init = await rpc(resource, token, session, {
    jsonrpc: '2.0', id: ++id, method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'Caldra', version: '1.0' } },
  })
  await rpc(resource, token, session, { jsonrpc: '2.0', method: 'notifications/initialized' }).catch(() => {})
  const server = init?.serverInfo ? `${init.serverInfo.name || ''} ${init.serverInfo.version || ''}`.trim() : null

  let tools: string[] = []
  let toolDefs: any[] = []
  try {
    const t = await rpc(resource, token, session, { jsonrpc: '2.0', id: ++id, method: 'tools/list', params: {} })
    toolDefs = t?.tools || []
    tools = toolDefs.map((x: any) => String(x.name))
  } catch {}

  let accounts: string[] = []
  let sample: string | null = null
  let error: string | null = null
  const fromList = (list: any[] | null) => (list || [])
    .filter(a => a && (a.active !== false))
    .map(a => String(a.name ?? a.accountName ?? a.nickname ?? a.id ?? '').trim())
    .filter(Boolean)
  try {
    const res = await rpc(resource, token, session, { jsonrpc: '2.0', id: ++id, method: 'resources/read', params: { uri: 'tradovate://account-list' } })
    const payload = mcpPayload(res)
    sample = JSON.stringify(payload).slice(0, 1500)
    accounts = fromList(firstObjectArray(payload))
  } catch (e: any) { error = String(e?.message || e).slice(0, 300) }
  if (accounts.length === 0) {
    try {
      const res = await rpc(resource, token, session, { jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name: 'my_portfolio', arguments: {} } })
      const payload = mcpPayload(res)
      sample = sample || JSON.stringify(payload).slice(0, 1500)
      const list = payload && typeof payload === 'object' && Array.isArray(payload.accounts) ? payload.accounts : firstObjectArray(payload)
      accounts = fromList(list)
      if (accounts.length) error = null
    } catch (e: any) { error = error || String(e?.message || e).slice(0, 300) }
  }
  // Aucun compte : on garde les réponses brutes utiles pour comprendre (comptes masqués par
  // NinjaTrader, ou format que Caldra ne lit pas encore). Lecture seule, rien n'est modifié.
  let extra: Record<string, string> | null = null
  let identity: string | null = null
  let identityProvider: string | null = null
  if (accounts.length === 0) {
    extra = {}
    const call = async (key: string, body: any, max: number) => {
      try { extra![key] = rawText(await rpc(resource, token, session, { jsonrpc: '2.0', id: ++id, ...body }), max) }
      catch (e: any) { extra![key] = `ERR ${String(e?.message || e).slice(0, 300)}` }
    }
    try {
      const r = await rpc(resource, token, session, { jsonrpc: '2.0', id: ++id, method: 'resources/list', params: {} })
      extra.resources = JSON.stringify((r?.resources || []).map((x: any) => x.uri)).slice(0, 800)
    } catch (e: any) { extra.resources = `ERR ${String(e?.message || e).slice(0, 300)}` }
    await call('my_portfolio', { method: 'tools/call', params: { name: 'my_portfolio', arguments: {} } }, 2500)
    // Compte NinjaTrader qui a donné l'accord : souvent un compte perso (Google) resté
    // connecté dans le navigateur, et non l'identifiant Tradovate donné par la prop firm.
    try {
      const r = await rpc(resource, token, session, { jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name: 'user_profile', arguments: {} } })
      extra.user_profile = rawText(r, 1500)
      const p = mcpPayload(r)
      const idn = p && typeof p === 'object' ? (p.identity || p.user || p) : null
      const v = idn && typeof idn === 'object' ? String(idn.email || idn.userName || idn.username || idn.name || '').trim() : ''
      identity = v ? v.slice(0, 120) : null
      // name vaut par exemple « Google:1152… » pour un compte ouvert avec Google.
      const prov = /^(google|apple|facebook|microsoft)\s*:/i.exec(String(idn?.name || ''))?.[1]
      identityProvider = prov ? prov[0].toUpperCase() + prov.slice(1).toLowerCase() : null
    } catch (e: any) { extra.user_profile = `ERR ${String(e?.message || e).slice(0, 300)}` }
    await call('fill_history', { method: 'tools/call', params: { name: 'fill_history', arguments: { startDate: 'last 30 days' } } }, 1500)
    await call('account_list', { method: 'resources/read', params: { uri: 'tradovate://account-list' } }, 800)
    const keep = ['my_portfolio', 'user_profile', 'fill_history', 'position_history', 'order_history', 'performance_summary', 'describe']
    extra.schemas = JSON.stringify(toolDefs.filter((t: any) => keep.includes(t?.name)).map((t: any) => ({ n: t.name, d: String(t.description || '').slice(0, 300), s: t.inputSchema }))).slice(0, 5000)
  }
  return { accounts: [...new Set(accounts)].slice(0, 50), tools, server, sample, error, extra, identity, identityProvider }
}
