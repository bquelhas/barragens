// =====================================================================
// Ponto de entrada: cria o mapa, carrega os dados e liga a interface.
// =====================================================================

import * as timeline from "./timeline.js";
import { MAP, DATA, LAYERS, USO_ORDER, PROJECT, STORAGE } from "./config.js";
import { escapeHtml, fetchJson } from "./utils.js";
// MapLibre 6 é ESM (o 6.x já não publica UMD). O global fica disponível para o
// brute-base.js/maplibre-contour, que o usam para controls e para o protocolo das curvas.
import * as maplibregl from "https://unpkg.com/maplibre-gl@6.21.0/dist/maplibre-gl.mjs";
import * as layers from "./layers.js";
import { initDams3d } from "./dams3d.js";
import * as ortho from "./ortho.js";
import * as draw from "./draw.js";
import * as historyView from "./history.js";
import * as panel from "./panel.js";
import * as search from "./search.js";
import * as discover from "./discover.js";

window.maplibregl = maplibregl;
let map;
let manifest = null;
let notion = {};
let lastGenerated = null;
let lastNotionUpdated = null;
let lastArquitecturaUpdated = null;
let lastSipaUpdated = null;
const REFRESH_MS = 60000;
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Base brute v1 (2D + relevo + 3D). O SDK é carregado em separado: se a base
// estiver fora, o mapa do projeto continua a funcionar sem 3D.
let base = null;
/**
 * Relevo por modo: em 2D as curvas de nível são a leitura do terreno; em 3D o
 * terreno é o próprio modelo. Os dois limiares dão histerese (sem flicker a
 * passar o pitch de um lado para o outro).
 */
const RELIEF = { density: 3, pitch3D: 22, pitch2D: 18, is3D: false };

async function createBase() {
  try {
    const { createBruteBase } = await import("https://brute.fyi/base/v1/brute-base.js");
    base = createBruteBase(map, {
      // Terreno/hillshade são ligados por syncReliefMode só em 3D (z≥10): em 2D
      // as curvas são a leitura do relevo e evita-se o DEM (e os 404 do oceano).
      terrain: false,
      hillshade: false,
      contours: { density: RELIEF.density },
      controls: true,
      threeD: { data: "https://maps.brute.fyi/3d", trees: true, models: true },
    });
    base.onReady(() => {
      layers.demoteBelowBase3D?.();
      demoteContours();
      syncReliefMode();
    });
    if (new URLSearchParams(location.search).has("debug")) window.__base = base;
  } catch (err) {
    console.warn("Base brute/3D indisponível:", err);
  }
}

/** Curvas e dados abaixo dos rótulos (e do 3D, quando a camada já existe). */
function demoteContours() {
  const anchor = ["dams-selected", "related-halo", "reservoirs-fill", "brute-3d", "place"]
    .find((id) => map.getLayer(id));
  if (!anchor) return;
  for (const id of ["brute-contours-labels", "brute-contours"]) {
    if (map.getLayer(id)) map.moveLayer(id, anchor);
  }
}

/** 2D (pitch baixo) → curvas ligadas; 3D → curvas desligadas. */
function syncReliefMode() {
  if (!base) return;
  const pitch = map.getPitch();
  if (!RELIEF.is3D && pitch >= RELIEF.pitch3D) {
    RELIEF.is3D = true;
    applyReliefMode();
  } else if (RELIEF.is3D && pitch <= RELIEF.pitch2D) {
    RELIEF.is3D = false;
    applyReliefMode();
  } else {
    applyReliefZoom();
  }
}

/** Só é chamado quando o modo muda: ligar/desligar curvas reconstrói a fonte. */
function applyReliefMode() {
  const on3D = RELIEF.is3D;
  base.setContours(!on3D, RELIEF.density);
  layers.setLowZoomContours(!on3D);
  if (!on3D) demoteContours();
  applyReliefZoom(true);
}

/**
 * Terreno/hillshade só em 3D e a partir do z10: abaixo disso o Mapterhorn não
 * tem tiles de oceano (404 na consola) e o 3D não acrescenta nada.
 */
