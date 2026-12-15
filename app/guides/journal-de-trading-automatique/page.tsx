import type { Metadata } from 'next'
import { ContentShell, JsonLd } from '@/components/site/ContentShell'
import { guideBySlug, guideDate } from '@/lib/guides'
import { pageMeta, SITE_URL, OG_IMAGE } from '@/lib/seo'

const GUIDE = guideBySlug('journal-de-trading-automatique')!
const PATH = `/guides/${GUIDE.slug}`

export const metadata: Metadata = (() => {
  const base = pageMeta({ title: 'Journal de trading automatique : les chiffres à suivre · Caldra', description: GUIDE.description, path: PATH })
  return {
    ...base,
    openGraph: { ...base.openGraph, type: 'article', publishedTime: GUIDE.published, modifiedTime: GUIDE.updated },
  }
})()

const FAQ = [
  {
    q: 'Un journal automatique remplace-t-il un journal écrit ?',
    a: 'Il remplace la saisie des chiffres : actif, sens, taille, prix, heures et résultat. La raison du trade, le respect du plan et ton état avant l’entrée restent à écrire, en trois lignes par trade.',
  },
  {
    q: 'Combien de trades faut-il pour que les chiffres veuillent dire quelque chose ?',
    a: 'Plus il y en a, plus ils sont fiables. Sur 10 trades, un seul peut tout changer : dans l’exemple de ce guide, sans le trade 4 (+220 €), le profit factor passe de 1,23 à 0,87. Juge un actif ou un setup sur plusieurs dizaines de trades, pas sur une semaine.',
  },
  {
    q: 'Faut-il donner l’accès à son compte ?',
    a: 'Un accès en lecture seule suffit : le mot de passe investisseur sur MetaTrader 5, une autorisation sur la page officielle de cTrader ou de NinjaTrader pour Tradovate, un token Flex chez Interactive Brokers. Aucun de ces accès ne permet de passer un ordre ni de retirer de l’argent.',
  },
]

