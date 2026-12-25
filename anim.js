// Animations du site : apparition au défilement, chiffres, cartes inclinables,
// mots tournants, transitions de page, captures du hero, boutons magnétiques.
// Avec « réduire les animations », tout s'affiche directement, sans mouvement.
(() => {
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sourisFine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------- 1. Apparition au défilement ----------
  const CIBLES = ".service, .projet, .bloc, .schema-boite, .chiffres > div, .bandeau-phare, .titre-ligne, .section h2, .surtitre, .fonctions li, .galerie-image, .filtres, .puces-tech li, .bloc li, .etapes li, .recit, .consigne, .regles li, .fiche-technique, .fiche-competences";

  // ---------- 0. Captures des cartes décodées à l'avance, quand la page est au repos ----------
  // D'abord la page affichée ; le reste (ordinateur seulement) ensuite, pour que « Mes projets » s'ouvre déjà prêt.
  const auRepos = window.requestIdleCallback || (f => setTimeout(f, 200));
  const dejaVues = new WeakSet();
  let enCours = false;
  const prechauffer = async () => {
    if (enCours) return;
    enCours = true;
    const prendre = () => {
      const libres = $$(".couverture img, .projet-icone").filter(i => !dejaVues.has(i));
      return libres.find(i => !i.closest("[hidden]")) || (sourisFine && !navigator.connection?.saveData ? libres[0] : null);
    };
    const file = async () => {
      for (let img; (img = prendre());) {
        dejaVues.add(img);
        img.loading = "eager";
        try { await img.decode(); } catch (e) { /* image absente : tant pis */ }
      }
    };
    await Promise.all([file(), file(), file(), file()]);
    enCours = false;
  };
  const relancerPrechauffe = () => auRepos(prechauffer);
  if (document.readyState === "complete") relancerPrechauffe(); else window.addEventListener("load", relancerPrechauffe);
  window.addEventListener("hashchange", relancerPrechauffe);
  new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1))) relancerPrechauffe(); })
    .observe($("main"), { childList: true, subtree: true });
  if (!calme) {
    document.documentElement.classList.add("anim");
    const montrer = (entrees, obs) => {
      for (const e of entrees) if (e.isIntersecting) { e.target.classList.add("vu"); obs.unobserve(e.target); }
    };
    const vigie = new IntersectionObserver(montrer, { rootMargin: "0px 0px -8% 0px" });
    const vigieCadre = new IntersectionObserver(montrer);
    const preparer = racine => {
      for (const n of $$(CIBLES, racine)) {
        if (n.classList.contains("a-reveler") || n.closest(".hero")) continue;
        if (n.closest("#liste-projets")) {   // cadre qui défile : effet court, lancé dès l'entrée, décalé par colonne seulement
          n.style.setProperty("--rang", [...n.parentElement.children].indexOf(n) % 3);
          n.classList.add("a-reveler");
          vigieCadre.observe(n);
          continue;
        }
        // décalage selon la place parmi les frères du même type
        const freres = [...n.parentElement.children].filter(x => x.matches(CIBLES));
        n.style.setProperty("--rang", Math.min(freres.indexOf(n), 4));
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
    let penchee = null, evt = null;
    const redresser = () => { penchee?.classList.remove("incline"); penchee?.style.removeProperty("--rx"); penchee?.style.removeProperty("--ry"); penchee = null; };
    const pencher = () => {
      const e = evt; evt = null;
      const carte = e.target.closest?.(".projet, .service");
      if (carte !== penchee) redresser();
      if (!carte || carte.closest(".defile")) { redresser(); return; }
      const r = carte.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      penchee = carte;
      carte.classList.add("incline");
      carte.style.setProperty("--rx", `${(0.5 - y) * 7}deg`);
      carte.style.setProperty("--ry", `${(x - 0.5) * 9}deg`);
      carte.style.setProperty("--gx", `${x * 100}%`);
      carte.style.setProperty("--gy", `${y * 100}%`);
    };
    // au plus une fois par image, même avec une souris à 1000 Hz
    document.addEventListener("pointermove", e => { if (!evt) requestAnimationFrame(pencher); evt = e; }, { passive: true });
    $("#liste-projets").addEventListener("scroll", () => { if (penchee) redresser(); }, { passive: true });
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
  // Vraies captures iPhone (simulateur) : rangées dans images/iphone/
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
    let aimant = null, dernier = null;
    const lacher = () => { aimant?.style.removeProperty("--ax"); aimant?.style.removeProperty("--ay"); aimant = null; };
    document.addEventListener("pointermove", e => {
      const b = e.target.closest?.(".hero .actions .bouton, .bandeau-phare .bouton") || null;
      if (b !== aimant) lacher();
      if (!b) return;
      aimant = b;
      if (!dernier) requestAnimationFrame(() => {
        const d = dernier; dernier = null;
        if (!aimant) return;
        const r = aimant.getBoundingClientRect();
        aimant.style.setProperty("--ax", `${(d.clientX - (r.left + r.width / 2)) * 0.2}px`);
        aimant.style.setProperty("--ay", `${(d.clientY - (r.top + r.height / 2)) * 0.2}px`);
      });
      dernier = e;
    }, { passive: true });
  }
})();
