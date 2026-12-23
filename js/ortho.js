// Ortofoto DGT com escolha de data, opacidade, cinza e comparação.
// Uma raster (ou duas em comparação) por cima do mapa base e por baixo dos dados.

import { ORTHO, MAP, STORAGE, HISTORY } from "./config.js";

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
const WAYBACK = { all: [], years: [], byRelease: new Map() };
const HIST = { entries: [], byId: new Map() };

function safeGet(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}
function safeSet(key, value) {
  try { localStorage.setItem(key, value); } catch (_) { /* ignora */ }
}
function isDgtSel(value) {
  return /^\d+$/.test(String(value || "")) && YEARS.has(Number(value));
}
function isWbSel(value) {
  return String(value || "").startsWith("wb:");
}
function isHistSel(value) {
  return String(value || "").startsWith("hist:");
}
/** Aceita uma seleção mesmo antes de o índice dinâmico ter chegado. */
function normalizeSel(value) {
  const v = String(value || "").trim();
  if (!v) return null;
  if (isDgtSel(v) || isWbSel(v) || isHistSel(v)) return v;
  return null;
}
function seriesOf(sel) {
  return isDgtSel(sel) ? SERIES.find((s) => String(s.year) === String(sel)) || null : null;
}
function waybackOf(sel) {
  return isWbSel(sel) ? WAYBACK.byRelease.get(String(sel).slice(3)) || null : null;
}
function histOf(sel) {
  return isHistSel(sel) ? HIST.byId.get(String(sel).slice(5)) || null : null;
}
function infoFor(sel) {
  const s = seriesOf(sel);
  if (s) return { kind: "dgt", year: s.year, label: s.label, season: s.season, layer: s.layer, attribution: s.attribution, northOnly: !!s.northOnly, series: s };
  const wb = waybackOf(sel);
  if (wb) return { kind: "wayback", year: wb.year, label: String(wb.year), season: `Wayback ${wb.date}`, layer: `Esri release ${wb.release}`, attribution: `Esri, Maxar, Earthstar Geographics, and the GIS User Community — World Imagery Wayback ${wb.date}`, wayback: wb };
  const h = histOf(sel);
  if (h) {
    const year = Number(String(h.data || "").slice(0, 4)) || null;
    return { kind: "hist", year, label: h.titulo || h.id, season: h.data || "", layer: h.fonte || "imagem georreferenciada", attribution: h.credito || h.fonte || "Imagem histórica", hist: h };
  }
  return null;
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
  if (state.opacity !== ORTHO.defaultOpacity) u.searchParams.set("ortoOp", String(state.opacity));
  else u.searchParams.delete("ortoOp");
  if (state.gray) u.searchParams.set("ortoGray", "1");
  else u.searchParams.delete("ortoGray");
  if (state.only) u.searchParams.set("ortoOnly", "1");
  else u.searchParams.delete("ortoOnly");
  if (state.compare) u.searchParams.set("cmpPct", String(Math.round(state.dividerPct)));
  else u.searchParams.delete("cmpPct");
  history.replaceState(null, "", `${u.pathname}${u.search}${u.hash}`);
}

function wmsUrl(s) {
  return `${s.service}?service=WMS&version=1.3.0&request=GetMap`
    + `&layers=${encodeURIComponent(s.layer)}`
    + "&crs=EPSG:3857&bbox={bbox-epsg-3857}"
    + `&width=${ORTHO.tileSize}&height=${ORTHO.tileSize}`
    + `&format=${encodeURIComponent(s.format)}&styles=`;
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

/** Portugal continental com uma pequena margem de fronteira (ex.: Picote). */
function pointNearPolygon(lon, lat, polygon, tol = 0.12) {
  if (pointInPolygon(lon, lat, polygon)) return true;
  const cos = Math.cos(lat * Math.PI / 180);
  let best = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [x1, y1] = polygon[j];
    const [x2, y2] = polygon[i];
    const px = (lon - x1) * cos;
    const py = lat - y1;
    const vx = (x2 - x1) * cos;
    const vy = y2 - y1;
    const len = vx * vx + vy * vy;
    let t = len ? (px * vx + py * vy) / len : 0;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(px - t * vx, py - t * vy);
    if (d < best) best = d;
  }
  return best <= tol;
}

