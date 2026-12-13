# Violations de données : procédure et registre (RGPD, articles 33 et 34)

Une violation = destruction, perte, altération, divulgation ou accès non autorisé à des
données personnelles, par accident ou par malveillance.

## Procédure

1. **Contenir** (dans l'heure) : couper l'accès (révoquer la clé ou le jeton exposé,
   mettre l'app en maintenance si besoin, mode « Attack Challenge » Vercel ou
   « Under Attack » Cloudflare), conserver les traces (journaux Vercel, Supabase).
2. **Évaluer** : quelles données, combien de personnes, quelles conséquences
   possibles (usurpation, accès aux comptes de trading, perte financière).
3. **Notifier la CNIL sous 72 heures** après en avoir pris connaissance, sauf si la
   violation n'engendre vraisemblablement aucun risque : notifications.cnil.fr (une
   notification incomplète est possible, à compléter ensuite).
4. **Informer les personnes sans délai** si le risque est élevé (accès aux mots de
   passe investisseur, jetons, données de trading) : email clair, nature de la
   violation, conséquences, mesures prises, conseils (changer le mot de passe
   investisseur MT5, révoquer l'accès Tradovate ou cTrader depuis la plateforme).
5. **Documenter** ici chaque violation, même non notifiée.

## Rotation des secrets (si exposés)

| Secret | Où le changer | Effet |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase (API keys) puis Vercel et `.env` du VPS | Couper l'ancienne clé |
| `MT5_ENC_KEY` | Vercel et VPS, identique des deux côtés | Les secrets chiffrés doivent être re-saisis par les utilisateurs (ou re-chiffrés par un script) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe (Developers) puis Vercel | Paiements et webhook |
| `BREVO_API_KEY`, `ANTHROPIC_API_KEY`, `CRON_SECRET`, `INGEST_SECRET`, `CTRADER_CLIENT_SECRET`, `VAPID_PRIVATE_KEY` | Console du prestataire puis Vercel | `VAPID` : les abonnements push devront être refaits |
| Clés d'API des utilisateurs (`cal_…`) | Supprimer les lignes `api_keys` concernées | Les utilisateurs régénèrent leur clé |

## Registre des violations

| N° | Date de constat | Nature | Données et personnes | Conséquences | Mesures | Notification CNIL | Information des personnes |
|---|---|---|---|---|---|---|---|
| 1 | 13/12/2026 | Divulgation : le dépôt GitHub du code est public et son historique contient 3 adresses email personnelles (éditeur et 2 comptes de test ou VIP), ajoutées dans d'anciennes versions de `lib/plans.ts`, `lib/brevo.ts` et `scripts/seed-history.mjs` | 3 adresses email, sans autre donnée associée | Risque faible : adresses seules, pas de mot de passe ni de donnée de trading. Aucune clé ni secret trouvé dans l'historique (scan complet du 13/12/2026) | Code nettoyé (liste VIP lue dans la variable `CALDRA_VIP_EMAILS`), dépôt à passer en privé | Non : violation sans risque vraisemblable pour les personnes (article 33.1) | Non requis ; prévenir les 2 personnes par courtoisie |
