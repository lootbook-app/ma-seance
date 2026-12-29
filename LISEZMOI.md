# Ma séance

Carnet de musculation pour iPhone : séances, reps, chrono de repos, progression.
Appli web installable. Les données sont dans le téléphone, et en ligne (Supabase) si on crée un compte.
La base s’installe avec `supabase/installation.sql`. `nuage.js` gère la sauvegarde en ligne.
Mot de passe oublié : `supabase/mot-de-passe.sql`, à remplir dans Supabase uniquement (ce dépôt est public).

## Mettre en ligne
Il suffit d'héberger ce dossier tel quel, en HTTPS (GitHub Pages, Netlify, etc.). Rien à compiler.

## Installer sur l'iPhone
Ouvrir le lien **dans Safari**, Partager, « Sur l'écran d'accueil », puis toujours ouvrir l'icône.

## Modifier l'appli
Après chaque changement, augmenter le numéro `CACHE` en haut de `sw.js` et `VERSION` en haut de `app.js` (le même), sinon les téléphones gardent l'ancienne version.
Garder la même adresse web : les données y sont attachées.

`app.js` : l'appli. `dessins.js` : les pictogrammes d'exercices et la bannière. `style.css` : les couleurs, tout en haut.

Police Barlow : licence SIL OFL, voir `fonts/LICENSE.txt`.
