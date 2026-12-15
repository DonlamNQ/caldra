import type { Metadata } from 'next'
import { ContentShell } from '@/components/site/ContentShell'
import { pageMeta } from '@/lib/seo'

export const metadata: Metadata = pageMeta({
  title: 'Outils gratuits pour traders · Caldra',
  description: 'Des calculateurs gratuits pour tenir tes règles de trading : perte journalière, marge restante avant la limite d’une prop firm, nombre de pertes possibles.',
  path: '/outils',
})

export default function OutilsPage() {
  return (
    <ContentShell
      wide
      crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Outils' }]}
      title="Outils gratuits"
      intro="Des calculs simples pour préparer ta session. Ils tournent dans ton navigateur, sans compte."
    >
      <div className="ct-cards">
        <a className="ct-card" href="/outils/perte-journaliere">
          <h2>Calculateur de perte journalière</h2>
          <p>Ta marge restante avant la limite du jour et le nombre de pertes possibles à ton risque maximum.</p>
          <span className="go">Ouvrir le calculateur</span>
        </a>
      </div>
    </ContentShell>
  )
}
