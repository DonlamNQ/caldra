// Identité légale de Caldra : source unique pour les pages légales (mentions,
// CGU, CGV, confidentialité, cookies), les emails contractuels et le pied de page.
// Toute information manquante vaut null : la page affiche alors une formule
// neutre, jamais un texte « à compléter ». Voir docs/conformite/README.md.

export const LEGAL = {
  brand: 'Caldra',
  site: 'https://getcaldra.com',
  publisher: 'Alhamdou Koné',
  status: 'entrepreneur individuel (micro-entreprise)',
  siren: '107 165 649',
  // Numéro d'immatriculation au RCS (activité commerciale) ou au registre national
  // des entreprises, à ajouter dès qu'il est connu, ex. 'RCS Paris 107 165 649'.
  registration: null as string | null,
  address: '47 rue Vivienne, 75002 Paris, France',
  email: 'contact@getcaldra.com',
  // Téléphone de l'éditeur (obligatoire, loi pour la confiance dans l'économie
  // numérique, art. 6 III). Un numéro professionnel ou virtuel suffit.
  phone: null as string | null,
  vat: 'TVA non applicable, article 293 B du Code général des impôts',
  director: 'Alhamdou Koné',

  host: {
    name: 'Vercel Inc.',
    address: '440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis',
    contact: 'https://vercel.com/contact',
  },
  dataHost: {
    name: 'Supabase Inc.',
    address: '970 Toa Payoh North #07-04, Singapour 318992',
    location: 'Union européenne (Francfort, Allemagne), sur l’infrastructure d’Amazon Web Services',
  },
  // Serveur qui lit les comptes MT5, cTrader et Tradovate (worker/). À compléter
  // avec le fournisseur et le pays du VPS pour la politique de confidentialité.
  workerHost: { name: 'Contabo GmbH' as string | null, country: 'Union européenne' as string | null },

  // Médiateur de la consommation (art. L612-1 du Code de la consommation) :
  // obligatoire. Renseigner nom, adresse et site dès l'adhésion.
  mediator: null as null | { name: string; address: string; url: string },

  // Version des CGU, CGV et de la politique de confidentialité. À changer à chaque
  // modification importante : l'acceptation enregistrée à l'inscription la cite.
  termsVersion: '2026-12-13',
  updatedLabel: '13 décembre 2026',
} as const

export const PLAN_PRICES = {
  pro: { name: 'Pro', monthly: 19 },
  max: { name: 'Max', monthly: 29 },
} as const

export const TRIAL_DAYS = 7

/** « 19 € » ou « 14,25 € » (espace insécable avant le symbole). */
export function euros(v: number): string {
  const s = Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',')
  return `${s} €`
}
