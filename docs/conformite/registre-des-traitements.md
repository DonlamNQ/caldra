# Registre des activités de traitement (RGPD, article 30)

Responsable du traitement : Alhamdou Koné, entrepreneur individuel (micro-entreprise),
SIREN 107 165 649, 47 rue Vivienne, 75002 Paris. Contact : contact@getcaldra.com.
Pas de délégué à la protection des données (non obligatoire). Mise à jour : 13/12/2026.

Personnes concernées pour tous les traitements : utilisateurs de Caldra (traders
majeurs, clients ou en essai), sauf mention contraire.

## T1. Comptes et authentification

- **Finalité** : créer le compte, se connecter, sécuriser l'accès.
- **Base légale** : exécution du contrat.
- **Données** : email, mot de passe haché (Supabase Auth), prénom, nom, téléphone et
  adresse si renseignés, date et version des conditions acceptées, majorité déclarée,
  dates de connexion.
- **Destinataires** : éditeur ; Supabase (hébergement) ; Amazon SES (emails de
  connexion).
- **Durée** : vie du compte ; effacement immédiat à la suppression ; compte inactif
  3 ans supprimé après avertissement.
- **Sécurité** : RLS, mots de passe hachés, limites de débit sur la connexion, liens
  email à usage unique (1 h).

## T2. Analyse comportementale de trading (cœur du service)

- **Finalité** : importer les trades, détecter les comportements à risque, alertes,
  score, profil comportemental (6 familles), journal, rapports PDF.
- **Base légale** : exécution du contrat.
- **Données** : trades (actif, sens, taille, prix, stop, P&L, horaires), comptes suivis,
  alertes, scores, règles, réglages des détecteurs, objectifs de challenge prop firm.
- **Profilage** : oui (évaluation du comportement), sans décision produisant des effets
  juridiques ou similaires (article 22 non applicable).
- **Destinataires** : éditeur ; Supabase ; Vercel ; Brevo (rapports par email).
- **Durée** : vie du compte.
- **Sécurité** : lecture seule côté navigateur limitée aux lignes de l'utilisateur,
  écriture uniquement par le serveur (clé service), validation des entrées.

## T3. Connexions aux plateformes de trading

- **Finalité** : lire automatiquement les trades (MT5, cTrader, Interactive Brokers,
  Tradovate, clé d'API).
- **Base légale** : exécution du contrat, à la demande de l'utilisateur.
- **Données** : identifiant et serveur MT5, mot de passe investisseur (chiffré
  AES-256-GCM), jeton Flex IBKR (chiffré), jetons OAuth Tradovate (chiffrés), jetons
  OAuth cTrader (côté serveur, non chiffrés au niveau applicatif : voir aipd.md),
  empreinte SHA-256 des clés d'API.
- **Destinataires** : éditeur ; VPS de synchronisation ; plateformes concernées.
- **Durée** : jusqu'à la déconnexion ou la suppression du compte.
- **Sécurité** : colonnes secrètes illisibles par le navigateur (droits par colonne),
  clé de chiffrement `MT5_ENC_KEY` hors base, accès en lecture seule aux plateformes.

## T4. Notifications

- **Finalité** : prévenir l'utilisateur d'une alerte (push, email, Telegram, Slack,
  Discord) et l'encourager (jalons, bilans), désactivable.
- **Base légale** : exécution du contrat.
- **Données** : abonnements push (adresse technique, clés), identifiants Telegram,
  webhooks Slack ou Discord, historique d'envoi (anti-doublon).
- **Destinataires** : services push des navigateurs (contenu chiffré de bout en bout),
  Brevo, Telegram, Slack, Discord (si configurés par l'utilisateur).
- **Durée** : jusqu'au retrait ou à la suppression du compte.
- **Sécurité** : seules les adresses officielles de ces services sont acceptées
  (protection contre les requêtes forgées côté serveur).

## T5. Débriefs rédigés par IA (plan Max)

- **Finalité** : résumé écrit de la session, de la semaine ou du mois.
- **Base légale** : exécution du contrat.
- **Données transmises** : chiffres agrégés et trades (actifs, résultats, horaires),
  alertes, règles. Aucun nom, email ni identifiant.
- **Destinataire** : Anthropic (États-Unis, clauses contractuelles types), pas
  d'entraînement sur ces données, suppression sous 30 jours.
- **Transparence** : mention « Rédigé par une IA » sous chaque débrief (règlement
  européen sur l'IA, article 50) et rappel « pas un conseil en investissement ».

## T6. Abonnements, paiement, facturation

- **Finalité** : essai, abonnement, paiement, factures, résiliation, rétractation,
  remboursement, rappel de fin d'essai.
- **Base légale** : exécution du contrat ; obligation légale (comptabilité, Code de la
  consommation).
- **Données** : identifiant client Stripe, plan, état, preuve d'acceptation des CGV et
  de la demande d'accès immédiat (métadonnées de l'abonnement Stripe) ; chez Stripe :
  nom, adresse de facturation, moyen de paiement.
- **Destinataires** : éditeur ; Stripe (également responsable de traitement pour la
  lutte contre la fraude).
- **Durée** : factures et preuves 10 ans (article L. 123-22 du Code de commerce).

## T7. Support et réclamations

- **Finalité** : répondre aux questions, réclamations, demandes de résiliation sans
  connexion et d'exercice des droits.
- **Base légale** : exécution du contrat ; obligation légale (droits RGPD).
- **Données** : identité, email, contenu des messages.
- **Destinataires** : éditeur ; Brevo (envoi) ; messagerie de contact@getcaldra.com.
- **Durée** : 3 ans après le dernier échange.

## T8. Sécurité du service

- **Finalité** : prévenir les abus et attaques, diagnostiquer les pannes.
- **Base légale** : intérêt légitime.
- **Données** : adresse IP, navigateur, URL, horodatage (journaux des hébergeurs),
  compteurs de débit en mémoire (1 minute).
- **Destinataires** : Vercel, Cloudflare, Supabase.
- **Durée** : quelques jours, 30 jours au plus.

## T9. Liste d'attente (avant lancement, traitement clos)

- **Finalité** : prévenir de l'ouverture du service.
- **Base légale** : consentement.
- **Données** : email (contacts Brevo).
- **Durée** : jusqu'à la désinscription, 3 ans au plus. Formulaire retiré le
  13/12/2026 : plus de nouvelle collecte.

## T10. Preuve des acceptations

- **Finalité** : prouver l'acceptation des CGU, CGV, confidentialité et de l'accès
  immédiat (droit de rétractation), et se défendre en cas de litige.
- **Base légale** : intérêt légitime ; obligation légale.
- **Données** : date, version, source (inscription, tarifs, application).
- **Durée** : vie du compte (Supabase) ; 10 ans avec l'abonnement (Stripe).