function regionOf(map) {
  const c = map.getCenter();
  return pointNearPolygon(c.lng, c.lat, ORTHO.ptMainland) ? "pt" : "outside";
}

function specFor(sel, map) {
  const info = infoFor(sel);
  if (!info) return null;
  if (map.getZoom() < ORTHO.minzoom) return null;

  if (info.kind === "wayback") {
    const wb = info.wayback;
    return {
      key: `wb-${wb.release}`,
      url: String(wb.url).replace("{TileMatrixSet}", "GoogleMapsCompatible"),
      maxzoom: ORTHO.maxzoom,
      attribution: info.attribution,
      info,
    };
  }
  if (info.kind === "hist") {
    const h = info.hist;
    return {
      key: `hist-${h.id}`,
      image: { url: h.imagem, coordinates: h.cantos },
      maxzoom: 22,
      attribution: info.attribution,
      info,
    };
  }

  const s = info.series;
  const region = regionOf(map);
  const c = map.getCenter();
  if (region === "outside") return null;
  if (s.northOnly && c.lat < ORTHO.northMinLat) return null;
  return { key: `dgt-${sel}`, url: wmsUrl(s), maxzoom: ORTHO.maxzoom, attribution: s.attribution, region, series: s, info };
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
  if (layerExists(map, layerId)) {
    try { map.removeLayer(layerId); } catch (_) { /* em transição */ }
  }
  if (map.getSource(sourceId)) {
    try { map.removeSource(sourceId); } catch (_) { /* em transição */ }
  }
}

function addLayer(map, layerId, sourceId, spec) {
  removeLayer(map, layerId, sourceId);
  // `isStyleLoaded()` só é verdade com todas as fontes carregadas; se o estilo
  // ainda não existir, `addSource` falha e quem chama volta a tentar.
  if (!spec) return false;
  try {
    if (spec.image) {
      map.addSource(sourceId, {
        type: "image",
        url: spec.image.url,
        coordinates: spec.image.coordinates,
      });
    } else {
      map.addSource(sourceId, {
        type: "raster",
        tiles: [spec.url],
        tileSize: ORTHO.tileSize,
        minzoom: ORTHO.minzoom,
        maxzoom: spec.maxzoom || ORTHO.maxzoom,
      });
    }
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
    updateCompareLayout();
    return;
  }
  const credits = [a.attribution, b?.attribution].filter(Boolean);
  const hasDgt = [a, b].some((x) => x?.info?.kind === "dgt");
  el.textContent = [...new Set(credits)].join(" · ")
    + (hasDgt ? " · pontilhado = sem cobertura DGT" : "")
    + (state.gray ? " · conversão para cinza" : "");
  el.hidden = false;
  updateCompareLayout();
}

