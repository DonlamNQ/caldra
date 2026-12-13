# Durées de conservation et purges

| Données | Durée | Mécanisme |
|---|---|---|
| Compte, trades, alertes, règles, connexions | Vie du compte | `DELETE /api/account/delete` : résilie l'abonnement Stripe, puis supprime l'utilisateur (suppression en cascade des tables liées), email de confirmation |
| Compte inactif | 3 ans sans activité | À coder avant avril 2029 (spécification ci-dessous) |
| Factures, preuve d'acceptation des CGV | 10 ans | Conservées par Stripe (client marqué `caldra_account_deleted_at` à la suppression) |
| Support | 3 ans après le dernier échange | Purge manuelle annuelle de la boîte contact@getcaldra.com |
| Journaux des hébergeurs | Quelques jours, 30 jours au plus | Rétention par défaut de Vercel, Supabase et Cloudflare |
| Liste d'attente Brevo | 3 ans au plus après l'inscription | Suppression manuelle dans Brevo |
| Débriefs IA chez Anthropic | 30 jours | Politique d'Anthropic |
| Compteurs de débit | 1 minute | Mémoire du middleware |

## Spécification de la purge des comptes inactifs

À ajouter au cron quotidien `app/api/cron/daily-nudges/route.ts` :

1. Activité d'un compte = la plus récente de ces dates : `last_sign_in_at`,
   `updated_at` de l'utilisateur (mis à jour chaque jour d'ouverture par `markSeen`),
   dernier `entry_time` de ses trades. Jamais de purge pour un compte avec un
   abonnement Stripe en cours ou dans la liste VIP.
2. Activité de plus de 3 ans moins 30 jours et pas encore prévenu : email
   d'avertissement (« ton compte sera supprimé le … ; connecte-toi pour le garder »),
   marquer `user_metadata.caldra_inactivity_warned_at`.
3. Prévenu depuis plus de 30 jours et toujours inactif : même suppression que
   `/api/account/delete`.
4. Tester d'abord en mode simulation (liste sans suppression) sur la production.
