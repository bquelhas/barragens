// Ortofoto DGT/PNOA com escolha de data, opacidade, cinza e comparação.
// Uma raster (ou duas em comparação) por cima do mapa base e por baixo dos dados.

import { ORTHO, MAP, STORAGE } from "./config.js";

const state = {
  map: null,
  map2: null,
  hooks: {},
  year: null,
  yearB: null,
  compare: false,
  opacity: ORTHO.defaultOpacity,
  gray: false,
  only: false,
  sourceKey: null,
  sourceKeyB: null,
  mounted: false,
  mountedB: false,
  dividerPct: 50,
  syncRaf: 0,
  moveTimer: 0,
};

const SERIES = ORTHO.series;
const YEARS = new Set(SERIES.map((s) => s.year));

function safeGet(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}
function safeSet(key, value) {
  try { localStorage.setItem(key, value); } catch (_) { /* ignora */ }
}
function yearOf(value) {
  const n = Number(value);
  return YEARS.has(n) ? n : null;
}
function seriesOf(year) {
  return SERIES.find((s) => s.year === year) || null;
}
function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }

function setUrl() {
  const u = new URL(location.href);
  if (state.year) u.searchParams.set("orto", String(state.year));
  else u.searchParams.delete("orto");
  if (state.compare && state.yearB) u.searchParams.set("ortoB", String(state.yearB));
  else u.searchParams.delete("ortoB");
  if (state.compare) u.searchParams.set("cmp", "1");
  else u.searchParams.delete("cmp");
  history.replaceState(null, "", `${u.pathname}${u.search}${u.hash}`);
}

function wmsUrl(s) {
  return `${s.service}?service=WMS&version=1.3.0&request=GetMap`
    + `&layers=${encodeURIComponent(s.layer)}`
    + "&crs=EPSG:3857&bbox={bbox-epsg-3857}"
    + `&width=${ORTHO.tileSize}&height=${ORTHO.tileSize}`
    + `&format=${encodeURIComponent(s.format)}&styles=`;
}

function pnoaUrl() {
  const p = ORTHO.pnoa;
  return `${p.service}?service=WMTS&request=GetTile&version=1.0.0`
    + `&layer=${encodeURIComponent(p.layer)}&style=default`
    + "&tilematrixset=GoogleMapsCompatible"
    + "&tilematrix={z}&tilerow={y}&tilecol={x}"
    + `&format=${encodeURIComponent(p.format)}`;
}

function pointInPolygon(lon, lat, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const hit = ((yi > lat) !== (yj > lat))
      && (lon < ((xj - xi) * (lat - yi)) / ((yj - yi) || 1e-12) + xi);
    if (hit) inside = !inside;
  }
  return inside;
}

function regionOf(map) {
  const c = map.getCenter();
  if (pointInPolygon(c.lng, c.lat, ORTHO.ptMainland)) return "pt";
  const [w, s, e, n] = ORTHO.spainBbox;
  return (c.lng >= w && c.lng <= e && c.lat >= s && c.lat <= n) ? "es" : "outside";
}

function specFor(year, map) {
  if (!year) return null;
  const s = seriesOf(year);
  if (!s) return null;
  if (map.getZoom() < ORTHO.minzoom) return null;
  const region = regionOf(map);
  const c = map.getCenter();
  if (region === "es") {
    return {
      key: "pnoa",
      url: pnoaUrl(),
      maxzoom: ORTHO.pnoa.maxzoom,
      attribution: ORTHO.pnoa.attribution,
      region,
      note: "Espanha: PNOA (imagem atual); a data DGT não se aplica.",
    };
  }
  if (region === "outside") return null;
  if (s.northOnly && c.lat < ORTHO.northMinLat) return null;
  return { key: `dgt-${year}`, url: wmsUrl(s), maxzoom: ORTHO.maxzoom, attribution: s.attribution, region, series: s };
}

function layerExists(map, id) {
  return !!(map.getStyle()?.layers || []).some((l) => l.id === id);
}

