import { createServerClient } from '@supabase/ssr'
import { createClient as createServiceClient, type EmailOtpType } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

// Retour des liens d'email Supabase : confirmation d'inscription, réinitialisation du mot
// de passe, lien magique, changement d'adresse. Trois formes de lien arrivent ici :
//
//  1. ?token_hash=…&type=…  (modèles d'email Caldra, docs/supabase-email-templates.md) :
//     vérifié ici, quel que soit le navigateur qui ouvre le lien.
//  2. ?code=…  (lien {{ .ConfirmationURL }}, flux PKCE) : l'échange exige le vérificateur
//     écrit dans le navigateur de l'inscription. Sur iPhone, Gmail ouvre le lien dans
//     Chrome alors que l'inscription était dans Safari : l'échange échoue. On retrouve
//     alors le compte du code côté serveur et on ouvre SA session, jamais celle d'un autre
//     compte déjà connecté dans ce navigateur (bug du 12/12/2026 : retour sur le dashboard
//     d'un autre compte au lieu de l'onboarding).
//  3. sans paramètre (renvoi d'email, flux implicite) : les jetons sont dans le fragment
//     #access_token, invisible du serveur → page /auth/confirm, qui le lit.

const OTP_TYPES: EmailOtpType[] = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email']

type ServerClient = ReturnType<typeof createServerClient>

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const go = (path: string) => NextResponse.redirect(`${origin}${path}`)

  // Lien refusé par Supabase (expiré ou déjà utilisé) : la page de connexion explique quoi faire.
  const error = searchParams.get('error')
  if (error) {
    const code = searchParams.get('error_code') || error
    return go(`/login?error=${encodeURIComponent(code)}`)
  }

  const type = searchParams.get('type')
  const next = safeNext(searchParams.get('next'))
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          } catch { /* ignoré depuis un Server Component */ }
        },
      },
    }
  )

  // 1. Lien des modèles d'email Caldra.
  const tokenHash = searchParams.get('token_hash')
  if (tokenHash) {
    const otpType: EmailOtpType = OTP_TYPES.includes(type as EmailOtpType) ? (type as EmailOtpType) : 'email'
    const { data, error: otpError } = await supabase.auth.verifyOtp({ type: otpType, token_hash: tokenHash })
    if (otpError || !data.user) {
      return go(otpType === 'recovery' ? '/forgot-password?expired=1' : '/login?error=otp_expired')
    }
    return go(await destination(data.user.id, otpType, next))
  }

  // 3. Flux implicite : le fragment #access_token suit la redirection.
  const code = searchParams.get('code')
  if (!code) {
    return go(`/auth/confirm${type ? `?type=${encodeURIComponent(type)}` : ''}`)
  }

  // 2. Flux PKCE, même navigateur que l'inscription : cas nominal.
  const { data: exchanged, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
  if (!exchangeError && exchanged.user) {
    return go(await destination(exchanged.user.id, type, next))
  }

  // 2 bis. Échange impossible : lien ouvert dans un autre navigateur. L'email est déjà
  // confirmé par Supabase ; on ouvre la session du compte à qui appartient ce code.
  const claimed = await claimCode(code)
  const { data: { user: current } } = await supabase.auth.getUser()
  if (claimed) {
    const kind = claimed.method === 'recovery' ? 'recovery' : type
    if (current?.id === claimed.user_id) return go(await destination(current.id, kind, next))
    if (await openSessionFor(claimed.user_id, supabase)) return go(await destination(claimed.user_id, kind, next))
    return go(kind === 'recovery' ? '/forgot-password?expired=1' : '/login?confirmed=1')
  }

  // Code déjà échangé (page rechargée, double clic) : ce navigateur a déjà la session.
  if (current) return go(await destination(current.id, type, next))
  return go(type === 'recovery' ? '/forgot-password?expired=1' : '/login?confirmed=1')
}

function service() {
  return createServiceClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/** Compte à qui appartient un code PKCE encore valable (consommé : usage unique). */
async function claimCode(code: string): Promise<{ user_id: string; method: string } | null> {
  try {
    const { data, error } = await service().rpc('caldra_claim_auth_code', { p_code: code })
    const row = Array.isArray(data) ? data[0] : null
    return !error && row?.user_id ? row : null
  } catch {
    return null
  }
}

/** Ouvre la session d'un compte confirmé dans ce navigateur (lien magique généré côté serveur). */
async function openSessionFor(userId: string, supabase: ServerClient): Promise<boolean> {
  try {
    const admin = service()
    const { data: found } = await admin.auth.admin.getUserById(userId)
    const email = found?.user?.email
    if (!email || !found.user.email_confirmed_at) return false
    const { data: link, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
    const tokenHash = link?.properties?.hashed_token
    if (error || !tokenHash) return false
    const { data: session, error: otpError } = await supabase.auth.verifyOtp({ type: 'email', token_hash: tokenHash })
    return !otpError && session.user?.id === userId
  } catch {
    return false
  }
}

/** Réinitialisation → nouveau mot de passe ; sinon onboarding tant qu'aucune règle n'existe. */
async function destination(userId: string, type: string | null, next: string | null): Promise<string> {
  if (type === 'recovery') return '/reset-password'
  if (next) return next
  try {
    const { data } = await service().from('trading_rules').select('user_id').eq('user_id', userId).maybeSingle()
    return data ? '/dashboard' : '/onboarding'
  } catch {
    return '/onboarding'
  }
}

/** Chemin interne uniquement (pas de redirection vers un autre site). */
function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null
  if (next.startsWith('/login') || next.startsWith('/auth/')) return null
  return next
}
