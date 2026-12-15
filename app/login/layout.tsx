import type { Metadata } from 'next'
import { pageMeta } from '@/lib/seo'

// La page de connexion est un composant client : ses métadonnées vivent ici.
export const metadata: Metadata = pageMeta({
  title: 'Connexion à Caldra',
  description: 'Connecte-toi à Caldra pour suivre ta session de trading en direct : score de discipline, alertes et journal.',
  path: '/login',
})

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children
}
