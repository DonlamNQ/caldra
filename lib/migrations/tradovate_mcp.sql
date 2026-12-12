-- v2.26 : Tradovate / NinjaTrader, connexion directe par le serveur MCP officiel de
-- NinjaTrader (OAuth 2.1 + PKCE, inscription automatique de Caldra). Le trader autorise
-- Caldra sur la page NinjaTrader ; le worker worker/tradovate-mcp-worker.js lit ensuite
-- ses exécutions côté serveur (ordinateur éteint compris) et les poste à /api/ingest.
--
-- Une ligne par user ET par environnement : 'demo' (comptes démo, évaluation et prop
-- firm, qui tournent sur l'environnement de simulation) et 'live' (argent réel).
create table if not exists tradovate_mcp_connections (
  id                  uuid        primary key default gen_random_uuid(),
  user_id             uuid        not null references auth.users(id) on delete cascade,
  environment         text        not null check (environment in ('demo', 'live')),
  status              text        not null default 'pending',  -- pending | connected | auth_failed | error
  client_id           text,                                    -- client OAuth inscrit (tradovate_oauth_clients)
  oauth_state         text,                                    -- autorisation en cours (anti-CSRF)
  pkce_verifier_enc   text,                                    -- chiffré (lib/secretCrypto.ts)
  pending_expires_at  timestamptz,
  access_token_enc    text,                                    -- chiffré, ~80 min
  refresh_token_enc   text,                                    -- chiffré, rotatif, ~26 h glissantes
  token_expires_at    timestamptz,
  refresh_expires_at  timestamptz,
  refresh_lock_until  timestamptz,                             -- un seul rafraîchissement à la fois
  ingest_key_enc      text,                                    -- clé /api/ingest de cette connexion, chiffrée
  account_names       text[],
  connected_at        timestamptz,                             -- repère : rien n'est importé avant
  last_sync_at        timestamptz,
  last_trade_at       timestamptz,
  last_error          text,
  sync_state          jsonb       not null default '{}'::jsonb, -- allers-retours déjà postés
  diag                jsonb,                                    -- échantillons bruts (mise au point)
  created_at          timestamptz default now(),
  updated_at          timestamptz default now()
);
create unique index if not exists tradovate_mcp_connections_user_env on tradovate_mcp_connections (user_id, environment);
create index if not exists tradovate_mcp_connections_state on tradovate_mcp_connections (oauth_state);

alter table tradovate_mcp_connections enable row level security;
drop policy if exists "users read own tradovate_mcp_connections" on tradovate_mcp_connections;
create policy "users read own tradovate_mcp_connections" on tradovate_mcp_connections
  for select using (auth.uid() = user_id);

-- Jetons, vérificateur PKCE et clé d'ingest jamais lisibles depuis le navigateur.
revoke all on tradovate_mcp_connections from anon, authenticated;
grant select (id, user_id, environment, status, account_names, connected_at, last_sync_at, last_trade_at, last_error, created_at)
  on tradovate_mcp_connections to authenticated;

-- Clients OAuth inscrits automatiquement (RFC 7591) auprès de NinjaTrader, un par
-- environnement et par adresse de retour. Service role seulement.
create table if not exists tradovate_oauth_clients (
  environment   text        not null,
  redirect_uri  text        not null,
  client_id     text        not null,
  created_at    timestamptz default now(),
  primary key (environment, redirect_uri)
);
alter table tradovate_oauth_clients enable row level security;
revoke all on tradovate_oauth_clients from anon, authenticated;
