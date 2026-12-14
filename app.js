// Site d'une seule page : toutes les vues sont déjà dans index.html, on affiche
// celle qui correspond à l'adresse (#/projets, #/projets/Nom, #/loisir…), sans rechargement.
(function () {
  "use strict";

  const NOM_SITE = "VGioM";
  const PROJETS = window.PROJETS || [];
  const COULEURS_PLATEFORME = {
    Android: "#16a34a", macOS: "#6366f1", Linux: "#d97706", Windows: "#0284c7", Web: "#db2777",
  };
  const DEGRADES = [
    ["#6366f1", "#8b5cf6"], ["#0ea5e9", "#14b8a6"], ["#f43f5e", "#f97316"],
    ["#8b5cf6", "#ec4899"], ["#14b8a6", "#22c55e"], ["#f97316", "#eab308"],
  ];

  const $ = (sel, racine = document) => racine.querySelector(sel);
  const el = (balise, attrs = {}, ...enfants) => {
    const n = document.createElement(balise);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "style") n.style.cssText = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    n.append(...enfants.flat().filter(e => e != null && e !== false));
    return n;
  };
  const degrade = nom => DEGRADES[[...nom].reduce((s, c) => s + c.charCodeAt(0), 0) % DEGRADES.length];
  const lienProjet = p => "#/projets/" + encodeURIComponent(p.nom);

  // ---------- Textes repliables : coupés sur quelques lignes, « Lire la suite » pour tout voir ----------
  // Le bouton n'apparaît que si le texte dépasse vraiment (vérifié après affichage et quand la fenêtre change).
  const repliable = (texte, classe = "") => {
    const p = el("p", { class: ("repliable " + classe).trim() }, texte);
    const bouton = el("button", {
      type: "button", class: "lire-suite", hidden: true, "aria-expanded": "false",
      onclick: e => {
        e.preventDefault(); e.stopPropagation(); // dans une carte (lien) : ne pas ouvrir le projet
        const ouvert = p.classList.toggle("ouvert");
        bouton.textContent = ouvert ? "Réduire" : "Lire la suite";
        bouton.setAttribute("aria-expanded", String(ouvert));
      },
    }, "Lire la suite");
    const bloc = el("div", { class: "bloc-repliable" }, p, bouton);
    observateur?.observe(p); // mesuré quand il devient visible (les pages cachées font 0 px)
    return bloc;
  };
  const majRepliable = p => {
    const bouton = p.nextElementSibling;
    if (!bouton || p.classList.contains("ouvert") || p.clientHeight === 0) return;
    bouton.hidden = p.scrollHeight <= p.clientHeight + 2;
  };
  const observateur = "ResizeObserver" in window ? new ResizeObserver(es => es.forEach(e => majRepliable(e.target))) : null;
  function verifierRepliables(racine = document) {
    requestAnimationFrame(() => racine.querySelectorAll(".bloc-repliable > .repliable").forEach(majRepliable));
  }
  let attente;
  window.addEventListener("resize", () => { clearTimeout(attente); attente = setTimeout(() => verifierRepliables(), 150); });

  // ---------- Éléments communs ----------
  function pastilles(p) {
    return el("div", { class: "pastilles" },
      p.plateformes.map(pl => el("span", { class: "pastille", style: `--c:${COULEURS_PLATEFORME[pl] || "#64748b"}` }, pl)),
      p.langage && el("span", { class: "pastille neutre" }, p.langage),
    );
  }

  function couverture(p) {
    const [c1, c2] = degrade(p.nom);
    const style = `--c1:${c1};--c2:${c2}`;
    if (!p.images.length) {
      return el("div", { class: "couverture vide", style },
        p.icone ? el("img", { src: p.icone, alt: "", loading: "lazy" }) : el("span", {}, p.nom[0]));
    }
    if (p.portrait && p.images.length >= 3) {
      return el("div", { class: "couverture trio", style },
        p.images.slice(0, 3).map(src => el("img", { src, alt: "", loading: "lazy" })));
    }
    if (p.portrait) {
      return el("div", { class: "couverture seule", style }, el("img", { src: p.images[0], alt: "", loading: "lazy" }));
    }
    return el("div", { class: "couverture paysage", style }, el("img", { src: p.images[0], alt: "", loading: "lazy" }));
  }

  function carteProjet(p) {
    return el("a", { class: "projet", href: lienProjet(p) },
      couverture(p),
      el("div", { class: "projet-corps" },
        el("div", { class: "projet-titre" },
          p.icone && el("img", { class: "projet-icone", src: p.icone, alt: "", loading: "lazy" }),
          el("h3", {}, p.nom),
          p.etoiles > 0 && el("span", { class: "etoiles" }, "★ " + p.etoiles)),
        repliable(p.description),
        pastilles(p)),
    );
  }

  // ---------- Accueil : aperçu (projets avec images, paysage d'abord) ----------
  function apercu() {
    const choix = [...PROJETS.filter(p => p.images.length && p.portrait && p.images.length >= 3).slice(0, 1),
                   ...PROJETS.filter(p => p.images.length && !p.portrait)].slice(0, 3);
    $("#apercu-projets").replaceChildren(...choix.map(carteProjet));
    verifierRepliables($("#apercu-projets"));
  }

  // ---------- Mes projets : filtre par plateforme ----------
  let filtre = "Tous";
  function listeProjets() {
    const plateformes = ["Tous", ...Object.keys(COULEURS_PLATEFORME).filter(pl => PROJETS.some(p => p.plateformes.includes(pl)))];
    $("#filtres").replaceChildren(...plateformes.map(pl => {
      const n = PROJETS.filter(p => pl === "Tous" || p.plateformes.includes(pl)).length;
      return el("button", {
        type: "button", "aria-pressed": String(pl === filtre),
        style: pl !== "Tous" ? `--c:${COULEURS_PLATEFORME[pl]}` : null,
        onclick: () => { filtre = pl; listeProjets(); },
      }, pl, el("span", { class: "compte" }, String(n)));
    }));
    $("#liste-projets").replaceChildren(
      ...PROJETS.filter(p => filtre === "Tous" || p.plateformes.includes(filtre)).map(carteProjet));
    verifierRepliables($("#liste-projets"));
  }

  // ---------- Fiche d'un projet ----------
  function ficheProjet(nom) {
    const p = PROJETS.find(x => x.nom === nom);
    const fiche = $("#fiche-projet");
    if (!p) {
      fiche.replaceChildren(el("p", {}, "Projet introuvable. ", el("a", { href: "#/projets" }, "Voir tous les projets")));
      return "Projet introuvable";
    }
    const [c1, c2] = degrade(p.nom);
    const galerie = p.images.length
      ? el("div", { class: "galerie" + (p.portrait ? " portrait" : "") },
          p.images.map((src, i) => el("button", {
            type: "button", class: "galerie-image", "aria-label": `Agrandir la capture ${i + 1}`,
            onclick: () => ouvrirVisionneuse(p.images, i),
          }, el("img", { src, alt: `${p.nom} : capture ${i + 1}`, loading: i < 2 ? "eager" : "lazy" }))))
      : el("div", { class: "galerie-vide", style: `--c1:${c1};--c2:${c2}` },
          p.icone ? el("img", { src: p.icone, alt: "" }) : el("span", {}, p.nom[0]),
          el("p", {}, "Pas encore de capture d'écran pour ce projet : le code est à voir sur GitHub."));

    const autres = PROJETS.filter(x => x !== p && x.images.length &&
      x.plateformes.some(pl => p.plateformes.includes(pl))).slice(0, 3);

    const telecharger = p.release ? el("div", { class: "telecharger" }) : null;
    const fonctions = (p.fonctions || []).length
      ? el("div", { class: "fiche-fonctions" },
          el("h2", {}, "Ce que ça fait"),
          el("ul", { class: "fonctions" }, p.fonctions.map(f => el("li", {}, f.titre && el("strong", {}, f.titre), repliable(f.texte)))))
      : null;

    fiche.replaceChildren(
      el("a", { class: "retour", href: "#/projets" }, "← Tous mes projets"),
      el("div", { class: "fiche-entete" },
        el("div", { class: "fiche-icone", style: `--c1:${c1};--c2:${c2}` },
          p.icone ? el("img", { src: p.icone, alt: "" }) : el("span", {}, p.nom[0])),
        el("div", {},
          el("h1", {}, p.nom),
          el("p", { class: "chapo" }, p.description),
          pastilles(p)),
        el("a", { class: "bouton" + (p.release ? " bouton-contour" : ""), href: p.url, rel: "noopener" }, "Voir sur GitHub")),
      telecharger,
      galerie,
      fonctions,
      autres.length && el("div", { class: "fiche-autres" },
        el("h2", {}, "Dans le même esprit"),
        el("div", { class: "grille-projets" }, autres.map(carteProjet))),
    );
    if (telecharger) blocTelechargement(p, telecharger);
    verifierRepliables(fiche);
    return p.nom;
  }

  // ---------- Dernière release (lue en direct sur GitHub : toujours la plus récente) ----------
  function typeFichier(nom) {
    const n = nom.toLowerCase();
    const abi = (n.match(/arm64-v8a|armeabi-v7a|x86_64|universal/) || [])[0];
    if (n.endsWith(".apk")) return { ordre: abi === "armeabi-v7a" || abi === "x86_64" ? 1 : 0, texte: "Android (APK)" + (abi ? " · " + ({ "arm64-v8a": "téléphones récents", "armeabi-v7a": "anciens téléphones", x86_64: "émulateur / x86", universal: "universel" })[abi] : "") };
    if (n.endsWith(".appimage")) return { ordre: 2, texte: "Linux (AppImage)" };
    if (n.endsWith(".exe") || n.includes("win")) return { ordre: 3, texte: "Windows" };
    if (n.includes("mac") || n.endsWith(".dmg")) return { ordre: 4, texte: "macOS" };
    return { ordre: 5, texte: nom };
  }
  const taille = o => o > 1048576 ? (o / 1048576).toFixed(o > 1e8 ? 0 : 1).replace(".", ",") + " Mo" : Math.max(1, Math.round(o / 1024)) + " Ko";

  // Pour chaque plateforme, le fichier de la release la plus récente qui en contient un
  // (certains dépôts publient Mac, Linux, Android… dans des releases séparées).
  async function blocTelechargement(p, conteneur) {
    const page = p.url + "/releases/latest";
    conteneur.replaceChildren(el("a", { class: "bouton", href: page, rel: "noopener" }, "Télécharger la dernière version"));
    try {
      const r = await fetch(`https://api.github.com/repos/${p.url.split("/").slice(-2).join("/")}/releases?per_page=20`,
        { headers: { Accept: "application/vnd.github+json" } });
      if (!r.ok) return; // limite d'appels atteinte : le lien vers la page GitHub suffit
      const releases = (await r.json()).filter(x => !x.draft && !x.prerelease);
      if (!releases.length) return;
      const vus = new Map();
      for (const rel of releases) {
        for (const a of rel.assets) {
          if (/\.(zsync|sha256|sig|asc|txt|json)$/i.test(a.name)) continue;
          const t = typeFichier(a.name);
          if (!vus.has(t.texte)) vus.set(t.texte, { ...a, ...t, version: rel.tag_name, date: rel.published_at });
        }
      }
      let fichiers = [...vus.values()].sort((a, b) => a.ordre - b.ordre);
      if (fichiers.some(f => f.ordre < 5)) fichiers = fichiers.filter(f => f.ordre < 5); // vieux fichiers sans plateforme

      const recente = fichiers.reduce((m, f) => (!m || f.date > m.date ? f : m), null);
      if (!recente) return;
      const date = new Date(recente.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
      const plusieursVersions = new Set(fichiers.map(f => f.version)).size > 1;
      conteneur.replaceChildren(
        el("div", { class: "telecharger-entete" },
          el("strong", {}, plusieursVersions ? "Dernières versions" : "Dernière version : " + recente.version),
          el("span", {}, "mise à jour le " + date)),
        el("div", { class: "telecharger-fichiers" }, fichiers.map((a, i) =>
          el("a", { class: "bouton" + (i ? " bouton-contour" : ""), href: a.browser_download_url, rel: "noopener" },
            "Télécharger · " + a.texte, el("small", {}, (plusieursVersions ? a.version + " · " : "") + taille(a.size))))),
        el("a", { class: "lien-fleche", href: p.url + "/releases", rel: "noopener" }, "Notes de version et anciens fichiers"));
    } catch { /* hors ligne : on garde le lien simple */ }
  }

  // ---------- Visionneuse ----------
  const visionneuse = $("#visionneuse");
  let vImages = [], vIndex = 0;
  function montrer(i) {
    vIndex = (i + vImages.length) % vImages.length;
    $("img", visionneuse).src = vImages[vIndex];
    for (const b of visionneuse.querySelectorAll(".visionneuse-nav")) b.hidden = vImages.length < 2;
  }
  function ouvrirVisionneuse(images, i) { vImages = images; montrer(i); visionneuse.showModal(); }
  $(".visionneuse-fermer", visionneuse).addEventListener("click", () => visionneuse.close());
  $(".prec", visionneuse).addEventListener("click", () => montrer(vIndex - 1));
  $(".suiv", visionneuse).addEventListener("click", () => montrer(vIndex + 1));
  visionneuse.addEventListener("click", e => { if (e.target === visionneuse) visionneuse.close(); });
  visionneuse.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") montrer(vIndex - 1);
    if (e.key === "ArrowRight") montrer(vIndex + 1);
  });

  // ---------- Routeur ----------
  const vues = [...document.querySelectorAll(".vue")];
  function router() {
    const h = location.hash;
    if (h && !h.startsWith("#/")) return; // ancre interne (ex. lien d'évitement) : pas un changement de page
    const [, page = "", detail] = decodeURIComponent(h).match(/^#\/([^/]*)\/?(.*)$/) || [];
    let cle = page || "accueil";
    if (cle === "projet-phare") cle = "loisir"; // ancienne adresse
    let titre;
    if (cle === "projets" && detail) { cle = "projet"; titre = ficheProjet(detail); }
    if (!vues.some(v => v.dataset.vue === cle)) cle = "accueil";
    for (const v of vues) v.hidden = v.dataset.vue !== cle;
    titre = titre || $(`.vue[data-vue="${cle}"]`).dataset.titre;
    document.title = `${NOM_SITE} — ${titre}`;
    const actif = cle === "projet" ? "projets" : cle;
    for (const a of document.querySelectorAll("[data-lien]")) {
      a.toggleAttribute("aria-current", a.dataset.lien === actif && actif !== "accueil");
    }
    fermerMenu();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // ---------- Menu mobile ----------
  const boutonMenu = $(".menu-bouton");
  function fermerMenu() { document.body.classList.remove("menu-ouvert"); boutonMenu.setAttribute("aria-expanded", "false"); }
  boutonMenu.addEventListener("click", () => {
    const ouvert = document.body.classList.toggle("menu-ouvert");
    boutonMenu.setAttribute("aria-expanded", String(ouvert));
  });

  // ---------- Accueil : chiffres ----------
  function stats() {
    const plateformes = new Set(PROJETS.flatMap(p => p.plateformes));
    const langages = new Set(PROJETS.map(p => p.langage).filter(Boolean));
    const chiffres = [[PROJETS.length, "projets publiés"], [plateformes.size, "plateformes"], [langages.size, "langages"]];
    $("#stats-hero").replaceChildren(...chiffres.map(([n, t]) => el("li", {}, el("strong", {}, String(n)), t)));
  }

  // ---------- Démarrage ----------
  stats();
  apercu();
  listeProjets();
  $("#annee").textContent = new Date().getFullYear();
  window.addEventListener("hashchange", () => (window.transitionPage ? window.transitionPage(router) : router()));
  router();
})();

