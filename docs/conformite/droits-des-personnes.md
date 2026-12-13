# Traiter une demande d'exercice des droits (RGPD, articles 12 à 22)

Délai de réponse : **un mois** à compter de la réception (prolongeable de deux mois
pour une demande complexe, en prévenant la personne dans le premier mois). Gratuit.

## Libre-service (à rappeler dans la réponse)

- Menu Profil : « Exporter mes données » (`/api/account/export`, fichier JSON avec
  compte, règles sans secrets, trades, alertes, connexions, appareils de notification,
  historique de notifications) et « Supprimer mon compte ».
- Page `/resiliation` : export et suppression restent accessibles même sans
  abonnement en cours.

## Procédure par email

1. Vérifier que la demande vient de l'adresse du compte. Sinon, répondre à l'adresse
   du compte pour confirmation. Ne demander une pièce d'identité qu'en cas de doute
   sérieux.
2. Accès ou portabilité : se connecter au tableau de bord Supabase, ou demander à la
   personne d'utiliser l'export ; à défaut, exporter les lignes de ses tables
   (`user_id`) et lui envoyer le fichier.
3. Rectification : la plupart des champs se modifient dans l'application (Profil,
   Règles) ; sinon, corriger dans Supabase.
4. Effacement : la personne supprime son compte elle-même (menu Profil ou page
   `/resiliation`). Sinon : résilier l'abonnement dans Stripe, puis supprimer
   l'utilisateur dans Supabase (Authentication, Users) ; toutes les tables liées sont
   effacées en cascade. Les factures restent chez Stripe (obligation légale), le dire
   dans la réponse.
5. Opposition ou limitation : désactiver le traitement concerné (notifications,
   débriefs) ou geler le compte.
6. Noter la demande et la date de réponse dans un tableau (date, personne, droit,
   réponse, date de réponse).

## Modèle de réponse (effacement)

> Bonjour, ton compte Caldra et toutes les données associées (trades, alertes, règles,
> connexions aux plateformes) ont été supprimés le [date]. Ton abonnement est résilié,
> sans nouveau prélèvement. Les factures déjà émises sont conservées 10 ans par notre
> prestataire de paiement, comme la loi l'impose. Tu peux saisir la CNIL (cnil.fr) si
> tu estimes que ta demande n'a pas été correctement traitée.

## Décès

Directives post-mortem (loi Informatique et Libertés, article 85) : sur demande d'un
héritier avec acte de décès, supprimer le compte et résilier l'abonnement.