let reliefOn = null;
function applyReliefZoom(force = false) {
  if (!base) return;
  const want = RELIEF.is3D && map.getZoom() >= 10;
  if (!force && want === reliefOn) return;
  reliefOn = want;
  base.setTerrain(want);
  base.setHillshade(want);
}

// ---------------------------------------------------------------------
// Tema
// ---------------------------------------------------------------------

function currentTheme() {
  // O mapa é sempre escuro; dia/noite muda só os painéis (papel ou tinta).
  try { return localStorage.getItem(STORAGE.theme) === "light" ? "light" : "dark"; } catch (_) { return "dark"; }
}

function applyTheme(theme, { restyle = true } = {}) {
  document.documentElement.dataset.theme = theme;
  const btn = document.getElementById("btn-dark");
  if (btn) {
    btn.textContent = theme === "dark" ? "dia" : "noite";
    btn.setAttribute("aria-label", theme === "dark" ? "Painéis claros" : "Painéis escuros");
    btn.title = btn.getAttribute("aria-label");
  }
  if (restyle && map) {
    map.setStyle(MAP.styles[theme], { diff: false });
    map.once("style.load", () => {
      layers.rebuildAfterStyleChange();
      ortho.rebuildOrtho();
    });
  }
}

// ---------------------------------------------------------------------
// Estado no URL (#map=z/lat/lon&dam=way/123)
// ---------------------------------------------------------------------

function parseHash() {
  const out = { view: null, dam: null };
  for (const part of location.hash.replace(/^#/, "").split("&")) {
    const [k, v] = part.split("=");
    if (k === "map" && v) {
      const [z, lat, lon] = v.split("/").map(Number);
      if ([z, lat, lon].every(Number.isFinite)) out.view = { z, lat, lon };
    } else if (k === "dam" && v) out.dam = decodeURIComponent(v);
  }
  return out;
}

function writeHash() {
  const c = map.getCenter();
  const parts = [`map=${map.getZoom().toFixed(2)}/${c.lat.toFixed(4)}/${c.lng.toFixed(4)}`];
  if (layers.selectedDamId()) parts.push(`dam=${encodeURIComponent(layers.selectedDamId())}`);
  // Preserva a query (?orto=…&cmp=1&…): o link partilhado leva vista + ortofoto.
  history.replaceState(null, "", `${location.pathname}${location.search}#${parts.join("&")}`);
}

function showShareToast(text) {
  const el = document.getElementById("share-toast");
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  clearTimeout(showShareToast.timer);
  showShareToast.timer = setTimeout(() => { el.hidden = true; }, 2200);
}

async function shareView() {
  writeHash();
  const url = location.href;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title: document.title, url });
      return;
    } catch (err) {
      if (err?.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    showShareToast("Link copiado");
  } catch (_) {
    window.prompt("Copia este link:", url);
  }
}

// ---------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------

async function boot() {
  // Nome/subtítulo a partir da configuração.
  document.getElementById("brand-name").textContent = PROJECT.name;
  document.title = PROJECT.name;

  applyTheme(currentTheme(), { restyle: false });

  const [manifestData, notionData] = await Promise.all([
    fetchJson(DATA.manifest, null),
    fetchJson(DATA.notion, {}),
  ]);
  manifest = manifestData;
  notion = notionData || {};
  // Os dados seguem já, em paralelo, enquanto o mapa base arranca.
  layers.prime({ manifest, notion });
  for (const l of LAYERS) if (l.default) layers.preloadLayerData(l.key);
  lastGenerated = manifest?.generated_at || null;
  lastNotionUpdated = manifest?.notion_updated_at || null;
  lastArquitecturaUpdated = manifest?.arquitectura_updated_at || null;
  lastSipaUpdated = manifest?.sipa_updated_at || null;
  showSampleBanner(manifest);

  const initial = parseHash();
  const start = initial.view || { z: MAP.zoom, lat: MAP.center[1], lon: MAP.center[0] };

  map = new maplibregl.Map({
    container: "map",
    style: MAP.styles[document.documentElement.dataset.theme || "light"],
    center: [start.lon, start.lat], zoom: start.z,
    minZoom: MAP.minZoom, maxZoom: MAP.maxZoom, attributionControl: false,
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: MAP.attribution }), "bottom-right");
  // A legenda móvel fica acima da atribuição e dos controlos do canto inferior
  // direito; a altura destes muda quando a atribuição abre/fecha.
  const attrib = map.getContainer().querySelector(".maplibregl-ctrl-attrib");
  // A atribuição compacta começa aberta e ocupa toda a largura; fecha-se e
  // fica no botão «i», como é habitual. O utilizador pode reabrir.
  const collapseAttrib = () => {
    if (attrib?.classList.contains("maplibregl-compact-show")) {
      attrib.querySelector("summary")?.click();
    }
  };
  setTimeout(collapseAttrib, 0);
  map.once("idle", collapseAttrib);
  const syncAttrib = () => {
    if (!attrib) return;
    const top = attrib.getBoundingClientRect().top;
    const bottom = Math.max(0, Math.ceil(window.innerHeight - top + 8));
    document.documentElement.style.setProperty("--legend-bottom", `${bottom}px`);
  };
  syncAttrib();
  window.addEventListener("resize", syncAttrib);
  if (attrib && "ResizeObserver" in window) new ResizeObserver(syncAttrib).observe(attrib);
  // A escala vem do brute-base (`controls: true`).
  map.once("style.load", () => onMapReady(initial));
  // Sem vista no URL, enquadra o continente em qualquer formato de ecrã.
  if (!initial.view) map.fitBounds(MAP.bounds, { padding: 24, animate: false });
  map.on("error", (e) => console.warn("MapLibre:", e?.error?.message || e));
}

