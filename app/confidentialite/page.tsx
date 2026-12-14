import type { Metadata } from 'next'
import { LegalShell } from '@/components/site/LegalShell'
import { LEGAL } from '@/lib/legal'

export const metadata: Metadata = {
  title: 'Politique de confidentialité · Caldra',
  description: 'Données traitées par Caldra, finalités, destinataires, durées de conservation et droits des utilisateurs.',
}

const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>

const worker = LEGAL.workerHost.name
  ? `${LEGAL.workerHost.name}${LEGAL.workerHost.country ? `, ${LEGAL.workerHost.country}` : ''}`
  : 'Serveur privé loué par Caldra'

export default function Confidentialite() {
  return (
    <LegalShell
      current="/confidentialite"
      kicker="Légal"
      title="Politique de confidentialité"
      updated={LEGAL.updatedLabel}
      intro="Cette politique explique quelles données Caldra traite, pourquoi, avec qui, combien de temps, et comment exercer tes droits. Elle applique le règlement général sur la protection des données (RGPD) et la loi Informatique et Libertés."
    >
      <h2>1. Responsable du traitement</h2>
      <p>{LEGAL.publisher}, {LEGAL.status}, SIREN {LEGAL.siren}, {LEGAL.address}. Pour toute question sur tes données : {mail}. Caldra n’a pas désigné de délégué à la protection des données (ce n’est pas obligatoire pour son activité) : l’éditeur répond directement.</p>

      <h2>2. Données traitées</h2>
      <div className="lg-scroll">
        <table className="lg-table">
          <thead><tr><th>Catégorie</th><th>Données</th></tr></thead>
          <tbody>
            <tr><td>Compte</td><td>Email, mot de passe (stocké sous forme hachée, jamais lisible), prénom, nom ; téléphone et adresse postale s’ils sont renseignés ; date et version des conditions acceptées.</td></tr>
            <tr><td>Trading</td><td>Trades (actif, sens, taille, prix d’entrée et de sortie, stop, P&amp;L, heures), comptes suivis (numéro et serveur MT5, noms de comptes), alertes, scores, règles, réglages des détecteurs, objectifs de challenge.</td></tr>
            <tr><td>Accès aux plateformes</td><td>Mot de passe investisseur MT5 et jeton Flex Interactive Brokers, chiffrés en AES-256-GCM ; jetons d’autorisation Tradovate, chiffrés de la même façon ; jetons d’autorisation cTrader, conservés côté serveur. Aucun de ces éléments n’est lisible depuis le navigateur.</td></tr>
            <tr><td>Notifications</td><td>Adresse technique d’abonnement aux notifications fournie par le navigateur ; identifiants Telegram et adresses de webhook Slack ou Discord si tu les configures.</td></tr>
            <tr><td>Abonnement</td><td>Identifiant client Stripe, plan, état de l’abonnement. Les données de carte bancaire restent chez Stripe : Caldra ne les voit jamais.</td></tr>
            <tr><td>Support</td><td>Messages envoyés par le formulaire de support ou par email.</td></tr>
            <tr><td>Technique</td><td>Adresse IP, navigateur, pages appelées (journaux de sécurité des hébergeurs) ; préférences d’affichage (thème, encarts déjà vus).</td></tr>
          </tbody>
        </table>
      </div>
      <p>Caldra ne collecte aucune donnée sensible au sens de l’article 9 du RGPD et ne demande ni pièce d’identité ni coordonnées bancaires.</p>

      <h2>3. Finalités et bases légales</h2>
      <div className="lg-scroll">
        <table className="lg-table">
          <thead><tr><th>Finalité</th><th>Base légale (art. 6 RGPD)</th></tr></thead>
          <tbody>
            <tr><td>Créer et gérer le compte, se connecter</td><td>Exécution du contrat</td></tr>
            <tr><td>Importer les trades, détecter les comportements à risque, calculer le score, envoyer les alertes, produire rapports et débriefs</td><td>Exécution du contrat</td></tr>
            <tr><td>Encouragements et rappels dans l’application (désactivables dans les réglages)</td><td>Exécution du contrat</td></tr>
            <tr><td>Gérer l’abonnement, l’essai, la facturation et la comptabilité</td><td>Exécution du contrat et obligation légale</td></tr>
            <tr><td>Répondre aux demandes de support et aux réclamations</td><td>Exécution du contrat</td></tr>
            <tr><td>Compter les visites des pages du site, sans cookie (Vercel Web Analytics)</td><td>Intérêt légitime : savoir quelles pages sont utiles et améliorer le site</td></tr>
            <tr><td>Sécuriser le service (limites de débit, détection d’abus, journaux), prévenir la fraude</td><td>Intérêt légitime : protéger le service et ses utilisateurs</td></tr>
            <tr><td>Conserver la preuve des conditions acceptées, se défendre en justice</td><td>Intérêt légitime et obligation légale</td></tr>
            <tr><td>Informer de l’ouverture du service (liste d’attente, avant le lancement)</td><td>Consentement, retirable à tout moment</td></tr>
          </tbody>
        </table>
      </div>
      <p>Caldra n’envoie aucune publicité et n’utilise aucun traceur publicitaire. Les visites des pages sont comptées sans cookie, en totaux seulement (détail sur la page <a href="/cookies">Cookies</a>). Tes données ne sont ni vendues, ni louées, ni utilisées pour du ciblage.</p>

      <h2>4. Analyse automatique et intelligence artificielle</h2>
      <p>Caldra analyse automatiquement tes trades pour produire des alertes, un score de discipline et un profil comportemental. C’est un profilage au sens du RGPD, utilisé uniquement pour te fournir le service. Il ne débouche sur aucune décision qui produit des effets juridiques à ton égard ou qui t’affecte de manière significative (article 22 du RGPD) : pas de décision d’accès, de crédit ou de prix.</p>
      <p>Les débriefs du plan Max sont rédigés par un modèle d’Anthropic à partir des chiffres de ta session (actifs, résultats, horaires, alertes, règles). Aucun nom, email ni identifiant de compte n’est transmis. Selon ses conditions commerciales, Anthropic n’utilise pas ces données pour entraîner ses modèles.</p>

      <h2>5. Destinataires et sous-traitants</h2>
      <p>Seul l’éditeur de Caldra accède aux données, et uniquement quand c’est nécessaire (support, sécurité). Les prestataires ci-dessous traitent des données pour le compte de Caldra, dans le cadre d’un contrat conforme à l’article 28 du RGPD :</p>
      <div className="lg-scroll">
        <table className="lg-table">
          <thead><tr><th>Prestataire</th><th>Rôle</th><th>Lieu et garanties</th></tr></thead>
          <tbody>
            <tr><td>Supabase Inc.</td><td>Base de données, authentification</td><td>Union européenne (Francfort), clauses contractuelles types</td></tr>
            <tr><td>Vercel Inc.</td><td>Hébergement de l’application, mesure d’audience sans cookie</td><td>Traitements exécutés à Francfort ; société américaine certifiée Data Privacy Framework</td></tr>
            <tr><td>Cloudflare, Inc.</td><td>Nom de domaine, diffusion du site, protection contre les attaques</td><td>Réseau mondial ; certifiée Data Privacy Framework</td></tr>
            <tr><td>Stripe Payments Europe Ltd</td><td>Paiement et facturation</td><td>Irlande ; transferts vers Stripe, Inc. encadrés par le Data Privacy Framework</td></tr>
            <tr><td>Sendinblue SAS (Brevo)</td><td>Emails du service (alertes, rapports, support)</td><td>France</td></tr>
            <tr><td>Amazon Web Services EMEA SARL</td><td>Emails de connexion et d’inscription (Amazon SES)</td><td>Certifiée Data Privacy Framework, clauses contractuelles types</td></tr>
            <tr><td>Anthropic, PBC</td><td>Débriefs rédigés par IA (plan Max)</td><td>États-Unis, clauses contractuelles types ; données sans nom ni email</td></tr>
            <tr><td>{worker}</td><td>Synchronisation des comptes MetaTrader 5, cTrader et Tradovate</td><td>Accès réservé à l’éditeur, secrets chiffrés</td></tr>
          </tbody>
        </table>
      </div>
      <p>Destinataires qui ne sont pas des sous-traitants :</p>
      <ul>
        <li><strong>Plateformes de trading</strong> (serveur de ton courtier MetaTrader 5, Spotware pour cTrader, Interactive Brokers, NinjaTrader pour Tradovate) : Caldra s’y connecte à ta demande, en lecture seule, pour lire tes trades.</li>
        <li><strong>Services de notification des navigateurs</strong> (Apple, Google, Mozilla, Microsoft) : ils acheminent les notifications. Leur contenu est chiffré de bout en bout et illisible pour eux.</li>
        <li><strong>Telegram, Slack, Discord</strong> : seulement si tu les configures, pour recevoir les alertes sur ton propre canal. Leurs propres règles de confidentialité s’appliquent.</li>
        <li><strong>Stripe</strong> agit aussi comme responsable de traitement pour ses obligations propres (lutte contre la fraude et le blanchiment).</li>
        <li><strong>Autorités</strong> : uniquement sur demande légale.</li>
      </ul>

      <h2>6. Transferts hors de l’Union européenne</h2>
      <p>Les données sont stockées dans l’Union européenne. Certains prestataires sont des sociétés américaines (Vercel, Cloudflare, Stripe, Amazon, Anthropic) : les transferts éventuels reposent sur la décision d’adéquation du 10 juillet 2023 (Data Privacy Framework) pour les sociétés certifiées, et sur les clauses contractuelles types de la Commission européenne dans les autres cas.</p>

      <h2>7. Durées de conservation</h2>
      <div className="lg-scroll">
        <table className="lg-table">
          <thead><tr><th>Données</th><th>Durée</th></tr></thead>
          <tbody>
            <tr><td>Compte, trades, alertes, règles</td><td>Tant que le compte existe, puis effacement immédiat à la suppression du compte. Un compte sans connexion pendant 3 ans est supprimé, après un email d’avertissement envoyé 30 jours avant.</td></tr>
            <tr><td>Accès aux plateformes</td><td>Jusqu’à la déconnexion de la plateforme ou la suppression du compte.</td></tr>
            <tr><td>Abonnements notifications, webhooks, Telegram</td><td>Jusqu’à leur retrait ou la suppression du compte.</td></tr>
            <tr><td>Factures et preuve d’acceptation des CGV</td><td>10 ans chez Stripe (obligation comptable, article L. 123-22 du Code de commerce), même après suppression du compte.</td></tr>
            <tr><td>Messages de support</td><td>3 ans après le dernier échange.</td></tr>
            <tr><td>Journaux techniques des hébergeurs</td><td>Quelques jours, 30 jours au plus.</td></tr>
            <tr><td>Données transmises pour un débrief IA</td><td>Supprimées par Anthropic sous 30 jours, sauf usage abusif signalé.</td></tr>
            <tr><td>Liste d’attente</td><td>Jusqu’à la désinscription, et au plus 3 ans après l’inscription.</td></tr>
          </tbody>
        </table>
      </div>

      <h2>8. Tes droits</h2>
      <p>Tu peux à tout moment accéder à tes données, les rectifier, les effacer, en limiter le traitement, t’opposer à un traitement fondé sur l’intérêt légitime, retirer ton consentement, récupérer tes données dans un format réutilisable (portabilité) et donner des directives sur leur sort après ton décès.</p>
      <ul>
        <li><strong>Sans attendre</strong> : dans l’application, menu Profil, « Exporter mes données » (fichier JSON complet) et « Supprimer mon compte » (effacement immédiat et résiliation de l’abonnement).</li>
        <li><strong>Par email</strong> : {mail}. Une réponse est apportée sous un mois. Une preuve d’identité peut être demandée en cas de doute raisonnable.</li>
        <li><strong>Réclamation</strong> : tu peux saisir la CNIL, 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, <a href="https://www.cnil.fr/fr/plaintes">cnil.fr/fr/plaintes</a>.</li>
      </ul>

      <h2>9. Sécurité</h2>
      <ul>
        <li>Connexions chiffrées (HTTPS, HSTS), données chiffrées au repos chez l’hébergeur de la base.</li>
        <li>Secrets d’accès aux plateformes chiffrés en AES-256-GCM avec une clé distincte de la base de données.</li>
        <li>Cloisonnement par utilisateur dans la base (Row Level Security) : le navigateur ne peut lire que ses propres données, en lecture seule, sans les colonnes secrètes.</li>
        <li>Limites de débit contre les tentatives répétées, validation stricte des données reçues, adresses sortantes limitées aux services officiels.</li>
        <li>Mots de passe hachés par le service d’authentification, accès d’administration protégés.</li>
      </ul>
      <p>En cas de violation de données présentant un risque, Caldra notifie la CNIL sous 72 heures et prévient les personnes concernées sans délai si le risque est élevé (articles 33 et 34 du RGPD).</p>

      <h2>10. Mineurs</h2>
      <p>Caldra est réservé aux personnes majeures. Aucune donnée n’est collectée sciemment auprès d’un mineur ; un compte créé par un mineur est supprimé dès que Caldra en a connaissance.</p>

      <h2>11. Cookies</h2>
      <p>Caldra n’utilise que des cookies indispensables au fonctionnement du service. Le détail est sur la page <a href="/cookies">Cookies</a>.</p>

      <h2>12. Extension Chrome « Caldra pour Tradovate »</h2>
      <p>Cette extension facultative relie un compte Tradovate à Caldra. Elle ne s’exécute que sur la plateforme Tradovate (trader.tradovate.com, web.ninjatrader.com) et sur getcaldra.com, pour la liaison au compte.</p>
      <ul>
        <li><strong>Données lues</strong> : les exécutions et positions que la plateforme affiche déjà (contrat, sens, quantité, prix, horaires) et le nom des comptes de trading.</li>
        <li><strong>Données envoyées à Caldra</strong> : pour chaque trade, le symbole, le sens, la taille, les prix d’entrée et de sortie, les horaires et le P&amp;L ; le nom des comptes suivis et la version de l’extension (signal de présence, une fois par minute au plus).</li>
        <li><strong>Jamais collectées</strong> : identifiants et mot de passe Tradovate, jeton de session (il reste dans la page et sert seulement à lire la fiche d’un contrat auprès de Tradovate), soldes, historique de navigation, contenu des autres sites.</li>
        <li><strong>Stockage local</strong> : la clé de liaison Caldra et la liste des trades déjà envoyés (10 jours), dans le stockage de l’extension sur ton ordinateur.</li>
      </ul>
      <p>Ces données servent uniquement aux finalités de la section 3. Elles ne sont ni vendues, ni transmises à des tiers, ni utilisées à des fins publicitaires ou d’évaluation de solvabilité, conformément aux règles « Limited Use » du Chrome Web Store. L’extension ne passe aucun ordre. La déconnexion depuis Caldra ou la désinstallation de l’extension arrête immédiatement toute collecte.</p>

      <h2>13. Connexion directe Tradovate (NinjaTrader)</h2>
      <p>La connexion directe passe par le service officiel de NinjaTrader (protocole OAuth 2.1). Tu te connectes sur la page NinjaTrader et choisis les accès accordés ; Caldra ne voit jamais ton mot de passe.</p>
      <ul>
        <li><strong>Conservé par Caldra</strong> : les jetons d’accès délivrés par NinjaTrader, chiffrés en AES-256-GCM, le nom des comptes de trading et la liste des trades déjà importés (10 jours).</li>
        <li><strong>Données lues</strong> : la liste des comptes et l’historique des exécutions (contrat, sens, quantité, prix, horaires), depuis les serveurs de NinjaTrader, toutes les 15 secondes. Seuls les trades postérieurs à la connexion sont importés.</li>
        <li><strong>Jamais utilisé</strong> : passage, modification ou annulation d’ordres, réglages de risque, alertes. Caldra n’appelle que des fonctions de lecture.</li>
      </ul>
      <p>La déconnexion depuis Caldra efface les jetons. L’accès peut aussi être retiré à tout moment depuis Tradovate (Application Settings, App Permissions).</p>

      <h2>14. Modifications</h2>
      <p>Cette politique peut évoluer avec le service ou la loi. Toute modification importante est annoncée par email avant son entrée en vigueur. Version {LEGAL.termsVersion}.</p>
    </LegalShell>
  )
}