function beforeId(map) {
  const project = [
    "dams-selected", "dams-hover", "dams-points", "dams-notion",
    "reservoirs-fill", "reservoirs-outline", "plants-point", "weirs-point",
    "substations-point", "power_lines-line", "conduits-line", "pois-fill",
    "pois-line", "submersos-point", "bairros-point", "arquitectura-point",
    "sipa-point", "dgeg_plants-fill",
  ];
  const first = project.find((id) => layerExists(map, id));
  if (first) return first;
  if (layerExists(map, "brute-3d")) return "brute-3d";
  const layers = map.getStyle()?.layers || [];
  const symbol = layers.find((l) => l.type === "symbol");
  return symbol?.id;
}

function paint(map, layerId) {
  try {
    map.setPaintProperty(layerId, "raster-opacity", state.opacity);
    map.setPaintProperty(layerId, "raster-saturation", state.gray ? -1 : 0);
    map.setPaintProperty(layerId, "raster-contrast", state.gray ? 0.08 : 0);
  } catch (_) { /* layer not mounted yet */ }
}

function removeLayer(map, layerId, sourceId) {
  try { map.removeLayer(layerId); } catch (_) { /* não existia */ }
  try { map.removeSource(sourceId); } catch (_) { /* não existia */ }
}

function addLayer(map, layerId, sourceId, spec) {
  removeLayer(map, layerId, sourceId);
  if (!spec || !map.isStyleLoaded()) return false;
  try {
    map.addSource(sourceId, {
      type: "raster",
      tiles: [spec.url],
      tileSize: ORTHO.tileSize,
      minzoom: ORTHO.minzoom,
      maxzoom: spec.maxzoom || ORTHO.maxzoom,
      attribution: spec.attribution,
    });
    map.addLayer({
      id: layerId, type: "raster", source: sourceId,
      paint: {
        "raster-opacity": state.opacity,
        "raster-saturation": state.gray ? -1 : 0,
        "raster-contrast": state.gray ? 0.08 : 0,
      },
    }, beforeId(map));
    paint(map, layerId);
    return true;
  } catch (err) {
    console.warn("Ortofoto: não consegui montar a camada:", err.message);
    return false;
  }
}

function specs() {
  if (!state.year) return [null, null];
  const a = specFor(state.year, state.map);
  const b = state.compare && state.yearB ? specFor(state.yearB, state.map) : null;
  return [a, b];
}

function updateCredit() {
  const el = document.getElementById("ortho-credit");
  if (!el) return;
  const [a, b] = specs();
  if (!a) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  const credits = [a.attribution, b?.attribution].filter(Boolean);
  el.textContent = [...new Set(credits)].join(" · ")
    + (state.gray ? " · conversão para cinza" : "");
  el.hidden = false;
}

function updateStatus() {
  const status = document.getElementById("ortho-status");
  const attr = document.getElementById("ortho-attr");
  const season = document.getElementById("ortho-season");
  const s = state.year ? seriesOf(state.year) : null;
  const [a, b] = specs();
  if (season) season.textContent = s ? `${s.season} · ${s.layer}` : "Sem ortofoto.";
  if (attr) {
    const credits = [a?.attribution, b?.attribution].filter(Boolean);
    attr.textContent = credits.length
      ? [...new Set(credits)].join(" · ") + (state.gray ? " · conversão para cinza" : "")
      : "";
  }
  let text = "";
  if (!state.year) text = "Desligada.";
  else if (!a) {
    const region = regionOf(state.map);
    if (state.map.getZoom() < ORTHO.minzoom) {
      text = `A ortofoto está disponível a partir do zoom ${ORTHO.minzoom}. Aproxima o mapa.`;
    } else if (region === "outside") {
      text = "Sem ortofoto DGT/PNOA nesta vista (ilhas/mar). O mapa vetorial continua.";
    } else if (s?.northOnly) {
      text = "Esta série cobre só o Norte de Portugal continental; a vista atual está fora.";
    } else {
      text = "Sem cobertura nesta vista.";
    }
  } else {
    const bounds = state.map.getBounds();
    if (s?.northOnly && bounds.getSouth() < ORTHO.northMinLat) {
      text = "2021 cobre só o Norte; a parte sul da vista pode ficar sem imagem.";
    } else if (a.region === "es") {
      text = "Espanha: PNOA (imagem atual); a data DGT não se aplica.";
    } else if (state.compare) {
      text = "Comparação: arrasta o divisor. A estação do ano também muda a imagem.";
    }
  }
  if (status) status.textContent = text;
  updateCredit();
}

