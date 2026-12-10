/* Simulation de saison de la ligue (format décidé en réunion le 10 décembre 2026).
 * Bouton « Simulation de la saison » dans le panneau Proposition Foundation.
 * Calendrier : mois 1 matchs de division, mois 2 matchs de conférence, mois 3 playoffs, mois 4 finales.
 * Les résultats sont tirés au hasard (graine modifiable) : ils servent à montrer le déroulé, pas à prédire. */
(function () {
  "use strict";
  const P = window.TSIMAP_PROPOSITION;
  const T = window.TSIMAP;
  if (!P || !P.simulation || !T) return;
  const S = P.simulation;
  const esc = T.esc;
  const byId = T.byId;

  /* ---------- Équipes ---------- */
  const EQUIPES = [];
  P.clubs.forEach((c) => (c.equipes || []).forEach((n) => {
    const v = byId[c.commune];
    if (v) EQUIPES.push({ nom: n, commune: c.commune, ville: v.nom, coords: v.coords, conference: c.conference, departement: c.departement });
  }));
  const EQ = Object.fromEntries(EQUIPES.map((e) => [e.nom, e]));
  const DIVS = Object.entries(S.divisions).map(([nom, noms]) => ({ nom, conference: nom.startsWith("Nord") ? "Nord" : "Sud", equipes: noms.filter((n) => EQ[n]) }));
  DIVS.forEach((d) => d.equipes.forEach((n) => (EQ[n].division = d.nom)));
  const DIV_COUL = { "Nord-Ouest": "#7c3aed", "Nord-Est": "#d97706", "Sud-Ouest": "#db2777", "Sud-Est": "#0891b2" };

  /* ---------- Outils ---------- */
  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function kmVol(a, b) {
    const R = 6371, r = Math.PI / 180;
    const dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const kmRoute = (a, b) => Math.round(kmVol(a, b) * S.facteurRoute);
  const fmt = (n) => Math.round(n).toLocaleString("fr-FR");
  const fcfa = (n) => fmt(n) + " FCFA";
  const heures = (km) => { const m = Math.round((km / S.vitesseBus) * 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`; };
  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const fmtDate = (d) => `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  function premierSamedi(iso) { const d = new Date(iso + "T12:00:00"); while (d.getDay() !== 6) d.setDate(d.getDate() + 1); return d; }

  /* Tournoi toutes rondes (méthode du cercle), une seule rencontre par paire */
  function rondes(noms) {
    const t = [...noms]; if (t.length % 2) t.push(null);
    const n = t.length, out = [];
    for (let r = 0; r < n - 1; r++) {
      const ronde = [];
      for (let i = 0; i < n / 2; i++) {
        const a = t[i], b = t[n - 1 - i];
        if (a && b) ronde.push((r + i) % 2 ? [a, b] : [b, a]);
      }
      out.push(ronde);
      t.splice(1, 0, t.pop());
    }
    return out;
  }
  /* Matchs de conférence : chaque équipe d'une division rencontre une fois chaque équipe de l'autre division */
  function croisees(A, B) {
    const [p, g] = A.length <= B.length ? [A, B] : [B, A];
    const out = [];
    for (let r = 0; r < g.length; r++) {
      out.push(p.map((x, i) => { const y = g[(i + r) % g.length]; return (i + r) % 2 ? [x, y] : [y, x]; }));
    }
    return out;
  }

  /* ---------- Simulation ---------- */
  let etat = { categorie: "U13", graine: 2027 };

  function simuler(cat = etat.categorie) {
    const R = rng(etat.graine + Object.keys(S.categories).indexOf(cat) * 101);
    const force = Object.fromEntries(EQUIPES.map((e) => [e.nom, 0.82 + R() * 0.36]));
    const bruit = () => (R() + R() + R() - 1.5) * 9;
    function jouer(dom, ext, lieu) {
      let a, b;
      do {
        a = Math.max(18, Math.round(52 * force[dom] + 2.5 + bruit()));
        b = Math.max(18, Math.round(52 * force[ext] + bruit()));
      } while (a === b);
      const L = lieu || EQ[dom].commune;
      return { dom, ext, sd: a, se: b, gagnant: a > b ? dom : ext, perdant: a > b ? ext : dom, lieu: L, villeLieu: byId[L].nom };
    }
    const CAT = S.categories[cat];
    const d0 = new Date(CAT.debut + "T12:00:00");
    // k-ième samedi du mois n de la saison (n = 0 : premier mois)
    // Mois 0 : à partir de la date de début ; mois suivants : à partir du premier samedi du mois
    const samediMois = (n, k) => addDays(n === 0 ? premierSamedi(CAT.debut) : premierSamedi(new Date(d0.getFullYear(), d0.getMonth() + n, 1, 12).toISOString().slice(0, 10)), 7 * k);
    const w1 = samediMois(0, 0);
    const matchs = [];
    // Équilibre domicile / extérieur : l'équipe qui a le moins reçu joue à domicile
    const recus = Object.fromEntries(EQUIPES.map((e) => [e.nom, 0]));
    const oriente = ([x, y]) => {
      const home = recus[x] < recus[y] ? x : recus[y] < recus[x] ? y : (R() < 0.5 ? x : y);
      recus[home]++;
      return home === x ? [x, y] : [y, x];
    };
    const ajoute = (m, phase, date, extra = {}) => { const x = { ...m, phase, date, ...extra }; matchs.push(x); return x; };

    // Mois 1 : division (2 rondes par week-end : samedi et dimanche)
    DIVS.forEach((d) => rondes(d.equipes).forEach((ronde, r) => {
      const date = addDays(samediMois(0, Math.floor(r / 2)), r % 2);
      ronde.forEach((pr) => { const [x, y] = oriente(pr); ajoute(jouer(x, y), "Division", date, { groupe: d.nom }); });
    }));
    // Mois 2 : conférence (semaines 5 à 8)
    ["Nord", "Sud"].forEach((cf) => {
      const [A, B] = DIVS.filter((d) => d.conference === cf);
      croisees(A.equipes, B.equipes).forEach((ronde, r) => {
        const date = addDays(samediMois(1, Math.floor(r / 2)), r % 2);
        ronde.forEach((pr) => { const [x, y] = oriente(pr); ajoute(jouer(x, y), "Conférence", date, { groupe: "Conférence " + cf }); });
      });
    });
    // Classements
    function classement(noms) {
      const t = Object.fromEntries(noms.map((n) => [n, { nom: n, j: 0, v: 0, d: 0, pp: 0, pc: 0 }]));
      matchs.filter((m) => m.phase !== "Playoffs" && m.phase !== "Final Four").forEach((m) => {
        [[m.dom, m.sd, m.se], [m.ext, m.se, m.sd]].forEach(([n, p, c]) => {
          if (!t[n]) return;
          t[n].j++; t[n].pp += p; t[n].pc += c;
          if (p > c) t[n].v++; else t[n].d++;
        });
      });
      return Object.values(t).sort((a, b) => b.v - a.v || (b.pp - b.pc) - (a.pp - a.pc) || b.pp - a.pp);
    }
    const tables = DIVS.map((d) => ({ div: d, lignes: classement(d.equipes) }));
    // Mois 3 : playoffs de conférence (quarts, demies, finale de conférence)
    const q = S.qualifiesParDivision;
    const bracket = {};
    ["Nord", "Sud"].forEach((cf) => {
      const [A, B] = tables.filter((t) => t.div.conference === cf).map((t) => t.lignes.slice(0, q).map((l) => l.nom));
      const qf = [[A[0], B[3]], [B[1], A[2]], [B[0], A[3]], [A[1], B[2]]];
      const tour = (paires, k, nomTour) => paires.map(([x, y]) => ajoute(jouer(x, y), "Playoffs", samediMois(2, k), { groupe: `Conférence ${cf}`, tour: nomTour }));
      const quarts = tour(qf, 1, "Quart de finale");
      const demis = tour([[quarts[0].gagnant, quarts[1].gagnant], [quarts[2].gagnant, quarts[3].gagnant]], 2, "Demi-finale");
      const finale = tour([[demis[0].gagnant, demis[1].gagnant]], 3, "Finale de conférence")[0];
      bracket[cf] = { quarts, demis, finale, champion: finale.gagnant, second: finale.perdant };
    });
    // Mois 4 : Final Four national (samedi demies, dimanche finale)
    const ff = premierSamedi(CAT.finale[0]);   // premier samedi de la période de finale
    const lieu = S.finalFourLieu;
    const d1 = ajoute(jouer(bracket.Nord.champion, bracket.Sud.second, lieu), "Final Four", ff, { tour: "Demi-finale nationale" });
    const d2 = ajoute(jouer(bracket.Sud.champion, bracket.Nord.second, lieu), "Final Four", ff, { tour: "Demi-finale nationale" });
    const pf = ajoute(jouer(d1.perdant, d2.perdant, lieu), "Final Four", addDays(ff, 1), { tour: "Match pour la 3e place" });
    const fin = ajoute(jouer(d1.gagnant, d2.gagnant, lieu), "Final Four", addDays(ff, 1), { tour: "Finale nationale" });

    // Horaires (10h-17h) : à chaque lieu et chaque jour, l'équipe qui vient de plus loin joue le plus tard.
    // Si elle ne peut pas arriver à temps pour le dernier créneau en partant le matin, elle part la veille.
    const minutes = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
    const slots = S.creneaux.map(minutes), depart = minutes(S.departMatin);
    const parLieuJour = {};
    matchs.forEach((m) => (parLieuJour[m.lieu + "|" + m.date.toDateString()] ||= []).push(m));
    Object.values(parLieuJour).forEach((ms) => {
      ms.forEach((m) => {
        m.trajet = Math.max(...[m.dom, m.ext].map((t) => (EQ[t].commune === m.lieu ? 0 : kmRoute(EQ[t].coords, byId[m.lieu].coords))));
        m.arrivee = m.trajet ? depart + (m.trajet / S.vitesseBus) * 60 + S.margeArrivee : 0;
      });
      const libres = [...slots];
      ms.sort((a, b) => a.trajet - b.trajet).forEach((m, i) => {
        // créneau le plus tôt possible après l'arrivée ; on garde les créneaux tardifs pour ceux qui viennent de plus loin
        const restants = ms.length - i - 1;
        let k = libres.findIndex((t) => t >= m.arrivee);
        if (k === -1 || k > libres.length - 1 - restants) k = Math.max(0, libres.length - 1 - restants);
        const t = libres.splice(Math.min(k, libres.length - 1), 1)[0];
        m.minute = t;
        m.heure = `${Math.floor(t / 60)}h${String(t % 60).padStart(2, "0")}`;
        m.veille = m.trajet > 0 && m.arrivee > t;
      });
    });
    // Final Four : les équipes arrivent la veille et restent sur place ; demies et finales l'après-midi
    const fixe = (m, k, veille) => { m.minute = slots[k]; m.heure = `${Math.floor(slots[k] / 60)}h${String(slots[k] % 60).padStart(2, "0")}`; m.veille = veille; };
    [[d1, slots.length - 2], [d2, slots.length - 1]].forEach(([m, k]) => fixe(m, k, m.trajet > 0));
    [[pf, slots.length - 2], [fin, slots.length - 1]].forEach(([m, k]) => { fixe(m, k, false); m.surPlace = true; });
    matchs.sort((a, b) => a.date - b.date || a.minute - b.minute);
    return { matchs, tables, bracket, ff: { d1, d2, pf, fin }, debut: w1, fin: addDays(ff, 1) };
  }

  /* Déplacements : chaque match hors de chez soi = un aller-retour */
  function deplacements(sim) {
    const t = Object.fromEntries(EQUIPES.map((e) => [e.nom, { nom: e.nom, ville: e.ville, matchs: 0, ext: 0, km: 0, plusLong: 0, plusLongVers: "" }]));
    sim.matchs.forEach((m) => [m.dom, m.ext].forEach((n) => {
      const x = t[n]; x.matchs++;
      if (EQ[n].commune === m.lieu) return;
      const km = kmRoute(EQ[n].coords, byId[m.lieu].coords) * 2;
      x.ext++; x.km += km;
      if (km / 2 > x.plusLong) { x.plusLong = km / 2; x.plusLongVers = m.villeLieu; }
    }));
    return Object.values(t).sort((a, b) => b.km - a.km);
  }

  /* ---------- Interface ---------- */
  const ov = document.createElement("div");
  ov.className = "sim-overlay"; ov.hidden = true;
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Simulation de la saison");
  document.body.appendChild(ov);
  let onglet = "format", sim = null;

  const ONGLETS = [["format", "Format"], ["calendrier", "Calendrier"], ["classements", "Classements"], ["playoffs", "Playoffs et finales"], ["deplacements", "Déplacements"], ["finances", "Finances"]];

  function badge(n) { const e = EQ[n]; return `<span class="sim-team"><i style="--c:${DIV_COUL[e.division]}"></i>${esc(n)}<small>${esc(e.ville)}</small></span>`; }
  const score = (m) => `<span class="sim-score">${m.sd} - ${m.se}</span>`;
  const ligneMatch = (m) => `<tr><td class="sim-h">${m.heure}${m.veille ? `<small title="L'équipe qui se déplace part la veille">veille</small>` : ""}</td><td class="${m.gagnant === m.dom ? "w" : ""}">${badge(m.dom)}</td><td>${score(m)}</td><td class="${m.gagnant === m.ext ? "w" : ""}">${badge(m.ext)}</td><td class="muted">${esc(m.villeLieu)}</td></tr>`;

  function vFormat() {
    const nb = (ph) => sim.matchs.filter((m) => m.phase === ph).length;
    const parEquipe = (ph) => { const c = {}; sim.matchs.filter((m) => m.phase === ph).forEach((m) => { c[m.dom] = (c[m.dom] || 0) + 1; c[m.ext] = (c[m.ext] || 0) + 1; }); const v = Object.values(c); return `${Math.min(...v)} à ${Math.max(...v)}`; };
    return `
      <p class="sim-lead">Saison ${esc(etat.categorie)} du <b>${fmtDate(sim.debut)}</b> au <b>${fmtDate(sim.fin)}</b>, matchs le samedi et le dimanche, comme décidé en réunion. Chaque catégorie (U13, U16, U18) et chaque genre suit ce même calendrier, sur sa propre période.</p>
      <div class="sim-phases">
        <div><b>Mois 1 · Division</b><span>Chaque équipe affronte une fois les équipes de sa division.</span><em>${nb("Division")} matchs · ${parEquipe("Division")} par équipe</em></div>
        <div><b>Mois 2 · Conférence</b><span>Chaque équipe affronte une fois les équipes de l'autre division de sa conférence.</span><em>${nb("Conférence")} matchs · ${parEquipe("Conférence")} par équipe</em></div>
        <div><b>Mois 3 · Playoffs</b><span>Les ${S.qualifiesParDivision} premiers de chaque division : quarts croisés, demies, finale de conférence.</span><em>${nb("Playoffs")} matchs</em></div>
        <div><b>Mois 4 · Final Four</b><span>Les 2 finalistes Nord et Sud, sur un week-end à ${esc(byId[S.finalFourLieu].nom)} (lieu : hypothèse), dans la période du ${fmtDate(new Date(S.categories[etat.categorie].finale[0] + "T12:00:00"))} au ${fmtDate(new Date(S.categories[etat.categorie].finale[1] + "T12:00:00"))}.</span><em>${nb("Final Four")} matchs</em></div>
      </div>
      <h4>Horaires</h4>
      <p class="sim-note">En année scolaire, on joue <b>seulement le week-end, de 10h à 17h</b>. Quatre créneaux par terrain et par jour : ${S.creneaux.map((h) => h.replace(":", "h")).join(", ")} (1h30 de match et 15 min de battement). L'équipe qui vient de plus loin joue le plus tard. Si, en partant à ${S.departMatin.replace(":", "h")}, elle ne peut pas arriver ${S.margeArrivee} min avant son match, elle doit <b>partir la veille</b> : c'est le cas pour <b>${sim.matchs.filter((m) => m.veille).length} matchs sur ${sim.matchs.length}</b> dans cette simulation, surtout au Nord.</p>
      <h4>Les 4 divisions</h4>
      <div class="sim-divs">${DIVS.map((d) => `<div class="sim-div" style="--c:${DIV_COUL[d.nom]}"><b>${esc(d.nom)}</b><small>${d.equipes.length} équipes</small>${d.equipes.map((n) => `<div>${esc(n)} <span class="muted">${esc(EQ[n].ville)}</span></div>`).join("")}</div>`).join("")}</div>
      <p class="sim-note">Au Nord, les Collines sont partagées : Savalou rejoint le Nord-Ouest, Dassa et Savè le Nord-Est. Au Sud, Abomey-Calavi rejoint le Sud-Ouest pour équilibrer (8 et 7 équipes). Les divisions se modifient dans <code>proposition-data.js</code>.</p>`;
  }

  function vCalendrier() {
    const parDate = {};
    sim.matchs.forEach((m) => (parDate[m.date.toDateString()] ||= { date: m.date, ms: [] }).ms.push(m));
    let mois = "";
    return Object.values(parDate).map(({ date, ms }) => {
      const ph = ms[0].phase;
      const m = `${MOIS[date.getMonth()]} ${date.getFullYear()}`;
      const titreMois = m !== mois ? `<h4 class="sim-mois">${m}</h4>` : ""; mois = m;
      const groupes = {};
      ms.forEach((x) => (groupes[x.tour || x.groupe] ||= []).push(x));
      return `${titreMois}<details class="sim-jour" ${ph === "Final Four" ? "open" : ""}><summary><b>${fmtDate(date)}</b><span class="sim-ph sim-ph-${ph.replace(/\s/g, "")}">${ph}</span><span class="muted">${ms.length} match${ms.length > 1 ? "s" : ""}</span></summary>
        ${Object.entries(groupes).map(([g, xs]) => `<div class="sim-g">${esc(g)}</div><table class="sim-t">${xs.map(ligneMatch).join("")}</table>`).join("")}</details>`;
    }).join("");
  }

  function vClassements() {
    return `<p class="sim-lead">Classement après les phases de division et de conférence (victoire, puis différence de points). Les ${S.qualifiesParDivision} premiers vont en playoffs.</p>
      <div class="sim-tables">${sim.tables.map(({ div, lignes }) => `<div><h4 style="--c:${DIV_COUL[div.nom]}" class="sim-dh">${esc(div.nom)}</h4>
        <table class="sim-t sim-cl"><tr><th>#</th><th>Équipe</th><th>J</th><th>V</th><th>D</th><th>+/-</th></tr>
        ${lignes.map((l, i) => `<tr class="${i < S.qualifiesParDivision ? "q" : ""}"><td>${i + 1}</td><td>${esc(l.nom)}<small>${esc(EQ[l.nom].ville)}</small></td><td>${l.j}</td><td>${l.v}</td><td>${l.d}</td><td>${l.pp - l.pc > 0 ? "+" : ""}${l.pp - l.pc}</td></tr>`).join("")}</table></div>`).join("")}</div>`;
  }

  function vPlayoffs() {
    const m = (x) => `<div class="sim-bm"><div class="${x.gagnant === x.dom ? "w" : ""}">${esc(x.dom)}<span>${x.sd}</span></div><div class="${x.gagnant === x.ext ? "w" : ""}">${esc(x.ext)}<span>${x.se}</span></div><small>${esc(x.villeLieu)} · ${fmtDate(x.date)}</small></div>`;
    const conf = (cf) => { const b = sim.bracket[cf]; return `<div class="sim-bracket"><h4>Conférence ${cf}</h4><div class="sim-cols">
        <div><div class="sim-col-t">Quarts</div>${b.quarts.map(m).join("")}</div>
        <div><div class="sim-col-t">Demies</div>${b.demis.map(m).join("")}</div>
        <div><div class="sim-col-t">Finale</div>${m(b.finale)}<div class="sim-champ">Champion ${cf} : <b>${esc(b.champion)}</b></div></div></div></div>`; };
    const f = sim.ff;
    return `${conf("Nord")}${conf("Sud")}
      <div class="sim-bracket sim-ff"><h4>Final Four national · ${esc(byId[S.finalFourLieu].nom)}</h4><div class="sim-cols">
        <div><div class="sim-col-t">Demi-finales</div>${m(f.d1)}${m(f.d2)}</div>
        <div><div class="sim-col-t">Finale et 3e place</div>${m(f.fin)}${m(f.pf)}</div>
        <div class="sim-win"><span>Champion du Bénin (simulation)</span><b>${esc(f.fin.gagnant)}</b><small>${esc(EQ[f.fin.gagnant].ville)}</small></div></div></div>`;
  }

  function vDeplacements() {
    const d = deplacements(sim);
    const tot = d.reduce((n, x) => n + x.km, 0);
    const max = d[0];
    const parConf = (cf) => d.filter((x) => EQ[x.nom].conference === cf);
    const moy = (arr) => arr.reduce((n, x) => n + x.km, 0) / arr.length;
    return `<p class="sim-lead">Pour une catégorie et un genre, sur toute la saison. Chaque match à l'extérieur compte un aller-retour en minibus (distance route estimée, ${S.vitesseBus} km/h, ${fmt(S.coutKm)} FCFA/km : hypothèses).</p>
      <div class="sim-kpis">
        <div><b>${fmt(tot)} km</b><span>parcourus par les 30 équipes</span></div>
        <div><b>${fmt(moy(parConf("Nord")))} km</b><span>en moyenne par équipe du Nord</span></div>
        <div><b>${fmt(moy(parConf("Sud")))} km</b><span>en moyenne par équipe du Sud</span></div>
        <div><b>${fcfa(tot * S.coutKm)}</b><span>de transport pour la ligue (1 catégorie, 1 genre)</span></div>
        <div><b>${sim.matchs.filter((m) => m.veille).length} matchs</b><span>où l'équipe qui se déplace doit partir la veille (trop loin pour arriver avant le dernier créneau de 10h-17h)</span></div>
      </div>
      <p class="sim-note">L'équipe qui roule le plus : <b>${esc(max.nom)}</b> (${esc(max.ville)}), ${fmt(max.km)} km, soit environ ${heures(max.km)} de route sur la saison. Les écarts Nord/Sud viennent des distances : le Nord est beaucoup plus étendu.</p>
      <table class="sim-t sim-dep"><tr><th>Équipe</th><th>Matchs</th><th>À l'extérieur</th><th>Km (A/R)</th><th>Temps de route</th><th>Trajet le plus long</th><th>Coût transport</th></tr>
      ${d.map((x) => `<tr><td>${badge(x.nom)}</td><td>${x.matchs}</td><td>${x.ext}</td><td>${fmt(x.km)}</td><td>${heures(x.km)}</td><td>${x.plusLong ? `${fmt(x.plusLong)} km vers ${esc(x.plusLongVers)}` : "-"}</td><td>${fcfa(x.km * S.coutKm)}</td></tr>`).join("")}</table>`;
  }

  function vFinances() {
    const d = deplacements(sim);
    const cats = 3, genres = 2, bus = S.busPartage ? 1 : genres;
    const licClub = (nEq) => nEq * cats * genres * S.joueursParEquipe * S.licence * (1 - S.partFederation / 100);
    // Bourses OBSSU : un nombre fixe par département, partagé entre les équipes du département
    const eqParDep = {};
    EQUIPES.forEach((e) => (eqParDep[e.departement] = (eqParDep[e.departement] || 0) + 1));
    const nbDeps = Object.keys(eqParDep).length;
    const nbBourses = nbDeps * S.boursesParDepartement;
    const clubs = {};
    d.forEach((x) => { const e = EQ[x.nom], c = e.commune; (clubs[c] ||= { ville: x.ville, eq: 0, km: 0, bourses: 0 }); clubs[c].eq++; clubs[c].km += x.km; clubs[c].bourses += S.boursesParDepartement / eqParDep[e.departement]; });
    const rows = Object.values(clubs).map((c) => {
      const rec = licClub(c.eq), bo = c.bourses * S.bourseMin, dep = c.km * S.coutKm * cats * bus;
      return { ...c, rec, bo, dep, solde: rec + bo - dep };
    }).sort((a, b) => a.solde - b.solde);
    const totRec = rows.reduce((n, r) => n + r.rec, 0), totDep = rows.reduce((n, r) => n + r.dep, 0), totBo = rows.reduce((n, r) => n + r.bo, 0);
    const licTot = 30 * cats * genres * S.joueursParEquipe;
    return `<p class="sim-lead">Ce que la licence à <b>${fcfa(S.licence)}</b> rapporterait, comparé au seul transport des matchs. Par équipe : ${S.joueursParEquipe} joueurs, 3 catégories (U13, U16, U18), garçons et filles. La Fédération garde ${S.partFederation} % (hypothèse).</p>
      <div class="sim-kpis">
        <div><b>${fmt(licTot)}</b><span>licences dans la ligue</span></div>
        <div><b>${fcfa(licTot * S.licence)}</b><span>de licences au total</span></div>
        <div><b>${fcfa(licTot * S.licence * S.partFederation / 100)}</b><span>pour la Fédération</span></div>
        <div><b>${fmt(nbBourses)} bourses OBSSU</b><span>${S.boursesParDepartement / 2} filles et ${S.boursesParDepartement / 2} garçons par département, de ${fcfa(S.bourseMin)} à ${fcfa(S.bourseMax)} : ${fcfa(nbBourses * S.bourseMin)} à ${fcfa(nbBourses * S.bourseMax)}</span></div>
        <div><b>${fcfa(totRec + totBo - totDep)}</b><span>restent aux clubs après le transport (licences + bourses au montant bas)</span></div>
      </div>
      <p class="sim-note">Avec 1 000 FCFA (licence actuelle), la ligue ne récolterait que ${fcfa(licTot * 1000)} : ${totDep > licTot * 1000 ? `même pas de quoi payer le transport (${fcfa(totDep)})` : "à peine de quoi payer le transport"}. Ce qui reste aux clubs doit couvrir le staff, les équipements et l'arbitrage.</p>
      <table class="sim-t sim-dep"><tr><th>Club (ville)</th><th>Équipes</th><th>Licences (part club)</th><th>Bourses OBSSU</th><th>Transport (${S.busPartage ? "3 bus : garçons et filles ensemble" : "6 équipes"})</th><th>Reste pour le club</th></tr>
      ${rows.map((r) => `<tr><td>${esc(r.ville)}</td><td>${r.eq}</td><td>${fcfa(r.rec)}</td><td>${r.bourses.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} · ${fcfa(r.bo)}</td><td>${fcfa(r.dep)}</td><td class="${r.solde < 0 ? "neg" : "pos"}">${fcfa(r.solde)}</td></tr>`).join("")}</table>
      <div class="sim-params"><b>Hypothèses</b> (modifiables ici pour tester)
        <label>Licence (FCFA)<input type="number" data-p="licence" value="${S.licence}" step="5000" min="0"></label>
        <label>Montant d'une bourse (FCFA)<input type="number" data-p="bourseMin" value="${S.bourseMin}" step="1000" min="0"></label>
        <label>Joueurs par équipe<input type="number" data-p="joueursParEquipe" value="${S.joueursParEquipe}" min="5" max="20"></label>
        <label>Part Fédération (%)<input type="number" data-p="partFederation" value="${S.partFederation}" min="0" max="100"></label>
        <label>Coût transport (FCFA/km)<input type="number" data-p="coutKm" value="${S.coutKm}" step="50" min="0"></label>
        <label class="sim-chk"><input type="checkbox" data-p="busPartage" ${S.busPartage ? "checked" : ""}> Garçons et filles voyagent dans le même bus</label>
      </div>`;
  }

  const VUES = { format: vFormat, calendrier: vCalendrier, classements: vClassements, playoffs: vPlayoffs, deplacements: vDeplacements, finances: vFinances };

  function render() {
    sim = simuler();
    ov.innerHTML = `<div class="sim-box">
      <header class="sim-head">
        <div><b>Tableaux de la saison simulée</b><small>30 équipes · format de la réunion du 10 décembre 2026 · scores tirés au hasard</small></div>
        <div class="sim-ctrl">
          <label>Catégorie <select id="sim-cat">${Object.keys(S.categories).map((c) => `<option ${c === etat.categorie ? "selected" : ""}>${c}</option>`).join("")}</select></label>
          <button class="map-btn primary" data-saison="${etat.categorie}" title="Fermer les tableaux et animer cette saison sur la carte">▶ Voir cette saison sur la carte</button>
          <button class="map-btn" id="sim-rerun" title="Tirer d'autres scores au hasard (le calendrier ne change pas)">🎲 Tirer d'autres scores</button>
          <button class="icon-btn" id="sim-close" aria-label="Fermer">✕</button>
        </div>
      </header>
      <nav class="sim-tabs">${ONGLETS.map(([k, l]) => `<button class="${k === onglet ? "on" : ""}" data-sim-tab="${k}">${l}</button>`).join("")}</nav>
      <div class="sim-body">${VUES[onglet]()}</div>
      <footer class="sim-foot">Résultats tirés au hasard (tirage n° ${etat.graine}) pour montrer le déroulé : ils ne prédisent rien. Les hypothèses se règlent dans <code>proposition-data.js</code> (partie <code>simulation</code>).</footer>
    </div>`;
  }
  function ouvrir() { ov.hidden = false; document.body.classList.add("sim-open"); render(); }
  function fermer() { ov.hidden = true; document.body.classList.remove("sim-open"); }

  ov.addEventListener("click", (e) => {
    if (e.target === ov || e.target.closest("#sim-close")) return fermer();
    if (e.target.closest("#sim-rerun")) { etat.graine = 1000 + Math.floor(Math.random() * 9000); return render(); }
    const t = e.target.closest("[data-sim-tab]"); if (t) { onglet = t.dataset.simTab; render(); }
  });
  ov.addEventListener("change", (e) => {
    if (e.target.id === "sim-cat") { etat.categorie = e.target.value; render(); }
    const p = e.target.dataset.p; if (p) { if (e.target.type === "checkbox") { S[p] = e.target.checked; return render(); } const v = Number(e.target.value); if (!Number.isNaN(v)) { S[p] = v; render(); } }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) fermer(); });

  // Bouton dans le panneau de la proposition (le panneau se redessine : on écoute au niveau du document)
  document.addEventListener("click", (e) => { if (e.target.closest("#prop-sim")) ouvrir(); });
  window.TSIMAP_SIM = {
    ouvrir, fermer, simuler: (cat) => simuler(cat), equipes: EQUIPES, EQ, DIVS, DIV_COUL, kmRoute, fmtDate, fmt,
    categories: () => Object.keys(S.categories), etat,
    ouvrirOnglet: (o, cat) => { if (cat) etat.categorie = cat; onglet = o || onglet; ouvrir(); },
  };
  if (location.hash === "#simulation") setTimeout(ouvrir, 400);
})();
