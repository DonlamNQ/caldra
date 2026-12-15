import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isVip, ALPHA_OPEN } from '@/lib/plans'

const PUBLIC_ROUTES = ['/', '/login', '/signup', '/pricing', '/support', '/mentions-legales', '/confidentialite', '/cgu', '/cgv', '/cookies', '/resiliation', '/auth/callback', '/api/billing/webhook', '/forgot-password', '/reset-password']
// Sections publiques entières : la page de la section et toutes ses sous-pages.
const PUBLIC_SECTIONS = ['/auth', '/guides', '/outils', '/plateformes']
// Pages de l'app réservées aux comptes : sans session, retour à la connexion.
const APP_SECTIONS = ['/dashboard', '/onboarding', '/connect', '/billing']
// Toute autre adresse affiche la page introuvable (404), avec ou sans session :
// rien n'est servi hors de ces listes. Une nouvelle page doit être ajoutée à l'une
// d'elles, sinon elle reste en 404 (jamais ouverte sans contrôle de session).
const inSection = (path: string, sections: string[]) => sections.some(s => path === s || path.startsWith(`${s}/`))

// ── Limites de débit en mémoire (par instance) ───────────────────────────────
// Premier rempart contre le martelage d'une route (force brute, envoi d'emails en
// masse, coût IA). Les clés sont par IP, sauf /api/ingest : les workers (VPS MT5 et
// Tradovate, Railway cTrader) postent pour tous les comptes depuis une même IP, la
// limite y est donc comptée par clé d'API.
const RATE_LIMITS: Record<string, { max: number; windowMs: number }> = {
  '/api/ingest':   { max: 120, windowMs: 60_000 },
  '/api/api-key':  { max: 10,  windowMs: 60_000 },
  '/api/rules':    { max: 30,  windowMs: 60_000 },
  '/api/support':  { max: 5,   windowMs: 60_000 },
  '/api/debrief':  { max: 10,  windowMs: 60_000 },
  '/api/report/weekly':    { max: 10, windowMs: 60_000 },
  '/api/account/export':   { max: 5,  windowMs: 60_000 },
  '/api/account/delete':   { max: 5,  windowMs: 60_000 },
  '/api/push/subscribe':   { max: 20, windowMs: 60_000 },
  '/api/billing/checkout': { max: 10, windowMs: 60_000 },
  '/api/billing/portal':   { max: 10, windowMs: 60_000 },
  '/api/billing/cancel':   { max: 10, windowMs: 60_000 },
  '/api/billing/cancel-request': { max: 5, windowMs: 60_000 },
  '/api/mt5/connect':      { max: 10, windowMs: 60_000 },
  '/api/ibkr/connect':     { max: 10, windowMs: 60_000 },
  '/api/ctrader/connect':  { max: 10, windowMs: 60_000 },
  '/api/tradovate/heartbeat': { max: 30, windowMs: 60_000 },
  '/api/tradovate/link':      { max: 10, windowMs: 60_000 },
  '/api/tradovate/mcp/start':      { max: 10, windowMs: 60_000 },
  '/api/tradovate/mcp/finish':     { max: 10, windowMs: 60_000 },
  '/api/tradovate/mcp/disconnect': { max: 10, windowMs: 60_000 },
}
// Formulaires envoyés par Server Action (POST sur la page) : connexion et renvoi
// de l'email de confirmation. Côté Supabase, ces appels partent tous de l'IP de
// Vercel : sans cette limite, un robot pourrait tester des mots de passe en boucle
// ou épuiser le quota d'emails d'authentification.
const POST_LIMITS: Record<string, { max: number; windowMs: number }> = {
  '/login':      { max: 10, windowMs: 60_000 },
  '/onboarding': { max: 30, windowMs: 60_000 },
}
const rateLimitStore = new Map<string, { count: number; resetAt: number }>()

function checkRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now()
  if (rateLimitStore.size > 50_000) {
    rateLimitStore.forEach((v, k) => { if (now > v.resetAt) rateLimitStore.delete(k) })
  }
  const entry = rateLimitStore.get(key)
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }
  if (entry.count >= max) return false
  entry.count++
  return true
}

// Empreinte courte (FNV-1a) : la clé d'API brute n'est jamais gardée en mémoire.
function fingerprint(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return (h >>> 0).toString(36)
}

