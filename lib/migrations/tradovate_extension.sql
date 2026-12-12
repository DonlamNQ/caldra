-- v2.25 : Tradovate (futures). Connexion par l'extension Chrome « Caldra pour Tradovate »
-- (elle lit le flux de la plateforme web Tradovate / NinjaTrader Web dans le navigateur du
-- trader) et, plus tard, par OAuth partenaire NinjaTrader (mode 'oauth').
-- Une ligne par user. L'extension envoie un heartbeat (last_sync_at) tant qu'un onglet
-- Tradovate est ouvert ; les trades eux-mêmes passent par /api/ingest (clé label 'Tradovate').
create table if not exists tradovate_accounts (
  id                    uuid        primary key default gen_random_uuid(),
  user_id               uuid        not null references auth.users(id) on delete cascade,
  mode                  text        not null default 'extension',   -- extension | oauth
  environment           text,                                       -- live | demo (dernier flux vu)
  tradovate_account_id  bigint,
  tradovate_user_id     bigint,
  account_names         text[],                                     -- comptes vus par l'extension (affichage)
  access_token          text,                                       -- oauth seulement
  refresh_token         text,                                       -- oauth seulement (rotation)
  token_expires_at      timestamptz,
  refresh_expires_at    timestamptz,
  ingest_key            text,                                       -- oauth seulement (le worker poste avec)
  status                text,                                       -- pending | connected | error
  last_sync_at          timestamptz,
  extension_version     text,
  created_at            timestamptz default now()
);

-- Si la table v2.6 (OAuth seul, jamais appliquée en prod) existait déjà : on l'aligne.
alter table tradovate_accounts add column if not exists mode text not null default 'extension';
alter table tradovate_accounts add column if not exists account_names text[];
alter table tradovate_accounts add column if not exists refresh_token text;
alter table tradovate_accounts add column if not exists refresh_expires_at timestamptz;
alter table tradovate_accounts add column if not exists last_sync_at timestamptz;
alter table tradovate_accounts add column if not exists extension_version text;
alter table tradovate_accounts alter column access_token drop not null;
alter table tradovate_accounts alter column ingest_key drop not null;
alter table tradovate_accounts alter column environment drop not null;
alter table tradovate_accounts alter column environment drop default;
create unique index if not exists tradovate_accounts_user_uniq on tradovate_accounts (user_id);

-- RLS : lecture de SA ligne seulement (les routes et le worker passent par la service role).
alter table tradovate_accounts enable row level security;
drop policy if exists "service role full access" on tradovate_accounts;
drop policy if exists "users read own tradovate_accounts" on tradovate_accounts;
create policy "users read own tradovate_accounts" on tradovate_accounts for select using (auth.uid() = user_id);

-- Les jetons OAuth et la clé d'ingest ne doivent jamais être lisibles depuis le navigateur :
-- côté client, seules les colonnes d'état sont accessibles (la service role garde tout).
revoke all on tradovate_accounts from anon, authenticated;
grant select (id, user_id, mode, environment, status, last_sync_at, account_names, extension_version, created_at)
  on tradovate_accounts to authenticated;
