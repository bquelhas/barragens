// Imagem do passado na ficha: Webfototeca DGT, Commons e georreferenciação.
// Os índices são lazy; as imagens são sempre carregadas da fonte original.

import { HISTORY } from "./config.js";
import { escapeHtml, fetchJson, fmtNumber } from "./utils.js";

const FOTOTECA_IMG = "https://geo5.dgterritorio.gov.pt/fototeca/imagem";
const FOTOTECA_SITE = "https://geo5.dgterritorio.gov.pt/fototeca/";

const state = {
  map: null,
  token: 0,
  activeDam: null,
  fotSingle: null,
  fotParts: new Map(),
  comSingle: null,
  comParts: new Map(),
  georef: null,
  georefPromise: null,
  footSource: null,
  overlayId: null,
  limit: 6,
};

// ---------------------------------------------------------------------
// Funções puras (testadas em tests/history.test.mjs)
// ---------------------------------------------------------------------

export function photoUrl(rolo, foto) {
  const q = new URLSearchParams({ NUMROLO: String(rolo), NUMFOTO: String(foto) });
  return `${FOTOTECA_IMG}?${q}`;
}

export function isBeforeDam(photo, startYear) {
  const year = photo?.ano == null ? NaN : Number(photo.ano);
  const start = startYear == null || startYear === "" ? NaN : Number(startYear);
  return Number.isFinite(year) && Number.isFinite(start) && year < start;
}

/** Ano a mostrar primeiro: o mais próximo (e não posterior) ao ano da barragem. */
export function chooseYear(photos, startYear) {
  const years = [...new Set(photos.map((p) => (p.ano == null ? NaN : Number(p.ano)))
    .filter((y) => Number.isFinite(y) && y > 0))].sort((a, b) => a - b);
  if (!years.length) return null;
  const start = Number(startYear);
  if (!Number.isFinite(start)) return years[0];
  const before = years.filter((y) => y <= start);
  return before.length ? before[before.length - 1] : years[0];
}

/** Cantos de uma entrada georreferenciada, na ordem do MapLibre. */
export function imageCorners(entry) {
  const c = entry?.cantos;
  if (!Array.isArray(c) || c.length !== 4) return null;
  const ok = c.every((p) => Array.isArray(p) && p.length === 2
    && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])));
  return ok ? c.map((p) => [Number(p[0]), Number(p[1])]) : null;
}

function crc32(text) {
  let c = -1;
  for (let i = 0; i < text.length; i += 1) {
    c ^= text.charCodeAt(i);
    for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ -1) >>> 0;
}

function fmtDate(value) {
  const s = String(value || "");
  if (!/^\d{8}$/.test(s)) return s || "—";
  return `${s.slice(6, 8)}/${s.slice(4, 6)}/${s.slice(0, 4)}`;
}

function startYearOf(props) {
  return Number(String(props?.start_date || "").slice(0, 4)) || null;
}

// ---------------------------------------------------------------------
// Índices lazy
// ---------------------------------------------------------------------

/** Como fetchJson, mas um 404 é normal (índice dividido em buckets). */
async function optionalJson(url) {
  try {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) return null;
    return await r.json();
  } catch (_) {
    return null;
  }
}

async function fototecaFor(damId) {
  if (!state.fotMode) {
    const manifest = await optionalJson(`${HISTORY.fototecaDir}index.json`);
    if (manifest) {
      state.fotMode = "buckets";
    } else {
      const single = await optionalJson(HISTORY.fototeca);
      if (single) {
        state.fotSingle = single;
        state.fotMode = "single";
        return single[damId] || [];
      }
      state.fotMode = "buckets";
    }
  }
  if (state.fotSingle) return state.fotSingle[damId] || [];
  const bucket = crc32(damId) % HISTORY.fototecaBuckets;
  if (!state.fotParts.has(bucket)) {
    const part = await fetchJson(`${HISTORY.fototecaDir}${String(bucket).padStart(2, "0")}.json`, {});
    state.fotParts.set(bucket, part || {});
  }
  return state.fotParts.get(bucket)[damId] || [];
}

