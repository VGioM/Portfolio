// Animations du site : apparition au défilement, chiffres, cartes inclinables,
// mots tournants, transitions de page, captures du hero, boutons magnétiques.
// Avec « réduire les animations », tout s'affiche directement, sans mouvement.
(() => {
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sourisFine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // ---------- 1. Apparition au défilement ----------
  const CIBLES = ".service, .projet, .bloc, .schema-boite, .chiffres > div, .bandeau-phare, .titre-ligne, .section h2, .surtitre, .fonctions li, .galerie-image, .filtres";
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

  // ---------- 2. Chiffres qui comptent ----------
  const chiffres = $$("#stats-hero strong");
  if (!calme && chiffres.length) {
    const compter = () => {
      const debut = performance.now(), duree = 1400;
      const cibles = chiffres.map(n => +n.textContent);
      const pas = t => {
        const k = Math.min(1, (t - debut) / duree), e = 1 - Math.pow(1 - k, 3);
        chiffres.forEach((n, i) => { n.textContent = String(Math.round(cibles[i] * e)); });
        if (k < 1) requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
    };
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); compter(); } }).observe($("#stats-hero"));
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
  window.transitionPage = rafraichir => {
    if (calme || !document.startViewTransition) { rafraichir(); return; }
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
  const capture = $(".navigateur-capture"), nomFenetre = $(".navigateur-barre span"), tel = $(".telephone img");
  const PJ = window.PROJETS || [];
  const paysages = PJ.filter(p => p.images.length && !p.portrait);
  const portraits = PJ.filter(p => p.images.length && p.portrait);
  if (!calme && capture && tel && paysages.length > 1) {
    let a = Math.max(0, paysages.findIndex(p => p.images[0] === capture.getAttribute("src")));
    let b = Math.max(0, portraits.findIndex(p => p.images[0] === tel.getAttribute("src")));
    const changer = (img, src, apres) => {
      const pre = new Image();
      pre.onload = () => {
        img.classList.add("en-fondu");
        setTimeout(() => { img.src = src; apres?.(); img.classList.remove("en-fondu"); }, 450);
      };
      pre.src = src;
    };
    let tour = 0, heroVisible = true;
    new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe($(".hero"));
    setInterval(() => {
      if (document.hidden || !heroVisible) return;
      if (tour++ % 2 === 0) {
        a = (a + 1) % paysages.length;
        changer(capture, paysages[a].images[0], () => { nomFenetre.textContent = paysages[a].nom; });
      } else if (portraits.length > 1) {
        b = (b + 1) % portraits.length;
        changer(tel, portraits[b].images[0]);
      }
    }, 3000);
  }

  // ---------- 7. Boutons magnétiques ----------
  if (!calme && sourisFine) {
    const aimants = $$(".hero .actions .bouton, .bandeau-phare .bouton");
    let attente = false, dernier;
    document.addEventListener("pointermove", e => {
      dernier = e;
      if (attente) return;
      attente = true;
      requestAnimationFrame(() => {
        attente = false;
        for (const b of aimants) {
          const r = b.getBoundingClientRect();
          const dx = dernier.clientX - (r.left + r.width / 2), dy = dernier.clientY - (r.top + r.height / 2);
          const portee = Math.max(r.width, r.height) * 0.9;
          const d = Math.hypot(dx, dy);
          const k = d < portee ? (1 - d / portee) * 0.35 : 0;
          b.style.setProperty("--ax", `${dx * k}px`);
          b.style.setProperty("--ay", `${dy * k}px`);
        }
      });
    }, { passive: true });
  }
})();
