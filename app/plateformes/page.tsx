import type { Metadata } from 'next'
import { ContentShell, JsonLd } from '@/components/site/ContentShell'
import { PLATFORMS } from '@/lib/platforms'
import { pageMeta, SITE_URL } from '@/lib/seo'

export const metadata: Metadata = pageMeta({
  title: 'Plateformes compatibles avec Caldra : MT5, cTrader, IBKR, Tradovate',
  description: 'Caldra se connecte en lecture seule à MetaTrader 5, cTrader, Interactive Brokers et Tradovate. Ce que Caldra lit sur chacune, et comment la relier en quelques minutes.',
  path: '/plateformes',
})

export default function PlateformesPage() {
  return (
    <ContentShell
      wide
      crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Plateformes' }]}
      title="Les plateformes compatibles"
      intro="Caldra se connecte en lecture seule à quatre plateformes. Choisis la tienne pour voir ce que Caldra lit, comment la relier et ce qui est détecté."
    >
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: 'Plateformes', item: `${SITE_URL}/plateformes` },
        ],
      }} />
      <div className="ct-cards two">
        {PLATFORMS.map(p => (
          <a key={p.slug} className="ct-card" href={`/plateformes/${p.slug}`}>
            <h2>{p.name}</h2>
            <p>{p.intro}</p>
            <span className="go">Voir la page {p.name}</span>
          </a>
        ))}
      </div>
    </ContentShell>
  )
}
