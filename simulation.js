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
   * Règles communes aux deux formats :
   *  - chaque rencontre = un match filles puis un match garçons, à la suite, sur le seul terrain du lieu ;
   *  - les matchs avec déplacement se jouent le SAMEDI, de 10h à 17h (4 créneaux : au plus 2 rencontres par terrain) ;
   *  - le DIMANCHE, seulement des derbies (clubs de la même ville) : les visiteurs repartent le dimanche avant midi ;
   *  - un club qui ne peut pas rentrer le samedi soir dort sur place et repart le dimanche matin ;
   *  - un club qui ne peut pas arriver à temps en partant le samedi matin part la veille.
   * Un club joue donc une rencontre par week-end. */
  const GENRES = ["Filles", "Garçons"];
  let etat = { categorie: "U13", graine: 2027, format: "A" };
  const simulerF = (cat, f) => simuler(cat || etat.categorie, f || etat.format);
  const minutesDe = (h) => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
  const hh = (t) => `${Math.floor(t / 60)}h${String(t % 60).padStart(2, "0")}`;

  function simuler(cat = etat.categorie, format = etat.format) {
    const B = format === "B", C = format === "C", FC = S.formatC || {};
    const R = rng(etat.graine + (B ? 7 : C ? 13 : 0) + Object.keys(S.categories).indexOf(cat) * 101);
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
    // Les samedis de la saison : du premier samedi de la catégorie au samedi des finales
    const finales = premierSamedi(CAT.finale[0]);
    const samedis = [];
    for (let d = premierSamedi(CAT.debut); d <= finales; d = addDays(d, 7)) samedis.push(d);
    const NFIN = B ? 4 : C ? 2 + Math.log2(FC.qualifiesParDivision || 2) + (FC.finaleSeule ? 0 : 1) : 5;   // samedis réservés aux phases finales
    const nReg = samedis.length - NFIN;
    const derby = (x, y) => EQ[x].commune === EQ[y].commune;
    const matchs = [], rencontres = [];
    let rid = 0;
    // Domicile / extérieur : équilibre des réceptions, au plus 2 rencontres par terrain et par jour
    const recus = Object.fromEntries(EQUIPES.map((e) => [e.nom, 0]));
    const charge = {};
    const cle = (commune, date) => commune + "|" + date.toDateString();
    function rencontre([x, y], sam, phase, groupe) {
      const date = derby(x, y) ? addDays(sam, 1) : sam;   // derby : le dimanche
      const libre = (t) => (charge[cle(EQ[t].commune, date)] || 0) < 2;
      let home = recus[x] < recus[y] ? x : recus[y] < recus[x] ? y : (R() < 0.5 ? x : y);
      const autre = home === x ? y : x;
      if (!libre(home) && libre(autre)) home = autre;
      recus[home]++;
      charge[cle(EQ[home].commune, date)] = (charge[cle(EQ[home].commune, date)] || 0) + 1;
      const [d, e] = home === x ? [x, y] : [y, x];
      const r = { rid: ++rid, dom: d, ext: e, date, phase, groupe, lieu: EQ[d].commune, villeLieu: EQ[d].ville, jeux: [] };
      GENRES.forEach((g) => { const m = { ...jouer(g, d, e, r.lieu), phase, groupe, date, rid: r.rid }; matchs.push(m); r.jeux.push(m); });
      rencontres.push(r);
    }
    // Aller-retour : on rejoue les rondes en inversant (le domicile s'équilibre tout seul)
    const doubler = (rs) => rs.concat(rs.map((r) => r.map(([a, b]) => [b, a])));
    let groupes, info = {};
    if (!B) {
      // FORMAT RÉUNION : division (toutes les rondes), puis conférence sur les samedis qui restent
      groupes = DIVS;
      const nDiv = Math.max(...DIVS.map((d) => rondes(d.equipes).length));
      const nConfMax = Math.max(...["Nord", "Sud"].map((cf) => { const [A2, B2] = DIVS.filter((d) => d.conference === cf); return Math.max(A2.equipes.length, B2.equipes.length); }));
      const nConf = Math.max(0, Math.min(nConfMax, nReg - nDiv, C ? (FC.journeesConference ?? 0) : 99));
      info = { nDiv, nConf, nConfMax, nReg };
      DIVS.forEach((d) => rondes(d.equipes).forEach((ronde, r) => ronde.forEach((pr) => rencontre(pr, samedis[r], "Division", d.nom))));
      ["Nord", "Sud"].forEach((cf) => {
        const [A2, B2] = DIVS.filter((d) => d.conference === cf);
        // On garde d'abord les rondes où les clubs sont les plus proches (moins de route)
        const rs = croisees(A2.equipes, B2.equipes).map((ronde) => ({ ronde, km: ronde.reduce((n, [a, b]) => n + kmRoute(EQ[a].coords, EQ[b].coords), 0) }))
          .sort((a, b) => a.km - b.km).slice(0, nConf).map((x) => x.ronde);
        rs.forEach((ronde, r) => ronde.forEach((pr) => rencontre(pr, samedis[nDiv + r], "Conférence", "Conférence " + cf)));
      });
      if (C && FC.proximiteKm) {
        // Journées de proximité : sur les samedis libres, chaque club rencontre le club le plus proche
        // de l'autre division de sa conférence (jamais deux fois le même), seulement si le trajet est court.
        const deja = new Set();
        const libres = nReg - nDiv - nConf;
        info.nProx = 0;
        for (let j = 0; j < libres; j++) {
          const paires = [];
          ["Nord", "Sud"].forEach((cf) => { const [A2, B2] = DIVS.filter((d) => d.conference === cf);
            A2.equipes.forEach((x) => B2.equipes.forEach((y) => { const km = kmRoute(EQ[x].coords, EQ[y].coords); if (km <= FC.proximiteKm && !deja.has(x + "|" + y)) paires.push([x, y, km]); })); });
          paires.sort((u, v) => u[2] - v[2]);
          const pris = new Set(); let n = 0;
          paires.forEach(([x, y]) => { if (pris.has(x) || pris.has(y)) return; pris.add(x); pris.add(y); deja.add(x + "|" + y); rencontre([x, y], samedis[nDiv + nConf + j], "Proximité", "Conférence " + EQ[x].conference); n++; });
          if (!n) break;
          info.nProx++;
        }
      }
    } else {
      // FORMAT RÉGIONAL : poules de voisins en aller-retour, puis la poule voisine de la zone
      const FB = S.formatB;
      groupes = Object.entries(FB.poules).map(([nom, noms]) => ({ nom, equipes: noms.filter((n) => EQ[n]) }));
      groupes.forEach((p) => p.equipes.forEach((n) => (EQ[n].poule = p.nom)));
      const PL = Object.fromEntries(groupes.map((p) => [p.nom, p]));
      const nPoule = Math.max(...groupes.map((p) => doubler(rondes(p.equipes)).length));
      const nInterMax = Math.max(...FB.zones.map(([, a, b]) => Math.max(PL[a].equipes.length, PL[b].equipes.length)));
      const nInter = Math.max(0, Math.min(nInterMax, nReg - nPoule));
      info = { nPoule, nInter, nInterMax, nReg };
      groupes.forEach((p) => doubler(rondes(p.equipes)).forEach((ronde, r) => ronde.forEach((pr) => rencontre(pr, samedis[r], "Poules", p.nom))));
      FB.zones.forEach(([z, a, b]) => croisees(PL[a].equipes, PL[b].equipes).slice(0, nInter)
        .forEach((ronde, r) => ronde.forEach((pr) => rencontre(pr, samedis[nPoule + r], "Inter-poules", z))));
    }

    // Classements (par genre)
    const tables = {};
    GENRES.forEach((g) => {
      const reg = matchs.filter((m) => m.genre === g && m.phase !== "Proximité");
      tables[g] = groupes.map((p) => {
        const t = Object.fromEntries(p.equipes.map((n) => [n, { nom: n, j: 0, v: 0, d: 0, pp: 0, pc: 0 }]));
        reg.forEach((m) => [[m.dom, m.sd, m.se], [m.ext, m.se, m.sd]].forEach(([n, a, c]) => { if (!t[n]) return; t[n].j++; t[n].pp += a; t[n].pc += c; if (a > c) t[n].v++; else t[n].d++; }));
        return { div: B ? { nom: p.nom } : p, lignes: Object.values(t).sort((a, b) => b.v - a.v || (b.pp - b.pc) - (a.pp - a.pc) || b.pp - a.pp) };
      });
    });
    const ajoute = (m, phase, date, extra) => { const x = { ...m, phase, date, ...extra }; matchs.push(x); return x; };
    const chez = (a, b) => a;   // la phase finale se joue chez le mieux classé (premier nommé)
    const sF = samedis.length - 1;   // samedi des finales
    const parGenre = {};
    if (C) {
      // FORMAT ALLÉGÉ : mêmes divisions, playoffs courts, finales au centre
      const q = FC.qualifiesParDivision || 2, L = FC.finalFourLieu;
      GENRES.forEach((g) => {
        const bracket = {};
        const k0 = sF - (NFIN - 1);
        ["Nord", "Sud"].forEach((cf) => {
          const [A2, B2] = tables[g].filter((t) => t.div.conference === cf).map((t) => t.lignes.slice(0, q).map((l) => l.nom));
          const tour = (paires, k, nomTour) => paires.map(([x, y]) => ajoute(jouer(g, x, y, EQ[x].commune), "Playoffs", samedis[k], { groupe: `Conférence ${cf}`, tour: nomTour }));
          let k = k0, quarts = [];
          let tete = [[A2[0], B2[1]], [B2[0], A2[1]]];
          if (q === 4) { quarts = tour([[A2[0], B2[3]], [B2[1], A2[2]], [B2[0], A2[3]], [A2[1], B2[2]]], k++, "Quart de finale"); tete = [[quarts[0].gagnant, quarts[1].gagnant], [quarts[2].gagnant, quarts[3].gagnant]]; }
          const demis = tour(tete, k++, "Demi-finale");
          const finale = tour([[demis[0].gagnant, demis[1].gagnant]], k, "Finale de conférence")[0];
          bracket[cf] = { quarts, demis, finale, champion: finale.gagnant, second: finale.perdant };
        });
        let ff;
        if (FC.finaleSeule) {
          ff = { fin: ajoute(jouer(g, bracket.Nord.champion, bracket.Sud.champion, L), "Final Four", samedis[sF], { tour: "Finale nationale" }) };
        } else {
          const d1 = ajoute(jouer(g, bracket.Nord.champion, bracket.Sud.second, L), "Final Four", samedis[sF - 1], { tour: "Demi-finale nationale" });
          const d2 = ajoute(jouer(g, bracket.Sud.champion, bracket.Nord.second, L), "Final Four", samedis[sF - 1], { tour: "Demi-finale nationale" });
          const pf = ajoute(jouer(g, d1.perdant, d2.perdant, L), "Final Four", samedis[sF], { tour: "Match pour la 3e place" });
          const fin = ajoute(jouer(g, d1.gagnant, d2.gagnant, L), "Final Four", samedis[sF], { tour: "Finale nationale" });
          ff = { d1, d2, pf, fin };
        }
        parGenre[g] = { tables: tables[g], bracket, ff, champion: ff.fin.gagnant };
      });
    } else if (!B) {
      const q = S.qualifiesParDivision;
      GENRES.forEach((g) => {
        const bracket = {};
        ["Nord", "Sud"].forEach((cf) => {
          const [A2, B2] = tables[g].filter((t) => t.div.conference === cf).map((t) => t.lignes.slice(0, q).map((l) => l.nom));
          const tour = (paires, k, nomTour) => paires.map(([x, y]) => { const d = chez(x, y); return ajoute(jouer(g, x, y, EQ[d].commune), "Playoffs", samedis[k], { groupe: `Conférence ${cf}`, tour: nomTour }); });
          const quarts = tour([[A2[0], B2[3]], [B2[1], A2[2]], [B2[0], A2[3]], [A2[1], B2[2]]], sF - 4, "Quart de finale");
          const demis = tour([[quarts[0].gagnant, quarts[1].gagnant], [quarts[2].gagnant, quarts[3].gagnant]], sF - 3, "Demi-finale");
          const finale = tour([[demis[0].gagnant, demis[1].gagnant]], sF - 2, "Finale de conférence")[0];
          bracket[cf] = { quarts, demis, finale, champion: finale.gagnant, second: finale.perdant };
        });
        const L = S.finalFourLieu;
        const d1 = ajoute(jouer(g, bracket.Nord.champion, bracket.Sud.second, L), "Final Four", samedis[sF - 1], { tour: "Demi-finale nationale" });
        const d2 = ajoute(jouer(g, bracket.Sud.champion, bracket.Nord.second, L), "Final Four", samedis[sF - 1], { tour: "Demi-finale nationale" });
        const pf = ajoute(jouer(g, d1.perdant, d2.perdant, L), "Final Four", samedis[sF], { tour: "Match pour la 3e place" });
        const fin = ajoute(jouer(g, d1.gagnant, d2.gagnant, L), "Final Four", samedis[sF], { tour: "Finale nationale" });
        parGenre[g] = { tables: tables[g], bracket, ff: { d1, d2, pf, fin }, champion: fin.gagnant };
      });
    } else {
      const FB = S.formatB;
      const rang = (g, poule, i) => tables[g].find((t) => t.div.nom === poule).lignes[i].nom;
      GENRES.forEach((g) => {
        const zones = FB.zones.map(([z, pa, pb]) => {
          const tour = (x, y, k, nomTour) => ajoute(jouer(g, x, y, EQ[x].commune), "Tournoi de zone", samedis[k], { groupe: z, tour: nomTour });
          const s1 = tour(rang(g, pa, 0), rang(g, pb, 1), sF - 3, "Demi-finale de zone");
          const s2 = tour(rang(g, pb, 0), rang(g, pa, 1), sF - 3, "Demi-finale de zone");
          // finale de zone chez le vainqueur le mieux classé (le 1er de poule s'il a gagné)
          const [x, y] = [s1.gagnant, s2.gagnant].sort((a, b) => (a === rang(g, pa, 0) || a === rang(g, pb, 0) ? -1 : 0) - (b === rang(g, pa, 0) || b === rang(g, pb, 0) ? -1 : 0));
          const finale = tour(x, y, sF - 2, "Finale de zone");
          return { nom: z, semis: [s1, s2], finale, champion: finale.gagnant };
        });
        const L = FB.finalFourLieu, z = zones.map((x) => x.champion);
        const d1 = ajoute(jouer(g, z[0], z[2], L), "Final Four", samedis[sF - 1], { tour: "Demi-finale nationale" });
        const d2 = ajoute(jouer(g, z[1], z[3], L), "Final Four", samedis[sF - 1], { tour: "Demi-finale nationale" });
        const pf = ajoute(jouer(g, d1.perdant, d2.perdant, L), "Final Four", samedis[sF], { tour: "Match pour la 3e place" });
        const fin = ajoute(jouer(g, d1.gagnant, d2.gagnant, L), "Final Four", samedis[sF], { tour: "Finale nationale" });
        parGenre[g] = { tables: tables[g], zones, ff: { d1, d2, pf, fin }, champion: fin.gagnant };
      });
    }

    /* Horaires : sur chaque terrain et chaque jour, les matchs d'une même affiche se suivent (filles puis garçons).
     * L'affiche dont le visiteur vient de plus loin joue le plus tard ; au Final Four, les 3es places passent avant les finales. */
    const slots = S.creneaux.map(minutesDe), depart = minutesDe(S.departMatin);
    const trajetDe = (m) => Math.max(...[m.dom, m.ext].map((t) => (EQ[t].commune === m.lieu ? 0 : kmRoute(EQ[t].coords, byId[m.lieu].coords))));
    let conflits = 0;
    const parLieuJour = {};
    matchs.forEach((m) => (parLieuJour[cle(m.lieu, m.date)] ||= []).push(m));
    Object.values(parLieuJour).forEach((ms) => {
      const aff = {};
      ms.forEach((m) => { m.trajet = trajetDe(m); (aff[[m.dom, m.ext, m.genre === "Filles" ? "" : ""].join("/") + "|" + (m.tour || "")] ||= []).push(m); });
      const groupesH = Object.values(aff).map((g) => g.sort((a, b) => GENRES.indexOf(a.genre) - GENRES.indexOf(b.genre)))
        .sort((a, b) => (/Finale nationale/.test(a[0].tour || "") - /Finale nationale/.test(b[0].tour || "")) || a[0].trajet - b[0].trajet);
      let next = 0;
      groupesH.forEach((g, gi) => {
        const arrivee = g[0].trajet ? depart + (g[0].trajet / S.vitesseBus) * 60 + S.margeArrivee : 0;
        const reste = groupesH.slice(gi).reduce((n, x) => n + x.length, 0);
        let k = slots.findIndex((t, i) => i >= next && t >= arrivee);
        const dernier = slots.length - reste;
        if (k === -1 || k > dernier) k = Math.max(next, dernier);
        g.forEach((m, j) => {
          const idx = k + j;
          const t = idx < slots.length ? slots[idx] : slots[slots.length - 1] + (idx - slots.length + 1) * 105;
          if (idx >= slots.length) conflits++;
          m.minute = t; m.heure = hh(t); m.veille = m.trajet > 0 && arrivee > slots[k];
        });
        next = k + g.length;
      });
    });
    matchs.sort((a, b) => a.date - b.date || a.minute - b.minute || a.lieu.localeCompare(b.lieu));
    rencontres.forEach((r) => { r.heure = r.jeux[0].heure; r.minute = r.jeux[0].minute; r.veille = r.jeux[0].veille; r.trajet = r.jeux[0].trajet; });
    return { format: B ? "B" : C ? "C" : "A", matchs, rencontres, parGenre, groupes, poules: B ? groupes : undefined, conflits, info, samedis, debut: samedis[0], fin: samedis[sF], genres: GENRES };
  }

  /* Déplacements : un aller-retour par club, par week-end et par lieu (filles et garçons ensemble).
   * Nuits : la veille s'il ne peut pas arriver à temps en partant le matin ; le samedi soir s'il ne peut pas être
   * rentré chez lui avant l'heure limite (il repart alors le dimanche matin, au plus tard à midi). */
  function deplacements(sim) {
    const depart = minutesDe(S.departMatin), limite = minutesDe(S.retourMax);
    const t = Object.fromEntries(EQUIPES.map((e) => [e.nom, { nom: e.nom, ville: e.ville, matchs: 0, ext: 0, km: 0, nuits: 0, veilles: 0, samedisSoir: 0, plusLong: 0, plusLongVers: "" }]));
    const trips = {};
    sim.matchs.forEach((m) => [m.dom, m.ext].forEach((n) => {
      t[n].matchs++;
      if (EQ[n].commune === m.lieu) return;
      const k = n + "|" + m.date.toDateString() + "|" + m.lieu;
      const tr = (trips[k] ||= { n, lieu: m.lieu, ville: m.villeLieu, debut: Infinity, fin: 0 });
      tr.debut = Math.min(tr.debut, m.minute); tr.fin = Math.max(tr.fin, m.minute + 90);
    }));
    Object.values(trips).forEach((tr) => {
      const x = t[tr.n];
      const km = kmRoute(EQ[tr.n].coords, byId[tr.lieu].coords), route = (km / S.vitesseBus) * 60;
      x.ext++; x.km += km * 2;
      if (depart + route + S.margeArrivee > tr.debut) { x.nuits++; x.veilles++; }
      if (tr.fin + 20 + route > limite) { x.nuits++; x.samedisSoir++; }
      if (km > x.plusLong) { x.plusLong = km; x.plusLongVers = tr.ville; }
    });
    return Object.values(t).sort((a, b) => b.km - a.km);
  }

  /* ---------- Interface ---------- */
  const ov = document.createElement("div");
  ov.className = "sim-overlay"; ov.hidden = true;
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Simulation de la saison");
  document.body.appendChild(ov);
  let onglet = "format", sim = null;

  const ONGLETS = [["format", "Format"], ["calendrier", "Calendrier"], ["classements", "Classements"], ["playoffs", "Playoffs et finales"], ["deplacements", "Déplacements"], ["finances", "Finances"], ["comparer", "Comparer les 3 formats"]];

  let genreVue = "Garçons";
  const genreChip = (g) => `<span class="sim-gen sim-gen-${g === "Filles" ? "f" : "g"}">${g === "Filles" ? "F" : "G"}</span>`;
  const choixGenre = () => `<div class="segmented sim-genres" role="radiogroup" aria-label="Genre">${GENRES.map((g) => `<button role="radio" aria-checked="${g === genreVue}" data-genre="${g}">${g}</button>`).join("")}</div>`;
  function badge(n) { const e = EQ[n]; return `<span class="sim-team"><i style="--c:${DIV_COUL[e.division]}"></i>${esc(n)}<small>${esc(e.ville)}</small></span>`; }
  const score = (m) => `<span class="sim-score">${m.sd} - ${m.se}</span>`;
  const ligneMatch = (m) => `<tr><td class="sim-h">${m.heure}${m.veille ? `<small title="L'équipe qui se déplace part la veille">veille</small>` : ""}</td><td class="sim-gcell">${genreChip(m.genre)}</td><td class="${m.gagnant === m.dom ? "w" : ""}">${badge(m.dom)}</td><td>${score(m)}</td><td class="${m.gagnant === m.ext ? "w" : ""}">${badge(m.ext)}</td><td class="muted">${esc(m.villeLieu)}</td></tr>`;

  const dRange = (ph) => { const ds = sim.rencontres.filter((r) => r.phase === ph).map((r) => r.date).concat(sim.matchs.filter((m) => m.phase === ph).map((m) => m.date)); if (!ds.length) return "-"; const mn = new Date(Math.min(...ds)), mx = new Date(Math.max(...ds)); return `${mn.getDate()} ${MOIS[mn.getMonth()]} au ${mx.getDate()} ${MOIS[mx.getMonth()]}`; };
  const regleWeekend = () => `
      <h4>Règles du week-end</h4>
      <p class="sim-note"><b>Samedi</b> : tous les matchs avec déplacement, de 10h à 17h, sur le seul terrain du lieu (4 créneaux : ${S.creneaux.map((h) => h.replace(":", "h")).join(", ")}). Une rencontre = <b>filles puis garçons</b> (2 créneaux), donc au plus 2 rencontres par terrain. <b>Dimanche</b> : seulement les <b>derbies</b> (clubs de la même ville, sans déplacement). Les visiteurs repartent le dimanche entre le matin et midi.</p>
      <p class="sim-note">Un club joue donc <b>une rencontre par week-end</b>. S'il ne peut pas arriver à temps en partant à ${S.departMatin.replace(":", "h")}, il part la veille ; s'il ne peut pas être rentré chez lui avant ${S.retourMax.replace(":", "h")}, il dort sur place le samedi soir et repart le dimanche matin. ${sim.conflits ? `<b>${sim.conflits} match(s) ne tiennent pas</b> dans la journée.` : "Aucun terrain n'a plus de 4 matchs dans la journée."}</p>`;

  function vFormat() {
    const nb = (ph) => sim.matchs.filter((m) => m.phase === ph).length;
    const nbR = (ph) => sim.rencontres.filter((r) => r.phase === ph).length;
    const parEquipe = (ph) => { const c = {}; sim.rencontres.filter((r) => r.phase === ph).forEach((r) => { c[r.dom] = (c[r.dom] || 0) + 1; c[r.ext] = (c[r.ext] || 0) + 1; }); const v = Object.values(c); return v.length ? (Math.min(...v) === Math.max(...v) ? `${v[0]}` : `${Math.min(...v)} à ${Math.max(...v)}`) : "0"; };
    const I = sim.info;
    return `
      <p class="sim-lead">Format décidé en réunion. Saison ${esc(etat.categorie)} du <b>${fmtDate(sim.debut)}</b> au <b>${fmtDate(sim.fin)}</b> : <b>${sim.samedis.length} week-ends</b>, filles et garçons.</p>
      ${I.nConf < I.nConfMax ? `<p class="sim-warn">⚠ Avec une seule rencontre par week-end, la saison ne contient que ${sim.samedis.length} samedis : ${I.nDiv} pour la division, 5 pour les phases finales, il en reste <b>${I.nConf} pour la conférence au lieu de ${I.nConfMax}</b>. On garde les journées de conférence où les clubs sont les plus proches.</p>` : ""}
      <div class="sim-phases">
        <div><b>Division</b><span>Chaque club affronte une fois les clubs de sa division.</span><em>${dRange("Division")} · ${nbR("Division")} rencontres, ${nb("Division")} matchs · ${parEquipe("Division")} par club</em></div>
        <div><b>Conférence</b><span>Rencontres contre l'autre division de la conférence (${I.nConf} journée${I.nConf > 1 ? "s" : ""} sur ${I.nConfMax}).</span><em>${dRange("Conférence")} · ${nbR("Conférence")} rencontres, ${nb("Conférence")} matchs · ${parEquipe("Conférence")} par club</em></div>
        <div><b>Playoffs</b><span>Les ${S.qualifiesParDivision} premiers de chaque division (filles et garçons) : quarts, demies, finale de conférence, un samedi chacun, chez le mieux classé.</span><em>${dRange("Playoffs")} · ${nb("Playoffs")} matchs</em></div>
        <div><b>Final Four</b><span>À ${esc(byId[S.finalFourLieu].nom)} (hypothèse) : demi-finales un samedi, 3es places et finales le samedi suivant.</span><em>${dRange("Final Four")} · ${nb("Final Four")} matchs</em></div>
      </div>
      ${regleWeekend()}
      <h4>Les 4 divisions</h4>
      <div class="sim-divs">${DIVS.map((d) => `<div class="sim-div" style="--c:${DIV_COUL[d.nom]}"><b>${esc(d.nom)}</b><small>${d.equipes.length} clubs (filles et garçons)</small>${d.equipes.map((n) => `<div>${esc(n)} <span class="muted">${esc(EQ[n].ville)}</span></div>`).join("")}</div>`).join("")}</div>`;
  }


  function vFormatC() {
    const nb = (ph) => sim.matchs.filter((m) => m.phase === ph).length;
    const nbR = (ph) => sim.rencontres.filter((r) => r.phase === ph).length;
    const FC = S.formatC, I = sim.info;
    const A = simulerF(etat.categorie, "A"), ba = bilan(A), bc = bilan(sim);
    const moins = (x, y) => `${Math.round((1 - x / y) * 100)} %`;
    return `
      <p class="sim-lead"><b>Format réunion allégé</b> (option 3, non décidée en réunion). On garde <b>la structure décidée</b> : 2 conférences, les mêmes 4 divisions, playoffs et Final Four. On retire seulement <b>ce qui coûte le plus</b>. Saison ${esc(etat.categorie)} du <b>${fmtDate(sim.debut)}</b> au <b>${fmtDate(sim.fin)}</b>.</p>
      <div class="sim-kpis">
        <div><b>-${moins(bc.kmTot, ba.kmTot)}</b><span>de kilomètres par rapport au format complet de la réunion (${fmt(bc.kmTot)} km au lieu de ${fmt(ba.kmTot)})</span></div>
        <div><b>${fmt(bc.nuitsTot)} nuits</b><span>au lieu de ${fmt(ba.nuitsTot)} pour la catégorie</span></div>
        <div><b>${fcfa((bc.transport + bc.heberg) / 3)}</b><span>transport + hébergement pour la catégorie, au lieu de ${fcfa((ba.transport + ba.heberg) / 3)}</span></div>
      </div>
      <h4>Ce qu'on garde, ce qu'on enlève</h4>
      <div class="sim-phases">
        <div><b>Division : gardée</b><span>Chaque club affronte une fois tous les clubs de sa division. C'est le cœur du championnat.</span><em>${dRange("Division")} · ${nbR("Division")} rencontres, ${nb("Division")} matchs</em></div>
        <div><b>Conférence : enlevée</b><span>C'est la phase la plus chère : elle envoie les clubs dans l'autre division, souvent à 300 ou 500 km (Malanville, Tanguiéta, Natitingou...). Et elle ne tenait déjà plus en entier dans les samedis.</span><em>0 journée au lieu de ${A.info.nConf}</em></div>
        <div><b>Proximité : ajoutée</b><span>Les samedis libres, chaque club peut rencontrer un voisin de l'autre division à moins de ${FC.proximiteKm} km. Hors classement : du temps de jeu presque gratuit.</span><em>${I.nProx || 0} samedi${(I.nProx || 0) > 1 ? "s" : ""} · ${nbR("Proximité")} rencontres</em></div>
        <div><b>Playoffs : raccourcis</b><span>Les ${FC.qualifiesParDivision} premiers de chaque division (au lieu de 4). Demi-finales croisées chez le 1er (1er d'une division contre 2e de l'autre), puis finale de conférence. Plus de quarts de finale.</span><em>${dRange("Playoffs")} · ${nb("Playoffs")} matchs</em></div>
        <div><b>Final Four : déplacé au centre</b><span>À ${esc(byId[FC.finalFourLieu].nom)} (hypothèse) au lieu de Cotonou : les clubs du Nord ne traversent plus tout le pays. Demi-finales un samedi, finales le samedi suivant.</span><em>${dRange("Final Four")} · ${nb("Final Four")} matchs</em></div>
      </div>
      ${regleWeekend()}
      <p class="sim-note"><b>Le prix à payer</b> : chaque club joue ${(() => { const c = {}; sim.rencontres.filter((r) => r.phase === "Division").forEach((r) => { c[r.dom] = (c[r.dom] || 0) + 1; c[r.ext] = (c[r.ext] || 0) + 1; }); const v = Object.values(c); return `${Math.min(...v)} ou ${Math.max(...v)}`; })()} matchs qui comptent, plus les matchs de proximité. On ne rencontre plus les clubs de l'autre division avant les playoffs. Tous les réglages sont dans <code>proposition-data.js</code>, partie <code>simulation.formatC</code>.</p>`;
  }

  function vFormatB() {
    const nb = (ph) => sim.matchs.filter((m) => m.phase === ph).length;
    const parClub = (ph) => { const c = {}; sim.rencontres.filter((r) => r.phase === ph).forEach((r) => { c[r.dom] = (c[r.dom] || 0) + 1; c[r.ext] = (c[r.ext] || 0) + 1; }); const v = Object.values(c); return Math.min(...v) === Math.max(...v) ? `${v[0]}` : `${Math.min(...v)} à ${Math.max(...v)}`; };
    return `
      <p class="sim-lead"><b>Format alternatif « régional »</b>, proposé pour réduire les déplacements (non décidé en réunion). Saison ${esc(etat.categorie)} du <b>${fmtDate(sim.debut)}</b> au <b>${fmtDate(sim.fin)}</b>, filles et garçons. L'idée : <b>jouer d'abord entre clubs voisins</b>, en aller-retour, et ne faire les longs trajets que pour les phases finales.</p>
      <div class="sim-phases">
        <div><b>Poules de voisins</b><span>8 poules de 3 ou 4 clubs proches. Aller-retour : chaque paire de clubs se rencontre 2 fois, une fois chez chacun.</span><em>${dRange("Poules")} · ${nb("Poules")} matchs · ${parClub("Poules")} rencontres par club</em></div>
        <div><b>Poule voisine</b><span>Deux poules voisines forment une zone : chaque club rencontre une fois les clubs de l'autre poule.</span><em>${dRange("Inter-poules")} · ${nb("Inter-poules")} matchs · ${parClub("Inter-poules")} par club</em></div>
        <div><b>Tournoi de zone</b><span>Les 2 premiers de chaque poule : demi-finales un samedi (le 1er reçoit le 2e de l'autre poule), finale le samedi suivant chez le mieux classé.</span><em>${dRange("Tournoi de zone")} · ${nb("Tournoi de zone")} matchs</em></div>
        <div><b>Final Four</b><span>Les 4 vainqueurs de zone, au centre du pays : ${esc(byId[S.formatB.finalFourLieu].nom)} (hypothèse). Demi-finales un samedi, finales le samedi suivant.</span><em>${dRange("Final Four")} · ${nb("Final Four")} matchs</em></div>
      </div>
      ${regleWeekend()}
      <h4>Les 8 poules et les 4 zones</h4>
      <div class="sim-divs">${S.formatB.zones.map(([z, pa, pb]) => `<div class="sim-div"><b>${esc(z)}</b><small>2 poules</small>${[pa, pb].map((p) => `<div><b class="sim-pl">${esc(p)}</b> : ${sim.poules.find((x) => x.nom === p).equipes.map((n) => `${esc(n)} <span class="muted">${esc(EQ[n].ville)}</span>`).join(", ")}</div>`).join("")}</div>`).join("")}</div>
      <p class="sim-note"><b>Pourquoi ça coûte moins cher</b> : jusqu'au tournoi de zone, un club ne joue que contre des clubs de sa région, donc les trajets sont courts et presque tous se font dans la journée. Les longs trajets (et les nuits) ne concernent que les qualifiés. Le calendrier tient en entier dans la saison, sans rien couper. Comparaison chiffrée : onglet <b>Comparer les 2 formats</b>.</p>`;
  }


  function vPlayoffsB() {
    const G = sim.parGenre[genreVue];
    const m = (x) => `<div class="sim-bm"><div class="${x.gagnant === x.dom ? "w" : ""}">${esc(x.dom)}<span>${x.sd}</span></div><div class="${x.gagnant === x.ext ? "w" : ""}">${esc(x.ext)}<span>${x.se}</span></div><small>${esc(x.villeLieu)} · ${fmtDate(x.date)} · ${x.heure}</small></div>`;
    const f = G.ff;
    return `${choixGenre()}
      <div class="sim-champs">${GENRES.map((g) => `<div class="sim-win"><span>Champion ${g.toLowerCase()} (simulation)</span><b>${esc(sim.parGenre[g].champion)}</b><small>${esc(EQ[sim.parGenre[g].champion].ville)}</small></div>`).join("")}</div>
      ${G.zones.map((z) => `<div class="sim-bracket"><h4>${esc(z.nom)} · tournoi de zone ${genreVue.toLowerCase()}</h4><div class="sim-cols">
        <div><div class="sim-col-t">Demi-finales</div>${z.semis.map(m).join("")}</div>
        <div><div class="sim-col-t">Finale de zone</div>${m(z.finale)}</div>
        <div><div class="sim-champ">Vainqueur : <b>${esc(z.champion)}</b>, qualifié pour le Final Four</div></div></div></div>`).join("")}
      <div class="sim-bracket sim-ff"><h4>Final Four ${genreVue.toLowerCase()} · ${esc(byId[S.formatB.finalFourLieu].nom)}</h4><div class="sim-cols">
        <div><div class="sim-col-t">Demi-finales</div>${m(f.d1)}${m(f.d2)}</div>
        <div><div class="sim-col-t">3e place et finale (samedi suivant)</div>${m(f.pf)}${m(f.fin)}</div>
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
    const nq = sim.format === "B" ? 2 : sim.format === "C" ? S.formatC.qualifiesParDivision : S.qualifiesParDivision;
    return `${choixGenre()}<p class="sim-lead">${sim.format === "B" ? `Classement ${genreVue.toLowerCase()} de chaque poule après les matchs de poule et contre la poule voisine (victoires, puis différence de points). Les 2 premiers vont au tournoi de zone.` : `Classement ${genreVue.toLowerCase()} après ${sim.format === "C" ? "la phase de division (les matchs de proximité ne comptent pas)" : "les phases de division et de conférence"} (victoires, puis différence de points). Les ${nq} premiers vont en playoffs.`}</p>
      <div class="sim-tables">${G.tables.map(({ div, lignes }) => `<div><h4 style="--c:${DIV_COUL[div.nom]}" class="sim-dh">${esc(div.nom)}</h4>
        <table class="sim-t sim-cl"><tr><th>#</th><th>Équipe</th><th>J</th><th>V</th><th>D</th><th>+/-</th></tr>
        ${lignes.map((l, i) => `<tr class="${i < nq ? "q" : ""}"><td>${i + 1}</td><td>${esc(l.nom)}<small>${esc(EQ[l.nom].ville)}</small></td><td>${l.j}</td><td>${l.v}</td><td>${l.d}</td><td>${l.pp - l.pc > 0 ? "+" : ""}${l.pp - l.pc}</td></tr>`).join("")}</table></div>`).join("")}</div>`;
  }

  function vPlayoffs() {
    const G = sim.parGenre[genreVue];
    const m = (x) => `<div class="sim-bm"><div class="${x.gagnant === x.dom ? "w" : ""}">${esc(x.dom)}<span>${x.sd}</span></div><div class="${x.gagnant === x.ext ? "w" : ""}">${esc(x.ext)}<span>${x.se}</span></div><small>${esc(x.villeLieu)} · ${fmtDate(x.date)} · ${x.heure}</small></div>`;
    const conf = (cf) => { const b = G.bracket[cf]; return `<div class="sim-bracket"><h4>Conférence ${cf} · ${genreVue}</h4><div class="sim-cols">
        ${b.quarts.length ? `<div><div class="sim-col-t">Quarts</div>${b.quarts.map(m).join("")}</div>` : ""}
        <div><div class="sim-col-t">Demies</div>${b.demis.map(m).join("")}</div>
        <div><div class="sim-col-t">Finale</div>${m(b.finale)}<div class="sim-champ">Champion ${cf} : <b>${esc(b.champion)}</b></div></div></div></div>`; };
    const f = G.ff;
    return `${choixGenre()}
      <div class="sim-champs">${GENRES.map((g) => `<div class="sim-win"><span>Champion ${g.toLowerCase()} (simulation)</span><b>${esc(sim.parGenre[g].champion)}</b><small>${esc(EQ[sim.parGenre[g].champion].ville)}</small></div>`).join("")}</div>
      ${conf("Nord")}${conf("Sud")}
      <div class="sim-bracket sim-ff"><h4>Final Four ${genreVue.toLowerCase()} · ${esc(byId[sim.format === "C" ? S.formatC.finalFourLieu : S.finalFourLieu].nom)}</h4><div class="sim-cols">
        <div><div class="sim-col-t">Demi-finales</div>${m(f.d1)}${m(f.d2)}</div>
        <div><div class="sim-col-t">3e place et finale (samedi suivant)</div>${m(f.pf)}${m(f.fin)}</div>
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
    return `<p class="sim-lead">Pour une catégorie, sur toute la saison. Les filles et les garçons d'un club voyagent ensemble : un déplacement = un aller-retour du club, avec ${S.busParDeplacement} véhicule${S.busParDeplacement > 1 ? "s" : ""} (distance route estimée, ${S.vitesseBus} km/h, ${fmt(S.coutKm)} FCFA/km par véhicule, ${fmt(S.nuitClub)} FCFA par nuit et par club : hypothèses).</p>
      <div class="sim-kpis">
        <div><b>${fmt(B.kmTot)} km</b><span>parcourus par les 30 clubs</span></div>
        <div><b>${fmt(B.kmNord)} km</b><span>en moyenne par club du Nord</span></div>
        <div><b>${fmt(B.kmSud)} km</b><span>en moyenne par club du Sud</span></div>
        <div><b>${fmt(B.nuitsTot)} nuits</b><span>d'hébergement : départ la veille, ou nuit du samedi quand le club ne peut pas rentrer le soir même</span></div>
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
    const F = [["A", "Format réunion"], ["C", "Réunion allégé"], ["B", "Format régional"]];
    const sims = F.map(([f]) => simulerF(etat.categorie, f)), bs = sims.map(bilan);
    const parClub = (sm) => { const c = {}; sm.rencontres.filter((r) => r.phase !== "Proximité").forEach((r) => { c[r.dom] = (c[r.dom] || 0) + 1; c[r.ext] = (c[r.ext] || 0) + 1; }); const v = Object.values(c); const lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? `${lo}` : `${lo} à ${hi}`; };
    const we = (sm) => new Set(sm.matchs.map((m) => { const x = new Date(m.date); if (x.getDay() === 0) x.setDate(x.getDate() - 1); return x.toDateString(); })).size;
    const veille = (sm) => new Set(sm.matchs.filter((m) => m.veille).map((m) => m.lieu + m.date.toDateString() + m.dom + m.ext)).size;
    const ec = (x, y, inv) => { if (!y || x === y) return ""; const p = Math.round(((x - y) / Math.abs(y)) * 100); const bon = inv ? x > y : x < y; return ` <small class="${bon ? "pos" : "neg"}">(${p > 0 ? "+" : ""}${p} %)</small>`; };
    const ligne = (k, f, opt = {}) => [k, ...sims.map((sm, i) => { const v = f(sm, bs[i]); return opt.num ? opt.num(v) + (i ? ec(v, f(sims[0], bs[0]), opt.inv) : "") : v; })];
    const entier = (sm) => sm.format === "A" ? (sm.info.nConf < sm.info.nConfMax ? `Non : conférence ${sm.info.nConf} journées sur ${sm.info.nConfMax}` : "Oui") : sm.format === "C" ? "Oui (sans conférence)" : (sm.info.nInter < sm.info.nInterMax ? "Non" : "Oui");
    const L = [
      ligne("Matchs qui comptent par club (saison régulière)", (sm) => parClub(sm)),
      ligne("Matchs au total (filles + garçons)", (sm) => sm.matchs.length, { num: fmt, inv: true }),
      ligne("Week-ends de compétition", (sm) => we(sm)),
      ligne("Calendrier joué en entier", entier),
      ligne("Km parcourus (30 clubs)", (sm, b) => b.kmTot, { num: fmt }),
      ligne("Km moyens par club du Nord", (sm, b) => b.kmNord, { num: fmt }),
      ligne("Km moyens par club du Sud", (sm, b) => b.kmSud, { num: fmt }),
      ligne("Club qui roule le plus", (sm, b) => `${esc(b.max.ville)} : ${fmt(b.max.km)} km`),
      ligne("Affiches avec départ la veille", (sm) => veille(sm)),
      ligne("Nuits d'hébergement (1 catégorie)", (sm, b) => b.nuitsTot, { num: fmt }),
      ligne("Transport (3 catégories)", (sm, b) => b.transport, { num: fcfa }),
      ligne("Hébergement (3 catégories)", (sm, b) => b.heberg, { num: fcfa }),
      ["<b>Reste aux clubs</b>", ...bs.map((b) => `<b class="${b.solde < 0 ? "neg" : "pos"}">${fcfa(b.solde)}</b>`)],
      ligne("Villes dans le rouge", (sm, b) => `${b.rouges} / ${b.villes}`),
    ];
    const [a, c, b] = bs;
    return `<p class="sim-lead">Les trois formats pour la catégorie ${esc(etat.categorie)}, avec les mêmes hypothèses (licence ${fcfa(S.licence)}, ${fmt(S.coutKm)} FCFA/km, ${fmt(S.nuitClub)} FCFA par nuit) et les mêmes règles : déplacements le samedi, derbies le dimanche, une rencontre par club et par week-end. Entre parenthèses : l'écart avec le format de la réunion.</p>
      <table class="sim-t sim-cmp"><tr><th></th>${F.map(([, l]) => `<th>${l}</th>`).join("")}</tr>
      ${L.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</table>
      <div class="sim-note"><b>En résumé</b>
        <ul>
          <li><b>Format réunion</b> : le plus de matchs contre des clubs différents, mais il ne tient pas en entier (conférence coupée) et c'est le plus cher.</li>
          <li><b>Réunion allégé</b> : <b>la même structure</b> (divisions, playoffs, Final Four), sans la phase de conférence, avec des playoffs courts et un Final Four au centre. Environ <b>${Math.round((1 - c.kmTot / a.kmTot) * 100)} % de route en moins</b> : c'est l'option la moins chère des trois. En échange, moins de matchs qui comptent.</li>
          <li><b>Format régional</b> : une autre organisation (poules de voisins en aller-retour). Plus de matchs que l'allégé, coût intermédiaire, mais ce n'est plus le format de la réunion.</li>
        </ul></div>`;
  }

  const VUES = { format: () => (sim.format === "B" ? vFormatB() : sim.format === "C" ? vFormatC() : vFormat()), calendrier: vCalendrier, classements: vClassements, playoffs: () => (sim.format === "B" ? vPlayoffsB() : vPlayoffs()), deplacements: vDeplacements, finances: vFinances, comparer: vComparer };

  function render() {
    sim = simulerF();
    ov.innerHTML = `<div class="sim-box">
      <header class="sim-head">
        <div><b>Tableaux de la saison simulée</b><small>30 clubs, filles et garçons · un seul terrain par lieu · scores tirés au hasard</small></div>
        <div class="segmented sim-formats" role="radiogroup" aria-label="Format">
          <button role="radio" aria-checked="${etat.format === "A"}" data-format="A" title="Format décidé en réunion : divisions, conférences, playoffs, Final Four">Format réunion</button>
          <button role="radio" aria-checked="${etat.format === "C"}" data-format="C" title="Le format de la réunion, allégé pour coûter beaucoup moins">Réunion allégé</button>
          <button role="radio" aria-checked="${etat.format === "B"}" data-format="B" title="Format alternatif pour réduire les coûts : poules de clubs voisins, puis phases finales">Format régional (alternatif)</button>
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
