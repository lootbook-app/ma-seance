# Ma séance

Carnet de musculation pour iPhone : séances, reps, chrono de repos, progression.
Appli web installable, sans compte et sans serveur. Les données restent dans le téléphone.

## Mettre en ligne
Il suffit d'héberger ce dossier tel quel, en HTTPS (GitHub Pages, Netlify, etc.). Rien à compiler.

## Installer sur l'iPhone
Ouvrir le lien **dans Safari**, Partager, « Sur l'écran d'accueil », puis toujours ouvrir l'icône.

## Modifier l'appli
Après chaque changement, augmenter le numéro `CACHE` en haut de `sw.js`, sinon les téléphones gardent l'ancienne version.
Garder la même adresse web : les données y sont attachées.

`app.js` : l'appli. `dessins.js` : les pictogrammes d'exercices et la bannière. `style.css` : les couleurs, tout en haut.

Police Barlow : licence SIL OFL, voir `fonts/LICENSE.txt`.
