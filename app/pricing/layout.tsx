import type { Metadata } from 'next'
import { pageMeta } from '@/lib/seo'
import { ALPHA_OPEN } from '@/lib/plans'

// La page Tarifs est un composant client : ses métadonnées vivent ici.
export const metadata: Metadata = pageMeta({
  title: 'Tarifs Caldra : Pro 19 €, Max 29 € par mois',
  description: 'Pro à 19 € par mois : 14 détecteurs, alertes en direct et journal automatique. Max à 29 € : 23 détecteurs, mode prop firm et débriefs IA. '
    + (ALPHA_OPEN ? 'Gratuit pendant la phase de test, sans carte.' : 'Essai gratuit de 7 jours, sans engagement.'),
  path: '/pricing',
})

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children
}
