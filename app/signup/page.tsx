import SignupForm from './SignupForm'
import { ALPHA_OPEN } from '@/lib/plans'

// ALPHA_OPEN est lu ici, côté serveur, pour ne pas embarquer lib/plans.ts
// (liste VIP comprise) dans le JavaScript envoyé au navigateur.
export default function SignupPage() {
  return <SignupForm alpha={ALPHA_OPEN} />
}