async function commonsFor(damId) {
  if (!state.comMode) {
    const manifest = await optionalJson(`${HISTORY.commonsDir}index.json`);
    if (manifest) {
      state.comMode = "buckets";
    } else {
      const single = await optionalJson(HISTORY.commons);
      if (single) {
        state.comSingle = single.dams || single;
        state.comMode = "single";
        return state.comSingle[damId] || [];
      }
      state.comMode = "buckets";
    }
  }
  if (state.comSingle) return state.comSingle[damId] || [];
  const bucket = crc32(damId) % HISTORY.commonsBuckets;
  if (!state.comParts.has(bucket)) {
    const part = await fetchJson(`${HISTORY.commonsDir}${String(bucket).padStart(2, "0")}.json`, {});
    state.comParts.set(bucket, part || {});
  }
  return state.comParts.get(bucket)[damId] || [];
}

async function georefAll() {
  if (state.georef) return state.georef;
  if (!state.georefPromise) {
    state.georefPromise = fetchJson(HISTORY.georef, { entries: [] })
      .then((d) => { state.georef = d || { entries: [] }; return state.georef; });
  }
  return state.georefPromise;
}

// ---------------------------------------------------------------------
// Mapa: footprints e overlay georreferenciado
// ---------------------------------------------------------------------

function ensureFootprint() {
  const map = state.map;
  if (!map || map.getSource("src-fototeca-footprint")) return;
  map.addSource("src-fototeca-footprint", {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
  });
  map.addLayer({
    id: "fototeca-footprint-fill", type: "fill", source: "src-fototeca-footprint",
    paint: { "fill-color": "#f0c14b", "fill-opacity": 0.14 },
  });
  map.addLayer({
    id: "fototeca-footprint-line", type: "line", source: "src-fototeca-footprint",
    paint: { "line-color": "#f0c14b", "line-width": 2, "line-dasharray": [2, 1] },
  });
}

function showFootprint(ring) {
  const map = state.map;
  if (!map || !Array.isArray(ring) || ring.length < 3) return;
  ensureFootprint();
  const closed = [...ring];
  const a = closed[0];
  const b = closed[closed.length - 1];
  if (a[0] !== b[0] || a[1] !== b[1]) closed.push([a[0], a[1]]);
  map.getSource("src-fototeca-footprint")?.setData({
    type: "FeatureCollection",
    features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [closed] } }],
  });
}

function hideFootprint() {
  const map = state.map;
  if (!map || !map.getSource("src-fototeca-footprint")) return;
  map.getSource("src-fototeca-footprint").setData({ type: "FeatureCollection", features: [] });
}

function beforeProject(map) {
  const ids = [
    "dams-selected", "dams-hover", "dams-points", "dams-notion", "reservoirs-fill",
    "reservoirs-outline", "plants-point", "weirs-point", "substations-point",
    "power_lines-line", "conduits-line", "pois-fill", "pois-line", "submersos-point",
    "bairros-point", "arquitectura-point", "sipa-point", "dgeg_plants-fill", "draw-fill",
  ];
  return ids.find((id) => map.getLayer(id)) || map.getStyle()?.layers?.find((l) => l.type === "symbol")?.id;
}

function removeHistorical() {
  const map = state.map;
  if (!map) return;
  if (map.getLayer("historico-overlay")) map.removeLayer("historico-overlay");
  if (map.getSource("historico-overlay-src")) map.removeSource("historico-overlay-src");
  state.overlayId = null;
}

function showHistorical(entry, opacity = 0.85) {
  const map = state.map;
  const coords = imageCorners(entry);
  if (!map || !coords) return;
  removeHistorical();
  ensureFootprint();
  map.addSource("historico-overlay-src", { type: "image", url: entry.imagem, coordinates: coords });
  map.addLayer({
    id: "historico-overlay", type: "raster", source: "historico-overlay-src",
    paint: { "raster-opacity": opacity },
  }, beforeProject(map));
  state.overlayId = entry.id;
}

// ---------------------------------------------------------------------
// Render da ficha
// ---------------------------------------------------------------------

function sectionShell(title, sub, body, attrs = "") {
  return `<div class="hist-box"${attrs}>
    <div class="hist-head"><div class="hist-title">${escapeHtml(title)}</div>
    <div class="hist-sub">${escapeHtml(sub)}</div></div>
    ${body}
  </div>`;
}

