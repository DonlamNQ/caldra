export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSessionClient } from '@/lib/supabase/server'
import { createClient } from '@supabase/supabase-js'
import { TV_INGEST_LABEL, isTvEnv, type TvEnv } from '@/lib/tradovateMcp'

const service = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

// Coupe la connexion directe (un environnement ou les deux) : jetons et clé d'ingest
// supprimés, le worker s'arrête au prochain passage. L'autorisation reste visible côté
// NinjaTrader (Classic Web Trader → Application Settings → App Permissions) où le trader
// peut aussi la retirer.
export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin')
  if (origin && origin !== req.nextUrl.origin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = await createSessionClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Ta session a expiré. Reconnecte-toi à Caldra.' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const envs: TvEnv[] = isTvEnv(body?.env) ? [body.env] : ['demo', 'live']

  const db = service()
  await Promise.all(envs.flatMap(env => [
    db.from('tradovate_mcp_connections').delete().eq('user_id', user.id).eq('environment', env),
    db.from('api_keys').delete().eq('user_id', user.id).eq('label', TV_INGEST_LABEL(env)),
  ]))
  return NextResponse.json({ success: true })
}
