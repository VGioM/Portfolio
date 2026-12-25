# Portfolio

Portfolio de VGioM (data, produit, développement) : projets GitHub (publiés sur le compte [TmzVQS](https://github.com/TmzVQS)) et un projet loisir.

Site statique d'une seule page (HTML, CSS, JavaScript, sans compilation) : toutes les pages sont dans
`index.html` et `app.js` affiche celle qui correspond à l'adresse (`#/projets`, `#/projets/Nom`,
`#/loisir`, `#/ia` pour ouvrir l’accueil sur la méthode IA, `#/mentions-legales`), sans rechargement. Prévu pour GitHub Pages (`.nojekyll`).

## Fichiers
- `index.html` : toutes les pages · `app.js` : navigation, projets, visionneuse, fond animé · `anim.js` : animations (apparition, chiffres, cartes, mots, transitions, captures, boutons) · `style.css` : apparence.
- `projets.js` et `images/projets/` : générés par `python3 maj-projets.py` (dépôts publics de GitHub, captures
  tirées des README et de `docs/`, sinon celle de la vitrine TmzVQS.github.io, points forts tirés de la section « Fonctions » du README).
  Le bouton « Télécharger » de chaque fiche lit les releases GitHub en direct : il propose toujours le fichier le plus
  récent de chaque plateforme, sans régénérer le site. Pour cacher un dépôt : `EXCLURE` dans le script. Nécessite `gh` et Pillow.
- `images/iphone/` : captures des applis iPhone (MéloDyx, Moni-vie) faites au simulateur, affichées dans le téléphone iPhone de l’accueil et dans leurs fiches.
- Versions iPhone et iPad : `BRANCHES_IOS` dans le script (branche du dépôt public, fichier `.ipa`, captures).

## Mise à jour automatique
`.github/workflows/pages.yml` relance `maj-projets.py` toutes les 6 heures (et à chaque push), puis publie le site :
nouveaux dépôts, README, captures et descriptions sont repris sans rien faire. Pour le lancer tout de suite :
onglet Actions, « Site », « Run workflow ». En cas d'erreur, le site en ligne reste tel quel.

## Présenter un projet
`presentation.js` est écrit à la main (le script n'y touche pas) : pour chaque dépôt, un nom lisible, un thème,
une accroche, le besoin, la solution, ce qui a été réalisé et les compétences, en langage simple. Son ordre est
l'ordre d'affichage. Un nouveau dépôt apparaît sans texte (avec sa description GitHub et un thème deviné) tant qu'il n'y est pas ajouté.

## La méthode IA
L'accueil présente ma façon d'utiliser l'IA (étapes, exemples, consigne, règles, métiers). Les exemples viennent du champ `ia`
de `presentation.js` et s'affichent aussi dans la fiche du projet : n'y écrire que des faits vérifiables dans le dépôt concerné.

## Licence
Tous droits réservés : voir [LICENSE](LICENSE).
