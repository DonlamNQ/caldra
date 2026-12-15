import type { Metadata } from 'next'
import { ContentShell, JsonLd } from '@/components/site/ContentShell'
import { guideBySlug, guideDate } from '@/lib/guides'
import { pageMeta, SITE_URL, OG_IMAGE } from '@/lib/seo'

const GUIDE = guideBySlug('overtrading')!
const PATH = `/guides/${GUIDE.slug}`

export const metadata: Metadata = (() => {
  const base = pageMeta({ title: 'Overtrading : repérer les trades en trop · Caldra', description: GUIDE.description, path: PATH })
  return {
    ...base,
    openGraph: { ...base.openGraph, type: 'article', publishedTime: GUIDE.published, modifiedTime: GUIDE.updated },
  }
})()

const FAQ = [
  {
    q: 'Combien de trades par jour, c’est trop ?',
    a: 'Ça dépend de ton plan, pas d’un chiffre fixe. Compte combien de fois tes setups se présentent sur une journée chargée et ajoute un trade. Au-delà, chaque entrée doit correspondre à un setup de ta liste, sinon elle ne se prend pas.',
  },
  {
    q: 'Un scalper peut-il faire de l’overtrading ?',
    a: 'Oui. 30 trades par jour peuvent faire partie d’un plan de scalping. L’overtrading commence quand les entrées sortent de ce plan : plus de trades que prévu, des écarts qui se resserrent après une perte, des heures ou des actifs que le plan ne prévoit pas.',
  },
  {
    q: 'Faut-il aussi s’arrêter après une bonne journée ?',
    a: 'Oui, quand les setups du jour sont passés. Dans l’exemple de ce guide, les trades en trop commencent après une matinée à +180 €. Sur le plan Max, l’alerte « Objectif du jour atteint » te prévient quand tu continues à trader après ton objectif de gain, fixé en euros.',
  },
]

