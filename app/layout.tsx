import type { Metadata, Viewport } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'

export const metadata: Metadata = {
  title: "Caldra — Tu ne vois pas quand tu dérailles. Lui si.",
  description: "Caldra détecte tes comportements dangereux en temps réel — avant que le tilt, le revenge trading ou une décision émotionnelle ne détruise ta session.",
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
    url: 'https://getcaldra.com',
    title: 'Caldra — Monitoring comportemental pour traders',
    description: 'Caldra détecte en temps réel le revenge trading, l\'overtrading, les re-entrées impulsives et le tilt — avant que ça coûte.',
    siteName: 'Caldra',
    images: [{ url: 'https://getcaldra.com/og.png', width: 1200, height: 630, alt: 'Caldra — Session Monitor' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Caldra — Monitoring comportemental pour traders',
    description: 'Caldra détecte en temps réel le revenge trading, le tilt, l\'overtrading — avant que ça coûte.',
    images: ['https://getcaldra.com/og.png'],
  },
  keywords: ['trading', 'discipline trading', 'revenge trading', 'tilt trading', 'monitoring trader', 'caldra', 'session trading'],
}

export const viewport: Viewport = {
  themeColor: '#06060c',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        {/* Patte produit : Space Grotesk (titres/display) + Inter (corps). Chargées
            via Google Fonts, référencées par nom de famille dans les stacks de
            l'intérieur. GeistMono reste la mono tabulaire des chiffres (Lucid). */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body style={{ background: '#08080d', margin: 0 }}>{children}</body>
    </html>
  )
}
