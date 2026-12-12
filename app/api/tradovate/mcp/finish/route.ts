export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSessionClient } from '@/lib/supabase/server'
import { createClient } from '@supabase/supabase-js'
import { createHash, randomBytes } from 'crypto'
import { decryptSecret, encryptSecret } from '@/lib/secretCrypto'
import { TV_INGEST_LABEL, TvOAuthError, exchangeCode, mcpProbe, parsePastedRedirect, tvConfig, type TvEnv } from '@/lib/tradovateMcp'

const service = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

// restart : le lien NinjaTrader affiché sur la page n'est plus valable (state consommé ou
// inconnu), la page repart de l'étape 2. Faux seulement quand l'adresse collée est incomplète.
const fail = (error: string, status = 400, restart = true) => NextResponse.json({ error, restart }, { status })

// Étape 2 : le trader colle l'adresse de la page d'arrivée (127.0.0.1…?code=…&state=…).
// On vérifie le state, on échange le code avec le vérificateur PKCE, on vérifie la connexion
// en lisant les comptes, puis on enregistre les jetons chiffrés pour le worker.
export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin')
  if (origin && origin !== req.nextUrl.origin) return fail('Forbidden', 403)

  const supabase = await createSessionClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return fail('Unauthorized', 401)

  const body = await req.json().catch(() => ({}))
  const pasted = parsePastedRedirect(String(body?.url || ''))
  if (pasted.error) {
    return fail(pasted.error === 'access_denied'
      ? 'Autorisation refusée sur NinjaTrader. Recommence et clique sur Approuver.'
      : `NinjaTrader a renvoyé une erreur : ${pasted.errorDescription || pasted.error}.`)
  }
  if (!pasted.code || !pasted.state) {
    return fail('Adresse incomplète. Copie l\'adresse entière de la page d\'arrivée, elle commence par 127.0.0.1.', 400, false)
  }

  const db = service()
  const { data: row } = await db.from('tradovate_mcp_connections')
    .select('id, environment, status, pkce_verifier_enc, pending_expires_at, connected_at')
    .eq('user_id', user.id).eq('oauth_state', pasted.state).maybeSingle()
  if (!row || !row.pkce_verifier_enc) {
    return fail('Cette adresse ne correspond pas à ta dernière demande. Recommence à l\'étape 2.')
  }
  if (!row.pending_expires_at || Date.parse(row.pending_expires_at) < Date.now()) {
    return fail('Demande expirée. Recommence à l\'étape 2.')
  }

  const env = row.environment as TvEnv
  const cfg = await tvConfig(env)
  if (pasted.iss && pasted.iss.replace(/\/+$/, '') !== cfg.issuer.replace(/\/+$/, '')) {
    return fail('Cette adresse vient d\'un autre type de compte. Recommence à l\'étape 2.')
  }

  let pend: { v: string; c: string }
  try { pend = JSON.parse(decryptSecret(row.pkce_verifier_enc)) } catch { return fail('Demande illisible. Recommence à l\'étape 2.') }

  // Le state ne sert qu'une fois, même si l'échange échoue ensuite.
  await db.from('tradovate_mcp_connections')
    .update({ oauth_state: null, pkce_verifier_enc: null, pending_expires_at: null })
    .eq('id', row.id)

  let tokens
  try {
    tokens = await exchangeCode(cfg, { code: pasted.code, verifier: pend.v, clientId: pend.c })
  } catch (e: any) {
    console.error('[tradovate/mcp/finish] échange', e?.message)
    const expired = e instanceof TvOAuthError && /invalid_grant|expired|used/i.test(`${e.code} ${e.message}`)
    return fail(expired
      ? 'Code expiré ou déjà utilisé. Recommence à l\'étape 2 et colle l\'adresse tout de suite après Approuver.'
      : 'NinjaTrader a refusé le code. Recommence à l\'étape 2.')
  }

  let probe: Awaited<ReturnType<typeof mcpProbe>>
  try {
    probe = await mcpProbe(cfg.resource, tokens.accessToken)
  } catch (e: any) {
    console.error('[tradovate/mcp/finish] probe', e?.message)
    probe = { accounts: [], tools: [], server: null, sample: null, error: String(e?.message || e).slice(0, 300), extra: null, identity: null, identityProvider: null }
  }
  const diag = { at: new Date().toISOString(), server: probe.server, tools: probe.tools, accounts_sample: probe.sample, probe_error: probe.error, extra: probe.extra }

  if (probe.accounts.length === 0) {
    // La ligne reste « pending » (invisible sur la carte, ignorée par le worker) : le trader
    // voit l'erreur ici. diag garde les réponses brutes de NinjaTrader et les jetons sont
    // gardés chiffrés pour pouvoir réinterroger NinjaTrader sans lui redemander l'accord.
    await db.from('tradovate_mcp_connections').update({
      last_error: probe.error ? `Lecture des comptes impossible : ${probe.error}`.slice(0, 300) : 'Aucun compte accessible avec cette autorisation.',
      client_id: pend.c,
      access_token_enc: encryptSecret(tokens.accessToken),
      refresh_token_enc: tokens.refreshToken ? encryptSecret(tokens.refreshToken) : null,
      token_expires_at: tokens.expiresAt,
      refresh_expires_at: tokens.refreshExpiresAt,
      diag, updated_at: new Date().toISOString(),
    }).eq('id', row.id).neq('status', 'connected')
    // Cas fréquent : le navigateur était déjà connecté à NinjaTrader avec un compte perso
    // (Google), réutilisé sans rien demander, et ce compte n'a aucun compte de trading.
    if (probe.identity) {
      const who = probe.identityProvider ? `ton compte ${probe.identityProvider} « ${probe.identity} »` : `le compte « ${probe.identity} »`
      return fail(env === 'demo'
        ? `NinjaTrader t'a connecté avec ${who}, qui n'a aucun compte de trading en démo. Si ta prop firm t'a donné un identifiant Tradovate, recommence avec le bouton « Copier le lien pour une fenêtre privée » et connecte-toi avec cet identifiant${probe.identityProvider ? `, sans passer par ${probe.identityProvider}` : ''}. Si tu te connectes déjà ainsi à ta prop firm, NinjaTrader ne partage pas encore ce compte : utilise l'extension Chrome.`
        : `NinjaTrader t'a connecté avec ${who}, qui n'a aucun compte réel. Recommence avec le bouton « Copier le lien pour une fenêtre privée » et connecte-toi avec l'identifiant de ton compte réel.`, 422)
    }
    return fail(env === 'demo'
      ? 'Connexion acceptée, mais NinjaTrader ne donne accès à aucun compte. Vérifie que les accès en lecture sont cochés. Si c\'est un compte prop firm, NinjaTrader peut encore le refuser : utilise alors l\'extension Chrome.'
      : 'Connexion acceptée, mais NinjaTrader ne donne accès à aucun compte. Vérifie que les accès en lecture sont cochés, puis recommence.', 422)
  }

  // Clé d'ingest dédiée à cette connexion (une par environnement).
  const plain = `cal_${randomBytes(20).toString('hex')}`
  const label = TV_INGEST_LABEL(env)
  await db.from('api_keys').delete().eq('user_id', user.id).eq('label', label)
  const { error: keyErr } = await db.from('api_keys').insert({
    user_id: user.id, key_hash: createHash('sha256').update(plain).digest('hex'), key_prefix: `${plain.slice(0, 12)}...`, label,
  })
  if (keyErr) {
    console.error('[tradovate/mcp/finish] api_keys', keyErr.message)
    return fail('Impossible d\'enregistrer la connexion, réessaie.', 500)
  }

  const now = new Date().toISOString()
  const { error: upErr } = await db.from('tradovate_mcp_connections').update({
    status: 'connected',
    client_id: pend.c,
    access_token_enc: encryptSecret(tokens.accessToken),
    refresh_token_enc: tokens.refreshToken ? encryptSecret(tokens.refreshToken) : null,
    token_expires_at: tokens.expiresAt,
    refresh_expires_at: tokens.refreshExpiresAt,
    refresh_lock_until: null,
    ingest_key_enc: encryptSecret(plain),
    account_names: probe.accounts,
    // Repère conservé lors d'une reconnexion : le worker rattrape alors les trades manqués.
    connected_at: row.connected_at || now,
    last_error: null,
    diag,
    updated_at: now,
  }).eq('id', row.id)
  if (upErr) {
    console.error('[tradovate/mcp/finish] update', upErr.message)
    return fail('Impossible d\'enregistrer la connexion, réessaie.', 500)
  }

  // La connexion directe remplace l'extension : deux sources pour les mêmes comptes
  // créeraient des doublons. L'extension reçoit un 401 et se met en veille.
  await Promise.all([
    db.from('tradovate_accounts').delete().eq('user_id', user.id),
    db.from('api_keys').delete().eq('user_id', user.id).eq('label', 'Tradovate'),
  ])

  return NextResponse.json({ ok: true, env, accounts: probe.accounts })
}
