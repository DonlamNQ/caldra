import type { Metadata } from 'next'
import { ContentShell, JsonLd } from '@/components/site/ContentShell'
import { guideBySlug, guideDate } from '@/lib/guides'
import { pageMeta, SITE_URL, OG_IMAGE } from '@/lib/seo'

const GUIDE = guideBySlug('tilt-trading')!
const PATH = `/guides/${GUIDE.slug}`

export const metadata: Metadata = (() => {
  const base = pageMeta({ title: 'Tilt en trading : le repérer et couper la session · Caldra', description: GUIDE.description, path: PATH })
  return {
    ...base,
    openGraph: { ...base.openGraph, type: 'article', publishedTime: GUIDE.published, modifiedTime: GUIDE.updated },
  }
})()

const FAQ = [
  {
    q: 'Quelle différence entre tilt et revenge trading ?',
    a: 'Le revenge trading est une forme de tilt : augmenter la taille pour récupérer une perte. Le tilt est plus large : entrées enchaînées, sens inversé, stop déplacé, setup forcé. Dans l’exemple de ce guide, la taille grimpe à 10 h 10 et à 10 h 19, mais le tilt commence dès le premier trade, avec le stop déplacé deux fois.',
  },
  {
    q: 'Combien de temps faut-il faire une pause ?',
    a: 'Fixe une durée à l’avance, par exemple 15 minutes après une perte plus grosse que prévu, et ne la discute pas pendant la séance. Dans Caldra, le « Délai min entre deux trades » de tes Règles déclenche une alerte si tu entres avant la fin de ce délai : 120 secondes par défaut.',
  },
  {
    q: 'Peut-on être en tilt après des gains ?',
    a: 'Oui : après une série de gains, la taille grimpe et les règles se relâchent. Sur le plan Max, Caldra suit aussi ce cas avec deux alertes : Sizing d’euphorie, quand ta taille dépasse 1,5 fois la précédente juste après un gain, et Gains rendus, quand tu rends au moins la moitié d’un gain du jour qui avait atteint 1,5 % de ton capital.',
  },
]

