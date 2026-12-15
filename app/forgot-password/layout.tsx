import type { Metadata } from 'next'

// Page sans intérêt dans un moteur de recherche : titre d'onglet seulement.
export const metadata: Metadata = {
  title: 'Mot de passe oublié · Caldra',
  robots: { index: false, follow: false },
}

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return children
}
