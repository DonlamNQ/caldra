import type { Metadata } from 'next'
import { ContentShell, JsonLd } from '@/components/site/ContentShell'
import { guideBySlug, guideDate } from '@/lib/guides'
import { pageMeta, SITE_URL, OG_IMAGE } from '@/lib/seo'

const GUIDE = guideBySlug('revenge-trading')!
const PATH = `/guides/${GUIDE.slug}`

export const metadata: Metadata = (() => {
  const base = pageMeta({ title: 'Revenge trading : le reconnaître et l’arrêter · Caldra', description: GUIDE.description, path: PATH })
  return {
    ...base,
    openGraph: { ...base.openGraph, type: 'article', publishedTime: GUIDE.published, modifiedTime: GUIDE.updated },
  }
})()

const FAQ = [
  {
    q: 'Le revenge trading, c’est forcément une taille plus grosse ?',
    a: 'Non. Reprendre la même taille trop vite, sans nouveau signal, en fait aussi partie. La taille plus grosse est la forme la plus coûteuse, parce qu’elle multiplie la perte suivante.',
  },
  {
    q: 'Combien de temps attendre après une perte ?',
    a: 'Il n’y a pas de durée universelle. Choisis-la avant la session et tiens-la, même quand le marché bouge. Dans Caldra, c’est la règle « Délai min entre deux trades » : une entrée plus rapide après une sortie déclenche une alerte.',
  },
  {
    q: 'Le même problème existe-t-il après un gain ?',
    a: 'Oui, dans l’autre sens : augmenter la taille parce que la journée va bien. Caldra le suit avec l’alerte « Sizing d’euphorie », quand la taille dépasse 1,5 fois la précédente juste après un gain.',
  },
]

