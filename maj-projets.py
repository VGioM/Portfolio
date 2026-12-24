#!/usr/bin/env python3
"""Régénère projets.js et images/projets/ à partir des dépôts GitHub PUBLICS.

Nécessite : gh (connecté) et Pillow (pip install pillow).
Usage : python3 maj-projets.py
Pour cacher un dépôt, ajoutez son nom dans EXCLURE.
"""
import json
import re
import shutil
import subprocess
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

# Les projets sont sur le compte TmzVQS ; ce portfolio (compte VGioM) les présente
COMPTE = "TmzVQS"
EXCLURE: set[str] = {"Portfolio", "Depot", "TmzVQS.github.io"}  # Dépôt est remplacé par DomoTech
# Plateformes à imposer quand la description ne suffit pas à les deviner.
PLATEFORMES_FORCEES = {"windows-sync-horloge": ["Windows"], "Nutrifood": ["Android"],
                       "Recomps": ["macOS"],
                       "DomoTech": ["Android", "macOS", "Linux", "Windows"],
                       "Calendrimoi": ["Android"], "Medifiche": ["Android"],
                       "Carnet": ["macOS", "Linux", "Windows"], "MesDroits": ["Android"],
                       "Pli": ["Web"], "SansGoogle": ["Web"], "MacWiFiSigner": ["macOS"], "NASBox": ["macOS"]}
# Applis iPhone/iPad : le .ipa non signé est sur une branche à part du dépôt public.
# captures : chemins sur cette branche, ou « images/… » pour celles déjà rangées ici.
BRANCHES_IOS = {
    "Biblifilm": {"appareil": "iPad", "branche": "ipadOS", "fichier": "Biblifilm-iPad.ipa",
                  "captures": ["docs/1-bibliotheque.png", "docs/2-saison.png"]},
    "MeloDyx": {"appareil": "iPhone", "branche": "iOS", "fichier": "MeloDyx-iOS.ipa",
                "captures": ["images/iphone/melodyx-recherche.webp", "images/iphone/melodyx-reglages.webp"]},
    "Monivie": {"appareil": "iPhone", "branche": "iOS", "fichier": "Monivie-iOS.ipa",
                "captures": ["images/iphone/monivie.webp"]},
}
# Thème deviné pour un dépôt absent de presentation.js : premier mot trouvé dans ses sujets GitHub ou sa description.
THEMES_AUTO = {
    "jeux": ["steam", "mod-manager", "gaming", "game", "jeux", "jeu "],
    "sante": ["health", "santé", "medical", "médic"],
    "droits": ["rgpd", "gdpr", "vie privée"],
    "medias": ["music", "musique", "video", "vidéo", "photo", "film"],
    "ordinateur": ["macos", "linux", "windows"],
}
MAX_IMAGES = 6
VITRINE = "TmzVQS.github.io"  # captures de secours pour les dépôts qui n'en ont pas
ICI = Path(__file__).resolve().parent
DOSSIER_IMAGES = ICI / "images" / "projets"
EXT = (".png", ".jpg", ".jpeg", ".webp", ".gif")


def gh(*args: str) -> str:
    return subprocess.run(["gh", *args], check=True, capture_output=True, text=True).stdout


def ordre_naturel(chemin: str):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", chemin)]


def plateformes(description: str, langage: str) -> list[str]:
    d = description.lower()
    res = [p for p, mots in {
        "Android": ["android"],
        "macOS": ["macos", "mac ", "(mac)", "mac/", " mac"],
        "Linux": ["linux", "bazzite", "appimage", "proton"],
        "Windows": ["windows"],
        "Web": ["navigateur", "web app", "web "],
    }.items() if any(m in d for m in mots)]
    if not res and langage == "HTML":
        res = ["Web"]
    return res


def theme_devine(description: str, sujets: list[str]) -> str:
    texte = (" ".join(sujets) + " " + description + " ").lower()
    return next((t for t, mots in THEMES_AUTO.items() if any(m in texte for m in mots)), "quotidien")


def nettoyer(md: str) -> str:
    md = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", md)
    md = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"<[^>]+>", "", md)
    md = re.sub(r"[*_`]", "", md)
    return re.sub(r"\s+", " ", md).strip()


def lignes_logiques(bloc: str) -> list[str]:
    """Recolle les puces et les paragraphes écrits sur plusieurs lignes ; saute les blocs de code."""
    res, dans_code = [], False
    debut_element = re.compile(r"\s{0,3}([-*]|\d+[.)])\s+|\s*\||\s*#|\s*---")
    for ligne in bloc.split("\n"):
        if ligne.strip().startswith("```"):
            dans_code = not dans_code
            continue
        if dans_code:
            continue
        if not ligne.strip():
            res.append("")
        elif res and res[-1] and not debut_element.match(ligne) and not res[-1].lstrip().startswith("|"):
            res[-1] += " " + ligne.strip()  # suite de la puce ou du paragraphe
        else:
            res.append(ligne.rstrip())
    return res


