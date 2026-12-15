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
  {
    slug: 'overtrading',
    title: 'Overtrading : repérer les trades en trop et fixer ta limite par jour',
    description: 'L’overtrading en chiffres : 3 trades du plan qui gagnent 180 €, 6 trades en trop qui en perdent 430 €, les signes à repérer et comment fixer ta limite.',
    published: '2026-12-15',
    updated: '2026-12-15',
    minutes: 9,
  },
  {
    slug: 'perte-journaliere-prop-firm',
    title: 'Perte journalière en prop firm : comment elle se calcule et comment la tenir',
    description: 'La perte journalière en prop firm : 3 façons de la calculer, un exemple où la limite tombe avec un trade encore ouvert, et 6 règles pour la tenir jusqu’au soir.',
    published: '2026-12-15',
    updated: '2026-12-15',
    minutes: 9,
  },
  {
    slug: 'journal-de-trading-automatique',
    title: 'Journal de trading automatique : ce qu’il enregistre et les chiffres à suivre',
    description: 'Un journal de trading automatique note chaque trade sans saisie. Les 7 chiffres à suivre, calculés sur un exemple de 10 trades, et ce qu’il te reste à écrire.',
    published: '2026-12-15',
    updated: '2026-12-15',
    minutes: 9,
  },
  {
    slug: 'tilt-trading',
    title: 'Tilt en trading : le repérer dans tes chiffres et couper la session à temps',
    description: 'Le tilt en trading se voit dans tes chiffres : un exemple de 5 trades en 28 minutes, les 6 signes à suivre et un plan d’arrêt à écrire avant la séance.',
    published: '2026-12-15',
    updated: '2026-12-15',
    minutes: 8,
  },
]

export const guideBySlug = (slug: string) => GUIDES.find(g => g.slug === slug)

/** Date d'un guide en toutes lettres : « 15 décembre 2026 ». */
export const guideDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })
