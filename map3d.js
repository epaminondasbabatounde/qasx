/* TSIMAP — vue 3D (MapLibre GL + OpenFreeMap, sans clé API)
 *
 * MapLibre n'est chargé qu'au premier clic sur « Vue 3D » : la vue 2D reste légère.
 * Les filtres, la liste, la recherche et les trajets du panneau s'appliquent aussi en 3D.
 */
(function () {
  "use strict";

  const MAPLIBRE = {
    js: "https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.js",
    jsSri: "sha384-nXMl9YiLoSG5KBPTFgvxVuIqQQcqIvo0bFrvoEaGJC6r7IibIzF1S36Zbf/sKBtL",
    css: "https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.css",
    cssSri: "sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK",
  };
  const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty"; // OpenFreeMap : gratuit, sans clé
  // Altitudes (Terrarium, AWS Open Data) — gratuit, sans clé
  const TERRAIN_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

  const COLUMN_RADIUS_KM = 7;     // rayon des colonnes
  const MAX_COLUMN_M = 90000;     // hauteur de la plus haute colonne (mètres "carte")
  const MIN_COLUMN_M = 4000;      // petite base pour les villes à 0
  const TOUR_STEP_MS = 5000;      // durée d'un arrêt en mode présentation

  const T = window.TSIMAP;
  const $ = (s) => document.querySelector(s);

  /* ---------------- Mesures possibles pour la hauteur ---------------- */
  // Mesures de base + toutes les clés numériques trouvées dans `stats` (data.js)
  const METRICS = [
    { id: "classes", label: "Classes sportives", unit: "classe(s)", value: (v) => T.teamsFor(v).length },
    { id: "associations", label: "Associations localisées", unit: "association(s)", value: (v) => v.associations.length },
  ];
  const statKeys = new Set();
  T.villes.forEach((v) => Object.keys(v.extraStats || {}).forEach((k) => typeof v.stats[k] === "number" && statKeys.add(k)));
  statKeys.forEach((k) => METRICS.push({
    id: "stats." + k,
    label: k.charAt(0).toUpperCase() + k.slice(1),
    unit: k,
    value: (v) => (v.stats && typeof v.stats[k] === "number" ? v.stats[k] : 0),
  }));

  const view = {
    active: false,
    map: null,
    ready: false,
    metric: METRICS[0],
    relief: false,
    popup: null,
    labels: [],
    tour: null,
    route: null,
  };

  /* ---------------- Chargement de MapLibre ---------------- */
  let loading = null;
  function loadMapLibre() {
    if (window.maplibregl) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const css = document.createElement("link");
      Object.assign(css, { rel: "stylesheet", href: MAPLIBRE.css, integrity: MAPLIBRE.cssSri, crossOrigin: "anonymous" });
      document.head.appendChild(css);
      const js = document.createElement("script");
      Object.assign(js, { src: MAPLIBRE.js, integrity: MAPLIBRE.jsSri, crossOrigin: "anonymous" });
      js.onload = resolve;
      js.onerror = () => reject(new Error("Impossible de charger MapLibre (connexion ?)"));
      document.head.appendChild(js);
    });
    return loading;
  }

  /* ---------------- Données GeoJSON ---------------- */
  function circle([lat, lng], radiusKm, steps = 6) {
    // hexagone (6 côtés) : plus lisible qu'un cercle en 3D
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2 + Math.PI / 6;
      const dLat = (radiusKm / 111.32) * Math.sin(a);
      const dLng = (radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.cos(a);
      pts.push([lng + dLng, lat + dLat]);
    }
    return pts;
  }

  function columnsGeoJSON() {
    const visible = T.visible();
    const values = visible.map((v) => view.metric.value(v));
    const max = Math.max(1, ...values);
    return {
      type: "FeatureCollection",
      features: visible.map((v, i) => ({
        type: "Feature",
        id: i,
        properties: {
          id: v.id,
          nom: v.nom,
          valeur: values[i],
          hauteur: values[i] > 0 ? Math.max(MIN_COLUMN_M * 2, (values[i] / max) * MAX_COLUMN_M) : MIN_COLUMN_M,
          couleur: T.couleur[v.division] || "#555",
        },
        geometry: { type: "Polygon", coordinates: [circle(v.coords, COLUMN_RADIUS_KM)] },
      })),
    };
  }

  function beninMask() {
    const ring = window.TSIMAP_BENIN.geometry.coordinates[0];
    return {
      type: "Feature",
      geometry: { type: "Polygon", coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]], ring] },
    };
  }

  /* ---------------- Création de la carte 3D ---------------- */
  function createMap() {
    const c = T.map2d.getCenter();
    const map = new maplibregl.Map({
      container: "map3d",
      style: STYLE_URL,
      center: [c.lng, c.lat],
      zoom: Math.max(6, T.map2d.getZoom() - 0.6),
      pitch: 55,
      bearing: -12,
      maxPitch: 75,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-right");

    map.on("load", () => {
      // Voile autour du Bénin + contour
      map.addSource("benin-mask", { type: "geojson", data: beninMask() });
      map.addLayer({ id: "benin-mask", type: "fill", source: "benin-mask", paint: { "fill-color": "#1c1c1a", "fill-opacity": 0.28 } });
      map.addSource("benin", { type: "geojson", data: window.TSIMAP_BENIN });
      map.addLayer({ id: "benin-line", type: "line", source: "benin", paint: { "line-color": "#c2410c", "line-width": 2.5 } });

      // Trajet
      map.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "route", type: "line", source: "route", filter: ["!", ["get", "estime"]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#2563eb", "line-width": 5, "line-opacity": 0.9 },
      });
      map.addLayer({ // trajet estimé (service d'itinéraire indisponible) : pointillés
        id: "route-estime", type: "line", source: "route", filter: ["get", "estime"],
        paint: { "line-color": "#2563eb", "line-width": 4, "line-opacity": 0.8, "line-dasharray": [2, 2] },
      });

      // Colonnes 3D
      map.addSource("villes", { type: "geojson", data: columnsGeoJSON() });
      map.addLayer({
        id: "colonnes",
        type: "fill-extrusion",
        source: "villes",
        paint: {
          "fill-extrusion-color": ["get", "couleur"],
          // Les colonnes raccourcissent quand on zoome, pour ne pas boucher la vue de près
          "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"],
            6, ["get", "hauteur"],
            8, ["*", ["get", "hauteur"], 0.45],
            10, ["*", ["get", "hauteur"], 0.15],
            13, ["*", ["get", "hauteur"], 0.03]],
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 0.88,
          "fill-extrusion-vertical-gradient": true,
        },
      });
      // Contour lumineux de la colonne survolée / sélectionnée
      map.addLayer({
        id: "colonnes-hover",
        type: "line",
        source: "villes",
        paint: { "line-color": "#c2410c", "line-width": 3, "line-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 1, 0] },
      });

      view.ready = true;
      refresh();
      if (view.route) setRoute(view.route);
      if (view.relief) applyRelief(true);
    });

    // Survol + clic sur une colonne
    let hovered = null;
    map.on("mousemove", "colonnes", (e) => {
      map.getCanvas().style.cursor = "pointer";
      const f = e.features[0];
      if (hovered !== null) map.setFeatureState({ source: "villes", id: hovered }, { hover: false });
      hovered = f.id;
      map.setFeatureState({ source: "villes", id: hovered }, { hover: true });
    });
    map.on("mouseleave", "colonnes", () => {
      map.getCanvas().style.cursor = "";
      if (hovered !== null) map.setFeatureState({ source: "villes", id: hovered }, { hover: false });
      hovered = null;
    });
    map.on("click", "colonnes", (e) => {
      stopTour();
      openPopup(e.features[0].properties.id);
    });
    map.on("dragstart", stopTour);
    map.on("error", (e) => {
      // Les tuiles de relief manquantes en mer sont normales ; on n'affiche que les vraies erreurs
      if (e && e.error && !/terrain|elevation/i.test(String(e.error.message || ""))) console.warn("[3D]", e.error.message || e.error);
    });
    return map;
  }

  /* ---------------- Étiquettes (nom + valeur) ---------------- */
  function renderLabels() {
    view.labels.forEach((m) => m.remove());
    view.labels = [];
    T.visible().forEach((v) => {
      const val = view.metric.value(v);
      const el = document.createElement("button");
      el.className = "label3d";
      el.type = "button";
      el.innerHTML = `<b>${T.esc(v.nom)}</b><span>${val} ${T.esc(view.metric.unit)}</span>`;
      el.addEventListener("click", (ev) => { ev.stopPropagation(); stopTour(); openPopup(v.id); });
      view.labels.push(new maplibregl.Marker({ element: el, anchor: "top", offset: [0, 10] }).setLngLat([v.coords[1], v.coords[0]]).addTo(view.map));
    });
    toggleLabelsForZoom();
  }
  function toggleLabelsForZoom() {
    if (!view.map) return;
    document.getElementById("map3d").classList.toggle("labels-hidden", view.map.getZoom() < 7.2);
  }

  /* ---------------- Mise à jour ---------------- */
  function refresh() {
    if (!view.ready) return;
    view.map.getSource("villes").setData(columnsGeoJSON());
    renderLabels();
    renderLegend();
  }

  function renderLegend() {
    const visible = T.visible();
    const values = visible.map((v) => view.metric.value(v));
    const total = values.reduce((a, b) => a + b, 0);
    const top = visible.map((v, i) => [v, values[i]]).sort((a, b) => b[1] - a[1]).slice(0, 3).filter(([, n]) => n > 0);
    $("#legend3d").innerHTML = `
      <div class="l3-title">Hauteur : ${T.esc(view.metric.label)}</div>
      <div class="l3-row">Total affiché : <b>${total}</b></div>
      ${top.length ? `<div class="l3-row">En tête : ${top.map(([v, n]) => `${T.esc(v.nom)} (${n})`).join(", ")}</div>` : ""}
      <div class="l3-note">Couleur = département · clic sur une colonne pour la fiche</div>`;
  }

  /* ---------------- Fiche ville ---------------- */
  function openPopup(id) {
    const v = T.byId[id];
    if (!v) return;
    if (view.popup) view.popup.remove();
    view.popup = new maplibregl.Popup({ maxWidth: "320px", offset: 14, className: "popup3d" })
      .setLngLat([v.coords[1], v.coords[0]])
      .setHTML(T.popupHtml(v))
      .addTo(view.map);
  }

  function focus(id, duration = 1600) {
    const v = T.byId[id];
    if (!v || !view.map) return;
    stopTour();
    view.map.flyTo({ center: [v.coords[1], v.coords[0]], zoom: 9.6, pitch: 62, bearing: view.map.getBearing() + 25, duration, essential: true });
    view.map.once("moveend", () => openPopup(id));
  }

  /* ---------------- Relief ---------------- */
  function applyRelief(on) {
    view.relief = on;
    if (!view.ready) return;
    const map = view.map;
    if (on) {
      if (!map.getSource("dem")) {
        map.addSource("dem", { type: "raster-dem", tiles: [TERRAIN_TILES], tileSize: 256, encoding: "terrarium", maxzoom: 14,
          attribution: 'Relief : <a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles</a>' });
        map.addSource("dem-hs", { type: "raster-dem", tiles: [TERRAIN_TILES], tileSize: 256, encoding: "terrarium", maxzoom: 14 });
        map.addLayer({ id: "hillshade", type: "hillshade", source: "dem-hs", paint: { "hillshade-exaggeration": 0.45, "hillshade-shadow-color": "#4b3b2a" } }, "benin-mask");
      }
      map.setLayoutProperty("hillshade", "visibility", "visible");
      map.setTerrain({ source: "dem", exaggeration: 2.5 });
    } else {
      map.setTerrain(null);
      if (map.getLayer("hillshade")) map.setLayoutProperty("hillshade", "visibility", "none");
    }
  }

  /* ---------------- Trajet ---------------- */
  function setRoute(detail) {
    view.route = detail;
    if (!view.ready) return;
    view.map.getSource("route").setData(detail
      ? { type: "Feature", properties: { estime: !!detail.estime }, geometry: detail.geometry }
      : { type: "FeatureCollection", features: [] });
    if (detail && view.active) {
      const coords = detail.geometry.coordinates;
      const b = coords.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
      view.map.fitBounds(b, { padding: 80, pitch: 55, duration: 1200 });
    }
  }

  /* ---------------- Mode présentation ---------------- */
  function startTour() {
    const villes = T.visible().slice().sort((a, b) => b.coords[0] - a.coords[0]); // du nord au sud
    if (!villes.length) return;
    let i = 0;
    $("#tour3d").textContent = "■ Arrêter";
    $("#tour3d").classList.add("on");
    const step = () => {
      const v = villes[i % villes.length];
      if (view.popup) view.popup.remove();
      view.map.flyTo({ center: [v.coords[1], v.coords[0]], zoom: 9.2, pitch: 64, bearing: -30 + ((i * 37) % 80), duration: 2600, essential: true });
      view.map.once("moveend", () => { if (view.tour) openPopup(v.id); });
      i++;
      view.tour = setTimeout(step, TOUR_STEP_MS);
    };
    view.tour = setTimeout(step, 0);
  }
  function stopTour() {
    if (!view.tour) return;
    clearTimeout(view.tour);
    view.tour = null;
    $("#tour3d").textContent = "▶ Présentation";
    $("#tour3d").classList.remove("on");
  }

  /* ---------------- Bascule 2D / 3D ---------------- */
  async function toggle() {
    const btn = $("#toggle3d");
    if (view.active) {
      // retour en 2D, au même endroit
      stopTour();
      view.active = false;
      document.body.classList.remove("is-3d");
      btn.textContent = "Vue 3D";
      btn.setAttribute("aria-pressed", "false");
      if (view.map) {
        const c = view.map.getCenter();
        T.map2d.invalidateSize();
        T.map2d.setView([c.lat, c.lng], Math.round(view.map.getZoom() + 0.6), { animate: false });
      }
      return;
    }
    btn.disabled = true;
    btn.textContent = "Chargement…";
    try {
      await loadMapLibre();
    } catch (e) {
      btn.disabled = false;
      btn.textContent = "Vue 3D";
      alert(e.message);
      return;
    }
    view.active = true;
    document.body.classList.add("is-3d");
    btn.disabled = false;
    btn.textContent = "Vue 2D";
    btn.setAttribute("aria-pressed", "true");
    if (!view.map) {
      view.map = createMap();
      view.map.on("zoom", toggleLabelsForZoom);
    } else {
      view.map.resize();
      const c = T.map2d.getCenter();
      view.map.jumpTo({ center: [c.lng, c.lat], zoom: Math.max(6, T.map2d.getZoom() - 0.6) });
      refresh();
    }
  }

  /* ---------------- Liaison avec l'interface ---------------- */
  $("#metric3d").innerHTML = METRICS.map((m) => `<option value="${m.id}">${T.esc(m.label)}</option>`).join("");
  $("#metric3d").addEventListener("change", (e) => {
    view.metric = METRICS.find((m) => m.id === e.target.value) || METRICS[0];
    refresh();
  });
  $("#relief3d").addEventListener("change", (e) => applyRelief(e.target.checked));
  $("#tour3d").addEventListener("click", () => (view.tour ? stopTour() : startTour()));
  $("#toggle3d").addEventListener("click", toggle);
  $("#reset-view").addEventListener("click", () => {
    if (!view.active || !view.map) return;
    stopTour();
    if (view.popup) view.popup.remove();
    const b = T.beninBounds;
    view.map.fitBounds([[b.getWest(), b.getSouth()], [b.getEast(), b.getNorth()]], { pitch: 55, bearing: -12, padding: 30, duration: 1200 });
  });

  document.addEventListener("tsimap:render", refresh);
  document.addEventListener("tsimap:route", (e) => setRoute(e.detail));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") stopTour(); });

  window.TSIMAP3D = {
    get active() { return view.active; },
    focus,
    closePopups: () => view.popup && view.popup.remove(),
    toggle,
  };
})();
