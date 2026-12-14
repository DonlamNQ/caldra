import type { Metadata } from 'next'
import { pageMeta } from '@/lib/seo'

// La page Support est un composant client : ses métadonnées vivent ici.
export const metadata: Metadata = pageMeta({
  title: 'Contacter le support Caldra',
  description: 'Une question sur Caldra, la connexion de ta plateforme ou ton abonnement ? Écris au support : réponse par email sous 24 h ouvrées.',
  path: '/support',
})

export default function SupportLayout({ children }: { children: React.ReactNode }) {
  return children
}