async function onMapReady(initial) {
  panel.initPanel({
    map, manifest,
    onFiltersChange: (f) => { layers.applyFilters(f); discover.refreshList(); writeHash(); document.dispatchEvent(new CustomEvent("filterschange")); },
    onLayerToggle: (key, visible) => { layers.setVisibility(key, visible); panel.setLayerVisible(key, visible); },
    onListSort: (field) => discover.setSort(field),
    onListShow: () => discover.refreshList(),
    onOpenDamById: (damId) => openDamById(damId, null),
  });
  search.initSearch({
    onSelectDam: (damId, coords) => openDamById(damId, coords),
    onSelectReservoir: (item) => openReservoir(item),
  });
  await createBase();
  layers.init({ map, manifest, notion });
  demoteContours();
  // Estado inicial do relevo: 2D (curvas) por omissão; se o URL/gesto já vier
  // inclinado, o syncReliefMode abaixo trata do 3D.
  layers.setLowZoomContours(true);
  RELIEF.is3D = map.getPitch() >= RELIEF.pitch3D;
  if (RELIEF.is3D && base) {
    base.setContours(false);
    layers.setLowZoomContours(false);
  }
  applyReliefZoom(true);
  // Pré-carrega (só dados) as camadas curadas, para a ficha poder listá-las.
  layers.preloadLayerData("submersos");
  layers.preloadLayerData("bairros");

  const filters = panel.getFilters();
  await layers.ensureLayer("dams");
  layers.applyFilters(filters);
  document.getElementById("loading").hidden = true;
  for (const l of LAYERS) {
    if (!l.default || l.key === "dams") continue;
    await layers.ensureLayer(l.key);
    layers.applyFilters(filters);
  }

  search.setData(layers.allDams(), layers.allReservoirs());
  panel.fillRivers(layers.allDams());
  layers.demoteBelowBase3D();
  // Geometria 3D opcional (data/dams_3d.geojson): silenciosa se não existir.
  // Não bloqueia o arranque: a camada entra quando o ficheiro estiver lido.
  void initDams3d(map);
  // A ortofoto entra depois das camadas vetoriais para não ser apagada por
  // reconstruções do relevo/3D; `beforeId` coloca-a por baixo dos dados.
  ortho.initOrtho(map, { onOnlyChange: layers.setOrthoOnly });
  historyView.initHistory(map);
  // Por último, para os polígonos ficarem acima da ortofoto e dos vetores.
  draw.initDraw(map);

  discover.initDiscover({
    map, manifest,
    allDams: layers.allDams,
    visibleDams: layers.visibleDams,
    onSelectDam: (damId, coords) => openDamById(damId, coords),
    onHoverDam: (damId) => layers.setHover(damId),
  });

  wireMapEvents();
  // Relevo por modo (2D curvas / 3D sem curvas): o `pitch` dispara durante a
  // inclinação; a histerese em syncReliefMode evita ligar/desligar a cada frame.
  map.on("pitch", syncReliefMode);
  map.on("moveend", syncReliefMode);
  syncReliefMode();
  wireChrome();
  fillScopeCounts();
  if (new URLSearchParams(location.search).has("debug")) window.__map = map;

  if (initial.dam) openDamById(initial.dam, null);

  setInterval(checkForUpdates, REFRESH_MS);
  document.getElementById("loading").hidden = true;
  document.body.classList.add("ready");
}

