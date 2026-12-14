import type { Metadata } from 'next'
import HomeClient from './HomeClient'
import { pageMeta, SITE_URL, HOME_TITLE, HOME_DESCRIPTION } from '@/lib/seo'

// La landing elle-même est un composant client (animations) : cette page serveur
// porte ses métadonnées, son adresse canonique et ses données structurées.
export const metadata: Metadata = pageMeta({ title: HOME_TITLE, description: HOME_DESCRIPTION, path: '/' })

// Données structurées (schema.org) : l'éditeur et l'application avec ses deux offres.
const LD = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Caldra',
    url: SITE_URL,
    logo: `${SITE_URL}/icon-512.png`,
    email: 'contact@getcaldra.com',
  },
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Caldra',
    url: SITE_URL,
    description: HOME_DESCRIPTION,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    inLanguage: 'fr',
    offers: [
      { '@type': 'Offer', name: 'Pro', price: '19', priceCurrency: 'EUR', url: `${SITE_URL}/pricing` },
      { '@type': 'Offer', name: 'Max', price: '29', priceCurrency: 'EUR', url: `${SITE_URL}/pricing` },
    ],
  },
]

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LD).replace(/</g, '\\u003c') }} />
      <HomeClient />
    </>
  )
}
