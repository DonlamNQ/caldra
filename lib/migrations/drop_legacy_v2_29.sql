-- v2.29 : suppression définitive des tables héritées rangées dans le schéma legacy par la v2.28.
-- Appliquée en prod le 2026-12-13 (Supabase, projet ldnvetguzyxboizucvrm), avec l'accord du propriétaire.
--
-- Contenu supprimé : profiles (3 lignes, emails en double de auth.users), session_scores (vide),
-- ctrader_connections (1 ancienne connexion avec jetons cTrader en clair). Vérifié avant : aucune vue,
-- clé étrangère, fonction, publication realtime ni ligne de code ne s'en servait.
-- Sans CASCADE : l'opération échoue si un objet extérieur dépend encore de ces tables.
-- « if exists » : sans effet sur une base neuve, où la v2.28 ne trouve pas ces tables.

drop table if exists legacy.session_scores;
drop table if exists legacy.ctrader_connections;
drop table if exists legacy.profiles;
drop schema if exists legacy;
