import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo'
import { PLATFORMS } from '@/lib/platforms'
import { GUIDES } from '@/lib/guides'

// Pages publiques indexables (servi en /sitemap.xml, annoncé dans public/robots.txt).
// L'app (tableau de bord, onboarding, connexions) reste hors index.
const PAGES = [
  '/',
  '/pricing',
  '/signup',
  '/support',
  '/resiliation',
  '/mentions-legales',
  '/cgu',
  '/cgv',
  '/confidentialite',
  '/cookies',
  '/plateformes',
  ...PLATFORMS.map(p => `/plateformes/${p.slug}`),
  '/outils',
  '/outils/perte-journaliere',
  '/guides',
  ...GUIDES.map(g => `/guides/${g.slug}`),
]

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(path => ({ url: path === '/' ? SITE_URL : `${SITE_URL}${path}` }))
}
