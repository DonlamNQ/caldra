# Consommateurs : résiliation, rétractation, remboursement, réclamations

## Ce que fait l'application toute seule

| Étape | Mécanisme | Texte |
|---|---|---|
| Information avant commande | Page Tarifs, CGV, mention « Commande avec obligation de paiement » au-dessus du bouton Stripe (prix, essai, renouvellement, rétractation) | L. 221-5, L. 221-14 |
| Consentement | Case obligatoire : CGU, CGV, confidentialité, majorité, accès immédiat pendant le délai de rétractation. Preuve sur l'abonnement Stripe (`cgv_version`, `cgv_accepted_at`, `immediate_start`, `consent_source`) | L. 221-25 |
| Confirmation du contrat | Email à la souscription : prix, essai, renouvellement, résiliation, droit de rétractation, formulaire, vendeur, lien CGV | L. 221-13 |
| Rappel de fin d'essai | Email au moins 2 jours avant le premier prélèvement (cron quotidien, et webhook `trial_will_end` s'il est activé) | Bonne pratique, transparence |
| Résiliation en ligne | Bouton « Résilier mon abonnement » (Abonnement) et page `/resiliation`, avec ou sans connexion, lien en pied de page | L. 215-1-1, D. 215-1-1 et suivants |
| Confirmation de résiliation | Email avec la date de fin (webhook) | D. 215-1-3 |
| Garantie légale | Encadré officiel dans les CGV (annexe à l'article D. 211-4, texte du Journal officiel du 30/06/2022) | L. 224-25-1 et suivants |

## Demande de résiliation reçue sans connexion

Le formulaire de `/resiliation` envoie une copie au support avec le résultat :

- « résiliation enregistrée » : rien à faire, l'email de confirmation est parti.
- « aucun abonnement en cours trouvé » : retrouver le client dans Stripe (nom, autre
  email), résilier à l'échéance (Stripe, abonnement, « Annuler l'abonnement », à la fin
  de la période), puis répondre par écrit avec la date de fin.
- « erreur Stripe » : même traitement manuel, sous 2 jours ouvrés.

## Rétractation (14 jours après la souscription)

1. Accuser réception par email le jour même.
2. Pendant l'essai gratuit : annuler l'abonnement immédiatement dans Stripe, rien à
   rembourser.
3. Après le premier prélèvement : rembourser dans Stripe (Paiements, Rembourser)
   le montant payé moins la part du service fourni :
   `remboursement = montant payé × (jours restants dans la période / jours de la période)`,
   en comptant les jours à partir de la réception de la demande. Exemple : 19 € payés
   le 1er, demande reçue le 4 d'un mois de 30 jours : 19 × 27/30 = 17,10 €.
4. Annuler l'abonnement immédiatement.
5. Délai : remboursement sous 14 jours après la demande, sur la carte utilisée.
6. Répondre par écrit (montant, date, fin d'accès).

## Réclamations et médiation

- Répondre sous 15 jours (engagement des CGU et CGV).
- Si le désaccord persiste : donner les coordonnées du médiateur de la consommation
  (`LEGAL.mediator`, à renseigner après adhésion). Le consommateur a un an après sa
  réclamation écrite pour le saisir.
- La plateforme européenne de règlement en ligne des litiges a fermé le 20 juillet
  2025 : aucun lien à afficher.

## Changement de prix

Annoncer toute hausse par email au moins 30 jours avant le prélèvement concerné, avec
la possibilité de résilier sans frais. Créer un nouveau prix dans Stripe et migrer
les abonnements à la date annoncée.

## Factures

Réglages Stripe (Facturation, Factures) : SIREN, adresse, mention « TVA non applicable,
art. 293 B du CGI ». Les factures sont accessibles dans « Gérer l'abonnement ».
