import type { Metadata } from 'next'
import { ContentShell, JsonLd } from '@/components/site/ContentShell'
import { guideBySlug, guideDate } from '@/lib/guides'
import { pageMeta, SITE_URL, OG_IMAGE } from '@/lib/seo'

const GUIDE = guideBySlug('perte-journaliere-prop-firm')!
const PATH = `/guides/${GUIDE.slug}`

export const metadata: Metadata = (() => {
  const base = pageMeta({ title: 'Perte journalière en prop firm : calcul et règles · Caldra', description: GUIDE.description, path: PATH })
  return {
    ...base,
    openGraph: { ...base.openGraph, type: 'article', publishedTime: GUIDE.published, modifiedTime: GUIDE.updated },
  }
})()

const FAQ = [
  {
    q: 'La perte journalière compte-t-elle les positions ouvertes ?',
    a: 'Le plus souvent oui : la limite s’applique à l’equity, donc une position en perte compte avant sa clôture. Vérifie dans le règlement de ta firme si la limite porte sur l’equity ou seulement sur le solde.',
  },
  {
    q: 'Un gain dans la journée éloigne-t-il la limite ?',
    a: 'Oui, quand la limite part du solde du début de journée : un trade gagnant ajoute sa marge. Dans l’exemple de ce guide, le gain de 350 € fait passer la marge de 1 550 € à 1 900 €. Le lendemain, en revanche, le plancher repart du nouveau solde.',
  },
  {
    q: 'Quelle différence avec la perte maximale totale ?',
    a: 'La perte journalière repart chaque jour. La perte maximale totale, souvent 10 % du compte, couvre tout le challenge : selon les firmes, elle part du capital de départ ou suit ton plus haut solde. Les deux se surveillent en même temps, et Caldra suit les deux en mode prop firm.',
  },
]

