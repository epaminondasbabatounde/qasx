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

  /* ---------- Simulation ----------
   * Chaque rencontre se joue en FILLES puis en GARÇONS, l'un après l'autre, sur le seul terrain du lieu.
   * Un terrain a 4 créneaux par jour (10h-17h) : il accueille donc au plus 2 rencontres par jour.
   * Les deux équipes d'un club voyagent ensemble (même trajet, même jour). */
  const GENRES = ["Filles", "Garçons"];
  let etat = { categorie: "U13", graine: 2027, format: "A" };
  const simulerF = (cat, f) => ((f || etat.format) === "B" ? simulerB(cat) : simuler(cat));

  function simuler(cat = etat.categorie) {
    const R = rng(etat.graine + Object.keys(S.categories).indexOf(cat) * 101);
    const force = Object.fromEntries(GENRES.map((g) => [g, Object.fromEntries(EQUIPES.map((e) => [e.nom, 0.82 + R() * 0.36]))]));
    const bruit = () => (R() + R() + R() - 1.5) * 9;
    function jouer(genre, dom, ext, lieu) {
      const base = genre === "Filles" ? 44 : 52;
      let a, b;
      do {
        a = Math.max(14, Math.round(base * force[genre][dom] + 2.5 + bruit()));
        b = Math.max(14, Math.round(base * force[genre][ext] + bruit()));
      } while (a === b);
      const L = lieu || EQ[dom].commune;
      return { genre, dom, ext, sd: a, se: b, gagnant: a > b ? dom : ext, perdant: a > b ? ext : dom, lieu: L, villeLieu: byId[L].nom };
    }
    const CAT = S.categories[cat];
    const d0 = new Date(CAT.debut + "T12:00:00");
    // Mois 0 : à partir de la date de début ; mois suivants : à partir du premier samedi du mois
    const samediMois = (n, k) => addDays(n === 0 ? premierSamedi(CAT.debut) : premierSamedi(new Date(d0.getFullYear(), d0.getMonth() + n, 1, 12).toISOString().slice(0, 10)), 7 * k);
    const w1 = samediMois(0, 0);
    const matchs = [];          // tous les matchs (filles et garçons)
    const rencontres = [];      // saison régulière : une rencontre = 2 matchs
    let rid = 0;

    // Domicile / extérieur : équilibre des réceptions, sans dépasser 2 rencontres par terrain et par jour
    const recus = Object.fromEntries(EQUIPES.map((e) => [e.nom, 0]));
    const charge = {};
    const cle = (commune, date) => commune + "|" + date.toDateString();
    const oriente = ([x, y], date) => {
      const libre = (t) => (charge[cle(EQ[t].commune, date)] || 0) < 2;
      let home = recus[x] < recus[y] ? x : recus[y] < recus[x] ? y : (R() < 0.5 ? x : y);
      const autre = home === x ? y : x;
      if (!libre(home) && libre(autre)) home = autre;
      recus[home]++;
      charge[cle(EQ[home].commune, date)] = (charge[cle(EQ[home].commune, date)] || 0) + 1;
      return home === x ? [x, y] : [y, x];
    };
    function rencontre(pr, date, phase, groupe) {
      const [x, y] = oriente(pr, date);
      const r = { rid: ++rid, dom: x, ext: y, date, phase, groupe, lieu: EQ[x].commune, villeLieu: EQ[x].ville, jeux: [] };
      GENRES.forEach((g) => { const m = { ...jouer(g, x, y), phase, groupe, date, rid: r.rid }; matchs.push(m); r.jeux.push(m); });
      rencontres.push(r);
    }
    // Mois 1 : division (2 rondes par week-end : samedi et dimanche)
    DIVS.forEach((d) => rondes(d.equipes).forEach((ronde, r) => {
      const date = addDays(samediMois(0, Math.floor(r / 2)), r % 2);
      ronde.forEach((pr) => rencontre(pr, date, "Division", d.nom));
    }));
    // Mois 2 : conférence
    ["Nord", "Sud"].forEach((cf) => {
      const [A, B] = DIVS.filter((d) => d.conference === cf);
      croisees(A.equipes, B.equipes).forEach((ronde, r) => {
        const date = addDays(samediMois(1, Math.floor(r / 2)), r % 2);
        ronde.forEach((pr) => rencontre(pr, date, "Conférence", "Conférence " + cf));
      });
    });

    // Classements, playoffs et Final Four : séparés pour les filles et les garçons
    const q = S.qualifiesParDivision;
    const ffDate = premierSamedi(CAT.finale[0]);
    const parGenre = {};
    GENRES.forEach((g) => {
      const reg = matchs.filter((m) => m.genre === g);
      const classement = (noms) => {
        const t = Object.fromEntries(noms.map((n) => [n, { nom: n, j: 0, v: 0, d: 0, pp: 0, pc: 0 }]));
        reg.forEach((m) => [[m.dom, m.sd, m.se], [m.ext, m.se, m.sd]].forEach(([n, p, c]) => {
          if (!t[n]) return; t[n].j++; t[n].pp += p; t[n].pc += c; if (p > c) t[n].v++; else t[n].d++;
        }));
        return Object.values(t).sort((a, b) => b.v - a.v || (b.pp - b.pc) - (a.pp - a.pc) || b.pp - a.pp);
      };
      const tables = DIVS.map((d) => ({ div: d, lignes: classement(d.equipes) }));
      const ajoute = (m, phase, date, extra) => { const x = { ...m, phase, date, ...extra }; matchs.push(x); return x; };
      const bracket = {};
      ["Nord", "Sud"].forEach((cf) => {
        const [A, B] = tables.filter((t) => t.div.conference === cf).map((t) => t.lignes.slice(0, q).map((l) => l.nom));
        const tour = (paires, k, nomTour) => paires.map(([x, y]) => ajoute(jouer(g, x, y), "Playoffs", samediMois(2, k), { groupe: `Conférence ${cf}`, tour: nomTour }));
        const quarts = tour([[A[0], B[3]], [B[1], A[2]], [B[0], A[3]], [A[1], B[2]]], 1, "Quart de finale");
        const demis = tour([[quarts[0].gagnant, quarts[1].gagnant], [quarts[2].gagnant, quarts[3].gagnant]], 2, "Demi-finale");
        const finale = tour([[demis[0].gagnant, demis[1].gagnant]], 3, "Finale de conférence")[0];
        bracket[cf] = { quarts, demis, finale, champion: finale.gagnant, second: finale.perdant };
      });
      const lieu = S.finalFourLieu;
      const d1 = ajoute(jouer(g, bracket.Nord.champion, bracket.Sud.second, lieu), "Final Four", ffDate, { tour: "Demi-finale nationale" });
      const d2 = ajoute(jouer(g, bracket.Sud.champion, bracket.Nord.second, lieu), "Final Four", ffDate, { tour: "Demi-finale nationale" });
      const pf = ajoute(jouer(g, d1.perdant, d2.perdant, lieu), "Final Four", addDays(ffDate, 1), { tour: "Match pour la 3e place" });
      const fin = ajoute(jouer(g, d1.gagnant, d2.gagnant, lieu), "Final Four", addDays(ffDate, 1), { tour: "Finale nationale" });
      parGenre[g] = { tables, bracket, ff: { d1, d2, pf, fin }, champion: fin.gagnant };
    });

    /* Horaires (10h-17h, un seul terrain) : à chaque lieu et chaque jour, les matchs d'une même affiche
     * (filles puis garçons) se suivent ; l'affiche dont l'équipe vient de plus loin joue le plus tard.
     * Si elle ne peut pas arriver à temps en partant le matin, elle part la veille. */
    const minutes = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
    const slots = S.creneaux.map(minutes), depart = minutes(S.departMatin);
    const hh = (t) => `${Math.floor(t / 60)}h${String(t % 60).padStart(2, "0")}`;
    const trajetDe = (m) => Math.max(...[m.dom, m.ext].map((t) => (EQ[t].commune === m.lieu ? 0 : kmRoute(EQ[t].coords, byId[m.lieu].coords))));
    let conflits = 0;
    const parLieuJour = {};
    matchs.filter((m) => m.phase !== "Final Four").forEach((m) => (parLieuJour[cle(m.lieu, m.date)] ||= []).push(m));
    Object.values(parLieuJour).forEach((ms) => {
      const affiches = {};
      ms.forEach((m) => { m.trajet = trajetDe(m); (affiches[[m.dom, m.ext].join("/")] ||= []).push(m); });
      const groupes = Object.values(affiches).map((g) => g.sort((a, b) => GENRES.indexOf(a.genre) - GENRES.indexOf(b.genre)))
        .sort((a, b) => a[0].trajet - b[0].trajet);
      let next = 0;
      const total = ms.length;
      groupes.forEach((g, gi) => {
        const arrivee = g[0].trajet ? depart + (g[0].trajet / S.vitesseBus) * 60 + S.margeArrivee : 0;
        const reste = groupes.slice(gi).reduce((n, x) => n + x.length, 0);
        let k = slots.findIndex((t, i) => i >= next && t >= arrivee);
        const dernier = slots.length - reste;          // dernier départ possible pour que tout tienne
        if (k === -1 || k > dernier) k = Math.max(next, dernier);
        g.forEach((m, j) => {
          const idx = k + j;
          const t = idx < slots.length ? slots[idx] : slots[slots.length - 1] + (idx - slots.length + 1) * 105;
          if (idx >= slots.length) conflits++;
          m.minute = t; m.heure = hh(t);
          m.veille = m.trajet > 0 && arrivee > slots[k];
        });
        next = k + g.length;
      });
      if (total > slots.length) conflits += 0; // compté ci-dessus
    });
    // Final Four (un seul terrain à Cotonou) : samedi les 4 demi-finales, dimanche les 3e places puis les finales
    const ffj = (k, m, sur) => { m.minute = slots[k]; m.heure = hh(slots[k]); m.trajet = trajetDe(m); m.veille = !sur && m.trajet > 0; m.surPlace = sur; };
    ffj(0, parGenre.Filles.ff.d1, false); ffj(1, parGenre["Garçons"].ff.d1, false);
    ffj(2, parGenre.Filles.ff.d2, false); ffj(3, parGenre["Garçons"].ff.d2, false);
    ffj(0, parGenre.Filles.ff.pf, true); ffj(1, parGenre["Garçons"].ff.pf, true);
    ffj(2, parGenre.Filles.ff.fin, true); ffj(3, parGenre["Garçons"].ff.fin, true);

    matchs.sort((a, b) => a.date - b.date || a.minute - b.minute || a.lieu.localeCompare(b.lieu));
    rencontres.forEach((r) => { r.heure = r.jeux[0].heure; r.minute = r.jeux[0].minute; r.veille = r.jeux[0].veille; r.trajet = r.jeux[0].trajet; });
    return { format: "A", matchs, rencontres, parGenre, conflits, debut: w1, fin: addDays(ffDate, 1), genres: GENRES };
  }

  /* Déplacements : un club se déplace une fois par week-end et par lieu, filles et garçons ensemble (aller-retour).
   * Nuits : une nuit s'il joue le samedi et le dimanche au même endroit (plateau, Final Four),
   * plus une nuit s'il ne peut pas arriver à temps en partant le matin (départ la veille). */
  function deplacements(sim) {
    const minutes = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
    const depart = minutes(S.departMatin);
    const t = Object.fromEntries(EQUIPES.map((e) => [e.nom, { nom: e.nom, ville: e.ville, matchs: 0, ext: 0, km: 0, nuits: 0, plusLong: 0, plusLongVers: "" }]));
    const trips = {};
    sim.matchs.forEach((m) => [m.dom, m.ext].forEach((n) => {
      t[n].matchs++;
      if (EQ[n].commune === m.lieu) return;
      const sam = new Date(m.date); if (sam.getDay() === 0) sam.setDate(sam.getDate() - 1);
      const k = n + "|" + sam.toDateString() + "|" + m.lieu;
      const tr = (trips[k] ||= { n, lieu: m.lieu, ville: m.villeLieu, jours: new Set(), premier: null });
      tr.jours.add(m.date.getDay());
      if (!tr.premier || m.date < tr.premier.date || (+m.date === +tr.premier.date && m.minute < tr.premier.minute)) tr.premier = m;
    }));
    Object.values(trips).forEach((tr) => {
      const x = t[tr.n];
      const km = kmRoute(EQ[tr.n].coords, byId[tr.lieu].coords);
      x.ext++; x.km += km * 2;
      // Plateau sur 2 jours : une nuit sur place, sauf si rentrer dormir à la maison coûte moins cher (clubs proches)
      if (tr.jours.size > 1) { if (km * 2 * S.coutKm * S.busParDeplacement < S.nuitClub) { x.km += km * 2; x.ext++; } else x.nuits++; }
      if (depart + (km / S.vitesseBus) * 60 + S.margeArrivee > tr.premier.minute) x.nuits++;
      if (km > x.plusLong) { x.plusLong = km; x.plusLongVers = tr.ville; }
    });
    return Object.values(t).sort((a, b) => b.km - a.km);
  }

  /* ---------- FORMAT B : plateaux régionaux ----------
   * Septembre : 3 plateaux de poule (chaque paire de clubs se rencontre 2 fois).
   * Octobre : 2 week-ends inter-poules dans la zone (chaque club rencontre une fois les clubs de la poule voisine).
   * Novembre : tournoi de zone sur un week-end (les 2 premiers de chaque poule : demies le samedi, finale le dimanche).
   * Décembre : Final Four au centre du pays avec les 4 vainqueurs de zone. */
  function simulerB(cat = etat.categorie) {
    const B = S.formatB;
    const R = rng(etat.graine + 7 + Object.keys(S.categories).indexOf(cat) * 101);
    const force = Object.fromEntries(GENRES.map((g) => [g, Object.fromEntries(EQUIPES.map((e) => [e.nom, 0.82 + R() * 0.36]))]));
    const bruit = () => (R() + R() + R() - 1.5) * 9;
    function jouer(genre, dom, ext, lieu) {
      const base = genre === "Filles" ? 44 : 52;
      let a, b;
      do {
        a = Math.max(14, Math.round(base * force[genre][dom] + (EQ[dom].commune === lieu ? 2.5 : 0) + bruit()));
        b = Math.max(14, Math.round(base * force[genre][ext] + (EQ[ext].commune === lieu ? 2.5 : 0) + bruit()));
      } while (a === b);
      return { genre, dom, ext, sd: a, se: b, gagnant: a > b ? dom : ext, perdant: a > b ? ext : dom, lieu, villeLieu: byId[lieu].nom };
    }
    const CAT = S.categories[cat];
    const d0 = new Date(CAT.debut + "T12:00:00");
    const samediMois = (n, k) => addDays(n === 0 ? premierSamedi(CAT.debut) : premierSamedi(new Date(d0.getFullYear(), d0.getMonth() + n, 1, 12).toISOString().slice(0, 10)), 7 * k);
    const km = (a, b) => kmRoute(EQ[a].coords, EQ[b].coords);
    // Club hôte : celui qui fait rouler le moins les autres
    const central = (noms) => noms.slice().sort((a, b) => noms.reduce((n, x) => n + km(a, x), 0) - noms.reduce((n, x) => n + km(b, x), 0));
    const poules = Object.entries(B.poules).map(([nom, noms]) => ({ nom, equipes: noms.filter((n) => EQ[n]) }));
    const PL = Object.fromEntries(poules.map((p) => [p.nom, p]));
    poules.forEach((p) => p.equipes.forEach((n) => (EQ[n].poule = p.nom)));
    const matchs = [], rencontres = [];
    let rid = 0;
    // Un seul terrain par ville : deux plateaux ne peuvent pas avoir lieu dans la même ville le même week-end
    const occupe = new Set();
    const choisirHote = (candidats, date) => {
      const libre = candidats.find((n) => !occupe.has(EQ[n].commune + "|" + date.toDateString())) || candidats[0];
      occupe.add(EQ[libre].commune + "|" + date.toDateString());
      return libre;
    };
    function rencontre(x, y, hote, date, phase, groupe, plateau) {
      const lieu = EQ[hote].commune;
      const [d, e] = EQ[y].commune === lieu && EQ[x].commune !== lieu ? [y, x] : [x, y];
      const r = { rid: ++rid, dom: d, ext: e, date, phase, groupe, plateau, lieu, villeLieu: byId[lieu].nom, jeux: [] };
      GENRES.forEach((g) => { const m = { ...jouer(g, d, e, lieu), phase, groupe, plateau, date, rid: r.rid }; matchs.push(m); r.jeux.push(m); });
      rencontres.push(r);
    }
    // Septembre : 3 plateaux par poule
    const MOTIFS = {
      4: [[[[0, 1], [2, 3]], [[0, 2], [1, 3]]], [[[0, 3], [1, 2]], [[0, 1], [2, 3]]], [[[0, 2], [1, 3]], [[0, 3], [1, 2]]]],
      3: [[[[0, 1]], [[0, 2]]], [[[1, 2]], [[0, 1]]], [[[0, 2]], [[1, 2]]]],
    };
    poules.forEach((p) => {
      const ordre = central(p.equipes);
      MOTIFS[p.equipes.length].forEach(([sam, dim], k) => {
        const date = samediMois(0, k);
        const hote = choisirHote([...ordre.slice(k % ordre.length), ...ordre.slice(0, k % ordre.length)], date), nomPl = `${p.nom}, plateau ${k + 1}`;
        sam.forEach(([i, j]) => rencontre(p.equipes[i], p.equipes[j], hote, date, "Poules", p.nom, nomPl));
        dim.forEach(([i, j]) => rencontre(p.equipes[i], p.equipes[j], hote, addDays(date, 1), "Poules", p.nom, nomPl));
      });
    });
    // Octobre : inter-poules, par demi-poules (2 week-ends)
    const moities = (noms) => [noms.slice(0, 2), noms.slice(2)].filter((x) => x.length);
    function sousPlateau(X, Y, date, zone) {
      if (!X.length || !Y.length) return;
      const hote = choisirHote(central([...X, ...Y]), date), nomPl = `${zone}, plateau ${X.concat(Y).map((n) => EQ[n].ville).filter((v, i, a) => a.indexOf(v) === i).join(" / ")}`;
      let sam, dim;
      if (X.length === 2 && Y.length === 2) { sam = [[X[0], Y[0]], [X[1], Y[1]]]; dim = [[X[0], Y[1]], [X[1], Y[0]]]; }
      else if (X.length === 2) { sam = [[X[0], Y[0]]]; dim = [[X[1], Y[0]]]; }
      else if (Y.length === 2) { sam = [[X[0], Y[0]]]; dim = [[X[0], Y[1]]]; }
      else { sam = [[X[0], Y[0]]]; dim = []; }
      sam.forEach(([a, b]) => rencontre(a, b, hote, date, "Inter-poules", zone, nomPl));
      dim.forEach(([a, b]) => rencontre(a, b, hote, addDays(date, 1), "Inter-poules", zone, nomPl));
    }
    B.zones.forEach(([zone, pa, pb]) => {
      const [X1, X2] = moities(PL[pa].equipes), [Y1, Y2] = moities(PL[pb].equipes);
      sousPlateau(X1, Y1, samediMois(1, 0), zone); sousPlateau(X2 || [], Y2 || [], samediMois(1, 0), zone);
      sousPlateau(X1, Y2 || [], samediMois(1, 1), zone); sousPlateau(X2 || [], Y1, samediMois(1, 1), zone);
    });

    // Classements de poule (poules + inter-poules), tournois de zone et Final Four : par genre
    const parGenre = {};
    const tz = samediMois(2, 1), ffDate = premierSamedi(CAT.finale[0]);
    const tables0 = {};
    GENRES.forEach((g) => {
      const reg = matchs.filter((m) => m.genre === g);
      tables0[g] = poules.map((p) => {
        const t = Object.fromEntries(p.equipes.map((n) => [n, { nom: n, j: 0, v: 0, d: 0, pp: 0, pc: 0 }]));
        reg.forEach((m) => [[m.dom, m.sd, m.se], [m.ext, m.se, m.sd]].forEach(([n, a, c]) => { if (!t[n]) return; t[n].j++; t[n].pp += a; t[n].pc += c; if (a > c) t[n].v++; else t[n].d++; }));
        return { div: { nom: p.nom }, lignes: Object.values(t).sort((a, b) => b.v - a.v || (b.pp - b.pc) - (a.pp - a.pc) || b.pp - a.pp) };
      });
    });
    const rang = (g, poule, i) => tables0[g].find((t) => t.div.nom === poule).lignes[i].nom;
    const ajoute = (m, phase, date, extra) => { const x = { ...m, phase, date, ...extra }; matchs.push(x); return x; };
    const zones = {};
    GENRES.forEach((g) => (zones[g] = []));
    B.zones.forEach(([zone, pa, pb]) => {
      // Un seul lieu par zone pour les filles et les garçons : le plus central parmi tous les qualifiés
      const qual = [...new Set(GENRES.flatMap((g) => [rang(g, pa, 0), rang(g, pa, 1), rang(g, pb, 0), rang(g, pb, 1)]))];
      const hote = central(qual)[0], lieu = EQ[hote].commune;
      GENRES.forEach((g) => {
        const s1 = ajoute(jouer(g, rang(g, pa, 0), rang(g, pb, 1), lieu), "Tournoi de zone", tz, { groupe: zone, tour: "Demi-finale de zone" });
        const s2 = ajoute(jouer(g, rang(g, pb, 0), rang(g, pa, 1), lieu), "Tournoi de zone", tz, { groupe: zone, tour: "Demi-finale de zone" });
        const pf = ajoute(jouer(g, s1.perdant, s2.perdant, lieu), "Tournoi de zone", addDays(tz, 1), { groupe: zone, tour: "3e place de zone" });
        const fin = ajoute(jouer(g, s1.gagnant, s2.gagnant, lieu), "Tournoi de zone", addDays(tz, 1), { groupe: zone, tour: "Finale de zone" });
        zones[g].push({ nom: zone, semis: [s1, s2], pf, finale: fin, champion: fin.gagnant });
      });
    });
    const lieuFF = B.finalFourLieu;
    GENRES.forEach((g) => {
      const z = zones[g].map((x) => x.champion);
      const d1 = ajoute(jouer(g, z[0], z[2], lieuFF), "Final Four", ffDate, { tour: "Demi-finale nationale" });
      const d2 = ajoute(jouer(g, z[1], z[3], lieuFF), "Final Four", ffDate, { tour: "Demi-finale nationale" });
      const pf = ajoute(jouer(g, d1.perdant, d2.perdant, lieuFF), "Final Four", addDays(ffDate, 1), { tour: "Match pour la 3e place" });
      const fin = ajoute(jouer(g, d1.gagnant, d2.gagnant, lieuFF), "Final Four", addDays(ffDate, 1), { tour: "Finale nationale" });
      parGenre[g] = { tables: tables0[g], zones: zones[g], ff: { d1, d2, pf, fin }, champion: fin.gagnant };
    });

    // Horaires : 4 créneaux par terrain et par jour ; le samedi, l'affiche dont un club vient de plus loin joue le plus tard ;
    // le dimanche, les clubs sont sur place depuis la veille.
    const minutes = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
    const slots = S.creneaux.map(minutes), depart = minutes(S.departMatin);
    const hh = (t) => `${Math.floor(t / 60)}h${String(t % 60).padStart(2, "0")}`;
    const trajetDe = (m) => Math.max(...[m.dom, m.ext].map((t) => (EQ[t].commune === m.lieu ? 0 : kmRoute(EQ[t].coords, byId[m.lieu].coords))));
    let conflits = 0;
    const parLieuJour = {};
    matchs.forEach((m) => (parLieuJour[m.lieu + "|" + m.date.toDateString()] ||= []).push(m));
    const veilleSam = new Set();
    Object.values(parLieuJour).sort((a, b) => a[0].date - b[0].date).forEach((ms) => {
      const dim = ms[0].date.getDay() === 0;
      const affiches = {};
      ms.forEach((m) => { m.trajet = trajetDe(m); (affiches[[m.dom, m.ext].join("/")] ||= []).push(m); });
      const groupes = Object.values(affiches).map((g) => g.sort((a, b) => GENRES.indexOf(a.genre) - GENRES.indexOf(b.genre)));
      // Finales le dimanche après-midi, 3es places le matin
      groupes.sort((a, b) => dim ? (/(Finale)/.test(a[0].tour || "") - /(Finale)/.test(b[0].tour || "")) || a[0].trajet - b[0].trajet : a[0].trajet - b[0].trajet);
      let next = 0;
      groupes.forEach((g, gi) => {
        const surPlace = dim && [g[0].dom, g[0].ext].every((t) => EQ[t].commune === g[0].lieu || veilleSam.has(t + "|" + g[0].lieu + "|" + addDays(g[0].date, -1).toDateString()));
        const arrivee = surPlace || !g[0].trajet ? 0 : depart + (g[0].trajet / S.vitesseBus) * 60 + S.margeArrivee;
        const reste = groupes.slice(gi).reduce((n, x) => n + x.length, 0);
        let k = slots.findIndex((t, i) => i >= next && t >= arrivee);
        const dernier = slots.length - reste;
        if (k === -1 || k > dernier) k = Math.max(next, dernier);
        g.forEach((m, j) => {
          const idx = k + j;
          const t = idx < slots.length ? slots[idx] : slots[slots.length - 1] + (idx - slots.length + 1) * 105;
          if (idx >= slots.length) conflits++;
          m.minute = t; m.heure = hh(t); m.surPlace = surPlace; m.veille = !surPlace && m.trajet > 0 && arrivee > slots[k];
          if (!dim) [m.dom, m.ext].forEach((x) => veilleSam.add(x + "|" + m.lieu + "|" + m.date.toDateString()));
        });
        next = k + g.length;
      });
    });
    matchs.sort((a, b) => a.date - b.date || a.minute - b.minute || a.lieu.localeCompare(b.lieu));
    rencontres.forEach((r) => { r.heure = r.jeux[0].heure; r.minute = r.jeux[0].minute; r.veille = r.jeux[0].veille; r.trajet = r.jeux[0].trajet; r.surPlace = r.jeux[0].surPlace; });
    return { format: "B", matchs, rencontres, parGenre, poules, conflits, debut: samediMois(0, 0), fin: addDays(ffDate, 1), genres: GENRES };
  }

  /* ---------- Interface ---------- */
  const ov = document.createElement("div");
  ov.className = "sim-overlay"; ov.hidden = true;
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Simulation de la saison");
  document.body.appendChild(ov);
  let onglet = "format", sim = null;

  const ONGLETS = [["format", "Format"], ["calendrier", "Calendrier"], ["classements", "Classements"], ["playoffs", "Playoffs et finales"], ["deplacements", "Déplacements"], ["finances", "Finances"], ["comparer", "Comparer les 2 formats"]];

  let genreVue = "Garçons";
  const genreChip = (g) => `<span class="sim-gen sim-gen-${g === "Filles" ? "f" : "g"}">${g === "Filles" ? "F" : "G"}</span>`;
  const choixGenre = () => `<div class="segmented sim-genres" role="radiogroup" aria-label="Genre">${GENRES.map((g) => `<button role="radio" aria-checked="${g === genreVue}" data-genre="${g}">${g}</button>`).join("")}</div>`;
  function badge(n) { const e = EQ[n]; return `<span class="sim-team"><i style="--c:${DIV_COUL[e.division]}"></i>${esc(n)}<small>${esc(e.ville)}</small></span>`; }
  const score = (m) => `<span class="sim-score">${m.sd} - ${m.se}</span>`;
  const ligneMatch = (m) => `<tr><td class="sim-h">${m.heure}${m.veille ? `<small title="L'équipe qui se déplace part la veille">veille</small>` : ""}</td><td class="sim-gcell">${genreChip(m.genre)}</td><td class="${m.gagnant === m.dom ? "w" : ""}">${badge(m.dom)}</td><td>${score(m)}</td><td class="${m.gagnant === m.ext ? "w" : ""}">${badge(m.ext)}</td><td class="muted">${esc(m.villeLieu)}</td></tr>`;

  function vFormat() {
    const nb = (ph) => sim.matchs.filter((m) => m.phase === ph).length;
    const nbR = (ph) => sim.rencontres.filter((r) => r.phase === ph).length;
    const parEquipe = (ph) => { const c = {}; sim.rencontres.filter((r) => r.phase === ph).forEach((r) => { c[r.dom] = (c[r.dom] || 0) + 1; c[r.ext] = (c[r.ext] || 0) + 1; }); const v = Object.values(c); return `${Math.min(...v)} à ${Math.max(...v)}`; };
    const veille = sim.matchs.filter((m) => m.veille && m.phase !== "Final Four" && m.genre === "Filles").length;
    const cat = S.categories[etat.categorie];
    return `
      <p class="sim-lead">Saison ${esc(etat.categorie)} du <b>${fmtDate(sim.debut)}</b> au <b>${fmtDate(sim.fin)}</b>, <b>filles et garçons</b>, matchs le samedi et le dimanche de 10h à 17h. Chaque rencontre entre deux clubs comprend <b>un match filles puis un match garçons</b>, à la suite, sur le même terrain.</p>
      <div class="sim-phases">
        <div><b>Mois 1 · Division</b><span>Chaque club affronte une fois les clubs de sa division.</span><em>${nbR("Division")} rencontres, ${nb("Division")} matchs · ${parEquipe("Division")} rencontres par club</em></div>
        <div><b>Mois 2 · Conférence</b><span>Chaque club affronte une fois les clubs de l'autre division de sa conférence.</span><em>${nbR("Conférence")} rencontres, ${nb("Conférence")} matchs · ${parEquipe("Conférence")} rencontres par club</em></div>
        <div><b>Mois 3 · Playoffs</b><span>Les ${S.qualifiesParDivision} premiers de chaque division, chez les filles et chez les garçons : quarts croisés, demies, finale de conférence.</span><em>${nb("Playoffs")} matchs (filles et garçons)</em></div>
        <div><b>Mois 4 · Final Four</b><span>À ${esc(byId[S.finalFourLieu].nom)} (lieu : hypothèse), dans la période du ${fmtDate(new Date(cat.finale[0] + "T12:00:00"))} au ${fmtDate(new Date(cat.finale[1] + "T12:00:00"))}. Samedi : 4 demi-finales ; dimanche : 3es places puis finales.</span><em>${nb("Final Four")} matchs</em></div>
      </div>
      <h4>Un seul terrain par lieu</h4>
      <p class="sim-note">Chaque lieu n'a <b>qu'un terrain</b> et <b>4 créneaux par jour</b> : ${S.creneaux.map((h) => h.replace(":", "h")).join(", ")} (1h30 de match et 15 min de battement, fin à 17h). Une rencontre (filles puis garçons) occupe 2 créneaux : un terrain accueille donc <b>au plus 2 rencontres par jour</b>. Le calendrier en tient compte : ${sim.conflits ? `<b>${sim.conflits} match(s) ne tiennent pas</b> dans la journée` : "<b>aucun terrain n'a plus de 4 matchs dans la journée</b>"}.</p>
      <p class="sim-note">Les filles et les garçons d'un club voyagent ensemble. L'affiche dont le club visiteur vient de plus loin joue le plus tard. Si, en partant à ${S.departMatin.replace(":", "h")}, il ne peut pas arriver ${S.margeArrivee} min avant le premier match, il <b>part la veille</b> : <b>${veille} rencontres sur ${sim.rencontres.length}</b> en saison régulière, surtout au Nord.</p>
      <h4>Les 4 divisions</h4>
      <div class="sim-divs">${DIVS.map((d) => `<div class="sim-div" style="--c:${DIV_COUL[d.nom]}"><b>${esc(d.nom)}</b><small>${d.equipes.length} clubs (filles et garçons)</small>${d.equipes.map((n) => `<div>${esc(n)} <span class="muted">${esc(EQ[n].ville)}</span></div>`).join("")}</div>`).join("")}</div>
      <p class="sim-note">Au Nord, les Collines sont partagées : Savalou rejoint le Nord-Ouest, Dassa et Savè le Nord-Est. Au Sud, Abomey-Calavi rejoint le Sud-Ouest pour équilibrer (8 et 7 clubs). Les divisions se modifient dans <code>proposition-data.js</code>.</p>`;
  }

  function vFormatB() {
    const nb = (ph) => sim.matchs.filter((m) => m.phase === ph).length;
    const parClub = (ph) => { const c = {}; sim.rencontres.filter((r) => r.phase === ph).forEach((r) => { c[r.dom] = (c[r.dom] || 0) + 1; c[r.ext] = (c[r.ext] || 0) + 1; }); const v = Object.values(c); return `${Math.min(...v)} à ${Math.max(...v)}`; };
    const pl = (ph) => new Set(sim.rencontres.filter((r) => r.phase === ph).map((r) => r.plateau)).size;
    const cat = S.categories[etat.categorie];
    return `
      <p class="sim-lead"><b>Format alternatif</b>, proposé pour réduire les déplacements (non décidé en réunion). Saison ${esc(etat.categorie)} du <b>${fmtDate(sim.debut)}</b> au <b>${fmtDate(sim.fin)}</b>, filles et garçons, le week-end de 10h à 17h, un seul terrain par lieu. L'idée : <b>les clubs voisins se retrouvent au même endroit pour tout le week-end</b> (un « plateau »), au lieu de faire un trajet pour chaque match.</p>
      <div class="sim-phases">
        <div><b>Septembre · Poules</b><span>8 poules de clubs voisins (3 ou 4). 3 plateaux : chaque week-end, la poule se retrouve chez l'un de ses clubs, 2 rencontres le samedi et 2 le dimanche. Chaque paire de clubs se rencontre 2 fois.</span><em>${pl("Poules")} plateaux, ${nb("Poules")} matchs · ${parClub("Poules")} rencontres par club</em></div>
        <div><b>Octobre · Inter-poules</b><span>Deux poules voisines forment une zone. En 2 week-ends de plateaux, chaque club rencontre une fois les clubs de la poule voisine.</span><em>${pl("Inter-poules")} plateaux, ${nb("Inter-poules")} matchs · ${parClub("Inter-poules")} rencontres par club</em></div>
        <div><b>Novembre · Tournoi de zone</b><span>Les 2 premiers de chaque poule (filles et garçons) se retrouvent sur un week-end chez le club le plus central : demies le samedi, finale le dimanche.</span><em>${nb("Tournoi de zone")} matchs, 4 zones</em></div>
        <div><b>Décembre · Final Four</b><span>Les 4 vainqueurs de zone, au centre du pays : ${esc(byId[S.formatB.finalFourLieu].nom)} (hypothèse), entre le ${fmtDate(new Date(cat.finale[0] + "T12:00:00"))} et le ${fmtDate(new Date(cat.finale[1] + "T12:00:00"))}.</span><em>${nb("Final Four")} matchs</em></div>
      </div>
      <h4>Les 8 poules et les 4 zones</h4>
      <div class="sim-divs">${S.formatB.zones.map(([z, pa, pb]) => `<div class="sim-div"><b>${esc(z)}</b><small>2 poules</small>${[pa, pb].map((p) => `<div><b class="sim-pl">${esc(p)}</b> : ${sim.poules.find((x) => x.nom === p).equipes.map((n) => `${esc(n)} <span class="muted">${esc(EQ[n].ville)}</span>`).join(", ")}</div>`).join("")}</div>`).join("")}</div>
      <h4>Pourquoi ça coûte moins cher</h4>
      <p class="sim-note">Un club fait <b>un seul trajet par week-end</b> pour jouer 2 rencontres, et ses trajets restent <b>dans sa région</b> jusqu'en novembre. En échange, il faut payer une nuit sur place quand le plateau dure 2 jours, et le club hôte reçoit 4 matchs dans la journée sur son terrain. ${sim.conflits ? `<b>${sim.conflits} match(s) ne tiennent pas</b> dans la journée.` : "Aucun terrain n'a plus de 4 matchs dans la journée."} Comparaison chiffrée avec le format de la réunion : onglet <b>Comparer les 2 formats</b>.</p>`;
  }

  function vPlayoffsB() {
    const G = sim.parGenre[genreVue];
    const m = (x) => `<div class="sim-bm"><div class="${x.gagnant === x.dom ? "w" : ""}">${esc(x.dom)}<span>${x.sd}</span></div><div class="${x.gagnant === x.ext ? "w" : ""}">${esc(x.ext)}<span>${x.se}</span></div><small>${esc(x.villeLieu)} · ${fmtDate(x.date)} · ${x.heure}</small></div>`;
    const f = G.ff;
    return `${choixGenre()}
      <div class="sim-champs">${GENRES.map((g) => `<div class="sim-win"><span>Champion ${g.toLowerCase()} (simulation)</span><b>${esc(sim.parGenre[g].champion)}</b><small>${esc(EQ[sim.parGenre[g].champion].ville)}</small></div>`).join("")}</div>
      ${G.zones.map((z) => `<div class="sim-bracket"><h4>${esc(z.nom)} · tournoi de zone ${genreVue.toLowerCase()} · ${esc(z.finale.villeLieu)}</h4><div class="sim-cols">
        <div><div class="sim-col-t">Demi-finales (samedi)</div>${z.semis.map(m).join("")}</div>
        <div><div class="sim-col-t">3e place et finale (dimanche)</div>${m(z.pf)}${m(z.finale)}</div>
        <div><div class="sim-champ">Vainqueur : <b>${esc(z.champion)}</b>, qualifié pour le Final Four</div></div></div></div>`).join("")}
      <div class="sim-bracket sim-ff"><h4>Final Four ${genreVue.toLowerCase()} · ${esc(byId[S.formatB.finalFourLieu].nom)}</h4><div class="sim-cols">
        <div><div class="sim-col-t">Demi-finales (samedi)</div>${m(f.d1)}${m(f.d2)}</div>
        <div><div class="sim-col-t">3e place et finale (dimanche)</div>${m(f.pf)}${m(f.fin)}</div>
        <div class="sim-win"><span>Champion ${genreVue.toLowerCase()}</span><b>${esc(f.fin.gagnant)}</b><small>${esc(EQ[f.fin.gagnant].ville)}</small></div></div></div>`;
  }

  function vCalendrier() {
    const parDate = {};
    sim.matchs.forEach((m) => (parDate[m.date.toDateString()] ||= { date: m.date, ms: [] }).ms.push(m));
    let mois = "";
    return `<p class="sim-lead">Tous les matchs, jour par jour. ${genreChip("Filles")} filles, ${genreChip("Garçons")} garçons. Sur chaque terrain, la rencontre se joue filles puis garçons.</p>` + Object.values(parDate).map(({ date, ms }) => {
      const ph = ms[0].phase;
      const m = `${MOIS[date.getMonth()]} ${date.getFullYear()}`;
      const titreMois = m !== mois ? `<h4 class="sim-mois">${m}</h4>` : ""; mois = m;
      const groupes = {};
      ms.forEach((x) => (groupes[x.tour || x.groupe] ||= []).push(x));
      Object.values(groupes).forEach((xs) => xs.sort((a, b) => a.lieu.localeCompare(b.lieu) || a.minute - b.minute));
      return `${titreMois}<details class="sim-jour" ${ph === "Final Four" ? "open" : ""}><summary><b>${fmtDate(date)}</b><span class="sim-ph sim-ph-${ph.replace(/\s/g, "")}">${ph}</span><span class="muted">${ms.length} matchs</span></summary>
        ${Object.entries(groupes).map(([g, xs]) => `<div class="sim-g">${esc(g)}</div><table class="sim-t">${xs.map(ligneMatch).join("")}</table>`).join("")}</details>`;
    }).join("");
  }

  function vClassements() {
    const G = sim.parGenre[genreVue];
    return `${choixGenre()}<p class="sim-lead">${sim.format === "B" ? `Classement ${genreVue.toLowerCase()} de chaque poule après les plateaux de poule et les inter-poules (victoires, puis différence de points). Les 2 premiers vont au tournoi de zone.` : `Classement ${genreVue.toLowerCase()} après les phases de division et de conférence (victoires, puis différence de points). Les ${S.qualifiesParDivision} premiers vont en playoffs.`}</p>
      <div class="sim-tables">${G.tables.map(({ div, lignes }) => `<div><h4 style="--c:${DIV_COUL[div.nom]}" class="sim-dh">${esc(div.nom)}</h4>
        <table class="sim-t sim-cl"><tr><th>#</th><th>Équipe</th><th>J</th><th>V</th><th>D</th><th>+/-</th></tr>
        ${lignes.map((l, i) => `<tr class="${i < (sim.format === "B" ? 2 : S.qualifiesParDivision) ? "q" : ""}"><td>${i + 1}</td><td>${esc(l.nom)}<small>${esc(EQ[l.nom].ville)}</small></td><td>${l.j}</td><td>${l.v}</td><td>${l.d}</td><td>${l.pp - l.pc > 0 ? "+" : ""}${l.pp - l.pc}</td></tr>`).join("")}</table></div>`).join("")}</div>`;
  }

  function vPlayoffs() {
    const G = sim.parGenre[genreVue];
    const m = (x) => `<div class="sim-bm"><div class="${x.gagnant === x.dom ? "w" : ""}">${esc(x.dom)}<span>${x.sd}</span></div><div class="${x.gagnant === x.ext ? "w" : ""}">${esc(x.ext)}<span>${x.se}</span></div><small>${esc(x.villeLieu)} · ${fmtDate(x.date)} · ${x.heure}</small></div>`;
    const conf = (cf) => { const b = G.bracket[cf]; return `<div class="sim-bracket"><h4>Conférence ${cf} · ${genreVue}</h4><div class="sim-cols">
        <div><div class="sim-col-t">Quarts</div>${b.quarts.map(m).join("")}</div>
        <div><div class="sim-col-t">Demies</div>${b.demis.map(m).join("")}</div>
        <div><div class="sim-col-t">Finale</div>${m(b.finale)}<div class="sim-champ">Champion ${cf} : <b>${esc(b.champion)}</b></div></div></div></div>`; };
    const f = G.ff;
    return `${choixGenre()}
      <div class="sim-champs">${GENRES.map((g) => `<div class="sim-win"><span>Champion ${g.toLowerCase()} (simulation)</span><b>${esc(sim.parGenre[g].champion)}</b><small>${esc(EQ[sim.parGenre[g].champion].ville)}</small></div>`).join("")}</div>
      ${conf("Nord")}${conf("Sud")}
      <div class="sim-bracket sim-ff"><h4>Final Four ${genreVue.toLowerCase()} · ${esc(byId[S.finalFourLieu].nom)}</h4><div class="sim-cols">
        <div><div class="sim-col-t">Demi-finales (samedi)</div>${m(f.d1)}${m(f.d2)}</div>
        <div><div class="sim-col-t">3e place et finale (dimanche)</div>${m(f.pf)}${m(f.fin)}</div>
        <div class="sim-win"><span>Champion ${genreVue.toLowerCase()}</span><b>${esc(f.fin.gagnant)}</b><small>${esc(EQ[f.fin.gagnant].ville)}</small></div></div></div>`;
  }

  /* Bilan financier d'une saison simulée (3 catégories : la catégorie affichée sert de modèle) */
  function bilan(sm) {
    const d = deplacements(sm);
    const cats = 3, genres = 2, bus = S.busParDeplacement;
    const licClub = (nEq) => nEq * cats * genres * S.joueursParEquipe * S.licence * (1 - S.partFederation / 100);
    // Bourses OBSSU : des enfants, donc des nombres entiers, réparties à tour de rôle entre les clubs du département
    const parDep = {};
    EQUIPES.forEach((e) => (parDep[e.departement] ||= []).push(e.nom));
    const bourses = Object.fromEntries(EQUIPES.map((e) => [e.nom, { f: 0, g: 0 }]));
    const parG = S.boursesParDepartement / 2;
    Object.values(parDep).forEach((noms) => {
      let k = 0;
      for (let i = 0; i < parG; i++) bourses[noms[k++ % noms.length]].f++;
      for (let i = 0; i < parG; i++) bourses[noms[k++ % noms.length]].g++;
    });
    const nbBourses = Object.keys(parDep).length * S.boursesParDepartement;
    const clubs = {};
    d.forEach((x) => { const e = EQ[x.nom], c = e.commune; (clubs[c] ||= { ville: x.ville, eq: 0, km: 0, nuits: 0, bf: 0, bg: 0 }); clubs[c].eq++; clubs[c].km += x.km; clubs[c].nuits += x.nuits; clubs[c].bf += bourses[x.nom].f; clubs[c].bg += bourses[x.nom].g; });
    const rows = Object.values(clubs).map((c) => {
      const rec = licClub(c.eq), bo = (c.bf + c.bg) * S.bourseMin;
      const transport = c.km * S.coutKm * bus * cats, heberg = c.nuits * S.nuitClub * cats;
      return { ...c, bourses: c.bf + c.bg, rec, bo, transport, heberg, dep: transport + heberg, solde: rec + bo - transport - heberg };
    }).sort((a, b) => a.solde - b.solde);
    const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
    const kmTot = d.reduce((n, x) => n + x.km, 0), nuitsTot = d.reduce((n, x) => n + x.nuits, 0);
    const moy = (cf) => { const a = d.filter((x) => EQ[x.nom].conference === cf); return a.reduce((n, x) => n + x.km, 0) / a.length; };
    return { d, rows, nbBourses, licTot: 30 * cats * genres * S.joueursParEquipe, rec: sum("rec"), bo: sum("bo"), transport: sum("transport"), heberg: sum("heberg"), solde: sum("solde"),
      kmTot, nuitsTot, kmNord: moy("Nord"), kmSud: moy("Sud"), max: d[0], rouges: rows.filter((r) => r.solde < 0).length, villes: rows.length };
  }

  function vDeplacements() {
    const B = bilan(sim), d = B.d, max = B.max;
    const veille = new Set(sim.matchs.filter((m) => m.veille && !m.surPlace).map((m) => m.lieu + m.date.toDateString() + m.dom + m.ext)).size;
    return `<p class="sim-lead">Pour une catégorie, sur toute la saison. Les filles et les garçons d'un club voyagent ensemble : un déplacement = un aller-retour du club${sim.format === "B" ? " pour tout le week-end du plateau" : ""}, avec ${S.busParDeplacement} véhicule${S.busParDeplacement > 1 ? "s" : ""} (distance route estimée, ${S.vitesseBus} km/h, ${fmt(S.coutKm)} FCFA/km par véhicule, ${fmt(S.nuitClub)} FCFA par nuit et par club : hypothèses).</p>
      <div class="sim-kpis">
        <div><b>${fmt(B.kmTot)} km</b><span>parcourus par les 30 clubs</span></div>
        <div><b>${fmt(B.kmNord)} km</b><span>en moyenne par club du Nord</span></div>
        <div><b>${fmt(B.kmSud)} km</b><span>en moyenne par club du Sud</span></div>
        <div><b>${fmt(B.nuitsTot)} nuits</b><span>d'hébergement (plateaux sur 2 jours quand le club est loin, départs la veille) ; les clubs proches rentrent dormir chez eux</span></div>
        <div><b>${fcfa(B.transport / 3 + B.heberg / 3)}</b><span>transport + hébergement pour la catégorie</span></div>
        <div><b>${veille} affiches</b><span>où un club doit partir la veille</span></div>
      </div>
      <p class="sim-note">Le club qui roule le plus : <b>${esc(max.nom)}</b> (${esc(max.ville)}), ${fmt(max.km)} km, soit environ ${heures(max.km)} de route sur la saison.</p>
      <table class="sim-t sim-dep"><tr><th>Club</th><th>Matchs (F + G)</th><th>Déplacements</th><th>Km (A/R)</th><th>Temps de route</th><th>Nuits</th><th>Trajet le plus long</th><th>Coût (transport + nuits)</th></tr>
      ${d.map((x) => `<tr><td>${badge(x.nom)}</td><td>${x.matchs}</td><td>${x.ext}</td><td>${fmt(x.km)}</td><td>${heures(x.km)}</td><td>${x.nuits}</td><td>${x.plusLong ? `${fmt(x.plusLong)} km vers ${esc(x.plusLongVers)}` : "-"}</td><td>${fcfa(x.km * S.coutKm * S.busParDeplacement + x.nuits * S.nuitClub)}</td></tr>`).join("")}</table>`;
  }

  function vFinances() {
    const B = bilan(sim), bus = S.busParDeplacement;
    return `<p class="sim-lead">Ce que la licence à <b>${fcfa(S.licence)}</b> et les bourses rapporteraient, comparé au transport et à l'hébergement. Par club : 3 catégories (U13, U16, U18), une équipe filles et une équipe garçons de ${S.joueursParEquipe} joueurs chacune, qui voyagent ensemble (${bus} véhicule${bus > 1 ? "s" : ""} par déplacement). La Fédération garde ${S.partFederation} % (hypothèse).</p>
      <div class="sim-kpis">
        <div><b>${fmt(B.licTot)}</b><span>licences dans la ligue, ${fcfa(B.licTot * S.licence)} dont ${fcfa(B.licTot * S.licence * S.partFederation / 100)} pour la Fédération</span></div>
        <div><b>${fmt(B.nbBourses)} bourses OBSSU</b><span>${S.boursesParDepartement / 2} filles et ${S.boursesParDepartement / 2} garçons par département, de ${fcfa(S.bourseMin)} à ${fcfa(S.bourseMax)}</span></div>
        <div><b>${fcfa(B.transport)}</b><span>de transport (3 catégories)</span></div>
        <div><b>${fcfa(B.heberg)}</b><span>d'hébergement (3 catégories)</span></div>
        <div><b>${fcfa(B.solde)}</b><span>restent aux clubs (licences + bourses au montant bas − transport − hébergement)</span></div>
      </div>
      <p class="sim-note">Les bourses vont à des enfants : chaque département a ${S.boursesParDepartement / 2} bourses filles et ${S.boursesParDepartement / 2} garçons, réparties en nombres entiers entre ses clubs, à tour de rôle (hypothèse : en réalité, la bourse suit l'enfant vers le club qu'il rejoint). Ce qui reste aux clubs doit encore couvrir le staff, les équipements et l'arbitrage.</p>
      <table class="sim-t sim-dep"><tr><th>Club (ville)</th><th>Clubs</th><th>Licences (part club)</th><th>Bourses OBSSU (nombre = montant)</th><th>Transport</th><th>Hébergement</th><th>Reste pour le club</th></tr>
      ${B.rows.map((r) => `<tr><td>${esc(r.ville)}</td><td>${r.eq}</td><td>${fcfa(r.rec)}</td><td>${r.bourses} bourse${r.bourses > 1 ? "s" : ""} (${r.bf} F, ${r.bg} G) = ${fcfa(r.bo)}</td><td>${fcfa(r.transport)}</td><td>${fcfa(r.heberg)}</td><td class="${r.solde < 0 ? "neg" : "pos"}">${fcfa(r.solde)}</td></tr>`).join("")}</table>
      <div class="sim-params"><b>Hypothèses</b> (modifiables ici pour tester)
        <label>Licence (FCFA)<input type="number" data-p="licence" value="${S.licence}" step="5000" min="0"></label>
        <label>Montant d'une bourse (FCFA)<input type="number" data-p="bourseMin" value="${S.bourseMin}" step="1000" min="0"></label>
        <label>Joueurs par équipe<input type="number" data-p="joueursParEquipe" value="${S.joueursParEquipe}" min="5" max="20"></label>
        <label>Part Fédération (%)<input type="number" data-p="partFederation" value="${S.partFederation}" min="0" max="100"></label>
        <label>Coût par véhicule (FCFA/km)<input type="number" data-p="coutKm" value="${S.coutKm}" step="50" min="0"></label>
        <label>Véhicules par déplacement<input type="number" data-p="busParDeplacement" value="${S.busParDeplacement}" min="1" max="3"></label>
        <label>Nuit par club (FCFA)<input type="number" data-p="nuitClub" value="${S.nuitClub}" step="10000" min="0"></label>
      </div>`;
  }

  /* Comparaison des deux formats pour la catégorie affichée */
  function vComparer() {
    const A = simulerF(etat.categorie, "A"), Bs = simulerF(etat.categorie, "B");
    const a = bilan(A), b = bilan(Bs);
    const reg = (sm) => sm.rencontres.length;
    const parClub = (sm) => { const c = {}; sm.rencontres.forEach((r) => { c[r.dom] = (c[r.dom] || 0) + 1; c[r.ext] = (c[r.ext] || 0) + 1; }); const v = Object.values(c); const lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? `${lo}` : `${lo} à ${hi}`; };
    const we = (sm) => new Set(sm.matchs.map((m) => { const x = new Date(m.date); if (x.getDay() === 0) x.setDate(x.getDate() - 1); return x.toDateString(); })).size;
    const veille = (sm) => new Set(sm.matchs.filter((m) => m.veille && !m.surPlace).map((m) => m.lieu + m.date.toDateString() + m.dom + m.ext)).size;
    const ecart = (x, y, inv) => { const p = y ? Math.round(((x - y) / Math.abs(y)) * 100) : 0; const bon = inv ? x > y : x < y; return `<span class="${bon ? "pos" : "neg"}">${p > 0 ? "+" : ""}${p} %</span>`; };
    const L = [
      ["Matchs de saison régulière par équipe", `${parClub(A)}`, `${parClub(Bs)}`, ""],
      ["Matchs au total (filles + garçons)", fmt(A.matchs.length), fmt(Bs.matchs.length), ecart(Bs.matchs.length, A.matchs.length, true)],
      ["Week-ends de compétition", we(A), we(Bs), ""],
      ["Km parcourus (30 clubs)", fmt(a.kmTot), fmt(b.kmTot), ecart(b.kmTot, a.kmTot)],
      ["Km moyens par club du Nord", fmt(a.kmNord), fmt(b.kmNord), ecart(b.kmNord, a.kmNord)],
      ["Km moyens par club du Sud", fmt(a.kmSud), fmt(b.kmSud), ecart(b.kmSud, a.kmSud)],
      ["Club qui roule le plus", `${esc(a.max.ville)} : ${fmt(a.max.km)} km`, `${esc(b.max.ville)} : ${fmt(b.max.km)} km`, ecart(b.max.km, a.max.km)],
      ["Affiches avec départ la veille", veille(A), veille(Bs), ""],
      ["Nuits d'hébergement (1 catégorie)", fmt(a.nuitsTot), fmt(b.nuitsTot), ""],
      ["Transport (3 catégories)", fcfa(a.transport), fcfa(b.transport), ecart(b.transport, a.transport)],
      ["Hébergement (3 catégories)", fcfa(a.heberg), fcfa(b.heberg), ""],
      ["<b>Reste aux clubs</b>", `<b class="${a.solde < 0 ? "neg" : "pos"}">${fcfa(a.solde)}</b>`, `<b class="${b.solde < 0 ? "neg" : "pos"}">${fcfa(b.solde)}</b>`, ""],
      ["Villes dans le rouge", `${a.rouges} / ${a.villes}`, `${b.rouges} / ${b.villes}`, ""],
    ];
    return `<p class="sim-lead">Les deux formats pour la catégorie ${esc(etat.categorie)}, avec les mêmes hypothèses (licence ${fcfa(S.licence)}, ${fmt(S.coutKm)} FCFA/km, ${fmt(S.nuitClub)} FCFA par nuit). <b>Format réunion</b> : divisions et conférences, chaque match chez un des deux clubs. <b>Format plateaux</b> (alternatif) : poules de clubs voisins qui se retrouvent au même endroit pour tout le week-end.</p>
      <table class="sim-t sim-cmp"><tr><th></th><th>Format réunion</th><th>Format plateaux</th><th>Écart</th></tr>
      ${L.map(([k, x, y, e]) => `<tr><td>${k}</td><td>${x}</td><td>${y}</td><td>${e}</td></tr>`).join("")}</table>
      <div class="sim-note"><b>Ce que change le format plateaux</b>
        <ul>
          <li>Un club fait <b>un seul trajet par week-end</b> et joue 2 rencontres (samedi et dimanche) au même endroit, au lieu de 2 trajets.</li>
          <li>Les poules regroupent des <b>clubs voisins</b> : les longs trajets Nord-Sud disparaissent jusqu'au tournoi de zone et au Final Four, placé au centre du pays (Dassa-Zoumè, hypothèse).</li>
          <li>La saison occupe <b>moins de week-ends</b> : plus de temps pour l'école et l'entraînement.</li>
          <li>En échange : <b>moins de matchs</b> contre des clubs éloignés, des nuits d'hébergement à payer, et des clubs hôtes qui doivent recevoir 4 matchs dans la journée.</li>
        </ul></div>`;
  }

  const VUES = { format: () => (sim.format === "B" ? vFormatB() : vFormat()), calendrier: vCalendrier, classements: vClassements, playoffs: () => (sim.format === "B" ? vPlayoffsB() : vPlayoffs()), deplacements: vDeplacements, finances: vFinances, comparer: vComparer };

  function render() {
    sim = simulerF();
    ov.innerHTML = `<div class="sim-box">
      <header class="sim-head">
        <div><b>Tableaux de la saison simulée</b><small>30 clubs, filles et garçons · un seul terrain par lieu · scores tirés au hasard</small></div>
        <div class="segmented sim-formats" role="radiogroup" aria-label="Format">
          <button role="radio" aria-checked="${etat.format === "A"}" data-format="A" title="Format décidé en réunion : divisions, conférences, playoffs, Final Four">Format réunion</button>
          <button role="radio" aria-checked="${etat.format === "B"}" data-format="B" title="Format alternatif pour réduire les coûts : poules de clubs voisins en plateaux">Format plateaux (alternatif)</button>
        </div>
        <div class="sim-ctrl">
          <label>Catégorie <select id="sim-cat">${Object.keys(S.categories).map((c) => `<option ${c === etat.categorie ? "selected" : ""}>${c}</option>`).join("")}</select></label>
          <button class="map-btn primary" data-saison="${etat.categorie}" data-fmt="${etat.format}" title="Fermer les tableaux et animer cette saison sur la carte">▶ Voir cette saison sur la carte</button>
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
    const g = e.target.closest("[data-genre]"); if (g) { genreVue = g.dataset.genre; render(); }
    const f = e.target.closest("[data-format]"); if (f) { etat.format = f.dataset.format; render(); }
  });
  ov.addEventListener("change", (e) => {
    if (e.target.id === "sim-cat") { etat.categorie = e.target.value; render(); }
    const p = e.target.dataset.p; if (p) { if (e.target.type === "checkbox") { S[p] = e.target.checked; return render(); } const v = Number(e.target.value); if (!Number.isNaN(v)) { S[p] = v; render(); } }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) fermer(); });

  // Bouton dans le panneau de la proposition (le panneau se redessine : on écoute au niveau du document)
  document.addEventListener("click", (e) => {
    if (e.target.closest("#prop-sim")) { etat.format = "A"; onglet = "format"; ouvrir(); }
    if (e.target.closest("#prop-cmp")) { etat.format = "B"; onglet = "comparer"; ouvrir(); }
  });
  window.TSIMAP_SIM = {
    ouvrir, fermer, simuler: (cat, f) => simulerF(cat, f), bilan: (x) => bilan(x), equipes: EQUIPES, EQ, DIVS, DIV_COUL, kmRoute, fmtDate, fmt,
    categories: () => Object.keys(S.categories), etat, deplacements: (x) => deplacements(x), GENRES,
    ouvrirOnglet: (o, cat, fmt) => { if (cat) etat.categorie = cat; if (fmt) etat.format = fmt; onglet = o || onglet; ouvrir(); },
  };
  if (location.hash === "#simulation") setTimeout(ouvrir, 400);
})();