function fototecaHtml(photos, startYear) {
  const years = [...new Set(photos.map((p) => (p.ano == null ? NaN : Number(p.ano)))
    .filter((y) => Number.isFinite(y) && y > 0))].sort((a, b) => a - b);
  if (!years.length) return "";
  const chosen = chooseYear(photos, startYear);
  const scale = photos.find((p) => Number(p.ano) === chosen)?.escala;
  const buttons = years.map((y) => {
    const n = photos.filter((p) => Number(p.ano) === y).length;
    return `<button type="button" class="hist-year${y === chosen ? " active" : ""}" data-year="${y}">${y}<span>${n}</span></button>`;
  }).join("");
  const body = `
    <div class="hist-years">${buttons}</div>
    <div class="hist-thumbs" data-year="${chosen}"></div>
    <button type="button" class="hist-more btn small" hidden>Mostrar mais</button>
    <p class="small muted">${escapeHtml(`© DGT — Arquivo de Fotografia Aérea${scale ? ` · escala 1:${scale}` : ""}`)}.
    Enquadramento aproximado; a fotografia não está ortorretificada.</p>`;
  return sectionShell("Fotografia aérea antiga", "DGT · Webfototeca", body, ' data-hist="fototeca"');
}

function commonsHtml(rows) {
  if (!rows.length) return "";
  const cards = rows.map((r) => `<div class="hist-photo">
      <a href="${escapeHtml(r.page || "#")}" target="_blank" rel="noopener">
        <img src="${escapeHtml(r.thumb)}" alt="${escapeHtml(r.title)}" loading="lazy" />
      </a>
      <div class="hist-photo-meta">
        <strong>${escapeHtml(r.title)}</strong>
        <span>${escapeHtml(r.author || "Wikimedia Commons")} · ${escapeHtml(r.license || "licença livre")}</span>
      </div>
    </div>`).join("");
  return sectionShell("Fotografias", "Wikimedia Commons", `
    <div class="hist-gallery">${cards}</div>
    <p class="small muted">Autor, licença e página original em cada imagem. As fotos não são copiadas para o repositório.</p>`);
}

function georefHtml(entries) {
  if (!entries.length) return "";
  const options = entries.map((e, i) => `<option value="${escapeHtml(e.id)}"${i === 0 ? " selected" : ""}>${escapeHtml(e.titulo || e.id)}${e.data ? ` (${escapeHtml(e.data)})` : ""}</option>`).join("");
  const first = entries[0];
  const credit = [first.fonte, first.credito, first.licenca].filter(Boolean).map(escapeHtml).join(" · ");
  return sectionShell("Imagem histórica georreferenciada", first.fonte || "imagem local", `
    <div class="hist-georef">
      <label class="field"><span>Imagem</span><select id="hist-georef-select">${options}</select></label>
      <label class="field"><span>Opacidade <output id="hist-georef-opacity-value">85%</output></span>
        <input id="hist-georef-opacity" type="range" min="0.2" max="1" step="0.05" value="0.85" />
      </label>
      <div class="hist-georef-actions">
        <button type="button" class="btn small" id="hist-georef-fit">Ver no mapa</button>
        <button type="button" class="btn small" id="hist-georef-compare">Antes e depois</button>
        <button type="button" class="btn small" id="hist-georef-off">Desligar</button>
      </div>
      <p class="small muted">${credit || "Confirma a licença antes de republicar."}</p>
    </div>`);
}

function markFototecaDown(root) {
  if (!root || root.querySelector(".hist-warning")) return;
  const warning = document.createElement("p");
  warning.className = "hist-warning small";
  warning.innerHTML = "A Webfototeca da DGT está a devolver imagens vazias neste momento "
    + "(serviço externo indisponível). As datas e os enquadramentos continuam listados. "
    + '<button type="button" class="btn small">Recarregar</button> '
    + '<a class="small" href="https://geo5.dgterritorio.gov.pt/fototeca/" target="_blank" rel="noopener">Abrir Webfototeca</a>';
  warning.querySelector("button")?.addEventListener("click", () => location.reload());
  root.querySelector(".hist-head")?.after(warning);
}

function paintThumbs(container, photos, year, startYear, limit) {
  const thumbs = container.querySelector(".hist-thumbs");
  if (!thumbs) return;
  const rows = photos.filter((p) => Number(p.ano) === Number(year));
  const shown = rows.slice(0, limit);
  thumbs.innerHTML = shown.map((p, i) => {
    const before = isBeforeDam(p, startYear);
    return `<button type="button" class="hist-thumb${before ? " before" : ""}" data-idx="${i}" title="${escapeHtml(`${fmtDate(p.data)} · rolo ${p.rolo}/${p.foto}`)}">
      <img src="${escapeHtml(photoUrl(p.rolo, p.foto))}" alt="Fotografia de ${escapeHtml(p.data || year)}" loading="lazy"
        onerror="this.parentElement.classList.add('hist-thumb-failed');this.remove()" />
      <span class="hist-thumb-year">${escapeHtml(p.ano || "")}${before ? " · antes" : ""}</span>
    </button>`;
  }).join("");
  const more = container.querySelector(".hist-more");
  if (more) more.hidden = rows.length <= limit;
  thumbs.dataset.shown = shown.map((p) => `${p.rolo}|${p.foto}`).join(",");
}

