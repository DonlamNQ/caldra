export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createHash } from 'crypto'
import { analyzeOpenTrade, analyzeClosedTrade } from '@/lib/engine'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-caldra-key',
}

export async function OPTIONS() {
  return new Response(null, { status: 200, headers: CORS_HEADERS })
}

export async function GET(req: NextRequest) {
  return POST(req)
}

export async function POST(req: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  // Clé API : header ou query param (MT5 perd les headers sur redirect)
  const rawKey = req.headers.get('x-caldra-key') ?? req.nextUrl.searchParams.get('key')
  if (!rawKey) {
    return NextResponse.json({ error: 'Missing x-caldra-key header' }, { status: 401, headers: CORS_HEADERS })
  }

  const keyHash = createHash('sha256').update(rawKey).digest('hex')
  const { data: apiKey } = await supabase
    .from('api_keys')
    .select('user_id, label')
    .eq('key_hash', keyHash)
    .single()

  if (!apiKey) {
    return NextResponse.json({ error: 'Invalid API key' }, { status: 401, headers: CORS_HEADERS })
  }

  const user_id = apiKey.user_id

  // Body JSON ou query params (fallback MT5 GET)
  const q = req.nextUrl.searchParams
  let symbol, direction, size, entry_price, exit_price, entry_time, exit_time, pnl, stop_loss
  if (q.get('symbol')) {
    symbol      = q.get('symbol')
    direction   = q.get('direction')
    size        = parseFloat(q.get('size') ?? '0')
    entry_price = parseFloat(q.get('entry_price') ?? '0')
    exit_price  = parseFloat(q.get('exit_price') ?? '0') || undefined
    entry_time  = q.get('entry_time')
    exit_time   = q.get('exit_time') ?? undefined
    pnl         = q.get('pnl') != null ? parseFloat(q.get('pnl')!) : undefined
    stop_loss   = q.get('stop_loss') != null ? parseFloat(q.get('stop_loss')!) : undefined
  } else {
    try {
      const body = await req.json()
      ;({ symbol, direction, size, entry_price, exit_price, entry_time, exit_time, pnl, stop_loss } = body)
    } catch {
      return NextResponse.json({ error: 'Invalid or empty body' }, { status: 400, headers: CORS_HEADERS })
    }
  }
  // stop_loss optionnel — normalisé : un prix > 0, sinon null
  const stopLoss = (typeof stop_loss === 'number' && isFinite(stop_loss) && stop_loss > 0) ? stop_loss : null

  // Normalise le symbole : certains brokers ajoutent un suffixe (« EURUSD+ »,
  // « EURUSD.r », « EURUSDm »). En query string le « + » devient un espace → trim.
  if (typeof symbol === 'string') symbol = symbol.trim()

  // Validation stricte des champs
  if (!symbol || !direction || !size || !entry_price || !entry_time) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400, headers: CORS_HEADERS })
  }
  if (!/^[A-Za-z0-9.+/_-]{1,20}$/.test(String(symbol))) {
    return NextResponse.json({ error: 'Invalid symbol' }, { status: 400, headers: CORS_HEADERS })
  }
  if (!['long', 'short'].includes(String(direction))) {
    return NextResponse.json({ error: 'direction must be long or short' }, { status: 400, headers: CORS_HEADERS })
  }
  if (typeof size !== 'number' || !isFinite(size) || size <= 0 || size > 100000) {
    return NextResponse.json({ error: 'Invalid size' }, { status: 400, headers: CORS_HEADERS })
  }
  if (typeof entry_price !== 'number' || !isFinite(entry_price) || entry_price <= 0) {
    return NextResponse.json({ error: 'Invalid entry_price' }, { status: 400, headers: CORS_HEADERS })
  }
  if (exit_price !== undefined && (typeof exit_price !== 'number' || !isFinite(exit_price) || exit_price <= 0)) {
    return NextResponse.json({ error: 'Invalid exit_price' }, { status: 400, headers: CORS_HEADERS })
  }
  if (pnl !== undefined && (typeof pnl !== 'number' || !isFinite(pnl) || Math.abs(pnl) > 10_000_000)) {
    return NextResponse.json({ error: 'Invalid pnl' }, { status: 400, headers: CORS_HEADERS })
  }
  const entryTs = new Date(entry_time as string).getTime()
  if (isNaN(entryTs)) {
    return NextResponse.json({ error: 'Invalid entry_time' }, { status: 400, headers: CORS_HEADERS })
  }

  const isClosing = exit_price != null && pnl != null

  let trade
  let openTradeExisted = false
  if (isClosing) {
    // Cherche un trade ouvert existant pour le mettre à jour (match par symbol + direction + entry_time)
    let { data: existing } = await supabase
      .from('trades')
      .select('id')
      .eq('user_id', user_id)
      .eq('symbol', symbol as string)
      .eq('direction', direction as string)
      .eq('entry_time', entry_time as string)
      .eq('status', 'open')
      .maybeSingle()

    // Filet de sécurité : si aucun match EXACT sur entry_time (ex. un worker a posté
    // l'ouverture et la fermeture avec des offsets de fuseau légèrement différents), on
    // rattache quand même la fermeture à la position ouverte la plus récente de même
    // symbole + sens + taille — plutôt que de créer une ligne fermée fantôme ET de laisser
    // l'ouverture « open » indéfiniment. La taille désambiguïse en cas de positions multiples.
    if (!existing) {
      const { data: openBySig } = await supabase
        .from('trades')
        .select('id')
        .eq('user_id', user_id)
        .eq('symbol', symbol as string)
        .eq('direction', direction as string)
        .eq('size', size as number)
        .eq('status', 'open')
        .order('entry_time', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (openBySig) existing = openBySig
    }

    if (existing) {
      openTradeExisted = true
      // La clôture fait foi pour la taille et le prix d'entrée : une position renforcée
      // après l'ouverture (Tradovate : entrée en plusieurs fois) a un prix moyen et une
      // taille finale différents de la première exécution postée à l'ouverture. Sans
      // ça, le P&L ne correspondrait plus à (sortie − entrée) × taille.
      const { data: updated, error } = await supabase
        .from('trades')
        .update({ size, entry_price, exit_price, exit_time, pnl, status: 'closed', ...(stopLoss != null ? { stop_loss: stopLoss } : {}) })
        .eq('id', existing.id)
        .select()
        .single()
      if (error) { console.error('[ingest] db', error.message); return NextResponse.json({ error: 'Enregistrement impossible.' }, { status: 500, headers: CORS_HEADERS }) }
      trade = updated
    } else {
      // Anti-doublon : un même trade fermé peut être ré-émis (reconnexion cTrader,
      // retry réseau). On déduplique sur la signature exacte de la position fermée
      // → ne gonfle ni le compteur de trades ni les alertes.
      let dupeQuery = supabase
        .from('trades')
        .select('id')
        .eq('user_id', user_id)
        .eq('symbol', symbol as string)
        .eq('direction', direction as string)
        .eq('entry_time', entry_time as string)
        .eq('status', 'closed')
      if (exit_time) dupeQuery = dupeQuery.eq('exit_time', exit_time as string)
      const { data: dupe } = await dupeQuery.maybeSingle()
      if (dupe) {
        return NextResponse.json(
          { success: true, trade_id: dupe.id, duplicate: true, alerts_generated: 0, alerts: [] },
          { headers: CORS_HEADERS }
        )
      }

      const { data: inserted, error } = await supabase
        .from('trades')
        .insert({ user_id, symbol, direction, size, entry_price, exit_price, entry_time, exit_time, pnl, stop_loss: stopLoss, status: 'closed' })
        .select()
        .single()
      if (error) { console.error('[ingest] db', error.message); return NextResponse.json({ error: 'Enregistrement impossible.' }, { status: 500, headers: CORS_HEADERS }) }
      trade = inserted
    }
  } else {
    // Anti-doublon des ouvertures Tradovate (extension et connexion directe) : une même
    // ouverture peut être ré-émise (retry réseau, redémarrage du worker). Ces sources
    // reconstruisent un aller-retour par position, donc même actif + même sens + même heure
    // d'entrée = même trade. Pas appliqué à MT5/cTrader, où deux positions distinctes
    // peuvent s'ouvrir à la même seconde (prises de bénéfices partielles).
    const dedupeOpens = typeof (apiKey as any).label === 'string' && (apiKey as any).label.startsWith('Tradovate')
    const { data: openDupe } = !dedupeOpens ? { data: null } : await supabase
      .from('trades')
      .select('id')
      .eq('user_id', user_id)
      .eq('symbol', symbol as string)
      .eq('direction', direction as string)
      .eq('entry_time', entry_time as string)
      .limit(1)
      .maybeSingle()
    if (openDupe) {
      return NextResponse.json(
        { success: true, trade_id: openDupe.id, duplicate: true, alerts_generated: 0, alerts: [] },
        { headers: CORS_HEADERS }
      )
    }

    // Trade ouvert — insertion avec status open
    const { data: inserted, error } = await supabase
      .from('trades')
      .insert({ user_id, symbol, direction, size, entry_price, entry_time, stop_loss: stopLoss, status: 'open' })
      .select()
      .single()
    if (error) { console.error('[ingest] db', error.message); return NextResponse.json({ error: 'Enregistrement impossible.' }, { status: 500, headers: CORS_HEADERS }) }
    trade = inserted
  }

  // Si le trade fermé n'avait pas d'ouverture ingérée au préalable (cTrader, qui
  // ne poste que des fermetures), on fait aussi tourner les détecteurs d'entrée.
  const alerts = await (isClosing ? analyzeClosedTrade(trade, !openTradeExisted) : analyzeOpenTrade(trade))

  return NextResponse.json({
    success: true,
    trade_id: trade.id,
    alerts_generated: alerts.length,
    alerts
  }, { headers: CORS_HEADERS })
}