export default function PerteJournalierePropFirmGuide() {
  return (
    <ContentShell
      crumbs={[{ href: '/', label: 'Accueil' }, { href: '/guides', label: 'Guides' }, { label: 'Perte journalière en prop firm' }]}
      title={GUIDE.title}
      meta={<>Mis à jour le <time dateTime={GUIDE.updated}>{guideDate(GUIDE.updated)}</time>, {GUIDE.minutes} minutes de lecture</>}
      intro="La règle de perte journalière est la plus simple à lire d’un challenge de prop firm, et l’une des plus faciles à dépasser sans s’en rendre compte. Elle vaut souvent 5 % du compte, et le challenge s’arrête dès que la limite est touchée. Ce guide explique les façons de la calculer, montre un exemple où elle tombe avec un trade encore ouvert, et donne six règles pour la tenir jusqu’au soir."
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
              { '@type': 'ListItem', position: 3, name: 'Perte journalière en prop firm', item: `${SITE_URL}${PATH}` },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
        ],
      }} />

      <h2>Ce que dit la règle</h2>
      <p>La perte journalière maximale fixe ce que ton compte peut perdre en une journée, en pourcentage de sa taille. Sur un compte de 50 000 € avec une limite de 5 %, c’est 2 500 €. Elle s’ajoute à la perte maximale totale, souvent 10 %, qui court sur toute la durée du challenge.</p>
      <p>Trois points la rendent plus stricte qu’elle n’en a l’air :</p>
      <ul>
        <li><b>elle se vérifie pendant la journée</b>, pas le soir : la limite est atteinte au moment où ton compte la touche, même si le marché repart ensuite ;</li>
        <li><b>elle repart chaque jour</b> à une heure fixée par la firme, qui n’est pas forcément ton minuit ;</li>
        <li><b>la dépasser une seule fois</b> suffit à perdre le challenge, ou le compte financé, quel que soit ton profit cumulé.</li>
      </ul>

      <h2>Les façons de la calculer</h2>
      <p>Toutes les prop firms ne calculent pas la limite de la même façon. Deux questions décident du chiffre exact : à partir de quel montant on compte, et ce qui est compté.</p>
      <h3>À partir de quel montant</h3>
      <ul>
        <li><b>Le solde du début de journée.</b> La limite est un montant fixe, 5 % de la taille du compte, retiré du solde au moment de la remise à zéro. Ton plancher du jour change donc avec ton solde : il monte après une journée gagnante.</li>
        <li><b>Le plus haut entre solde et equity au début de journée.</b> Si une position gagnante est restée ouverte pendant la remise à zéro, son gain latent relève le point de départ, et le plancher avec.</li>
        <li><b>Un pourcentage du solde du jour.</b> C’est la limite elle-même qui change : 5 % d’un solde de 51 200 €, c’est 2 560 € au lieu de 2 500 €.</li>
      </ul>
      <h3>Ce qui est compté</h3>
      <ul>
        <li><b>L’equity, pas seulement le solde.</b> Le plus souvent, la limite s’applique à ton equity : le solde plus le résultat latent des positions ouvertes. Une position en perte compte avant que tu la fermes.</li>
        <li><b>Les frais.</b> Commissions et swaps font partie du résultat de la journée.</li>
      </ul>
      <p>Le règlement de ta firme dit lequel de ces calculs s’applique et à quelle heure se fait la remise à zéro. Lis-le une fois et écris la formule exacte, avec un exemple chiffré sur ton propre compte.</p>

      <h2>Un exemple en chiffres</h2>
      <p>Prenons un compte de 50 000 € et une limite de 5 %, soit 2 500 €, calculée sur le solde du début de journée et appliquée à l’equity. La veille, le compte a fini à 51 200 €. Le plancher du jour est donc de 48 700 € : 51 200 € moins 2 500 €. Le trader risque jusqu’à 1 000 € par trade, 2 % du compte. La dernière colonne donne la marge restante avant la limite.</p>
      <div className="ct-scroll">
        <table className="ct-table">
          <thead>
            <tr><th>Moment</th><th className="n">Solde</th><th className="n">Equity</th><th className="n">Marge</th></tr>
          </thead>
          <tbody>
            <tr><td>Début de journée, remise à zéro</td><td className="n">51 200 €</td><td className="n">51 200 €</td><td className="n">2 500 €</td></tr>
            <tr><td>9 h 20, trade 1 fermé à −950 €</td><td className="n">50 250 €</td><td className="n">50 250 €</td><td className="n">1 550 €</td></tr>
            <tr><td>10 h 05, trade 2 fermé à +350 €</td><td className="n">50 600 €</td><td className="n">50 600 €</td><td className="n">1 900 €</td></tr>
            <tr><td>11 h 15, trade 3 fermé à −950 €</td><td className="n">49 650 €</td><td className="n">49 650 €</td><td className="n">950 €</td></tr>
            <tr><td>14 h 30, trade 4 ouvert, stop à −1 000 €</td><td className="n">49 650 €</td><td className="n">49 650 €</td><td className="n">950 €</td></tr>
            <tr><td>14 h 41, trade 4 à −950 € latents</td><td className="n">49 650 €</td><td className="n">48 700 €</td><td className="n">0 €</td></tr>
          </tbody>
        </table>
      </div>
      <p>À 14 h 41, l’equity touche 48 700 € : la limite est atteinte et le challenge s’arrête. Le stop du trade 4 n’a pas été touché, et la perte réalisée de la journée n’est que de 1 550 €, 62 % de la limite.</p>
      <p>Le trader, lui, comptait sa limite depuis le capital de départ : 50 000 € moins 2 500 €, soit 47 500 €. À 14 h 30, il pensait avoir 2 150 € de marge, de quoi prendre deux trades à 1 000 €. Il en avait 950 €, moins qu’un seul.</p>
      <p>Deux erreurs se sont additionnées. Le gain de la veille ne donnait aucune marge en plus, puisque la limite repartait du solde du matin. Et la perte latente du trade 4 comptait avant sa clôture : avec un stop à 1 000 € pour 950 € de marge, le trade pouvait toucher la limite avant son stop.</p>

      <h2>Pourquoi on la dépasse</h2>
      <p>Dans l’exemple, aucun trade n’est déraisonnable pris seul. C’est leur somme, comparée au bon plancher, qui fait tomber la limite. Cinq situations reviennent :</p>
      <ul>
        <li><b>Un plancher mal calculé.</b> Compter depuis le capital de départ, ou depuis le solde d’une autre heure que celle de la remise à zéro.</li>
        <li><b>Une position trop grosse pour la marge restante.</b> Son stop est plus loin que la limite : le compte touche la limite avant le stop.</li>
        <li><b>Plusieurs positions ouvertes en même temps.</b> Leurs pertes latentes s’additionnent. Trois positions à 500 € de risque, ce sont 1 500 € qui peuvent partir dans la même minute.</li>
        <li><b>Un stop exécuté plus loin que prévu.</b> Pendant une annonce ou à l’ouverture du marché, le prix peut sauter par-dessus ton stop. La perte réelle dépasse alors le risque prévu.</li>
        <li><b>Le dernier trade pour se refaire.</b> Après deux pertes, le trade suivant est pris plus gros pour revenir à zéro. C’est le <a href="/guides/revenge-trading">revenge trading</a>, et c’est lui qui consomme la fin de la marge.</li>
      </ul>

      <h2>Six règles pour la tenir</h2>
      <ol>
        <li><b>Calcule ton plancher en euros chaque matin.</b> Avec la formule de ta firme, à partir du solde ou de l’equity de la remise à zéro. Dans l’exemple, 48 700 €. Écris-le à côté de ton écran.</li>
        <li><b>Fixe ta propre limite sous celle de la firme.</b> Par exemple 3 % pour une règle à 5 %, soit 1 500 € sur 50 000 €. Les 2 % restants couvrent un stop mal exécuté, les frais et une position ouverte au mauvais moment.</li>
        <li><b>Ne prends pas un trade dont le stop dépasse ta marge restante.</b> Avec 950 € de marge, un stop à 1 000 € est exclu. Divise la taille par deux, ou arrête la journée.</li>
        <li><b>Additionne le risque des positions ouvertes.</b> Ta vraie marge, c’est ta marge restante moins le risque de chaque position encore ouverte, calculé jusqu’à son stop.</li>
        <li><b>Choisis un risque par trade qui laisse au moins trois pertes.</b> Avec 2 500 € de limite, un risque de 1 000 € n’en laisse que deux avant la limite. À 800 €, il en laisse trois. Le <a href="/outils/perte-journaliere">calculateur de perte journalière</a> fait ce compte à partir de ton capital, de ta limite du jour, de ton P&amp;L du jour et de ton risque par trade.</li>
        <li><b>Arrête la journée quand il ne reste qu’une perte.</b> Quand ta marge passe sous ton risque par trade, la prochaine perte pleine touche la limite. Dans l’exemple, c’était à 11 h 15, avant le trade 4.</li>
      </ol>

      <h2>Ce que fait Caldra</h2>
      <p>Caldra se connecte en lecture seule à ton compte de prop firm sur <a href="/plateformes/mt5">MetaTrader 5</a>, <a href="/plateformes/ctrader">cTrader</a> ou <a href="/plateformes/tradovate">Tradovate</a>. Sur le plan Max, son mode prop firm reprend les règles de ton challenge : tu choisis ta firme parmi FTMO, The5ers, FundedNext, E8 Markets, Funding Pips et Alpha Capital Group, ou tu entres tes propres règles avec « Personnalisé » : perte max du jour, perte max totale, objectifs par phase et jours de trading minimum. Ta limite du jour devient celle du challenge, et les alertes se règlent dessus :</p>
      <ul>
        <li><b>Drawdown</b> : en mode prop firm, l’alerte part dès 70 % de ta limite du jour, au lieu de 80 %, puis passe au niveau 3 à 100 %.</li>
        <li><b>Dernière cartouche</b> : une perte de plus à ton risque max par trade atteindrait la limite.</li>
        <li><b>Drawdown franchi</b> : tu continues à trader après avoir dépassé ta limite.</li>
        <li><b>Marge du challenge</b> : une notification quand tu as utilisé 80 % de ta perte maximale totale.</li>
      </ul>
      <p>Les autres alertes deviennent aussi plus strictes : une taille qui dépasse 1,3 fois la précédente suffit pour le revenge sizing, au lieu de 1,5 fois, et l’alerte de pertes d’affilée part une perte plus tôt, sans descendre sous 2.</p>
      <p>Dans l’exemple, avec un risque max par trade réglé à 2 %, Caldra envoie cette notification à 11 h 15, à la clôture du trade 3 :</p>
      <div className="ct-alert" role="img" aria-label="Exemple de notification Caldra : dernière cartouche, niveau 2">
        <div className="ct-alert-h"><b>Caldra</b><span className="ct-lvl">N2</span><time>11 h 15</time></div>
        <div className="ct-alert-t">Dernière cartouche</div>
        <div className="ct-alert-m">Il te reste 950 € avant ta limite du jour, soit une seule perte au risque max. Le plus sage est de t’arrêter ici.</div>
      </div>
      <p className="ct-fig">La notification reçue à la clôture du trade 3, plus de trois heures avant le trade qui fait tomber la limite.</p>
      <p>Dans ta session, la barre « Perte du jour » affiche alors 1 550 € / 2 500 €. Elle passe au violet à partir de 80 %. Le suivi du challenge montre aussi ta marge avant la perte journalière et avant la perte totale.</p>
      <p>Une précision sur le calcul : Caldra additionne le P&amp;L des trades fermés de ta journée et le rapporte à la taille du compte de tes Règles. Une position encore ouverte compte à sa clôture. Si ta firme compte les pertes latentes, ta marge réelle peut être plus basse que celle affichée tant qu’une position est ouverte. C’est pour ça que l’alerte utile, dans l’exemple, est celle de 11 h 15 : elle arrive avant l’ouverture du trade 4.</p>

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