async function checkForUpdates() {
  try {
    const fresh = await fetchJson(`${DATA.manifest}?t=${Date.now()}`, null);
    if (!fresh) return;
    const osmChanged = fresh.generated_at && fresh.generated_at !== lastGenerated;
    const notionChanged = fresh.notion_updated_at
      && fresh.notion_updated_at !== lastNotionUpdated;
    const arquitecturaChanged = fresh.arquitectura_updated_at
      && fresh.arquitectura_updated_at !== lastArquitecturaUpdated;
    const sipaChanged = fresh.sipa_updated_at
      && fresh.sipa_updated_at !== lastSipaUpdated;
    if (!osmChanged && !notionChanged && !arquitecturaChanged && !sipaChanged) return;
    lastGenerated = fresh.generated_at || lastGenerated;
    lastNotionUpdated = fresh.notion_updated_at || lastNotionUpdated;
    lastArquitecturaUpdated = fresh.arquitectura_updated_at || lastArquitecturaUpdated;
    lastSipaUpdated = fresh.sipa_updated_at || lastSipaUpdated;
    manifest = fresh;
    notion = (await fetchJson(`${DATA.notion}?t=${Date.now()}`, {})) || {};
    layers.setNotion(notion);
    if (arquitecturaChanged || sipaChanged || osmChanged) heritage = null;
    await layers.reloadData();
    search.setData(layers.allDams(), layers.allReservoirs());
    fillScopeCounts();
    showSampleBanner(manifest);
    console.info("[dados] atualizados para", fresh.generated_at);
  } catch (err) {
    console.warn("Falha ao recarregar dados novos:", err);
  }
}

// ---------------------------------------------------------------------
// Eventos do mapa
// ---------------------------------------------------------------------

