-- Mot de passe oublié : remet un mot de passe provisoire à un compte.
-- À coller dans Supabase : SQL Editor > New query. Remplace les deux valeurs entre guillemets, puis Run.
-- Résultat attendu : une ligne avec son e-mail. Aucune ligne = l'e-mail n'est pas le bon.
-- La personne se connecte ensuite avec, puis choisit le sien dans l'appli : Réglages > Changer mon mot de passe.
-- Ne remplis jamais ce fichier dans GitHub : il est public.
with nouveau as (
  select 'EMAIL-DU-COMPTE' as email,
         'MOT-DE-PASSE-PROVISOIRE' as mdp
)
update auth.users u
set encrypted_password = extensions.crypt(n.mdp, extensions.gen_salt('bf', 10)), updated_at = now()
from nouveau n
where lower(u.email) = lower(trim(n.email)) and length(n.mdp) >= 8 and n.mdp <> 'MOT-DE-PASSE-PROVISOIRE'
returning u.email as "mot de passe changé pour";
