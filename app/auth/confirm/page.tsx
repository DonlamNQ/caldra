'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { AuthShell } from '@/components/site/SiteKit'

// Liens d'email au flux implicite (email de confirmation RENVOYÉ depuis la page de
// connexion) : Supabase place la session dans le fragment de l'adresse (#access_token=…),
// que seul le navigateur voit. /auth/callback redirige ici, le fragment suit la redirection.
export default function AuthConfirmPage() {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000)
    ;(async () => {
      const hash = new URLSearchParams(window.location.hash.slice(1))
      const type = hash.get('type') ?? new URLSearchParams(window.location.search).get('type')
      const recovery = type === 'recovery'

      const errCode = hash.get('error_code') || hash.get('error')
      if (errCode) { window.location.replace(`/login?error=${encodeURIComponent(errCode)}`); return }

      const access_token = hash.get('access_token')
      const refresh_token = hash.get('refresh_token')
      if (!access_token || !refresh_token) {
        window.location.replace(recovery ? '/forgot-password?expired=1' : '/login?confirmed=1')
        return
      }

      const { error } = await createClient().auth.setSession({ access_token, refresh_token })
      if (error) { window.location.replace(recovery ? '/forgot-password?expired=1' : '/login?confirmed=1'); return }
      // /onboarding renvoie lui-même au dashboard si les règles existent déjà.
      window.location.replace(recovery ? '/reset-password' : '/onboarding')
    })()
    return () => clearTimeout(t)
  }, [])

  return (
    <AuthShell aside={{ title: <>Ton adresse est confirmée, <em>on prépare ton espace.</em></>, text: 'Quelques secondes, le temps d’ouvrir ta session.' }}>
      <h2 className="am-h">Connexion en cours…</h2>
      <p className="am-sub">
        {slow
          ? <>C’est plus long que prévu. <a href="/login" style={{ color: '#fff' }}>Se connecter avec son mot de passe</a></>
          : 'Ouverture de ta session Caldra.'}
      </p>
    </AuthShell>
  )
}