function wireMapEvents() {
  map.on("moveend", writeHash);
  map.on("zoomend", writeHash);

  if (map.getLayer("dams-clusters")) {
    map.on("click", "dams-clusters", (e) => {
      if (draw.isDrawingMode()) return;
      const f = e.features[0];
      map.getSource(layers.damsSourceId).getClusterExpansionZoom(f.properties.cluster_id)
        .then((zoom) => map.easeTo({ center: f.geometry.coordinates, zoom })).catch(() => {});
    });
  }
  if (map.getLayer("dams-points")) {
    map.on("mouseenter", "dams-points", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "dams-points", () => (map.getCanvas().style.cursor = ""));
  }
  if (map.getLayer("reservoirs-fill")) {
    map.on("mouseenter", "reservoirs-fill", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "reservoirs-fill", () => (map.getCanvas().style.cursor = ""));
  }
  if (map.getLayer("pois-fill")) {
    map.on("mouseenter", "pois-fill", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "pois-fill", () => (map.getCanvas().style.cursor = ""));
  }
  if (map.getLayer("submersos-point")) {
    map.on("mouseenter", "submersos-point", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "submersos-point", () => (map.getCanvas().style.cursor = ""));
  }
  if (map.getLayer("bairros-point")) {
    map.on("mouseenter", "bairros-point", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "bairros-point", () => (map.getCanvas().style.cursor = ""));
  }

  // Um único handler de clique. Prioridade: cluster > barragem > albufeira >
  // barragem mais próxima (garante que continua clicável com ícones sobrepostos).
  map.on("click", (e) => {
    if (draw.consumesMapClick()) return;
    const damLayers = ["dams-points", "dams-clusters"].filter((id) => map.getLayer(id));
    const damHits = damLayers.length ? map.queryRenderedFeatures(e.point, { layers: damLayers }) : [];
    if (damHits.length) {
      const f = damHits[0];
      if (f.layer.id === "dams-clusters") {
        map.getSource(layers.damsSourceId).getClusterExpansionZoom(f.properties.cluster_id)
          .then((zoom) => map.easeTo({ center: f.geometry.coordinates, zoom })).catch(() => {});
        return;
      }
      openDam(f);
      return;
    }
    const resLayers = ["reservoirs-fill", "reservoirs-outline"].filter((id) => map.getLayer(id));
    const resHits = resLayers.length ? map.queryRenderedFeatures(e.point, { layers: resLayers }) : [];
    if (resHits.length) { openReservoirProps(resHits[0].properties); return; }

    const poiLayers = ["pois-fill", "pois-line"].filter((id) => map.getLayer(id));
    const poiHits = poiLayers.length ? map.queryRenderedFeatures(e.point, { layers: poiLayers }) : [];
    if (poiHits.length) { openPoi(poiHits[0].properties); return; }

    const dgegLayers = ["dgeg_plants-fill", "dgeg_plants-line"].filter((id) => map.getLayer(id));
    const dgegHits = dgegLayers.length ? map.queryRenderedFeatures(e.point, { layers: dgegLayers }) : [];
    if (dgegHits.length) { openDgeg(dgegHits[0].properties); return; }

    const aaLayers = ["arquitectura-point", "arquitectura-label"]
      .filter((id) => map.getLayer(id));
    const aaHits = aaLayers.length ? map.queryRenderedFeatures(e.point, { layers: aaLayers }) : [];
    if (aaHits.length) { openAA(aaHits[0].properties); return; }

    const sipaLayers = ["sipa-point", "sipa-label"]
      .filter((id) => map.getLayer(id));
    const sipaHits = sipaLayers.length ? map.queryRenderedFeatures(e.point, { layers: sipaLayers }) : [];
    if (sipaHits.length) { openSipa(sipaHits[0].properties); return; }

    const curatedLayers = ["submersos-point", "submersos-label", "bairros-point", "bairros-label"]
      .filter((id) => map.getLayer(id));
    const curatedHits = curatedLayers.length ? map.queryRenderedFeatures(e.point, { layers: curatedLayers }) : [];
    if (curatedHits.length) { openCurated(curatedHits[0]); return; }

    const near = nearestDam(e.point, 22);
    if (near) openDam(near);
    else closeDetail();
  });
}

/** Barragem cujo ponto projetado está a ≤ `maxPx` do clique. */
function nearestDam(point, maxPx) {
  let best = null;
  let bestD = maxPx;
  for (const d of layers.visibleDams()) {
    const p = map.project(d.geometry.coordinates);
    const dx = p.x - point.x, dy = p.y - point.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= bestD) { bestD = dist; best = d; }
  }
  return best;
}

// ---------------------------------------------------------------------
// Barra superior / atalhos
// ---------------------------------------------------------------------

/** Âmbito (com página/todas), legenda e barra inferior do telemóvel. */
function wireNav() {
  const notionBox = document.getElementById("filter-notion");
  const scope = document.getElementById("scope");
  const sync = () => scope.querySelectorAll("button").forEach((b) => {
    b.setAttribute("aria-pressed", String((b.dataset.scope === "notion") === notionBox.checked));
  });
  scope.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    notionBox.checked = b.dataset.scope === "notion";
    notionBox.dispatchEvent(new Event("change"));
  });
  notionBox.addEventListener("change", sync);

  const legend = document.getElementById("legend");
  const btnLegend = document.getElementById("btn-legend");
  btnLegend.addEventListener("click", () => {
    legend.hidden = !legend.hidden;
    btnLegend.setAttribute("aria-expanded", String(!legend.hidden));
  });

  timeline.initTimeline({ dams: layers.allDams, count: () => layers.visibleDams().length, onChange: panel.setYearMax, onOpen: (id) => openDamById(id, null) });
  document.getElementById("btn-timeline").addEventListener("click", discover.hideWelcome);
  document.getElementById("btn-near").addEventListener("click", nearMe);
  document.addEventListener("histcompare", (e) => {
    historyView.hideHistoricalOverlay();
    discover.hideWelcome();
    ortho.compareWith(e.detail.id);
    if (matchMedia("(max-width: 780px)").matches) panel.setSheet("collapsed");
  });

  const nav = document.getElementById("bottom-nav");
  const drawer = document.getElementById("drawer");
  const syncNav = () => {
    const tab = drawer.hidden ? "mapa" : drawer.querySelector(".tab.active")?.dataset.tab;
    nav.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.nav === tab));
  };
  nav.addEventListener("click", (e) => {
    const to = e.target.closest("button")?.dataset.nav;
    if (to === "mapa") panel.closeDrawer();
    else if (to === "lista") panel.openListTab();
    else if (to === "orto") panel.openOrthoTab();
    else if (to === "camadas") panel.openLayersTab();
  });
  new MutationObserver(syncNav).observe(drawer, { attributes: true, subtree: true, attributeFilter: ["hidden", "class"] });
}