function wireFototeca(container, photos, startYear) {
  const root = container.querySelector('[data-hist="fototeca"]');
  if (!root) return;
  let limit = state.limit;
  let year = Number(root.querySelector(".hist-thumbs")?.dataset.year) || chooseYear(photos, startYear);
  paintThumbs(root, photos, year, startYear, limit);

  root.querySelector(".hist-thumbs")?.addEventListener("error", (e) => {
    if (e.target?.tagName === "IMG") markFototecaDown(root);
  }, true);
  root.querySelectorAll(".hist-year").forEach((btn) => {
    btn.addEventListener("click", () => {
      year = Number(btn.dataset.year);
      limit = state.limit;
      root.querySelectorAll(".hist-year").forEach((b) => b.classList.toggle("active", b === btn));
      paintThumbs(root, photos, year, startYear, limit);
    });
  });
  root.querySelector(".hist-more")?.addEventListener("click", () => {
    limit += state.limit;
    paintThumbs(root, photos, year, startYear, limit);
  });
  root.querySelector(".hist-thumbs")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".hist-thumb");
    if (!btn) return;
    const idx = Number(btn.dataset.idx);
    const row = photos.filter((p) => Number(p.ano) === Number(year))[idx];
    if (!row) return;
    showFootprint(row.footprint);
    openLightbox(photoUrl(row.rolo, row.foto), `Fotografia aérea DGT · ${row.ano || ""}`, [
      `${fmtDate(row.data)}${row.escala ? ` · escala 1:${row.escala}` : ""}`,
      `Rolo ${row.rolo} · fiada ${row.fiada || "—"} · foto ${row.foto}`,
      row.suporte ? `Suporte: ${row.suporte}` : "",
      isBeforeDam(row, startYear) ? "Anterior à conclusão da barragem" : "",
      "© DGT — Arquivo de Fotografia Aérea",
    ]);
  });
  root.querySelector(".hist-thumbs")?.addEventListener("mouseover", (e) => {
    const btn = e.target.closest(".hist-thumb");
    if (!btn) return;
    const idx = Number(btn.dataset.idx);
    const row = photos.filter((p) => Number(p.ano) === Number(year))[idx];
    if (row) showFootprint(row.footprint);
  });
  root.querySelector(".hist-thumbs")?.addEventListener("mouseout", (e) => {
    if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget)) hideFootprint();
  });
}

function wireGeoref(container, entries) {
  const sel = container.querySelector("#hist-georef-select");
  const op = container.querySelector("#hist-georef-opacity");
  const out = container.querySelector("#hist-georef-opacity-value");
  if (!sel || !entries.length) return;
  const entryOf = (id) => entries.find((e) => String(e.id) === String(id)) || entries[0];
  const apply = () => {
    const entry = entryOf(sel.value);
    showHistorical(entry, Number(op?.value) || 0.85);
    if (out) out.textContent = `${Math.round((Number(op?.value) || 0.85) * 100)}%`;
  };
  sel.addEventListener("change", apply);
  op?.addEventListener("input", apply);
  container.querySelector("#hist-georef-fit")?.addEventListener("click", () => {
    const entry = entryOf(sel.value);
    const c = imageCorners(entry);
    if (!c || !state.map) return;
    const lngs = c.map((p) => p[0]);
    const lats = c.map((p) => p[1]);
    state.map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 70, duration: 600 });
  });
  container.querySelector("#hist-georef-compare")?.addEventListener("click", () => {
    container.querySelector("#hist-georef-fit").click();
    document.dispatchEvent(new CustomEvent("histcompare", { detail: { id: entryOf(sel.value).id } }));
  });
  container.querySelector("#hist-georef-off")?.addEventListener("click", removeHistorical);
  apply();
}