export default function TiltTradingGuide() {
  return (
    <ContentShell
      crumbs={[{ href: '/', label: 'Accueil' }, { href: '/guides', label: 'Guides' }, { label: 'Tilt' }]}
      title={GUIDE.title}
      meta={<>Mis à jour le <time dateTime={GUIDE.updated}>{guideDate(GUIDE.updated)}</time>, {GUIDE.minutes} minutes de lecture</>}
      intro="Le tilt, c’est l’état dans lequel tu continues à trader alors que tes décisions ne suivent plus ton plan : la taille grimpe, les entrées s’enchaînent, le stop recule. Il se voit dans tes chiffres, souvent avant que tu t’en rendes compte. Ce guide montre comment il s’installe sur un exemple de 5 trades en 28 minutes, les six signes à suivre et un plan d’arrêt à écrire avant la séance."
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
              { '@type': 'ListItem', position: 3, name: 'Tilt', item: `${SITE_URL}${PATH}` },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
        ],
      }} />

      <h2>Ce qu’est le tilt</h2>
      <p>Le mot vient du flipper : secouer trop fort la machine déclenchait le « TILT », les flippers se bloquaient et la bille était perdue. Les joueurs de poker l’ont repris pour parler d’un joueur qui joue mal parce qu’il est énervé. En trading, c’est la même idée : après une perte, une série de pertes ou une erreur, tu continues à prendre des décisions, mais ce n’est plus ton plan qui les prend.</p>
      <p>Le tilt n’est pas une humeur, c’est une suite de décisions. Le <a href="/guides/revenge-trading">revenge trading</a> en est la forme la plus connue : augmenter la taille pour récupérer une perte. Il en prend d’autres : entrer de nouveau une minute après une sortie, inverser le sens sur le même actif, déplacer son stop, insister sur un setup qui vient de perdre deux fois.</p>
      <p>Ce qui le déclenche :</p>
      <ul>
        <li>une perte plus grosse que prévu, parce que le stop a été déplacé ou sauté ;</li>
        <li>une série de pertes ;</li>
        <li>un trade raté : sortie trop tôt, entrée manquée, mouvement parti sans toi ;</li>
        <li>la fatigue, ou une journée commencée sous pression.</li>
      </ul>

      <h2>Un exemple en chiffres</h2>
      <p>Un trader a un compte de 10 000 €, un risque prévu de 100 € par trade, soit 1 %, et une limite de perte du jour de 500 €, soit 5 %. Il trade le DAX, normalement avec 1 lot. Voici sa matinée :</p>
      <div className="ct-scroll">
        <table className="ct-table">
          <thead>
            <tr><th>Heure</th><th>Trade</th><th className="n">Lots</th><th className="n">Résultat</th><th className="n">Cumul</th></tr>
          </thead>
          <tbody>
            <tr><td>10 h 02</td><td>Long, stop déplacé deux fois, sortie à 10 h 09</td><td className="n">1</td><td className="n">−180 €</td><td className="n">−180 €</td></tr>
            <tr><td>10 h 10</td><td>Short, une minute après la sortie</td><td className="n">2</td><td className="n">−100 €</td><td className="n">−280 €</td></tr>
            <tr><td>10 h 15</td><td>Short, de nouveau une minute après la sortie</td><td className="n">2</td><td className="n">−100 €</td><td className="n">−380 €</td></tr>
            <tr><td>10 h 19</td><td>Long, une minute après la sortie</td><td className="n">4</td><td className="n">−100 €</td><td className="n">−480 €</td></tr>
            <tr><td>10 h 23</td><td>Long, une minute après la sortie, « pour finir à zéro »</td><td className="n">4</td><td className="n">−120 €</td><td className="n">−600 €</td></tr>
          </tbody>
        </table>
      </div>
      <p>En 28 minutes, de 10 h 02 à 10 h 30, la perte du jour passe de 0 à 600 €, au-delà de la limite de 500 €.</p>
      <p>Le premier trade dépasse déjà le risque prévu : 180 € au lieu de 100 €, parce que le stop a été déplacé. Mais c’est la suite qui fait la journée : la taille double puis quadruple, le sens change deux fois, et chaque entrée arrive une minute après la sortie précédente.</p>
      <p>S’il s’était arrêté après la troisième perte, à 10 h 18, la journée finissait à −380 €. Les deux derniers trades ont ajouté 220 € de perte et fait dépasser la limite du jour.</p>

      <h2>Six signes de tilt dans tes chiffres</h2>
      <ol>
        <li><b>La taille augmente après une perte.</b> Dans l’exemple : 1 lot, puis 2, puis 4.</li>
        <li><b>Les entrées se rapprochent.</b> Une minute entre une sortie et l’entrée suivante ne laisse pas le temps de relire le graphique.</li>
        <li><b>Le sens s’inverse sur le même actif.</b> Short juste après un long perdant, puis long juste après un short perdant : c’est la dernière perte qui décide, pas ton analyse.</li>
        <li><b>Le stop recule.</b> Une perte plus grosse que ton risque prévu veut dire que le stop a été déplacé ou retiré : 180 € pour 100 € prévus.</li>
        <li><b>Les pertes s’enchaînent sans pause.</b> Trois pertes en neuf minutes, de 10 h 09 à 10 h 18.</li>
        <li><b>Tu trades pour revenir à zéro.</b> Le but du trade n’est plus un setup mais un montant : récupérer 480 €.</li>
      </ol>
      <p>Un signe seul peut arriver un bon jour. Deux ou trois dans la même demi-heure, c’est le moment de couper.</p>

      <h2>Écris ton plan d’arrêt avant la séance</h2>
      <p>Pendant un tilt, décider de s’arrêter est justement ce qui est difficile. Le plan d’arrêt se décide donc à froid, le matin, et s’applique sans discussion :</p>
      <ol>
        <li><b>Des seuils chiffrés.</b> Par exemple : 3 pertes d’affilée, 3 % de perte dans la journée ou un stop déplacé. Le premier atteint arrête la séance.</li>
        <li><b>Une pause obligatoire.</b> Après une perte plus grosse que prévu, 15 minutes sans graphique, et aucun trade pendant la pause, même sur un setup.</li>
        <li><b>Loin de l’écran.</b> Ferme la plateforme, pas seulement le graphique : rouvrir un ordre doit demander un effort.</li>
        <li><b>Trois questions avant de reprendre.</b> Le setup est-il dans mon plan ? Ma taille est-elle celle prévue ? Est-ce que je cherche à récupérer un montant ? Une seule mauvaise réponse, et la séance s’arrête.</li>
        <li><b>Reprendre en demi-taille.</b> Après une pause, divise ta taille par deux jusqu’au premier trade gagnant.</li>
      </ol>
      <p>Avec ce plan, la séance de l’exemple s’arrêtait à 10 h 09, sur le stop déplacé, ou au plus tard à 10 h 18, sur la troisième perte. La journée finissait à −180 € ou à −380 €, au lieu de −600 €.</p>
      <p>Écris ce plan dans ton <a href="/guides/journal-de-trading-automatique">journal de trading</a>, et note chaque soir s’il a été suivi. Pour fixer ta limite en euros, le <a href="/outils/perte-journaliere">calculateur de perte journalière</a> donne ta marge restante et le nombre de pertes qu’elle permet encore.</p>

      <h2>Ce que fait Caldra</h2>
      <p>Caldra se connecte en lecture seule à <a href="/plateformes/mt5">MetaTrader 5</a>, <a href="/plateformes/ctrader">cTrader</a>, <a href="/plateformes/ibkr">Interactive Brokers</a> ou <a href="/plateformes/tradovate">Tradovate</a>, et analyse chaque trade dès qu’il arrive. Six alertes forment la famille Tilt :</p>
      <ul>
        <li><b>Revenge sizing</b> : ta taille dépasse 1,5 fois la précédente juste après une perte ;</li>
        <li><b>Re-entrée immédiate</b> : tu entres avant la fin du « Délai min entre deux trades » de tes Règles ;</li>
        <li><b>Retournement à chaud</b> : tu repars dans l’autre sens sur le même actif moins de 5 minutes après une perte ;</li>
        <li><b>Acharnement directionnel</b> (plan Max) : tu reprends le même actif dans le même sens après deux pertes sur ce setup ;</li>
        <li><b>Cadence qui s’emballe</b> (plan Max) : l’écart entre tes entrées tombe sous 40 % de ton écart habituel, sur une session perdante ;</li>
        <li><b>Désespoir fin de session</b> : tu entres dans les 10 dernières minutes de ta session, sur une journée en perte.</li>
      </ul>
      <p>D’autres alertes suivent ses conséquences : Stop non respecté, Pertes consécutives, Dernière cartouche et Drawdown.</p>
      <p>Avec des Règles réglées sur 3 pertes d’affilée, 2 minutes entre deux trades, 1 % de risque par trade et 5 % de perte max par jour, voici ce que Caldra signale dans l’exemple :</p>
      <ul>
        <li>10 h 09 : <b>Stop non respecté</b>, 1,8 % de perte pour un risque max de 1 % ;</li>
        <li>10 h 10 : <b>Revenge sizing</b> et <b>Retournement à chaud</b>, taille doublée et sens inversé une minute après la perte ;</li>
        <li>10 h 15 : <b>Re-entrée immédiate</b>, une minute après la sortie ;</li>
        <li>10 h 18 : <b>Pertes consécutives</b>, à la troisième perte ;</li>
        <li>10 h 19 : <b>Revenge sizing</b> et <b>Retournement à chaud</b> une deuxième fois, avec 4 lots ;</li>
        <li>10 h 22 : <b>Drawdown</b>, 480 € de perte pour une limite de 500 € ;</li>
        <li>10 h 23 : <b>Re-entrée immédiate</b>, et sur le plan Max <b>Acharnement directionnel</b> : nouvel achat sur le DAX après deux achats perdants ;</li>
        <li>10 h 30 : <b>Drawdown</b> au niveau 3, limite du jour atteinte, et de nouveau <b>Stop non respecté</b>, avec 1,2 % de perte.</li>
      </ul>
      <p>Les heures supposent une plateforme qui transmet l’ouverture des trades. Avec Interactive Brokers, qui ne transmet que les trades fermés, les alertes liées à l’entrée arrivent à la clôture du trade.</p>
      <div className="ct-alert" role="img" aria-label="Exemple de notification Caldra : pertes consécutives, niveau 2">
        <div className="ct-alert-h"><b>Caldra</b><span className="ct-lvl">N2</span><time>10 h 18</time></div>
        <div className="ct-alert-t">Pertes consécutives</div>
        <div className="ct-alert-m">3 pertes d’affilée. C’est le bon moment pour faire une pause et relire tes derniers trades.</div>
      </div>
      <p className="ct-fig">La notification reçue à la troisième perte d’affilée. Avec le plan d’arrêt, la séance pouvait finir là, à −380 €.</p>
      <p>Dans ta session, chaque alerte retire des points à ton score : 3 au niveau 1, 8 au niveau 2, 18 au niveau 3. Le profil comportemental range tes alertes en six familles, et la branche Tilt se creuse à chaque alerte de cette famille : 15 points au niveau 1, 25 au niveau 2, 40 au niveau 3. Le Calendrier montre ensuite les jours où ton score a chuté, et l’Analytique tes schémas les plus fréquents.</p>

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
