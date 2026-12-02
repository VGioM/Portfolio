# Portfolio

Portfolio personnel de VGioM : projets GitHub et projet phare.

Site statique d'une seule page (HTML, CSS, JavaScript, sans compilation) : toutes les pages sont dans
`index.html` et `app.js` affiche celle qui correspond à l'adresse (`#/projets`, `#/projets/Nom`,
`#/projet-phare`, `#/mentions-legales`), sans rechargement. Prévu pour GitHub Pages (`.nojekyll`).

## Fichiers
- `index.html` : toutes les pages · `app.js` : navigation, projets, visionneuse · `style.css` : apparence.
- `projets.js` et `images/projets/` : générés par `python3 maj-projets.py` (dépôts publics de GitHub, captures
  tirées des README et de `docs/`). Pour cacher un dépôt : `EXCLURE` dans le script. Nécessite `gh` et ImageMagick.

## Licence
Tous droits réservés : voir [LICENSE](LICENSE).
