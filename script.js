/* Carte des classes sportives de basket et des associations — Bénin
 * Basée sur TSIMAP (Leaflet + OpenStreetMap, sans clé API). Données : data.js (généré depuis l'Excel). */
(function () {
  "use strict";

  const VILLES = window.TSIMAP_VILLES;            // communes ayant au moins une classe sportive ou une association
  const DIVISIONS = window.TSIMAP_DIVISIONS;      // départements
  const GROUPES = window.TSIMAP_GROUPES_FBBB;     // groupe FBBB -> départements
  const SANS_DONNEE = window.TSIMAP_SANS_DONNEE || {};
  const NON_LOC = window.TSIMAP_ASSOC_NON_LOCALISEES || {};
  const RECO_MANUELLES = window.TSIMAP_RECO_MANUELLES || [];
  const COULEUR = Object.fromEntries(DIVISIONS.map((d) => [d.nom, d.couleur]));
  const DEP = Object.fromEntries(DIVISIONS.map((d) => [d.nom, d]));

  const DETAIL_ZOOM = 9;          // à partir de ce zoom, chaque établissement / association a son propre symbole
  const BUS_FACTOR = 1.3;
  const FALLBACK_ROAD_FACTOR = 1.3;
  const FALLBACK_SPEED = 60;
  const STATUTS = ["Confirmé", "À vérifier", "Non renseigné", "Contact EPS à confirmer"];

  /* ---------------- État ---------------- */
  const state = {
    divisions: new Set(DIVISIONS.map((d) => d.nom)),
    couches: { ceg: true, asso: true, inconnue: false },
    statuts: new Set(STATUTS),
    calques: { reco: true, liens: true, zones: true, couverture: true },
    rayon: 50,
    apercu: true,                 // vue d'ensemble : seulement les départements colorés, aucun symbole
    depSel: null,                 // département sélectionné par un clic
    tout: false,                  // option « Tout afficher » : tous les symboles du pays, sans cliquer
    couleurDep: "zones",          // "zones" (future ligue) | "ratio" (déséquilibre) | "aucune"                    // rayon de regroupement des classes sportives autour d'un pôle (km)
    q: "",
    active: null,
    route: { from: "", to: "" },
  };

  let presIndex = -1, presSaved = null;   // mode présentation
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const byId = Object.fromEntries(VILLES.map((v) => [v.id, v]));

  function cegFor(v) { return v.ceg.filter((c) => state.statuts.has(c.statut)); }
  function typeOf(v) {
    const c = v.ceg.length, a = v.associations.length;
    return c && a ? "ceg-asso" : c ? "ceg" : "asso";
  }
  // compatibilité avec la vue 3D (map3d.js)
  const teamsFor = cegFor;

  function km(a, b) {
    const R = 6371, toR = Math.PI / 180;
    const dLat = (b[0] - a[0]) * toR, dLon = (b[1] - a[1]) * toR;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * toR) * Math.cos(b[0] * toR) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const fmtKm = (k) => `${k.toLocaleString("fr-FR", { maximumFractionDigits: k < 10 ? 1 : 0 })} km`;

  /* ---------------- Recommandations (pôles) ----------------
   * Par département : les communes avec classes sportives sont regroupées autour d'un pôle,
   * où devrait se trouver une association de référence.
   *  - pôles imposés dans l'onglet « Recommandations » de l'Excel : chaque commune rejoint le plus proche ;
   *  - sinon : regroupement automatique (rayon réglable), centre = commune avec le plus de classes. */
  function computePoles() {
    const poles = [];
    DIVISIONS.forEach((d) => {
      const communes = VILLES.filter((v) => v.departement === d.nom && cegFor(v).length);
      if (!communes.length) return;
      const manuels = RECO_MANUELLES.filter((r) => r.departement === d.nom && byId[r.commune]);
      let groupes;
      if (manuels.length) {
        groupes = manuels.map((r) => ({ centre: byId[r.commune], intitule: r.intitule, motif: r.motif, manuel: true, membres: [] }));
        communes.forEach((v) => {
          const g = groupes.reduce((best, g) => (km(v.coords, g.centre.coords) < km(v.coords, best.centre.coords) ? g : best));
          g.membres.push(v);
        });
      } else {
        const score = (v) => cegFor(v).length * 2 + v.associations.length;
        const rest = communes.slice().sort((a, b) => score(b) - score(a) || a.nom.localeCompare(b.nom, "fr"));
        groupes = [];
        while (rest.length) {
          const centre = rest.shift();
          const membres = [centre];
          for (let i = rest.length - 1; i >= 0; i--) {
            if (km(rest[i].coords, centre.coords) <= state.rayon) membres.push(rest.splice(i, 1)[0]);
          }
          groupes.push({ centre, intitule: `Pôle ${centre.nom}`, motif: `Regroupement automatique des classes sportives à moins de ${state.rayon} km`, manuel: false, membres });
        }
      }
      groupes.filter((g) => g.membres.length).forEach((g, i) => {
        const assocs = g.membres.flatMap((m) => m.associations.map((a) => ({ ...a, commune: m.nom })));
        poles.push({
          id: `pole-${d.nom}-${i}`,
          departement: d.nom,
          ...g,
          classes: g.membres.reduce((n, m) => n + cegFor(m).length, 0),
          assocs,
          existant: assocs.length > 0,
        });
      });
    });
    return poles;
  }

  /* ---------------- Carte ---------------- */
  const map = L.map("map", { zoomControl: false, minZoom: 6, maxZoom: 19 });
  L.control.zoom({ position: "bottomright" }).addTo(map);
  L.control.scale({ position: "bottomright", imperial: false }).addTo(map);

  const CFG = window.TSIMAP_CONFIG || {};
  const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  let tiles;
  if (CFG.cartoKey) {
    tiles = L.tileLayer(`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(CFG.cartoKey)}`, {
      subdomains: "abcd", maxZoom: 19,
      attribution: OSM_ATTR + ' &copy; <a href="https://carto.com/attributions">CARTO</a>',
    }).addTo(map);
  } else {
    tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: OSM_ATTR, referrerPolicy: "strict-origin-when-cross-origin",
    }).addTo(map);
  }
  if (location.protocol === "file:" && !CFG.cartoKey) {
    const warn = document.createElement("div");
    warn.className = "file-warning";
    warn.innerHTML = `<b>Fond de carte bloqué :</b> la page est ouverte directement depuis le dossier.
      Lance un serveur local (<code>python3 -m http.server 8080</code>) puis ouvre <code>http://localhost:8080</code>.`;
    document.querySelector(".map-wrap").appendChild(warn);
  }

  const benin = L.geoJSON(window.TSIMAP_BENIN);
  const beninBounds = benin.getBounds().pad(0.04);
  const ring = window.TSIMAP_BENIN.geometry.coordinates[0].map(([lng, lat]) => [lat, lng]);
  const world = [[-89, -179], [-89, 179], [89, 179], [89, -179]];
  L.polygon([world, ring], { stroke: false, fillColor: "#1c1c1a", fillOpacity: 0.28, interactive: false }).addTo(map);
  L.polyline(ring.concat([ring[0]]), { color: "#c2410c", weight: 2.5, opacity: 0.9, interactive: false }).addTo(map);
  map.fitBounds(beninBounds);
  map.setMaxBounds(beninBounds.pad(0.8));

  /* ---------------- Départements & zones de la future ligue ---------------- */
  const ZONES = {
    "Nord-Ouest": "#7c3aed", "Nord-Est": "#d97706", "Sud-Ouest": "#db2777", "Sud-Est": "#0891b2",
  };
  const zoneOf = (nom) => (DEP[nom] || {}).zone || "";
  // Déséquilibre : associations affiliées par classe sportive, calculé par groupe FBBB
  function groupeStats(g) {
    const deps = GROUPES[g] || [];
    const vs = VILLES.filter((v) => deps.includes(v.departement));
    const classes = vs.reduce((n, v) => n + v.ceg.length, 0);
    const assoc = vs.reduce((n, v) => n + v.associations.length, 0) + (NON_LOC[g] || []).length;
    return { g, deps, classes, assoc, ratio: classes ? assoc / classes : null };
  }
  const RATIO_COLORS = [[1, "#dc2626"], [2, "#f59e0b"], [3, "#60a5fa"], [Infinity, "#1d4ed8"]];
  const ratioColor = (r) => (r === null ? "#9ca3af" : RATIO_COLORS.find(([max]) => r < max)[1]);
  const fmtRatio = (r) => (r === null ? "—" : r.toLocaleString("fr-FR", { maximumFractionDigits: 1 }));
  const depStats = (nom) => groupeStats((DEP[nom] || {}).groupe);

  function deptStyle(f) {
    const nom = f.properties.nom;
    const base = { color: "#ffffff", weight: 2.5, opacity: 1 };
    if (state.depSel) {
      // les autres départements gardent leur couleur ; le département choisi est plus clair (symboles lisibles) et bordé d'orange
      const col = state.couleurDep === "ratio" ? ratioColor(depStats(nom).ratio)
        : state.couleurDep === "aucune" ? "#9ca3af" : ZONES[zoneOf(nom)] || "#9ca3af";
      return nom === state.depSel
        ? { color: "#c2410c", weight: 4, opacity: 1, fillColor: col, fillOpacity: 0.12 }
        : { ...base, fillColor: col, fillOpacity: state.couleurDep === "aucune" ? 0 : 0.4 };
    }
    if (state.apercu && state.couleurDep !== "ratio") return { ...base, fillColor: ZONES[zoneOf(nom)] || "#9ca3af", fillOpacity: 0.42 };
    if (state.couleurDep === "ratio") return { ...base, fillColor: ratioColor(depStats(nom).ratio), fillOpacity: 0.38 };
    if (state.couleurDep === "aucune") return { ...base, fillOpacity: 0 };
    return { ...base, fillColor: ZONES[zoneOf(nom)] || "#9ca3af", fillOpacity: 0.11 };
  }
  function deptLabel(nom) {
    if (state.couleurDep === "ratio") {
      const st = depStats(nom);
      return `<b>${esc(nom)}</b><br><span>${st.assoc} assoc. / ${st.classes} classes = ${fmtRatio(st.ratio)}</span>`;
    }
    const z = zoneOf(nom);
    return `<b>${esc(nom)}</b><br><span>${esc(z ? "Zone " + z : "")}</span>`;
  }

  const deptLayer = L.geoJSON(window.TSIMAP_DEPARTEMENTS_GEO || { type: "FeatureCollection", features: [] }, {
    style: deptStyle,
    onEachFeature: (f, layer) => {
      const nom = f.properties.nom;
      layer.bindTooltip(deptLabel(nom), { permanent: true, direction: "center", className: "dep-label" });
      layer.on("click", () => selectDep(nom));
      layer.on("mouseover", () => { if (state.apercu) layer.setStyle({ fillOpacity: 0.6 }); });
      layer.on("mouseout", () => deptLayer.resetStyle(layer));
    },
  });
  // contour fin par-dessus les remplissages, pour garder les limites lisibles
  const deptLines = L.geoJSON(window.TSIMAP_DEPARTEMENTS_GEO || { type: "FeatureCollection", features: [] }, {
    style: { color: "#475569", weight: 1, opacity: 0.7, dashArray: "4 3", fill: false }, interactive: false,
  });
  function drawZones() {
    const on = state.calques.zones;
    [deptLayer, deptLines].forEach((l) => {
      if (on && !map.hasLayer(l)) l.addTo(map);
      if (!on && map.hasLayer(l)) l.remove();
    });
    deptLayer.setStyle(deptStyle);
    deptLayer.eachLayer((l) => {
      l.setTooltipContent(deptLabel(l.feature.properties.nom));
      // nom affiché pour tous les départements, sauf celui ouvert (ses communes ont déjà leurs étiquettes)
      if (l.feature.properties.nom === state.depSel) l.closeTooltip(); else l.openTooltip();
    });
    deptLayer.bringToBack();
    document.getElementById("map").classList.toggle("dep-labels-off", false);
    $("#zone-legend").hidden = !(on && state.couleurDep === "zones");
    $("#ratio-legend").hidden = !(on && state.couleurDep === "ratio");
  }
  map.on("zoomend", drawZones);

  const couvertureLayer = L.layerGroup().addTo(map);
  const lienLayer = L.layerGroup().addTo(map);
  const poleLayer = L.layerGroup().addTo(map);
  const routeLayer = L.layerGroup().addTo(map);
  const markers = {};
  let POLES = [];

  // Halos sous les symboles : volet dédié, au-dessus des départements mais sous tous les marqueurs
  map.createPane("halos");
  map.getPane("halos").style.zIndex = 450;
  map.getPane("halos").style.pointerEvents = "none";
  const HALOS = {};
  const haloLayer = L.layerGroup().addTo(map);
  const itemLayer = L.layerGroup().addTo(map);
  const isDetail = () => map.getZoom() >= DETAIL_ZOOM;

  // Symboles : carré bleu = classe sportive, rond orange = association, rond pointillé = association sans commune connue
  const SVG_CAP = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 1.5 9 12 14l8.5-4v5.5h2V9z"/><path d="M6 12.5v3.2c0 1.6 2.7 3 6 3s6-1.4 6-3v-3.2l-6 2.9z"/></svg>`;
  const SVG_BALL = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.2 3.2 3.2 9.6 0 12.8M18.4 5.6c-3.2 3.2-3.2 9.6 0 12.8"/></svg>`;

  function visibleCeg(v) { return state.couches.ceg ? cegFor(v) : []; }
  function visibleAsso(v) { return state.couches.asso ? v.associations : []; }
  function visibleInconnues(v) { return state.couches.inconnue ? v.sansCommune || [] : []; }

  // Éléments d'une commune (filtrés par la recherche : si le nom de la commune ne correspond pas, seuls les éléments qui correspondent)
  function itemsOf(v) {
    const q = norm(state.q || "");
    const keep = (nom) => !q || norm([v.nom, v.departement].join(" ")).includes(q) || norm(nom).includes(q);
    return {
      ceg: visibleCeg(v).filter((c) => keep(c.nom)),
      asso: visibleAsso(v).filter((a) => keep(a.nom)),
      inconnues: visibleInconnues(v).filter((a) => keep(a.nom)),
    };
  }

  // Rayons des anneaux (pixels) : intérieur = éléments de la commune, extérieur = associations sans commune
  const STEP = 29;
  const GAP_FROM = -175, GAP_TO = -95;     // secteur laissé libre en haut à gauche pour l'étoile du pôle
  function rings(items) {
    const n1 = items.ceg.length + items.asso.length, n2 = items.inconnues.length;
    const arc = (360 - (GAP_TO - GAP_FROM)) / 360;
    const r1 = n1 ? Math.max(26, (n1 * STEP) / (2 * Math.PI * arc)) : 0;
    const r2 = n2 ? Math.max(r1 + STEP, (n2 * STEP) / (2 * Math.PI * arc)) : 0;
    return { r1, r2, n1, n2, outer: Math.max(r1, r2, 8) };
  }
  function ringPos(i, n, r) {
    const span = 360 - (GAP_TO - GAP_FROM);
    const a = (GAP_TO + (n > 1 ? (span * i) / n : span / 2 - 70) ) * Math.PI / 180;
    return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)];
  }

  function communeIcon(v, extra) {
    const it = itemsOf(v);
    if (isDetail()) {
      const { r1, r2, n1, n2, outer } = rings(it);
      // halo qui regroupe visuellement les symboles de la commune + rayons reliant chaque symbole au centre
      const R = outer + 17;
      const pts = [...Array(n1)].map((_, i) => ringPos(i, n1, r1)).concat([...Array(n2)].map((_, i) => ringPos(i, n2, r2)));
      const spokes = pts.map(([x, y]) => `<line x1="${R}" y1="${R}" x2="${R + x}" y2="${R + y}"/>`).join("");
      HALOS[v.id] = `<svg class="c-halo" width="${2 * R}" height="${2 * R}" style="left:${-R}px;top:${-R}px"><circle cx="${R}" cy="${R}" r="${R - 1}"/>${spokes}</svg>`;
      return L.divIcon({
        className: "",
        html: `<div class="c-marker c-center ${extra || ""}">
          <span class="c-dot"></span><span class="c-name" style="top:${R - 10}px">${esc(v.nom)}</span></div>`,
        iconSize: [0, 0], iconAnchor: [0, 0], popupAnchor: [0, -6],
      });
    }
    const seg = (cls, svg, n, t) => n ? `<span class="seg ${cls}" title="${t}">${svg}${n}</span>` : "";
    return L.divIcon({
      className: "",
      html: `<div class="c-marker c-chip ${v.precision === "approximative" ? "is-approx" : ""} ${extra || ""}" title="${esc(v.nom)}">
        ${seg("k-ceg", SVG_CAP, it.ceg.length, "classes sportives")}${seg("k-asso", SVG_BALL, it.asso.length, "associations")}${seg("k-unk", SVG_BALL, it.inconnues.length, "associations sans commune connue")}
      </div>`,
      iconSize: [0, 0], iconAnchor: [0, 0], popupAnchor: [0, -12],
    });
  }

  VILLES.forEach((v) => {
    const m = L.marker(v.coords, { icon: communeIcon(v), title: v.nom, riseOnHover: true, keyboard: true, zIndexOffset: 500 });
    m.bindPopup(() => popupHtml(v), { maxWidth: 360, autoPanPaddingTopLeft: [20, 60] });
    m.on("popupopen", () => setActive(v.id, false));
    m.on("popupclose", () => { if (state.active === v.id) setActive(null, false); });
    markers[v.id] = m;
  });

  function drawItems(visible) {
    itemLayer.clearLayers();
    haloLayer.clearLayers();
    if (!isDetail()) return;
    visible.forEach((v) => {
      if (HALOS[v.id]) {
        L.marker(v.coords, { pane: "halos", interactive: false, keyboard: false,
          icon: L.divIcon({ className: "", html: `<div class="c-marker">${HALOS[v.id]}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] }) }).addTo(haloLayer);
      }
      const it = itemsOf(v);
      const { r1, r2, n1, n2 } = rings(it);
      const list = [
        ...it.ceg.map((c) => ({ kind: "ceg", data: c })),
        ...it.asso.map((a) => ({ kind: "asso", data: a })),
      ];
      const place = (el, i, n, r) => {
        const [dx, dy] = ringPos(i, n, r);
        const cls = el.kind === "ceg" ? `it-ceg st-${statutCls(el.data.statut)}` : el.kind === "asso" ? `it-asso ${el.data.fiabilite === "déduite" ? "is-deduite" : ""}` : "it-unk";
        const icon = L.divIcon({
          className: "",
          html: `<div class="it ${cls}">${el.kind === "ceg" ? SVG_CAP : SVG_BALL}</div>`,
          iconSize: [24, 24], iconAnchor: [12 - dx, 12 - dy], popupAnchor: [dx, dy - 12], tooltipAnchor: [dx + 10, dy],
        });
        L.marker(v.coords, { icon, keyboard: true, title: el.data.nom })
          .bindTooltip(esc(el.data.nom), { direction: "right", className: "item-tip" })
          .bindPopup(() => itemPopupHtml(v, el), { maxWidth: 320 })
          .addTo(itemLayer);
      };
      list.forEach((el, i) => place(el, i, n1, r1));
      it.inconnues.forEach((a, i) => place({ kind: "inconnue", data: a }, i, n2, r2));
    });
  }

  function updateLabels() {
    const el = document.getElementById("map");
    el.classList.toggle("zoom-out", map.getZoom() < 8);
  }
  let lastMode = isDetail();
  map.on("zoomend", () => {
    updateLabels();
    if (isDetail() !== lastMode) { lastMode = isDetail(); render(); }
  });
  updateLabels();

  /* ---------------- Fiches ---------------- */
  const statutCls = (s) => ({ "Confirmé": "ok", "À vérifier": "warn", "Contact EPS à confirmer": "warn" }[s] || "none");

  function poleOf(v) { return POLES.find((p) => p.membres.includes(v)); }

  function popupHtml(v) {
    const ceg = cegFor(v);
    const d = DEP[v.departement] || {};
    const pole = poleOf(v);
    return `<div class="pop">
      <h3>${esc(v.nom)}</h3>
      <div class="meta">
        <span class="div-badge" style="--c:${COULEUR[v.division]}">${esc(v.departement)}</span>
        <span>Zone ${esc(d.zone || "?")} · FBBB : ${esc(d.groupe || "?")}</span>
      </div>
      ${v.precision === "approximative" ? `<div class="info warn-note">Position approximative (centre de commune estimé).</div>` : ""}
      <div class="sec-title">Classes sportives (${ceg.length})</div>
      ${ceg.length ? `<ul class="items">${ceg.map((c) => `<li><span>${esc(c.nom)}</span>${c.remarque ? `<small>${esc(c.remarque)}</small>` : ""}</li>`).join("")}</ul>`
        : `<div class="info">${v.ceg.length ? "Masquées par le filtre de statut." : "Aucune classe sportive recensée."}</div>`}
      <div class="sec-title">Associations affiliées (${v.associations.length})</div>
      ${v.associations.length ? `<ul class="items">${v.associations.map((a) => `<li><span>${esc(a.nom)}</span></li>`).join("")}</ul>`
        : `<div class="info">Aucune association localisée ici.</div>`}
      ${(v.sansCommune || []).length ? `<div class="sec-title">Associations sans commune connue, affichées ici (${v.sansCommune.length})</div>
        <div class="info small">${v.sansCommune.map((a) => esc(a.nom)).join(" · ")}</div>` : ""}
      ${pole ? `<div class="info">Rattachée au <a href="#" data-pole="${pole.id}">${esc(pole.intitule)}</a>${pole.centre !== v ? ` (${fmtKm(km(v.coords, pole.centre.coords))})` : ""}.</div>` : ""}
      <div class="actions">
        <button type="button" data-route="from" data-id="${v.id}">Partir d'ici</button>
        <button type="button" data-route="to" data-id="${v.id}">Aller ici</button>
      </div>
    </div>`;
  }

  function itemPopupHtml(v, el) {
    const d = el.data;
    const dep = DEP[v.departement] || {};
    if (el.kind === "ceg") {
      return `<div class="pop">
        <h3><span class="ico ico-ceg">${SVG_CAP}</span> ${esc(d.nom)}</h3>
        <div class="meta"><span class="div-badge" style="--c:${COULEUR[v.division]}">${esc(v.departement)}</span><span>${esc(v.nom)}</span></div>
        <div class="info">Classe sportive de basket</div>
        ${d.remarque ? `<div class="info small">${esc(d.remarque)}</div>` : ""}
        ${poleOf(v) ? `<div class="info">Rattachée au <a href="#" data-pole="${poleOf(v).id}">${esc(poleOf(v).intitule)}</a>.</div>` : ""}
        ${(() => {
          const near = VILLES.filter((x) => x.associations.length)
            .map((x) => ({ x, d: km(v.coords, x.coords) })).sort((a, b) => a.d - b.d)[0];
          return near ? `<div class="info small">Association connue la plus proche : <b>${esc(near.x.associations[0].nom)}</b>${near.x.associations.length > 1 ? ` (+${near.x.associations.length - 1})` : ""} à ${esc(near.x.nom)}${near.x === v ? "" : `, ${fmtKm(near.d)} à vol d'oiseau`}.</div>` : "";
        })()}
        <div class="actions"><button type="button" data-city="${v.id}">Voir la commune</button></div>
      </div>`;
    }
    const inconnue = el.kind === "inconnue";
    return `<div class="pop">
      <h3><span class="ico ${inconnue ? "ico-unk" : "ico-asso"}">${SVG_BALL}</span> ${esc(d.nom)}</h3>
      <div class="meta"><span class="div-badge" style="--c:${COULEUR[v.division]}">FBBB : ${esc(d.groupe || dep.groupe)}</span></div>
      ${inconnue
        ? `<div class="reco-box">Commune inconnue — l'association est affichée à ${esc(v.nom)}, chef-lieu retenu pour son groupe. À demander à la Fédération.</div>`
        : `<div class="info">Association affiliée · ${esc(v.nom)}</div>`}
      ${d.remarque ? `<div class="info small">${esc(d.remarque)}</div>` : ""}
    </div>`;
  }

  function polePopupHtml(p) {
    const candidats = NON_LOC[(DEP[p.departement] || {}).groupe] || [];
    const groupe = (DEP[p.departement] || {}).groupe;
    return `<div class="pop">
      <h3><span class="star">★</span> ${esc(p.intitule)}</h3>
      <div class="meta">
        <span class="div-badge" style="--c:${COULEUR[p.departement]}">${esc(p.departement)}</span>
        <span>${p.manuel ? "Pôle défini à la main" : "Proposition automatique"}</span>
      </div>
      <div class="info">${esc(p.motif)}</div>
      <div class="reco-box ${p.existant ? "" : "is-new"}">
        ${p.existant
          ? `Association de référence à désigner parmi : <b>${p.assocs.map((a) => esc(a.nom)).join(", ")}</b>`
          : `<b>Aucune association localisée dans ce pôle</b> — association de référence à créer ou à rattacher ici.`}
      </div>
      <div class="sec-title">${p.classes} classe(s) sportive(s) regroupée(s)</div>
      <ul class="items">${p.membres.map((m) => `<li><a href="#" data-city="${m.id}">${esc(m.nom)}</a><span>${cegFor(m).length} classe(s)${m === p.centre ? " · centre" : ` · ${fmtKm(km(m.coords, p.centre.coords))}`}</span></li>`).join("")}</ul>
      ${candidats.length ? `<div class="sec-title">Associations ${esc(groupe)} sans commune connue (${candidats.length})</div>
        <div class="info small">${candidats.map((a) => esc(a.nom)).join(" · ")}</div>` : ""}
    </div>`;
  }

  function drawPoles(visible) {
    poleLayer.clearLayers();
    lienLayer.clearLayers();
    couvertureLayer.clearLayers();
    if (!state.calques.reco) return;
    if (state.calques.couverture) {
      POLES.filter((p) => state.divisions.has(p.departement)).forEach((p) => {
        L.circle(p.centre.coords, {
          radius: state.rayon * 1000, color: "#dc2626", weight: 1, dashArray: "5 7", opacity: 0.4,
          fillColor: "#dc2626", fillOpacity: 0.03, interactive: false,
        }).addTo(couvertureLayer);
      });
    }
    POLES.filter((p) => state.divisions.has(p.departement)).forEach((p) => {
      if (state.calques.liens) {
        p.membres.filter((m) => m !== p.centre && visible.includes(m)).forEach((m) => {
          L.polyline([m.coords, p.centre.coords], { color: "#dc2626", weight: 2, dashArray: "4 6", opacity: 0.8, interactive: false }).addTo(lienLayer);
        });
      }
      let off = [0, -30];
      if (isDetail()) {
        const r = Math.max(rings(itemsOf(p.centre)).r1, 24);
        const a = ((GAP_FROM + GAP_TO) / 2) * Math.PI / 180;
        off = [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)];
      }
      const sz = isDetail() ? 26 : 18, h = sz / 2;
      if (!isDetail()) off = [-8, -22];
      const icon = L.divIcon({
        className: "",
        html: `<div class="reco ${isDetail() ? "" : "is-mini"} ${p.existant ? "is-existing" : ""}" title="${esc(p.intitule)}">★</div>`,
        iconSize: [sz, sz], iconAnchor: [h - off[0], h - off[1]], popupAnchor: [off[0], off[1] - h],
      });
      L.marker(p.centre.coords, { icon, zIndexOffset: 1000, title: p.intitule })
        .bindPopup(() => polePopupHtml(p), { maxWidth: 360 })
        .addTo(poleLayer);
    });
  }

  document.addEventListener("click", (e) => {
    const r = e.target.closest("[data-route]");
    if (r) {
      setRoute(r.dataset.route, r.dataset.id);
      map.closePopup();
      if (window.TSIMAP3D) window.TSIMAP3D.closePopups();
      return;
    }
    const c = e.target.closest(".pop [data-city]");
    if (c) { e.preventDefault(); map.closePopup(); focusCity(c.dataset.city); return; }
    const p = e.target.closest("[data-pole]");
    if (p) { e.preventDefault(); focusPole(p.dataset.pole); }
  });

  function focusPole(id) {
    const p = POLES.find((x) => x.id === id);
    if (!p) return;
    map.closePopup();
    const b = L.latLngBounds(p.membres.map((m) => m.coords));
    map.flyToBounds(b.pad(0.6), { maxZoom: 10, duration: 0.8 });
    map.once("moveend", () => {
      poleLayer.eachLayer((l) => { if (l.options.title === p.intitule) l.openPopup(); });
    });
  }

  /* ---------------- Filtres ---------------- */
  function matches(v) {
    if (!state.divisions.has(v.division)) return false;
    const it = itemsOf(v);
    return it.ceg.length + it.asso.length + it.inconnues.length > 0;
  }

  function render() {
    POLES = computePoles();
    const listed = VILLES.filter(matches);
    const visible = state.apercu ? [] : listed;

    VILLES.forEach((v) => {
      const m = markers[v.id];
      const show = visible.includes(v) || v.id === state.route.from || v.id === state.route.to;
      if (show && !map.hasLayer(m)) m.addTo(map);
      if (!show && map.hasLayer(m)) m.remove();
      const cls = [v.id === state.active ? "is-active" : "", (v.id === state.route.from || v.id === state.route.to) ? "is-route" : ""].join(" ");
      m.setIcon(communeIcon(v, cls));
      if (m.isPopupOpen()) m.setPopupContent(popupHtml(v));
    });
    drawZones();
    drawItems(visible);
    if (state.apercu) { poleLayer.clearLayers(); lienLayer.clearLayers(); couvertureLayer.clearLayers(); }
    else drawPoles(visible);
    renderDepCard();
    $("#hint").hidden = !state.apercu || presIndex >= 0;

    const deps = new Set([...state.divisions]);
    const groupesVisibles = new Set(DIVISIONS.filter((d) => deps.has(d.nom)).map((d) => d.groupe));
    const totalAssoc = Object.entries(GROUPES).filter(([g]) => groupesVisibles.has(g))
      .reduce((n, [g]) => n + (NON_LOC[g] || []).length, 0) + VILLES.filter((v) => deps.has(v.departement)).reduce((n, v) => n + v.associations.length, 0);
    $("#stat-villes").textContent = listed.length;
    $("#stat-h").textContent = listed.reduce((n, v) => n + cegFor(v).length, 0);
    $("#stat-f").textContent = totalAssoc;
    $("#stat-complexes").textContent = POLES.filter((p) => deps.has(p.departement)).length;

    renderList(listed);
    renderTable();
    renderALocaliser();
    emit("render", { visible });
  }

  function renderList(visible) {
    $("#list-count").textContent = `(${visible.length})`;
    const list = $("#city-list");
    if (!visible.length) {
      list.innerHTML = `<p class="empty">Aucune commune ne correspond aux filtres.</p>`;
      return;
    }
    list.innerHTML = DIVISIONS.map((d) => {
      const villes = visible.filter((v) => v.division === d.nom).sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
      const manquantes = SANS_DONNEE[d.nom] || [];
      if (!villes.length) return "";
      return `<div class="group-title" style="--c:${d.couleur}"><span class="dot"></span>${esc(d.nom)} · ${villes.length}</div>` +
        villes.map((v) => {
          const n = cegFor(v).length, a = v.associations.length, u = (v.sansCommune || []).length;
          return `<button class="city ${v.id === state.active ? "active" : ""}" data-city="${v.id}">
            <span class="city-main">
              <span class="city-name">${esc(v.nom)}</span><br>
              <span class="city-sub">${n ? `<span class="ico ico-ceg">${SVG_CAP}</span>${n} classe(s) ` : ""}${a ? `<span class="ico ico-asso">${SVG_BALL}</span>${a} assoc. ` : ""}${u ? `<span class="ico ico-unk">${SVG_BALL}</span>${u} sans commune` : ""}</span>
            </span>

          </button>`;
        }).join("") +
        (manquantes.length ? `<div class="missing">Sans donnée : ${manquantes.map(esc).join(", ")}</div>` : "");
    }).join("");
  }

  function renderALocaliser() {
    const groupes = Object.entries(NON_LOC).filter(([, l]) => l.length);
    const n = groupes.reduce((t, [, l]) => t + l.length, 0);
    $("#a-localiser-count").textContent = `(${n})`;
    $("#a-localiser").innerHTML = n ? groupes.map(([g, l]) =>
      `<div class="aloc-g"><b>${esc(g)}</b> · ${l.length}<div>${l.map((a) => esc(a.nom)).join(", ")}</div></div>`).join("")
      : `<p class="empty">Toutes les associations ont une commune.</p>`;
  }

  function renderTable() {
    const rows = Object.entries(GROUPES).map(([g, deps]) => {
      const vs = VILLES.filter((v) => deps.includes(v.departement));
      const classes = vs.reduce((n, v) => n + cegFor(v).length, 0);
      const confirmees = vs.reduce((n, v) => n + cegFor(v).filter((c) => c.statut === "Confirmé").length, 0);
      const assoc = vs.reduce((n, v) => n + v.associations.length, 0) + (NON_LOC[g] || []).length;
      const poles = POLES.filter((p) => deps.includes(p.departement));
      const aCreer = poles.filter((p) => !p.existant).length;
      const manq = deps.reduce((n, d) => n + (SANS_DONNEE[d] || []).length, 0);
      return { g, deps, classes, confirmees, assoc, poles: poles.length, aCreer, manq };
    });
    const tot = rows.reduce((t, r) => ({ classes: t.classes + r.classes, confirmees: t.confirmees + r.confirmees, assoc: t.assoc + r.assoc, poles: t.poles + r.poles }), { classes: 0, confirmees: 0, assoc: 0, poles: 0 });
    $("#dep-table").innerHTML = `<table>
      <thead><tr><th>Groupe FBBB</th><th title="Classes sportives">Classes</th><th title="Associations affiliées (FBBB)">Assoc.</th><th title="Associations pour 1 classe sportive">Ratio</th><th title="Pôles recommandés (dont sans association localisée)">Pôles</th></tr></thead>
      <tbody>${rows.map((r) => {
        const ratio = r.classes ? r.assoc / r.classes : null;
        const cls = ratio === null ? "" : ratio < 1 ? "r-low" : ratio >= 3 ? "r-high" : "";
        return `<tr data-deps="${esc(r.deps.join("|"))}" title="${r.manq ? `${r.manq} commune(s) recensée(s) sans donnée` : ""}">
          <td>${esc(r.g)}</td>
          <td>${r.classes}</td>
          <td>${r.assoc}</td>
          <td class="${cls}">${ratio === null ? "—" : ratio.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}</td>
          <td>${r.poles}${r.aCreer ? `<small class="r-low"> (${r.aCreer})</small>` : ""}</td></tr>`;
      }).join("")}</tbody>
      <tfoot><tr><td>Total</td><td>${tot.classes}</td><td>${tot.assoc}</td><td></td><td>${tot.poles}</td></tr></tfoot>
    </table>
    <p class="note">Ratio &lt; 1 (rouge) : moins d'associations que de classes sportives. Ratio ≥ 3 (bleu) : beaucoup d'associations pour peu de classes → regroupement à prévoir. Clic sur une ligne : zoom sur le groupe.</p>`;
  }

  $("#dep-table").addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-deps]");
    if (!tr) return;
    const deps = tr.dataset.deps.split("|");
    if (deps.length === 1) { selectDep(deps[0]); return; }
    state.apercu = false; state.depSel = null;
    state.divisions = new Set(deps);
    syncChips();
    render();
    const pts = VILLES.filter((v) => deps.includes(v.departement)).map((v) => v.coords);
    if (pts.length) map.flyToBounds(L.latLngBounds(pts).pad(0.5), { maxZoom: 10, duration: 0.8 });
  });

  $("#city-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-city]");
    if (b) focusCity(b.dataset.city);
  });

  /* ---------------- Sélection d'un département ---------------- */
  function setTout(on) {
    state.tout = on;
    $("#tout-afficher").setAttribute("aria-pressed", String(on));
    $("#tout-afficher").textContent = on ? "✓ Tout affiché" : "Tout afficher";
  }
  $("#tout-afficher").addEventListener("click", () => {
    if (state.tout) { setTout(false); goOverview(); return; }
    setTout(true);
    map.closePopup();
    state.apercu = false;
    state.depSel = null;
    state.divisions = new Set(DIVISIONS.map((d) => d.nom));
    syncChips();
    render();
  });

  function selectDep(nom, fly = true) {
    if (state.tout) setTout(false);
    map.closePopup();
    state.apercu = false;
    state.depSel = nom;
    state.divisions = new Set([nom]);
    state.q = ""; $("#search").value = "";
    syncChips();
    render();
    if (fly) {
      autoGuard = true;   // le zoom déclenché ici ne doit pas renvoyer à la vue d'ensemble
      map.once("moveend", () => setTimeout(() => (autoGuard = false), 100));
      let b = null;
      deptLayer.eachLayer((l) => { if (l.feature.properties.nom === nom) b = l.getBounds(); });
      if (b) map.flyToBounds(b.pad(0.08), { duration: 0.8 });
    }
  }
  function goOverview(fly = true) {
    if (state.tout) setTout(false);
    map.closePopup();
    state.apercu = true;
    state.depSel = null;
    state.divisions = new Set(DIVISIONS.map((d) => d.nom));
    syncChips();
    render();
    if (fly) map.flyToBounds(beninBounds, { duration: 0.8 });
  }

  // Dézoomer jusqu'au niveau « tout le Bénin » ramène automatiquement à la vue d'ensemble
  let autoGuard = false;
  map.on("zoomend", () => {
    if (state.apercu || state.tout || autoGuard || presIndex >= 0) return;
    if (document.body.classList.contains("printing")) return;
    if (map.getZoom() <= map.getBoundsZoom(beninBounds)) goOverview(false);
  });

  function renderDepCard() {
    const card = $("#dep-card");
    const nom = state.depSel;
    if (!nom || presIndex >= 0) { card.hidden = true; return; }
    const d = DEP[nom] || {};
    const vs = VILLES.filter((v) => v.departement === nom);
    const ceg = vs.flatMap((v) => v.ceg.map((c) => ({ ...c, commune: v.nom })));
    const assoc = vs.flatMap((v) => v.associations.map((a) => ({ ...a, commune: v.nom })));
    const groupeDeps = GROUPES[d.groupe] || [nom];
    const aLoc = NON_LOC[d.groupe] || [];
    const poles = POLES.filter((p) => p.departement === nom);
    const st = depStats(nom);
    card.hidden = false;
    card.innerHTML = `
      <div class="dc-top">
        <button class="link-btn" id="dc-back">← Tout le Bénin</button>
        <span class="dc-zone" style="--z:${ZONES[d.zone] || "#9ca3af"}">Zone ${esc(d.zone || "?")}</span>
      </div>
      <h3>${esc(nom)}</h3>
      <div class="dc-stats">
        <div><b>${ceg.length}</b><span>classes sportives</span></div>
        <div><b>${assoc.length}</b><span>associations localisées</span></div>
        <div><b>${poles.length}</b><span>pôle${poles.length > 1 ? "s" : ""} proposé${poles.length > 1 ? "s" : ""}</span></div>
      </div>
      <details open><summary>Classes sportives (${ceg.length})</summary>
        <ul>${ceg.map((c) => `<li>${esc(c.nom)} <small>${esc(c.commune)}</small></li>`).join("") || "<li><small>Aucune</small></li>"}</ul></details>
      <details ${assoc.length <= 8 ? "open" : ""}><summary>Associations localisées (${assoc.length})</summary>
        <ul>${assoc.map((a) => `<li>${esc(a.nom)} <small>${esc(a.commune)}</small></li>`).join("") || "<li><small>Aucune</small></li>"}</ul></details>
      ${aLoc.length ? `<details><summary>Associations à localiser (${aLoc.length})${groupeDeps.length > 1 ? ` · groupe ${esc(d.groupe)}` : ""}</summary>
        <ul>${aLoc.map((a) => `<li>${esc(a.nom)}</li>`).join("")}</ul></details>` : ""}
      ${poles.length ? `<details><summary>Pôles proposés (${poles.length})</summary>
        <ul>${poles.map((p) => `<li><a href="#" data-pole="${p.id}">${esc(p.intitule)}</a> <small>${p.classes} classe(s)${p.existant ? "" : " · à créer"}</small></li>`).join("")}</ul></details>` : ""}
      <p class="dc-ratio">Groupe ${esc(d.groupe)} : ${st.assoc} associations pour ${st.classes} classes sportives (ratio ${fmtRatio(st.ratio)}).</p>`;
    $("#dc-back").onclick = () => goOverview();
  }

  function focusCity(id) {
    const v = byId[id];
    if (!v) return;
    closeSidebarOnMobile();
    if (window.TSIMAP3D && window.TSIMAP3D.active) return window.TSIMAP3D.focus(id);
    if (state.apercu || (state.depSel && state.depSel !== v.departement)) selectDep(v.departement, false);
    map.flyTo(v.coords, Math.max(map.getZoom(), 12), { duration: 0.8 });
    map.once("moveend", () => markers[id].openPopup());
  }

  function setActive(id, rerender = true) {
    state.active = id;
    history.replaceState(null, "", id ? `#commune=${id}` : location.pathname + location.search);
    VILLES.forEach((v) => {
      const el = markers[v.id].getElement()?.querySelector(".c-marker");
      if (el) el.classList.toggle("is-active", v.id === id);
    });
    document.querySelectorAll(".city").forEach((el) => el.classList.toggle("active", el.dataset.city === id));
    if (rerender) render();
  }

  // Départements
  $("#division-chips").innerHTML = DIVISIONS.map((d) =>
    `<button class="chip" aria-pressed="true" data-division="${esc(d.nom)}" style="--c:${d.couleur}"><span class="dot"></span>${esc(d.nom)}</button>`
  ).join("");
  $("#division-chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-division]");
    if (!b) return;
    const d = b.dataset.division;
    if (state.apercu) { selectDep(d); return; }
    state.depSel = null;
    if (state.divisions.size === DIVISIONS.length) state.divisions = new Set([d]);
    else if (state.divisions.has(d)) state.divisions.delete(d);
    else state.divisions.add(d);
    if (state.divisions.size === 0) state.divisions = new Set(DIVISIONS.map((x) => x.nom));
    syncChips();
    render();
  });
  function syncChips() {
    document.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(state.divisions.has(c.dataset.division))));
  }

  $("#type-filters").addEventListener("change", (e) => {
    state.couches[e.target.value] = e.target.checked;
    render();
  });
  $("#calques").addEventListener("change", (e) => {
    if (e.target.type !== "checkbox") return;
    state.calques[e.target.value] = e.target.checked;
    render();
  });
  $("#rayon").addEventListener("input", (e) => {
    state.rayon = Number(e.target.value);
    $("#rayon-val").textContent = `${state.rayon} km`;
    render();
  });

  let t;
  $("#search").addEventListener("input", (e) => {
    clearTimeout(t);
    t = setTimeout(() => {
      state.q = e.target.value.trim();
      if (state.q) { state.apercu = false; state.depSel = null; }
      render();
      const visible = VILLES.filter(matches);
      if (state.q && visible.length === 1) focusCity(visible[0].id);
    }, 150);
  });

  $("#reset-filters").addEventListener("click", () => {
    state.divisions = new Set(DIVISIONS.map((d) => d.nom));
    state.couches = { ceg: true, asso: true, inconnue: false };
    state.statuts = new Set(STATUTS);
    state.calques = { reco: true, liens: true, zones: true, couverture: true };
    state.rayon = 50;
    state.couleurDep = "zones";
    state.apercu = true;
    state.depSel = null;
    document.querySelectorAll("#couleur-dep input").forEach((x) => (x.checked = x.value === "zones"));
    $("#rayon").value = 50;
    $("#rayon-val").textContent = "50 km";
    state.q = "";
    $("#search").value = "";
    document.querySelectorAll("#type-filters input, #calques input").forEach((x) => (x.checked = x.value !== "inconnue"));
    syncChips();
    render();
  });

  $("#reset-view").addEventListener("click", () => goOverview());

  /* ---------------- Trajet ---------------- */
  const options = VILLES.slice().sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    .map((v) => `<option value="${v.id}">${esc(v.nom)}</option>`).join("");
  $("#route-from").insertAdjacentHTML("beforeend", options);
  $("#route-to").insertAdjacentHTML("beforeend", options);
  $("#route-from").addEventListener("change", (e) => setRoute("from", e.target.value));
  $("#route-to").addEventListener("change", (e) => setRoute("to", e.target.value));
  $("#route-swap").addEventListener("click", () => {
    const { from, to } = state.route;
    state.route = { from: to, to: from };
    $("#route-from").value = state.route.from;
    $("#route-to").value = state.route.to;
    computeRoute();
  });

  function setRoute(which, id) {
    state.route[which] = id || "";
    $("#route-from").value = state.route.from;
    $("#route-to").value = state.route.to;
    if (which === "from" && id && !state.route.to) openSidebarOnMobile();
    computeRoute();
  }
  function clearRoute() {
    state.route = { from: "", to: "" };
    $("#route-from").value = "";
    $("#route-to").value = "";
    computeRoute();
  }

  const fmtDuree = (h) => {
    const min = Math.round(h * 60);
    const hh = Math.floor(min / 60), mm = min % 60;
    return hh ? `${hh} h ${String(mm).padStart(2, "0")}` : `${mm} min`;
  };

  let routeReq = 0;
  async function computeRoute() {
    routeLayer.clearLayers();
    render();
    const out = $("#route-result");
    const a = byId[state.route.from], b = byId[state.route.to];
    emit("route", null);
    if (!a || !b || a === b) {
      out.hidden = !(a || b);
      out.innerHTML = a || b ? `<div class="note">Choisis ${a ? "une commune d'arrivée" : "une commune de départ"}${a === b && a ? " différente" : ""}.</div>
        <div class="actions"><button class="link-btn" id="route-clear">Effacer</button></div>` : "";
      return;
    }
    const req = ++routeReq;
    const vol = map.distance(a.coords, b.coords) / 1000;
    out.hidden = false;
    out.innerHTML = `<div class="note">Calcul de l'itinéraire…</div>`;
    const straight = L.polyline([a.coords, b.coords], { color: "#2563eb", weight: 3, dashArray: "6 8", opacity: 0.7 }).addTo(routeLayer);
    map.flyToBounds(straight.getBounds().pad(0.3), { duration: 0.8 });

    let road = null;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 7000);
      const url = `https://router.project-osrm.org/route/v1/driving/${a.coords[1]},${a.coords[0]};${b.coords[1]},${b.coords[0]}?overview=full&geometries=geojson`;
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      const data = await res.json();
      if (data.code === "Ok" && data.routes?.length) road = data.routes[0];
    } catch (_) { /* hors ligne : estimation */ }
    if (req !== routeReq) return;

    let dist, hVoiture, estime = false;
    if (road) {
      routeLayer.clearLayers();
      const line = L.geoJSON(road.geometry, { style: { color: "#2563eb", weight: 5, opacity: 0.85 } }).addTo(routeLayer);
      map.flyToBounds(line.getBounds().pad(0.2), { duration: 0.6 });
      dist = road.distance / 1000;
      hVoiture = road.duration / 3600;
      emit("route", { from: a.id, to: b.id, geometry: road.geometry, estime: false });
    } else {
      dist = vol * FALLBACK_ROAD_FACTOR;
      hVoiture = dist / FALLBACK_SPEED;
      estime = true;
      emit("route", { from: a.id, to: b.id, geometry: { type: "LineString", coordinates: [[a.coords[1], a.coords[0]], [b.coords[1], b.coords[0]]] }, estime: true });
    }
    out.innerHTML = `
      <div><strong>${esc(a.nom)}</strong> → <strong>${esc(b.nom)}</strong></div>
      <div class="big">${estime ? "≈ " : ""}${fmtKm(dist)}</div>
      <div class="row"><span>🚗 Voiture</span><b>${estime ? "≈ " : ""}${fmtDuree(hVoiture)}</b></div>
      <div class="row"><span>🚌 Bus (estimation)</span><b>≈ ${fmtDuree(hVoiture * BUS_FACTOR)}</b></div>
      <div class="row"><span>📏 À vol d'oiseau</span><b>${fmtKm(vol)}</b></div>
      <div class="note">${estime ? "Service d'itinéraire indisponible : distance et durée estimées." : "Itinéraire routier calculé avec OSRM (données OpenStreetMap)."}</div>
      <div class="actions"><button class="link-btn" id="route-clear">Effacer le trajet</button></div>`;
  }
  $("#route-result").addEventListener("click", (e) => { if (e.target.id === "route-clear") clearRoute(); });

  /* ---------------- Mobile ---------------- */
  function openSidebarOnMobile() { $("#sidebar").classList.add("open"); }
  function closeSidebarOnMobile() { $("#sidebar").classList.remove("open"); }
  $("#open-sidebar").addEventListener("click", openSidebarOnMobile);
  $("#close-sidebar").addEventListener("click", closeSidebarOnMobile);

  /* ---------------- Couleur des départements ---------------- */
  $("#couleur-dep").addEventListener("change", (e) => {
    state.couleurDep = e.target.value;
    if (!state.calques.zones) { state.calques.zones = true; syncCalques(); }
    render();
  });
  function syncCalques() {
    document.querySelectorAll("#calques input[type=checkbox]").forEach((x) => (x.checked = !!state.calques[x.value]));
    document.querySelectorAll("#couleur-dep input").forEach((x) => (x.checked = x.value === state.couleurDep));
    document.querySelectorAll("#type-filters input").forEach((x) => (x.checked = !!state.couches[x.value]));
    $("#rayon").value = state.rayon;
    $("#rayon-val").textContent = `${state.rayon} km`;
  }

  /* ---------------- Mode présentation ---------------- */
  const allDeps = () => new Set(DIVISIONS.map((d) => d.nom));
  const fitTo = (deps) => {
    const pts = VILLES.filter((v) => deps.includes(v.departement)).map((v) => v.coords);
    if (pts.length) map.flyToBounds(L.latLngBounds(pts).pad(0.45), { maxZoom: 10, duration: 1 });
  };
  const STEPS = [
    () => {
      const n = VILLES.reduce((t, v) => t + v.ceg.length, 0);
      const c = VILLES.filter((v) => v.ceg.length).length;
      return {
        title: `${n} classes sportives de basket`,
        text: `Elles sont réparties dans ${c} localités des 12 départements. Ce sont les viviers de talents que la future ligue doit alimenter.`,
        set: { couches: { ceg: true, asso: false, inconnue: false }, calques: { reco: false, liens: false, zones: true, couverture: false }, couleurDep: "aucune" },
        fly: () => map.flyToBounds(beninBounds, { duration: 1 }),
      };
    },
    () => {
      const st = Object.keys(GROUPES).map(groupeStats).filter((x) => x.classes);
      const total = st.reduce((t, x) => t + x.assoc, 0);
      const manque = st.filter((x) => x.ratio < 1).map((x) => `${x.g} (${x.assoc} pour ${x.classes} classes)`);
      const trop = st.filter((x) => x.ratio >= 3).map((x) => `${x.g} (${x.assoc} pour ${x.classes})`);
      return {
        title: `${total} associations affiliées, mal réparties`,
        text: `${manque.length ? `Il manque des associations en ${manque.join(", ")}. ` : ""}${trop.length ? `À l'inverse, elles se concentrent en ${trop.join(", ")}.` : ""}`,
        set: { couches: { ceg: true, asso: true, inconnue: false }, calques: { reco: false, liens: false, zones: true, couverture: false }, couleurDep: "ratio" },
        fly: () => map.flyToBounds(beninBounds, { duration: 1 }),
      };
    },
    () => {
      const deps = ["Mono", "Couffo"];
      const st = groupeStats("Mono-Couffo");
      const p = computePoles().filter((x) => deps.includes(x.departement));
      return {
        title: "Exemple : le Mono-Couffo",
        text: `${st.classes} classes sportives pour seulement ${st.assoc} associations. L'OBSSU regroupe déjà les communes du Mono en deux blocs (Grand-Popo/Comè et Lokossa/Athiémé) : la carte propose ${p.length} pôles de référence pour le Mono et le Couffo.`,
        set: { couches: { ceg: true, asso: true, inconnue: false }, calques: { reco: true, liens: true, zones: true, couverture: true }, couleurDep: "aucune", divisions: new Set(deps) },
        fly: () => fitTo(deps),
      };
    },
    () => {
      const p = computePoles();
      const aCreer = p.filter((x) => !x.existant).length;
      return {
        title: `Proposition : ${p.length} pôles de référence`,
        text: `Au moins un pôle par département, qui regroupe les classes sportives situées à moins de ${state.rayon} km. ${aCreer} de ces pôles n'ont encore aucune association localisée : c'est là qu'une association de référence est à créer ou à rattacher.`,
        set: { couches: { ceg: true, asso: true, inconnue: false }, calques: { reco: true, liens: true, zones: true, couverture: true }, couleurDep: "aucune" },
        fly: () => map.flyToBounds(beninBounds, { duration: 1 }),
      };
    },
    () => ({
      title: "La future ligue : 4 zones",
      text: "Nord-Ouest, Nord-Est, Sud-Ouest et Sud-Est, puis play-offs Nord et Sud et une finale nationale. Le découpage affiché est une proposition, à valider avec la Fédération et l'OBSSU.",
      set: { couches: { ceg: true, asso: true, inconnue: false }, calques: { reco: false, liens: false, zones: true, couverture: false }, couleurDep: "zones" },
      fly: () => map.flyToBounds(beninBounds, { duration: 1 }),
    }),
  ];
  function presShow(i) {
    presIndex = Math.max(0, Math.min(STEPS.length - 1, i));
    const step = STEPS[presIndex]();
    map.closePopup();
    state.couches = { ...step.set.couches };
    state.calques = { ...step.set.calques };
    state.couleurDep = step.set.couleurDep;
    state.divisions = step.set.divisions || allDeps();
    state.apercu = false; state.depSel = null;
    state.q = "";
    syncChips(); syncCalques();
    render();
    step.fly();
    $("#pres-step").textContent = `${presIndex + 1} / ${STEPS.length}`;
    $("#pres-title").textContent = step.title;
    $("#pres-text").textContent = step.text;
    $("#pres-prev").disabled = presIndex === 0;
    $("#pres-next").textContent = presIndex === STEPS.length - 1 ? "Terminer" : "Suivant ▶";
  }
  function presStart() {
    if (window.TSIMAP3D && window.TSIMAP3D.active) document.getElementById("toggle3d").click();
    presSaved = { couches: { ...state.couches }, calques: { ...state.calques }, couleurDep: state.couleurDep, divisions: new Set(state.divisions), q: state.q, apercu: state.apercu, depSel: state.depSel };
    document.body.classList.add("presenting");
    $("#presenter").hidden = false;
    setTimeout(() => { map.invalidateSize(); presShow(0); }, 50);
  }
  function presEnd() {
    if (presIndex < 0) return;
    presIndex = -1;
    document.body.classList.remove("presenting");
    $("#presenter").hidden = true;
    Object.assign(state, presSaved);
    syncChips(); syncCalques();
    setTimeout(() => { map.invalidateSize(); render(); map.flyToBounds(beninBounds, { duration: 0.8 }); }, 50);
  }
  $("#present").addEventListener("click", presStart);
  $("#pres-prev").addEventListener("click", () => presShow(presIndex - 1));
  $("#pres-next").addEventListener("click", () => (presIndex === STEPS.length - 1 ? presEnd() : presShow(presIndex + 1)));
  $("#pres-exit").addEventListener("click", presEnd);
  document.addEventListener("keydown", (e) => {
    if (presIndex < 0) return;
    if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); $("#pres-next").click(); }
    if (e.key === "ArrowLeft") presShow(presIndex - 1);
    if (e.key === "Escape") presEnd();
  });

  /* ---------------- Export PDF (impression de la vue en cours) ---------------- */
  $("#export-pdf").addEventListener("click", () => {
    const center = map.getCenter(), zoom = map.getZoom();
    $("#print-date").textContent = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    $("#print-subtitle").textContent = presIndex >= 0 ? $("#pres-title").textContent : "";
    document.body.classList.add("printing");
    map.invalidateSize();
    map.setView(center, zoom, { animate: false });
    let done = false;
    const go = () => { if (done) return; done = true; setTimeout(() => window.print(), 300); };
    map.once("load", go);
    tiles.once("load", go);
    setTimeout(go, 2500);
  });
  window.addEventListener("afterprint", () => {
    if (!document.body.classList.contains("printing")) return;
    const center = map.getCenter(), zoom = map.getZoom();
    document.body.classList.remove("printing");
    map.invalidateSize();
    map.setView(center, zoom, { animate: false });
  });

  /* ---------------- API partagée avec la vue 3D (map3d.js) ---------------- */
  function emit(name, detail) { document.dispatchEvent(new CustomEvent("tsimap:" + name, { detail })); }
  window.TSIMAP = {
    villes: VILLES, divisions: DIVISIONS, couleur: COULEUR, state, byId, typeOf, teamsFor, popupHtml,
    visible: () => VILLES.filter(matches), focus: focusCity, map2d: map, beninBounds, esc,
    poles: () => POLES,
  };

  // Les navigateurs peuvent restaurer d'anciennes cases cochées au rechargement : on les remet d'accord avec l'état
  syncCalques();
  render();
  const fromHash = (location.hash.match(/commune=([\w-]+)/) || [])[1];
  if (fromHash && byId[fromHash]) setTimeout(() => focusCity(fromHash), 300);
})();