function setupImagesJump(photos, commons, geoRows) {
  const btn = document.getElementById("detail-images-jump");
  if (!btn) return;
  const total = photos.length + commons.length + geoRows.length;
  if (!total) {
    btn.hidden = true;
    return;
  }
  const bits = [];
  if (photos.length) bits.push(`${photos.length} aéreas`);
  if (commons.length) bits.push(`${commons.length} fotos`);
  if (geoRows.length) bits.push(`${geoRows.length} no mapa`);
  btn.hidden = false;
  btn.textContent = `Ver imagens (${bits.join(" · ")})`;
  btn.onclick = () => {
    const detail = document.getElementById("detail");
    if (!detail) return;
    if (matchMedia("(max-width: 780px)").matches) detail.dataset.sheet = "full";
    const target = document.getElementById("detail-history").hidden
      ? document.getElementById("detail-commons")
      : document.getElementById("detail-history");
    if (!target) return;
    setTimeout(() => {
      const d = detail.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      detail.scrollTo({ top: detail.scrollTop + (t.top - d.top) - 8, behavior: "smooth" });
    }, 260);
  };
}

function setHeroFromCommons(rows) {
  if (!rows.length) return;
  const hero = document.querySelector("#detail .ficha-hero");
  if (!hero || hero.querySelector("img")) return;
  const img = document.createElement("img");
  img.src = rows[0].thumb;
  img.alt = "";
  img.loading = "lazy";
  img.onerror = () => img.remove();
  hero.appendChild(img);
}

async function renderDam(props) {
  if (!props?.dam_id) return;
  closeLightbox();
  const token = ++state.token;
  state.activeDam = props.dam_id;
  hideFootprint();
  removeHistorical();
  const hist = document.getElementById("detail-history");
  const com = document.getElementById("detail-commons");
  if (!hist || !com) return;
  hist.hidden = false;
  com.hidden = true;
  hist.innerHTML = '<p class="small muted">A procurar fotografia antiga…</p>';
  com.innerHTML = "";

  const [photos, commons, geo] = await Promise.all([
    fototecaFor(state.activeDam),
    commonsFor(state.activeDam),
    georefAll(),
  ]);
  if (token !== state.token) return;

  const startYear = startYearOf(props);
  const geoRows = (geo?.entries || []).filter((e) => e.dam_id === state.activeDam);
  const fotHtml = photos.length ? fototecaHtml(photos, startYear) : "";
  const geoHtml = georefHtml(geoRows);
  hist.innerHTML = fotHtml + geoHtml;
  hist.hidden = !(fotHtml || geoHtml);
  if (fotHtml) wireFototeca(hist, photos, startYear);
  if (geoHtml) wireGeoref(hist, geoRows);

  const comHtml = commonsHtml(commons);
  com.innerHTML = comHtml;
  com.hidden = !comHtml;
  if (commons.length) setHeroFromCommons(commons);
  setupImagesJump(photos, commons, geoRows);
}

// ---------------------------------------------------------------------
// Lightbox
// ---------------------------------------------------------------------

let lightbox = null;

function ensureLightbox() {
  if (lightbox) return lightbox;
  lightbox = document.createElement("div");
  lightbox.id = "hist-lightbox";
  lightbox.className = "hist-lightbox";
  lightbox.hidden = true;
  lightbox.innerHTML = `<figure>
    <button type="button" class="hist-lightbox-close" aria-label="Fechar">✕</button>
    <img alt="" />
    <figcaption></figcaption>
  </figure>`;
  document.body.appendChild(lightbox);
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox || e.target.closest(".hist-lightbox-close")) closeLightbox();
  });
  return lightbox;
}

function openLightbox(src, title, lines) {
  const box = ensureLightbox();
  box.querySelector("img").src = src;
  box.querySelector("figcaption").innerHTML = `<strong>${escapeHtml(title)}</strong>
    ${(lines || []).filter(Boolean).map((l) => `<span>${escapeHtml(l)}</span>`).join("")}
    <a href="${FOTOTECA_SITE}" target="_blank" rel="noopener">Ver na Webfototeca da DGT</a>`;
  box.hidden = false;
}

function closeLightbox() {
  if (lightbox) lightbox.hidden = true;
}

// ---------------------------------------------------------------------
// API
// ---------------------------------------------------------------------

export function initHistory(map) {
  if (state.map) return state;
  state.map = map;
  ensureFootprint();
  map.on("style.load", ensureFootprint);
  ensureLightbox();
  document.addEventListener("damdetail", (e) => { void renderDam(e.detail?.props || {}); });
  document.addEventListener("damdetailhide", () => {
    state.token += 1;
    closeLightbox();
    hideFootprint();
    removeHistorical();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lightbox && !lightbox.hidden) closeLightbox();
  });
  return state;
}

export function hideHistoricalOverlay() {
  removeHistorical();
  hideFootprint();
}
