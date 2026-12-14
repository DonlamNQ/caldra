# Sécurité : mesures en place et hygiène

## En place (13/12/2026)

- **Base Supabase** (migration v2.28) : RLS sur toutes les tables, une policy de
  lecture par table limitée à l'utilisateur, aucune écriture depuis le navigateur,
  aucun accès anonyme, colonnes secrètes masquées par des droits par colonne (mots de
  passe chiffrés, jetons, empreintes de clés, webhooks, bot Telegram), fonctions de
  trigger non appelables. Anciennes tables (`profiles`, `session_scores`,
  `ctrader_connections` avec des jetons cTrader en clair) supprimées définitivement
  le 13/12/2026 (migration v2.29).
- **Écritures** : uniquement par le serveur (clé service), jamais exposée au navigateur.
- **Entrées** : valeurs bornées (règles), formats vérifiés (fuseau horaire, heures,
  serveur MT5, jetons), tailles limitées, messages d'erreur génériques (aucun détail
  interne renvoyé).
- **Sorties** : webhooks Slack ou Discord, Telegram et notifications push limités aux
  adresses officielles, sans suivi de redirection, avec délai d'attente.
- **Limites de débit** (middleware) : par IP réelle (`cf-connecting-ip`) et par clé
  d'ingest ; connexion, inscription, support, paiement, résiliation, export,
  suppression, connexions aux plateformes.
- **OAuth** : jeton anti-falsification (state) lié à l'utilisateur pour cTrader et
  Tradovate.
- **Chiffrement** : HTTPS partout (HSTS avec preload), AES-256-GCM pour les secrets des
  plateformes (clé `MT5_ENC_KEY` hors base, identique Vercel et VPS).
- **En-têtes** : CSP stricte (aucun script ou police externe, `object-src 'none'`,
  `frame-ancestors 'none'`, `form-action` limité), `X-Frame-Options`, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, pas de cache
  sur les API.
- **Région** : fonctions Vercel à Francfort (`vercel.json`), à côté de la base.
- **Crons** : refus sans `CRON_SECRET`.
- **Signalement** : `/.well-known/security.txt`.
- **Historique Git** scanné : aucune clé ni aucun secret.

## Hygiène des accès (éditeur)

- Double authentification sur GitHub, Vercel, Supabase, Stripe, Cloudflare, Brevo, AWS,
  Anthropic et la boîte contact@getcaldra.com.
- Variables Vercel sensibles en type « Sensitive ».
- `.env.local` jamais commité (vérifié dans tout l'historique).
- VPS : Windows à jour, bureau à distance protégé (mot de passe long, port non
  standard ou liste d'IP), `.env` lisible par l'administrateur seul.

## Sauvegardes

Supabase Pro depuis le 14/12/2026 (instance Micro) : sauvegarde automatique chaque jour,
conservée 7 jours, restaurable depuis le tableau de bord de Supabase. Pour garder une
copie plus ancienne ou hors de Supabase, faire en plus un export de la base :

```
npx supabase db dump --db-url "<chaîne de connexion de Supabase, Settings, Database>" -f caldra-AAAA-MM-JJ.sql
```

Le ranger chiffré (archive protégée par mot de passe) hors de l'ordinateur de travail,
garder 4 semaines, puis supprimer.

## Dépendances

`npm audit` à chaque mise à jour ; Next.js 14 n'a plus de correctifs : prévoir la
migration vers une version maintenue (voir le récapitulatif de l'audit).