export default function RevengeTradingGuide() {
  return (
    <ContentShell
      crumbs={[{ href: '/', label: 'Accueil' }, { href: '/guides', label: 'Guides' }, { label: 'Revenge trading' }]}
      title={GUIDE.title}
      meta={<>Mis à jour le <time dateTime={GUIDE.updated}>{guideDate(GUIDE.updated)}</time>, {GUIDE.minutes} minutes de lecture</>}
      intro="Le revenge trading, c’est reprendre position juste après une perte pour la récupérer : plus vite que prévu, souvent plus gros, et sans le signal que ton plan demande. Ce guide montre à quoi il ressemble en chiffres, les signes qui le trahissent et six règles pour l’arrêter avant qu’il coûte la journée."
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
              { '@type': 'ListItem', position: 3, name: 'Revenge trading', item: `${SITE_URL}${PATH}` },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
        ],
      }} />

      <h2>Ce qu’est le revenge trading</h2>
      <p>Une perte fait partie du trading. Un stop touché sur un trade qui respectait ton plan n’est pas une erreur : c’est le coût prévu de ta stratégie. Le revenge trading commence après, quand le trade suivant ne sert plus à suivre le plan mais à effacer la perte.</p>
      <p>Il prend presque toujours une de ces trois formes :</p>
      <ul>
        <li>une <b>taille plus grosse</b> que d’habitude, pour récupérer plus vite ;</li>
        <li>un <b>retour immédiat</b> sur le marché, sans nouveau signal ;</li>
        <li>un <b>retournement</b> : le même actif dans l’autre sens, parce que le marché « devait » repartir.</li>
      </ul>
      <p>Les trois se combinent souvent dans la même minute. Quand ces réactions s’enchaînent sur plusieurs trades, on parle de <a href="/guides/tilt-trading">tilt</a>.</p>

      <h2>Un exemple en chiffres</h2>
      <p>Prenons un compte de 10 000 € avec un plan simple : 1 % de risque par trade, soit 100 €, et une limite de perte du jour de 5 %, soit 500 €. C’est une limite courante chez les prop firms.</p>
      <div className="ct-scroll">
        <table className="ct-table">
          <thead>
            <tr><th>Heure</th><th>Trade</th><th className="n">Taille</th><th className="n">Résultat</th><th className="n">P&amp;L du jour</th></tr>
          </thead>
          <tbody>
            <tr><td>9 h 40</td><td>Achat, stop touché à 9 h 42</td><td className="n">1</td><td className="n">−100 €</td><td className="n">−100 €</td></tr>
            <tr><td>9 h 44</td><td>Vente sur le même actif</td><td className="n">2</td><td className="n">−180 €</td><td className="n">−280 €</td></tr>
            <tr><td>9 h 51</td><td>Achat pour « se refaire », stop touché à 9 h 53</td><td className="n">4</td><td className="n">−240 €</td><td className="n">−520 €</td></tr>
          </tbody>
        </table>
      </div>
      <p>Le premier trade respecte le plan : 100 € de perte, 1 % du compte. Les deux suivants sont du revenge trading. En 11 minutes, entre le premier stop et le dernier, la journée passe de −1 % à −5,2 % et la limite de 500 € est dépassée. Sur un compte de prop firm, c’est en général l’échec du challenge.</p>
      <p>Sur les 520 € perdus, 420 € viennent des deux trades pris pour récupérer les 100 € du premier. Chacun a perdu plus que les 100 € prévus par le plan : la taille a doublé deux fois, sans que le stop soit recalculé. Sans ces deux trades, la journée finissait à −100 €, un jour ordinaire dans un plan à 1 % de risque.</p>

      <h2>Pourquoi on le fait</h2>
      <p>Le revenge trading n’est pas un manque de connaissances. Les traders qui le pratiquent connaissent leur plan. Quatre mécanismes le rendent difficile à éviter sur le moment :</p>
      <ul>
        <li><b>Une perte pèse plus lourd qu’un gain.</b> Les travaux de Daniel Kahneman et Amos Tversky estiment qu’une perte compte à peu près deux fois plus qu’un gain du même montant. Revenir à zéro sur la journée devient alors plus important que suivre le plan.</li>
        <li><b>La journée devient le point de référence.</b> Tu ne compares plus ton trade à ton plan mais au solde du matin. Tant que la journée est négative, chaque trade sert à revenir à zéro.</li>
        <li><b>Les décisions se prennent en quelques secondes.</b> Après une perte, le délai entre la sortie et la nouvelle entrée se raccourcit. Moins de temps, c’est moins de vérification : le signal, le stop et la taille ne sont plus relus.</li>
        <li><b>La taille sert de raccourci.</b> Doubler la taille pour tout récupérer en un trade paraît logique sur le moment. Ça double aussi la perte si le trade ne marche pas, et c’est ce qui fait passer une journée de −1 % à −5 %.</li>
      </ul>

      <h2>Les signes à surveiller</h2>
      <p>Le revenge trading se voit dans les chiffres de ta session avant de se voir dans ton humeur. Cinq signes reviennent :</p>
      <ul>
        <li><b>La taille augmente juste après une perte.</b> Au-delà de 1,5 fois la taille du trade précédent, ce n’est plus une variation normale.</li>
        <li><b>Tu reviens sur le même actif dans l’autre sens</b> moins de 5 minutes après une perte.</li>
        <li><b>Tu reprends position quelques secondes après une sortie</b>, sans qu’un nouveau signal soit apparu.</li>
        <li><b>Les trades se rapprochent</b> pendant une session perdante : l’écart entre deux entrées tombe bien en dessous de ton rythme habituel.</li>
        <li><b>Tu reprends la même position</b> sur un setup qui vient de perdre deux fois de suite.</li>
      </ul>
      <p>Pris un par un, aucun de ces signes ne prouve le revenge trading. Deux en même temps, juste après une perte, méritent que tu t’arrêtes avant le trade suivant. Quand les trades se multiplient sans perte à récupérer, c’est plutôt de l’<a href="/guides/overtrading">overtrading</a>.</p>

      <h2>Six règles pour l’arrêter</h2>
      <ol>
        <li><b>Fixe ta perte du jour en euros, avant d’ouvrir la plateforme.</b> 5 % de 10 000 €, c’est 500 €. Un montant précis se vérifie d’un coup d’œil, un pourcentage se recalcule au milieu de la séance. En prop firm, applique la <a href="/guides/perte-journaliere-prop-firm">formule de ta firme</a>, qui part souvent du solde du début de journée.</li>
        <li><b>Arrête après un nombre fixe de pertes d’affilée.</b> Trois, par exemple. Après la troisième, la session est finie, quel que soit le montant perdu.</li>
        <li><b>Impose un délai après chaque perte.</b> Plusieurs minutes sans nouvelle position, fixées avant la session. Le délai coupe l’enchaînement perte, réaction, nouvelle entrée. Dans l’exemple, cette règle suffisait : le deuxième trade part 2 minutes après le stop.</li>
        <li><b>Garde une taille fixe pendant la session.</b> La taille se décide le matin, à partir de ton risque par trade et de la distance du stop. Elle ne change ni après une perte ni après un gain.</li>
        <li><b>Écris la raison de chaque entrée avant de cliquer.</b> Une ligne suffit : le signal, le stop, l’objectif. Si la seule raison est de récupérer la perte précédente, le trade ne se prend pas.</li>
        <li><b>Fais-toi prévenir pendant le trade, pas le lendemain.</b> Un journal relu le soir montre l’erreur quand elle est déjà payée. Une alerte au moment de l’entrée laisse le temps de couper la position ou de fermer la plateforme.</li>
      </ol>
      <p>Pour savoir combien de pertes il te reste avant ta limite, le <a href="/outils/perte-journaliere">calculateur de perte journalière</a> fait le compte à partir de ton capital, de ta limite et de ton P&amp;L du jour.</p>

      <h2>Ce que fait Caldra</h2>
      <p>Caldra se connecte en lecture seule à ton compte <a href="/plateformes/mt5">MetaTrader 5</a>, <a href="/plateformes/ctrader">cTrader</a>, <a href="/plateformes/ibkr">Interactive Brokers</a> ou <a href="/plateformes/tradovate">Tradovate</a> et analyse chaque trade avec tes propres limites. Quatre alertes visent le revenge trading :</p>
      <ul>
        <li><b>Revenge sizing</b> : la taille dépasse 1,5 fois la précédente juste après une perte.</li>
        <li><b>Retournement à chaud</b> : même actif, sens inverse, moins de 5 minutes après une perte.</li>
        <li><b>Re-entrée immédiate</b> : nouvelle position avant le délai que tu as fixé après une sortie.</li>
        <li><b>Pertes consécutives</b> : ton nombre maximum de pertes d’affilée, entre 2 et 5, est atteint.</li>
      </ul>
      <p>Dans l’exemple, la première notification part à 9 h 44, à l’ouverture du deuxième trade :</p>
      <div className="ct-alert" role="img" aria-label="Exemple de notification Caldra : revenge sizing, niveau 2">
        <div className="ct-alert-h"><b>Caldra</b><span className="ct-lvl">N2</span><time>9 h 44</time></div>
        <div className="ct-alert-t">Revenge sizing</div>
        <div className="ct-alert-m">Tu viens de doubler ta taille juste après une perte. Prends une minute avant le prochain trade. Autre alerte sur ce trade : retournement à chaud.</div>
      </div>
      <p className="ct-fig">La notification reçue pour le deuxième trade : une seule par trade, avec l’alerte principale et les autres nommées à la fin.</p>
      <p>À ce moment-là, la journée est à −100 €. Chaque alerte reste ensuite dans ton <a href="/guides/journal-de-trading-automatique">journal</a> avec l’heure, le trade et les chiffres qui l’ont déclenchée, et compte dans ton score de session sur 100.</p>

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
