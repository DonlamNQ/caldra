import type { Metadata } from 'next'
import { LegalShell } from '@/components/site/LegalShell'
import { LEGAL, PLAN_PRICES, TRIAL_DAYS, euros } from '@/lib/legal'

export const metadata: Metadata = {
  title: 'Conditions générales de vente · Caldra',
  description: 'Prix, essai gratuit, paiement, résiliation, rétractation et garanties des abonnements Caldra.',
}

// Période contractuelle de fourniture, reprise dans l'encadré légal (annexe à
// l'article D. 211-4 du Code de la consommation, décret n° 2022-946).
const PERIODE = 'la durée de l’abonnement (un mois, renouvelé chaque mois jusqu’à la résiliation)'

export default function Cgv() {
  return (
    <LegalShell
      current="/cgv"
      kicker="Légal"
      title="Conditions générales de vente"
      updated={LEGAL.updatedLabel}
      intro={`Ces conditions s’appliquent aux abonnements payants Pro et Max de Caldra. Elles sont acceptées au moment de la commande et complètent les conditions générales d’utilisation. Version ${LEGAL.termsVersion}.`}
    >
      <h2>1. Vendeur</h2>
      <p>{LEGAL.publisher}, {LEGAL.status}, SIREN {LEGAL.siren}{LEGAL.registration ? `, ${LEGAL.registration}` : ''}, {LEGAL.address}. Email : <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>{LEGAL.phone ? `, téléphone : ${LEGAL.phone}` : ''}. {LEGAL.vat}.</p>

      <h2>2. Service vendu</h2>
      <p>Caldra est un service en ligne d’analyse du comportement de trading, décrit dans les <a href="/cgu">conditions générales d’utilisation</a>. Il ne fournit aucun conseil en investissement. Deux abonnements sont proposés :</p>
      <ul>
        <li><strong>Pro, {euros(PLAN_PRICES.pro.monthly)} par mois</strong> : 14 détecteurs comportementaux, dont le revenge sizing, tableau de bord en temps réel, règles personnalisées, alertes (push, Discord), rapport mensuel en PDF, historique illimité.</li>
        <li><strong>Max, {euros(PLAN_PRICES.max.monthly)} par mois</strong> : tout le plan Pro, 23 détecteurs réglables, mode prop firm, débriefs rédigés par intelligence artificielle (jour, semaine, mois), alertes Telegram, rapport hebdomadaire en PDF.</li>
      </ul>
      <p>Le détail à jour figure sur la page <a href="/pricing">Tarifs</a>. Le service fonctionne dans un navigateur récent, avec une connexion internet et un compte de trading compatible (MetaTrader 5, cTrader, Interactive Brokers, Tradovate) ou un envoi par clé d’API. Les notifications sur téléphone demandent un navigateur qui accepte les notifications web.</p>

      <h2>3. Prix</h2>
      <p>Les prix sont indiqués en euros, toutes taxes comprises. {LEGAL.vat} : le prix affiché est le prix payé. Le prix applicable est celui affiché au moment de la commande.</p>
      <p>Caldra peut modifier ses prix. Une hausse ne s’applique à un abonnement en cours qu’après une information par email au moins 30 jours avant le prélèvement concerné. L’abonné qui la refuse peut résilier avant cette date, sans frais.</p>
      <p>Offre de lancement : le code START25, saisi sur la page de paiement, donne 25 % de réduction sur l’abonnement souscrit avec ce code, tant qu’il n’est pas résilié. Il est réservé aux 25 premières utilisations. Les autres codes promotionnels précisent leurs conditions lors de leur diffusion.</p>

      <h2>4. Essai gratuit</h2>
      <p>La souscription commence par un essai gratuit de {TRIAL_DAYS} jours, avec toutes les fonctions du plan choisi. Une carte bancaire est demandée au départ, mais rien n’est prélevé pendant l’essai. Un email de rappel est envoyé au moins 2 jours avant la fin de l’essai.</p>
      <p>Sans résiliation avant la fin de l’essai, l’abonnement devient payant et le premier prélèvement a lieu le jour de la fin de l’essai. Une résiliation pendant l’essai n’entraîne aucun prélèvement.</p>

      <h2>5. Commande</h2>
      <ol>
        <li>Choix du plan sur la page Tarifs ou dans le menu Abonnement de l’application.</li>
        <li>Création du compte ou connexion, acceptation des CGU, des présentes CGV et de la politique de confidentialité, et demande d’accès immédiat au service (article 8).</li>
        <li>Page de paiement sécurisée de Stripe : récapitulatif du plan et du prix, saisie de la carte et de l’adresse de facturation, code promotionnel éventuel.</li>
        <li>Validation par le bouton de la page de paiement, accompagné de la mention « Commande avec obligation de paiement », du prix et des conditions de l’essai.</li>
      </ol>
      <p>La commande est confirmée par un email qui récapitule le contrat, les présentes conditions et le formulaire de rétractation. Caldra conserve chaque version des CGV et la preuve de leur acceptation. Le contrat est conclu en français.</p>

      <h2>6. Paiement et factures</h2>
      <p>Le paiement se fait par carte bancaire, par l’intermédiaire de Stripe, prestataire de paiement certifié PCI DSS. Caldra ne voit ni ne conserve le numéro de carte. L’abonnement est payable d’avance, chaque mois, à la date anniversaire de la fin de l’essai.</p>
      <p>Les factures sont disponibles à tout moment dans le menu Abonnement, bouton « Gérer l’abonnement ». En cas d’échec de paiement, de nouvelles tentatives sont faites pendant quelques jours et l’accès reste ouvert. Si le paiement n’aboutit pas, l’abonnement est résilié et l’accès aux fonctions payantes est coupé. Les données du compte sont conservées.</p>

      <h2>7. Durée, changement de plan et résiliation</h2>
      <p>L’abonnement est mensuel, sans engagement de durée, et se renouvelle automatiquement chaque mois jusqu’à sa résiliation.</p>
      <p><strong>Résilier en ligne :</strong> le bouton « Résilier mon abonnement » du menu Abonnement, ou la page <a href="/resiliation">Résilier votre contrat</a>, accessible depuis le bas de chaque page du site, même sans être connecté. La résiliation peut aussi être demandée par email à <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.</p>
      <p>La résiliation prend effet à la fin de la période déjà payée (ou à la fin de l’essai) : l’accès reste ouvert jusque-là et aucun autre prélèvement n’a lieu. Une confirmation est envoyée par email avec la date de fin. Tant que cette date n’est pas atteinte, l’abonnement peut être réactivé dans « Gérer l’abonnement ».</p>
      <p>Le changement de plan (Pro vers Max ou l’inverse) prend effet immédiatement. La différence de prix est calculée au prorata des jours restants de la période en cours et ajoutée à la facture suivante, ou déduite si elle est en faveur de l’abonné.</p>
      <p>La suppression du compte, depuis le menu Profil, résilie l’abonnement immédiatement, sans nouveau prélèvement.</p>

      <h2>8. Droit de rétractation</h2>
      <p>Le consommateur dispose d’un délai de 14 jours à compter de la souscription pour se rétracter, sans avoir à se justifier ni à payer de pénalité (articles L. 221-18 et suivants du Code de la consommation).</p>
      <p>Lors de la commande, le consommateur demande expressément que le service commence tout de suite, pendant le délai de rétractation. En cas de rétractation :</p>
      <ul>
        <li>pendant l’essai gratuit, rien n’est dû et rien n’est prélevé ;</li>
        <li>après le premier prélèvement, Caldra rembourse la somme payée, déduction faite d’un montant proportionnel au service payant fourni jusqu’à la rétractation (article L. 221-25), calculé au jour près sur le prix mensuel.</li>
      </ul>
      <p>Pour se rétracter, il suffit d’envoyer avant la fin du délai une déclaration sans ambiguïté par email à <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>, ou le formulaire ci-dessous. Caldra accuse réception par email. Le remboursement est fait sous 14 jours à compter de la réception de la demande, sur la carte utilisée pour le paiement, sans frais.</p>

      <h3>Formulaire de rétractation</h3>
      <div className="lg-form">
        <p>(À compléter et renvoyer uniquement si vous souhaitez vous rétracter du contrat.)</p>
        <p>À l’attention de {LEGAL.publisher} ({LEGAL.brand}), {LEGAL.address}, {LEGAL.email} :</p>
        <p>Je vous notifie par la présente ma rétractation du contrat portant sur la prestation de services ci-dessous :</p>
        <p>Abonnement Caldra (Pro ou Max), commandé le :</p>
        <p>Nom du consommateur :</p>
        <p>Adresse du consommateur :</p>
        <p>Adresse email du compte :</p>
        <p>Signature du consommateur (uniquement en cas de notification sur papier) :</p>
        <p>Date :</p>
      </div>

      <h2>9. Garanties légales</h2>
      <p>Pour exercer une garantie, il suffit d’écrire à <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>{LEGAL.phone ? `, d’appeler le ${LEGAL.phone}` : ''} ou par courrier à {LEGAL.address}, en décrivant le défaut constaté.</p>
      <div className="lg-box">
        <p>Le consommateur a droit à la mise en œuvre de la garantie légale de conformité en cas d’apparition d’un défaut de conformité durant un délai de {PERIODE} à compter de la fourniture du contenu numérique ou du service numérique. Durant ce délai, le consommateur n’est tenu d’établir que l’existence du défaut de conformité et non la date d’apparition de celui-ci.</p>
        <p>La garantie légale de conformité emporte obligation de fournir toutes les mises à jour nécessaires au maintien de la conformité du contenu numérique ou du service numérique durant {PERIODE}.</p>
        <p>La garantie légale de conformité donne au consommateur droit à la mise en conformité du contenu numérique ou du service numérique sans retard injustifié suivant sa demande, sans frais et sans inconvénient majeur pour lui.</p>
        <p>Le consommateur peut obtenir une réduction du prix en conservant le contenu numérique ou le service numérique, ou il peut mettre fin au contrat en se faisant rembourser intégralement contre renoncement au contenu numérique ou au service numérique, si :</p>
        <p>1° Le professionnel refuse de mettre le contenu numérique ou le service numérique en conformité ;<br />
        2° La mise en conformité du contenu numérique ou du service numérique est retardée de manière injustifiée ;<br />
        3° La mise en conformité du contenu numérique ou du service numérique ne peut intervenir sans frais imposés au consommateur ;<br />
        4° La mise en conformité du contenu numérique ou du service numérique occasionne un inconvénient majeur pour le consommateur ;<br />
        5° La non-conformité du contenu numérique ou du service numérique persiste en dépit de la tentative de mise en conformité du professionnel restée infructueuse.</p>
        <p>Le consommateur a également droit à une réduction du prix ou à la résolution du contrat lorsque le défaut de conformité est si grave qu’il justifie que la réduction du prix ou la résolution du contrat soit immédiate. Le consommateur n’est alors pas tenu de demander la mise en conformité du contenu numérique ou du service numérique au préalable.</p>
        <p>Dans les cas où le défaut de conformité est mineur, le consommateur n’a droit à l’annulation du contrat que si le contrat ne prévoit pas le paiement d’un prix.</p>
        <p>Toute période d’indisponibilité du contenu numérique ou du service numérique en vue de sa remise en conformité suspend la garantie qui restait à courir jusqu’à la fourniture du contenu numérique ou du service numérique de nouveau conforme.</p>
        <p>Ces droits résultent de l’application des articles L. 224-25-1 à L. 224-25-31 du code de la consommation.</p>
        <p>Le professionnel qui fait obstacle de mauvaise foi à la mise en œuvre de la garantie légale de conformité encourt une amende civile d’un montant maximal de 300 000 euros, qui peut être porté jusqu’à 10 % du chiffre d’affaires moyen annuel (article L. 242-18-1 du code de la consommation).</p>
        <p>Le consommateur bénéficie également de la garantie légale des vices cachés en application des articles 1641 à 1649 du code civil, pendant une durée de deux ans à compter de la découverte du défaut. Cette garantie donne droit à une réduction de prix si le contenu numérique ou le service numérique est conservé, ou à un remboursement intégral contre renonciation au contenu numérique ou au service numérique.</p>
      </div>

      <h2>10. Réclamations et médiation</h2>
      <p>Toute réclamation est à adresser à <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Caldra répond sous 15 jours.</p>
      {LEGAL.mediator ? (
        <p>Si la réclamation n’aboutit pas, le consommateur peut saisir gratuitement le médiateur de la consommation dont relève Caldra, dans un délai d’un an à compter de sa réclamation écrite : {LEGAL.mediator.name}, {LEGAL.mediator.address}, <a href={LEGAL.mediator.url}>{LEGAL.mediator.url.replace(/^https?:\/\//, '')}</a> (articles L. 612-1 et suivants du Code de la consommation).</p>
      ) : (
        <p>Si la réclamation n’aboutit pas, le consommateur peut recourir gratuitement à un médiateur de la consommation, dans un délai d’un an à compter de sa réclamation écrite (articles L. 612-1 et suivants du Code de la consommation). Les coordonnées du médiateur compétent lui sont communiquées en réponse à sa réclamation.</p>
      )}

      <h2>11. Droit applicable</h2>
      <p>Les présentes conditions sont soumises au droit français. Le consommateur résidant dans un autre pays de l’Union européenne conserve la protection des règles impératives de son pays. Il peut saisir, à son choix, la juridiction du lieu où il demeurait au moment de la conclusion du contrat ou de la survenance du fait dommageable, ou toute autre juridiction compétente selon le droit commun.</p>
    </LegalShell>
  )
}
