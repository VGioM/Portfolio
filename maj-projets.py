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
MAX_IMAGES = 6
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


def nettoyer(md: str) -> str:
    md = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", md)
    md = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"<[^>]+>", "", md)
    md = re.sub(r"[*_`]", "", md)
    return re.sub(r"\s+", " ", md).strip()


def points(bloc: str) -> list[dict]:
    res = []
    lignes = bloc.split("\n")
    for i, ligne in enumerate(lignes):
        m = re.match(r"\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*$", ligne)
        # en-tête de tableau (suivi de la ligne |---|---|) : ce n'est pas une fonction
        entete = i + 1 < len(lignes) and re.fullmatch(r"\s*\|[-:\s|]+\|\s*", lignes[i + 1]) is not None
        if m and entete:
            continue
        if m and not re.fullmatch(r"[-:\s|]*", ligne):
            titre, texte = nettoyer(m.group(1)), nettoyer(m.group(2))
        elif (m := re.match(r"\s{0,1}[-*]\s+\*\*(.+?)\*\*\s*[:—–-]?\s*(.*)$", ligne)):
            titre, texte = nettoyer(m.group(1)).rstrip(" :."), nettoyer(m.group(2))
        elif (m := re.match(r"\s{0,1}[-*]\s+(.+)$", ligne)):
            t = nettoyer(m.group(1))
            titre, _, texte = t.partition(" : ") if " : " in t else ("", "", t)
        else:
            continue
        texte = texte.lstrip(" ,;:—–-")
        if texte and len(texte) > 8:
            res.append({"titre": titre, "texte": texte})  # texte entier : le site le replie
    return res


def fonctions_du_readme(readme: str) -> list[dict]:
    """Points forts : section « Fonctions / Ce que ça fait / Features » du README, sinon la liste d'introduction."""
    sections = re.split(r"^##\s+", readme, flags=re.M)
    for sec in sections[1:]:
        titre = sec.split("\n", 1)[0]
        if re.search(r"fonction|ce qu|features", titre, re.I) and not re.search(r"fonctionnement", titre, re.I) and (res := points(sec.split("\n", 1)[1] if "\n" in sec else "")):
            return res[:8]
    return points(sections[0])[:8]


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
            print(f"  ! {chemin} : {e}")
            return False


def est_portrait(image: Path) -> bool:
    from PIL import Image
    with Image.open(image) as im:
        return im.height > im.width


def main():
    repos = json.loads(gh("repo", "list", COMPTE, "--visibility", "public", "--source", "--limit", "100",
                          "--json", "name,description,primaryLanguage,url,updatedAt,stargazerCount,defaultBranchRef"))
    repos = [r for r in repos if r["name"] not in EXCLURE]
    repos.sort(key=lambda r: r["updatedAt"], reverse=True)

    if DOSSIER_IMAGES.exists():
        shutil.rmtree(DOSSIER_IMAGES)
    projets = []
    for r in repos:
        nom, branche = r["name"], r["defaultBranchRef"]["name"]
        print(f"{nom}…")
        captures, icone, fonctions = images_du_depot(nom, branche)
        # Le site lit la dernière release en direct : ici on note seulement s'il y en a une.
        a_release = gh("api", f"repos/{COMPTE}/{nom}/releases?per_page=1", "--jq", "length").strip() != "0"
        dossier = DOSSIER_IMAGES / nom
        dossier.mkdir(parents=True, exist_ok=True)
        imgs = []
        for i, c in enumerate(captures, 1):
            sortie = dossier / f"{i}.webp"
            if telecharger(nom, branche, c, sortie, 1400):
                imgs.append(sortie.relative_to(ICI).as_posix())
        ico = None
        if icone and telecharger(nom, branche, icone, dossier / "icone.webp", 160):
            ico = (dossier / "icone.webp").relative_to(ICI).as_posix()
        langage = (r["primaryLanguage"] or {}).get("name", "")
        description = r["description"] or ""
        projets.append({
            "nom": nom, "description": description, "langage": langage,
            "plateformes": PLATEFORMES_FORCEES.get(nom) or plateformes(description, langage),
            "url": r["url"], "etoiles": r["stargazerCount"],
            "images": imgs, "icone": ico, "fonctions": fonctions, "release": a_release,
            "portrait": bool(imgs) and est_portrait(ICI / imgs[0]),
        })

    (ICI / "projets.js").write_text(
        "// Généré par maj-projets.py — ne pas modifier à la main.\n"
        "window.PROJETS = " + json.dumps(projets, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8")
    print(f"projets.js : {len(projets)} dépôts, {sum(len(p['images']) for p in projets)} images.")


if __name__ == "__main__":
    main()