function apply({ force = false } = {}) {
  const map = state.map;
  if (!map) return;
  const [a, b] = specs();
  const key = a?.key || null;
  if (force || !state.mounted || key !== state.sourceKey) {
    const added = addLayer(map, "ortho", "src-ortho", a);
    state.sourceKey = added ? key : null;
    state.mounted = added;
    if (!added && key) setTimeout(() => apply({ force: true }), 350);
  } else {
    paint(map, "ortho");
  }
  if (state.compare && state.map2) {
    const bKey = b?.key || null;
    if (force || !state.mountedB || bKey !== state.sourceKeyB) {
      const addedB = addLayer(state.map2, "ortho-b", "src-ortho-b", b);
      state.sourceKeyB = addedB ? bKey : null;
      state.mountedB = addedB;
      if (!addedB && bKey) setTimeout(() => apply(), 500);
    } else {
      paint(state.map2, "ortho-b");
    }
  }
  updateStatus();
}

function updateForView() {
  if (!state.map) return;
  apply();
}



function setCompare(on) {
  const cb = document.getElementById("ortho-compare");
  const controls = document.getElementById("ortho-compare-controls");
  if (on && !state.year) {
    if (cb) cb.checked = false;
    return;
  }
  state.compare = !!on;
  if (controls) controls.hidden = !state.compare;
  if (state.compare && !state.map2) createCompareMap();
  if (!state.compare) destroyCompareMap();
  if (state.compare) {
    state.yearB = state.yearB || SERIES[SERIES.length - 1].year;
    syncCompare();
    apply({ force: true });
  } else {
    state.sourceKeyB = null;
    updateStatus();
  }
  setUrl();
  updateControls();
}

function createCompareMap() {
  const map = state.map;
  const maplibregl = window.maplibregl;
  if (!maplibregl) return;
  const wrap = document.getElementById("ortho-compare-wrap");
  const container = document.getElementById("ortho-compare-map");
  if (!wrap || !container) return;
  wrap.hidden = false;
  const divider = document.getElementById("ortho-divider");
  if (divider) divider.hidden = false;
  state.map2 = new maplibregl.Map({
    container,
    style: MAP.styles.dark,
    center: map.getCenter(),
    zoom: map.getZoom(),
    pitch: map.getPitch(),
    bearing: map.getBearing(),
    maxZoom: MAP.maxZoom,
    interactive: false,
    attributionControl: false,
  });
  const mountB = () => {
    state.sourceKeyB = null;
    apply({ force: true });
    updateCompareLayout();
  };
  // `style.load` pode disparar antes de o listener existir (estilo em cache).
  state.map2.on("style.load", mountB);
  state.map2.on("load", mountB);
  setTimeout(() => { if (!state.mountedB) mountB(); }, 1200);
  map.on("move", syncCompare);
  updateCompareLayout();
}

function destroyCompareMap() {
  const map = state.map;
  if (map) map.off("move", syncCompare);
  if (state.map2) {
    state.map2.remove();
    state.map2 = null;
  }
  state.mountedB = false;
  const wrap = document.getElementById("ortho-compare-wrap");
  const divider = document.getElementById("ortho-divider");
  if (wrap) wrap.hidden = true;
  if (divider) divider.hidden = true;
}

function syncCompare() {
  if (!state.map2 || !state.map) return;
  if (state.syncRaf) return;
  state.syncRaf = requestAnimationFrame(() => {
    state.syncRaf = 0;
    const map = state.map;
    if (!state.map2) return;
    state.map2.jumpTo({
      center: map.getCenter(), zoom: map.getZoom(),
      pitch: map.getPitch(), bearing: map.getBearing(),
    });
  });
}

function updateCompareLayout() {
  const map = state.map;
  const wrap = document.getElementById("ortho-compare-wrap");
  const container = document.getElementById("ortho-compare-map");
  const divider = document.getElementById("ortho-divider");
  const badge = document.getElementById("ortho-compare-badge");
  if (!map || !wrap || !container || !divider) return;
  const w = map.getContainer().clientWidth;
  const h = map.getContainer().clientHeight;
  const pct = state.dividerPct;
  wrap.style.width = `${100 - pct}%`;
  container.style.width = `${w}px`;
  container.style.height = `${h}px`;
  divider.style.left = `${pct}%`;
  if (badge) {
    badge.hidden = !state.compare;
    badge.textContent = state.compare
      ? `A ${state.year || "—"} | B ${state.yearB || "—"}`
      : "";
  }
  if (state.map2) state.map2.resize();
}

