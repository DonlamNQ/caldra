/** Guides publics (/guides) : liste affichée sur l'index, le sitemap et les fiches. */
export type Guide = {
  slug: string
  title: string
  description: string
  published: string
  updated: string
  minutes: number
}

export const GUIDES: Guide[] = [
  {
    slug: 'revenge-trading',
    title: 'Revenge trading : le reconnaître et l’arrêter pendant la session',
    description: 'Le revenge trading en chiffres : un exemple qui passe de −1 % à −5,2 % en 11 minutes, les 5 signes à surveiller et 6 règles pour l’arrêter avant la limite du jour.',
    published: '2026-12-15',
    updated: '2026-12-15',
    minutes: 7,
  },
]

export const guideBySlug = (slug: string) => GUIDES.find(g => g.slug === slug)

/** Date d'un guide en toutes lettres : « 15 décembre 2026 ». */
export const guideDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })
