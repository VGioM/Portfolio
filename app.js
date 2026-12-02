// Site d'une seule page : toutes les vues sont déjà dans index.html, on affiche
// celle qui correspond à l'adresse (#/projets, #/projets/Nom, #/projet-phare…), sans rechargement.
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
        el("p", {}, p.description),
        pastilles(p)),
    );
  }

  // ---------- Accueil : aperçu (projets avec images, paysage d'abord) ----------
  function apercu() {
    const choix = [...PROJETS.filter(p => p.images.length && p.portrait && p.images.length >= 3).slice(0, 1),
                   ...PROJETS.filter(p => p.images.length && !p.portrait)].slice(0, 3);
    $("#apercu-projets").replaceChildren(...choix.map(carteProjet));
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

    fiche.replaceChildren(
      el("a", { class: "retour", href: "#/projets" }, "← Tous mes projets"),
      el("div", { class: "fiche-entete" },
        el("div", { class: "fiche-icone", style: `--c1:${c1};--c2:${c2}` },
          p.icone ? el("img", { src: p.icone, alt: "" }) : el("span", {}, p.nom[0])),
        el("div", {},
          el("h1", {}, p.nom),
          el("p", { class: "chapo" }, p.description),
          pastilles(p)),
        el("a", { class: "bouton", href: p.url, rel: "noopener" }, "Voir sur GitHub")),
      galerie,
      autres.length && el("div", { class: "fiche-autres" },
        el("h2", {}, "Dans le même esprit"),
        el("div", { class: "grille-projets" }, autres.map(carteProjet))),
    );
    return p.nom;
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
  window.addEventListener("hashchange", router);
  router();
})();
