# Portfolio

Portfolio de VGioM (data, produit, développement) : projets GitHub (publiés sur le compte [TmzVQS](https://github.com/TmzVQS)) et un projet loisir.

Site statique d'une seule page (HTML, CSS, JavaScript, sans compilation) : toutes les pages sont dans
`index.html` et `app.js` affiche celle qui correspond à l'adresse (`#/projets`, `#/projets/Nom`,
`#/loisir`, `#/mentions-legales`), sans rechargement. Prévu pour GitHub Pages (`.nojekyll`).

## Fichiers
- `index.html` : toutes les pages · `app.js` : navigation, projets, visionneuse, fond animé · `anim.js` : animations (apparition, chiffres, cartes, mots, transitions, captures, boutons) · `style.css` : apparence.
- `projets.js` et `images/projets/` : générés par `python3 maj-projets.py` (dépôts publics de GitHub, captures
  tirées des README et de `docs/`, sinon celle de la vitrine TmzVQS.github.io, points forts tirés de la section « Fonctions » du README).
  Le bouton « Télécharger » de chaque fiche lit les releases GitHub en direct : il propose toujours le fichier le plus
  récent de chaque plateforme, sans régénérer le site. Pour cacher un dépôt : `EXCLURE` dans le script. Nécessite `gh` et Pillow.

## Licence
Tous droits réservés : voir [LICENSE](LICENSE).
