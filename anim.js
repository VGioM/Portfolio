// Animations du site : apparition au défilement, chiffres, cartes inclinables,
// mots tournants, transitions de page, captures du hero, boutons magnétiques.
// Avec « réduire les animations », tout s'affiche directement, sans mouvement.
(() => {
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sourisFine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------- 1. Apparition au défilement ----------
  const CIBLES = ".service, .projet, .bloc, .schema-boite, .chiffres > div, .bandeau-phare, .titre-ligne, .section h2, .surtitre, .fonctions li, .galerie-image, .filtres, .puces-tech li, .bloc li, .etapes li, .recit, .fiche-technique, .fiche-competences";

  // ---------- 0. Captures des cartes décodées à l'avance, quand la page est au repos ----------
  const auRepos = window.requestIdleCallback || (f => setTimeout(f, 200));
  const dejaVues = new WeakSet();
  const prechauffer = racine => auRepos(async () => {
    for (const img of $$(".couverture img, .projet-icone", racine)) {
      if (dejaVues.has(img)) continue;
      dejaVues.add(img);
      img.loading = "eager";
      try { await img.decode(); } catch (e) { /* image absente : tant pis */ }
    }
  });
  prechauffer(document);
  new MutationObserver(ms => { for (const m of ms) if (m.addedNodes.length) prechauffer(m.target); })
    .observe($("main"), { childList: true, subtree: true });
  if (!calme) {
    document.documentElement.classList.add("anim");
    const vigie = new IntersectionObserver(entrees => {
      for (const e of entrees) if (e.isIntersecting) { e.target.classList.add("vu"); vigie.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
    const preparer = racine => {
      for (const n of $$(CIBLES, racine)) {
        if (n.classList.contains("a-reveler") || n.closest(".hero")) continue;
        // décalage selon la place parmi les frères du même type
        const freres = [...n.parentElement.children].filter(x => x.matches(CIBLES));
        n.style.setProperty("--rang", Math.min(freres.indexOf(n), 8));
        n.classList.add("a-reveler");
        vigie.observe(n);
      }
    };
    preparer(document);
    new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) preparer(n.parentElement || n); })
      .observe($("main"), { childList: true, subtree: true });
  }

  // ---------- 2. Chiffres qui comptent (accueil et projet loisir) ----------
  const compter = noeuds => {
    const cibles = noeuds.map(n => {
      const m = n.textContent.match(/^(\D*)([\d\s\u202f]+)(\D*)$/);
      return m ? { n, avant: m[1], val: +m[2].replace(/\D/g, ""), apres: m[3] } : null;
    }).filter(Boolean);
    const debut = performance.now(), duree = 1500;
    const pas = t => {
      const k = Math.min(1, (t - debut) / duree), e = 1 - Math.pow(1 - k, 3);
      for (const c of cibles) c.n.textContent = c.avant + Math.round(c.val * e).toLocaleString("fr-FR") + c.apres;
      if (k < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  };
  if (!calme) {
    for (const groupe of ["#stats-hero", ".chiffres"]) {
      const g = $(groupe);
      if (!g) continue;
      // relance à chaque fois que le groupe réapparaît (changement de page)
      new IntersectionObserver(([e]) => { if (e.isIntersecting) compter($$("strong", g)); }).observe(g);
    }
  }

  // ---------- 3. Cartes qui suivent la souris ----------
  if (!calme && sourisFine) {
    document.addEventListener("pointermove", e => {
      const carte = e.target.closest?.(".projet, .service");
      for (const c of $$(".incline")) if (c !== carte) { c.classList.remove("incline"); c.style.removeProperty("--rx"); c.style.removeProperty("--ry"); }
      if (!carte) return;
      const r = carte.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      carte.classList.add("incline");
      carte.style.setProperty("--rx", `${(0.5 - y) * 7}deg`);
      carte.style.setProperty("--ry", `${(x - 0.5) * 9}deg`);
      carte.style.setProperty("--gx", `${x * 100}%`);
      carte.style.setProperty("--gy", `${y * 100}%`);
    }, { passive: true });
  }

  // ---------- 4. Mots qui changent dans le titre ----------
  const mots = $$(".mots-tournants > span");
  if (!calme && mots.length > 1) {
    let i = 0;
    setInterval(() => {
      if (document.hidden) return;
      mots[i].classList.remove("actif"); mots[i].classList.add("sortant");
      const ancien = mots[i];
      setTimeout(() => ancien.classList.remove("sortant"), 700);
      i = (i + 1) % mots.length;
      mots[i].classList.add("actif");
    }, 2800);
  }

  // ---------- 5. Transitions entre les pages ----------
  let derniereCarte = null, derniereFiche = null;
  document.addEventListener("click", e => { derniereCarte = e.target.closest?.("a.projet") || null; });
  const visible = s => $(`.vue:not([hidden]) ${s}`);
  const imageCarte = a => a && a.querySelector(".couverture img");
  const imageFiche = () => visible(".galerie-image img");
  const grandEcran = matchMedia("(min-width: 900px) and (hover: hover)");
  if (grandEcran.matches && document.startViewTransition) document.documentElement.classList.add("vt");
  window.transitionPage = rafraichir => {
    // Sur téléphone, un simple fondu : le passage d'une image à l'autre pendant le changement de défilement saccadait
    if (calme || !document.startViewTransition || !grandEcran.matches) { rafraichir(); return; }
    const nommes = [];
    const nommer = img => { if (img) { img.style.viewTransitionName = "capture"; nommes.push(img); } };
    const ficheQuittee = $('.vue[data-vue="projet"]:not([hidden])') ? derniereFiche : null;
    // avant : la carte cliquée, ou la capture de la fiche qu'on quitte
    nommer(imageCarte(derniereCarte) || imageFiche());
    const vt = document.startViewTransition(() => {
      for (const n of nommes.splice(0)) n.style.viewTransitionName = "";
      rafraichir();
      // après : la capture de la fiche, ou la carte du projet qu'on vient de quitter
      nommer(imageFiche() || (ficheQuittee
        ? imageCarte($$(".vue:not([hidden]) a.projet").find(a => a.dataset.nom === ficheQuittee)) : null));
    });
    vt.finished.finally(() => { for (const n of nommes.splice(0)) n.style.viewTransitionName = ""; derniereCarte = null; });
  };
  // mémorise le projet de la fiche affichée, pour revenir sur sa carte
  const noterFiche = () => {
    const m = decodeURIComponent(location.hash).match(/^#\/projets\/(.+)$/);
    if (m) derniereFiche = m[1];
  };
  noterFiche();
  window.addEventListener("hashchange", noterFiche);
  const marquerCartes = racine => {
    for (const a of $$("a.projet", racine)) {
      const m = decodeURIComponent(a.getAttribute("href") || "").match(/^#\/projets\/(.+)$/);
      if (m) a.dataset.nom = m[1];
    }
  };
  marquerCartes(document);
  new MutationObserver(() => marquerCartes(document)).observe($("main"), { childList: true, subtree: true });

  // ---------- 6. Captures du hero qui défilent ----------
  // Fenêtre : applis de bureau et web. Téléphone Android : une capture par appli
  // Android. iPhone : MéloDyx et Moni-vie, les applis qui ont une version iPhone.
  const capture = $(".navigateur-capture"), nomFenetre = $(".navigateur-barre span");
  const mini = src => src.replace(/([^/]+\.webp)$/, "mini/$1");
  const telA = $(".telephone-android img"), telI = $(".telephone-iphone img");
  const PJ = window.PROJETS || [];
  const bureau = PJ.filter(p => p.images.length && !p.portrait && !p.vitrine && p.plateformes.some(x => x !== "Android"))
    .map(p => ({ src: p.images[0], nom: (window.titreProjet || (n => n))(p.nom) }));
  const android = PJ.filter(p => p.portrait && p.plateformes.includes("Android") && !["MeloDyx", "Monivie"].includes(p.nom)).map(p => ({ src: p.images[0] }));
  // Vraies captures iPhone (simulateur) : les dépôts iPhone sont privés, elles sont rangées dans images/iphone/
  const iphone = ["monivie", "melodyx-recherche", "melodyx-reglages"].map(n => ({ src: `images/iphone/${n}.webp` }));
  if (!calme && capture && telA && telI) {
    const files = [
      { img: capture, liste: bureau, apres: e => { nomFenetre.textContent = e.nom; } },
      { img: telA, liste: android },
      { img: telI, liste: iphone },
    ].filter(f => f.liste.length > 1);
    for (const f of files) f.i = Math.max(0, f.liste.findIndex(e => mini(e.src) === f.img.getAttribute("src")));
    // Miniatures (dossier mini/) : assez grandes pour ces cadres, et décodées en arrière-plan avant d'être montrées.
    // Avec les captures entières, l'affichage attendait leur décodage : un gel d'un quart de seconde à chaque changement.
    const changer = f => {
      f.i = (f.i + 1) % f.liste.length;
      const e = f.liste[f.i], src = mini(e.src), pre = new Image();
      pre.src = src;
      pre.decode().then(() => {
        f.img.classList.add("en-fondu");
        setTimeout(() => {
          f.img.src = src; f.apres?.(e);
          f.img.decode().catch(() => {}).then(() => f.img.classList.remove("en-fondu"));
        }, 450);
      }).catch(() => {});
    };
    let tour = 0, heroVisible = true;
    new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe($(".hero"));
    setInterval(() => {
      if (document.hidden || !heroVisible || !files.length) return;
      changer(files[tour++ % files.length]);
    }, 2200);
  }

  // ---------- 7. Boutons magnétiques ----------
  // Seul le bouton survolé suit un peu la souris : rien entre deux boutons.
  if (!calme && sourisFine) {
    const aimants = $$(".hero .actions .bouton, .bandeau-phare .bouton");
    let attente = false, dernier;
    document.addEventListener("pointermove", e => {
      dernier = e;
      if (attente) return;
      attente = true;
      requestAnimationFrame(() => {
        attente = false;
        let choisi = null;
        const mesures = aimants.map(b => {
          const r = b.getBoundingClientRect();
          const bx = Math.max(r.left - dernier.clientX, 0, dernier.clientX - r.right);
          const by = Math.max(r.top - dernier.clientY, 0, dernier.clientY - r.bottom);
          if (bx === 0 && by === 0) choisi = b;
          return { b, r };
        });
        for (const { b, r } of mesures) {
          const k = b === choisi ? 0.2 : 0;
          b.style.setProperty("--ax", `${(dernier.clientX - (r.left + r.width / 2)) * k}px`);
          b.style.setProperty("--ay", `${(dernier.clientY - (r.top + r.height / 2)) * k}px`);
        }
      });
    }, { passive: true });
  }
})();
