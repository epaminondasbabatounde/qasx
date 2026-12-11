/* Calque « Proposition réunion » : répartition des clubs décidée en réunion (proposition-data.js).
 * Bouton « ★ Proposition » dans la barre de la carte, ou lien direct : index.html#proposition */
(function () {
  "use strict";
  const P = window.TSIMAP_PROPOSITION;
  const T = window.TSIMAP;
  if (!P || !T || !window.L) return;

  const map = T.map2d;
  const esc = T.esc;
  const byId = T.byId;

  const STATUTS = {
    "retenu":       { label: "Club retenu",            couleur: "#15803d" },
    "a-choisir":    { label: "Association à choisir",  couleur: "#d97706" },
    "a-constituer": { label: "Clubs à constituer (regroupement)", couleur: "#2563eb" },
    "a-creer":      { label: "Association à créer",    couleur: "#dc2626" },
  };

  const CLUBS = P.clubs.map((c, i) => ({ ...c, id: "pc" + i, ville: byId[c.commune], rattaches: c.rattaches || [], candidats: c.candidats || [], equipes: c.equipes || [] }));
  const NOMS = P.nomsEquipes || {};
  const sensTxt = (n) => { const x = NOMS[n]; return x ? `${x.sens} (${x.mot})` : ""; };
  CLUBS.filter((c) => !c.ville).forEach((c) => console.warn("Proposition : commune inconnue dans data.js →", c.commune));

  const st = { on: false, conf: "Tous", fade: true, onglet: "repartition", reduit: false };

  /* ---------- Calques ---------- */
  map.createPane("propLinks").style.zIndex = 640;
  map.createPane("propPane").style.zIndex = 660;
  const layer = L.layerGroup();
  const markers = {};

  function equipesTxt(c) {
    if (!c.equipes.length) return titre(c);
    return c.equipes[0] + (c.equipes.length > 1 ? ` +${c.equipes.length - 1}` : "");
  }
  // Ce qui reste à décider côté associations (affiché en second)
  function assoTxt(c) {
    if (c.statut === "retenu") return "Association : " + c.club;
    if (c.statut === "a-creer") return "Association à créer";
    if (c.statut === "a-constituer") return `Regroupement de ${c.candidats.length} associations`;
    return `À choisir : ${c.candidats.slice(0, 5).join(", ")}${c.candidats.length > 5 ? "…" : ""}`;
  }

  function titre(c) {
    if (c.statut === "retenu") return c.club;
    if (c.statut === "a-creer") return "Association à créer";
    if (c.statut === "a-constituer") return `${c.places} clubs à constituer`;
    return c.candidats.length === 1 ? c.candidats[0] : `À choisir (${c.candidats.length})`;
  }

  function popup(c) {
    const s = STATUTS[c.statut];
    const ratt = c.rattaches.map((id) => byId[id]).filter(Boolean);
    return `<div class="pop prop-pop">
      <h3>${esc(c.ville.nom)}</h3>
      <div class="meta"><span class="div-badge" style="--c:${s.couleur}">${esc(s.label)}</span>
        <span>${esc(c.departement)} · conférence ${esc(c.conference)}</span>
        <span>${c.places ? `${c.places} place${c.places > 1 ? "s" : ""}` : "place non comptée"}</span></div>
      ${c.equipes.length ? `<div class="sec-title">Équipe${c.equipes.length > 1 ? "s" : ""} de la ligue (BOY / GIRL)</div>
        ${c.equipes.map((n) => `<div class="prop-club">${esc(n)}<small>${esc(sensTxt(n))}</small></div>`).join("")}` : ""}
      ${c.club ? `<div class="sec-title">Association retenue</div><div class="info small">${esc(c.club)}</div>` : ""}
      ${c.candidats.length ? `<div class="sec-title">${c.statut === "a-constituer" ? "Associations à regrouper" : "Associations candidates"} (${c.candidats.length})</div>
        <div class="info small">${c.candidats.map(esc).join(" · ")}</div>` : ""}
      ${ratt.length ? `<div class="sec-title">Classes sportives rattachées</div>
        <div class="info small">${ratt.map((v) => esc(v.nom)).join(" · ")}</div>` : ""}
    </div>`;
  }

  function visibles() {
    return CLUBS.filter((c) => c.ville && (st.conf === "Tous" || c.conference === st.conf));
  }

  function draw() {
    layer.clearLayers();
    Object.keys(markers).forEach((k) => delete markers[k]);
    visibles().forEach((c) => {
      const s = STATUTS[c.statut];
      c.rattaches.map((id) => byId[id]).filter(Boolean).forEach((v) => {
        L.polyline([v.coords, c.ville.coords], { pane: "propLinks", color: s.couleur, weight: 3, dashArray: "2 7", lineCap: "round", opacity: 0.9, interactive: false, className: `prop-link prop-link-${c.id}` }).addTo(layer);
        L.circleMarker(v.coords, { pane: "propLinks", radius: 5, color: s.couleur, weight: 2, fillColor: "#fff", fillOpacity: 1, className: `prop-link-pt prop-link-${c.id}` })
          .bindTooltip(`${esc(v.nom)} → ${esc(c.ville.nom)}`, { direction: "top" }).addTo(layer);
      });
      const n = c.places;
      const icon = L.divIcon({
        className: "",
        html: `<div class="prop-mk prop-${c.statut}" style="--c:${s.couleur}">
                 <span class="prop-dot">${c.statut === "retenu" ? "★" : c.statut === "a-creer" ? "+" : n}</span>
                 <span class="prop-lbl"><b>${esc(equipesTxt(c))}</b><small>${esc(c.ville.nom)}${c.statut === "retenu" ? " · " + esc(c.club) : ""}</small></span>
               </div>`,
        iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -14],
      });
      markers[c.id] = L.marker(c.ville.coords, { icon, pane: "propPane", zIndexOffset: 2000, title: c.ville.nom })
        .bindPopup(() => popup(c), { maxWidth: 360 }).addTo(layer);
    });
  }

  /* ---------- Panneau ---------- */
  const btn = document.createElement("button");
  btn.className = "map-btn prop-btn";
  btn.id = "proposition-btn";
  btn.setAttribute("aria-pressed", "false");
  btn.title = "Afficher la répartition des clubs décidée en réunion";
  btn.textContent = "★ Proposition Foundation";
  const tools = document.querySelector(".map-tools");
  tools.insertBefore(btn, tools.firstChild);

  const panel = document.createElement("aside");
  panel.className = "prop-panel";
  panel.id = "prop-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Proposition de répartition des clubs");
  document.querySelector(".map-wrap").appendChild(panel);

  function compte(conf) {
    const cs = CLUBS.filter((c) => c.conference === conf);
    const places = cs.reduce((n, c) => n + c.places, 0);
    const retenus = cs.filter((c) => c.statut === "retenu").reduce((n, c) => n + c.places, 0);
    return { places, retenus };
  }

  function bar(conf) {
    const { places, retenus } = compte(conf);
    const obj = P.objectifParConference || 15;
    return `<div class="prop-count">
      <div class="prop-count-top"><b>${conf}</b><span><b>${places}</b> / ${obj} places · ${retenus} club${retenus > 1 ? "s" : ""} déjà retenu${retenus > 1 ? "s" : ""}</span></div>
      <div class="prop-bar"><span style="width:${Math.min(100, (retenus / obj) * 100)}%;background:#15803d"></span><span style="width:${Math.min(100, ((places - retenus) / obj) * 100)}%;background:#f59e0b"></span></div>
    </div>`;
  }

  function repartition() {
    const parDep = {};
    visibles().forEach((c) => (parDep[c.conference + "|" + c.departement] ||= []).push(c));
    let html = "";
    ["Nord", "Sud"].filter((cf) => st.conf === "Tous" || st.conf === cf).forEach((cf) => {
      html += `<h4 class="prop-conf">Conférence ${cf}</h4>`;
      Object.entries(parDep).filter(([k]) => k.startsWith(cf + "|")).forEach(([k, cs]) => {
        const dep = k.split("|")[1];
        const n = cs.reduce((s, c) => s + c.places, 0);
        html += `<div class="prop-dep"><div class="prop-dep-h"><span class="dot" style="--c:${T.couleur[dep] || "#999"}"></span>${esc(dep)}<span class="muted">${n} place${n > 1 ? "s" : ""}</span></div>`;
        cs.forEach((c) => {
          const s = STATUTS[c.statut];
          const detail = assoTxt(c);
          html += `<button class="prop-row" data-prop="${c.id}">
            <span class="prop-pill" style="--c:${s.couleur}">${c.statut === "a-creer" ? "+" : c.places}</span>
            <span class="prop-row-txt"><b>${esc(c.ville.nom)} - ${esc(c.equipes.length ? c.equipes.join(", ") : titre(c))}</b>${detail ? `<small>${esc(detail)}</small>` : ""}</span>
          </button>`;
        });
        html += `</div>`;
      });
    });
    return html;
  }

  function equipesTab() {
    const rows = [];
    visibles().forEach((c) => c.equipes.forEach((n) => rows.push({ n, c })));
    const bloc = (titreBloc, filtre) => {
      const r = rows.filter(filtre);
      if (!r.length) return "";
      return `<h4 class="prop-conf">${titreBloc} (${r.length})</h4>` + r.map(({ n, c }) => `<button class="prop-row" data-prop="${c.id}">
          <span class="prop-pill" style="--c:${STATUTS[c.statut].couleur}">${c.conference[0]}</span>
          <span class="prop-row-txt"><b>${esc(n)}</b><small>${esc(c.ville.nom)} (${esc(c.departement)})</small><small class="prop-sens">${esc(sensTxt(n))}</small></span>
        </button>`).join("");
    };
    return `<p class="muted prop-intro">Chaque nom existe en BOY et en GIRL.</p>`
      + bloc("Noms de la Summer League", (x) => (NOMS[x.n] || {}).source === "Summer League")
      + bloc("Nouveaux noms", (x) => (NOMS[x.n] || {}).source !== "Summer League");
  }

  const liste = (arr) => `<ul class="prop-list">${arr.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;

  function renderPanel() {
    const legende = Object.values(STATUTS).map((s) => `<span><i style="--c:${s.couleur}"></i>${esc(s.label)}</span>`).join("");
    const nbEtapes = (P.presentation || []).length;
    const minutes = Math.max(1, Math.round((P.presentation || []).reduce((n, x) => n + duree(x), 0) / 60));
    const cats = P.simulation ? Object.entries(P.simulation.categories) : [];
    const moisCourt = (iso) => ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."][new Date(iso + "T12:00:00").getMonth()];
    panel.innerHTML = `
      <div class="prop-head">
        <div><b>Proposition Foundation</b><small>Répartition des clubs et format de la ligue</small></div>
        <div class="prop-head-btns">
          <button class="prop-txtbtn" id="prop-hide" aria-expanded="${!st.reduit}" title="${st.reduit ? "Rouvrir le panneau" : "Réduire le panneau : les équipes restent sur la carte"}">${st.reduit ? "Ouvrir ▾" : "Réduire ▴"}</button>
          <button class="prop-txtbtn" id="prop-close" title="Quitter la proposition et revenir à la carte des classes sportives">Fermer ✕</button>
        </div>
      </div>
      <div class="prop-body">
        <h4 class="prop-conf">Présenter</h4>
        <div class="prop-launch">
          ${nbEtapes ? `<button class="prop-card" id="prop-pres">
            <span class="prop-card-ico">▶</span>
            <span><b>Présenter la proposition</b><small>Les choix de répartition, région par région · ${nbEtapes} étapes, environ ${minutes} min</small></span>
          </button>` : ""}
          ${cats.length ? `<div class="prop-card prop-card-saison">
            <span class="prop-card-ico">⚽</span>
            <span><b>Voir une saison en mouvement</b><small>Les déplacements et les matchs animés sur la carte. Choisis la catégorie :</small>
              <span class="prop-cats">${cats.map(([c, v]) => `<button data-saison="${c}" title="Lancer la saison ${c} animée"><b>${c}</b><small>${moisCourt(v.debut)} à ${moisCourt(v.finale[1])}</small></button>`).join("")}</span>
            </span>
          </div>
          <div class="prop-card prop-card-b prop-card-c">
            <span class="prop-card-ico">✂️</span>
            <span><b>Option 3 : le format de la réunion, allégé</b><small>Même structure (divisions, playoffs, Final Four), mais sans la phase de conférence, avec des playoffs courts et un Final Four au centre : la moins chère des trois. Voir une saison :</small>
              <span class="prop-cats">${cats.map(([c]) => `<button data-saison="${c}" data-fmt="C" title="Lancer la saison ${c} en format réunion allégé"><b>${c}</b><small>allégé</small></button>`).join("")}</span>
            </span>
          </div>
          <div class="prop-card prop-card-b">
            <span class="prop-card-ico">💡</span>
            <span><b>Format alternatif : championnat régional</b><small>Une autre façon d'organiser la compétition pour réduire les coûts : on joue d'abord entre clubs voisins, les longs trajets seulement pour les phases finales. Voir une saison :</small>
              <span class="prop-cats">${cats.map(([c]) => `<button data-saison="${c}" data-fmt="B" title="Lancer la saison ${c} en format régional"><b>${c}</b><small>régional</small></button>`).join("")}</span>
              <button class="prop-link" id="prop-cmp">📊 Comparer les 3 formats (km, coûts, matchs)</button>
            </span>
          </div>
          <button class="prop-card" id="prop-sim">
            <span class="prop-card-ico prop-card-ico-sim">📅</span>
            <span><b>Simulation détaillée de la saison</b><small>Calendrier complet (dates, heures, lieux, scores), classements, playoffs, Final Four, déplacements et finances, pour U13, U16 et U18</small></span>
          </button>` : ""}
        </div>
        <h4 class="prop-conf">Explorer la répartition</h4>
        <div class="segmented prop-seg" role="radiogroup" aria-label="Conférence">
          ${["Tous", "Nord", "Sud"].map((c) => `<button role="radio" aria-checked="${st.conf === c}" data-conf="${c}">${c === "Tous" ? "Nord + Sud" : "Conférence " + c}</button>`).join("")}
        </div>
        ${st.conf !== "Sud" ? bar("Nord") : ""}${st.conf !== "Nord" ? bar("Sud") : ""}
        <div class="prop-tabs" role="tablist">
          <button role="tab" aria-selected="${st.onglet === "repartition"}" data-tab="repartition">Clubs</button>
          <button role="tab" aria-selected="${st.onglet === "equipes"}" data-tab="equipes">Noms d'équipes</button>
          <button role="tab" aria-selected="${st.onglet === "principes"}" data-tab="principes">Règles</button>
          <button role="tab" aria-selected="${st.onglet === "suspens"}" data-tab="suspens">À trancher</button>
        </div>
        <div class="prop-tabbody">
        ${st.onglet === "repartition" ? repartition()
          : st.onglet === "equipes" ? equipesTab()
          : st.onglet === "principes" ? `<h4 class="prop-conf">Principes de répartition</h4>${liste(P.principes)}<h4 class="prop-conf">Format de la ligue</h4>${liste(P.ligue)}`
          : `<h4 class="prop-conf">Points à trancher</h4>${liste(P.suspens)}`}
        </div>
      </div>
      <div class="prop-foot">
        <div class="prop-legend">${legende}</div>
        <label class="check"><input type="checkbox" id="prop-fade" ${st.fade ? "checked" : ""}/> Estomper le reste de la carte</label>
      </div>`;
  }


  const pad = () => (window.innerWidth > 820 && !st.reduit ? [380, 0] : [0, 0]);
  /* Étiquettes toujours visibles : on choisit pour chacune le côté (droite, gauche, dessus, dessous)
     où elle ne chevauche ni une autre étiquette ni un point. */
  function syncLabels() {
    if (!st.on) return;
    document.getElementById("map").classList.toggle("prop-compact", map.getZoom() < 8);
    const items = Object.values(markers).map((m) => ({ m, el: m.getElement(), p: map.latLngToContainerPoint(m.getLatLng()) }))
      .filter((x) => x.el).sort((a, b) => a.p.y - b.p.y);
    const taken = items.map(({ p }) => ({ x: p.x - 13, y: p.y - 13, w: 26, h: 26 }));
    // Zones à éviter : le panneau, la barre de boutons et les bords de la carte (poids fort)
    const box = document.getElementById("map").getBoundingClientRect();
    const zone = (el) => { if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height, k: 50 }; };
    const blocs = [zone(panel), zone(document.querySelector(".map-tools")), zone(document.getElementById("prop-presenter")),
      { x: -1000, y: -1000, w: 1000, h: 5000, k: 50 }, { x: box.width, y: -1000, w: 1000, h: 5000, k: 50 },
      { x: -1000, y: box.height, w: 5000, h: 1000, k: 50 }, { x: -1000, y: -1000, w: 5000, h: 1000, k: 50 }].filter(Boolean);
    const inter = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    items.forEach(({ el, p }) => {
      const lbl = el.querySelector(".prop-lbl");
      lbl.style.left = "0px"; lbl.style.top = "0px"; lbl.style.transform = "none";
      const w = lbl.offsetWidth, h = lbl.offsetHeight;
      const cands = [
        [p.x + 16, p.y - h / 2], [p.x - 16 - w, p.y - h / 2],
        [p.x - w / 2, p.y - 15 - h], [p.x - w / 2, p.y + 15],
        [p.x + 10, p.y - 12 - h], [p.x + 10, p.y + 12], [p.x - 10 - w, p.y - 12 - h], [p.x - 10 - w, p.y + 12],
      ].map(([x, y]) => ({ x, y, w, h }));
      let best = cands[0], bestScore = Infinity;
      for (const c of cands) {
        const sc = taken.reduce((n, t) => n + inter(c, t), 0) + blocs.reduce((n, t) => n + t.k * inter(c, t), 0);
        if (sc < bestScore) { best = c; bestScore = sc; }
        if (sc === 0) break;
      }
      taken.push(best);
      lbl.style.left = Math.round(best.x - (p.x - 13)) + "px";
      lbl.style.top = Math.round(best.y - (p.y - 13)) + "px";
    });
  }
  map.on("moveend zoomend", syncLabels);

  function apply() {
    document.body.classList.toggle("prop-on", st.on);
    document.getElementById("map").classList.toggle("prop-fade", st.on && st.fade);
    btn.setAttribute("aria-pressed", String(st.on));
    btn.classList.toggle("primary", st.on);
    panel.hidden = !st.on;
    panel.classList.toggle("is-reduit", st.reduit);
    if (st.on) { draw(); renderPanel(); if (!map.hasLayer(layer)) layer.addTo(map); requestAnimationFrame(syncLabels); }
    else if (map.hasLayer(layer)) map.removeLayer(layer);
  }

  function ouvrir() {
    if (window.TSIMAP3D && window.TSIMAP3D.active) document.getElementById("toggle3d").click();
    st.on = true;
    apply();
    const pts = visibles().map((c) => c.ville.coords);
    if (pts.length) map.flyToBounds(L.latLngBounds(pts).pad(0.15), { duration: 0.8, paddingTopLeft: pad() });
    if (!location.hash.startsWith("#proposition")) history.replaceState(null, "", "#proposition");
  }
  function fermer() {
    st.on = false;
    apply();
    if (location.hash === "#proposition") history.replaceState(null, "", location.pathname + location.search);
  }

  btn.addEventListener("click", () => (st.on ? fermer() : ouvrir()));
  panel.addEventListener("click", (e) => {
    if (e.target.closest("#prop-close")) return fermer();
    if (e.target.closest("#prop-hide") || (st.reduit && e.target.closest(".prop-head"))) {
      st.reduit = !st.reduit; renderPanel(); panel.classList.toggle("is-reduit", st.reduit);
      requestAnimationFrame(syncLabels); return;
    }
    const cf = e.target.closest("[data-conf]");
    if (cf) { st.conf = cf.dataset.conf; apply(); const pts = visibles().map((c) => c.ville.coords); map.flyToBounds(L.latLngBounds(pts).pad(0.15), { duration: 0.6, paddingTopLeft: pad() }); return; }
    const tb = e.target.closest("[data-tab]");
    if (tb) { st.onglet = tb.dataset.tab; renderPanel(); return; }
    const r = e.target.closest("[data-prop]");
    if (r) {
      const c = CLUBS.find((x) => x.id === r.dataset.prop);
      const pts = [c.ville.coords, ...c.rattaches.map((id) => byId[id]).filter(Boolean).map((v) => v.coords)];
      map.flyToBounds(L.latLngBounds(pts).pad(0.5), { maxZoom: 10, duration: 0.8, paddingTopLeft: pad() });
      map.once("moveend", () => markers[c.id] && markers[c.id].openPopup());
    }
  });
  panel.addEventListener("change", (e) => {
    if (e.target.id === "prop-fade") { st.fade = e.target.checked; apply(); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && st.on && presI < 0 && !document.body.classList.contains("sim-open") && document.getElementById("presenter").hidden) fermer(); });


  /* ---------- Présentation commentée (immersive, défilement automatique) ----------
   * Par défaut la présentation avance toute seule : chaque étape dure le temps de lire son texte
   * (environ 3 mots par seconde) plus le temps du déplacement de la carte.
   * Pause / lecture, Précédent / Suivant et les points restent disponibles pour un pilotage manuel. */
  let STEPS = P.presentation || [];
  let PROG = null, animCleanup = null, animToken = 0;
  const MOTS_PAR_SECONDE = 3;     // vitesse de lecture
  const TEMPS_VOL = 2.5;          // secondes ajoutées pour l'animation de la carte
  const DUREE_MIN = 8;
  let presI = -1, presSave = null, timer = { start: 0, elapsed: 0, total: 0, paused: false, raf: 0 };

  const vignette = document.createElement("div");
  vignette.className = "pp-vignette"; vignette.hidden = true;
  const intro = document.createElement("div");
  intro.className = "pp-intro"; intro.hidden = true;
  intro.innerHTML = `<div class="pp-intro-in"><span class="pp-kicker">I AM Foundation</span><h2>Proposition Foundation</h2><p>Ligue jeunes de basket du Bénin : 30 équipes, 15 au Nord, 15 au Sud</p></div>`;
  const pres = document.createElement("div");
  pres.className = "presenter prop-presenter";
  pres.id = "prop-presenter";
  pres.hidden = true;
  pres.setAttribute("role", "dialog");
  pres.setAttribute("aria-live", "polite");
  pres.innerHTML = `
    <div class="pres-top"><span id="pp-step"></span>
      <span class="pp-ctrl">
        <button class="link-btn" id="pp-full" title="Plein écran">⛶</button>
        <button class="link-btn" id="pp-exit" title="Quitter (Échap)">✕ Quitter</button>
      </span></div>
    <div class="pp-body"><h3 id="pp-title"></h3><p id="pp-text"></p></div>
    <div class="pp-dots" id="pp-dots"></div>
    <div class="pp-bottom">
      <div class="pp-progress"><span id="pp-bar"></span></div>
      <div class="pres-actions">
        <button class="map-btn" id="pp-prev" title="Étape précédente (←)">◀</button>
        <button class="map-btn" id="pp-play" title="Pause / lecture (Espace)">⏸ Pause</button>
        <button class="map-btn primary" id="pp-next" title="Étape suivante (→)">Suivant ▶</button>
      </div>
    </div>`;
  const wrap = document.querySelector(".map-wrap");
  wrap.appendChild(vignette); wrap.appendChild(intro); wrap.appendChild(pres);

  const richText = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  // Le texte apparaît phrase par phrase
  const phrases = (t) => richText(t).split(/(?<=[.!?:])\s+(?=[A-ZÀ-Ý«*<])/).map((x, k) => `<span class="pp-ph" style="--d:${0.35 + k * 0.55}s">${x} </span>`).join("");
  const duree = (step) => Math.max(DUREE_MIN, step.texte.split(/\s+/).length / MOTS_PAR_SECONDE + TEMPS_VOL + (step.extra || 0));
  function stopAnim() { animToken++; if (animCleanup) { try { animCleanup(); } catch (e) { console.warn(e); } animCleanup = null; } }

  function tick(now) {
    if (presI < 0) return;
    if (!timer.paused) {
      const el = timer.elapsed + (now - timer.start) / 1000;
      document.getElementById("pp-bar").style.width = Math.min(100, (el / timer.total) * 100) + "%";
      if (el >= timer.total) {
        if (presI < STEPS.length - 1) { presShow(presI + 1); return; }
        setPause(true); document.getElementById("pp-bar").style.width = "100%";
        return;
      }
    }
    timer.raf = requestAnimationFrame(tick);
  }
  function startTimer() {
    cancelAnimationFrame(timer.raf);
    timer = { start: performance.now(), elapsed: 0, total: duree(STEPS[presI]), paused: timer.paused, raf: 0 };
    timer.raf = requestAnimationFrame(tick);
  }
  function setPause(p) {
    if (p && !timer.paused) timer.elapsed += (performance.now() - timer.start) / 1000;
    if (!p && timer.paused) { timer.start = performance.now(); if (timer.elapsed >= timer.total && presI === STEPS.length - 1) return; }
    timer.paused = p;
    pres.classList.toggle("is-paused", p);
    document.getElementById("pp-play").textContent = p ? "▶ Lecture" : "⏸ Pause";
    cancelAnimationFrame(timer.raf); timer.raf = requestAnimationFrame(tick);
  }

  function presShow(i) {
    presI = Math.max(0, Math.min(STEPS.length - 1, i));
    const step = STEPS[presI];
    map.closePopup();
    stopAnim();
    // Transition de la carte de texte
    pres.classList.remove("pp-enter"); void pres.offsetWidth; pres.classList.add("pp-enter");
    st.conf = step.conf || "Tous";
    draw();
    const focus = new Set(step.communes || []);
    CLUBS.forEach((c) => {
      const el = markers[c.id] && markers[c.id].getElement(); if (!el) return;
      const inFocus = !focus.size || focus.has(c.commune) || c.rattaches.some((r) => focus.has(r));
      el.classList.toggle("prop-dim", !inFocus);
      el.classList.toggle("prop-focus", focus.size > 0 && inFocus);
      // Pointillés classe sportive → club : seulement pour la zone présentée à cette étape
      document.querySelectorAll(`.prop-link-${c.id}`).forEach((p) => p.classList.toggle("is-on", !PROG && focus.size > 0 && inFocus));
    });
    document.getElementById("pp-step").textContent = `${presI + 1} / ${STEPS.length}`;
    document.getElementById("pp-title").textContent = step.titre;
    document.getElementById("pp-text").innerHTML = phrases(step.texte);
    document.getElementById("pp-dots").innerHTML = STEPS.map((_, k) => `<button class="${k === presI ? "on" : k < presI ? "done" : ""}" data-pp="${k}" aria-label="Étape ${k + 1}"></button>`).join("");
    document.getElementById("pp-prev").disabled = presI === 0;
    document.getElementById("pp-next").textContent = presI === STEPS.length - 1 ? "Terminer" : "Suivant ▶";
    document.getElementById("pp-bar").style.width = "0%";
    const pts = focus.size ? [...focus].map((id) => byId[id]).filter(Boolean).map((v) => v.coords) : visibles().map((c) => c.ville.coords);
    requestAnimationFrame(() => {
      const h = pres.offsetHeight + 30;
      map.flyToBounds(L.latLngBounds(pts).pad(focus.size && focus.size <= 4 ? 0.35 : 0.08), {
        maxZoom: step.maxZoom || (focus.size ? 10 : 8), duration: 2.2, easeLinearity: 0.2, paddingTopLeft: [30, h], paddingBottomRight: [30, step.padBas || 20],
      });
    });
    // Animation propre à l'étape (ex. déplacements des équipes), lancée une fois la carte arrivée
    if (step.anim) { const tk = animToken; setTimeout(() => { if (tk === animToken && presI >= 0) animCleanup = step.anim() || null; }, 2400); }
    startTimer();
  }

  const fullscreen = () => document.fullscreenElement;
  function toggleFull(on) {
    try {
      if (on && !fullscreen() && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
      if (!on && fullscreen()) document.exitFullscreen().catch(() => {});
    } catch (e) { /* navigateur sans plein écran */ }
  }
  document.addEventListener("fullscreenchange", () => setTimeout(() => map.invalidateSize(), 120));

  const INTRO_DEFAUT = { kicker: "I AM Foundation", titre: "Proposition Foundation", sousTitre: "Ligue jeunes de basket du Bénin : 30 équipes, 15 au Nord, 15 au Sud" };
  function presStart(prog) {
    PROG = prog && prog.steps ? prog : null;
    STEPS = PROG ? PROG.steps : (P.presentation || []);
    if (!STEPS.length) return;
    if (!st.on) { st.on = true; apply(); }
    const it = (PROG && PROG.intro) || INTRO_DEFAUT;
    intro.innerHTML = `<div class="pp-intro-in"><span class="pp-kicker">${esc(it.kicker)}</span><h2>${esc(it.titre)}</h2><p>${esc(it.sousTitre)}</p></div>`;
    document.body.classList.toggle("pp-saison", !!PROG);
    presSave = { conf: st.conf, reduit: st.reduit };
    toggleFull(true);
    document.body.classList.add("presenting", "prop-presenting");
    panel.hidden = true;
    vignette.hidden = false;
    timer.paused = false; pres.classList.remove("is-paused");
    document.getElementById("pp-play").textContent = "⏸ Pause";
    presI = 0;
    // Écran d'ouverture, puis première étape
    setTimeout(() => {
      map.invalidateSize();
      map.flyToBounds(L.latLngBounds(CLUBS.filter((c) => c.ville).map((c) => c.ville.coords)).pad(0.1), { duration: 1.5 });
      intro.hidden = false; intro.classList.remove("out"); void intro.offsetWidth; intro.classList.add("in");
    }, 80);
    setTimeout(() => { intro.classList.add("out"); }, 3000);
    setTimeout(() => { intro.hidden = true; if (presI >= 0) { pres.hidden = false; presShow(0); } }, 3600);
  }
  function presEnd() {
    if (presI < 0) return;
    presI = -1;
    cancelAnimationFrame(timer.raf);
    stopAnim();
    if (PROG && PROG.onEnd) PROG.onEnd();
    document.body.classList.remove("pp-saison");
    pres.hidden = true; intro.hidden = true; vignette.hidden = true;
    toggleFull(false);
    document.body.classList.remove("presenting", "prop-presenting");
    st.conf = presSave.conf; st.reduit = presSave.reduit;
    setTimeout(() => { map.invalidateSize(); apply(); const pts = visibles().map((c) => c.ville.coords); map.flyToBounds(L.latLngBounds(pts).pad(0.15), { duration: 0.8, paddingTopLeft: pad() }); }, 120);
  }
  panel.addEventListener("click", (e) => { if (e.target.closest("#prop-pres")) presStart(); });
  pres.addEventListener("click", (e) => {
    if (e.target.closest("#pp-exit")) return presEnd();
    if (e.target.closest("#pp-full")) return toggleFull(!fullscreen());
    if (e.target.closest("#pp-play")) return setPause(!timer.paused);
    if (e.target.closest("#pp-prev")) return presShow(presI - 1);
    if (e.target.closest("#pp-next")) return presI === STEPS.length - 1 ? presEnd() : presShow(presI + 1);
    const d = e.target.closest("[data-pp]"); if (d) presShow(+d.dataset.pp);
  });
  intro.addEventListener("click", () => { if (presI >= 0 && !intro.hidden) { intro.hidden = true; pres.hidden = false; presShow(0); } });
  document.addEventListener("keydown", (e) => {
    if (presI < 0) return;
    if (e.key === " ") { e.preventDefault(); setPause(!timer.paused); }
    if (e.key === "ArrowRight") { e.preventDefault(); presI === STEPS.length - 1 ? presEnd() : presShow(presI + 1); }
    if (e.key === "ArrowLeft") presShow(presI - 1);
    if (e.key === "Escape") presEnd();
  });
  // Échap en plein écran : le navigateur quitte le plein écran ; on quitte aussi la présentation
  document.addEventListener("fullscreenchange", () => { if (!fullscreen() && presI >= 0 && document.body.dataset.ppFull === "1") presEnd(); document.body.dataset.ppFull = fullscreen() ? "1" : "0"; });

  window.TSIMAP_PROP = { ouvrir, fermer, clubs: CLUBS, presenter: presStart, lancer: (prog) => presStart(prog), markers, map, enPause: () => presI >= 0 && timer.paused, carte: () => pres };
  if (location.hash === "#proposition") setTimeout(ouvrir, 300);
  if (location.hash === "#proposition-presentation") setTimeout(() => { ouvrir(); setTimeout(presStart, 900); }, 300);
})();
