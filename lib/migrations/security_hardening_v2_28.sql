-- v2.28 : durcissement des droits d'accès (audit sécurité et conformité du 2026-12-13).
-- Appliquée en prod le 2026-12-13 (Supabase, projet ldnvetguzyxboizucvrm).
--
-- 1. Le navigateur ne fait que LIRE ses propres lignes. Toutes les écritures passent par
--    les routes serveur avec la clé service role (qui ignore la RLS). Les policies « ALL »
--    qui laissaient un compte connecté insérer, modifier ou supprimer ses lignes par l'API
--    REST (trades, alertes, règles, clés API) deviennent des lectures seules. Exemple de
--    contournement fermé : écrire une adresse de webhook arbitraire dans trading_rules
--    sans passer par la validation de /api/rules (requêtes serveur vers n'importe quelle URL).
-- 2. anon et authenticated perdent les droits d'écriture au niveau des tables (seconde
--    barrière derrière la RLS) ; anon perd aussi la lecture. Valable aussi pour les tables
--    créées plus tard (privilèges par défaut) : une nouvelle table n'est plus exposée par
--    défaut, il faut accorder explicitement la lecture à authenticated + policy own-row.
-- 3. Colonnes secrètes des connexions (mots de passe et jetons chiffrés, clés d'ingest,
--    jetons cTrader, bot Telegram, webhook) illisibles depuis le navigateur, même pour leur
--    propriétaire. Seules les colonnes d'état restent lisibles. Toute nouvelle colonne lue
--    par le navigateur sur ces tables doit être ajoutée aux GRANT ci-dessous.
-- 4. Tables héritées inutilisées (profiles : emails en double ; session_scores : vide ;
--    ctrader_connections : jetons cTrader en clair) déplacées dans le schéma `legacy`,
--    non exposé par l'API et fermé à anon/authenticated. Suppression définitive :
--      drop schema legacy cascade;
-- 5. Fonction de trigger create_user_profile : search_path figé, plus exécutable par
--    anon/authenticated. handle_new_user (non branchée, écrivait dans profiles) supprimée.

begin;

-- 4. Tables héritées → schéma legacy (réversible : alter table legacy.x set schema public).
create schema if not exists legacy;
revoke all on schema legacy from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['session_scores', 'profiles', 'ctrader_connections'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I set schema legacy', t);
    end if;
  end loop;
end $$;
revoke all on all tables in schema legacy from public, anon, authenticated;

drop function if exists public.handle_new_user();

-- 5. Trigger de création du profil (corps entièrement qualifié : search_path vide sûr).
alter function public.create_user_profile() set search_path = '';
revoke execute on function public.create_user_profile() from public, anon, authenticated;

-- 1. Policies : on repart de zéro, une seule policy de lecture own-row par table.
do $$
declare r record;
begin
  for r in select tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'alerts', 'api_keys', 'trades', 'trading_rules', 'user_profiles', 'notif_state',
    'push_subscriptions', 'mt5_accounts', 'ctrader_accounts', 'ibkr_accounts',
    'tradovate_accounts', 'tradovate_mcp_connections'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format(
        'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
        t || '_select_own', t
      );
    end if;
  end loop;
end $$;

-- tradovate_oauth_clients : RLS active, aucune policy → service role uniquement.
alter table public.tradovate_oauth_clients enable row level security;

-- 2. Droits au niveau des tables.
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke insert, update, delete, truncate, references, trigger on tables from authenticated;

-- 3. Colonnes lisibles par le navigateur (le reste : service role uniquement).
revoke select on public.mt5_accounts from authenticated;
grant select (id, user_id, mt5_login, mt5_server, status, last_sync_at, created_at)
  on public.mt5_accounts to authenticated;

revoke select on public.ctrader_accounts from authenticated;
grant select (id, user_id, environment, ctid_trader_account_id, status, token_expires_at, created_at)
  on public.ctrader_accounts to authenticated;

revoke select on public.ibkr_accounts from authenticated;
grant select (id, user_id, flex_query_id, status, last_sync_at, last_trade_at, created_at)
  on public.ibkr_accounts to authenticated;

revoke select on public.tradovate_accounts from authenticated;
grant select (id, user_id, mode, environment, tradovate_account_id, tradovate_user_id, account_names,
              status, last_sync_at, extension_version, created_at)
  on public.tradovate_accounts to authenticated;

revoke select on public.tradovate_mcp_connections from authenticated;
grant select (id, user_id, environment, status, account_names, connected_at, last_sync_at,
              last_trade_at, last_error, created_at, updated_at)
  on public.tradovate_mcp_connections to authenticated;

revoke select on public.tradovate_oauth_clients from authenticated;

revoke select on public.push_subscriptions from authenticated;
grant select (id, user_id, endpoint, created_at) on public.push_subscriptions to authenticated;

revoke select on public.api_keys from authenticated;
grant select (id, user_id, key_prefix, name, label, created_at, last_used_at) on public.api_keys to authenticated;

revoke select on public.trading_rules from authenticated;
grant select (id, user_id, max_risk_per_trade_pct, max_daily_drawdown_pct, session_start, session_end,
              max_trades_per_session, min_time_between_entries_sec, max_consecutive_losses,
              created_at, updated_at, account_size, tz_offset_hours, max_leverage, require_stop_loss,
              telegram_chat_id, detector_config, prop_firm, prop_firm_started_at, prop_firm_active,
              prop_firm_phase, prop_firm_phase_started_at, timezone)
  on public.trading_rules to authenticated;

commit;