// getcaldra.com passe par Cloudflare avant Vercel : l'IP réelle du visiteur est dans
// cf-connecting-ip (posé par Cloudflare), x-real-ip étant alors celle de Cloudflare.
function clientIp(request: NextRequest): string {
  return request.headers.get('cf-connecting-ip')
    ?? request.headers.get('x-real-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'unknown'
}

const TOO_MANY = { error: 'Trop de requêtes. Réessaie dans une minute.' }

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // Limites de débit sur les routes sensibles
  const limit = RATE_LIMITS[pathname]
  if (limit) {
    const apiKey = pathname === '/api/ingest'
      ? (request.headers.get('x-caldra-key') ?? request.nextUrl.searchParams.get('key'))
      : null
    const who = apiKey ? `k:${fingerprint(apiKey)}` : `ip:${clientIp(request)}`
    if (!checkRateLimit(`${pathname}:${who}`, limit.max, limit.windowMs)) {
      return NextResponse.json(TOO_MANY, { status: 429, headers: { 'Retry-After': '60' } })
    }
  }
  const postLimit = request.method === 'POST' ? POST_LIMITS[pathname] : undefined
  if (postLimit && !checkRateLimit(`post:${pathname}:${clientIp(request)}`, postLimit.max, postLimit.windowMs)) {
    return new NextResponse(TOO_MANY.error, { status: 429, headers: { 'Retry-After': '60', 'Content-Type': 'text/plain; charset=utf-8' } })
  }

  // Toutes les routes /api/ gèrent leur propre auth — jamais de redirection middleware
  if (pathname.startsWith('/api/')) {
    return NextResponse.next()
  }

  // Lien d'email retombé sur l'adresse du site (Site URL de Supabase) au lieu de
  // /auth/callback : on le renvoie vers la route qui ouvre la session.
  const sp = request.nextUrl.searchParams
  if (pathname === '/' && (sp.has('code') || sp.has('token_hash') || sp.has('error_code'))) {
    const callback = request.nextUrl.clone()
    callback.pathname = '/auth/callback'
    return NextResponse.redirect(callback)
  }

  const isPublic = PUBLIC_ROUTES.includes(pathname) || inSection(pathname, PUBLIC_SECTIONS)
  const isApp = inSection(pathname, APP_SECTIONS)

  // Adresse inconnue : réécrite vers un chemin sans page, Next.js répond la page
  // introuvable (app/not-found.tsx) avec le statut 404. Aucun appel à Supabase.
  if (!isPublic && !isApp) {
    return NextResponse.rewrite(new URL('/__introuvable', request.url))
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // NE PAS supprimer cet appel — il rafraîchit la session et met à jour les cookies
  const { data: { user } } = await supabase.auth.getUser()
  const path = request.nextUrl.pathname

  // Page de l'app sans session → login
  if (isApp && !user) {
    const loginUrl = new URL('/login', request.url)
    // Adresse complète, paramètres compris (?preview=1, ?step=platform, ?success=1…)
    loginUrl.searchParams.set('next', path + request.nextUrl.search)
    return NextResponse.redirect(loginUrl)
  }

  // Sur /login ou /signup avec session active : on NE redirige PAS vers le dashboard
  // (ça renvoyait les comptes sans abonnement vers /pricing au lieu d'afficher le
  // formulaire). On laisse la page s'afficher → permet de se connecter à un autre
  // compte. Seule exception : un plan passé en query (clic sur un prix par un user
  // déjà connecté) → checkout direct du bon plan.
  if (!ALPHA_OPEN && (path === '/login' || path === '/signup') && user) {
    const plan = request.nextUrl.searchParams.get('plan')
    if (plan === 'pro' || plan === 'max') {
      return NextResponse.redirect(new URL(`/api/billing/checkout?plan=${plan}`, request.url))
    }
  }

  // ── Gate "essai gated CB" ───────────────────────────────────────────────────
  // User connecté mais sans abonnement actif/en essai → renvoyé au checkout.
  // /billing (page résultat succès/annulé) reste accessible pour ne pas casser
  // le retour de Stripe pendant que le webhook met à jour le statut.
  if (!ALPHA_OPEN && user && isApp && path !== '/billing') {
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('subscription_status')
      .eq('user_id', user.id)
      .maybeSingle()

    const status = profile?.subscription_status
    const entitled = status === 'trialing' || status === 'active' || status === 'past_due'
    if (!entitled && !isVip(user.email)) {
      // Pas de page de billing dédiée : on renvoie vers la page de tarifs existante.
      // Ses boutons Pro/Max portent le plan → un user connecté part droit au checkout
      // du bon plan (cf. raccourci /login|/signup?plan ci-dessus).
      return NextResponse.redirect(new URL('/pricing', request.url))
    }
  }

  return supabaseResponse
}

export const config = {
  // Inclut les routes /api/ pour que le rate limiting s'applique.
  // L'auth guard est court-circuité plus haut pour /api/ (return NextResponse.next()).
  // Les fichiers statiques de public/ (icônes de notification, manifest, service
  // worker, paquet de l'extension Tradovate) sont exclus : Discord, l'OS ou iOS les
  // chargent sans cookie de session. Exclus aussi : les fichiers internes de Next.js
  // (_next) et la mesure d'audience de Vercel (_vercel/insights), envoyée sans session.
  matcher: [
    '/((?!_next|_vercel|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|json|js|txt|xml|woff2?|zip)$).*)',
  ],
}
