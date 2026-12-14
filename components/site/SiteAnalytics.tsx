'use client'

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next'

// Mesure d'audience sans cookie (Vercel Web Analytics, décrite sur /cookies et
// /confidentialite). N'envoie que le chemin de la page et les paramètres utm_* :
// jamais les autres paramètres ni le fragment, qui peuvent contenir un code ou un
// jeton de connexion. Les pages /auth/ ne sont pas comptées.
function clean(event: BeforeSendEvent): BeforeSendEvent | null {
  try {
    const u = new URL(event.url)
    if (u.pathname.startsWith('/auth/')) return null
    const keep = new URLSearchParams()
    u.searchParams.forEach((v, k) => { if (k.startsWith('utm_')) keep.set(k, v) })
    const q = keep.toString()
    return { ...event, url: `${u.origin}${u.pathname}${q ? `?${q}` : ''}` }
  } catch {
    return null
  }
}

export default function SiteAnalytics() {
  return <Analytics beforeSend={clean} />
}
