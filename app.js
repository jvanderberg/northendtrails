/* North End Trails PWA */
(function () {
  const D = window.PARK_DATA;

  // Sign color name -> swatch hex + text contrast
  const COLORS = {
    Orange: "#e8790c",
    Yellow: "#e0bb00",
    Red:    "#c0392b",
    White:  "#f6f6f6",
    Blue:   "#2f6bd6",
    Green:  "#2f6b3a",
  };
  const DEFAULT_COLOR = "#2f6b3a";
  function colorHex(name) {
    if (!name) return DEFAULT_COLOR;
    return COLORS[name.trim()] || DEFAULT_COLOR;
  }
  function isLight(hex) {
    const h = hex.replace("#", "");
    const r = parseInt(h.substr(0,2),16), g = parseInt(h.substr(2,2),16), b = parseInt(h.substr(4,2),16);
    return (0.299*r + 0.587*g + 0.114*b) > 186;
  }
  // Dominant color for a location (first colored sign, else green)
  function locColor(loc) {
    for (const s of loc.signs) if (s.color) return colorHex(s.color);
    return DEFAULT_COLOR;
  }

  /* ---------------- MAP ---------------- */
  const map = L.map("map", { zoomControl: true, attributionControl: true })
    .fitBounds(D.bounds, { padding: [30, 30] });

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap',
  }).addTo(map);

  // Trails
  const trailLayer = L.layerGroup().addTo(map);
  D.trails.forEach((t) => {
    L.polyline(t.coords, {
      color: t.color === "#000000" ? "#3d4a33" : t.color,
      weight: 4, opacity: 0.85, lineJoin: "round", lineCap: "round",
    }).bindTooltip(t.name, { sticky: true }).addTo(trailLayer);
  });

  // Points of interest (trailheads / landmarks)
  const poiLayer = L.layerGroup().addTo(map);
  D.points.forEach((p) => {
    L.marker([p.lat, p.lon], {
      icon: L.divIcon({ className: "", html: '<div class="poi-marker"></div>', iconSize: [10,10], iconAnchor: [5,5] }),
    }).bindTooltip(p.name, { direction: "top", offset: [0,-4] }).addTo(poiLayer);
  });

  // Sign markers, indexed by location num
  const markers = {};
  const signLayer = L.layerGroup().addTo(map);
  D.signs.forEach((loc) => {
    const c = locColor(loc);
    const light = isLight(c);
    const html = `<div class="sign-marker" style="background:${c};${light ? 'border-color:#333' : ''}">
        <span style="${light ? 'color:#222;text-shadow:none' : ''}">${loc.num}</span></div>`;
    const m = L.marker([loc.lat, loc.lon], {
      icon: L.divIcon({ className: "", html, iconSize: [26,26], iconAnchor: [13,26], popupAnchor: [0,-24] }),
      riseOnHover: true,
    }).bindPopup(popupHtml(loc));
    m.addTo(signLayer);
    markers[loc.num] = m;
  });

  function popupHtml(loc) {
    const names = loc.signs.map((s) => {
      const c = colorHex(s.color);
      const dir = s.shape ? ` <span style="color:#6b7566">(${escapeHtml(s.shape)})</span>` : "";
      return `<div class="popup-sign"><span class="sc" style="background:${c}"></span>
        <span>${escapeHtml(s.text)}${dir}</span></div>`;
    }).join("");
    const desc = loc.desc ? `<div class="popup-desc">${escapeHtml(loc.desc)}</div>` : "";
    return `<h3>Sign #${loc.num}</h3>${names}${desc}`;
  }

  // Focus a location: switch to map, center, open popup, pulse
  function focusLocation(num) {
    const loc = D.signs.find((l) => l.num === num);
    const m = markers[num];
    if (!loc || !m) return;
    showTab("map-tab");
    map.setView([loc.lat, loc.lon], Math.max(map.getZoom(), 18), { animate: true });
    setTimeout(() => {
      m.openPopup();
      const el = m.getElement() && m.getElement().querySelector(".sign-marker");
      if (el) { el.classList.remove("pulse"); void el.offsetWidth; el.classList.add("pulse"); }
    }, 320);
  }

  /* ---------------- GEOLOCATION ----------------
     Button = locate now (on demand). While tracking is on and the map tab is
     visible, the position also auto-refreshes every 30s. Tap again to stop. */
  const AUTO_MS = 30000;
  let youMarker = null, youAccuracy = null, geoTimer = null, tracking = false;
  const locateBtn = document.getElementById("locate-btn");

  function placeYou(pos, recenter) {
    const { latitude, longitude, accuracy } = pos.coords;
    const ll = [latitude, longitude];
    if (!youMarker) {
      youAccuracy = L.circle(ll, { radius: accuracy || 0, color: "#2f6bd6", weight: 1, fillColor: "#2f6bd6", fillOpacity: 0.12, interactive: false }).addTo(map);
      youMarker = L.circleMarker(ll, { radius: 8, color: "#fff", weight: 3, fillColor: "#2f6bd6", fillOpacity: 1 })
        .addTo(map).bindTooltip("You are here", { direction: "top", offset: [0, -8] });
    } else {
      youMarker.setLatLng(ll);
      youAccuracy.setLatLng(ll).setRadius(accuracy || 0);
    }
    if (recenter) map.setView(ll, Math.max(map.getZoom(), 17), { animate: true });
  }

  function refreshPosition(recenter) {
    if (!navigator.geolocation) { alert("Geolocation is not available on this device."); return; }
    locateBtn.classList.add("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => { locateBtn.classList.remove("loading"); placeYou(pos, recenter); },
      (err) => {
        locateBtn.classList.remove("loading");
        if (recenter) { alert("Couldn't get your location: " + err.message); stopTracking(); }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  }

  function startTracking() {
    tracking = true;
    locateBtn.classList.add("active");
    refreshPosition(true);                 // locate now + recenter
    clearInterval(geoTimer);
    geoTimer = setInterval(() => {         // auto-refresh every 30s while map visible
      if (tracking && document.getElementById("map-tab").classList.contains("active")) {
        refreshPosition(false);            // move the dot, don't yank the map
      }
    }, AUTO_MS);
  }

  function stopTracking() {
    tracking = false;
    locateBtn.classList.remove("active", "loading");
    clearInterval(geoTimer); geoTimer = null;
    if (youMarker) { map.removeLayer(youMarker); youMarker = null; }
    if (youAccuracy) { map.removeLayer(youAccuracy); youAccuracy = null; }
  }

  locateBtn.addEventListener("click", () => (tracking ? stopTracking() : startTracking()));

  /* ---------------- LEGEND ---------------- */
  const usedColors = new Map();
  D.signs.forEach((l) => l.signs.forEach((s) => { if (s.color) usedColors.set(s.color, colorHex(s.color)); }));
  const legend = document.getElementById("map-legend");
  legend.innerHTML = "<div style='font-weight:600;margin-bottom:3px'>Sign colors</div>" +
    [...usedColors.entries()].map(([n, c]) =>
      `<div class="row"><span class="sw" style="background:${c}"></span>${escapeHtml(n)}</div>`).join("") +
    `<div class="row"><span class="sw" style="background:#55607a;border-radius:50%"></span>Landmark</div>`;

  /* ---------------- LIST ---------------- */
  const listEl = document.getElementById("sign-list");
  const searchEl = document.getElementById("search");

  function renderList(q) {
    q = (q || "").trim().toLowerCase();
    const items = D.signs.filter((loc) => {
      if (!q) return true;
      const hay = (loc.num + " " + loc.desc + " " +
        loc.signs.map((s) => [s.text, s.color, s.shape, s.notes].filter(Boolean).join(" ")).join(" ")).toLowerCase();
      return hay.includes(q);
    });
    if (!items.length) { listEl.innerHTML = '<div class="empty">No signs match “' + escapeHtml(q) + '”.</div>'; return; }

    listEl.innerHTML = items.map((loc) => {
      const names = [...new Set(loc.signs.map((s) => s.text))].join(" · ");
      const rows = loc.signs.map((s) => {
        const c = colorHex(s.color);
        const sub = [s.color, s.shape].filter(Boolean).join(" · ");
        const note = s.notes ? ` <span class="note">— ${escapeHtml(s.notes)}</span>` : "";
        return `<div class="sign-row" data-num="${loc.num}">
          <span class="sign-chip" style="background:${c}"></span>
          <span class="sign-body">
            <span class="sign-text">${escapeHtml(s.text)}</span>
            <span class="sign-sub">${escapeHtml(sub)}${note}</span>
          </span></div>`;
      }).join("");
      return `<div class="loc-card">
        <div class="loc-head" data-num="${loc.num}">
          <span class="loc-num" style="background:${locColor(loc)};${isLight(locColor(loc))?'color:#222':''}">${loc.num}</span>
          <span class="loc-meta">
            <span class="names">${escapeHtml(names)}</span>
            <span class="desc">${escapeHtml(loc.desc || "")}</span>
          </span>
          <span class="loc-go">›</span>
        </div>
        <div class="sign-rows">${rows}</div>
      </div>`;
    }).join("");
  }

  listEl.addEventListener("click", (e) => {
    const el = e.target.closest("[data-num]");
    if (el) focusLocation(el.getAttribute("data-num"));
  });
  let searchTimer;
  searchEl.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderList(searchEl.value), 120);
  });
  renderList("");

  /* ---------------- TABS ---------------- */
  function showTab(id) {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.id === id));
    document.querySelectorAll(".tabbtn").forEach((b) => b.classList.toggle("active", b.dataset.tab === id));
    if (id === "map-tab") {
      setTimeout(() => map.invalidateSize(), 60);
      if (tracking) refreshPosition(false); // catch up after being on the list tab
    }
  }
  document.querySelectorAll(".tabbtn").forEach((b) =>
    b.addEventListener("click", () => showTab(b.dataset.tab)));

  /* ---------------- UTIL ---------------- */
  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------------- SERVICE WORKER ---------------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
