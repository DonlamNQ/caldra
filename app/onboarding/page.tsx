import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { ALPHA_OPEN, isMaxPlan, isVip } from '@/lib/plans'
import OnboardingWizard from './OnboardingWizard'

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ preview?: string; step?: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login?next=/onboarding')

  const service = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const sp = await searchParams
  const preview = !!sp.preview
  // step=platform : retour depuis une page de connexion ouverte à la dernière étape. Les
  // règles existent déjà, on reprend sur cette étape au lieu de renvoyer au dashboard.
  let hasRules = false
  if (!preview) {
    const { data: rules } = await service
      .from('trading_rules')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle()

    hasRules = !!rules
    if (hasRules && sp.step !== 'platform') redirect('/dashboard')
  }
  const resume = sp.step === 'platform' && (preview || hasRules)

  // Plan : même règle que le dashboard (VIP = Max). Sert à proposer le suivi prop firm.
  const { data: profile } = await service.from('user_profiles').select('plan').eq('user_id', user.id).single()
  let plan = isVip(user.email) ? 'max' : (profile?.plan ?? 'free')

  // Phase alpha : tout nouveau compte a le produit complet (plan Max). L'inscription se
  // fait côté navigateur depuis la page /signup, ce passage obligé applique donc la règle.
  if (ALPHA_OPEN && !preview && !isMaxPlan(plan)) {
    const { error } = await service.from('user_profiles').upsert({ user_id: user.id, plan: 'max' }, { onConflict: 'user_id' })
    if (!error) plan = 'max'
  }

  // Prénom saisi à l'inscription uniquement (pas de repli sur l'email, souvent peu lisible).
  const raw = String(user.user_metadata?.first_name ?? '').trim()
  const firstName = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : ''

  return <OnboardingWizard userName={firstName} isMax={isMaxPlan(plan)} preview={preview} resume={resume} />
}
