-- v2.27 : liens de confirmation ouverts dans un autre navigateur que celui de l'inscription.
--
-- Le lien {{ .ConfirmationURL }} de Supabase suit le flux PKCE : Supabase confirme l'email,
-- puis renvoie sur /auth/callback?code=…, et l'échange du code exige le « vérificateur »
-- écrit dans le navigateur où l'inscription a été faite. Sur iPhone, Gmail ouvre le lien
-- dans Chrome alors que l'inscription était dans Safari : l'échange échoue, l'email est
-- confirmé mais personne n'est connecté (ou pire, le compte déjà ouvert dans Chrome).
--
-- Cette fonction retrouve le compte à qui appartient un code encore valable, et le
-- consomme (usage unique). La route /auth/callback ouvre alors la session de CE compte.
-- Appelable uniquement avec la clé service role (jamais depuis le navigateur).
create or replace function public.caldra_claim_auth_code(p_code text)
returns table (user_id uuid, method text)
language sql
security definer
set search_path = ''
as $$
  delete from auth.flow_state f
   where f.auth_code = p_code
     and f.user_id is not null
     and f.auth_code_issued_at > now() - interval '10 minutes'
     and f.authentication_method in ('email/signup', 'recovery', 'magiclink', 'email_change')
  returning f.user_id, f.authentication_method;
$$;

revoke all on function public.caldra_claim_auth_code(text) from public;
revoke all on function public.caldra_claim_auth_code(text) from anon, authenticated;
grant execute on function public.caldra_claim_auth_code(text) to service_role;
