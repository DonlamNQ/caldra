import type { Metadata } from 'next'
import { LegalShell } from '@/components/site/LegalShell'
import { LEGAL } from '@/lib/legal'
import ResiliationFlow from './ResiliationFlow'

export const metadata: Metadata = {
  title: 'Résilier votre contrat · Caldra',
  description: 'Résilier un abonnement Caldra en ligne, avec ou sans connexion.',
}

export default function Resiliation() {
  return (
    <LegalShell
      kicker="Abonnement"
      title="Résilier votre contrat"
      updated={LEGAL.updatedLabel}
      intro="Résiliation de ton abonnement Caldra en ligne, gratuitement, à tout moment. Elle prend effet à la fin de la période déjà payée, ou de l’essai gratuit, sans autre prélèvement. Une confirmation écrite t’est envoyée par email."
    >
      <ResiliationFlow />
    </LegalShell>
  )
}
