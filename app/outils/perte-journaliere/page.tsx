import type { Metadata } from 'next'
import { ContentShell, JsonLd } from '@/components/site/ContentShell'
import { pageMeta, SITE_URL } from '@/lib/seo'
import Calculator from './Calculator'

const TITLE = 'Calculateur de perte journalière pour prop firm'
const DESCRIPTION = 'Capital, limite du jour en %, P&L du jour et risque par trade : le calculateur gratuit de Caldra donne ta marge restante et le nombre de pertes avant la limite.'

export const metadata: Metadata = pageMeta({ title: `${TITLE} · Caldra`, description: DESCRIPTION, path: '/outils/perte-journaliere' })

export default function PerteJournalierePage() {
  return (
    <ContentShell
      wide
      crumbs={[{ href: '/', label: 'Accueil' }, { href: '/outils', label: 'Outils' }, { label: 'Perte journalière' }]}
      title="Combien peux-tu encore perdre aujourd’hui ?"
      intro="Entre ton capital, ta limite de perte du jour, ton P&L du jour et ton risque par trade. Le calcul se fait dans ton navigateur : rien n’est envoyé ni enregistré."
    >
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: TITLE,
        description: DESCRIPTION,
        url: `${SITE_URL}/outils/perte-journaliere`,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Web',
        inLanguage: 'fr',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      }} />
      <Calculator />

      <div className="ct-wrap" style={{ margin: 0, padding: 0 }}>
        <h2>Comment le calcul est fait</h2>
        <ul>
          <li><b>Limite du jour</b> : capital × limite en %. Avec 10 000 € et 5 %, la limite est de 500 €.</li>
          <li><b>Marge restante</b> : limite du jour + P&L du jour. Après une perte de 200 €, il reste 300 €. Un gain du jour éloigne la limite d’autant.</li>
          <li><b>Pertes possibles</b> : le nombre de pertes au risque maximum que tu peux encaisser en restant au-dessus de la limite. Avec 300 € de marge et 100 € de risque par trade, c’est 2 : la 3e touche la limite.</li>
        </ul>
        <div className="ct-box">
          <p>Les prop firms ne calculent pas toutes la perte du jour de la même façon : solde de début de journée, plus haut entre solde et equity, positions ouvertes comprises ou non. Vérifie la règle exacte de la tienne avant de te fier à un chiffre.</p>
        </div>

        <h2>Le même calcul, en direct, pendant ta session</h2>
        <p>Caldra fait ce calcul à chaque trade, sur ton vrai compte. La barre de perte du jour passe au violet à 80 % de ta limite, l’alerte « Drawdown » part à 80 % puis à 100 %, et l’alerte « Dernière cartouche » te prévient quand une perte de plus au risque maximum atteindrait la limite. En mode prop firm, les limites du challenge sont reprises telles quelles.</p>
        <p>Caldra se connecte en lecture seule à <a href="/plateformes/mt5">MetaTrader 5</a>, <a href="/plateformes/ctrader">cTrader</a>, <a href="/plateformes/ibkr">Interactive Brokers</a> et <a href="/plateformes/tradovate">Tradovate</a>.</p>
      </div>
    </ContentShell>
  )
}