function wireDivider() {
  const divider = document.getElementById("ortho-divider");
  const map = state.map;
  if (!divider || !map) return;
  let dragging = false;
  const move = (e) => {
    if (!dragging) return;
    const rect = map.getContainer().getBoundingClientRect();
    state.dividerPct = clamp(((e.clientX - rect.left) / rect.width) * 100, 15, 85);
    updateCompareLayout();
  };
  divider.addEventListener("pointerdown", (e) => {
    dragging = true;
    divider.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  divider.addEventListener("pointermove", move);
  divider.addEventListener("pointerup", () => { dragging = false; });
  divider.addEventListener("pointercancel", () => { dragging = false; });
}

function updateControls() {
  const date = document.getElementById("ortho-date");
  const a = document.getElementById("ortho-date-a");
  const b = document.getElementById("ortho-date-b");
  const opacity = document.getElementById("ortho-opacity");
  const opacityValue = document.getElementById("ortho-opacity-value");
  const gray = document.getElementById("ortho-gray");
  const only = document.getElementById("ortho-only");
  const compare = document.getElementById("ortho-compare");
  if (date) date.value = state.year ? String(state.year) : "";
  if (a) a.value = state.year ? String(state.year) : "";
  if (b) b.value = state.yearB ? String(state.yearB) : "";
  if (opacity) opacity.value = String(state.opacity);
  if (opacityValue) opacityValue.textContent = `${Math.round(state.opacity * 100)}%`;
  if (gray) gray.checked = state.gray;
  if (only) only.checked = state.only;
  if (compare) compare.checked = state.compare;
  const controls = document.getElementById("ortho-compare-controls");
  if (controls) controls.hidden = !state.compare;
  const season = document.getElementById("ortho-season");
  const s = state.year ? seriesOf(state.year) : null;
  if (season) season.textContent = s ? `${s.season} · ${s.layer}` : "Sem ortofoto.";
  updateCompareLayout();
}

function fillSelect(select, includeOff) {
  if (!select) return;
  select.innerHTML = "";
  if (includeOff) {
    const o = document.createElement("option");
    o.value = ""; o.textContent = "Desligada";
    select.appendChild(o);
  }
  for (const s of SERIES) {
    const o = document.createElement("option");
    o.value = String(s.year);
    o.textContent = s.label;
    o.title = s.season;
    select.appendChild(o);
  }
}

function setYear(year, { fromCompare = false } = {}) {
  if (!year) {
    state.year = null;
    state.compare = false;
    state.only = false;
    state.hooks.onOnlyChange?.(false);
    if (state.map2) destroyCompareMap();
  } else {
    state.year = year;
  }
  safeSet(STORAGE.ortho, year ? String(year) : "");
  setUrl();
  updateControls();
  apply({ force: true });
}

function setOpacity(value) {
  state.opacity = clamp(Number(value) || ORTHO.defaultOpacity, 0.3, 1);
  safeSet(STORAGE.orthoOpacity, String(state.opacity));
  paint(state.map, "ortho");
  if (state.map2) paint(state.map2, "ortho-b");
  updateStatus();
  updateControls();
}

function setGray(on) {
  state.gray = !!on;
  safeSet(STORAGE.orthoGray, state.gray ? "1" : "0");
  paint(state.map, "ortho");
  if (state.map2) paint(state.map2, "ortho-b");
  updateStatus();
  updateControls();
}

function setOnly(on) {
  if (on && !state.year) {
    const cb = document.getElementById("ortho-only");
    if (cb) cb.checked = false;
    return;
  }
  state.only = !!on;
  state.hooks.onOnlyChange?.(state.only);
  updateControls();
}

function bind() {
  const date = document.getElementById("ortho-date");
  const a = document.getElementById("ortho-date-a");
  const b = document.getElementById("ortho-date-b");
  const opacity = document.getElementById("ortho-opacity");
  const gray = document.getElementById("ortho-gray");
  const only = document.getElementById("ortho-only");
  const compare = document.getElementById("ortho-compare");
  date?.addEventListener("change", () => setYear(date.value ? Number(date.value) : null));
  opacity?.addEventListener("input", () => setOpacity(opacity.value));
  gray?.addEventListener("change", () => setGray(gray.checked));
  only?.addEventListener("change", () => setOnly(only.checked));
  compare?.addEventListener("change", () => setCompare(compare.checked));
  a?.addEventListener("change", () => {
    state.year = Number(a.value) || state.year;
    state.yearB = state.yearB || SERIES[SERIES.length - 1].year;
    safeSet(STORAGE.ortho, String(state.year));
    setUrl();
    updateControls();
    apply({ force: true });
  });
  b?.addEventListener("change", () => {
    state.yearB = Number(b.value) || state.yearB;
    setUrl();
    updateControls();
    apply({ force: true });
  });
  document.getElementById("ortho-off")?.addEventListener("click", () => {
    const cb = document.getElementById("ortho-compare");
    if (cb) cb.checked = false;
    setCompare(false);
    setOnly(false);
    setYear(null);
  });
}

export function initOrtho(map, hooks = {}) {
  state.map = map;
  state.hooks = hooks;
  if (new URLSearchParams(location.search).has("debug")) window.__ortho = state;
  fillSelect(document.getElementById("ortho-date"), true);
  fillSelect(document.getElementById("ortho-date-a"), false);
  fillSelect(document.getElementById("ortho-date-b"), false);
  const q = new URLSearchParams(location.search);
  const urlYear = yearOf(q.get("orto"));
  const stored = yearOf(safeGet(STORAGE.ortho));
  state.year = urlYear || stored || null;
  state.yearB = yearOf(q.get("ortoB")) || SERIES[SERIES.length - 1].year;
  state.compare = q.get("cmp") === "1" && !!state.year;
  state.opacity = clamp(Number(safeGet(STORAGE.orthoOpacity)) || ORTHO.defaultOpacity, 0.3, 1);
  state.gray = safeGet(STORAGE.orthoGray) === "1";
  state.only = false;

  // Comparação DOM (uma vez).
  const mapEl = map.getContainer();
  if (!document.getElementById("ortho-compare-wrap")) {
    const wrap = document.createElement("div");
    wrap.id = "ortho-compare-wrap";
    wrap.hidden = true;
    wrap.innerHTML = '<div id="ortho-compare-map"></div>';
    mapEl.appendChild(wrap);
  }
  if (!document.getElementById("ortho-divider")) {
    const d = document.createElement("div");
    d.id = "ortho-divider";
    d.hidden = true;
    d.setAttribute("role", "separator");
    d.setAttribute("aria-label", "Divisor da comparação");
    mapEl.appendChild(d);
  }
  if (!document.getElementById("ortho-compare-badge")) {
    const badge = document.createElement("div");
    badge.id = "ortho-compare-badge";
    badge.hidden = true;
    mapEl.appendChild(badge);
  }
  bind();
  wireDivider();
  map.on("moveend", () => {
    clearTimeout(state.moveTimer);
    state.moveTimer = setTimeout(updateForView, 200);
  });
  map.on("style.load", () => {
    state.mounted = false;
    state.mountedB = false;
    state.sourceKey = null;
    state.sourceKeyB = null;
    setTimeout(() => { if (state.year) apply({ force: true }); }, 250);
  });
  map.on("resize", updateCompareLayout);
  updateControls();
  if (state.year) {
    setUrl();
    if (state.compare) setCompare(true);
    else apply({ force: true });
  } else {
    updateStatus();
  }
  registerServiceWorker();
  return state;
}

export function rebuildOrtho() {
  state.sourceKey = null;
  state.sourceKeyB = null;
  state.mounted = false;
  state.mountedB = false;
  if (state.year) apply({ force: true });
  else updateStatus();
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("sw.js").catch((err) => {
    console.warn("Service worker da ortofoto indisponível:", err.message);
  });
}

export function orthoYear() { return state.year; }

/** Desligar a comparação antes de desenhar (o desenho só existe no mapa A). */
export function stopCompare() {
  if (state.compare) setCompare(false);
}
