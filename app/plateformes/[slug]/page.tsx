import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ContentShell, JsonLd } from '@/components/site/ContentShell'
import { PLATFORMS, KEY_ALERTS, platformBySlug } from '@/lib/platforms'
import { pageMeta, SITE_URL } from '@/lib/seo'

// Quatre pages générées à la compilation ; toute autre adresse répond 404.
export const dynamicParams = false
export function generateStaticParams() {
  return PLATFORMS.map(p => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = platformBySlug((await params).slug)
  if (!p) return {}
  return pageMeta({ title: p.title, description: p.description, path: `/plateformes/${p.slug}` })
}

export default async function PlateformePage({ params }: { params: Promise<{ slug: string }> }) {
  const p = platformBySlug((await params).slug)
  if (!p) notFound()
  const others = PLATFORMS.filter(o => o.slug !== p.slug)
  return (
    <ContentShell
      crumbs={[{ href: '/', label: 'Accueil' }, { href: '/plateformes', label: 'Plateformes' }, { label: p.name }]}
      title={`Caldra pour ${p.name}`}
      intro={p.intro}
    >
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE_URL },
              { '@type': 'ListItem', position: 2, name: 'Plateformes', item: `${SITE_URL}/plateformes` },
              { '@type': 'ListItem', position: 3, name: p.name, item: `${SITE_URL}/plateformes/${p.slug}` },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: p.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
        ],
      }} />

      <h2>Ce que Caldra lit</h2>
      <ul>{p.reads.map(r => <li key={r}>{r}</li>)}</ul>
      <p>{p.timing}</p>
      {p.limit && <div className="ct-box"><p>{p.limit}</p></div>}

      <h2>Se connecter en trois étapes</h2>
      <ol>{p.steps.map(s => <li key={s}>{s}</li>)}</ol>
      {p.propfirm && (
        <div className="ct-box">
          <h3>Compte de prop firm</h3>
          <p>{p.propfirm}</p>
        </div>
      )}

      <h2>Ce que Caldra détecte</h2>
      <p>Chaque trade passe par 23 détecteurs de comportement, réglés sur tes propres limites. Les plus fréquents :</p>
      <ul>{KEY_ALERTS.map(a => <li key={a.name}><b>{a.name}</b> : {a.text}</li>)}</ul>
      <p>Chaque alerte retire des points à ton score de session, noté sur 100 : 3 au niveau 1, 8 au niveau 2, 18 au niveau 3. Elle arrive en notification sur ton téléphone et ton ordinateur, et reste dans ton journal. La liste complète est sur la <a href="/#detecteurs">page d’accueil</a>.</p>

      <h2>Questions fréquentes</h2>
      <div className="ct-faq">
        {p.faq.map(f => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>

      <h2>Les autres plateformes</h2>
      <p>{others.map((o, i) => (
        <span key={o.slug}>{i > 0 && (i === others.length - 1 ? ' et ' : ', ')}<a href={`/plateformes/${o.slug}`}>{o.name}</a></span>
      ))}.</p>
    </ContentShell>
  )
}