/** Lista de fontes no ecrã de ajuda, a partir do registo `data/fontes.json`. */
async function showSources() {
  const box = document.getElementById("fontes-lista");
  if (box.childElementCount) return;
  const [reg, todo] = await Promise.all([fetchJson(DATA.fontes, null), fetchJson(DATA.porJustificar, null)]);
  document.getElementById("por-justificar").innerHTML = todo
    ? `<p class="small">${todo.total} informações sem fonte, por confirmar ou com fontes que não concordam, incluindo licenças.</p>${todo.grupos.map((g) =>
      `<details class="small"><summary>${escapeHtml(g.nome)} (${g.itens.length})</summary><ul class="proofs">${g.itens.map((i) =>
        `<li><strong>${escapeHtml(i.onde)}:</strong> ${escapeHtml(i.falta)}</li>`).join("")}</ul></details>`).join("")}`
    : "Não foi possível carregar a lista.";
  if (!reg) { box.textContent = "Não foi possível carregar a lista de fontes."; return; }
  const link = (u, t) => `<a href="${escapeHtml(u)}" target="_blank" rel="noopener">${escapeHtml(t)}</a>`;
  box.innerHTML = reg.fontes.filter((f) => f.nome !== "Este registo").map((f) =>
    `<p class="small"><strong>${link(f.url, f.nome)}</strong>. ${escapeHtml(f.uso)}
     <span class="muted">${escapeHtml(f.licenca.replaceAll("**", ""))}.</span>${f.pendente ? ` <strong>Por esclarecer:</strong> ${escapeHtml(f.pendente)}` : ""}</p>`).join("");
}

/** Ordena a lista pela distância a quem está a ver; a posição não sai do browser. */
function nearMe() {
  const status = document.getElementById("near-status");
  if (!navigator.geolocation) { status.textContent = "Este browser não dá a localização."; return; }
  status.textContent = "A localizar…";
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    status.textContent = "";
    const here = [coords.longitude, coords.latitude];
    discover.setOrigin(here);
    map.easeTo({ center: here, zoom: 9, duration: REDUCED ? 0 : 800 });
  }, (err) => {
    status.textContent = err.code === 1
      ? "Sem autorização para usar a localização."
      : "Não foi possível obter a localização.";
  }, { timeout: 10000, maximumAge: 300000 });
}

/** Números do seletor de âmbito, contados nos dados carregados. */
function fillScopeCounts() {
  const all = layers.allDams();
  const n = all.filter((d) => d.properties.notion_url).length;
  document.querySelector('#scope [data-scope="all"] b').textContent = all.length;
  document.querySelector('#scope [data-scope="notion"] b').textContent = n;
}

