import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { isMaxPlan, isVip } from '@/lib/plans'
import OnboardingWizard from './OnboardingWizard'

export default async function OnboardingPage({ searchParams }: { searchParams: { preview?: string } }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login?next=/onboarding')

  const service = createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const preview = !!searchParams.preview
  if (!preview) {
    const { data: rules } = await service
      .from('trading_rules')
      .select('user_id')
      .eq('user_id', user.id)
      .single()

    if (rules) redirect('/dashboard')
  }

  // Plan : même règle que le dashboard (VIP = Max). Sert à proposer le suivi prop firm.
  const { data: profile } = await service.from('user_profiles').select('plan').eq('user_id', user.id).single()
  const plan = isVip(user.email) ? 'max' : (profile?.plan ?? 'free')

  // Prénom saisi à l'inscription uniquement (pas de repli sur l'email, souvent peu lisible).
  const raw = String(user.user_metadata?.first_name ?? '').trim()
  const firstName = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : ''

  return <OnboardingWizard userName={firstName} isMax={isMaxPlan(plan)} preview={preview} />
}
