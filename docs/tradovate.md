# Tradovate (futures) : connexion directe NinjaTrader (extension Chrome plus proposée)

État au 2026-12-12. **Voie principale : connexion directe** par le serveur MCP officiel de
NinjaTrader (OAuth 2.1, aucun accord partenaire nécessaire). **L'extension « Caldra pour
Tradovate »** (`/connect/tradovate/extension`) n'est plus proposée sur la page de connexion
depuis le 2026-12-12 : sa page reste pour qui l'utilise déjà, et elle redeviendrait la voie
de secours si NinjaTrader refusait les comptes prop firm. Une seule méthode à la fois par
utilisateur.

## Connexion directe (serveur MCP de NinjaTrader)

NinjaTrader a ouvert en septembre 2026 un serveur MCP (Model Context Protocol, bêta) pour
les comptes Tradovate et NinjaTrader : `https://mcp-demo.tradovateapi.com/mcp` et
`https://mcp-live.tradovateapi.com/mcp`. Il accepte l'inscription automatique des clients
OAuth (RFC 7591, `https://{env}.tradovateapi.com/auth/register`) : Caldra s'inscrit seul,
sans identifiants partenaire.

- **Contrainte** : seules les adresses de retour locales sont acceptées
  (`http://127.0.0.1:47917/caldra` ; getcaldra.com et vercel.app sont refusées :
  `invalid_redirect_uri`). Le trader approuve sur la page NinjaTrader, son navigateur affiche
  « site inaccessible » sur 127.0.0.1, il **colle l'adresse** dans Caldra. Le serveur vérifie
  `state` et `iss`, puis échange le code (PKCE S256, paramètre `resource` obligatoire, y
  compris au renouvellement).
- **Prop firms** : elles tournent sur l'environnement démo → choix « Prop firm, évaluation
  ou démo » = `demo`. NinjaTrader écrit que les comptes prop firm ne sont « pas encore pris
  en charge » : à valider avec un vrai compte. Si aucun compte n'est accessible, la page le
  dit et renvoie vers l'extension.
- **Jetons** : accès ~80 min, refresh ~26 h glissantes, **à usage unique** (rotation).
  Stockés chiffrés (`lib/secretCrypto.ts`, `MT5_ENC_KEY`). Le worker renouvelle 12 min avant
  l'expiration sous verrou (`refresh_lock_until`) : **un seul worker à la fois**.