export default function OvertradingGuide() {
  return (
    <ContentShell
      crumbs={[{ href: '/', label: 'Accueil' }, { href: '/guides', label: 'Guides' }, { label: 'Overtrading' }]}
      title={GUIDE.title}
      meta={<>Mis à jour le <time dateTime={GUIDE.updated}>{guideDate(GUIDE.updated)}</time>, {GUIDE.minutes} minutes de lecture</>}
      intro="L’overtrading, c’est prendre plus de trades que ton plan n’en prévoit : des entrées sans signal, prises par ennui, pour te refaire ou pour ne pas rater un mouvement. Ce guide montre ce que coûtent ces trades en trop sur une journée type, comment les repérer dans ton historique et comment fixer une limite de trades qui tient pendant la session."
    >
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Article',
            headline: GUIDE.title,
            description: GUIDE.description,
            datePublished: GUIDE.published,
            dateModified: GUIDE.updated,
            inLanguage: 'fr-FR',
            mainEntityOfPage: `${SITE_URL}${PATH}`,
            image: `${SITE_URL}${OG_IMAGE.url}`,
            author: { '@type': 'Organization', name: 'Caldra', url: SITE_URL },
            publisher: { '@type': 'Organization', name: 'Caldra', url: SITE_URL },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE_URL },
              { '@type': 'ListItem', position: 2, name: 'Guides', item: `${SITE_URL}/guides` },
              { '@type': 'ListItem', position: 3, name: 'Overtrading', item: `${SITE_URL}${PATH}` },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
        ],
      }} />

      <h2>Ce qu’est l’overtrading</h2>
      <p>Il n’y a pas de nombre de trades universel au-delà duquel on trade trop. Un scalper dont le plan prévoit 25 trades par jour ne fait pas d’overtrading à 25 trades. Un trader qui attend un ou deux setups par jour en fait dès le cinquième. La référence, c’est ton plan : tes setups, tes horaires et tes instruments.</p>
      <p>L’overtrading prend trois formes, qui arrivent souvent ensemble :</p>
      <ul>
        <li><b>trop de trades</b> : le nombre d’entrées dépasse ce que tes setups produisent sur une journée normale ;</li>
        <li><b>trop vite</b> : l’écart entre deux entrées se réduit, souvent juste après une perte ;</li>
        <li><b>hors du plan</b> : en dehors de tes horaires, sur un actif que tu ne trades pas d’habitude, ou dans un marché sans setup, comme à la pause de midi.</li>
      </ul>
      <p>Les trois ont la même origine : le trade sert à autre chose qu’à suivre ton plan. À t’occuper, à récupérer la perte précédente, ou à ne pas laisser passer un mouvement que tu regardes depuis une heure.</p>

      <h2>Un exemple en chiffres</h2>
      <p>Prenons un compte de 10 000 € avec un plan simple : 1 % de risque par trade, soit 100 €, des setups qui se présentent en général trois fois par jour, et une limite de 5 trades par jour. La fenêtre de session va de 9 h 30 à 16 h. Tous les trades sont pris sur le même indice, à la même taille.</p>
      <div className="ct-scroll">
        <table className="ct-table">
          <thead>
            <tr><th>Heure</th><th>Trade</th><th className="n">Résultat</th><th className="n">P&amp;L du jour</th></tr>
          </thead>
          <tbody>
            <tr><td>9 h 35</td><td>Setup du plan, objectif atteint</td><td className="n">+150 €</td><td className="n">+150 €</td></tr>
            <tr><td>10 h 20</td><td>Setup du plan, stop touché</td><td className="n">−100 €</td><td className="n">+50 €</td></tr>
            <tr><td>11 h 05</td><td>Setup du plan, objectif atteint</td><td className="n">+130 €</td><td className="n">+180 €</td></tr>
            <tr><td>13 h 40</td><td>Marché calme, entrée sans signal</td><td className="n">−100 €</td><td className="n">+80 €</td></tr>
            <tr><td>14 h 00</td><td>Pour compenser le trade de 13 h 40</td><td className="n">−100 €</td><td className="n">−20 €</td></tr>
            <tr><td>14 h 12</td><td>Petite cassure, sans attendre la clôture de la bougie</td><td className="n">−80 €</td><td className="n">−100 €</td></tr>
            <tr><td>14 h 18</td><td>Gain rapide, sorti avant l’objectif</td><td className="n">+40 €</td><td className="n">−60 €</td></tr>
            <tr><td>14 h 21</td><td>Entrée dans le sens du dernier gain</td><td className="n">−100 €</td><td className="n">−160 €</td></tr>
            <tr><td>14 h 23</td><td>Pour « finir la journée à zéro »</td><td className="n">−90 €</td><td className="n">−250 €</td></tr>
          </tbody>
        </table>
      </div>
      <p>À 11 h 05, les trois setups du jour sont passés et la journée est à +180 €. Les six trades suivants ne correspondent à aucun setup du plan. Ils perdent 430 € à eux six, et la journée finit à −250 €.</p>
      <p>Le rythme change aussi. Le matin, 45 minutes séparent chaque entrée. L’après-midi, l’écart passe à 20 minutes, puis 12, 6, 3 et 2. Les six trades en trop tiennent en 43 minutes, de 13 h 40 à 14 h 23.</p>
      <p>La limite de 5 trades, respectée, arrêtait la journée après le trade de 14 h 00, à −20 €. Une limite calée sur les setups du plan, trois ou quatre trades, l’arrêtait entre +80 € et +180 €.</p>

      <h2>Pourquoi on trade trop</h2>
      <p>L’overtrading ne vient pas d’un manque de méthode. Le trader de l’exemple a un plan, et il l’a suivi toute la matinée. Quatre situations font sortir du plan :</p>
      <ul>
        <li><b>L’ennui.</b> Quand le marché ne bouge pas, rester devant l’écran sans rien faire ressemble à du temps perdu. Une entrée sans signal donne l’impression de travailler.</li>
        <li><b>La perte à effacer.</b> Après une perte, le trade suivant sert à revenir au solde du matin. C’est le mécanisme du <a href="/guides/revenge-trading">revenge trading</a>, appliqué au nombre de trades plutôt qu’à la taille.</li>
        <li><b>La peur de rater un mouvement.</b> Un actif part sans toi, tu entres en retard, à un moins bon prix, sans le setup qui t’aurait fait entrer plus tôt.</li>
        <li><b>Les gains du matin.</b> Une bonne matinée donne l’impression que les trades suivants vont marcher aussi. Ceux de l’après-midi se prennent avec moins de vérification.</li>
      </ul>
      <p>Le coût n’est pas seulement dans le résultat des trades en trop. Chacun paie aussi la commission et le spread, même quand il finit à zéro.</p>

      <h2>Mesure ton overtrading dans ton historique</h2>
      <p>Ton historique de trades suffit pour savoir si tu trades trop. Trois mesures, à faire sur au moins 20 sessions :</p>
      <ol>
        <li><b>Le résultat par rang de trade.</b> Classe tes trades selon leur rang dans la journée : premier, deuxième, troisième, et ainsi de suite. Additionne le résultat de chaque rang. Si les trades à partir du quatrième perdent de l’argent d’une session à l’autre, ta limite naturelle est de trois.</li>
        <li><b>Le nombre de trades par jour, comparé à tes setups.</b> Compte sur les graphiques des mêmes journées combien de fois ton setup s’est présenté. L’écart entre les deux, c’est le nombre de trades pris hors du plan.</li>
        <li><b>L’écart entre deux entrées après une perte.</b> Compare-le à ton écart habituel. S’il tombe à quelques minutes après une perte, tu enchaînes pour te refaire.</li>
      </ol>
      <p>Un <a href="/guides/journal-de-trading-automatique">journal de trading automatique</a> te donne ces données sans saisie : chaque trade arrive avec son heure, sa taille et son résultat. Et comme ta limite de trades va avec ta limite de perte, le <a href="/outils/perte-journaliere">calculateur de perte journalière</a> te dit combien de pertes au risque maximum tu peux encore encaisser.</p>

      <h2>Six règles contre l’overtrading</h2>
      <ol>
        <li><b>Fixe un nombre maximum de trades par jour, la veille.</b> Pars du nombre de setups que ton plan produit sur une journée chargée, plus un. Dans l’exemple, trois setups par jour : une limite à 4 laisse une marge sans ouvrir la porte aux trades d’ennui.</li>
        <li><b>Écris la liste de tes setups.</b> Deux ou trois, avec leurs conditions d’entrée. Un trade qui ne correspond à aucun ne se prend pas, même si le marché bouge.</li>
        <li><b>Resserre ta fenêtre horaire.</b> Garde les heures où tes setups se présentent, par exemple de 9 h 30 à 11 h 30, et ferme la plateforme en dehors. Dans l’exemple, les six trades en trop ont lieu après 13 h 40.</li>
        <li><b>Impose un délai entre deux trades.</b> Deux minutes ou cinq, fixées avant la session. Le délai coupe l’enchaînement des entrées. Dans l’exemple, les trois derniers trades partent 6, 3 et 2 minutes après l’entrée précédente.</li>
        <li><b>Arrête-toi aussi après un gain.</b> Quand les setups du jour sont passés ou que ton objectif est atteint, la session est finie. Dans l’exemple, les trades en trop commencent après une matinée à +180 €.</li>
        <li><b>Compte tes trades pendant la session.</b> Note chaque entrée au moment où tu la prends, ou garde un compteur à l’écran. À 4 sur 5, tu sais que le prochain trade est le dernier.</li>
      </ol>

      <h2>Ce que fait Caldra</h2>
      <p>Caldra se connecte en lecture seule à ton compte <a href="/plateformes/mt5">MetaTrader 5</a>, <a href="/plateformes/ctrader">cTrader</a>, <a href="/plateformes/ibkr">Interactive Brokers</a> ou <a href="/plateformes/tradovate">Tradovate</a> et compte tes trades à ta place. Tu règles ton maximum dans tes Règles, avec « Trades max par session ». Cinq alertes suivent l’overtrading :</p>
      <ul>
        <li><b>Overtrading</b> : une alerte de niveau 1 à 80 % de ton maximum, puis de niveau 2 à 100 % et à chaque trade au-delà.</li>
        <li><b>Cadence qui s’emballe</b> (plan Max) : l’écart entre tes deux dernières entrées tombe sous 40 % de ton écart habituel, sur une session perdante, à partir de 4 trades.</li>
        <li><b>Re-entrée immédiate</b> : nouvelle position avant le délai que tu as fixé après une sortie, avec « Délai min entre deux trades ».</li>
        <li><b>Hors horaires</b> : un trade en dehors de ta fenêtre de session.</li>
        <li><b>Actif inhabituel</b> : un actif absent de tes trades des 15 derniers jours, dès que tu en as au moins 8.</li>
      </ul>
      <p>Dans l’exemple, l’alerte Overtrading part une première fois à 13 h 40, au quatrième trade : « 4 trades sur les 5 prévus aujourd’hui. Il t’en reste un, garde-le pour ton meilleur setup. » Puis à 14 h 00, à l’ouverture du cinquième :</p>
      <div className="ct-alert" role="img" aria-label="Exemple de notification Caldra : overtrading, niveau 2">
        <div className="ct-alert-h"><b>Caldra</b><span className="ct-lvl">N2</span><time>14 h 00</time></div>
        <div className="ct-alert-t">Overtrading</div>
        <div className="ct-alert-m">Tu as atteint ton maximum de 5 trades pour aujourd’hui. La session peut s’arrêter là.</div>
      </div>
      <p className="ct-fig">La notification reçue à l’ouverture du cinquième trade.</p>
      <p>À ce moment-là, la journée est encore à +80 €. Le sixième trade, à 14 h 12, déclenche de nouveau l’alerte au niveau 2, cette fois pour une limite dépassée. Sur le plan Max, « Cadence qui s’emballe » part aussi : 12 minutes entre les deux dernières entrées, contre 45 minutes d’habitude.</p>
      <p>Dans ta session, la barre « Trades » de tes garde-fous affiche ton compte en direct, 4 / 5 par exemple, et passe au violet à 80 %. En mode prop firm, Caldra est plus strict : l’alerte Overtrading part dès 60 % de ton maximum. Chaque alerte compte dans ton score de session sur 100 : 3 points en moins au niveau 1, 8 au niveau 2, 18 au niveau 3.</p>

      <h2>Questions fréquentes</h2>
      <div className="ct-faq">
        {FAQ.map(f => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </ContentShell>
  )
}
