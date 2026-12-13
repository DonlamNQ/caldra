import type { Metadata } from 'next'
import { LegalShell } from '@/components/site/LegalShell'
import { LEGAL } from '@/lib/legal'

export const metadata: Metadata = {
  title: 'Conditions générales d’utilisation · Caldra',
  description: 'Règles d’accès et d’utilisation du service Caldra.',
}

export default function Cgu() {
  return (
    <LegalShell
      current="/cgu"
      kicker="Légal"
      title="Conditions générales d’utilisation"
      updated={LEGAL.updatedLabel}
      intro={`Ces conditions encadrent l’accès et l’utilisation du service Caldra. Elles sont acceptées à la création du compte. Les abonnements payants sont en plus régis par les conditions générales de vente. Version ${LEGAL.termsVersion}.`}
    >
      <h2>1. Qui fournit le service</h2>
      <p>Caldra est édité par {LEGAL.publisher}, {LEGAL.status}, SIREN {LEGAL.siren}, {LEGAL.address}, ci-après « Caldra ». Contact : <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.</p>

      <h2>2. Ce que fait Caldra</h2>
      <p>Caldra analyse les trades d’un utilisateur, en direct, pour repérer des comportements à risque : taille augmentée après une perte, re-entrées précipitées, dépassement des limites de perte, sur-trading, trading pendant les annonces économiques, et d’autres schémas décrits dans l’application. Caldra envoie des alertes, calcule un score de discipline, tient un journal et produit des rapports et des débriefs.</p>
      <p>Les trades arrivent par une connexion à la plateforme de l’utilisateur (MetaTrader 5, cTrader, Interactive Brokers, Tradovate ou une clé d’API). Ces connexions sont en lecture seule : Caldra lit l’historique et les positions, et ne peut pas passer, modifier ou annuler d’ordre.</p>

      <h2>3. Ce que Caldra ne fait pas</h2>
      <div className="lg-box warn">
        <p><strong>Caldra ne fournit aucun conseil en investissement.</strong> Caldra n’est ni conseiller en investissements financiers, ni prestataire de services d’investissement. Les alertes, scores, rapports et débriefs portent sur le comportement et le respect des règles que l’utilisateur s’est fixées. Ils ne disent jamais quoi acheter, vendre ou garder, ni à quel prix.</p>
        <p>L’utilisateur prend seul ses décisions de trading et en assume seul les résultats. Le trading de produits à effet de levier comporte un risque élevé de perte en capital.</p>
      </div>

      <h2>4. Accès au service</h2>
      <ul>
        <li>Le service est réservé aux personnes majeures (18 ans ou plus), capables de contracter.</li>
        <li>Un compte est personnel. L’utilisateur choisit un mot de passe d’au moins 8 caractères, le garde secret et prévient Caldra sans délai en cas d’accès non autorisé.</li>
        <li>Les informations du compte doivent être exactes. L’adresse email sert aux échanges contractuels et doit rester valide.</li>
        <li>L’utilisateur ne connecte que des comptes de trading dont il est titulaire ou qu’il est autorisé à utiliser, et respecte les conditions de sa plateforme, de son courtier ou de sa société de financement (prop firm).</li>
      </ul>

      <h2>5. Connexions aux plateformes et clés d’API</h2>
      <p>Pour MetaTrader 5, Caldra utilise le mot de passe investisseur, qui ne permet que la lecture. Il est chiffré (AES-256-GCM) dès sa réception et n’est jamais affiché. Pour cTrader et Tradovate, l’accès passe par une autorisation donnée sur la page officielle de la plateforme, révocable à tout moment depuis cette plateforme ou depuis Caldra. Pour Interactive Brokers, Caldra utilise un jeton Flex en lecture seule, chiffré de la même façon.</p>
      <p>La clé d’API Caldra permet d’envoyer des trades au compte. Elle doit rester confidentielle. Elle peut être régénérée à tout moment, ce qui invalide l’ancienne.</p>
      <p>Une connexion dépend de services tiers (plateforme, courtier, serveur de la plateforme). Leur panne, leur changement ou leur refus d’accès peut interrompre la réception des trades, sans que Caldra puisse l’empêcher.</p>

      <h2>6. Débriefs rédigés par intelligence artificielle</h2>
      <p>Les débriefs du plan Max sont rédigés par un modèle d’intelligence artificielle (Claude, d’Anthropic) à partir des chiffres calculés par Caldra. Ils sont signalés comme tels dans l’application. Seuls des faits chiffrés de la session sont transmis au modèle, sans nom, email ni identifiant de compte. Un débrief peut contenir une imprécision : les chiffres de l’application font foi.</p>

      <h2>7. Bon usage</h2>
      <p>Il est interdit :</p>
      <ul>
        <li>d’accéder ou de tenter d’accéder aux données d’un autre utilisateur, ou de contourner une mesure de sécurité ;</li>
        <li>de surcharger le service (requêtes automatisées en masse, tests de charge, déni de service) ;</li>
        <li>de copier, extraire ou revendre le service, ses détecteurs ou ses contenus, ou de l’analyser pour en reproduire le fonctionnement, hors des cas permis par la loi ;</li>
        <li>d’envoyer de fausses données dans le but de nuire au service ou à des tiers ;</li>
        <li>d’utiliser le service pour une activité illicite.</li>
      </ul>
      <p>Les failles de sécurité découvertes de bonne foi sont à signaler à <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>, sans les exploiter ni les divulguer avant correction.</p>

      <h2>8. Disponibilité</h2>
      <p>Caldra fait ses meilleurs efforts pour que le service soit accessible en continu et que les alertes arrivent en quelques secondes. Des interruptions restent possibles (maintenance, panne d’un prestataire, d’une plateforme ou du réseau). Une alerte peut aussi arriver en retard ou ne pas se déclencher, par exemple si une plateforme n’envoie pas une information. Caldra est un filet de sécurité, pas un dispositif de gestion du risque : il ne remplace ni un stop de protection ni les limites de la plateforme.</p>

      <h2>9. Responsabilité</h2>
      <p>Caldra répond de la bonne exécution de ses obligations dans les conditions prévues par la loi. Caldra n’est pas responsable des décisions de trading de l’utilisateur ni de leurs résultats, des pertes liées aux marchés, ni d’un manquement de la plateforme, du courtier ou de la société de financement de l’utilisateur.</p>
      <p>Pour un utilisateur agissant à titre professionnel, la responsabilité de Caldra est limitée aux dommages directs et prévisibles, dans la limite des sommes payées sur les douze derniers mois. Cette limite ne s’applique pas aux consommateurs, ni en cas de faute lourde ou intentionnelle.</p>

      <h2>10. Données personnelles</h2>
      <p>Les données traitées, leurs finalités, leurs destinataires, leurs durées de conservation et les droits de l’utilisateur sont décrits dans la <a href="/confidentialite">politique de confidentialité</a>. Les données de trading restent la propriété de l’utilisateur. Caldra ne les vend pas et ne s’en sert que pour fournir le service.</p>
      <p>Depuis son espace (menu Profil), l’utilisateur peut télécharger ses données et supprimer son compte à tout moment.</p>

      <h2>11. Durée, suspension et fermeture</h2>
      <p>Les présentes conditions s’appliquent tant que le compte existe. L’utilisateur peut supprimer son compte à tout moment depuis le menu Profil : ses données sont effacées et son abonnement éventuel est résilié.</p>
      <p>En cas de manquement grave (atteinte à la sécurité, fraude, usage illicite), Caldra peut suspendre l’accès sans délai, puis fermer le compte si le manquement n’est pas corrigé après une mise en demeure par email restée sans effet pendant 8 jours. Pour un abonnement payant, la période déjà payée et non utilisée est alors remboursée, sauf fraude.</p>

      <h2>12. Modification des conditions</h2>
      <p>Caldra peut faire évoluer ces conditions, notamment pour suivre l’évolution du service ou de la loi. Toute modification importante est annoncée par email au moins 30 jours avant son entrée en vigueur. L’utilisateur qui la refuse peut supprimer son compte, et résilier son abonnement, sans frais avant cette date.</p>

      <h2>13. Réclamations, médiation et droit applicable</h2>
      <p>Toute réclamation est à adresser à <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Caldra répond sous 15 jours. Le consommateur peut ensuite recourir gratuitement au médiateur de la consommation indiqué dans les <a href="/cgv">conditions générales de vente</a>.</p>
      <p>Ces conditions sont soumises au droit français. Un consommateur résidant dans un autre pays de l’Union européenne conserve la protection des règles impératives de son pays. Les litiges relèvent des tribunaux compétents selon les règles de droit commun ; pour un utilisateur professionnel, des tribunaux de Paris.</p>
    </LegalShell>
  )
}
