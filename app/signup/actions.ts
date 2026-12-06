'use server'

import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { ALPHA_OPEN } from '@/lib/plans'
import { redirect } from 'next/navigation'

export async function signupAction(
  formData: FormData
): Promise<{ error: string; confirm?: boolean } | void> {
  const email    = formData.get('email')    as string
  const password = formData.get('password') as string

  if (!email || !password) {
    return { error: 'Email et mot de passe requis' }
  }
  if (password.length < 8) {
    return { error: 'Le mot de passe doit contenir au moins 8 caractères' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/auth/callback`,
    },
  })

  if (error) return { error: error.message }

  // Phase alpha : accès libre, sans paiement. Le trigger a créé la ligne user_profiles ;
  // on la passe en plan Max pour que le testeur ait tout le produit. Best effort.
  if (ALPHA_OPEN && data.user) {
    try {
      const service = createServiceClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      await service.from('user_profiles').upsert(
        { user_id: data.user.id, plan: 'max' },
        { onConflict: 'user_id' }
      )
    } catch { /* best effort — ne bloque pas l'inscription */ }
  }

  // Session immédiate (email confirm désactivé) → onboarding direct
  if (data.session) {
    redirect('/onboarding')
  }

  // Email de confirmation envoyé
  return { confirm: true, error: '' }
}
