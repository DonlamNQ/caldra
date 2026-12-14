# Caldra — Guide Claude Code

SaaS de monitoring comportemental pour traders. Analyse chaque trade en temps réel et déclenche des alertes (revenge sizing, re-entrées impulsives, drawdown, overtrading).

---

## Stack

| Couche | Techno |
|---|---|
| Framework | Next.js 15.5 App Router (React 19) |
| Auth + DB + Realtime | Supabase (`@supabase/ssr` v0.3.0) |
| Billing | Stripe |
| IA coaching | Anthropic SDK (`claude-sonnet-4-6`) |
| Langage | TypeScript strict=false |
| Style | Inline styles (pas de Tailwind, pas de CSS modules) |

---

## Architecture des fichiers

```
caldra/
├── app/
│   ├── page.tsx                      # Landing page (public)
│   ├── login/
│   │   ├── page.tsx                  # Formulaire login (Client Component)
│   │   └── actions.ts                # Server Action signInWithPassword → redirect
│   ├── signup/
│   │   ├── page.tsx                  # Formulaire signup (Client Component)
│   │   └── actions.ts                # Server Action signUp → redirect ou confirm
│   ├── auth/callback/route.ts        # Échange code Supabase → session → redirect
│   ├── onboarding/
│   │   ├── page.tsx                  # Server Component — skip si règles existent, sauf ?step=platform
│   │   │                             #   (retour depuis une page de connexion : reprise à la dernière étape)
│   │   └── OnboardingWizard.tsx      # Parcours « une question par écran » (compte, challenge en 1 ou 2
│   │                                 #   étapes, capital, règles du challenge en %, style, difficultés,
│   │                                 #   risque, horaires, récap, notifications, plateforme) → trading_rules.
│   │                                 #   Pas d'avance auto : on choisit puis on appuie sur Continuer.
│   │                                 #   Pas de description sous les questions. Réponse libre (ligne « Autre »,
│   │                                 #   bornes du formulaire Règles) : taille, perte du jour, risque par trade,
│   │                                 #   « Mes horaires ». Style : 5 choix sans saisie (Scalping, Day trading,
│   │                                 #   Swing, Un peu de tout, Je débute). Pertes d'affilée : 2 à 5 seulement
│   │                                 #   (aussi dans Règles et /api/rules). Vers une page de connexion, l'entrée
│   │                                 #   d'historique devient /onboarding?step=platform et la page reçoit
│   │                                 #   from=onboarding. ?preview=1 = aperçu sans enregistrement
│   ├── connect/
│   │   ├── ConnectShell.tsx          # Coque commune des pages de connexion (même style que l'onboarding) ;
│   │   │                             #   Retour vers l'onboarding si from=onboarding, sinon vers les Intégrations
│   │   ├── mt5/page.tsx              # Connexion MT5 (numéro, serveur, mot de passe investisseur)
│   │   ├── ibkr/page.tsx             # Connexion IBKR (token Flex + ID de requête)
│   │   └── tradovate/page.tsx        # Connexion Tradovate directe (OAuth NinjaTrader, adresse 127.0.0.1 collée) ;
│   │                                 #   tradovate/extension/page.tsx = extension Chrome (plus proposée, gardée pour qui l'utilise déjà)
│   ├── dashboard/
│   │   ├── page.tsx                  # Server Component — charge alertes/trades du jour
│   │   └── DashboardClient.tsx       # Shell (barre latérale NAV_GROUPS + shellCss ; sur mobile : barre
│   │                                 #   d'icônes flottante en bas + bouton Configuration), écran SessionLive
│   │                                 #   (ScoreDial, garde-fous, courbe, alertes, trades), Realtime Supabase,
│   │                                 #   SessionLine (rAF), PnlChart, grille 9 détecteurs
│   │                                 #   ⚠️ alertes + analytics sont intégrés ICI (plus de
│   │                                 #   pages /alerts ni /analytics séparées)
│   ├── billing/
│   │   ├── page.tsx                  # Server Component — charge plan depuis user_profiles
│   │   └── BillingClient.tsx         # Plans Free/Pro/Team, Stripe checkout/portal
│   ├── pricing/page.tsx              # Page tarifs (public)
│   ├── onboarding, pricing, support, forgot-password, reset-password   # pages standalone
│   ├── mentions-legales, cgu, cgv, confidentialite, cookies   # pages légales : gabarit components/site/LegalShell.tsx,
│   │                                 #   identité du vendeur et version des conditions dans lib/legal.ts
│   ├── resiliation/                  # « Résilier votre contrat » (art. L215-1-1) : avec ou sans connexion,
│   │                                 #   export et suppression du compte même sans abonnement
│   └── api/
│       ├── ingest/route.ts           # POST — ingest trades via x-caldra-key
│       ├── rules/route.ts            # GET/PUT — trading_rules
│       ├── session/route.ts          # GET — session stats du jour
│       ├── api-key/route.ts          # GET/POST/DELETE — gestion clés API
│       ├── sentinel/route.ts         # POST — débrief IA Sentinel (Anthropic)
│       ├── debrief/route.ts          # POST — débrief IA
│       ├── waitlist/route.ts         # POST — contact Brevo (waitlist)
│       ├── account/delete/route.ts   # POST — suppression de compte
│       ├── push/subscribe/route.ts   # POST — abonnement web push
│       ├── mt5-ea/route.ts           # GET — Expert Advisor MetaTrader 5
│       ├── report/weekly/route.ts    # GET — rapport hebdo (PDF)
│       ├── cron/weekly-report/route.ts # POST — cron rapport hebdo
│       ├── ctrader/                  # connect / callback / disconnect (OAuth cTrader)
│       ├── tradovate/                # mcp/start + mcp/finish + mcp/disconnect = connexion directe (serveur MCP
│       │                             #   NinjaTrader) ; link / heartbeat / disconnect = extension ;
│       │                             #   connect + callback = OAuth partenaire (inactif)
│       └── billing/
│           ├── checkout/route.ts     # POST/GET : Checkout (case CGV obligatoire) ou changement de plan sur l'abonnement en cours
│           ├── portal/route.ts       # POST : lien Stripe Customer Portal (factures, carte)
│           ├── cancel/route.ts       # GET état du contrat / POST résiliation à l'échéance (connecté)
│           ├── cancel-request/route.ts # POST : résiliation sans connexion (réponse toujours ok, copie au support)
│           └── webhook/route.ts      # POST : Stripe webhook (plan, emails de contrat, fin d'essai, résiliation)
├── components/
│   ├── AppShell.tsx                  # Layout sidebar partagé (toutes les pages authentifiées)
│   ├── AppHeader.tsx                 # Header legacy (encore utilisé dans dashboard/alerts/analytics)
│   ├── AlertPanel.jsx                # (legacy)
│   └── dashboard/
│       ├── ScoreRing.tsx             # SVG ring score 0-100
│       ├── AlertFeed.tsx             # Feed alertes avec badge level + animation
│       └── TradeLog.tsx              # Table trades du jour
├── lib/
│   ├── engine.ts                     # 9 détecteurs comportementaux → INSERT alerts
│   ├── alertLabels.ts                # Mapping type d'alerte → libellé FR (UI)
│   ├── notifContent.ts               # Textes des notifications (push, Discord, Slack, Telegram, toast)
│   ├── alertIcons.ts                 # Glyphes SVG par type d'alerte (aide, toast, PNG des notifs)
│   ├── alertFamilies.ts              # 6 familles d'alertes (tilt, euphorie, refus de perdre, risque,
│   │                                 #   limites du jour, cadre) → hexagone « Profil comportemental »
│   ├── economic-calendar.ts          # Fenêtres news pour le détecteur news_trading
│   ├── propfirms.ts                  # Presets prop firm + règles « Personnalisé » (prop_firm='custom',
│   │                                 #   valeurs dans detector_config.__propfirm : steps, daily, total,
│   │                                 #   target1, target2, minDays). Toujours passer par resolvePropFirm()
│   ├── brevo.ts / push.ts            # Emails Brevo / web push
│   ├── legal.ts                      # Identité légale (éditeur, SIREN, hébergeurs, médiateur, termsVersion) : source unique
│   ├── billing.ts                    # Stripe : abonnement en cours, résiliation à l'échéance, rappel de fin d'essai, origine sûre
│   ├── emailLayout.ts                # Mise en page commune des emails (style de l'app, replyTo support)
│   ├── pdf/WeeklyReport.tsx          # Rapport PDF mensuel et hebdo (style sombre de l'app, Geist embarquée dans pdf/fonts/)
│   ├── schema.sql                    # Schéma complet Supabase v2 (à exécuter en SQL Editor)
│   ├── supabase/
│   │   ├── client.ts                 # createBrowserClient (Client Components)
│   │   └── server.ts                 # createServerClient (Server Components / Actions)
│   ├── detector.js                   # (legacy — utilisé par /api/detect)
│   ├── ai-analyzer.js                # (legacy — analyse IA pour alertes critiques)
│   └── supabase.js                   # (legacy — utilisé par /api/detect)
├── extension/tradovate/              # Extension Chrome MV3 « Caldra pour Tradovate » : lit le flux WebSocket
│                                     #   de trader.tradovate.com, reconstruit les trades (core.js) → /api/ingest.
│                                     #   npm run test:tradovate | npm run ext:tradovate (zip → public/downloads)
│                                     #   Doc complète + publication Chrome Web Store : docs/tradovate.md
├── middleware.ts                     # Auth guard + session refresh Supabase + limites de débit par IP (cf-connecting-ip)
├── docs/conformite/                  # Registre RGPD, analyse d'impact, sous-traitants, durées, droits, violations,
│                                     #   sécurité, consommateurs ; README = actions restantes côté propriétaire
├── .env.local                        # Variables d'env (ne JAMAIS committer)
├── .env.local.example                # Template variables d'env
└── tasks.json                        # Suivi des sprints
```