function updateStatus() {
  const status = document.getElementById("ortho-status");
  const attr = document.getElementById("ortho-attr");
  const season = document.getElementById("ortho-season");
  const info = state.year ? infoFor(state.year) : null;
  const [a, b] = specs();
  if (season) season.textContent = info ? `${info.season} · ${info.layer}` : "Sem ortofoto.";
  if (attr) {
    const credits = [a?.attribution, b?.attribution].filter(Boolean);
    attr.textContent = credits.length
      ? [...new Set(credits)].join(" · ") + (state.gray ? " · conversão para cinza" : "")
      : "";
  }
  let text = "";
  if (!state.year) text = "Desligada.";
  else if (!a) {
    if (state.map.getZoom() < ORTHO.minzoom) {
      text = `A ortofoto está disponível a partir do zoom ${ORTHO.minzoom}. Aproxima o mapa.`;
    } else if (info?.kind === "dgt") {
      const region = regionOf(state.map);
      if (region === "outside") {
        text = "Sem ortofoto DGT nesta vista (fora de Portugal continental). O mapa vetorial continua.";
      } else if (info.northOnly) {
        text = "Esta série cobre só o Norte de Portugal continental; a vista atual está fora.";
      } else {
        text = "Sem cobertura nesta vista.";
      }
    } else {
      text = "Fonte ainda não disponível (índice a carregar).";
    }
  } else if (info?.kind === "wayback") {
    text = "Esri Wayback: termos de uso por confirmar antes de divulgar o site.";
  } else if (info?.kind === "hist") {
    text = "Imagem histórica georreferenciada: confirma a licença antes de republicar.";
  } else {
    const bounds = state.map.getBounds();
    if (info?.northOnly && bounds.getSouth() < ORTHO.northMinLat) {
      text = "2021 cobre só o Norte; a parte sul da vista pode ficar sem imagem.";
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
    state.yearB = state.yearB || String(SERIES[SERIES.length - 1].year);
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
      ? `A ${infoFor(state.year)?.label || "—"} | B ${infoFor(state.yearB)?.label || "—"}`
      : "";
    const credit = document.getElementById("ortho-credit");
    if (state.compare && matchMedia("(max-width: 780px)").matches && credit && !credit.hidden) {
      const mapTop = map.getContainer().getBoundingClientRect().top;
      badge.style.top = `${Math.round(credit.getBoundingClientRect().bottom + 8 - mapTop)}px`;
    } else {
      badge.style.top = "";
    }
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
  divider.addEventListener("pointerup", () => { dragging = false; setUrl(); });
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
  const info = state.year ? infoFor(state.year) : null;
  if (season) season.textContent = info ? `${info.season} · ${info.layer}` : "Sem ortofoto.";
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
  const dgt = document.createElement("optgroup");
  dgt.label = "DGT (ortofoto)";
  for (const s of SERIES) {
    const o = document.createElement("option");
    o.value = String(s.year);
    o.textContent = s.label;
    o.title = s.season;
    dgt.appendChild(o);
  }
  select.appendChild(dgt);

  if (WAYBACK.years.length) {
    const wb = document.createElement("optgroup");
    wb.label = "Esri Wayback (satélite/aéreo)";
    for (const rel of WAYBACK.years) {
      const o = document.createElement("option");
      o.value = `wb:${rel.release}`;
      o.textContent = String(rel.year);
      o.title = `World Imagery Wayback ${rel.date}`;
      wb.appendChild(o);
    }
    select.appendChild(wb);

    const all = document.createElement("optgroup");
    all.label = "Wayback — todas as releases";
    for (const rel of WAYBACK.all) {
      const o = document.createElement("option");
      o.value = `wb:${rel.release}`;
      o.textContent = rel.date;
      o.title = `World Imagery Wayback ${rel.date}`;
      all.appendChild(o);
    }
    select.appendChild(all);
  }

  if (HIST.entries.length) {
    const hist = document.createElement("optgroup");
    hist.label = "Histórico (georreferenciado)";
    for (const h of HIST.entries) {
      const o = document.createElement("option");
      o.value = `hist:${h.id}`;
      o.textContent = `${h.titulo || h.id}${h.data ? ` (${h.data})` : ""}`;
      o.title = h.fonte || h.licenca || "";
      hist.appendChild(o);
    }
    select.appendChild(hist);
  }
}

function setYear(sel) {
  const value = sel ? String(sel) : null;
  if (!value) {
    state.year = null;
    state.compare = false;
    state.only = false;
    state.hooks.onOnlyChange?.(false);
    if (state.map2) destroyCompareMap();
  } else {
    state.year = value;
  }
  setUrl();
  updateControls();
  apply({ force: true });
}

function setOpacity(value) {
  state.opacity = clamp(Number(value) || ORTHO.defaultOpacity, 0.3, 1);
  safeSet(STORAGE.orthoOpacity, String(state.opacity));
  paint(state.map, "ortho");
  if (state.map2) paint(state.map2, "ortho-b");
  setUrl();
  updateStatus();
  updateControls();
}

function setGray(on) {
  state.gray = !!on;
  safeSet(STORAGE.orthoGray, state.gray ? "1" : "0");
  paint(state.map, "ortho");
  if (state.map2) paint(state.map2, "ortho-b");
  setUrl();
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
  setUrl();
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
  date?.addEventListener("change", () => setYear(date.value || null));
  opacity?.addEventListener("input", () => setOpacity(opacity.value));
  gray?.addEventListener("change", () => setGray(gray.checked));
  only?.addEventListener("change", () => setOnly(only.checked));
  compare?.addEventListener("change", () => setCompare(compare.checked));
  a?.addEventListener("change", () => {
    state.year = a.value || state.year;
    state.yearB = state.yearB || String(SERIES[SERIES.length - 1].year);
    setUrl();
    updateControls();
    apply({ force: true });
  });
  b?.addEventListener("change", () => {
    state.yearB = b.value || state.yearB;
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
  // A ortofoto arranca sempre desligada: só `?orto=…` a liga. O estado
  // anterior em localStorage já não a reabre (pedido de 12 dez 2026).
  try { localStorage.removeItem(STORAGE.ortho); } catch (_) { /* ignora */ }
  const urlSel = normalizeSel(q.get("orto"));
  state.year = urlSel || null;
  state.yearB = normalizeSel(q.get("ortoB")) || String(SERIES[SERIES.length - 1].year);
  state.compare = q.get("cmp") === "1" && !!state.year;
  const opParam = Number(q.get("ortoOp"));
  state.opacity = q.has("ortoOp") && Number.isFinite(opParam)
    ? clamp(opParam, 0.3, 1)
    : clamp(Number(safeGet(STORAGE.orthoOpacity)) || ORTHO.defaultOpacity, 0.3, 1);
  const grayParam = q.get("ortoGray");
  state.gray = grayParam === "1"
    ? true
    : (grayParam === "0" ? false : safeGet(STORAGE.orthoGray) === "1");
  state.only = q.get("ortoOnly") === "1" && !!state.year;
  if (q.has("cmpPct")) {
    const pctParam = Number(q.get("cmpPct"));
    if (Number.isFinite(pctParam)) state.dividerPct = clamp(pctParam, 15, 85);
  }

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
  if (state.only) state.hooks.onOnlyChange?.(true);
  updateControls();
  if (state.year) {
    setUrl();
    if (state.compare) setCompare(true);
    else apply({ force: true });
  } else {
    updateStatus();
  }
  void loadDynamic();
  registerServiceWorker();
  return state;
}

/** Wayback e imagens georreferenciadas chegam depois; só então entram no select. */
async function loadDynamic() {
  const get = async (url, fallback) => {
    try {
      const r = await fetch(url, { cache: "no-cache" });
      if (!r.ok) throw new Error(`${r.status}`);
      return await r.json();
    } catch (err) {
      console.warn(`Ortofoto: ${url}:`, err.message);
      return fallback;
    }
  };
  const [wb, hist] = await Promise.all([
    get(HISTORY.wayback, null),
    get(HISTORY.georef, null),
  ]);
  if (wb?.all) {
    WAYBACK.all = wb.all;
    WAYBACK.years = wb.years || [];
    WAYBACK.byRelease = new Map(wb.all.map((r) => [String(r.release), r]));
  }
  if (hist?.entries) {
    HIST.entries = hist.entries;
    HIST.byId = new Map(hist.entries.map((h) => [String(h.id), h]));
  }
  fillSelect(document.getElementById("ortho-date"), true);
  fillSelect(document.getElementById("ortho-date-a"), false);
  fillSelect(document.getElementById("ortho-date-b"), false);
  updateControls();
  if (state.year && (isWbSel(state.year) || isHistSel(state.year))) {
    state.sourceKey = null;
    state.mounted = false;
    apply({ force: true });
  }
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

export function orthoYear() {
  const info = infoFor(state.year);
  return info?.year || null;
}

/** Etiqueta da fonte ativa, usada como `source` nos desenhos OSM/OHM. */
export function orthoSourceLabel() {
  const info = infoFor(state.year);
  if (!info) return "Barragens";
  if (info.kind === "dgt") return `Barragens; ortofoto DGT ${info.year}`;
  if (info.kind === "wayback") return `Barragens; World Imagery Wayback ${info.wayback.date}`;
  return `Barragens; imagem histórica ${info.hist?.titulo || info.year || ""}`.trim();
}

/** «Antes e depois»: imagem histórica de um lado, ortofoto mais recente do outro. */
export function compareWith(histId) {
  setYear(`hist:${histId}`);
  state.yearB = String(SERIES[SERIES.length - 1].year);
  setCompare(true);
  const cantos = HIST.byId.get(histId)?.cantos;
  if (cantos) {
    const x = cantos.map((c) => c[0]), y = cantos.map((c) => c[1]);
    const cam = state.map.cameraForBounds([[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]], { padding: 40 });
    // Abaixo do zoom mínimo as imagens não são desenhadas.
    state.map.easeTo({ center: cam.center, zoom: Math.max(cam.zoom, ORTHO.minzoom + 0.1), duration: 800 });
  }
}

/** Desligar a comparação antes de desenhar (o desenho só existe no mapa A). */
export function stopCompare() {
  if (state.compare) setCompare(false);
}
