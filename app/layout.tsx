import type { Metadata, Viewport } from 'next'
import { GeistSans } from 'geist/font/sans'
import { HOME_DESCRIPTION, OG_IMAGE, SITE_URL } from '@/lib/seo'
import SiteAnalytics from '@/components/site/SiteAnalytics'

// Valeurs par défaut (pages de l'app). Les pages publiques posent leur titre,
// leur description et leur adresse canonique avec pageMeta() (lib/seo.ts). Le
// titre et la description de partage ne sont pas fixés ici : chaque page reprend
// les siens, sinon toutes les pages partageraient ceux de l'accueil.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Caldra',
  description: HOME_DESCRIPTION,
  applicationName: 'Caldra',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Caldra',
  },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/icon-192.png',
  },
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    siteName: 'Caldra',
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    images: [OG_IMAGE.url],
  },
}

export const viewport: Viewport = {
  themeColor: '#050505',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={GeistSans.variable} style={{ overscrollBehaviorY: 'none' }}>
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        {/* Aucune police externe : Geist est servie par l'app elle-même (pas d'appel
            à Google Fonts, donc pas de transfert d'adresse IP vers Google). */}
      </head>
      <body style={{ background: '#050505', margin: 0, overscrollBehaviorY: 'none' }}>
        {children}
        {/* Mesure d'audience sans cookie, en production seulement : en développement le
            paquet chargerait un script externe, refusé par la politique de sécurité. */}
        {process.env.NODE_ENV === 'production' && <SiteAnalytics />}
      </body>
    </html>
  )
}
