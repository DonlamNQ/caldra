import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo'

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
]

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(path => ({ url: path === '/' ? SITE_URL : `${SITE_URL}${path}` }))
}