function wireChrome() {
  document.getElementById("btn-dark").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(STORAGE.theme, next); } catch (_) { /* ignora */ }
    applyTheme(next, { restyle: false });
  });

  const help = document.getElementById("help-modal");
  document.getElementById("btn-help").addEventListener("click", () => {
    // O "?" abre o ecrã de boas-vindas (com atalho para "Como usar").
    discover.toggleWelcome();
  });
  document.getElementById("help-close").addEventListener("click", () => (help.hidden = true));
  help.addEventListener("click", (e) => { if (e.target === help) help.hidden = true; });

  // Atalho "Como usar" dentro das boas-vindas.
  const sub = document.getElementById("welcome-title");
  if (sub && !document.getElementById("welcome-help")) {
    const a = document.createElement("button");
    a.id = "welcome-help"; a.className = "btn"; a.type = "button"; a.textContent = "Como usar";
    a.style.marginTop = "10px";
    a.addEventListener("click", () => { help.hidden = false; showSources(); });
    const f = document.createElement("button");
    f.className = "btn"; f.type = "button"; f.textContent = "Fontes dos dados";
    f.addEventListener("click", async () => {
      help.hidden = false;
      await showSources();
      document.getElementById("fontes").scrollIntoView();
    });
    queueMicrotask(() => a.after(" ", f));
    sub.insertAdjacentElement("afterend", a);
  }

  wireNav();

  document.getElementById("btn-search")?.addEventListener("click", () => {
    document.getElementById("search-wrap").classList.toggle("open");
    document.getElementById("search-input").focus();
  });

  document.getElementById("btn-ortho")?.addEventListener("click", () => panel.openOrthoTab());
  document.getElementById("btn-draw")?.addEventListener("click", () => panel.openDrawTab());
  document.getElementById("btn-share")?.addEventListener("click", () => { void shareView(); });
  document.getElementById("ortho-share")?.addEventListener("click", () => { void shareView(); });

  document.getElementById("detail-close").addEventListener("click", closeDetail);
  wireSheetDrag();

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!help.hidden) help.hidden = true;
    else if (!document.getElementById("welcome").hidden) discover.hideWelcome();
    else closeDetail();
  });

  addEventListener("resize", debounce(() => { map.resize(); }, 150));
}

// ---------------------------------------------------------------------
// Bottom sheet (telemóvel)
// ---------------------------------------------------------------------