---

## Base de données Supabase (schéma v2)

Fichier de référence : `lib/schema.sql` — **exécuter dans Supabase SQL Editor avant tout test**.

### Tables

```sql
user_profiles   -- plan (free/pro/team), stripe_customer_id, stripe_subscription_id
trading_rules   -- règles par user : drawdown, pertes consécutives, horaires, max trades
api_keys        -- clés API per-user : key_hash (SHA-256), key_prefix (display)
trades          -- user_id, symbol, direction, size, entry_price, exit_price, pnl, entry_time
alerts          -- user_id, trade_id, type, level (1/2/3), message, detail (jsonb), session_date
```

### Trigger automatique
Un trigger `on_auth_user_created` crée une ligne `user_profiles` à chaque signup.

### Realtime
`alerts` est ajoutée à `supabase_realtime` publication → le dashboard se met à jour en live.

---

## Auth flow

```
Signup  → app/signup/page.tsx (CLIENT-SIDE, createBrowserClient)   ← NE PAS passer en Server Action
           → supabase.auth.signUp()                                      le code-verifier PKCE doit être
           → si session immédiate : window.location.href = '/onboarding' écrit dans document.cookie AVANT
           → sinon : affiche "vérifiez votre email"                      toute navigation

Email   → modèles Caldra (docs/supabase-email-templates.md) : /auth/callback?token_hash=…&type=…
confirm    → verifyOtp : la session s'ouvre dans le navigateur où le lien est cliqué (autre appareil OK)
           → ancien lien {{ .ConfirmationURL }} : ?code=… → exchangeCodeForSession ; si le code-verifier
             manque (lien ouvert dans un autre navigateur), caldra_claim_auth_code (SQL v2.27,
             service_role) retrouve le compte et ouvre SA session, jamais celle déjà ouverte
           → #access_token (flux implicite, email renvoyé) → /auth/confirm (setSession côté client)
           → erreur Supabase (?error_code=otp_expired…) → /login?error=… avec bouton de renvoi
           → destination : trading_rules ? /dashboard : /onboarding ; recovery → /reset-password
           → middleware : / avec code, token_hash ou error_code → /auth/callback

Login   → app/login/actions.ts (Server Action)   ← IMPORTANT : Server Action obligatoire
           → supabase.auth.signInWithPassword()       pour que Set-Cookie soit dans la réponse
           → vérifie trading_rules → redirect('/onboarding') si 0 règles, sinon redirect('/dashboard')
           → next param honoré si fourni et ≠ /login

Logout  → window.location.href = '/login'  (dans AppHeader, DashboardClient, etc.)
           NE PAS utiliser router.push() + router.refresh() → crée des boucles de redirection
```