def points(bloc: str) -> list[dict]:
    res = []
    lignes = lignes_logiques(bloc)
    for i, ligne in enumerate(lignes):
        # tableau à deux colonnes seulement (fonction | description)
        m = re.match(r"\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$", ligne)
        # en-tête de tableau (suivi de la ligne |---|---|) : ce n'est pas une fonction
        entete = i + 1 < len(lignes) and re.fullmatch(r"\s*\|[-:\s|]+\|\s*", lignes[i + 1]) is not None
        if m and entete:
            continue
        if m and not re.fullmatch(r"[-:\s|]*", ligne):
            titre, texte = nettoyer(m.group(1)), nettoyer(m.group(2))
        elif (m := re.match(r"\s{0,1}(?:[-*]|\d+[.)])\s+\*\*(.+?)\*\*\s*[:—–-]?\s*(.*)$", ligne)):
            titre, texte = nettoyer(m.group(1)).rstrip(" :."), nettoyer(m.group(2))
        elif (m := re.match(r"\s{0,1}(?:[-*]|\d+[.)])\s+(.+)$", ligne)):
            t = nettoyer(m.group(1))
            titre, _, texte = t.partition(" : ") if " : " in t else ("", "", t)
        elif (m := re.match(r"\*\*([^*]{2,40}?)\*\*\s*[:—–-]?\s*(.+)$", ligne)):
            # paragraphe « **Titre.** texte »
            titre, texte = nettoyer(m.group(1)).rstrip(" :."), nettoyer(m.group(2))
        else:
            continue
        texte = texte.lstrip(" ,;:—–-")
        if texte and len(texte) > 8:
            res.append({"titre": titre, "texte": texte})  # texte entier : le site le replie
    return res


def fonctions_du_readme(readme: str) -> list[dict]:
    """Points forts : section « Fonctions / Ce que ça fait / Features » du README, sinon la liste d'introduction."""
    sections = re.split(r"^##\s+", readme, flags=re.M)
    corps = lambda sec: sec.split("\n", 1)[1] if "\n" in sec else ""
    for sec in sections[1:]:
        titre = sec.split("\n", 1)[0]
        if re.search(r"fonction|ce qu|features", titre, re.I) and not re.search(r"fonctionnement", titre, re.I) and (res := points(corps(sec))):
            return res[:8]
    if res := points(sections[0]):
        return res[:8]
    # à défaut, une section « Fonctionnement » écrite en liste
    for sec in sections[1:]:
        if re.search(r"fonctionnement", sec.split("\n", 1)[0], re.I) and (res := points(corps(sec))):
            return res[:8]
    return []


def images_du_depot(nom: str, branche: str) -> tuple[list[str], str | None, list[dict]]:
    """Renvoie (captures dans l'ordre, icône éventuelle, points forts), en chemins du dépôt."""
    arbre = json.loads(gh("api", f"repos/{COMPTE}/{nom}/git/trees/{branche}?recursive=1"))
    fichiers = [e["path"] for e in arbre.get("tree", []) if e["type"] == "blob"]
    images = [f for f in fichiers if f.lower().endswith(EXT)]
    icone = next((f for f in images if re.search(r"(^|/)(icone|icon)\.(png|jpg|webp)$", f, re.I)), None)

    # 1. Images citées dans le README (hors badges et icône), dans leur ordre.
    try:
        readme = gh("api", f"repos/{COMPTE}/{nom}/readme", "-H", "Accept: application/vnd.github.raw")
    except subprocess.CalledProcessError:
        readme = ""
    cites = re.findall(r'!\[[^\]]*\]\(([^)\s]+)|<img[^>]+src="([^"]+)"', readme)
    captures = []
    for a, b in cites:
        chemin = (a or b).lstrip("./")
        if chemin in images and chemin != icone and chemin not in captures:
            captures.append(chemin)
    # 2. Puis les captures rangées dans docs/.
    for f in sorted(images, key=ordre_naturel):
        if f.startswith("docs/") and f != icone and f not in captures and not re.search(r"icon|logo", f, re.I):
            captures.append(f)
    return captures[:MAX_IMAGES], icone, fonctions_du_readme(readme)


def telecharger(nom: str, branche: str, chemin: str, sortie: Path, largeur: int) -> bool:
    url = f"https://raw.githubusercontent.com/{COMPTE}/{nom}/{branche}/{urllib.request.quote(chemin)}"
    return telecharger_url(url, chemin, sortie, largeur)


def telecharger_url(url: str, chemin: str, sortie: Path, largeur: int, silencieux: bool = False) -> bool:
    with tempfile.NamedTemporaryFile(suffix=Path(chemin).suffix) as tmp:
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                tmp.write(r.read())
            tmp.flush()
            from PIL import Image
            with Image.open(tmp.name) as im:
                im.seek(0)
                im = im.convert("RGBA" if "A" in im.getbands() else "RGB")
                im.thumbnail((largeur, largeur))  # réduit seulement, garde les proportions
                im.save(sortie, "WEBP", quality=82, method=6)
            return True
        except Exception as e:  # image illisible : on passe
            if not silencieux:
                print(f"  ! {chemin} : {e}")
            return False


