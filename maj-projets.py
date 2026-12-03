#!/usr/bin/env python3
"""Régénère projets.js et images/projets/ à partir des dépôts GitHub PUBLICS.

Nécessite : gh (connecté) et ImageMagick (magick).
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

COMPTE = "VGioM"
EXCLURE: set[str] = {"Portfolio"}
# Plateformes à imposer quand la description ne suffit pas à les deviner.
PLATEFORMES_FORCEES = {"windows-sync-horloge": ["Windows"], "Nutrifood": ["Android"]}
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


def images_du_depot(nom: str, branche: str) -> tuple[list[str], str | None]:
    """Renvoie (captures dans l'ordre, icône éventuelle), en chemins du dépôt."""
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
    return captures[:MAX_IMAGES], icone


def telecharger(nom: str, branche: str, chemin: str, sortie: Path, largeur: int) -> bool:
    url = f"https://raw.githubusercontent.com/{COMPTE}/{nom}/{branche}/{urllib.request.quote(chemin)}"
    with tempfile.NamedTemporaryFile(suffix=Path(chemin).suffix) as tmp:
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                tmp.write(r.read())
            tmp.flush()
            subprocess.run(["magick", tmp.name + "[0]", "-resize", f"{largeur}x{largeur}>",
                            "-quality", "82", str(sortie)], check=True, capture_output=True)
            return True
        except Exception as e:  # image illisible : on passe
            print(f"  ! {chemin} : {e}")
            return False


def est_portrait(image: Path) -> bool:
    l, h = subprocess.run(["magick", "identify", "-format", "%w %h", str(image)],
                          check=True, capture_output=True, text=True).stdout.split()
    return int(h) > int(l)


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
        captures, icone = images_du_depot(nom, branche)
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
            "images": imgs, "icone": ico,
            "portrait": bool(imgs) and est_portrait(ICI / imgs[0]),
        })

    (ICI / "projets.js").write_text(
        "// Généré par maj-projets.py — ne pas modifier à la main.\n"
        "window.PROJETS = " + json.dumps(projets, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8")
    print(f"projets.js : {len(projets)} dépôts, {sum(len(p['images']) for p in projets)} images.")


if __name__ == "__main__":
    main()