### Pourquoi Server Action pour le login (ne pas changer)
`@supabase/ssr v0.3.0` écrit la session en chunks asynchrones via `document.cookie`. Si on navigue côté client avant que tous les chunks soient écrits, le middleware ne voit pas la session et redirige en boucle vers `/login`. Avec un Server Action, le `Set-Cookie` est posé dans les headers de la réponse HTTP — le middleware le voit immédiatement.

---

## Endpoint `/api/ingest`

L'endpoint principal que les plateformes de trading appellent pour envoyer des trades.

```bash
POST /api/ingest
Header: x-caldra-key: cal_xxxxxxxxxxxxxxxxxxxx

{
  "symbol": "ES",
  "direction": "long",
  "size": 2,
  "entry_price": 5210.50,
  "exit_price": 5198.25,
  "entry_time": "2026-03-31T09:45:00Z",
  "exit_time": "2026-03-31T10:12:00Z",
  "pnl": -24.50
}
```

- Valide `x-caldra-key` via hash SHA-256 → table `api_keys` → résout `user_id`
- `user_id` n'est PAS dans le body (sécurité)
- Appelle `analyzeTradeForAlerts()` dans `lib/engine.ts` → INSERT dans `alerts`
- Le dashboard se met à jour via Supabase Realtime

### 23 détecteurs dans `lib/engine.ts`

Répartis en deux familles : ceux liés à l'**entrée** (`entryBehaviorAlerts`, tournent à
l'ouverture ET à la fermeture pour les flux closed-only comme cTrader) et ceux liés à la
**fermeture** (`analyzeClosedTrade`, besoin du pnl/exit).