def miniature(image: Path, taille: int = 720) -> None:
    """Copie réduite pour les cartes (dossier mini/ à côté de l'image) : le site l'affiche dans les listes."""
    from PIL import Image
    dossier = image.parent / "mini"
    dossier.mkdir(exist_ok=True)
    with Image.open(image) as im:
        im.thumbnail((taille, taille))
        im.save(dossier / image.name, "WEBP", quality=80, method=6)


def est_portrait(image: Path) -> bool:
    from PIL import Image
    with Image.open(image) as im:
        return im.height > im.width


def version_ios(nom: str, dossier: Path, imgs: list[str]) -> dict | None:
    """Version iPhone/iPad : lien du .ipa, et captures ajoutées à la suite de celles du dépôt."""
    if nom not in BRANCHES_IOS:
        return None
    v = BRANCHES_IOS[nom]
    try:
        gh("api", f"repos/{COMPTE}/{nom}/contents/{v['fichier']}?ref={v['branche']}", "--jq", ".size")
    except subprocess.CalledProcessError:
        print(f"  ! {nom} : pas de {v['fichier']} sur la branche {v['branche']}")
        return None
    for c in v["captures"]:
        if c.startswith("images/"):  # déjà dans ce portfolio
            imgs.append(c)
        elif telecharger(nom, v["branche"], c, sortie := dossier / f"{len(imgs) + 1}.webp", 1400):
            imgs.append(sortie.relative_to(ICI).as_posix())
    base = f"https://github.com/{COMPTE}/{nom}"
    return {"appareil": v["appareil"], "fichier": f"{base}/raw/{v['branche']}/{v['fichier']}",
            "page": f"{base}/tree/{v['branche']}"}


def projet(r: dict) -> dict:
    nom, branche = r["name"], r["defaultBranchRef"]["name"]
    print(f"{nom}…")
    captures, icone, fonctions = images_du_depot(nom, branche)
    # Le site lit la dernière release en direct : ici on note seulement s'il y en a une.
    a_release = gh("api", f"repos/{COMPTE}/{nom}/releases?per_page=1", "--jq", "length").strip() != "0"
    dossier = DOSSIER_IMAGES / nom
    dossier.mkdir(parents=True, exist_ok=True)
    imgs, de_la_vitrine = [], False
    for i, c in enumerate(captures, 1):
        sortie = dossier / f"{i}.webp"
        if telecharger(nom, branche, c, sortie, 1400):
            imgs.append(sortie.relative_to(ICI).as_posix())
    if not imgs:
        # Pas de capture dans le dépôt : celle de la vitrine TmzVQS.github.io, s'il y en a une.
        url = f"https://raw.githubusercontent.com/{COMPTE}/{VITRINE}/main/images/{urllib.request.quote(nom)}.webp"
        sortie = dossier / "1.webp"
        if telecharger_url(url, "vitrine", sortie, 1400, silencieux=True):
            imgs.append(sortie.relative_to(ICI).as_posix())
            de_la_vitrine = True
            print("  capture de la vitrine")
    ios = version_ios(nom, dossier, imgs)
    for img in imgs:
        if img.startswith("images/projets/"):
            miniature(ICI / img)
    ico = None
    if icone and telecharger(nom, branche, icone, dossier / "icone.webp", 160):
        ico = (dossier / "icone.webp").relative_to(ICI).as_posix()
    langage = (r["primaryLanguage"] or {}).get("name", "")
    description = r["description"] or ""
    return {
        "nom": nom, "description": description, "langage": langage,
        "plateformes": (PLATEFORMES_FORCEES.get(nom) or plateformes(description, langage)) + ([ios["appareil"]] if ios else []),
        "ios": ios,
        "theme": theme_devine(description, [t["name"] for t in r["repositoryTopics"] or []]),
        "url": r["url"], "etoiles": r["stargazerCount"],
        "images": imgs, "icone": ico, "fonctions": fonctions, "release": a_release,
        "portrait": bool(imgs) and est_portrait(ICI / imgs[0]),
        "vitrine": de_la_vitrine,  # petite capture de secours : pas dans le hero
    }


def main():
    repos = json.loads(gh("repo", "list", COMPTE, "--visibility", "public", "--source", "--limit", "100",
                          "--json", "name,description,primaryLanguage,url,updatedAt,stargazerCount,defaultBranchRef,repositoryTopics"))
    repos = [r for r in repos if r["name"] not in EXCLURE]
    repos.sort(key=lambda r: r["updatedAt"], reverse=True)

    if DOSSIER_IMAGES.exists():
        shutil.rmtree(DOSSIER_IMAGES)
    with ThreadPoolExecutor(6) as pool:  # garde l'ordre des dépôts
        projets = list(pool.map(projet, repos))

    (ICI / "projets.js").write_text(
        "// Généré par maj-projets.py — ne pas modifier à la main.\n"
        "window.PROJETS = " + json.dumps(projets, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8")
    print(f"projets.js : {len(projets)} dépôts, {sum(len(p['images']) for p in projets)} images.")


if __name__ == "__main__":
    main()