// ---------- Accueil : fond animé (vagues et lueur qui suivent la souris) ----------
(() => {
  const hero = document.querySelector(".hero");
  const toile = hero && hero.querySelector(".hero-vagues");
  if (!toile) return;
  const ctx = toile.getContext("2d");
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  const NB = 14;                          // nombre de lignes de vague
  let l = 0, h = 0, t = 0, enCours = false, visible = true;
  const souris = { x: -1e4, y: -1e4, cx: -1e4, cy: -1e4, force: 0, cible: 0 };

  function taille() {
    const r = toile.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    l = r.width; h = r.height;
    toile.width = Math.round(l * dpr); toile.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function dessiner() {
    if (!l || !h) return; // accueil masqué : rien à dessiner
    ctx.clearRect(0, 0, l, h);
    // la position suivie rattrape la souris en douceur
    souris.cx += (souris.x - souris.cx) * .08;
    souris.cy += (souris.y - souris.cy) * .08;
    souris.force += (souris.cible - souris.force) * .05;
    const teinte = 250 + (souris.cx > 0 ? (souris.cx / l) * 80 : 0);   // indigo → rose selon x
    const pas = Math.max(12, l / 90);
    for (let i = 0; i < NB; i++) {
      const base = h * (0.18 + 0.7 * i / (NB - 1));
      const amp = 10 + 6 * Math.sin(i * 1.7);
      const grad = ctx.createLinearGradient(0, 0, l, 0);
      grad.addColorStop(0, `hsl(${teinte - 40} 90% 70% / 0)`);
      grad.addColorStop(.5, `hsl(${teinte + i * 4} 90% 72% / ${.26 + .1 * Math.sin(t * .8 + i)})`);
      grad.addColorStop(1, `hsl(${teinte + 40} 90% 70% / 0)`);
      ctx.strokeStyle = grad; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let x = -pas; x <= l + pas; x += pas) {
        let y = base + amp * Math.sin(x * .006 + t * .9 + i * .55) + amp * .5 * Math.sin(x * .013 - t * .6 + i);
        // bosse de vague autour du curseur
        const dx = x - souris.cx, dy = base - souris.cy;
        const d2 = dx * dx + dy * dy * 2.2;
        y += souris.force * 60 * Math.exp(-d2 / 26000) * Math.sin(dx * .03 - t * 4);
        x === -pas ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    hero.style.setProperty("--teinte-souris", `${(teinte - 250) * .8}deg`);
  }

  function boucle() {
    if (!enCours) return;
    t += calme.matches ? 1 / 240 : 1 / 60;
    dessiner();
    requestAnimationFrame(boucle);
  }
  function relancer() {
    const doitTourner = visible && !document.hidden;
    if (doitTourner && !enCours) { enCours = true; requestAnimationFrame(boucle); }
    else if (!doitTourner) { enCours = false; dessiner(); }
  }

  hero.addEventListener("pointermove", e => {
    const r = hero.getBoundingClientRect();
    souris.x = e.clientX - r.left; souris.y = e.clientY - r.top; souris.cible = 1;
    if (souris.cx < -1e3) { souris.cx = souris.x; souris.cy = souris.y; }
    hero.style.setProperty("--mx", `${souris.x}px`);
    hero.style.setProperty("--my", `${souris.y}px`);
    hero.classList.add("survol");
  });
  hero.addEventListener("pointerleave", () => { souris.cible = 0; hero.classList.remove("survol"); });

  new ResizeObserver(() => { taille(); if (!enCours) dessiner(); }).observe(toile);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; relancer(); }).observe(hero);
  document.addEventListener("visibilitychange", relancer);
  calme.addEventListener("change", relancer);
  taille();
  relancer();
})();