| Détecteur | Level | Famille | Condition |
|---|---|---|---|
| `outside_session` | 1 | entrée | trade hors `session_start`–`session_end` |
| `revenge_sizing` | 2 | entrée | size > last_size × 1.5 après une perte (tout symbole) |
| `immediate_reentry` | 1 | entrée | < `min_time_between_entries_sec` après la sortie |
| `overtrading` | 1/2 | entrée | ≥ 80%/100% de `max_trades_per_session` |
| `averaging_down` | 3 | entrée | re-prise même symbole+sens dont les 2 dernières sur ce setup ont perdu (trades intercalés ignorés, un gain reset, taille indifférente) |
| `euphoria_sizing` | 2 | entrée | size > last_size × 1.5 après un **gain** |
| `accelerating_frequency` | 2 | entrée | écart entre entrées < 40% de la médiane, session perdante (≥4 trades) |
| `end_of_day_desperation` | 2 | entrée | entrée dans les 10 min avant `session_end`, session déjà perdante |
| `news_trading` | 2 | entrée | trade à ±10 min d'une news à fort impact (`lib/economic-calendar.ts`) |
| `unfamiliar_symbol` | 1 | entrée | symbole hors des instruments habituels (fenêtre 15 j, min 8 trades d'historique) |
| `consecutive_losses` | 2 | ferm. | ≥ `max_consecutive_losses` pertes d'affilée |
| `drawdown_alert` | 2/3 | ferm. | PnL session < 80%/100% du drawdown max |
| `stop_not_respected` | 2 | ferm. | perte réalisée > `max_risk_per_trade_pct` (stop non tenu) |
| `risk_exceeded` | 2 | ferm. | risque planifié (entrée→stop) > `max_risk_per_trade_pct` |
| `overleverage` | 2/3 | ferm. | levier notionnel > `max_leverage` (défaut 30×) |
| `no_stop` | 2 | ferm. | trade fermé sans stop — **opt-in** via `require_stop_loss` |
| `cut_winners_hold_losers` | 2 | ferm. | durée moy. gagnants < 50% des perdants (≥2 de chaque) |
| `drawdown_override` | 3 | ferm. | continue à trader après avoir franchi le drawdown max |
| `hot_reversal` | 2 | entrée | retour < 300 s sur le MÊME actif en sens OPPOSÉ après une perte — **masque** `immediate_reentry` |
| `daily_target_reached` | 2 | entrée | objectif de gain du jour atteint (`detector_config.daily_target_reached.target` en €, 0 = off) et le trader continue |
| `position_stacking` | 2 | entrée (open only) | ≥ 3 positions OUVERTES simultanées même actif + même sens — **cTrader/MT5 seulement** (IBKR n'envoie pas l'état ouvert → silencieux) |
| `profit_giveback` | 2 | ferm. | après un pic ≥ 1,5 % du capital, le trader rend ≥ 50 % du pic (sur trade perdant) |
| `last_cartridge` | 2 | ferm. | une perte de plus au risque max atteindrait la limite de perte du jour — **masquée** par `drawdown_alert` |

Réglages optionnels lus avec défaut (pas de migration DB obligatoire) : `max_leverage`
(défaut 30), `require_stop_loss` (défaut off → `no_stop` désactivé), objectif de gain du
jour (`detector_config.daily_target_reached.target`, défaut 0 = off).

Masquage anti-doublon (`REDUNDANT_WHEN` dans `engine.ts`) : une alerte faible est retirée
quand une alerte plus précise du même trade est présente (`revenge_sizing`←`averaging_down`,
`drawdown_alert`←`drawdown_override`, `immediate_reentry`←`hot_reversal`, `last_cartridge`←`drawdown_alert`).

**Une seule notification par trade et par canal** (`saveAndNotify`) : push, webhook
Slack/Discord et Telegram envoient UN message groupé par trade dans tous les modes (prop
firm compris). Niveau = alerte la plus grave, titre = alerte principale, les autres sont
nommées en fin de corps (« Autres alertes sur ce trade : x, y et N autres. »). Textes
centralisés dans `lib/notifContent.ts` (`alertNotif`, `groupNotif`) : ton naturel au
tutoiement, phrases chiffrées, pas d'emoji, pas de « Aussi ». Icône par type
(`notifIcon` → `public/notif/<type>.png`, glyphes de `lib/alertIcons.ts`, PNG générés par
`node scripts/gen-notif-icons.mjs`). Sur iPhone, iOS impose « de Caldra » et l'icône de
l'app : les icônes par alerte ne s'affichent que sur Android et ordinateur. Envoi dans
`sendWebhookAlertGroup` / `sendTelegramAlertGroup` (`lib/brevo.ts`). L'email reste
1/session par type critique (inchangé).

Libellés FR centralisés dans `lib/alertLabels.ts` (`alertLabel(type)`) — réutilisés par
`AlertFeed` et la grille de métriques du dashboard. **Tout nouveau détecteur doit être
ajouté à : `engine.ts` (logique) + `lib/alertFamilies.ts` (sa famille) + `lib/notifContent.ts` (`alertNotif`, texte des notifs) +
`lib/alertIcons.ts` (icône, puis `node scripts/gen-notif-icons.mjs`) + `alertLabels.ts` (libellé) +
`alertTechnical.ts` (détail feed) + `alertConsequences.ts` (conséquence) + `lib/detectors.ts`
(`DETECTOR_DEFS` on/off + seuils) + la grille du dashboard + la liste de l'onglet Aide
(`SupportPanel`) + `lib/plans.ts`
(`MAX_ONLY_DETECTORS` si réservé au plan Max).**

---

## Score de session

Calculé côté client ET serveur (fonction dupliquée — à extraire si besoin) :

```ts
score = 100 - Σ(deductions)
// level 3 → -18 pts | level 2 → -8 pts | level 1 → -3 pts
// min = 0
```

---

## Billing Stripe

### Routes
- `POST /api/billing/checkout` — crée une Checkout Session, retourne `{ url }`
- `POST /api/billing/portal` — retourne le lien Customer Portal Stripe
- `POST /api/billing/webhook` — reçoit les events Stripe, met à jour `user_profiles.plan`

### Events traités
- `checkout.session.completed` → set plan + stripe_subscription_id
- `customer.subscription.updated` → update plan selon price ID
- `customer.subscription.deleted` → downgrade vers `free`

### Plans
| Plan en DB | Nom affiché | Prix | Notes |
|---|---|---|---|
| `pro` | Pro | 19€/mois | 14 détecteurs (dont revenge sizing), rapport mensuel, historique illimité |
| `max` | Max | 29€/mois | 23 détecteurs, mode prop firm, débriefs IA (jour/semaine/mois), rapport hebdo, règles configurables, alertes Telegram |

`STRIPE_PRO_PRICE_ID` → plan `pro` / `STRIPE_MAX_PRICE_ID` → plan `max` (fallback lecture : `STRIPE_SENTINEL_PRICE_ID`).

> Renommage `sentinel` → `max` (migration `lib/schema.sql` v2.8). L'ancienne valeur `sentinel` reste tolérée en lecture (`lib/plans.ts` → `isMaxPlan`). **Sentinel** reste le nom de la *feature/onglet IA*, débloquée par le plan Max.

### Gating par plan — `lib/plans.ts` (source unique)
- `isMaxPlan(plan)` / `isPaidPlan(plan)` / `normalizePlan(plan)`
- `MAX_ONLY_DETECTORS` : `averaging_down`, `euphoria_sizing`, `accelerating_frequency`, `cut_winners_hold_losers`, `drawdown_override`, `news_trading`, `profit_giveback`, `daily_target_reached`, `position_stacking` (+ `consistency_rule`, `near_target_oversizing` prop firm). Les autres détecteurs sont inclus dès Pro — dont `revenge_sizing` (problème n°1 des traders, dans Pro à dessein), `last_cartridge` et `hot_reversal`.
- Filtrage appliqué dans `lib/engine.ts` → `saveAndNotify` (avant `suppressRedundant`) : si `!isMax`, on retire les types `MAX_ONLY_DETECTORS`.
- Historique **illimité sur les deux plans** (pas de rétention par plan — différenciation uniquement sur détecteurs + IA).

### Trial & codes promo (Stripe)
- Checkout : `trial_period_days: 7` + `payment_method_collection: 'always'` (CB obligatoire dès l'essai, débit auto à J+7) + `allow_promotion_codes: true`.
- Early adopters −25 % à vie (Pro 14,25€ / Max 21,75€), **limité aux 25 premiers inscrits** : coupon Stripe `caldra-early-25-forever` (`duration: forever`, percent_off 25, max_redemptions 25) + code promo START25. Le champ "code promo" s'affiche au checkout.

---

## Variables d'environnement

Copier `.env.local.example` → `.env.local` et remplir :

```bash
# Supabase (Project Settings → API)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Anthropic
ANTHROPIC_API_KEY=

# Stripe (dashboard.stripe.com → Developers → API Keys)
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRO_PRICE_ID=          # Price ID du produit Pro 19€/mois
STRIPE_SENTINEL_PRICE_ID=     # Price ID du produit Sentinel 39€/mois

# App (pour les redirects Stripe en production)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Supabase Dashboard — configuration requise

### Authentication → URL Configuration
```
Site URL:      https://getcaldra.com          (prod)
               http://localhost:3000          (dev)
Redirect URLs: https://getcaldra.com/**
               http://localhost:3000/**
```

### SQL Editor
Exécuter `lib/schema.sql` en entier pour créer les tables, triggers, RLS et realtime.

---

## Stripe — configuration requise

1. Créer deux produits (Pro 19€/mois, Max 29€/mois) → copier les Price IDs dans `.env.local` et Vercel
2. Ajouter un webhook endpoint :
   - URL : `https://getcaldra.com/api/billing/webhook`
   - Events : `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`
3. Copier le Webhook Secret dans `STRIPE_WEBHOOK_SECRET`
4. ✅ Webhook validé en prod — retourne `{ "received": true }`

---

## Commandes

```bash
# Développement
npm run dev          # Lance sur http://localhost:3000

# Build
npm run build        # Build production
npm run start        # Lance le build production

# TypeScript
npx tsc --noEmit     # Vérifie sans compiler (0 erreur attendue)
```

---

## Conventions de code

- **Pas de Tailwind** — tout en inline styles avec des objets `React.CSSProperties`
- **Palette** : bg `#08080d`, card `#0d0d1a`, border `#1e1e35`, text `#e2e8f0`, muted `#475569`
- **Server Actions** pour toutes les mutations auth (login, signup) — jamais `router.push + router.refresh`
- **`window.location.href`** pour les navigations post-auth dans les Client Components (logout)
- **Service role key** uniquement côté serveur (API routes, Server Actions, Server Components)
- **Schéma DB** : toujours `user_id` (pas `session_id`), `level` (pas `severity`), `entry_time` (pas `opened_at`)
- **Next.js 15** : `cookies()`, `headers()`, `params` et `searchParams` sont asynchrones, toujours `await`

---

## État du projet (2026-05-04)

### ✅ Terminé
- Auth complète (login/signup Server Actions, middleware, callback, onboarding)
- Schéma DB v2 (5 tables, RLS, triggers, realtime)
- Dashboard temps réel (ScoreRing, AlertFeed, TradeLog)
- `/api/ingest` avec auth per-user API key (SHA-256)
- 23 détecteurs comportementaux dans `lib/engine.ts`
- Analytics (PnL chart SVG, alertes par type, performance par jour)
- Alertes (historique, filtres, search, export CSV)
- Settings (règles trading, clé API, intégrations)
- Billing (Stripe checkout + portal + webhook) ✅ validé en prod
- Toutes les pages — TypeScript 0 erreur

### ✅ Déploiement prod (01/04/2026)
- Fix Stripe lazy init dans `app/api/billing/webhook/route.ts`, `checkout/route.ts`, `portal/route.ts`
- Contrainte UNIQUE ajoutée sur `trading_rules.user_id` dans Supabase
- Variables d'env configurées sur Vercel
- Domaine `getcaldra.com` connecté à Vercel (A record + CNAME)
- Supabase URL Configuration mis à jour : Site URL = `https://getcaldra.com`

### ✅ Polissage UI (08/04/2026)
- Logo "CALDRA SESSION" : `letterSpacing` CALDRA=8, SESSION=3. Appliqué dans `AppHeader.tsx` ET `DashboardClient.tsx`.
- Inputs number dans `RulesForm.tsx` : flèches webkit/moz supprimées
- Calendrier, PnlChart, PnL neutre (`#e2e8f0`) partout dans le dashboard — anti-biais cognitif
- Page de connexion redesignée cohérente avec la landing

### ✅ Sprint mai 2026 (03/05/2026)
- **AppShell** (`components/AppShell.tsx`) : layout sidebar partagé
- **SessionLine** : composant rAF animé dans le dashboard
- **Geist fonts** (Sans + Mono) via CSS variable
- **Onboarding rewrite** : wizard 4 étapes + mode preview `?preview=1`
- **account_size configurable** dans `trading_rules`
- **Intégrations** : webhook Slack/Discord + connexion cTrader
- **Sentinel debrief** (`/api/sentinel`) : endpoint POST → analyse IA Anthropic
- **Brevo email** : `lib/brevo.ts` — alertes email + waitlist

### ✅ Nettoyage pré-lancement (04/05/2026)
- **Landing** : formulaire waitlist (hero + footer CTA) — tous les CTA `/signup` remplacés par `joinWaitlist()` → `/api/waitlist` → Brevo. Bouton "Connexion" conservé partout.
- **`/api/waitlist`** : route POST créée — crée un contact Brevo (silencieux si clé absente)
- **`/pricing`** : page alignée sur Pro €19 / Sentinel €39, même design que la landing
- **Dashboard** : suppression bouton "Envoyer un trade test", bouton "Réinitialiser session", bouton "Test" notif — fonctions et refs associées retirées
- **`/api/test-trade`** : route supprimée
- **DB Supabase** : trades et alertes de test effacés via SQL Editor
- **`app/billing/page.tsx`** : page créée — `?success=1` → confirmation verte, `?canceled=1` → annulation, sans params → redirect `/dashboard`
- **`app/api/billing/webhook`** : `export const dynamic = 'force-dynamic'` + `headers()` de `next/headers` — fix "Invalid signature" Stripe. ✅ Validé en prod (`{ "received": true }`)
- **`middleware.ts`** : `/api/billing/webhook` et `/api/waitlist` explicitement listés comme routes publiques

### 🎨 Conventions visuelles à respecter
- **Chiffres en blanc partout** (Session et Analytics, P&L compris : le signe + / − porte le sens). **Vert/rouge réservé aux courbes** (courbe de session, courbe d'equity, graphiques P&L). **Barres neutres qui passent au violet quand ça devient trop** : garde-fous et marges du challenge dès 80 % ; en Analytique (schémas, par instrument, long ou short, P&L par jour) dès 60 % de la plus grande barre. Le violet est la marque de Caldra (depuis 2026-12-12). SVG : pas de texte d'axe en `<text>` avec `preserveAspectRatio="none"` (ça s'étire) → libellés en HTML superposé ; traits de courbe en `vectorEffect="non-scaling-stroke"`.
- **Accent app** : dashboard aligné sur le site public depuis 2026-12-11 (fond `#000`, cartes `#0c0d10` éclaircies le 2026-12-12 pour rester visibles sur écran d'ordinateur, violet `#9984d8` réservé aux données, boutons blancs, Geist partout, aucune police mono) ; palette dans `C_DARK` de `DashboardClient.tsx`
- **Logo** : CALDRA `letterSpacing: 8`, SESSION `letterSpacing: 3`, fontSize 7
- **Score comportemental** : anneau fin sans graduations (`ScoreDial`), en teintes de violet selon le score (`scoreTone` : pâle = bon, violet profond = mauvais), même logique dans le Calendrier (barre du jour, légende, point violet profond les jours avec alerte grave). **Niveaux d'alerte** (`levelPill`) : N3 violet plein, N2 contour violet, N1 neutre. **Profil comportemental** : hexagone des 6 familles (`FamilyRadar`), chaque branche part de 100 et se creuse à chaque alerte de sa famille (N1 −15, N2 −25, N3 −40), animée à l'arrivée d'une alerte.
- **Barre mobile** : variable CSS `--tb-b` (8 px du bas ; 34 px dans l'app installée sur iPhone, où la page descend jusqu'au geste d'accueil), pas d'effet élastique en bout de page (`overscroll-behavior-y: none`). Sous 900 px, la barre du haut de l'ordinateur est masquée : l'icône des débriefs IA (plan Max) passe dans la barre du haut mobile (`narrow`), rendue à un seul endroit pour ne pas générer deux fois le débrief du jour ; son panneau s'ouvre sous l'icône sans sortir de l'écran.
- **Formulaires et Intégrations** : textes des cartes Intégrations en style neutre, sans tutoiement (« Connexion sur la page officielle… ») ; pas de texte indicatif (placeholder) dans les champs, le libellé suffit ; badge de statut seulement pour une plateforme connectée (ou en erreur), « Prochainement » sinon rien ; boutons « Se connecter »
- **Encarts une seule fois** : message du jour (une fois par jour, à la première ouverture), visite guidée, invite de connexion, jalons (un palier vu ne revient plus, seuls les paliers jamais atteints s'affichent) et rappels sont mémorisés sur le compte dans `user_metadata.caldra_seen` (plus une copie locale), marqués dès l'affichage (`getSeen` / `markSeen` dans `DashboardClient.tsx`). Tout nouvel encart passe par là. Ordre à l'ouverture : visite guidée, puis invite de connexion (masquée tant que la visite est ouverte), puis message du jour. Les anciennes clés locales (`caldra_guide_seen`, `caldra-connect-hint`…) valent pour tout le navigateur : elles ne sont reprises que pour les comptes créés avant `SEEN_ON_ACCOUNT_SINCE` (2026-12-12 15:00 UTC, `app/dashboard/page.tsx`), sinon un nouveau compte ouvert sur un appareil déjà utilisé ne voyait jamais sa visite guidée.
- **Mode clair** (refait le 2026-12-13) : `C_LIGHT` neutre (fond `#f4f4f6`, cartes blanches posées par une ombre douce, violet `#6b55cf`). Les deux palettes portent les jetons `sh` (cartes), `shTip`, `shPop`, `ov` (voile), `hv` (survol), `up`/`down` (courbes) : jamais d'ombre, de voile ni de couleur sombre codés en dur. Thème dans le cookie `caldra-theme`, lu par `app/dashboard/page.tsx` (pas de flash sombre ni d'erreur d'hydratation). Encarts ponctuels (jalon, rappel, notifications, connexion) via `FloatNote`, icônes `Ico`, jamais d'emoji.
- **Emails** (2026-12-13) : tous passent par `lib/emailLayout.ts` (fond noir, carte `#0c0d10`, violet `#9984d8`, bouton blanc, chiffres blancs, texte d'aperçu, pied de page qui dit pourquoi on reçoit l'email), réponses vers `contact@getcaldra.com` (replyTo). Le support envoie un accusé de réception avec copie du message. Modèles d'authentification Supabase : `docs/supabase-email-templates.md` (même style, liens `token_hash`), en place dans Supabase → Authentication → Emails depuis le 2026-12-13 (collés sur une ligne : même rendu). Toute modification passe d'abord par ce fichier.
- **Textes** : tutoiement, phrases factuelles et chiffrées, pas de tiret cadratin dans les phrases, pas de métaphore dramatisante (aussi dans les consignes des débriefs IA), erreurs en français (« Ta session a expiré. Reconnecte-toi à Caldra. » sur les routes de l'app).
- **Courbe de capital** (Analytique) : part du capital des Règles (renseigné à l'onboarding) plus le P&L réalisé avant la fenêtre de 30 jours (`capitalBase` calculé dans `app/dashboard/page.tsx` ; en prop firm, seulement depuis le début du challenge en cours). Sans capital, P&L cumulé depuis 0. Graduations en pixels à gauche, au moins 3.
- **Rapports PDF** (`lib/pdf/WeeklyReport.tsx`) : même style que l'app (fond noir, cartes `#0c0d10`, chiffres blancs, violet pour les données, vert et rouge seulement sur la courbe de capital), Geist embarquée dans `lib/pdf/fonts` (`outputFileTracingIncludes` dans `next.config.js`), césure désactivée, espace insécable classique pour les milliers (Geist n'a pas l'espace fine). Quatre parties : Synthèse, Performance, Comportement (calendrier du mois, 6 familles d'alertes), Journal. Données : `lib/reportData.ts` (`buildReportData`, `fetchReportContext` pour le capital et le fuseau).
- **PnlChart** : toujours rendu (même à 0 trade), couleur ligne `#e2e8f0`, grille `#1e1e35`
- **Inputs number** : pas de flèches (webkit-appearance: none + moz-appearance: textfield)

### 🌍 Prod
- URL : https://getcaldra.com
- Landing en mode **waitlist** — lancement prévu semaine du 05/05/2026
- Webhook Stripe validé end-to-end
- Auth + ingest + alertes fonctionnels
- Supabase : plan Pro, instance Micro (1 Go) depuis le 2026-12-14. La Nano gratuite épuisait son budget disque (pannes les 4, 12, 13 et 14/12, la dernière de 04 h 13 à 14 h 02 UTC, qu'un Restart ne réglait plus). Pendant ces pannes, `get_project` affiche quand même « ACTIVE_HEALTHY » : tester `/auth/v1/health` et une requête avec la clé service. Une requête anonyme sur une table répond 401 depuis v2.28, c'est normal.

### ✅ Stripe configuré
- Produits : Pro 19€/mois (`STRIPE_PRO_PRICE_ID`) + Max 29€/mois (`STRIPE_MAX_PRICE_ID`)
- Webhook : `https://getcaldra.com/api/billing/webhook` — secret dans `STRIPE_WEBHOOK_SECRET`

### ✅ Toutes les features prévues sont terminées
- Export PDF rapport hebdomadaire ✅
- IA coaching Anthropic étendu (alertes level 2 + coaching proactif) ✅

### ✅ Chantiers alertes (2026-12-04)
- **Chantier 1 — une notification par trade** : push/webhook/Telegram groupés en UN message par trade (tous modes, prop firm compris), alerte principale + autres nommées, 2e push prop firm supprimé. `saveAndNotify` + `sendWebhookAlertGroup`/`sendTelegramAlertGroup`.
- **Chantier 2 — 5 nouvelles alertes négatives** : `profit_giveback` (Max), `last_cartridge` (Pro), `hot_reversal` (Pro), `daily_target_reached` (Max), `position_stacking` (Max). Détecteurs totaux 18→23 (Pro 14 / Max 23). `position_stacking` indisponible sur IBKR (pas d'état position ouverte) → silencieux, pas de faux positif.
- **Chantier 3 — notifications positives** : cron `daily-nudges` restructuré, AU MAX 1 positif/jour (session propre, série de discipline jalons 3/5/10/20, garde-fou respecté/sang-froid, bilan hebdo). Rien sans trade ou un jour d'alerte L3. « Session propre » exige une surveillance CONTINUE (via `last_sync_at`). Toggle utilisateur `detector_config.__prefs.positive_nudges` (tous plans, défaut on). Bilan hebdo reste en règles (pas d'IA, clé Anthropic absente).
- **⚠️ Migration en attente (NON appliquée)** : `lib/migrations/ctrader_last_sync_at.sql` ajoute `last_sync_at` à `ctrader_accounts`. Tant qu'elle n'est pas exécutée + worker cTrader redéployé (heartbeat ajouté dans `worker/ctrader-worker.js`), « session propre » est retenue pour les comptes cTrader (MT5/IBKR OK).

### ✅ Tradovate / futures : connexion directe (2026-12-12)
- **Problème** : l'API Tradovate n'est ouverte qu'aux partenaires NinjaTrader validés ; la clé perso exige un compte réel financé + 25 $/mois et **exclut les comptes prop firm**.
- **Voie principale : connexion directe** par le serveur MCP officiel de NinjaTrader (`mcp-{demo|live}.tradovateapi.com/mcp`, bêta depuis 09/2026), OAuth 2.1 avec inscription automatique du client (RFC 7591), sans accord partenaire. Seule l'adresse de retour locale `http://127.0.0.1:47917/caldra` est acceptée : le trader approuve sur la page NinjaTrader puis **colle l'adresse** dans `/connect/tradovate`. Prop firms = environnement **démo** (non garanti par NinjaTrader, à valider avec un vrai compte).
  - Routes `app/api/tradovate/mcp/{start,finish,disconnect}`, helpers `lib/tradovateMcp.ts`, table `tradovate_mcp_connections` + `tradovate_oauth_clients` (migration v2.26 `lib/migrations/tradovate_mcp.sql`, appliquée en prod). Jetons chiffrés (`MT5_ENC_KEY`), refresh token à usage unique → **un seul worker** (verrou `refresh_lock_until`).
  - Worker `worker/tradovate-mcp-worker.js` sur le VPS (tâche `CaldraTradovateWorker`, installé par `install-tradovate-task.ps1`, SETUP-VPS section 10) : `fill_history` toutes les 15 s, reconstruction par `extension/tradovate/core.js`, ouverture + clôture → `/api/ingest` (clé label `Tradovate-MCP-<env>`).
- **Extension Chrome** « Caldra pour Tradovate » (`extension/tradovate`), **plus proposée** sur `/connect/tradovate` depuis le 2026-12-12 (page `/connect/tradovate/extension` gardée pour qui l'utilise déjà) : lit le flux WebSocket de la plateforme web (prop firms comprises), clé label `Tradovate`, présence via `POST /api/tradovate/heartbeat` → `tradovate_accounts.last_sync_at` (v2.25). Client = colonnes d'état seulement, jamais `select('*')`.
- Une seule méthode à la fois : la connexion directe délie l'extension, relier l'extension retire la connexion directe.
- `/api/ingest` : une clôture met aussi à jour `size` et `entry_price` ; les ouvertures envoyées avec une clé `Tradovate*` sont dédoublonnées (actif + sens + heure d'entrée).
- Worker installé sur le VPS le 2026-12-12 (`worker/SETUP-VPS.md` section 10 : PowerShell administrateur, le `.env` de `C:\caldra-ctrader` n'est jamais modifié, `MT5_ENC_KEY` lue dans `C:\caldra-worker\.env`). Compte réel testé avec succès le 2026-12-12 (connexion, lecture des comptes et des exécutions par le worker, accord en lecture seule). Reste : voir passer un vrai trade, puis tester un compte prop firm (« Compte démo », identifiant Tradovate donné par la prop firm). Page volontairement la plus simple possible, à la demande du user : étape 1 « Compte réel » (présélectionné) puis « Compte démo », sans texte dessous (prop firms et évaluations = démo), consignes d'une ligne, pas de bloc de garanties, pas de bloc annexe ni d'autre méthode, FAQ réduite à 2 questions (prop firm, ordres), pas de bloc « Déjà connecté » : la page ne lit pas la base, l'état et « Déconnecter » sont sur la carte Tradovate des Intégrations (qui coupe démo et réel ensemble). Un échec sans compte vient le plus souvent du type de compte choisi : le message le dit en premier, puis propose de se déconnecter de NinjaTrader si le compte NinjaTrader nommé n'est pas le bon. Extension : publication Chrome Web Store (`docs/tradovate.md`). Doc complète : `docs/tradovate.md`.

### ✅ Conformité et sécurité avant lancement (2026-12-13)
- **Pages légales** : mentions légales, CGU, CGV, confidentialité, cookies (gabarit `LegalShell`, identité dans `lib/legal.ts`). Les CGV contiennent l'encadré officiel de garantie légale (annexe de l'article D. 211-4) et le formulaire de rétractation. Changer un texte = incrémenter `LEGAL.termsVersion` et prévenir les abonnés 30 jours avant. Médiateur de la consommation à renseigner dans `LEGAL.mediator` après adhésion.
- **Consentement** : case obligatoire à l'inscription (majorité, CGU, confidentialité ; en mode payant aussi CGV et accès immédiat pendant le délai de rétractation), sur Tarifs et dans Abonnement. Preuve dans `user_metadata` (`terms_accepted_at`, `terms_version`) et sur l'abonnement Stripe (`cgv_version`, `cgv_accepted_at`, `immediate_start`, `consent_source`). Checkout sans consentement refusé (400 ou retour `/pricing?consent=required`).
- **Résiliation** : bouton « Résilier mon abonnement » (Abonnement) et page publique `/resiliation`, effet à l'échéance (`scheduleCancellation`), email de confirmation via le webhook. Sans connexion, la demande part aussi au support. Changement de plan = `subscriptions.update` au prorata, jamais un second abonnement.
- **Emails** : confirmation du contrat avec formulaire de rétractation, rappel 2 jours avant la fin de l'essai (cron `daily-nudges` + webhook `trial_will_end`), confirmation de résiliation, confirmation de suppression de compte.
- **Sécurité** : CSP sans script ni police externes (Google Fonts retiré), `object-src`, `base-uri`, `form-action`, COOP, pas de cache sur `/api`, `robots.txt`, `/.well-known/security.txt`. Fonctions Vercel à Francfort (`regions: ["fra1"]` dans `vercel.json`). Next.js 15.5.29 + React 19 (Next.js 14 en fin de vie, 26 failles), PostCSS forcé en 8.5.35 : `npm audit --omit=dev` = 0. Liste VIP dans la variable `CALDRA_VIP_EMAILS` (plus dans le code).
- **Dossier** `docs/conformite/` : registre des traitements, analyse d'impact, sous-traitants, durées, droits, violations, sécurité, consommateurs. Le README liste ce qui reste au propriétaire (médiateur, dépôt privé, double authentification, variables Vercel « Sensitive », réglages Authentication de Supabase, réglages Stripe, DPA Supabase). Supabase Pro et ses sauvegardes quotidiennes : en place depuis le 2026-12-14.

### ✅ Inscription et communication (2026-12-13)
- **Confirmation d'inscription** : le lien ouvert dans un autre navigateur (Safari puis l'app Gmail sur iPhone) ouvrait le compte déjà connecté et finissait sur son dashboard. Corrigé (c6f81cf) : `caldra_claim_auth_code` (migration v2.27 `lib/migrations/auth_code_claim.sql`, appliquée en prod) et liens `token_hash` dans les nouveaux modèles. Aussi corrigé : la connexion envoyait tout le monde sur le dashboard (redirect avalé par un try/catch), les comptes créés côté client restaient en plan `pro` en alpha (passés en `max` à l'onboarding).
- **Mode clair** refait, icône des débriefs IA (deux étincelles) : 8f5eb1a. **Emails** au style de l'app : 7f0c5a4. **Messages** (conséquences, erreurs, visite guidée) : 27b66c2.
- **Modèles Supabase** : les 6 modèles de `docs/supabase-email-templates.md` sont en place dans Supabase depuis le 2026-12-13 (objets compris), vérifiés après enregistrement. Testés en prod le jour même avec de vrais emails (flux PKCE, jetons `pkce_…`) : lien de connexion, puis inscription confirmée en 48 s, onboarding et plan `max`. Expiration des liens : 1 h (réglage Supabase), comme annoncé dans les emails. L'ancien lien `{{ .ConfirmationURL }}` reste géré par `/auth/callback` pour les emails déjà envoyés.
