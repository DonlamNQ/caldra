-- Caldra — migration À EXÉCUTER MANUELLEMENT (Supabase SQL Editor).
-- NON appliquée automatiquement.
--
-- Chantier 3 (notifications positives) : la notification « session propre » ne doit
-- partir que si la surveillance a été CONTINUE (sinon l'absence d'alerte ne prouve
-- rien). On le vérifie via le dernier horodatage de synchro du worker. mt5_accounts
-- et ibkr_accounts possèdent déjà `last_sync_at` ; ctrader_accounts ne l'avait pas.
--
-- Une fois cette colonne ajoutée ET le worker cTrader redéployé (worker/ctrader-worker.js
-- écrit désormais le heartbeat), les comptes cTrader deviennent éligibles à « session
-- propre ». Tant que ce n'est pas fait, ces comptes sont simplement exclus (sûr).

alter table public.ctrader_accounts
  add column if not exists last_sync_at timestamptz;
