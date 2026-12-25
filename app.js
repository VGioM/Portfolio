// Site d'une seule page : toutes les vues sont déjà dans index.html, on affiche
// celle qui correspond à l'adresse (#/projets, #/projets/Nom, #/loisir…), sans rechargement.
(function () {
  "use strict";

  const NOM_SITE = "VGioM";
  const INFOS = window.PRESENTATION || {};
  const THEMES = window.THEMES || {};
  const ORDRE = Object.keys(INFOS);
  const rang = p => (ORDRE.includes(p.nom) ? ORDRE.indexOf(p.nom) : ORDRE.length);
  // Projets dans l'ordre choisi dans presentation.js (les nouveaux, pas encore présentés, à la fin).
  const PROJETS = (window.PROJETS || []).slice().sort((a, b) => rang(a) - rang(b));
  // Sans présentation écrite : thème deviné par maj-projets.py, et description GitHub à la place des textes.
  const info = p => INFOS[p.nom] || { theme: p.theme };
  const titre = p => info(p).titre || p.nom;
  const COULEURS_PLATEFORME = {
    Android: "#0E8A91", macOS: "#D6246E", Linux: "#C2620A", Windows: "#3F63D8", iPhone: "#1F8A4C", iPad: "#6B7A10", Web: "#8A4FE0",
  };
  const DEGRADES = [
    ["#FF3D8B", "#FFC98A"], ["#34C3C9", "#8EB1FF"], ["#C9A0FF", "#FF3D8B"],
    ["#2B2340", "#FF3D8B"], ["#34C3C9", "#C9A0FF"], ["#FF8A5B", "#FFC98A"],
  ];

  const $ = (sel, racine = document) => racine.querySelector(sel);
  const el = (balise, attrs = {}, ...enfants) => {
    const n = document.createElement(balise);
    if (balise === "img") n.decoding = "async";   // décodage des captures hors du fil principal : pas d'à-coup au défilement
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
  window.titreProjet = nom => (INFOS[nom] && INFOS[nom].titre) || nom;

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
  function pastilles(p, avecLangage = false) {
    return el("div", { class: "pastilles" },
      p.plateformes.map(pl => el("span", { class: "pastille", style: `--c:${COULEURS_PLATEFORME[pl] || "#64748b"}` }, pl)),
      avecLangage && p.langage && el("span", { class: "pastille neutre" }, p.langage),
    );
  }

  // Les cartes affichent la miniature (720 px au plus, dossier mini/) : bien plus légère à afficher que la capture entière.
  const mini = src => src.replace(/\/(\d+\.webp)$/, "/mini/$1");

  function couverture(p) {
    const [c1, c2] = degrade(p.nom);
    const style = `--c1:${c1};--c2:${c2}`;
    if (!p.images.length) {
      return el("div", { class: "couverture vide", style },
        p.icone ? el("img", { src: p.icone, alt: "", loading: "lazy" }) : el("span", {}, titre(p)[0]));
    }
    if (p.portrait && p.images.length >= 3) {
      return el("div", { class: "couverture trio", style },
        p.images.slice(0, 3).map(src => el("img", { src: mini(src), alt: "", loading: "lazy" })));
    }
    if (p.portrait) {
      return el("div", { class: "couverture seule", style }, el("img", { src: mini(p.images[0]), alt: "", loading: "lazy" }));
    }
    return el("div", { class: "couverture paysage" + (p.vitrine ? " ajustee" : ""), style }, el("img", { src: mini(p.images[0]), alt: "", loading: "lazy" }));
  }

  function carteProjet(p) {
    return el("a", { class: "projet", href: lienProjet(p), "data-nom": p.nom },
      couverture(p),
      el("div", { class: "projet-corps" },
        el("div", { class: "projet-titre" },
          p.icone && el("img", { class: "projet-icone", src: p.icone, alt: "", loading: "lazy" }),
          el("h3", {}, titre(p)),
          p.etoiles > 0 && el("span", { class: "etoiles" }, "★ " + p.etoiles)),
        info(p).theme && el("p", { class: "projet-theme" }, THEMES[info(p).theme]),
        repliable(info(p).accroche || p.description),
        el("div", { class: "projet-pied" }, pastilles(p), el("span", { class: "projet-lien" }, "Voir le projet"))),
    );
  }

  // ---------- Accueil : aperçu (projets avec images, paysage d'abord) ----------
  function apercu() {
    const VEDETTES = ["Monivie", "Nutrifood", "NASBox", "Pellicule", "MesDroits", "MinimalSteam"];
    const choix = VEDETTES.map(n => PROJETS.find(p => p.nom === n)).filter(p => p && p.images.length);
    $("#apercu-projets").replaceChildren(...choix.map(carteProjet));
    verifierRepliables($("#apercu-projets"));
  }

  // ---------- L'IA dans mes projets : les exemples écrits dans presentation.js (champ « ia ») ----------
  const recitIa = ia => el("div", { class: "fiche-recit" },
    [["Ce que j'ai confié à l'IA", ia.confie, "solution"], ["Le piège", ia.piege, "besoin"], ["Comment j'ai contrôlé", ia.controle, "realise"]]
      .map(([t, texte, c]) => el("section", { class: "recit " + c }, el("h3", {}, t), el("p", {}, texte))));
  function casIa(nom) {
    const cas = PROJETS.filter(p => info(p).ia);
    const choisi = cas.find(p => p.nom === nom) || cas[0];
    if (!choisi) return;
    const zone = $("#cas-choix");
    if (!zone.children.length) {
      zone.append(...cas.map(p => el("button", { type: "button", "data-cas": p.nom, onclick: () => casIa(p.nom) }, info(p).ia.onglet)));
    }
    for (const b of zone.children) b.setAttribute("aria-pressed", String(b.dataset.cas === choisi.nom));
    $("#cas-ia").replaceChildren(recitIa(info(choisi).ia),
      el("a", { class: "lien-fleche", href: lienProjet(choisi) }, "Voir le projet " + titre(choisi)));
  }

  // ---------- Mes projets : filtres par thème et par plateforme ----------
  let filtreTheme = "Tous", filtrePlateforme = "Toutes";
  const garde = (p, th = filtreTheme, pl = filtrePlateforme) =>
    (th === "Tous" || info(p).theme === th) && (pl === "Toutes" || p.plateformes.includes(pl));
  function rangeeFiltres(libelle, valeurs, actif, nom, compte, couleur, choisir) {
    return el("div", { class: "filtres-rangee", role: "group", "aria-label": libelle },
      el("span", { class: "filtres-libelle" }, libelle),
      el("div", { class: "filtres-choix" }, valeurs.map(v => el("button", {
        type: "button", "aria-pressed": String(v === actif), style: couleur(v),
        onclick: () => { choisir(v); listeProjets(); },
      }, nom(v), el("span", { class: "compte" }, String(compte(v)))))));
  }
  function listeProjets() {
    const themes = ["Tous", ...Object.keys(THEMES).filter(t => PROJETS.some(p => info(p).theme === t))];
    const plateformes = ["Toutes", ...Object.keys(COULEURS_PLATEFORME).filter(pl => PROJETS.some(p => p.plateformes.includes(pl)))];
    // garder la position des lignes de filtres qui défilent (téléphone) quand on change de choix
    const decalages = [...document.querySelectorAll("#filtres .filtres-choix")].map(r => r.scrollLeft);
    $("#filtres").replaceChildren(
      rangeeFiltres("Thème", themes, filtreTheme, t => THEMES[t] || "Tous",
        t => PROJETS.filter(p => garde(p, t)).length, () => null, t => { filtreTheme = t; }),
      rangeeFiltres("Plateforme", plateformes, filtrePlateforme, pl => pl,
        pl => PROJETS.filter(p => garde(p, filtreTheme, pl)).length,
        pl => (pl !== "Toutes" ? `--c:${COULEURS_PLATEFORME[pl]}` : null), pl => { filtrePlateforme = pl; }));
    document.querySelectorAll("#filtres .filtres-choix").forEach((r, i) => { r.scrollLeft = decalages[i] || 0; });
    const liste = PROJETS.filter(p => garde(p));
    $("#liste-projets").replaceChildren(...(liste.length ? liste.map(carteProjet)
      : [el("p", { class: "liste-vide" }, "Aucun projet pour ce choix. ",
          el("button", { type: "button", class: "lien-bouton", onclick: () => { filtreTheme = "Tous"; filtrePlateforme = "Toutes"; listeProjets(); } }, "Tout afficher"))]));
    verifierRepliables($("#liste-projets"));
    defileur.scrollTo({ top: 0, left: 0, behavior: "instant" });
    cadrerListe();
  }

  // La liste défile dans son cadre : deux rangées visibles sur ordinateur (6 projets), une ligne à balayer sur téléphone.
  const defileur = $("#liste-projets");
  const enLigne = matchMedia("(max-width: 700px)");
  // Places des cartes, mesurées une fois (affichage, filtre, taille de fenêtre) : pendant le défilement on ne mesure plus rien.
  let places = [], debuts = [], maxListe = 0, vueListe = 0;
  function cadrerListe(garderHauteur = false) {
    if (!defileur.clientWidth) return; // page masquée
    const cartes = [...defileur.querySelectorAll(".projet")], ligne = enLigne.matches;
    const hauts = [...new Set(cartes.map(c => c.offsetTop))];
    const deux = hauts.length > 2 ? hauts[2] - hauts[0] : 0;
    if (garderHauteur !== true) defileur.style.maxHeight = deux && !ligne ? Math.max(360, Math.min(deux + 8, innerHeight - 150)) + "px" : "";
    places = cartes.map(c => (ligne ? c.offsetLeft + c.offsetWidth / 2 : c.offsetTop + c.offsetHeight / 2));
    debuts = [...new Set(cartes.map(c => (ligne ? c.offsetLeft : c.offsetTop)))].map(v => v - (ligne ? 16 : 20));
    vueListe = ligne ? defileur.clientWidth : defileur.clientHeight;
    maxListe = (ligne ? defileur.scrollWidth : defileur.scrollHeight) - vueListe;
    positionListe();
  }
  const texteListe = document.createTextNode("");
  $("#projets-position").append(texteListe);
  const ouListe = () => (enLigne.matches ? defileur.scrollLeft : defileur.scrollTop);
  function positionListe() {
    const ici = ouListe(), n = places.length;
    let a = 0, b = 0;
    places.forEach((c, i) => { if (c > ici && c < ici + vueListe) { a ||= i + 1; b = i + 1; } });
    const texte = !n ? "Aucun projet" : !a ? `${n} projets` : a === 1 && b === n ? `${n} projet${n > 1 ? "s" : ""}`
      : a === b ? `Projet ${a} sur ${n}` : `Projets ${a} à ${b} sur ${n}`;
    if (texteListe.data !== texte) texteListe.data = texte;
    const debut = ici <= 4, fin = ici >= maxListe - 4;
    if (boutonPrec.disabled !== debut) boutonPrec.disabled = debut;
    if (boutonSuiv.disabled !== fin) boutonSuiv.disabled = fin;
  }
  const boutonPrec = $("#projets-prec"), boutonSuiv = $("#projets-suiv");
  // Les flèches s'arrêtent toujours au début d'une rangée (ou d'une carte sur téléphone)
  function avancer(sens) {
    const pas = enLigne.matches ? 1 : 2, ici = ouListe();
    let i = debuts.findLastIndex(d => d <= ici + 4);
    if (sens < 0 && debuts[i] < ici - 4) i++; // entre deux rangées : on revient d'abord au début de celle-ci
    const but = debuts[Math.max(0, Math.min(debuts.length - 1, i + sens * pas))];
    defileur.scrollTo({ [enLigne.matches ? "left" : "top"]: but,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  boutonPrec.addEventListener("click", () => avancer(-1));
  boutonSuiv.addEventListener("click", () => avancer(1));
  // Pendant le défilement, les effets de survol sont en pause (classe « defile ») : la souris passe sur chaque carte.
  let imageListe = 0, finDefile = 0;
  defileur.addEventListener("scroll", () => {
    if (!finDefile) defileur.classList.add("defile");
    clearTimeout(finDefile);
    finDefile = setTimeout(() => { finDefile = 0; defileur.classList.remove("defile"); }, 140);
    imageListe ||= requestAnimationFrame(() => { imageListe = 0; positionListe(); });
  }, { passive: true });
  // « Lire la suite » agrandit une carte : les places changent
  defileur.addEventListener("click", e => { if (e.target.closest(".lire-suite")) requestAnimationFrame(() => cadrerListe(true)); });
  let attenteCadre = 0;
  window.addEventListener("resize", () => { attenteCadre ||= requestAnimationFrame(() => { attenteCadre = 0; cadrerListe(); }); });
  document.fonts?.ready.then(cadrerListe);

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
      ? el("div", { class: "galerie" + (p.portrait ? " portrait" : "") + (p.images.length === 1 ? " une" : "") },
          p.images.map((src, i) => el("button", {
            type: "button", class: "galerie-image", "aria-label": `Agrandir la capture ${i + 1}`,
            onclick: () => ouvrirVisionneuse(p.images, i),
          }, el("img", { src, alt: `${titre(p)} : capture ${i + 1}`, loading: i < 2 ? "eager" : "lazy" }))))
      : el("div", { class: "galerie-vide", style: `--c1:${c1};--c2:${c2}` },
          p.icone ? el("img", { src: p.icone, alt: "" }) : el("span", {}, titre(p)[0]),
          el("p", {}, "Pas encore de capture d'écran pour ce projet."));

    const I = info(p);
    // « Dans le même esprit » : même thème d'abord, puis même plateforme
    const proches = x => (info(x).theme === I.theme ? 2 : 0) + (x.plateformes.some(pl => p.plateformes.includes(pl)) ? 1 : 0);
    const autres = PROJETS.filter(x => x !== p && x.images.length && proches(x) > 0)
      .sort((a, b) => proches(b) - proches(a)).slice(0, 3);
    const recit = I.besoin ? el("div", { class: "fiche-recit" },
      [["Le besoin", I.besoin, "besoin"], ["Ce que fait l'application", I.solution, "solution"], ["Ce que j'ai réalisé", I.realise, "realise"]]
        .map(([t, texte, c]) => el("section", { class: "recit " + c }, el("h2", {}, t), el("p", {}, texte)))) : null;
    const partIa = I.ia ? el("div", { class: "fiche-ia" }, el("h2", {}, "Le rôle de l'IA dans ce projet"), recitIa(I.ia)) : null;
    const competences = (I.competences || []).length ? el("div", { class: "fiche-competences" },
      el("h2", {}, "Compétences mises en œuvre"),
      el("ul", { class: "puces-tech" }, I.competences.map(c => el("li", {}, c)))) : null;

    const telecharger = p.release ? el("div", { class: "telecharger" }) : null;
    // Version iPhone ou iPad : fichier non signé, sur une branche à part du dépôt
    const telechargerIos = p.ios ? el("div", { class: "telecharger telecharger-ios" },
      el("div", { class: "telecharger-entete" },
        el("strong", {}, "Aussi sur " + p.ios.appareil),
        el("span", {}, "fichier non signé, à installer avec son propre compte Apple (gratuit)")),
      el("div", { class: "telecharger-fichiers" },
        el("a", { class: "bouton bouton-contour", href: p.ios.fichier, rel: "noopener" }, `Télécharger · ${p.ios.appareil} (IPA)`)),
      el("a", { class: "lien-fleche", href: "#/projets/MacWiFiSigner" }, "L'installer avec Mac Wi-Fi Signer"),
      el("a", { class: "lien-fleche", href: p.ios.page, rel: "noopener" }, `La version ${p.ios.appareil} sur GitHub`)) : null;
    const listeF = (p.fonctions || []).length ? p.fonctions : (I.fonctions || []);
    const listeFonctions = () => el("ul", { class: "fonctions" }, listeF.map(f => el("li", {}, f.titre && el("strong", {}, f.titre), repliable(f.texte))));
    // Sans présentation écrite, les fonctions du README restent visibles ; sinon on les replie.
    const fonctions = listeF.length
      ? (I.besoin
        ? el("details", { class: "fiche-fonctions", ontoggle: e => e.target.open && verifierRepliables(e.target) },
            el("summary", {}, `Toutes les fonctions en détail (${listeF.length})`), listeFonctions())
        : el("div", { class: "fiche-fonctions" }, el("h2", {}, "Ce que ça fait"), listeFonctions()))
      : null;
    const technique = el("div", { class: "fiche-technique" },
      el("h2", {}, "Fiche technique"),
      el("dl", {},
        el("dt", {}, "Plateformes"), el("dd", {}, p.plateformes.join(", ") || "-"),
        p.langage && el("dt", {}, "Langage principal"), p.langage && el("dd", {}, p.langage),
        el("dt", {}, "Code source"), el("dd", {}, el("a", { href: p.url, rel: "noopener" }, "Ouvert, consultable sur GitHub")),
        el("dt", {}, "Description d'origine"), el("dd", {}, p.description)));

    fiche.replaceChildren(...[
      el("a", { class: "retour", href: "#/projets" }, "← Tous mes projets"),
      el("div", { class: "fiche-entete" },
        el("div", { class: "fiche-icone", style: `--c1:${c1};--c2:${c2}` },
          p.icone ? el("img", { src: p.icone, alt: "" }) : el("span", {}, p.nom[0])),
        el("div", {},
          I.theme && el("p", { class: "projet-theme" }, THEMES[I.theme]),
          el("h1", {}, titre(p)),
          el("p", { class: "chapo" }, I.accroche || p.description),
          pastilles(p))),
      recit,
      galerie,
      partIa,
      competences,
      telecharger,
      telechargerIos,
      fonctions,
      technique,
      autres.length && el("div", { class: "fiche-autres" },
        el("h2", {}, "Dans le même esprit"),
        el("div", { class: "grille-projets" }, autres.map(carteProjet))),
    ].filter(Boolean));
    if (telecharger) blocTelechargement(p, telecharger);
    verifierRepliables(fiche);
    return titre(p);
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
  // Retour à une page déjà vue (liste des projets après une fiche) : on retrouve l'endroit où on était
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const positions = {};
  let defilementListe = [0, 0];
  let adresseCourante = location.hash || "#/";
  function router() {
    const h = location.hash;
    if (h && !h.startsWith("#/")) return; // ancre interne (ex. lien d'évitement) : pas un changement de page
    const [, page = "", detail] = decodeURIComponent(h).match(/^#\/([^/]*)\/?(.*)$/) || [];
    let cle = page || "accueil";
    if (cle === "projet-phare") cle = "loisir"; // ancienne adresse
    const versIa = cle === "ia"; // adresse à partager : l'accueil, ouvert directement sur la méthode
    if (versIa) cle = "accueil";
    let titre;
    if (cle === "projets" && detail) { cle = "projet"; titre = ficheProjet(detail); }
    if (!vues.some(v => v.dataset.vue === cle)) cle = "accueil";
    if (defileur.clientWidth) defilementListe = [defileur.scrollLeft, defileur.scrollTop]; // masquer la page remet le cadre au début
    for (const v of vues) v.hidden = v.dataset.vue !== cle;
    if (cle === "projets") { cadrerListe(); defileur.scrollTo({ left: defilementListe[0], top: defilementListe[1], behavior: "instant" }); }
    titre = titre || $(`.vue[data-vue="${cle}"]`).dataset.titre;
    document.title = `${NOM_SITE} — ${titre}`;
    const actif = versIa ? "ia" : cle === "projet" ? "projets" : cle;
    for (const a of document.querySelectorAll("[data-lien]")) {
      a.toggleAttribute("aria-current", a.dataset.lien === actif && actif !== "accueil");
    }
    fermerMenu();
    positions[adresseCourante] = window.scrollY;
    adresseCourante = location.hash || "#/";
    const y = cle === "projet" ? 0 : (positions[adresseCourante] || 0);
    if (versIa) $("#ia").scrollIntoView({ behavior: "instant" });
    else window.scrollTo({ top: y, behavior: "instant" });
  }
  // Déjà sur #/ia : l'adresse ne change pas, on redescend quand même à la méthode
  document.addEventListener("click", e => {
    if (e.target.closest?.('a[href="#/ia"]') && location.hash === "#/ia") { fermerMenu(); $("#ia").scrollIntoView({ behavior: "smooth" }); }
  });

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
    const domaines = new Set(PROJETS.map(p => info(p).theme).filter(Boolean));
    const chiffres = [[PROJETS.length, "projets publiés"], [plateformes.size, "plateformes"], [domaines.size || langages.size, domaines.size ? "domaines" : "langages"]];
    $("#stats-hero").replaceChildren(...chiffres.map(([n, t]) => el("li", {}, el("strong", {}, String(n)), t)));
  }

  // ---------- Démarrage ----------
  stats();
  apercu();
  casIa();
  listeProjets();
  document.querySelectorAll("[data-nb-projets]").forEach(n => { n.textContent = PROJETS.length; });
  $("#annee").textContent = new Date().getFullYear();
  window.addEventListener("hashchange", () => (window.transitionPage ? window.transitionPage(router) : router()));
  router();
})();

// ---------- Fond animé de l'accueil et des en-têtes (Mes projets, Projet loisir) ----------
// La mer au pied du coucher de soleil : une bosse de vague se promène toute seule ; elle suit la souris
// seulement quand celle-ci passe sur l'eau. Un clic ou un toucher lance une onde.
// Les variables CSS (hauteur de la mer, couleurs de l'ambiance) sont lues une fois, puis à chaque changement
// de taille ou d'ambiance : jamais à chaque image, pour ne pas ralentir les transitions du ciel.
document.querySelectorAll(".hero, .entete-page").forEach(zone => {
  const toile = zone.querySelector(".hero-vagues");
  if (!toile) return;
  const ctx = toile.getContext("2d");
  const lueur = zone.querySelector(".hero-lueur") || zone;   // seule la lueur dépend de la souris : on n'écrit que sur elle
  const calme = matchMedia("(prefers-reduced-motion: reduce)");
  const petite = zone.classList.contains("entete-page");
  const NB = petite ? 7 : 10;             // nombre de lignes de vague
  let l = 0, h = 0, t = 0, enCours = false, visible = true, derMvt = -1e9;
  const souris = { x: -1e4, y: -1e4, cx: -1e4, cy: -1e4, force: 0, cible: 0 };
  const ondes = [];                       // un clic ou un toucher lance une onde qui s'éloigne
  const coul = {}, cible = {};            // couleurs actuelles des vagues, et celles de l'ambiance en cours
  let mer = 120, teinteAffichee = null;
  function lireStyles() {
    mer = parseFloat(getComputedStyle(zone).getPropertyValue("--mer")) || 120;
    const cs = getComputedStyle(document.documentElement);
    for (const n of ["vh1", "vh2", "vs", "vl"]) {
      const v = parseFloat(cs.getPropertyValue("--" + n));
      if (!isNaN(v)) { cible[n] = v; if (coul[n] == null) coul[n] = v; }
    }
  }

  function taille() {
    const r = toile.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    l = r.width; h = r.height;
    toile.width = Math.round(l * dpr); toile.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function dessiner() {
    if (!l || !h) return; // page masquée : rien à dessiner
    ctx.clearRect(0, 0, l, h);
    // sans souris depuis 3 s : la bosse se promène doucement
    if (performance.now() - derMvt > 3000) {
      souris.x = l * (.5 + .36 * Math.sin(t * .21) + .08 * Math.sin(t * .67));
      souris.y = h * (.5 + .3 * Math.sin(t * .29 + 1));
      souris.cible = .6;
      if (souris.cx < -1e3) { souris.cx = souris.x; souris.cy = souris.y; }
    }
    // la position suivie rattrape la souris en douceur
    souris.cx += (souris.x - souris.cx) * .08;
    souris.cy += (souris.y - souris.cy) * .08;
    souris.force += (souris.cible - souris.force) * .05;
    const haut = h - mer;                                            // ligne d'horizon
    const decal = souris.cx > 0 ? (souris.cx / l - .5) * 30 : 0;      // la souris décale un peu les teintes
    for (const n in cible) coul[n] += (cible[n] - coul[n]) * .03;    // nouvelle ambiance : couleurs rejointes en douceur
    const pas = Math.max(12, l / 90);
    for (const o of ondes) o.t += calme.matches ? 1 / 240 : 1 / 60;
    while (ondes.length && ondes[0].t > 2.2) ondes.shift();
    const vit = Math.max(l, h) * .36;   // vitesse de l'onde : plus lente sur petit écran
    const eclat = ondes.reduce((m, o) => Math.max(m, .18 * (1 - o.t / 2.2)), 0);
    for (let i = 0; i < NB; i++) {
      const k = i / (NB - 1);                                    // 0 = horizon, 1 = premier plan
      const base = haut + mer * (.06 + .86 * k * k * .7 + .3 * k);
      const amp = (2 + 9 * k) * (1 + .3 * Math.sin(i * 1.7));
      const teinte = coul.vh1 + (coul.vh2 - coul.vh1) * k + decal; // la nuit : rose à l'horizon, turquoise devant
      const grad = ctx.createLinearGradient(0, 0, l, 0);
      const a = .45 + .25 * k + .12 * Math.sin(t * .8 + i) + eclat;
      const sl = `${coul.vs}% ${coul.vl}%`;
      grad.addColorStop(0, `hsl(${teinte} ${sl} / ${a * .35})`);
      grad.addColorStop(.5, `hsl(${teinte} ${sl} / ${a})`);
      grad.addColorStop(1, `hsl(${teinte} ${sl} / ${a * .35})`);
      ctx.strokeStyle = grad; ctx.lineWidth = 1 + 1.6 * k;
      ctx.beginPath();
      for (let x = -pas; x <= l + pas; x += pas) {
        let y = base + amp * Math.sin(x * .006 + t * .9 + i * .55) + amp * .5 * Math.sin(x * .013 - t * .6 + i);
        // bosse de vague autour du curseur
        const dx = x - souris.cx, dy = base - Math.max(haut, souris.cy);
        const d2 = dx * dx + dy * dy * 2.2;
        if (d2 < 160000) y += souris.force * (8 + 30 * k) * Math.exp(-d2 / 26000) * Math.sin(dx * .03 - t * 4);
        for (const o of ondes) {
          const ox = x - o.x, oy = base - o.y, e = Math.sqrt(ox * ox + oy * oy) - o.t * vit;
          if (e > -90 && e < 90) { const f = 1 - o.t / 2.2; y += f * f * (6 + 22 * k) * Math.exp(-e * e / 1800) * Math.sin(e * .07) * (oy < 0 ? -1 : 1); }
        }
        x === -pas ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // anneau lumineux qui accompagne chaque onde
    for (const o of ondes) {
      const k = 1 - o.t / 2.2;
      ctx.lineWidth = 2 + 6 * k; ctx.strokeStyle = `hsl(${coul.vh1 + decal} ${coul.vs}% ${Math.min(coul.vl + 3, 97)}% / ${.32 * k * k})`;
      ctx.beginPath(); ctx.ellipse(o.x, Math.max(haut, o.y), o.t * vit, o.t * vit * .25, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const td = Math.round(decal / 3) * 3;   // ne touche au style que si la teinte change vraiment
    if (td !== teinteAffichee) { teinteAffichee = td; lueur.style.setProperty("--teinte-souris", `${td}deg`); }
  }

  function boucle() {
    if (!enCours) return;
    t += calme.matches ? 1 / 240 : 1 / 60;
    dessiner();
    requestAnimationFrame(boucle);
  }
  function relancer() {
    const doitTourner = visible && !document.hidden && l > 0;
    if (doitTourner && !enCours) { enCours = true; requestAnimationFrame(boucle); }
    else if (!doitTourner) { enCours = false; dessiner(); }
  }

  zone.addEventListener("pointermove", e => {
    const r = zone.getBoundingClientRect();
    lueur.style.setProperty("--mx", `${e.clientX - r.left}px`);
    lueur.style.setProperty("--my", `${e.clientY - r.top}px`);
    // le canvas ne couvre que le bas de l'en-tête : coordonnées ramenées aux siennes
    const rt = toile.getBoundingClientRect();
    const x = e.clientX - rt.left, y = e.clientY - rt.top;
    // au-dessus de l'eau, la souris ne retient pas la vague : elle continue de se promener
    if (y < h - mer - 30) { derMvt = -1e9; zone.classList.add("survol"); return; }
    souris.x = x; souris.y = y; souris.cible = 1; derMvt = performance.now();
    if (souris.cx < -1e3) { souris.cx = souris.x; souris.cy = souris.y; }
    zone.classList.add("survol");
  });
  zone.addEventListener("pointerdown", e => {
    const r = toile.getBoundingClientRect();
    ondes.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: 0 });
    if (ondes.length > 4) ondes.shift();
  }, { passive: true });
  zone.addEventListener("pointerleave", () => { souris.cible = 0; derMvt = -1e9; zone.classList.remove("survol"); });

  new ResizeObserver(() => { taille(); lireStyles(); relancer(); if (!enCours) dessiner(); }).observe(toile);
  new MutationObserver(lireStyles).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; relancer(); }).observe(zone);
  document.addEventListener("visibilitychange", relancer);
  calme.addEventListener("change", relancer);
  taille();
  lireStyles();
  relancer();
});

// ---------- Bouton d'ambiance : jour (clair) ↔ nuit (coucher de soleil), choix gardé dans le navigateur ----------
(function () {
  const bouton = document.querySelector(".ambiance");
  if (!bouton) return;
  const ORDRE = ["jour", "nuit"];
  const COULEUR_BARRE = { jour: "#FFB3C9", nuit: "#07041A" };
  const racine = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  function appliquer(m) {
    racine.dataset.theme = m;
    if (meta) meta.content = COULEUR_BARRE[m];
    const texte = m === "jour" ? "Passer en mode nuit" : "Passer en mode jour";
    bouton.setAttribute("aria-label", texte);
    bouton.title = texte;
  }
  appliquer(ORDRE.includes(racine.dataset.theme) ? racine.dataset.theme : "jour");
  bouton.addEventListener("click", () => {
    const m = racine.dataset.theme === "nuit" ? "jour" : "nuit";
    // La page passe d'une ambiance à l'autre par un seul fondu (fait par la carte graphique) au lieu de
    // recolorer chaque élément image par image ; le ciel, lui, garde ses propres transitions (soleil, fondus).
    const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (document.startViewTransition && !calme && !racine.classList.contains("vt-ambiance")) {
      racine.classList.add("vt-ambiance");
      const vt = document.startViewTransition(() => appliquer(m));
      vt.finished.finally(() => racine.classList.remove("vt-ambiance"));
    } else appliquer(m);
    try { localStorage.setItem("ambiance", m); } catch (e) { /* navigation privée : tant pis */ }
  });
})();