function wireSheetDrag() {
  const grip = document.getElementById("detail-grip");
  if (!grip) return;
  let startY = null;
  grip.addEventListener("pointerdown", (e) => { startY = e.clientY; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener("pointerup", (e) => {
    if (startY == null) return;
    const dy = e.clientY - startY;
    const cur = document.getElementById("detail").dataset.sheet || "half";
    let next = cur;
    if (dy < -30) next = cur === "collapsed" ? "half" : "full";
    else if (dy > 30) next = cur === "full" ? "half" : "collapsed";
    panel.setSheet(next);
    startY = null;
  });
}

// ---------------------------------------------------------------------
// Abrir/fechar ficha
// ---------------------------------------------------------------------

let heritage = null;
let fichas = null;

/** Património e ficha técnica: ficheiros grandes, pedidos só na 1.ª ficha. */
async function fillFicha(damId) {
  heritage ??= Promise.all([
    fetchJson(DATA.arquitectura, {}), fetchJson(DATA.arquitecturaMap, {}),
    fetchJson(DATA.sipa, {}), fetchJson(DATA.sipaMap, {}),
  ]).then(([arquitectura, arquitecturaMap, sipa, sipaMap]) =>
    layers.setHeritage({ arquitectura, arquitecturaMap, sipa, sipaMap }));
  fichas ??= fetchJson(DATA.fichas, {});
  const current = () => layers.selectedDamId() === damId;
  void fichas.then((f) => { if (current()) panel.setFichaTecnica(f?.[damId]); });
  void fichas.then((f) => timeline.storageHtml(damId, f?.[damId]?.capacidade_hm3))
    .then((html) => { if (html && current()) panel.setStorage(html); });
  await heritage;
  if (current()) panel.setHeritage(layers.heritageFor(damId));
}

function openDam(feature) {
  const p = feature.properties;
  panel.showDetail({ type: "Feature", properties: p, geometry: feature.geometry || { coordinates: [0, 0] } });
  panel.setCurated(layers.curatedForDam(p.dam_id, p.name || p.name_pt || p.name_es));
  layers.selectDam(p.dam_id, p.reservoir_id);
  discover.markSelected(p.dam_id);
  void fillFicha(p.dam_id);
  layers.highlightRelated(feature).then((rel) => panel.setRelated(rel)).catch((err) => console.warn("Rede relacionada:", err));
  writeHash();
}

async function openDamById(damId, coords) {
  if (!damId) return;
  await layers.ensureLayer("dams");
  const dam = layers.getDam(damId);
  if (dam) {
    panel.showDetail(dam);
    panel.setCurated(layers.curatedForDam(
      damId, dam.properties.name || dam.properties.name_pt || dam.properties.name_es));
    layers.selectDam(damId, dam.properties.reservoir_id);
    discover.markSelected(damId);
    void fillFicha(damId);
    layers.highlightRelated(dam).then((rel) => panel.setRelated(rel)).catch((err) => console.warn("Rede relacionada:", err));
    flyTo(coords || dam.geometry.coordinates);
  } else if (coords) {
    flyTo(coords);
  }
  writeHash();
}

function closeDetail() {
  panel.hideDetail();
  layers.clearSelection();
  discover.markSelected(null);
  writeHash();
}

/** Abre a ficha de uma albufeira (ou da barragem associada, se existir). */
function openReservoir(item) {
  if (item.coords) flyTo(item.coords);
  if (item.damId) { openDamById(item.damId, null); return; }
  const feature = layers.allReservoirs().find((r) => r.properties.reservoir_id === item.reservoirId);
  openReservoirProps({ name: item.name, reservoir_id: item.reservoirId, ...(feature?.properties || {}) });
}

function openReservoirProps(props) {
  if (props.dam_id) { openDamById(props.dam_id, null); return; }
  layers.selectDam(null, props.reservoir_id);
  panel.showReservoir(props);
  discover.markSelected(null);
  writeHash();
}

/** Mostra o cartão de um ponto de interesse (património). */
function openPoi(props) {
  layers.clearSelection();
  panel.showPoi(props);
  discover.markSelected(null);
  writeHash();
}

/** Mostra o cartão de uma central licenciada da DGEG. */
function openDgeg(props) {
  layers.clearSelection();
  panel.showDgeg(props);
  discover.markSelected(null);
  writeHash();
}

/** Mostra o cartão de um ponto curado (povoado submerso ou bairro novo). */
function openCurated(feature) {
  layers.clearSelection();
  panel.showCurated(feature.properties || {}, feature.geometry?.coordinates);
  discover.markSelected(null);
  writeHash();
}

/** Mostra o cartão de um equipamento do Arquitectura Aqui. */
function openAA(props) {
  layers.clearSelection();
  panel.showAA(props || {});
  discover.markSelected(null);
  writeHash();
}

/** Mostra o cartão de um monumento SIPA. */
function openSipa(props) {
  layers.clearSelection();
  panel.showSipa(props || {});
  discover.markSelected(null);
  writeHash();
}

function flyTo(coords) {
  if (!coords) return;
  // Desvia o centro para a barragem não ficar tapada pela ficha.
  const narrow = matchMedia("(max-width: 780px)").matches;
  const open = !document.getElementById("detail").hidden;
  const { clientWidth: w, clientHeight: h } = map.getContainer();
  const offset = !open ? [0, 0] : narrow ? [0, -Math.round(h * 0.2)] : [-Math.round(Math.min(200, w * 0.15)), 0];
  const opts = { center: coords, zoom: Math.max(map.getZoom(), 11), offset };
  if (REDUCED) map.easeTo({ ...opts, duration: 0 }); else map.flyTo({ ...opts, essential: true });
}

// ---------------------------------------------------------------------
// Aviso de dados de amostra
// ---------------------------------------------------------------------

function showSampleBanner(manifest) {
  const banner = document.getElementById("sample-banner");
  const text = document.getElementById("sample-banner-text");
  const sc = manifest?.sample_countries || [];
  if (!manifest || !(manifest.sample || sc.length)) {
    banner.hidden = true;
    document.documentElement.style.setProperty("--banner-h", "0px");
    if (map) map.resize();
    return;
  }
  text.innerHTML = sc.length && sc.length < (manifest.countries || []).length
    ? `<strong>Dados de amostra</strong> para ${sc.join(" e ")}. As restantes são dados reais do OpenStreetMap.`
    : "Estás a ver <strong>dados de amostra</strong>. Corre o pipeline para carregar os dados reais do OpenStreetMap.";
  banner.hidden = false;
  requestAnimationFrame(() => {
    document.documentElement.style.setProperty("--banner-h", `${banner.offsetHeight}px`);
    if (map) map.resize();
  });
}

function debounce(fn, delay) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), delay); };
}

boot();
