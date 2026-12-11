// Desenho de polígonos estilo iD/JOSM sobre o mapa (orto ou base).
// Guarda em localStorage e exporta .osm (OSM/OHM) ou .geojson.
// Não faz upload: o .osm abre-se no JOSM e carrega-se com a conta do utilizador.

import { STORAGE } from "./config.js";
import { orthoYear, stopCompare } from "./ortho.js";

const SRC = "src-draw";
const SRC_SEL = "src-draw-selected";
const SRC_DRAFT = "src-draw-draft";
const COLOR = "#e8a33d";

const KINDS = {
  reservoir: {
    label: "Albufeira / água",
    tags: { natural: "water", water: "reservoir" },
  },
  river: {
    label: "Rio / ribeira",
    tags: { natural: "water", water: "river" },
  },
  wetland: {
    label: "Zona húmida",
    tags: { natural: "wetland" },
  },
  forest: {
    label: "Floresta",
    tags: { natural: "wood" },
  },
  historic: {
    label: "Sítio histórico",
    tags: { historic: "archaeological_site" },
  },
  custom: {
    label: "Outro (sem preset)",
    tags: {},
  },
};

const state = {
  map: null,
  mode: "idle", // idle | draw | edit
  features: [],
  draft: [],
  cursor: null,
  selectedId: null,
  formId: null,
  dest: "osm",
  drag: null,
  lastClick: null,
  clickConsumed: false,
  saveTimer: 0,
  draftRaf: 0,
  initialized: false,
};

// ---------------------------------------------------------------------
// Funções puras (testadas em tests/draw.test.mjs)
// ---------------------------------------------------------------------

export function closeRing(coords) {
  const ring = coords.map(([lng, lat]) => [Number(lng), Number(lat)]);
  if (ring.length && (ring[0][0] !== ring[ring.length - 1][0]
      || ring[0][1] !== ring[ring.length - 1][1])) {
    ring.push([ring[0][0], ring[0][1]]);
  }
  return ring;
}

/** Área esférica aproximada, em hectares (fórmula usada pelo OSM). */
export function ringAreaHa(coords) {
  if (!coords || coords.length < 3) return 0;
  const R = 6378137;
  let sum = 0;
  for (let i = 0; i < coords.length; i += 1) {
    const [lon1, lat1] = coords[i];
    const [lon2, lat2] = coords[(i + 1) % coords.length];
    sum += ((lon2 - lon1) * Math.PI / 180)
      * (2 + Math.sin(lat1 * Math.PI / 180) + Math.sin(lat2 * Math.PI / 180));
  }
  return Math.abs(sum * R * R / 2) / 10000;
}

export function kindOf(kind) {
  return KINDS[kind] ? kind : "custom";
}

/** Tags OSM/OHM de um desenho; campos vazios não geram tags. */
export function tagsFor(feature) {
  const tags = { ...KINDS[kindOf(feature.kind)].tags };
  const add = (key, value) => {
    const v = String(value || "").trim();
    if (v) tags[key] = v;
  };
  add("name", feature.name);
  add("start_date", feature.start);
  add("end_date", feature.end);
  add("source", feature.source);
  add("note", feature.note);
  return tags;
}

export function buildGeoJson(features) {
  return {
    type: "FeatureCollection",
    features: features.map((f) => ({
      type: "Feature",
      id: f.id,
      properties: { id: f.id, kind: kindOf(f.kind), ...tagsFor(f) },
      geometry: { type: "Polygon", coordinates: [closeRing(f.coords)] },
    })),
  };
}

function escXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/** XML 0.6 com IDs negativos, pronto para abrir no JOSM (OSM ou OHM). */
export function buildOsmXml(features) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<osm version="0.6" generator="Aguas Represadas">',
  ];
  let next = -1;
  for (const f of features) {
    const coords = closeRing(f.coords);
    const ring = coords.slice(0, -1);
    const nodeIds = ring.map(() => next--);
    ring.forEach((c, i) => {
      lines.push(`  <node id="${nodeIds[i]}" lat="${Number(c[1]).toFixed(7)}" lon="${Number(c[0]).toFixed(7)}" />`);
    });
    lines.push(`  <way id="${next--}">`);
    for (const id of [...nodeIds, nodeIds[0]]) lines.push(`    <nd ref="${id}" />`);
    for (const [k, v] of Object.entries(tagsFor(f))) {
      lines.push(`    <tag k="${escXml(k)}" v="${escXml(v)}" />`);
    }
    lines.push("  </way>");
  }
  lines.push("</osm>");
  return lines.join("\n");
}

