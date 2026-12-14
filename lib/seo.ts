import type { Metadata } from 'next'

/** Adresse canonique du site public (le domaine nu redirige vers www). */
export const SITE_URL = 'https://www.getcaldra.com'

/** Image de partage, générée par `node scripts/gen-og-image.mjs` (public/og.png). */
export const OG_IMAGE = {
  url: '/og.png',
  width: 1200,
  height: 630,
  alt: 'Caldra t’arrête pendant le trade, pas le lendemain.',
}

export const HOME_TITLE = 'Caldra : journal de trading et alertes de discipline en direct'
export const HOME_DESCRIPTION = 'Caldra suit chaque trade sur cTrader, MT5, IBKR et Tradovate et t’alerte en direct : revenge trading, overtrading, perte du jour. Journal tenu tout seul.'

/**
 * Métadonnées d'une page publique : titre, description, adresse canonique et
 * aperçu de partage. Les chemins sont relatifs : `metadataBase` (app/layout.tsx)
 * les complète avec SITE_URL. L'adresse canonique se pose page par page, jamais
 * dans le layout racine (toutes les pages en hériteraient).
 */
export function pageMeta({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'fr_FR',
      siteName: 'Caldra',
      url: path,
      title,
      description,
      images: [OG_IMAGE],
    },
    twitter: { card: 'summary_large_image', title, description, images: [OG_IMAGE.url] },
  }
}