export default function JournalAutomatiqueGuide() {
  return (
    <ContentShell
      crumbs={[{ href: '/', label: 'Accueil' }, { href: '/guides', label: 'Guides' }, { label: 'Journal automatique' }]}
      title={GUIDE.title}
      meta={<>Mis à jour le <time dateTime={GUIDE.updated}>{guideDate(GUIDE.updated)}</time>, {GUIDE.minutes} minutes de lecture</>}
      intro="Un journal de trading sert à savoir, chiffres à l’appui, ce qui te fait gagner et ce qui te coûte. Tenu à la main, il demande de recopier chaque trade. Un journal automatique lit tes trades directement sur ta plateforme. Ce guide explique ce qu’il enregistre, les sept chiffres à suivre, calculés sur un exemple de 10 trades, et ce qu’il te reste à écrire toi-même."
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
              { '@type': 'ListItem', position: 3, name: 'Journal automatique', item: `${SITE_URL}${PATH}` },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
        ],
      }} />

      <h2>Journal manuel ou journal automatique</h2>
      <p>Un journal manuel se remplit trade par trade : date, actif, sens, taille, prix d’entrée, prix de sortie, heures et résultat. Avec 8 colonnes et 6 trades par jour, ce sont 48 cases à remplir chaque soir. Trois problèmes reviennent :</p>
      <ul>
        <li><b>les oublis</b> : un soir sans saisie, et la semaine a un trou ;</li>
        <li><b>les erreurs de recopie</b> : un prix mal tapé fausse le résultat du trade et toutes les moyennes ;</li>
        <li><b>le tri</b> : les trades dont on n’est pas fier sont les plus faciles à oublier, alors que ce sont ceux qu’il faut relire.</li>
      </ul>
      <p>Un journal automatique se connecte à ta plateforme et enregistre chaque trade fermé, sans saisie. Il n’oublie rien et ne trie rien : le trade pris sur un coup de tête y figure comme les autres.</p>

      <h2>Ce qu’il enregistre, et ce qu’il ne voit pas</h2>
      <p>Pour chaque trade, la plateforme transmet :</p>
      <ul>
        <li>l’actif et le sens, long ou short ;</li>
        <li>la taille de la position ;</li>
        <li>les prix et les heures d’entrée et de sortie ;</li>
        <li>le résultat en euros ;</li>
        <li>le stop, quand la plateforme le transmet, comme MetaTrader 5.</li>
      </ul>
      <p>À partir de ces données, le journal calcule tout le reste : durée des trades, résultat par actif, par sens et par jour, courbe du capital.</p>
      <p>Il ne voit pas ce qui se passe dans ta tête ni sur ton graphique :</p>
      <ul>
        <li>la raison du trade : quel setup, sur quelle unité de temps ;</li>
        <li>si le trade faisait partie de ton plan ;</li>
        <li>ton état avant d’entrer : fatigue, envie de te refaire, peur de rater le mouvement.</li>
      </ul>
      <p>Ces trois points, c’est à toi de les écrire. On y revient plus bas.</p>

      <h2>Les sept chiffres à suivre</h2>
      <ol>
        <li><b>Le taux de réussite</b> : la part de trades gagnants. 4 gagnants sur 10 trades, c’est 40 %.</li>
        <li><b>Le gain moyen et la perte moyenne</b> : la moyenne des trades gagnants, puis celle des trades perdants.</li>
        <li><b>Le R:R réalisé</b> : le gain moyen divisé par la perte moyenne. À 2, un trade gagnant rapporte en moyenne deux fois ce que coûte un trade perdant.</li>
        <li><b>Le profit factor</b> : le total des gains divisé par le total des pertes. Au-dessus de 1, le compte gagne de l’argent ; en dessous, il en perd.</li>
        <li><b>Le gain attendu</b> : le résultat moyen par trade, soit le P&amp;L net divisé par le nombre de trades. C’est ce que rapporte en moyenne un trade, si rien ne change dans ta façon de trader.</li>
        <li><b>Le drawdown max</b> : la plus forte baisse de ta courbe depuis un sommet. Il dit combien ta méthode t’a déjà fait perdre avant de repartir.</li>
        <li><b>Le résultat par actif et par sens</b> : où se fait ton P&amp;L, et où il se perd.</li>
      </ol>
      <p>Le taux de réussite et le R:R se lisent ensemble. Avec un R:R de R, le taux de réussite qui fait finir à zéro est de 1 ÷ (1 + R). À un R:R de 1, il faut 50 % de trades gagnants ; à un R:R de 2, 33 % suffisent.</p>

      <h2>Un exemple en chiffres</h2>
      <p>Voici 10 trades d’une semaine sur un compte de 10 000 €, avec un risque prévu de 100 € par trade, soit 1 %.</p>
      <div className="ct-scroll">
        <table className="ct-table">
          <thead>
            <tr><th>Trade</th><th>Actif</th><th>Sens</th><th className="n">Résultat</th><th className="n">Cumul</th></tr>
          </thead>
          <tbody>
            <tr><td>1</td><td>DAX</td><td>Long</td><td className="n">+180 €</td><td className="n">+180 €</td></tr>
            <tr><td>2</td><td>DAX</td><td>Short</td><td className="n">−100 €</td><td className="n">+80 €</td></tr>
            <tr><td>3</td><td>EUR/USD</td><td>Long</td><td className="n">−100 €</td><td className="n">−20 €</td></tr>
            <tr><td>4</td><td>DAX</td><td>Long</td><td className="n">+220 €</td><td className="n">+200 €</td></tr>
            <tr><td>5</td><td>Or</td><td>Short</td><td className="n">−100 €</td><td className="n">+100 €</td></tr>
            <tr><td>6</td><td>DAX</td><td>Long</td><td className="n">−100 €</td><td className="n">0 €</td></tr>
            <tr><td>7</td><td>EUR/USD</td><td>Short</td><td className="n">+150 €</td><td className="n">+150 €</td></tr>
            <tr><td>8</td><td>DAX</td><td>Long</td><td className="n">−100 €</td><td className="n">+50 €</td></tr>
            <tr><td>9</td><td>Or</td><td>Long</td><td className="n">−120 €</td><td className="n">−70 €</td></tr>
            <tr><td>10</td><td>DAX</td><td>Short</td><td className="n">+210 €</td><td className="n">+140 €</td></tr>
          </tbody>
        </table>
      </div>
      <p>Les sept chiffres de la semaine :</p>
      <div className="ct-scroll">
        <table className="ct-table">
          <thead>
            <tr><th>Chiffre</th><th>Calcul</th><th className="n">Valeur</th></tr>
          </thead>
          <tbody>
            <tr><td>Taux de réussite</td><td>4 gagnants sur 10 trades</td><td className="n">40 %</td></tr>
            <tr><td>Gain moyen</td><td>760 € ÷ 4 gagnants</td><td className="n">190 €</td></tr>
            <tr><td>Perte moyenne</td><td>620 € ÷ 6 perdants</td><td className="n">103 €</td></tr>
            <tr><td>R:R réalisé</td><td>190 € ÷ 103 €</td><td className="n">1,84</td></tr>
            <tr><td>Profit factor</td><td>760 € ÷ 620 €</td><td className="n">1,23</td></tr>
            <tr><td>Gain attendu</td><td>140 € ÷ 10 trades</td><td className="n">+14 €</td></tr>
            <tr><td>Drawdown max</td><td>de +200 € après le trade 4 à −70 € après le trade 9</td><td className="n">270 €</td></tr>
          </tbody>
        </table>
      </div>
      <p>Seulement 4 trades gagnants sur 10, et pourtant la semaine finit à +140 €. Avec un R:R de 1,84, le taux de réussite qui fait finir à zéro est de 35 % : 1 ÷ (1 + 1,84). À 40 %, le compte gagne, de peu : 14 € par trade en moyenne.</p>
      <p>Le découpage par actif montre où se fait ce résultat :</p>
      <ul>
        <li>DAX : +310 € sur 6 trades ;</li>
        <li>EUR/USD : +50 € sur 2 trades ;</li>
        <li>or : −220 € sur 2 trades.</li>
      </ul>
      <p>Sans les deux trades sur l’or, la semaine finit à +360 € au lieu de +140 €. Par sens, les 6 trades long font −20 € avec 33 % de réussite, et les 4 trades short +160 € avec 50 %.</p>
      <p>Le journal montre aussi un écart de discipline : le trade 9 a perdu 120 € pour un risque prévu de 100 €. Le stop n’a pas été tenu, ou il a été déplacé.</p>
      <p>Sur 10 trades, ces écarts sont des pistes, pas des verdicts. Note-les, et regarde s’ils tiennent sur les semaines suivantes avant de couper un actif ou un sens.</p>

      <h2>Quatre erreurs de lecture</h2>
      <ul>
        <li><b>Juger au taux de réussite seul.</b> 7 trades gagnants à 100 € et 3 perdants à 300 €, c’est 70 % de réussite et 200 € de perte sur les 10 trades : 700 € de gains moins 900 € de pertes.</li>
        <li><b>Oublier les frais.</b> Vérifie que le résultat de chaque trade inclut les commissions et les swaps. À 14 € de gain attendu par trade, 5 € de frais en retirent plus d’un tiers.</li>
        <li><b>Mélanger les comptes.</b> Un compte personnel et un compte de prop firm n’ont ni la même taille ni les mêmes règles. Suis-les à part, surtout pendant un challenge, où la <a href="/guides/perte-journaliere-prop-firm">règle de perte journalière</a> s’ajoute aux tiennes.</li>
        <li><b>Juger un trade à son résultat.</b> Un trade gagnant pris hors de ton plan reste un écart, et un trade perdant qui respecte ton plan n’est pas une erreur. Le journal donne le résultat ; c’est la ligne « plan suivi » qui dit si le trade était bon.</li>
      </ul>

      <h2>Ce qu’il te reste à écrire</h2>
      <p>Trois lignes par trade suffisent, juste après la sortie :</p>
      <ol>
        <li><b>Le setup</b> : pourquoi tu es entré, en une phrase.</li>
        <li><b>Plan suivi</b> : oui ou non. Si non, ce qui a changé : taille, stop ou horaire.</li>
        <li><b>Ton état avant l’entrée</b> : calme, pressé, envie de te refaire après une perte.</li>
      </ol>
      <p>Puis une revue de 20 minutes chaque semaine, journal ouvert :</p>
      <ul>
        <li>le résultat par actif et par sens, pour repérer ce qui coûte ;</li>
        <li>les trades « plan suivi : non », et ce qu’ils ont rapporté ou coûté au total ;</li>
        <li>les jours avec plus de trades que prévu, signe d’<a href="/guides/overtrading">overtrading</a>, et les pertes enchaînées en quelques minutes, signe de <a href="/guides/tilt-trading">tilt</a> ;</li>
        <li>une seule règle à changer pour la semaine suivante.</li>
      </ul>

      <h2>Ce que fait Caldra</h2>
      <p>Caldra se connecte en lecture seule à <a href="/plateformes/mt5">MetaTrader 5</a>, <a href="/plateformes/ctrader">cTrader</a>, <a href="/plateformes/ibkr">Interactive Brokers</a> et <a href="/plateformes/tradovate">Tradovate</a>. Chaque trade fermé arrive dans ton journal sans saisie, et l’historique est illimité.</p>
      <p>L’onglet Analytique calcule sur les 30 derniers jours les chiffres de ce guide : P&amp;L net, taux de réussite, profit factor, gain attendu, évolution du capital, drawdown max, R:R réalisé, gain moyen et perte moyenne, résultat par instrument, meilleur et pire trade, long ou short, P&amp;L par jour de semaine. Le Calendrier donne le score et le résultat de chaque journée. Les rapports PDF reprennent le tout avec le journal complet : le rapport mensuel dès le plan Pro, le rapport hebdomadaire sur le plan Max.</p>
      <p>Caldra lit aussi le comportement derrière chaque trade. Ses détecteurs, 14 sur le plan Pro et 23 sur le plan Max, comparent chaque trade à tes règles et à tes trades précédents, et chaque alerte est enregistrée avec son trade. Dans l’exemple, avec un risque max par trade réglé à 1 %, le trade 9 déclenche l’alerte « Stop non respecté » : 1,2 % de perte pour un maximum de 1 %. Dans l’Analytique, la partie Comportement montre ton score moyen par jour de semaine et tes schémas les plus fréquents : les 4 premiers sur le plan Pro, tous sur le plan Max.</p>
      <p>En mode prop firm, sur le plan Max, les chiffres de l’Analytique repartent du début du challenge, et ton historique de comportement est conservé.</p>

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
