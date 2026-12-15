import type { Metadata } from 'next'
import { ContentShell } from '@/components/site/ContentShell'
import { GUIDES, guideDate } from '@/lib/guides'
import { pageMeta } from '@/lib/seo'

export const metadata: Metadata = pageMeta({
  title: 'Guides de discipline en trading · Caldra',
  description: 'Des guides concrets sur la discipline en trading : revenge trading, overtrading, perte du jour. Des exemples chiffrés et des règles à appliquer dès ta prochaine session.',
  path: '/guides',
})

export default function GuidesPage() {
  return (
    <ContentShell
      wide
      crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Guides' }]}
      title="Guides"
      intro="Des guides concrets sur la discipline en trading : des exemples chiffrés et des règles à appliquer dès ta prochaine session."
    >
      <div className="ct-cards">
        {GUIDES.map(g => (
          <a key={g.slug} className="ct-card" href={`/guides/${g.slug}`}>
            <h2>{g.title}</h2>
            <p>{g.description}</p>
            <span className="go">Lire le guide, {g.minutes} minutes</span>
          </a>
        ))}
      </div>
      <p style={{ marginTop: 28 }}>Pour préparer ta session, le <a href="/outils/perte-journaliere">calculateur de perte journalière</a> donne ta marge restante avant la limite du jour. Dernière mise à jour des guides : {guideDate(GUIDES[0].updated)}.</p>
    </ContentShell>
  )
}
