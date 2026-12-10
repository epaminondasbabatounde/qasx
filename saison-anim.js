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
            <span class="${m.gagnant === m.dom ? "w" : ""}">${esc(joli(m.dom))} <b>${m.sd}</b></span>
            <span class="${m.gagnant === m.ext ? "w" : ""}">${esc(joli(m.ext))} <b>${m.se}</b></span></div>`;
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
  const SECONDES_PAR_MATCH = { saison: 3.4, playoffs: 4.6, finale: 6 };   // durée d'affichage de chaque match (secondes)
  const VOL = 0.75;   // durée du vol de la carte vers chaque match (secondes)
  const ticker = document.createElement("div");
  ticker.className = "sim-ticker"; ticker.hidden = true;
  document.querySelector(".map-wrap").appendChild(ticker);

  function explication(m) {
    if (m.surPlace) return `Les deux équipes sont sur place depuis la veille pour le Final Four.`;
    const voy = [m.dom, m.ext].filter((t) => EQ[t].commune !== m.lieu);
    if (!voy.length) return `Derby à ${esc(m.villeLieu)} : pas de déplacement.`;
    return voy.map((t) => {
      const km = SIM.kmRoute(EQ[t].coords, coords(m.lieu));
      return `${esc(joli(t))} vient de ${esc(ville(t))} : ${fmt(km)} km${m.veille && km === m.trajet ? (m.phase === "Final Four" ? ", arrivée la veille" : ", <b>départ la veille</b>") : ""}.`;
    }).join(" ");
  }
  function sequence(matchs, type = "saison", opts = {}) {
    const per = SECONDES_PAR_MATCH[type];
    const cleanups = [];
    const resultats = [];
    let i = -1, revele = false, el = 0, last = performance.now(), raf = 0;
    ticker.hidden = false;
    ticker.className = `sim-ticker is-${type}`;
    const dessine = () => {
      const m = matchs[i];
      const titre = m.tour || m.groupe || m.phase;
      ticker.innerHTML = `
        <div class="tk-top"><span class="tk-n">Match ${i + 1} / ${matchs.length}</span><span>${esc(titre)}</span><span class="tk-when">${m.heure} · ${esc(m.villeLieu)}</span></div>
        <div class="tk-vs ${revele ? "is-done" : ""}">
          <span class="tk-team ${revele && m.gagnant === m.dom ? "w" : ""}"><i style="--c:${COUL[EQ[m.dom].division]}"></i>${esc(joli(m.dom))}<small>${esc(ville(m.dom))}</small></span>
          <span class="tk-score">${revele ? `${m.sd} <em>-</em> ${m.se}` : "VS"}</span>
          <span class="tk-team tk-r ${revele && m.gagnant === m.ext ? "w" : ""}"><i style="--c:${COUL[EQ[m.ext].division]}"></i>${esc(joli(m.ext))}<small>${esc(ville(m.ext))}</small></span>
        </div>
        <div class="tk-why">${revele ? `<b>${esc(joli(m.gagnant))}</b> l'emporte de ${Math.abs(m.sd - m.se)} point${Math.abs(m.sd - m.se) > 1 ? "s" : ""}${m.tour === "Finale nationale" ? " et devient <b>champion</b>" : ""}.` : explication(m)}</div>
        ${resultats.length ? `<div class="tk-list">${resultats.slice(-4).reverse().map((r) => `<span><b>${esc(joli(r.gagnant))}</b> ${Math.max(r.sd, r.se)}-${Math.min(r.sd, r.se)} ${esc(joli(r.perdant))}</span>`).join("")}</div>` : ""}`;
    };
    const suivant = () => {
      i++;
      revele = false;
      if (i >= matchs.length) {
        ticker.innerHTML = `<div class="tk-top"><span class="tk-n">Terminé</span><span>${matchs.length} match${matchs.length > 1 ? "s" : ""} joué${matchs.length > 1 ? "s" : ""}</span></div>
          <div class="tk-list tk-all">${matchs.map((r) => `<span><b>${esc(joli(r.gagnant))}</b> ${Math.max(r.sd, r.se)}-${Math.min(r.sd, r.se)} ${esc(joli(r.perdant))}</span>`).join("")}</div>`;
        return false;
      }
      document.querySelectorAll("path.sim-arc").forEach((p) => p.classList.add("sim-old"));
      const m = matchs[i];
      // La carte vole vers la confrontation : le lieu du match et la ville de chaque équipe
      // Finales du dimanche : les équipes sont déjà sur place, on zoome sur le lieu du match
      const pts = m.surPlace ? [coords(m.lieu)] : [coords(m.lieu), EQ[m.dom].coords, EQ[m.ext].coords];
      const derby = pts.every((p) => p[0] === pts[0][0] && p[1] === pts[0][1]);
      const carte = PROP.carte();
      const haut = (carte && !carte.hidden ? carte.offsetHeight : 0) + 28;
      const bas = (ticker.offsetHeight || 170) + 30;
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
      if (i < matchs.length) {
        if (!revele && el >= i * per + per * 0.62) { revele = true; resultats.push(matchs[i]); dessine(); }
        if (el >= (i + 1) * per) { if (!suivant()) return; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); cleanups.forEach((c) => c()); ticker.hidden = true; ticker.innerHTML = ""; };
  }
  const dureeSequence = (n, type) => n * SECONDES_PAR_MATCH[type] + 3;

  // Anneaux de couleur autour des villes (divisions, qualifiés, champion)
  function anneaux(items, cls = "") {
    if (!map.hasLayer(layer)) layer.addTo(map);
    const vus = {};
    items.forEach(({ commune, couleur, label }, i) => {
      const k = (vus[commune] = (vus[commune] || 0) + 1) - 1;
      L.marker(coords(commune), { pane: "simArcs", interactive: false, icon: L.divIcon({ className: "", html: `<span class="sim-ring ${cls}" style="--c:${couleur};--r:${34 + k * 12}px;animation-delay:${i * 0.06}s"></span>`, iconSize: [0, 0], iconAnchor: [0, 0] }) }).addTo(layer);
      if (label) L.marker(coords(commune), { pane: "simTips", interactive: false, icon: L.divIcon({ className: "", html: `<div class="sim-tip sim-tip-lbl" style="--c:${couleur};animation-delay:${0.4 + i * 0.06}s">${label}</div>`, iconSize: [0, 0], iconAnchor: [-20, 30 + k * 26] }) }).addTo(layer);
    });
    return () => layer.clearLayers();
  }

  /* ---------- Construction du récit d'une saison ---------- */
  function programme(cat) {
    const sim = SIM.simuler(cat);
    const regul = sim.matchs.filter((m) => m.phase === "Division" || m.phase === "Conférence");
    // Week-ends (clé : le samedi)
    const we = {};
    regul.forEach((m) => { const sam = new Date(m.date); if (sam.getDay() === 0) sam.setDate(sam.getDate() - 1); const k = sam.toDateString(); (we[k] ||= { sam, phase: m.phase, ms: [] }).ms.push(m); });
    const weekends = Object.values(we).sort((a, b) => a.sam - b.sam);
    const km = (m) => [m.dom, m.ext].reduce((n, t) => n + (EQ[t].commune === m.lieu ? 0 : SIM.kmRoute(EQ[t].coords, coords(m.lieu))), 0);
    function classementJusqua(date) {
      const t = {};
      regul.filter((m) => m.date <= date).forEach((m) => [[m.dom, m.sd, m.se], [m.ext, m.se, m.sd]].forEach(([n, p, c]) => {
        const x = (t[n] ||= { n, v: 0, d: 0, diff: 0 }); if (p > c) x.v++; else x.d++; x.diff += p - c;
      }));
      return t;
    }
    const cfg = S.categories[cat];
    const nbMatchs = sim.matchs.length;
    const kmTotal = sim.matchs.reduce((n, m) => n + km(m), 0) * 2;   // aller et retour
    const steps = [];
    const allCommunes = [];

    steps.push({
      titre: `La saison ${cat} en un coup d'œil`, conf: "Tous", communes: allCommunes,
      texte: `**${nbMatchs} matchs** entre **30 équipes**, du **${SIM.fmtDate(sim.debut)}** au **${SIM.fmtDate(sim.fin)}**. Mois 1 : matchs de division. Mois 2 : matchs de conférence. Mois 3 : playoffs. Mois 4 : **Final Four**, dans la période du ${jour(new Date(cfg.finale[0] + "T12:00:00"))} au ${jour(new Date(cfg.finale[1] + "T12:00:00"))}. Les scores sont tirés au hasard : ils montrent le déroulé, ils ne prédisent rien.`,
    });
    steps.push({
      titre: "Les 4 divisions", conf: "Tous", communes: allCommunes, extra: 1,
      texte: SIM.DIVS.map((d) => `**${d.nom}** : ${d.equipes.length} équipes (${[...new Set(d.equipes.map(ville))].join(", ")}).`).join(" "),
      anim: () => anneaux(SIM.DIVS.flatMap((d) => d.equipes.map((n) => ({ commune: EQ[n].commune, couleur: COUL[d.nom] })))),
    });

    // Une étape par journée (samedi, dimanche) : tous les matchs, l'un après l'autre
    const parJour = {};
    regul.forEach((m) => (parJour[m.date.toDateString()] ||= { date: m.date, phase: m.phase, ms: [] }).ms.push(m));
    const journees = Object.values(parJour).sort((a, b) => a.date - b.date);
    journees.forEach((j) => {
      const ms = j.ms.slice().sort((a, b) => a.minute - b.minute);
      const villes = new Set(ms.map((m) => m.lieu)).size;
      const veille = ms.filter((m) => m.veille).length;
      const total = ms.reduce((a, m) => a + km(m), 0) * 2;
      const dim = j.date.getDay() === 0;
      const cl = classementJusqua(j.date);
      const tetes = dim ? SIM.DIVS.map((d) => { const x = d.equipes.map((e) => cl[e]).filter(Boolean).sort((a, b) => b.v - a.v || b.diff - a.diff)[0]; return x ? `${d.nom} : **${joli(x.n)}** (${x.v}-${x.d})` : ""; }).filter(Boolean) : [];
      const mois = j.phase === "Division" ? "Mois 1 · Division" : "Mois 2 · Conférence";
      const jourTxt = SIM.fmtDate(j.date).replace(/ \d{4}$/, "");
      steps.push({
        titre: `${mois} · ${jourTxt}`, conf: "Tous", communes: allCommunes, padBas: 190,
        extra: dureeSequence(ms.length, "saison"),
        texte: `**${ms.length} matchs** ${j.phase === "Division" ? "entre équipes d'une même division" : "entre les deux divisions de chaque conférence"}, de **${ms[0].heure} à 17h**, dans ${villes} villes. **${fmt(total)} km** de route aller-retour${veille ? `, et **${veille} équipe${veille > 1 ? "s" : ""} qui part${veille > 1 ? "ent" : ""} la veille** car elle${veille > 1 ? "s" : ""} vien${veille > 1 ? "nent" : "t"} de trop loin` : ""}.${tetes.length ? ` En tête après le week-end : ${tetes.join(" · ")}.` : ""}`,
        anim: () => sequence(ms, "saison"),
      });
    });

    const qual = sim.tables.flatMap((t) => t.lignes.slice(0, S.qualifiesParDivision).map((l, r) => ({ n: l.nom, div: t.div.nom, r: r + 1 })));
    steps.push({
      titre: "Fin de la saison régulière : les qualifiés", conf: "Tous", communes: [...new Set(qual.map((q) => EQ[q.n].commune))], extra: 1,
      texte: SIM.DIVS.map((d) => `**${d.nom}** : ${qual.filter((q) => q.div === d.nom).map((q) => `${q.r}. ${joli(q.n)}`).join(", ")}.`).join(" ") + ` Les ${S.qualifiesParDivision} premiers de chaque division vont en playoffs.`,
      anim: () => anneaux(qual.map((q) => ({ commune: EQ[q.n].commune, couleur: COUL[q.div], label: `${q.r}<sup>e</sup> ${esc(q.div)}` })), "is-q"),
    });

    const resume = (ms) => ms.map((m) => `**${joli(m.gagnant)}** ${Math.max(m.sd, m.se)} - ${Math.min(m.sd, m.se)} ${joli(m.perdant)}`).join(" · ");
    const affiche = (ms) => ms.map((m) => `${joli(m.dom)} - ${joli(m.ext)} (${m.heure}, ${m.villeLieu})`).join(" ; ");
    const tourPlayoffs = (cle, titre, explic) => {
      const ms = ["Nord", "Sud"].flatMap((cf) => (Array.isArray(sim.bracket[cf][cle]) ? sim.bracket[cf][cle] : [sim.bracket[cf][cle]]));
      ms.sort((a, b) => a.minute - b.minute);
      steps.push({
        titre: `Mois 3 · Playoffs, ${titre} (${jour(ms[0].date)})`, conf: "Tous", padBas: 190,
        communes: [...new Set(ms.flatMap((m) => [EQ[m.dom].commune, EQ[m.ext].commune]))],
        extra: dureeSequence(ms.length, "playoffs"),
        texte: `${explic} Au programme : ${affiche(ms)}.`,
        anim: () => sequence(ms, "playoffs", { scores: true }),
      });
    };
    tourPlayoffs("quarts", "quarts de finale", `Les qualifiés se croisent : le 1er d'une division reçoit le 4e de l'autre, le 2e reçoit le 3e. **Un seul match**, chez l'équipe la mieux classée.`);
    tourPlayoffs("demis", "demi-finales", "Les vainqueurs des quarts s'affrontent dans chaque conférence.");
    const fNord = sim.bracket.Nord.finale, fSud = sim.bracket.Sud.finale;
    steps.push({
      titre: `Mois 3 · Finales de conférence (${jour(fNord.date)})`, conf: "Tous", padBas: 190,
      communes: [...new Set([fNord, fSud].flatMap((m) => [EQ[m.dom].commune, EQ[m.ext].commune]))],
      extra: dureeSequence(2, "finale"),
      texte: `Le titre de chaque conférence se joue. Les deux vainqueurs et les deux finalistes battus vont au **Final Four**. Au programme : ${affiche([fNord, fSud])}.`,
      anim: () => sequence([fNord, fSud].sort((a, b) => a.minute - b.minute), "finale", { scores: true, epaisseur: 3.8 }),
    });

    const ff = sim.ff, lieu = byId[S.finalFourLieu].nom;
    const ffCommunes = [...new Set([ff.d1, ff.d2].flatMap((m) => [EQ[m.dom].commune, EQ[m.ext].commune]).concat(S.finalFourLieu))];
    steps.push({
      titre: `Mois 4 · Final Four à ${lieu}, demi-finales (${jour(ff.d1.date)})`, conf: "Tous", communes: ffCommunes, padBas: 190,
      extra: dureeSequence(2, "finale"),
      texte: `Les 4 dernières équipes se retrouvent sur un même terrain, à **${lieu}**. Le champion d'une conférence affronte le finaliste de l'autre : ${affiche([ff.d1, ff.d2])}.`,
      anim: () => sequence([ff.d1, ff.d2].sort((a, b) => a.minute - b.minute), "finale", { scores: true, epaisseur: 3.8, courbure: 0.28 }),
    });
    const champ = ff.fin.gagnant;
    steps.push({
      titre: `Mois 4 · Finale nationale (${jour(ff.fin.date)})`, conf: "Tous", communes: [S.finalFourLieu, EQ[ff.fin.dom].commune, EQ[ff.fin.ext].commune, EQ[ff.pf.dom].commune, EQ[ff.pf.ext].commune], padBas: 190,
      extra: dureeSequence(2, "finale"),
      texte: `D'abord le match pour la 3e place (${joli(ff.pf.dom)} - ${joli(ff.pf.ext)}, ${ff.pf.heure}), puis **la finale** : ${joli(ff.fin.dom)} - ${joli(ff.fin.ext)} à ${ff.fin.heure}.`,
      anim: () => sequence([ff.pf, ff.fin].sort((a, b) => a.minute - b.minute), "finale", { scores: true, epaisseur: 4.2, courbure: 0.28 }),
    });
    steps.push({
      titre: `Champion ${cat} : ${joli(champ)}`, conf: "Tous", communes: [EQ[champ].commune], extra: 2, maxZoom: 8,
      texte: `**${joli(champ)}** (${ville(champ)}, ${EQ[champ].division}) remporte la saison simulée après ${sim.matchs.filter((m) => m.dom === champ || m.ext === champ).length} matchs. Sur toute la saison, les équipes ont parcouru environ **${fmt(kmTotal)} km**. Pour voir le calendrier complet, les classements et les coûts, ouvre les **tableaux de la simulation**.`,
      anim: () => anneaux([{ commune: EQ[champ].commune, couleur: "#f0a630", label: `🏆 Champion ${esc(cat)}` }], "is-champ"),
    });

    return {
      steps,
      intro: { kicker: `Saison ${cat} · simulation`, titre: "La saison en mouvement", sousTitre: `30 équipes, ${nbMatchs} matchs, du ${jour(sim.debut)} au ${jour(sim.fin)} ${sim.fin.getFullYear()}` },
      onEnd: () => { layer.clearLayers(); document.body.classList.remove("sim-scores"); },
    };
  }

  function lancer(cat) { PROP.lancer(programme(cat)); }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-saison]");
    if (b) { e.preventDefault(); SIM.fermer(); lancer(b.dataset.saison); }
  });
  window.TSIMAP_SAISON = { lancer, programme };
  const h = location.hash.match(/^#saison-(U1[368])$/);
  if (h) setTimeout(() => lancer(h[1]), 600);
})();
