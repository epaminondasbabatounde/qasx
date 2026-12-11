/* Saison animée sur la carte : les déplacements et les confrontations de la saison simulée,
 * week-end par week-end, puis playoffs, Final Four et champion, pour une catégorie (U13, U16, U18).
 * Utilise le même lecteur immersif que la présentation de la proposition (défilement automatique,
 * pause, précédent / suivant). Les résultats viennent de simulation.js : ils sont tirés au hasard. */
(function () {
  "use strict";
  const PROP = window.TSIMAP_PROP, SIM = window.TSIMAP_SIM, T = window.TSIMAP;
  if (!PROP || !SIM || !T || !window.L) return;
  const map = PROP.map, byId = T.byId, esc = T.esc;
  const P = window.TSIMAP_PROPOSITION, S = P.simulation;
  const EQ = SIM.EQ, COUL = SIM.DIV_COUL;

  map.createPane("simArcs").style.zIndex = 655;
  map.createPane("simTips").style.zIndex = 700;
  const layer = L.layerGroup();

  /* ---------- Outils ---------- */
  const joli = (n) => n.toLowerCase().replace(/(^|[\s'-])(\S)/g, (m, a, b) => a + b.toUpperCase());
  const fmt = SIM.fmt;
  const jour = (d) => `${d.getDate()} ${["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."][d.getMonth()]}`;
  const ville = (n) => EQ[n].ville;
  const coords = (commune) => byId[commune].coords;

  // Arc courbe entre deux points (courbe de Bézier quadratique)
  function courbe(a, b, k = 0.2) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
    const c = [mx - dy * k, my + dx * k], pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, u = 1 - t;
      pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
    }
    return pts;
  }

  /* Anime une liste de matchs : chaque équipe qui se déplace trace son trajet jusqu'au lieu du match,
   * un ballon suit le trajet, le lieu « s'allume » à l'arrivée et, si demandé, le score s'affiche. */
  function animerMatchs(matchs, opts = {}) {
    if (!map.hasLayer(layer)) layer.addTo(map);
    if (opts.scores) document.body.classList.add("sim-scores");
    const stagger = opts.stagger ?? Math.min(0.12, 2.4 / Math.max(1, matchs.length));
    const DUREE = opts.duree || 1.7;
    const balles = [];
    const timers = [];
    const parLieu = {};
    matchs.forEach((m, i) => {
      const delay = i * stagger;
      const lieu = coords(m.lieu);
      [m.dom, m.ext].forEach((n) => {
        if (EQ[n].commune === m.lieu) return;
        const pts = courbe(EQ[n].coords, lieu, opts.courbure ?? 0.2);
        const pl = L.polyline(pts, { pane: "simArcs", className: "sim-arc", color: COUL[EQ[n].division], weight: opts.epaisseur || 2.6, opacity: 0.9, interactive: false }).addTo(layer);
        const path = pl.getElement();
        if (path && path.getTotalLength) {
          const len = path.getTotalLength();
          path.style.strokeDasharray = `${len}`;
          path.style.strokeDashoffset = `${len}`;
          path.style.transition = `stroke-dashoffset ${DUREE}s cubic-bezier(.45,.05,.35,1) ${delay}s`;
          requestAnimationFrame(() => requestAnimationFrame(() => (path.style.strokeDashoffset = "0")));
          timers.push(setTimeout(() => { path.style.transition = "none"; path.style.strokeDasharray = ""; }, (delay + DUREE + 0.1) * 1000));
        }
        const b = L.marker(pts[0], { pane: "simTips", interactive: false, icon: L.divIcon({ className: "", html: `<span class="sim-ball" style="--c:${COUL[EQ[n].division]}"></span>`, iconSize: [12, 12], iconAnchor: [6, 6] }) }).addTo(layer);
        balles.push({ b, pts, t0: delay, done: false });
      });
      // Le lieu du match s'allume à l'arrivée
      L.marker(lieu, { pane: "simArcs", interactive: false, icon: L.divIcon({ className: "", html: `<span class="sim-hit" style="animation-delay:${delay + DUREE - 0.2}s"></span>`, iconSize: [40, 40], iconAnchor: [20, 20] }) }).addTo(layer);
      if (opts.scores) {
        const k = (parLieu[m.lieu] = (parLieu[m.lieu] || 0) + 1) - 1;
        const html = `<div class="sim-tip" style="animation-delay:${opts.tipDelay ?? delay + DUREE}s">
            ${(m.jeux || [m]).map((j) => `<span class="w"><em class="tip-g tip-${j.genre === "Filles" ? "f" : "g"}">${j.genre === "Filles" ? "F" : "G"}</em>${esc(joli(j.gagnant))} <b>${Math.max(j.sd, j.se)}-${Math.min(j.sd, j.se)}</b></span>`).join("")}</div>`;
        L.marker(lieu, { pane: "simTips", interactive: false, icon: L.divIcon({ className: "", html, iconSize: [0, 0], iconAnchor: [-18, 22 - k * 50] }) }).addTo(layer);
      }
    });
    // Les ballons suivent leur trajet
    const t0 = performance.now();
    let raf = 0;
    const step = (now) => {
      const el = (now - t0) / 1000;
      let actifs = 0;
      balles.forEach((x) => {
        if (x.done) return;
        const p = (el - x.t0) / DUREE;
        if (p < 0) { actifs++; return; }
        if (p >= 1) { x.done = true; layer.removeLayer(x.b); return; }
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const f = e * (x.pts.length - 1), i = Math.floor(f), r = f - i;
        const a = x.pts[i], c = x.pts[Math.min(i + 1, x.pts.length - 1)];
        x.b.setLatLng([a[0] + (c[0] - a[0]) * r, a[1] + (c[1] - a[1]) * r]);
        actifs++;
      });
      if (actifs) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); layer.clearLayers(); document.body.classList.remove("sim-scores"); };
  }

  /* Séquence match par match : chaque rencontre est annoncée (heure, lieu, affiche), le trajet se dessine,
   * puis le score tombe. Un bandeau en bas de la carte raconte le match en cours et garde les derniers résultats.
   * Le défilement respecte la pause de la présentation. */
  const SECONDES_PAR_MATCH = { saison: 4.2, playoffs: 4.8, finale: 6 };   // durée d'affichage de chaque affiche (secondes)
  const VOL = 0.75;   // durée du vol de la carte vers chaque match (secondes)
  const ticker = document.createElement("div");
  ticker.className = "sim-ticker"; ticker.hidden = true;
  document.querySelector(".map-wrap").appendChild(ticker);

  function explication(m) {
    if (m.surPlace) return `Les équipes sont sur place depuis la veille pour le Final Four.`;
    const voy = [m.dom, m.ext].filter((t) => EQ[t].commune !== m.lieu);
    if (!voy.length) return `Derby à ${esc(m.villeLieu)} : pas de déplacement.`;
    return voy.map((t) => {
      const km = SIM.kmRoute(EQ[t].coords, coords(m.lieu));
      return `${esc(joli(t))} vient de ${esc(ville(t))} : ${fmt(km)} km${m.veille && km === m.trajet ? (m.phase === "Final Four" ? ", arrivée la veille" : ", <b>départ la veille</b>") : ""}.`;
    }).join(" ");
  }
  const lettre = (g) => `<em class="tk-g tk-${g === "Filles" ? "f" : "g"}">${g === "Filles" ? "Filles" : "Garçons"}</em>`;
  /* Une « affiche » = deux clubs sur un terrain, avec un ou deux matchs (filles puis garçons) */
  function sequence(items, type = "saison", opts = {}) {
    const per = SECONDES_PAR_MATCH[type];
    const cleanups = [];
    const resultats = [];
    let i = -1, revele = false, el = 0, last = performance.now(), raf = 0;
    ticker.hidden = false;
    ticker.className = `sim-ticker is-${type}`;
    const dessine = () => {
      const m = items[i];
      const titre = m.tour || m.groupe || m.phase;
      const heures = m.jeux.map((j) => j.heure).join(" et ");
      ticker.innerHTML = `
        <div class="tk-top"><span class="tk-n">${items.length > 1 ? `Affiche ${i + 1} / ${items.length}` : "Affiche"}</span><span>${esc(titre)}</span><span class="tk-when">${heures} · ${esc(m.villeLieu)}</span></div>
        <div class="tk-vs ${revele ? "is-done" : ""}">
          <span class="tk-team"><i style="--c:${COUL[EQ[m.dom].division]}"></i>${esc(joli(m.dom))}<small>${esc(ville(m.dom))}</small></span>
          <span class="tk-score">${revele ? "" : "VS"}</span>
          <span class="tk-team tk-r"><i style="--c:${COUL[EQ[m.ext].division]}"></i>${esc(joli(m.ext))}<small>${esc(ville(m.ext))}</small></span>
        </div>
        ${revele ? `<div class="tk-res">${m.jeux.map((j) => `<div class="tk-line">${lettre(j.genre)}<span class="${j.gagnant === j.dom ? "w" : ""}">${esc(joli(j.dom))}</span><b>${j.sd} - ${j.se}</b><span class="tk-r ${j.gagnant === j.ext ? "w" : ""}">${esc(joli(j.ext))}</span><small>${j.heure}</small></div>`).join("")}</div>` : ""}
        <div class="tk-why">${revele ? m.jeux.map((j) => `${j.genre} : <b>${esc(joli(j.gagnant))}</b> l'emporte de ${Math.abs(j.sd - j.se)} pt${Math.abs(j.sd - j.se) > 1 ? "s" : ""}${j.tour === "Finale nationale" ? ", <b>champion</b>" : ""}`).join(" · ") + "." : explication(m) + (m.jeux.length > 1 ? " Filles d'abord, puis garçons, sur le même terrain." : "")}</div>
        ${resultats.length ? `<div class="tk-list">${resultats.slice(-3).reverse().map((r) => `<span>${esc(joli(r.dom))} - ${esc(joli(r.ext))} : ${r.jeux.map((j) => `${j.genre[0]} ${j.sd}-${j.se}`).join(", ")}</span>`).join("")}</div>` : ""}`;
    };
    const suivant = () => {
      i++;
      revele = false;
      if (i >= items.length) {
        ticker.innerHTML = `<div class="tk-top"><span class="tk-n">Terminé</span><span>${items.length} affiche${items.length > 1 ? "s" : ""}, ${items.reduce((n, x) => n + x.jeux.length, 0)} matchs</span></div>
          <div class="tk-list tk-all">${items.map((r) => `<span><b>${esc(joli(r.dom))} - ${esc(joli(r.ext))}</b> ${r.jeux.map((j) => `${j.genre[0]} ${j.sd}-${j.se}`).join(", ")}</span>`).join("")}</div>`;
        return false;
      }
      document.querySelectorAll("path.sim-arc").forEach((p) => p.classList.add("sim-old"));
      const m = items[i];
      // La carte vole vers la confrontation : le lieu et la ville de chaque club
      const pts = m.surPlace ? [coords(m.lieu)] : [coords(m.lieu), EQ[m.dom].coords, EQ[m.ext].coords];
      const derby = pts.every((p) => p[0] === pts[0][0] && p[1] === pts[0][1]);
      const carte = PROP.carte();
      const haut = (carte && !carte.hidden ? carte.offsetHeight : 0) + 28;
      const bas = (ticker.offsetHeight || 190) + 30;
      map.stop();
      if (derby) map.flyTo(pts[0], 10, { duration: VOL });
      else map.flyToBounds(L.latLngBounds(pts).pad(0.3), { maxZoom: 9.5, duration: VOL, paddingTopLeft: [40, haut], paddingBottomRight: [40, bas] });
      const k = i;
      setTimeout(() => {
        if (k !== i || ticker.hidden) return;
        cleanups.push(animerMatchs([m], { stagger: 0, scores: opts.scores, epaisseur: opts.epaisseur || 3.6, courbure: opts.courbure, duree: 1.1, tipDelay: Math.max(0, per * 0.62 - VOL - 0.08) }));
      }, VOL * 1000 + 80);
      dessine();
      return true;
    };
    suivant();
    const tick = (now) => {
      const dt = (now - last) / 1000; last = now;
      if (!PROP.enPause()) el += dt;
      if (i < items.length) {
        if (!revele && el >= i * per + per * 0.62) { revele = true; resultats.push(items[i]); dessine(); }
        if (el >= (i + 1) * per) { if (!suivant()) return; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); cleanups.forEach((c) => c()); ticker.hidden = true; ticker.innerHTML = ""; };
  }
  // Regroupe des matchs en affiches : même lieu, même jour, mêmes clubs (filles puis garçons)
  function affiches(ms) {
    const g = {};
    ms.forEach((m) => (g[[m.date.toDateString(), m.lieu, m.dom, m.ext].join("|")] ||= []).push(m));
    return Object.values(g).map((js) => {
      js.sort((a, b) => a.minute - b.minute);
      const a = js[0];
      return { dom: a.dom, ext: a.ext, lieu: a.lieu, villeLieu: a.villeLieu, date: a.date, phase: a.phase, groupe: a.groupe, tour: a.tour, heure: a.heure, minute: a.minute, veille: js.some((j) => j.veille), trajet: a.trajet, surPlace: a.surPlace, jeux: js };
    }).sort((a, b) => a.minute - b.minute);
  }
  const dureeSequence = (n, type) => n * SECONDES_PAR_MATCH[type] + 3;

  // Anneaux de couleur autour des villes (divisions, qualifiés, champion)
  function anneaux(items, cls = "") {
    if (!map.hasLayer(layer)) layer.addTo(map);
    const vus = {};
    items.forEach(({ commune, couleur, label }, i) => {
      const k = (vus[commune] = (vus[commune] || 0) + 1) - 1;
      L.marker(coords(commune), { pane: "simArcs", interactive: false, icon: L.divIcon({ className: "", html: `<span class="sim-ring ${cls}" style="--c:${couleur};--r:${34 + k * 12}px;animation-delay:${i * 0.06}s"></span>`, iconSize: [0, 0], iconAnchor: [0, 0] }) }).addTo(layer);
      if (label) L.marker(coords(commune), { pane: "simTips", interactive: false, icon: L.divIcon({ className: "", html: `<div class="sim-tip sim-tip-lbl" style="--c:${couleur};animation-delay:${0.4 + i * 0.06}s">${label}</div>`, iconSize: [0, 0], iconAnchor: i % 2 ? [-24, -14] : [170, 34 + k * 26] }) }).addTo(layer);
    });
    return () => layer.clearLayers();
  }

  /* ---------- Construction du récit d'une saison ---------- */
  function programme(cat, format = "A") {
    const sim = SIM.simuler(cat, format);
    const C = format === "C", FC = S.formatC || {};
    const Q = C ? FC.qualifiesParDivision : S.qualifiesParDivision, LIEU_FF = C ? FC.finalFourLieu : S.finalFourLieu;
    const G = sim.parGenre, GENRES = sim.genres;
    const km = (m) => [m.dom, m.ext].reduce((n, t) => n + (EQ[t].commune === m.lieu ? 0 : SIM.kmRoute(EQ[t].coords, coords(m.lieu))), 0);
    const regulG = (g) => sim.matchs.filter((m) => m.genre === g && (m.phase === "Division" || m.phase === "Conférence"));
    const PROX = (r) => r.phase === "Proximité";
    function tete(g, date, div) {
      const t = {};
      regulG(g).filter((m) => m.date <= date).forEach((m) => [[m.dom, m.sd, m.se], [m.ext, m.se, m.sd]].forEach(([n, p, c]) => {
        const x = (t[n] ||= { n, v: 0, d: 0, diff: 0 }); if (p > c) x.v++; else x.d++; x.diff += p - c;
      }));
      return div.equipes.map((e) => t[e]).filter(Boolean).sort((a, b) => b.v - a.v || b.diff - a.diff)[0];
    }
    const cfg = S.categories[cat];
    const nbMatchs = sim.matchs.length;
    const kmTotal = SIM.deplacements(sim).reduce((n, x) => n + x.km, 0);
    const steps = [];
    const tous = [];

    if (C) steps.push({
      titre: `Format réunion allégé · saison ${cat}`, conf: "Tous", communes: tous,
      texte: `On **garde le format de la réunion** (2 conférences, 4 divisions, playoffs, Final Four) mais on **enlève ce qui coûte le plus** : pas de phase de conférence (les longs trajets entre divisions), **playoffs courts** (les 2 premiers de chaque division) et **Final Four au centre du pays**, à ${byId[LIEU_FF].nom}. Les samedis libres servent à des **matchs de proximité** (moins de ${FC.proximiteKm} km, hors classement). **${nbMatchs} matchs** du ${SIM.fmtDate(sim.debut)} au ${SIM.fmtDate(sim.fin)}. Les scores sont tirés au hasard.`,
    });
    else steps.push({
      titre: `La saison ${cat} en un coup d'œil`, conf: "Tous", communes: tous,
      texte: `**${nbMatchs} matchs**, **filles et garçons**, entre **30 clubs**, du **${SIM.fmtDate(sim.debut)}** au **${SIM.fmtDate(sim.fin)}**. Chaque rencontre se joue **filles puis garçons** sur le seul terrain du lieu. Les matchs avec déplacement ont lieu **le samedi** de 10h à 17h ; **le dimanche, seulement les derbies**. Un club joue donc une rencontre par week-end : division, puis conférence (${sim.info.nConf} journée${sim.info.nConf > 1 ? "s" : ""} sur ${sim.info.nConfMax}, faute de samedis), playoffs et **Final Four**. Les scores sont tirés au hasard.`,
    });
    steps.push({
      titre: "Les 4 divisions", conf: "Tous", communes: tous, extra: 1,
      texte: SIM.DIVS.map((d) => `**${d.nom}** : ${d.equipes.length} clubs (${[...new Set(d.equipes.map(ville))].join(", ")}).`).join(" ") + " Chaque club a une équipe filles et une équipe garçons, qui voyagent ensemble.",
      anim: () => anneaux(SIM.DIVS.flatMap((d) => d.equipes.map((n) => ({ commune: EQ[n].commune, couleur: COUL[d.nom] })))),
    });

    // Une étape par journée : toutes les rencontres, l'une après l'autre (filles puis garçons)
    const parJour = {};
    sim.rencontres.forEach((r) => (parJour[r.date.toDateString()] ||= { date: r.date, phase: r.phase, rs: [] }).rs.push(r));
    Object.values(parJour).sort((a, b) => a.date - b.date).forEach((j) => {
      const items = j.rs.slice().sort((a, b) => a.minute - b.minute);
      const villes = new Set(items.map((r) => r.lieu)).size;
      const doubles = Object.values(items.reduce((o, r) => ((o[r.lieu] = (o[r.lieu] || 0) + 1), o), {})).filter((n) => n > 1).length;
      const veille = items.filter((r) => r.veille).length;
      const total = items.reduce((a, r) => a + km(r), 0) * 2;
      const dim = j.date.getDay() === 0;
      const finWe = dim || !Object.values(parJour).some((x) => +x.date === +j.date + 864e5);
      const tetes = finWe ? GENRES.map((g) => `${g.toLowerCase()} : ` + SIM.DIVS.map((d) => { const x = tete(g, j.date, d); return x ? `${joli(x.n)} (${x.v}-${x.d})` : ""; }).filter(Boolean).join(", ")) : [];
      const mois = j.phase === "Proximité" ? "Proximité" : j.phase === "Division" ? "Division" : "Conférence";
      steps.push({
        titre: `${mois} · ${SIM.fmtDate(j.date).replace(/ \d{4}$/, "")}`, conf: "Tous", communes: tous, padBas: 210,
        extra: dureeSequence(items.length, "saison"),
        texte: j.phase === "Proximité" && !dim
          ? `**Matchs de proximité** (hors classement) : sur un samedi libre, ${items.length} rencontres entre clubs voisins de deux divisions différentes, à moins de ${FC.proximiteKm} km. Du temps de jeu en plus, presque sans frais : **${fmt(total)} km** pour toute la ligue. Les clubs sans voisin assez proche se reposent.`
          : dim
          ? `**Dimanche : les derbies.** ${items.length} rencontre${items.length > 1 ? "s" : ""} entre clubs de la même ville (${[...new Set(items.map((r) => r.villeLieu))].join(", ")}), sans déplacement. Les visiteurs de la veille sont repartis le matin.${tetes.length ? ` En tête après le week-end, ${tetes.join(" ; ")}.` : ""}`
          : `**${items.length} rencontres**, soit **${items.length * 2} matchs** (filles puis garçons), de **${items[0].heure} à 17h** dans ${villes} villes${doubles ? `, dont ${doubles} terrain${doubles > 1 ? "s" : ""} qui reçoi${doubles > 1 ? "vent" : "t"} 2 rencontres (les 4 créneaux sont pris)` : ""}. **${fmt(total)} km** de route aller-retour${veille ? `, **${veille} club${veille > 1 ? "s" : ""} qui part${veille > 1 ? "ent" : ""} la veille**` : ""}.`,
        anim: () => sequence(items, "saison"),
      });
    });

    // Qualifiés (filles et garçons)
    const qual = GENRES.flatMap((g) => G[g].tables.flatMap((t) => t.lignes.slice(0, Q).map((l, r) => ({ g, n: l.nom, div: t.div.nom, r: r + 1 }))));
    const qualTxt = (g) => SIM.DIVS.map((d) => `${d.nom} : ${qual.filter((q) => q.g === g && q.div === d.nom).map((q) => joli(q.n)).join(", ")}`).join(" ; ");
    steps.push({
      titre: "Fin de la saison régulière : les qualifiés", conf: "Tous", communes: [...new Set(qual.map((q) => EQ[q.n].commune))], extra: 2,
      texte: `Les ${Q} premiers de chaque division vont en playoffs, séparément chez les filles et chez les garçons. **Filles** : ${qualTxt("Filles")}. **Garçons** : ${qualTxt("Garçons")}.`,
      anim: () => anneaux([...new Map(qual.map((q) => [q.n, q])).values()].map((q) => ({ commune: EQ[q.n].commune, couleur: COUL[q.div] })), "is-q"),
    });

    const tourPlayoffs = (cle, titre, explic) => {
      const ms = GENRES.flatMap((g) => ["Nord", "Sud"].flatMap((cf) => { const x = G[g].bracket[cf][cle]; return Array.isArray(x) ? x : [x]; }));
      const items = affiches(ms);
      steps.push({
        titre: `Playoffs, ${titre} (${jour(ms[0].date)})`, conf: "Tous", padBas: 210,
        communes: [...new Set(ms.flatMap((m) => [EQ[m.dom].commune, EQ[m.ext].commune]))],
        extra: dureeSequence(items.length, "playoffs"),
        texte: `${explic} **${ms.length} matchs** (filles et garçons) sur ${items.length} affiches ; quand les mêmes clubs se retrouvent chez les filles et chez les garçons, les deux matchs se suivent sur le même terrain.`,
        anim: () => sequence(items, "playoffs", { scores: true }),
      });
    };
    if (Q === 4) tourPlayoffs("quarts", "quarts de finale", "Le 1er d'une division reçoit le 4e de l'autre, le 2e reçoit le 3e. Un seul match, chez le mieux classé.");
    tourPlayoffs("demis", "demi-finales", Q === 4 ? "Les vainqueurs des quarts s'affrontent dans chaque conférence." : "Demi-finales croisées : le 1er d'une division reçoit le 2e de l'autre division de sa conférence. Un seul match.");
    tourPlayoffs("finale", "finales de conférence", "Les titres du Nord et du Sud se jouent ; vainqueurs et finalistes vont au Final Four.");

    const lieu = byId[LIEU_FF].nom;
    const ffSam = affiches(GENRES.flatMap((g) => [G[g].ff.d1, G[g].ff.d2]));
    const ffDim = affiches(GENRES.flatMap((g) => [G[g].ff.pf, G[g].ff.fin]));
    steps.push({
      titre: `Final Four à ${lieu}, demi-finales (${jour(ffSam[0].date)})`, conf: "Tous", padBas: 210,
      communes: [...new Set(ffSam.flatMap((m) => [EQ[m.dom].commune, EQ[m.ext].commune])  .concat(LIEU_FF))],
      extra: dureeSequence(ffSam.length, "finale"),
      texte: `Les 4 derniers clubs de chaque genre se retrouvent sur **le terrain de ${lieu}**${C ? ", au centre du pays pour que personne ne traverse tout le Bénin" : ""}, un samedi. Les 4 demi-finales s'enchaînent de 10h à 17h : ${GENRES.flatMap((g) => [G[g].ff.d1, G[g].ff.d2]).sort((a, b) => a.minute - b.minute).map((m) => `${m.heure} ${m.genre.toLowerCase()} ${joli(m.dom)} - ${joli(m.ext)}`).join(" ; ")}.`,
      anim: () => sequence(ffSam, "finale", { scores: true, epaisseur: 3.8, courbure: 0.28 }),
    });
    steps.push({
      titre: `Finales nationales (${jour(ffDim[0].date)})`, conf: "Tous", padBas: 210,
      communes: [LIEU_FF], maxZoom: 9,
      extra: dureeSequence(ffDim.length, "finale"),
      texte: `Le samedi suivant, au même endroit : le matin, les matchs pour la 3e place ; l'après-midi, **les finales** : ${GENRES.map((g) => `${G[g].ff.fin.heure} ${g.toLowerCase()} ${joli(G[g].ff.fin.dom)} - ${joli(G[g].ff.fin.ext)}`).join(" ; ")}.`,
      anim: () => sequence(ffDim, "finale", { scores: true, epaisseur: 4.2, courbure: 0.28 }),
    });
    const cF = G.Filles.champion, cG = G["Garçons"].champion;
    steps.push({
      titre: `Champions ${cat} : ${joli(cF)} et ${joli(cG)}`, conf: "Tous", communes: [...new Set([EQ[cF].commune, EQ[cG].commune])], extra: 2, maxZoom: 8,
      texte: `Chez les **filles**, **${joli(cF)}** (${ville(cF)}) ; chez les **garçons**, **${joli(cG)}** (${ville(cG)}) remportent la saison simulée. Sur toute la saison, les clubs ont parcouru environ **${fmt(kmTotal)} km**, filles et garçons ensemble.${C ? ` C'est environ ${Math.round((1 - kmTotal / SIM.deplacements(SIM.simuler(cat, "A")).reduce((n, x) => n + x.km, 0)) * 100)} % de route en moins que le format complet de la réunion.` : ""} Le calendrier complet, les classements et les coûts sont dans la **simulation détaillée**.`,
      anim: () => anneaux([{ commune: EQ[cF].commune, couleur: "#db2777", label: `🏆 Championnes ${esc(cat)} filles` }, { commune: EQ[cG].commune, couleur: "#f0a630", label: `🏆 Champions ${esc(cat)} garçons` }], "is-champ"),
    });

    return {
      steps,
      intro: { kicker: `${C ? "Format réunion allégé · " : ""}Saison ${cat} · filles et garçons · simulation`, titre: C ? "Le même format, en moins cher" : "La saison en mouvement", sousTitre: `30 clubs, ${nbMatchs} matchs, du ${jour(sim.debut)} au ${jour(sim.fin)} ${sim.fin.getFullYear()}` },
      onEnd: () => { layer.clearLayers(); document.body.classList.remove("sim-scores"); },
    };
  }

  /* ---------- Récit du format alternatif « régional » ---------- */
  function programmeB(cat) {
    const sim = SIM.simuler(cat, "B");
    const G = sim.parGenre, GENRES = sim.genres, B = S.formatB;
    const km = (m) => [m.dom, m.ext].reduce((n, t) => n + (EQ[t].commune === m.lieu ? 0 : SIM.kmRoute(EQ[t].coords, coords(m.lieu))), 0);
    const ZCOUL = ["#7c3aed", "#d97706", "#db2777", "#0891b2"];
    const zoneDe = {}; B.zones.forEach(([z, a, b], i) => [a, b].forEach((p) => (zoneDe[p] = i)));
    const bil = SIM.bilan(sim);
    const steps = [], tous = [];
    steps.push({
      titre: `Format régional · saison ${cat} en un coup d'œil`, conf: "Tous", communes: tous,
      texte: `**Format alternatif**, pensé pour **réduire les déplacements**. On joue **d'abord entre clubs voisins**, en aller-retour, puis contre la poule voisine ; les longs trajets sont réservés aux phases finales. Mêmes règles : déplacements **le samedi**, derbies le dimanche, filles puis garçons. **${sim.matchs.length} matchs** du ${SIM.fmtDate(sim.debut)} au ${SIM.fmtDate(sim.fin)}. Les scores sont tirés au hasard.`,
    });
    steps.push({
      titre: "8 poules de clubs voisins, 4 zones", conf: "Tous", communes: tous, extra: 2,
      texte: B.zones.map(([z, a, b]) => `**${z}** : ${[a, b].map((p) => `${p.replace("Poule ", "")} (${[...new Set(sim.poules.find((x) => x.nom === p).equipes.map(ville))].join(", ")})`).join(" et ")}.`).join(" "),
      anim: () => anneaux(sim.poules.flatMap((p) => p.equipes.map((n) => ({ commune: EQ[n].commune, couleur: ZCOUL[zoneDe[p.nom]] })))),
    });
    const parJour = {};
    sim.rencontres.forEach((r) => (parJour[r.date.toDateString()] ||= { date: r.date, phase: r.phase, rs: [] }).rs.push(r));
    Object.values(parJour).sort((a, b) => a.date - b.date).forEach((j) => {
      const items = j.rs.slice().sort((a, b) => a.minute - b.minute);
      const dim = j.date.getDay() === 0;
      const total = items.reduce((a, r) => a + km(r), 0) * 2;
      const lib = j.phase === "Poules" ? "Poules de voisins" : "Contre la poule voisine";
      steps.push({
        titre: `${lib} · ${SIM.fmtDate(j.date).replace(/ \d{4}$/, "")}`, conf: "Tous", communes: tous, padBas: 210,
        extra: dureeSequence(items.length, "saison"),
        texte: dim
          ? `**Dimanche : les derbies** (${[...new Set(items.map((r) => r.villeLieu))].join(", ")}), sans déplacement.`
          : `**${items.length} rencontres** (${items.length * 2} matchs) ${j.phase === "Poules" ? "entre clubs d'une même poule" : "entre deux poules voisines"}. Les trajets restent dans la région : **${fmt(total)} km** aller-retour pour toute la ligue aujourd'hui.`,
        anim: () => sequence(items, "saison"),
      });
    });
    const qual = GENRES.flatMap((g) => G[g].tables.flatMap((t) => t.lignes.slice(0, 2).map((l, r) => ({ g, n: l.nom, poule: t.div.nom, r: r + 1 }))));
    steps.push({
      titre: "Fin de la saison régulière : les qualifiés", conf: "Tous", communes: [...new Set(qual.map((q) => EQ[q.n].commune))], extra: 2,
      texte: `Les **2 premiers de chaque poule** vont au tournoi de leur zone, chez les filles et chez les garçons. **Filles** : ${qual.filter((q) => q.g === "Filles").map((q) => joli(q.n)).join(", ")}. **Garçons** : ${qual.filter((q) => q.g === "Garçons").map((q) => joli(q.n)).join(", ")}.`,
      anim: () => anneaux([...new Map(qual.map((q) => [q.n, q])).values()].map((q) => ({ commune: EQ[q.n].commune, couleur: ZCOUL[zoneDe[q.poule]] })), "is-q"),
    });
    const zSem = affiches(GENRES.flatMap((g) => G[g].zones.flatMap((z) => z.semis)));
    const zFin = affiches(GENRES.flatMap((g) => G[g].zones.map((z) => z.finale)));
    steps.push({
      titre: `Tournois de zone, demi-finales (${jour(zSem[0].date)})`, conf: "Tous", padBas: 210,
      communes: [...new Set(zSem.flatMap((m) => [EQ[m.dom].commune, EQ[m.ext].commune]))], extra: dureeSequence(zSem.length, "playoffs"),
      texte: `Le 1er de chaque poule reçoit le 2e de la poule voisine. Un seul match, filles et garçons.`,
      anim: () => sequence(zSem, "playoffs", { scores: true }),
    });
    steps.push({
      titre: `Tournois de zone, finales (${jour(zFin[0].date)})`, conf: "Tous", padBas: 210,
      communes: [...new Set(zFin.flatMap((m) => [EQ[m.dom].commune, EQ[m.ext].commune]))], extra: dureeSequence(zFin.length, "playoffs"),
      texte: `Finales de zone chez le mieux classé. Vainqueurs : filles ${G.Filles.zones.map((z) => joli(z.champion)).join(", ")} ; garçons ${G["Garçons"].zones.map((z) => joli(z.champion)).join(", ")}.`,
      anim: () => sequence(zFin, "playoffs", { scores: true }),
    });
    const lieu = byId[B.finalFourLieu].nom;
    const ffSam = affiches(GENRES.flatMap((g) => [G[g].ff.d1, G[g].ff.d2]));
    const ffFin = affiches(GENRES.flatMap((g) => [G[g].ff.pf, G[g].ff.fin]));
    steps.push({
      titre: `Final Four à ${lieu}, demi-finales (${jour(ffSam[0].date)})`, conf: "Tous", padBas: 210,
      communes: [...new Set(ffSam.flatMap((m) => [EQ[m.dom].commune, EQ[m.ext].commune]).concat(B.finalFourLieu))], extra: dureeSequence(ffSam.length, "finale"),
      texte: `Les 4 vainqueurs de zone, filles et garçons, **au centre du pays** pour que personne ne traverse tout le Bénin. Les 4 demi-finales s'enchaînent de 10h à 17h.`,
      anim: () => sequence(ffSam, "finale", { scores: true, epaisseur: 3.8, courbure: 0.28 }),
    });
    steps.push({
      titre: `Finales nationales (${jour(ffFin[0].date)})`, conf: "Tous", padBas: 210,
      communes: [...new Set(ffFin.flatMap((m) => [EQ[m.dom].commune, EQ[m.ext].commune]).concat(B.finalFourLieu))], extra: dureeSequence(ffFin.length, "finale"),
      texte: `Le samedi suivant, au même endroit : 3es places le matin, **finales** l'après-midi.`,
      anim: () => sequence(ffFin, "finale", { scores: true, epaisseur: 4.2, courbure: 0.28 }),
    });
    const cF = G.Filles.champion, cG = G["Garçons"].champion;
    steps.push({
      titre: `Champions ${cat} : ${joli(cF)} et ${joli(cG)}`, conf: "Tous", communes: [...new Set([EQ[cF].commune, EQ[cG].commune])], extra: 2, maxZoom: 8,
      texte: `Filles : **${joli(cF)}** (${ville(cF)}) ; garçons : **${joli(cG)}** (${ville(cG)}). Avec ce format, les clubs parcourent environ **${fmt(bil.kmTot)} km** sur la saison, et ${bil.solde < 0 ? `il manque environ **${fmt(-bil.solde)} FCFA**` : `il reste **${fmt(bil.solde)} FCFA**`} aux clubs (3 catégories) après transport et hébergement. La comparaison avec le format de la réunion est dans les tableaux, onglet **Comparer les 2 formats**.`,
      anim: () => anneaux([{ commune: EQ[cF].commune, couleur: "#db2777", label: `🏆 Championnes ${esc(cat)} filles` }, { commune: EQ[cG].commune, couleur: "#f0a630", label: `🏆 Champions ${esc(cat)} garçons` }], "is-champ"),
    });
    return {
      steps,
      intro: { kicker: `Format régional · saison ${cat} · filles et garçons`, titre: "Jouer près de chez soi", sousTitre: `30 clubs en 8 poules de voisins, ${sim.matchs.length} matchs` },
      onEnd: () => { layer.clearLayers(); document.body.classList.remove("sim-scores"); },
    };
  }

  function lancer(cat, fmt) { PROP.lancer(fmt === "B" ? programmeB(cat) : programme(cat, fmt === "C" ? "C" : "A")); }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-saison]");
    if (b) { e.preventDefault(); SIM.fermer(); lancer(b.dataset.saison, b.dataset.fmt); }
  });
  window.TSIMAP_SAISON = { lancer, programme, programmeB };
  const h = location.hash.match(/^#saison-(U1[368])(-regional|-plateaux|-allege)?$/);
  if (h) setTimeout(() => lancer(h[1], h[2] === "-allege" ? "C" : h[2] ? "B" : "A"), 600);
})();
