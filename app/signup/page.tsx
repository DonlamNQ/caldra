import type { Metadata } from 'next'
import SignupForm from './SignupForm'
import { ALPHA_OPEN } from '@/lib/plans'
import { pageMeta } from '@/lib/seo'

export const metadata: Metadata = pageMeta({
  title: 'Créer un compte Caldra',
  description: ALPHA_OPEN
    ? 'Crée ton compte Caldra en trois champs : gratuit pendant la phase de test, sans carte bancaire. Connexion en lecture seule à cTrader, MT5, IBKR ou Tradovate.'
    : 'Crée ton compte Caldra et démarre ton essai gratuit de 7 jours. Connexion en lecture seule à cTrader, MT5, IBKR ou Tradovate.',
  path: '/signup',
})

// ALPHA_OPEN est lu ici, côté serveur, pour ne pas embarquer lib/plans.ts
// (liste VIP comprise) dans le JavaScript envoyé au navigateur.
export default function SignupPage() {
  return <SignupForm alpha={ALPHA_OPEN} />
}