- **Lecture** : `tradovate://account-list` (comptes), outil `fill_history` (exécutions des
  4 derniers jours, toutes les 15 s), `tradovate://product-catalog` (valeur du point). Les
  exécutions sont reconstruites en allers-retours par `extension/tradovate/core.js` (même
  code que l'extension), copies de trades ignorées (±5 s), rien avant `connected_at`.
  Format des exécutions lu de façon tolérante ; échantillons bruts dans la colonne `diag`.
- **Écriture** : jamais. Le trader décoche Trade, Manage Alerts, Manage Risk Settings sur
  la page de consentement. Révocable dans Tradovate : Application Settings, App Permissions.

```
/connect/tradovate  → POST /api/tradovate/mcp/start   (client DCR en cache, PKCE, state 20 min)
                    → page NinjaTrader (web.ninjatrader.com/oauth?env=…) → Approve
                    → adresse 127.0.0.1…?code=…&state=…&iss=… collée
                    → POST /api/tradovate/mcp/finish  (échange, lecture des comptes, clé
                       d'ingest « Tradovate-MCP-<env> », extension déliée)
worker/tradovate-mcp-worker.js (VPS, tâche CaldraTradovateWorker)
                    → jeton renouvelé, fill_history, core.js → POST /api/ingest (open + close)
```

Tables (migration `lib/migrations/tradovate_mcp.sql`, v2.26) : `tradovate_mcp_connections`
(une ligne par user et environnement ; côté client, colonnes d'état seulement, jamais
`select('*')`) et `tradovate_oauth_clients` (client inscrit par environnement, service role).

Tests : `npm run test:tradovate` (faux serveur OAuth + MCP, faux `/api/ingest`). Déploiement
du worker : `worker/SETUP-VPS.md` section 10 (une commande PowerShell).

## Extension Chrome (secours) : pourquoi elle existe

- L'API Tradovate n'est plus ouverte : les identifiants OAuth ne sont délivrés qu'aux
  partenaires validés de l'écosystème NinjaTrader, et la clé API personnelle exige un compte
  réel financé (1 000 $ minimum) plus 25 $/mois. **Les comptes prop firm et d'évaluation n'y
  ont pas droit.** C'est ce qui bloquait la première tentative.
- La plateforme web Tradovate (trader.tradovate.com, et NinjaTrader Web qui est le même code)
  reçoit en temps réel, par WebSocket, toutes les exécutions de tous les comptes de
  l'utilisateur, prop firm comprises, d'où que viennent les ordres (web, appli de bureau,
  mobile, TradingView).
- L'extension écoute ce flux dans le navigateur du trader, reconstruit chaque trade et
  l'envoie à `/api/ingest`. Aucun mot de passe ne transite par Caldra, rien n'est payé à
  Tradovate, aucun ordre n'est jamais passé. D'autres journaux de trading publiés sur le Chrome
  Web Store fonctionnent déjà ainsi.

## Architecture

```
trader.tradovate.com (onglet du trader)
  inject.js   (monde MAIN, document_start) : enveloppe window.WebSocket, recopie les trames
              du flux live/demo (/v1/websocket) ; garde le jeton de la page (ne sort jamais)
              et répond aux demandes de fiche contrat (nom, valeur du point)
  core.js     reconstruction des allers-retours (flat → flat par compte + contrat),
              P&L = (sortie moy. − entrée moy.) × qté × sens × valeur du point,
              anti-copie (même contrat, même sens, autre compte, ±5 s), positions de la veille
  content.js  (monde isolé) snapshot user/syncrequest + événements props → core.js →
              background ; heartbeat chaque minute
background.js (service worker) : liaison au compte Caldra, file d'attente avec reprises
              (registre des envois, une ouverture et une clôture par trade), POST
              /api/ingest et /api/tradovate/heartbeat
bridge.js    (pages Caldra) : la page /connect/tradovate détecte l'extension et lui remet
              une clé d'ingest dédiée (label 'Tradovate')
popup.*      statut, comptes suivis (tous ou un seul), dernier envoi, délier
```

Côté Caldra :

| Élément | Rôle |
|---|---|
| `app/connect/tradovate/page.tsx` | Assistant en 3 étapes : installer, relier, ouvrir Tradovate (statut en direct) |
| `POST /api/tradovate/link` | Session requise. Crée la clé `cal_…` (hash SHA-256), ligne `tradovate_accounts` en `pending` |
| `POST /api/tradovate/heartbeat` | Clé `Tradovate` requise. `last_sync_at`, comptes vus, version de l'extension |
| `POST /api/tradovate/disconnect` | Supprime la ligne et la clé (l'extension passe en « liaison révoquée ») |
| `tradovate_accounts` (v2.25) | Une ligne par user, `mode` extension ou oauth. Client : colonnes d'état seulement |
| `/api/ingest` | Une clôture complète désormais `size` et `entry_price` (position renforcée) |
| Dashboard, onglet Intégrations | Carte Tradovate : Connecté (signal < 3 min), Ouvre Tradovate, En pause |

Règles métier :
- Rien n'est envoyé pour un trade ouvert avant la liaison (pas d'import d'historique, comme MT5).
- Onglet fermé : les trades de la journée sont rattrapés à la réouverture (alertes en différé).
- Copieur de trades : par défaut tous les comptes sont suivis et les copies ignorées ; le popup
  permet de ne suivre qu'un compte.
- Symbole envoyé = racine du contrat (NQZ6 → NQ, MNQH7 → MNQ), P&L en dollars hors frais.

## Tester

```powershell
npm run test:tradovate
```

```powershell
npm run ext:tradovate
```

Le second régénère les icônes et `public/downloads/caldra-tradovate.zip` (à relancer après
chaque modification de `extension/tradovate`, en pensant à monter `version` dans le manifest).

Test de bout en bout avec un compte démo Tradovate (gratuit) :
1. `chrome://extensions`, Mode développeur, « Charger l'extension non empaquetée », dossier
   `extension/tradovate`.
2. Se connecter à Caldra, ouvrir `/connect/tradovate`, cliquer « Relier l'extension ».
3. Ouvrir trader.tradovate.com, se connecter, passer un ordre au marché puis le clôturer.
4. Vérifier : carte Tradovate « Connecté », trade ouvert puis fermé dans la Session, alertes.
   La console de l'onglet Tradovate affiche les messages `[Caldra]` (niveau Verbose).

## Publier sur le Chrome Web Store

1. Compte développeur : https://chrome.google.com/webstore/devconsole (5 $ une seule fois).
2. Nouvel élément : envoyer `public/downloads/caldra-tradovate.zip`.
3. Fiche : nom « Caldra pour Tradovate », catégorie Productivité (ou Outils), langue français,
   captures du popup et de la page de connexion (1280×800), icône 128 px
   (`extension/tradovate/icons/128.png`).
4. Objectif unique : « Envoyer les trades Tradovate de l'utilisateur à son compte Caldra pour
   analyser son comportement de trading en temps réel. »
5. Justification des autorisations :
   - `storage` : clé de liaison Caldra, liste des trades déjà envoyés (anti-doublon), compte suivi.
   - `alarms` : nouvel essai d'envoi chaque minute si le réseau coupe.
   - Accès à getcaldra.com et caldra-sable.vercel.app : envoi des trades au compte Caldra et
     liaison depuis la page de connexion.
   - Scripts sur trader.tradovate.com et web.ninjatrader.com : lecture des exécutions que la
     plateforme reçoit déjà ; lecture seule, aucun ordre passé.
   - Code distant : aucun.
6. Confidentialité : données « informations financières » (exécutions de trading), règles
   Limited Use cochées, politique : https://getcaldra.com/confidentialite (section 9).
7. Après validation : mettre le lien de la fiche dans `NEXT_PUBLIC_TRADOVATE_EXTENSION_URL`
   (Vercel). La page de connexion affiche alors « Ajouter à Chrome » au lieu du zip.

Microsoft Edge Add-ons (gratuit) accepte le même zip.

## Voie OAuth partenaire (abandonnée au profit du MCP)

La connexion directe MCP rend cette voie inutile. Le code reste (`/api/tradovate/connect`,
`/api/tradovate/callback`, `worker/tradovate-worker.js`) mais inactif sans `TRADOVATE_CLIENT_ID` / `TRADOVATE_CLIENT_SECRET`. Points à corriger dans le
worker avant tout déploiement : `fillPair/deps` attend l'id de position, le produit se lit via
`contractMaturity`, le `refresh_token` est à usage unique (rotation).

Demande à envoyer à partners@tradovate.com (ou formulaire vendeur de ninjatraderecosystem.com) :

> Subject: Partner API access request: Caldra (read-only trading behavior analytics)
>
> Hello,
>
> I am the founder of Caldra (https://getcaldra.com), a SaaS that monitors traders' behavior in
> real time (revenge sizing, overtrading, daily loss limits) and alerts them before they break
> their own rules or their prop firm's rules. Many of our users trade futures on Tradovate,
> mostly on prop firm evaluation and funded accounts.
>
> We would like to join the NinjaTrader Ecosystem partner program and obtain OAuth client
> credentials (authorization code with PKCE), read-only, to read the fills, orders and
> positions of users who explicitly authorize Caldra. Caldra never places, modifies or cancels
> orders.
>
> Could you tell us:
> 1. Whether a read-only analytics integration is eligible, given section 2(i) of the API
>    License Agreement ("You may not access or control customer accounts through the API
>    integration")?
> 2. Whether prop firm accounts (demo environment) are reachable through partner OAuth?
> 3. The fees, review process and technical requirements?
>
> Tokens are stored encrypted server side (AES-256-GCM), refresh tokens are rotated, data is
> hosted in the EU and processed under GDPR.
>
> Best regards,
> [Nom], Caldra
