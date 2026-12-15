import type { Metadata } from 'next'

// Page ouverte depuis l'email de réinitialisation : jamais indexée.
export const metadata: Metadata = {
  title: 'Nouveau mot de passe · Caldra',
  robots: { index: false, follow: false },
}

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children
}
