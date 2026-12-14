-- Entonnoir des inscriptions Caldra, par semaine d'inscription (semaine du lundi).
-- Lecture seule, totaux seulement. À lancer chaque lundi dans Supabase → SQL Editor.
--
-- Étapes : compte créé → email confirmé → onboarding fini (règles enregistrées)
--          → plateforme connectée → premier trade reçu.
-- Les comptes de test du propriétaire sont comptés aussi.
--
-- Premier relevé (2026-12-14) : semaine du 7 décembre, 11 comptes, 9 emails
-- confirmés, 5 onboardings finis, 1 plateforme connectée, 1 premier trade.
-- Si l'écart entre « onboarding fini » et « plateforme connectée » reste grand,
-- piste : un email le lendemain avec le lien direct vers la page de connexion
-- de la plateforme choisie (cron daily-nudges).

with comptes as (
  select u.id,
         date_trunc('week', u.created_at)::date as semaine,
         u.email_confirmed_at is not null      as confirme
  from auth.users u
  where u.created_at >= now() - interval '12 weeks'
),
etapes as (
  select c.*,
    exists (select 1 from public.trading_rules r where r.user_id = c.id) as onboarding,
    (   exists (select 1 from public.ctrader_accounts x where x.user_id = c.id)
     or exists (select 1 from public.mt5_accounts x where x.user_id = c.id and x.status = 'connected')
     or exists (select 1 from public.ibkr_accounts x where x.user_id = c.id and x.status = 'connected')
     or exists (select 1 from public.tradovate_mcp_connections x where x.user_id = c.id and x.status = 'connected')
     or exists (select 1 from public.tradovate_accounts x where x.user_id = c.id and x.status = 'connected')
    ) as plateforme,
    exists (select 1 from public.trades t where t.user_id = c.id) as premier_trade
  from comptes c
)
select semaine,
       count(*)                               as comptes_crees,
       count(*) filter (where confirme)       as email_confirme,
       count(*) filter (where onboarding)     as onboarding_fini,
       count(*) filter (where plateforme)     as plateforme_connectee,
       count(*) filter (where premier_trade)  as premier_trade
from etapes
group by semaine
order by semaine desc;