// ---------------------------------------------------------------------
// Estado local
// ---------------------------------------------------------------------

function newId() {
  return `drw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function cleanRing(input) {
  if (!Array.isArray(input)) return [];
  const out = [];
  for (const c of input) {
    if (!Array.isArray(c) || c.length < 2) continue;
    const lng = Number(c[0]);
    const lat = Number(c[1]);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
    if (lng < -180 || lng > 180 || lat < -90 || lat > 90) continue;
    out.push([lng, lat]);
  }
  if (out.length > 1) {
    const a = out[0];
    const b = out[out.length - 1];
    if (a[0] === b[0] && a[1] === b[1]) out.pop();
  }
  return out;
}

function normalizeFeature(raw) {
  if (!raw || typeof raw !== "object") return null;
  const props = raw.properties || {};
  const coords = cleanRing(raw.coords || raw.geometry?.coordinates?.[0] || []);
  if (coords.length < 3) return null;
  return {
    id: String(raw.id || props.id || newId()),
    name: String(raw.name ?? props.name ?? ""),
    kind: kindOf(raw.kind ?? props.kind),
    start: String(raw.start ?? props.start_date ?? ""),
    end: String(raw.end ?? props.end_date ?? ""),
    source: String(raw.source ?? props.source ?? ""),
    note: String(raw.note ?? props.note ?? ""),
    coords,
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE.draw);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    state.dest = parsed.dest === "ohm" ? "ohm" : "osm";
    state.features = (parsed.features || []).map(normalizeFeature).filter(Boolean);
  } catch (_) {
    state.features = [];
  }
}

function save() {
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE.draw, JSON.stringify({
        version: 1,
        dest: state.dest,
        features: state.features,
      }));
    } catch (_) { /* sem espaço ou modo privado */ }
  }, 160);
}

// ---------------------------------------------------------------------
// Mapa
// ---------------------------------------------------------------------

function emptyFC() {
  return { type: "FeatureCollection", features: [] };
}

function ensureLayers() {
  const map = state.map;
  if (!map) return;
  for (const id of [SRC, SRC_SEL, SRC_DRAFT]) {
    if (!map.getSource(id)) map.addSource(id, { type: "geojson", data: emptyFC() });
  }
  if (!map.getLayer("draw-fill")) {
    map.addLayer({
      id: "draw-fill", type: "fill", source: SRC,
      paint: { "fill-color": COLOR, "fill-opacity": 0.16, "fill-outline-color": COLOR },
    });
  }
  if (!map.getLayer("draw-line")) {
    map.addLayer({
      id: "draw-line", type: "line", source: SRC,
      paint: { "line-color": COLOR, "line-width": 2, "line-opacity": 0.9 },
    });
  }
  if (!map.getLayer("draw-selected-line")) {
    map.addLayer({
      id: "draw-selected-line", type: "line", source: SRC_SEL,
      filter: ["==", ["geometry-type"], "LineString"],
      paint: { "line-color": "#ffffff", "line-width": 2.5, "line-dasharray": [2, 1] },
    });
  }
  if (!map.getLayer("draw-handle")) {
    map.addLayer({
      id: "draw-handle", type: "circle", source: SRC_SEL,
      filter: ["==", ["get", "kind"], "handle"],
      paint: {
        "circle-radius": 5, "circle-color": "#ffffff",
        "circle-stroke-color": COLOR, "circle-stroke-width": 2,
      },
    });
  }
  if (!map.getLayer("draw-draft-line")) {
    map.addLayer({
      id: "draw-draft-line", type: "line", source: SRC_DRAFT,
      filter: ["==", ["geometry-type"], "LineString"],
      paint: { "line-color": "#ffffff", "line-width": 1.5, "line-dasharray": [1.5, 1.5] },
    });
  }
  if (!map.getLayer("draw-draft-point")) {
    map.addLayer({
      id: "draw-draft-point", type: "circle", source: SRC_DRAFT,
      filter: ["==", ["geometry-type"], "Point"],
      paint: {
        "circle-radius": ["case", ["==", ["get", "first"], true], 6,
          ["==", ["get", "cursor"], true], 3, 4],
        "circle-color": ["case", ["==", ["get", "first"], true], "#ffffff", COLOR],
        "circle-opacity": ["case", ["==", ["get", "cursor"], true], 0.55, 1],
        "circle-stroke-color": "#111111", "circle-stroke-width": 1,
      },
    });
  }
}

function selectedFeature() {
  return state.features.find((f) => f.id === state.selectedId) || null;
}

function renderMap() {
  const map = state.map;
  if (!map) return;
  if (!map.getSource(SRC)) ensureLayers();
  const src = map.getSource(SRC);
  if (!src) return;
  src.setData({
    type: "FeatureCollection",
    features: state.features.map((f) => ({
      type: "Feature",
      properties: { id: f.id, name: f.name, kind: f.kind },
      geometry: { type: "Polygon", coordinates: [closeRing(f.coords)] },
    })),
  });

  const sel = selectedFeature();
  const selFeatures = [];
  if (sel) {
    selFeatures.push({
      type: "Feature",
      properties: { kind: "line" },
      geometry: { type: "LineString", coordinates: closeRing(sel.coords) },
    });
    sel.coords.forEach((c, idx) => {
      selFeatures.push({
        type: "Feature",
        properties: { kind: "handle", idx },
        geometry: { type: "Point", coordinates: c },
      });
    });
  }
  map.getSource(SRC_SEL)?.setData({ type: "FeatureCollection", features: selFeatures });
  renderDraft();
}

function renderDraft() {
  const map = state.map;
  if (!map) return;
  const src = map.getSource(SRC_DRAFT);
  if (!src) return;
  const features = [];
  if (state.draft.length) {
    const line = [...state.draft];
    if (state.cursor) line.push(state.cursor);
    if (line.length > 1) {
      features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: line },
      });
    }
    state.draft.forEach((c, idx) => {
      features.push({
        type: "Feature",
        properties: { first: idx === 0 },
        geometry: { type: "Point", coordinates: c },
      });
    });
    if (state.cursor) {
      features.push({
        type: "Feature",
        properties: { cursor: true },
        geometry: { type: "Point", coordinates: state.cursor },
      });
    }
  }
  src.setData({ type: "FeatureCollection", features });
}

function scheduleDraft() {
  if (state.draftRaf) return;
  state.draftRaf = requestAnimationFrame(() => {
    state.draftRaf = 0;
    renderDraft();
  });
}

function screenNearFirst(point) {
  if (state.draft.length < 3) return false;
  const p = state.map.project(state.draft[0]);
  return Math.hypot(p.x - point.x, p.y - point.y) < 12;
}

function onClick(e) {
  if (state.mode === "draw") {
    const now = performance.now();
    const last = state.lastClick;
    const same = last && now - last.t < 340
      && Math.hypot(e.point.x - last.x, e.point.y - last.y) < 6;
    state.lastClick = { t: now, x: e.point.x, y: e.point.y };
    if (same) return; // segundo clique do duplo clique
    if (screenNearFirst(e.point)) {
      finishDraw();
      return;
    }
    state.draft.push([e.lngLat.lng, e.lngLat.lat]);
    state.cursor = null;
    renderMap();
    renderPanel();
    return;
  }

  if (state.mode === "edit" || state.mode === "idle") {
    const hits = state.map.queryRenderedFeatures(e.point, { layers: ["draw-fill"] });
    if (!hits.length) {
      if (state.mode === "edit") selectFeature(null);
      return;
    }
    const id = hits[0].properties.id;
    if (id !== state.selectedId) selectFeature(id);
    state.clickConsumed = true;
  }
}

function onDblClick(e) {
  if (state.mode !== "draw") return;
  e.originalEvent?.preventDefault();
  const [a, b] = [state.draft[state.draft.length - 1], state.draft[state.draft.length - 2]];
  if (a && b && Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9) {
    state.draft.pop();
  }
  state.cursor = null;
  finishDraw();
}

function onMouseMove(e) {
  if (state.drag) {
    state.drag.moved = true;
    if (state.drag.type === "vertex") {
      const f = selectedFeature();
      if (f && f.coords[state.drag.idx]) {
        f.coords[state.drag.idx] = [e.lngLat.lng, e.lngLat.lat];
        f.updatedAt = Date.now();
        renderMap();
        renderStatus();
      }
    } else if (state.drag.type === "polygon") {
      const f = selectedFeature();
      if (f) {
        const dLng = e.lngLat.lng - state.drag.start[0];
        const dLat = e.lngLat.lat - state.drag.start[1];
        f.coords = state.drag.origin.map(([lng, lat]) => [lng + dLng, lat + dLat]);
        f.updatedAt = Date.now();
        renderMap();
        renderStatus();
      }
    }
    state.map.getCanvas().style.cursor = "grabbing";
    return;
  }

  if (state.mode === "draw") {
    state.map.getCanvas().style.cursor = "crosshair";
    if (state.draft.length) {
      state.cursor = [e.lngLat.lng, e.lngLat.lat];
      scheduleDraft();
    }
  }
}

function onMouseUp() {
  if (state.drag) {
    state.drag = null;
    state.map.dragPan.enable();
    save();
    renderPanel();
    state.map.getCanvas().style.cursor = state.mode === "draw" ? "crosshair" : "";
  }
}

function onHandleDown(e) {
  if (state.mode !== "edit") return;
  const idx = Number(e.features?.[0]?.properties?.idx);
  if (!Number.isInteger(idx)) return;
  state.drag = { type: "vertex", idx, moved: false };
  state.map.dragPan.disable();
  e.preventDefault();
}

function onFillDown(e) {
  if (state.mode !== "edit" || state.drag) return;
  const id = e.features?.[0]?.properties?.id;
  if (!id) return;
  if (id !== state.selectedId) selectFeature(id);
  const f = selectedFeature();
  if (!f) return;
  state.drag = {
    type: "polygon", moved: false,
    start: [e.lngLat.lng, e.lngLat.lat],
    origin: f.coords.map(([lng, lat]) => [lng, lat]),
  };
  state.map.dragPan.disable();
  e.preventDefault();
}

function bindMap() {
  const map = state.map;
  map.on("click", onClick);
  map.on("dblclick", onDblClick);
  map.on("mousemove", onMouseMove);
  map.on("mouseup", onMouseUp);
  map.on("mousedown", "draw-handle", onHandleDown);
  map.on("mousedown", "draw-fill", onFillDown);
  map.on("mouseenter", "draw-handle", () => {
    if (state.mode === "edit") map.getCanvas().style.cursor = "grab";
  });
  map.on("mouseleave", "draw-handle", () => {
    if (state.mode !== "draw") map.getCanvas().style.cursor = "";
  });
  map.on("mouseenter", "draw-fill", () => {
    if (state.mode === "edit") map.getCanvas().style.cursor = "move";
  });
  map.on("mouseleave", "draw-fill", () => {
    if (state.mode !== "draw") map.getCanvas().style.cursor = "";
  });
}

// ---------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------

function defaultSource() {
  const year = orthoYear();
  return year ? `Águas Represadas; ortofoto DGT ${year}` : "Águas Represadas";
}

export function startDraw() {
  if (!state.map || state.mode === "draw") return;
  stopCompare();
  state.mode = "draw";
  state.draft = [];
  state.cursor = null;
  state.selectedId = null;
  state.formId = null;
  state.lastClick = null;
  state.map.doubleClickZoom.disable();
  state.map.getCanvas().style.cursor = "crosshair";
  document.getElementById("draw-hint").hidden = false;
  renderMap();
  renderPanel();
}

export function cancelDraw() {
  if (!state.map) return;
  state.draft = [];
  state.cursor = null;
  state.mode = state.selectedId ? "edit" : "idle";
  state.map.doubleClickZoom.enable();
  state.map.getCanvas().style.cursor = "";
  document.getElementById("draw-hint").hidden = true;
  renderMap();
  renderPanel();
}

export function finishDraw() {
  if (!state.map || state.draft.length < 3) {
    renderStatus();
    return;
  }
  const n = state.features.length + 1;
  const f = normalizeFeature({
    id: newId(),
    name: `Desenho ${n}`,
    kind: "reservoir",
    start: "",
    end: "",
    source: defaultSource(),
    note: "",
    coords: state.draft,
  });
  if (!f) return;
  state.features.push(f);
  state.selectedId = f.id;
  state.mode = "edit";
  state.draft = [];
  state.cursor = null;
  state.lastClick = null;
  state.map.doubleClickZoom.enable();
  state.map.getCanvas().style.cursor = "";
  document.getElementById("draw-hint").hidden = true;
  save();
  renderMap();
  renderPanel();
}

function selectFeature(id) {
  state.selectedId = id || null;
  state.formId = null;
  if (state.mode !== "draw") state.mode = id ? "edit" : "idle";
  renderMap();
  renderPanel();
}

function deleteSelected() {
  const f = selectedFeature();
  if (!f) return;
  if (!confirm(`Apagar "${f.name || "sem nome"}"?`)) return;
  state.features = state.features.filter((x) => x.id !== f.id);
  state.selectedId = null;
  state.formId = null;
  state.mode = "idle";
  save();
  renderMap();
  renderPanel();
}

function zoomSelected() {
  const f = selectedFeature();
  if (!f || !state.map) return;
  const lngs = f.coords.map((c) => c[0]);
  const lats = f.coords.map((c) => c[1]);
  state.map.fitBounds(
    [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
    { padding: 80, maxZoom: 17, duration: 600 },
  );
}

// ---------------------------------------------------------------------
// Painel
// ---------------------------------------------------------------------

function el(id) {
  return document.getElementById(id);
}

function formatHa(ha) {
  return `${new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 }).format(ha)} ha`;
}

function baseLabel() {
  const year = orthoYear();
  return year ? `ortofoto DGT ${year}` : "mapa base";
}

function renderStatus() {
  const status = el("draw-status");
  if (!status) return;
  const f = selectedFeature();
  if (state.mode === "draw") {
    status.textContent = `${state.draft.length} vértice(s) · duplo clique ou Enter fecha · Esc cancela`;
  } else if (f) {
    status.textContent = `${f.name || "Sem nome"} · ${formatHa(ringAreaHa(f.coords))} · ${f.coords.length} vértices`;
  } else {
    status.textContent = `${state.features.length} desenho(s) · base: ${baseLabel()}`;
  }
}

function fillForm(f) {
  if (!f) {
    state.formId = null;
    return;
  }
  el("draw-name").value = f.name;
  el("draw-kind").value = kindOf(f.kind);
  el("draw-start").value = f.start;
  el("draw-end").value = f.end;
  el("draw-source").value = f.source;
  el("draw-note").value = f.note;
  state.formId = f.id;
}

function renderList() {
  const list = el("draw-list");
  if (!list) return;
  list.innerHTML = "";
  for (const f of state.features) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "draw-item";
    btn.dataset.id = f.id;
    btn.classList.toggle("selected", f.id === state.selectedId);
    const name = document.createElement("span");
    name.className = "draw-item-name";
    name.textContent = f.name || "Sem nome";
    const meta = document.createElement("span");
    meta.className = "draw-item-meta";
    meta.textContent = `${formatHa(ringAreaHa(f.coords))} · ${f.coords.length} v.`;
    btn.append(name, meta);
    btn.addEventListener("click", () => selectFeature(f.id));
    li.appendChild(btn);
    list.appendChild(li);
  }
  el("draw-count").textContent = state.features.length ? String(state.features.length) : "";
}

function renderPanel() {
  renderList();
  renderStatus();
  const count = state.features.length;
  const finish = el("draw-finish");
  if (finish) finish.disabled = !(state.mode === "draw" && state.draft.length >= 3);
  const cancel = el("draw-cancel");
  if (cancel) cancel.hidden = state.mode !== "draw";
  const form = el("draw-form");
  const f = selectedFeature();
  if (form) form.hidden = !f;
  if (f && state.formId !== f.id) fillForm(f);
  if (!f) state.formId = null;
  for (const id of ["draw-export-osm", "draw-export-geojson"]) {
    const b = el(id);
    if (b) b.disabled = count === 0;
  }
  const newBtn = el("draw-new");
  if (newBtn) newBtn.textContent = state.mode === "draw" ? "Recomeçar" : "Novo polígono";
  const dest = el("draw-dest");
  if (dest) dest.value = state.dest;
}

function updateSelectedFromForm() {
  const f = selectedFeature();
  if (!f) return;
  f.name = el("draw-name").value;
  f.kind = kindOf(el("draw-kind").value);
  f.start = el("draw-start").value;
  f.end = el("draw-end").value;
  f.source = el("draw-source").value;
  f.note = el("draw-note").value;
  f.updatedAt = Date.now();
  save();
  renderList();
  renderStatus();
}

function download(text, filename, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportOsm() {
  if (!state.features.length) return;
  const date = new Date().toISOString().slice(0, 10);
  download(buildOsmXml(state.features), `desenhos-${state.dest}-${date}.osm`, "application/xml");
}

function exportGeoJson() {
  if (!state.features.length) return;
  const date = new Date().toISOString().slice(0, 10);
  download(JSON.stringify(buildGeoJson(state.features), null, 2),
    `desenhos-${date}.geojson`, "application/geo+json");
}

async function importGeoJson(file) {
  try {
    const parsed = JSON.parse(await file.text());
    const list = parsed.type === "FeatureCollection" ? parsed.features : [parsed];
    let added = 0;
    for (const raw of list) {
      const f = normalizeFeature(raw);
      if (!f) continue;
      f.id = newId();
      state.features.push(f);
      added += 1;
    }
    if (added) {
      state.selectedId = state.features[state.features.length - 1].id;
      state.mode = "edit";
      save();
      renderMap();
      renderPanel();
    }
  } catch (err) {
    console.warn("GeoJSON inválido:", err.message);
  }
}

function bindPanel() {
  if (!el("draw-new")) return;
  const kind = el("draw-kind");
  for (const [key, k] of Object.entries(KINDS)) {
    const o = document.createElement("option");
    o.value = key;
    o.textContent = k.label;
    kind.appendChild(o);
  }
  el("draw-new").addEventListener("click", () => {
    if (state.mode === "draw") cancelDraw();
    startDraw();
  });
  el("draw-finish").addEventListener("click", finishDraw);
  el("draw-cancel").addEventListener("click", cancelDraw);
  el("draw-delete").addEventListener("click", deleteSelected);
  el("draw-zoom").addEventListener("click", zoomSelected);
  el("draw-export-osm").addEventListener("click", exportOsm);
  el("draw-export-geojson").addEventListener("click", exportGeoJson);
  el("draw-dest").addEventListener("change", (e) => {
    state.dest = e.target.value === "ohm" ? "ohm" : "osm";
    save();
    renderStatus();
  });
  for (const id of ["draw-name", "draw-kind", "draw-start", "draw-end", "draw-source", "draw-note"]) {
    el(id).addEventListener("input", updateSelectedFromForm);
    el(id).addEventListener("change", updateSelectedFromForm);
  }
  el("draw-import").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) importGeoJson(file);
    e.target.value = "";
  });
}

function onKey(e) {
  const t = e.target;
  if (t && (["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName) || t.isContentEditable)) return;
  if (state.mode === "draw") {
    if (e.key === "Escape") {
      e.preventDefault();
      cancelDraw();
    } else if (e.key === "Enter") {
      e.preventDefault();
      finishDraw();
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      if (state.draft.length) {
        state.draft.pop();
        state.lastClick = null;
        renderMap();
        renderPanel();
      }
    }
  } else if (e.key === "Escape" && state.selectedId) {
    selectFeature(null);
  }
}

// ---------------------------------------------------------------------
// API
// ---------------------------------------------------------------------

export function initDraw(map) {
  if (state.initialized) return state;
  state.map = map;
  state.initialized = true;
  load();
  ensureLayers();
  bindMap();
  bindPanel();
  window.addEventListener("keydown", onKey);
  map.on("style.load", () => {
    ensureLayers();
    renderMap();
  });
  renderMap();
  renderPanel();
  if (new URLSearchParams(location.search).has("debug")) window.__draw = state;
  return state;
}

/** Só para guardas que não devem consumir o flag de edição (ex.: clusters). */
export function isDrawingMode() {
  return state.mode === "draw";
}

/** O clique no mapa deve ser ignorado pelo handler global de barragens. */
export function consumesMapClick() {
  if (state.mode === "draw") return true;
  if (state.clickConsumed) {
    state.clickConsumed = false;
    return true;
  }
  return false;
}
