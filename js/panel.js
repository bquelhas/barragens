// =====================================================================
// Interface: gaveta (camadas/filtros/lista), legenda e ficha da barragem.
// =====================================================================

import { damSource, damSourcesHtml, parsed, proofsHtml, sourcesBox, srcLink } from "./sources.js";
import { LAYERS, USO_COLORS, USO_LABELS, USO_ORDER, USO_INK, PALETTE,
         CONFIANCA_COLORS, CONFIANCA_LABELS, CONFIANCA_ORDER, GSW } from "./config.js";
import { escapeHtml, fmtNumber, damTitle, bruteMapsUrl } from "./utils.js";

let dom = {};
let hooks = {};
let currentFilters = { country: "all", usos: [...USO_ORDER], onlyNotion: true };
const layerVisible = {};   // key -> bool (para a legenda contextual)

export function initPanel({ map, manifest, onFiltersChange, onLayerToggle, onListSort, onListShow, onOpenDamById }) {
  dom = {
    drawer: document.getElementById("drawer"),
    layerList: document.getElementById("layer-list"),
    legend: document.getElementById("legend"),
    filterCountry: document.getElementById("filter-country"),
    filterUso: document.getElementById("filter-uso"),
    filterNotion: document.getElementById("filter-notion"),
    detail: document.getElementById("detail"),
    detailBody: document.getElementById("detail-body"),
    btnLayers: document.getElementById("btn-layers"),
    drawerClose: document.getElementById("drawer-close"),
    listSort: document.getElementById("list-sort"),
  };
  hooks = { onFiltersChange, onLayerToggle, onListSort, onListShow, onOpenDamById };
  for (const def of LAYERS) layerVisible[def.key] = !!def.default;

  buildLayerList(manifest);
  buildUsoFilters();
  renderLegend(currentFilters.usos);
  wireFilters();
  wireDrawer();
}

// ---------------------------------------------------------------------
// Gaveta (camadas / lista)
// ---------------------------------------------------------------------

function wireDrawer() {
  dom.btnLayers?.addEventListener("click", () => toggleDrawer());
  dom.drawerClose?.addEventListener("click", () => closeDrawer());
  document.querySelectorAll(".drawer-tabs .tab").forEach((tab) => {
    tab.addEventListener("click", () => selectTab(tab.dataset.tab));
  });
  dom.listSort?.addEventListener("change", () => hooks.onListSort?.(dom.listSort.value));
}

export function openDrawer() {
  if (!dom.drawer) return;
  dom.drawer.hidden = false;
  dom.btnLayers?.setAttribute("aria-expanded", "true");
}
export function closeDrawer() {
  if (!dom.drawer) return;
  dom.drawer.hidden = true;
  dom.btnLayers?.setAttribute("aria-expanded", "false");
}
export function toggleDrawer() {
  if (!dom.drawer) return;
  if (dom.drawer.hidden) openDrawer(); else closeDrawer();
}
export function openLayersTab() { openDrawer(); selectTab("camadas"); }
export function openListTab() { openDrawer(); selectTab("lista"); }
export function openOrthoTab() { openDrawer(); selectTab("orto"); }
export function openDrawTab() { openDrawer(); selectTab("desenho"); }

function selectTab(name) {
  let active = null;
  document.querySelectorAll(".drawer-tabs .tab").forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle("active", on);
    t.setAttribute("aria-selected", String(on));
    if (on) active = t;
  });
  active?.scrollIntoView({ block: "nearest", inline: "nearest" });
  for (const n of ["camadas", "lista", "orto", "desenho"]) {
    const el = document.getElementById(`tab-${n}`);
    if (el) el.hidden = n !== name;
  }
  if (name === "lista") hooks.onListShow?.();
}

// ---------------------------------------------------------------------
// Camadas
// ---------------------------------------------------------------------

const LAYER_GROUPS = [
  ["Água", ["dams", "reservoirs", "weirs", "gsw"]],
  ["Energia", ["plants", "dgeg_plants", "substations", "power_lines", "conduits"]],
  ["Memória e património", ["submersos", "bairros", "arquitectura", "sipa", "pois"]],
];

function buildLayerList(manifest) {
  const available = manifest?.layers || {};
  dom.layerList.innerHTML = "";
  let group = null;
  const ordered = LAYER_GROUPS.flatMap(([title, keys]) =>
    keys.map((k) => LAYERS.find((d) => d.key === k)).filter(Boolean).map((def) => [title, def]));
  // Camadas novas que ninguém arrumou num grupo não desaparecem da lista.
  for (const def of LAYERS) if (!ordered.some(([, d]) => d === def)) ordered.push(["Outras", def]);
  for (const [title, def] of ordered) {
    if (def.internal) continue;
    const hasData = def.key === "gsw"
      || (Array.isArray(available[def.key]) && available[def.key].length > 0);
    if (!hasData) continue;

    if (title !== group) {
      group = title;
      const head = document.createElement("li");
      head.className = "layer-group";
      head.textContent = title;
      dom.layerList.appendChild(head);
    }
    const li = document.createElement("li");
    const id = `layer-${def.key}`;
    const swClass = def.legendSwatch === "line" ? "line" : (def.legendSwatch === "polygon" ? "polygon" : "");
    li.innerHTML = `
      <label for="${id}">
        <input type="checkbox" id="${id}" ${def.default ? "checked" : ""} />
        <span class="swatch ${swClass}" style="background:${swatchColor(def)}"></span>
        <span>${escapeHtml(def.label)}${def.future ? " <em>(futuro)</em>" : ""}</span>
      </label>
      ${def.minzoom > 8 ? `<span class="minzoom" title="Só aparece com o mapa mais aproximado (zoom ${def.minzoom})">aproxima</span>` : ""}
    `;
    const checkbox = li.querySelector("input");
    checkbox.addEventListener("change", () => hooks.onLayerToggle(def.key, checkbox.checked));
    dom.layerList.appendChild(li);
  }
}

function swatchColor(def) {
  if (def.kind === "dams") return USO_COLORS["hidroelétrica"];
  return def.color || "#888";
}

// ---------------------------------------------------------------------
// Filtros + legenda
// ---------------------------------------------------------------------

function buildUsoFilters() {
  dom.filterUso.innerHTML = "";
  for (const uso of USO_ORDER) {
    const label = document.createElement("label");
    const id = `uso-${USO_ORDER.indexOf(uso)}`;
    label.innerHTML = `
      <input type="checkbox" id="${id}" checked />
      <span class="dot" style="background:${USO_COLORS[uso]}"></span>
      <span>${escapeHtml(USO_LABELS[uso])}</span>
    `;
    label.querySelector("input").addEventListener("change", readFilters);
    dom.filterUso.appendChild(label);
  }
}

function wireFilters() {
  dom.filterCountry?.addEventListener("change", readFilters);
  dom.filterNotion?.addEventListener("change", readFilters);
  for (const id of ["filter-decada", "filter-altura", "filter-rio"]) {
    document.getElementById(id)?.addEventListener("change", readFilters);
  }
  document.getElementById("filter-clear")?.addEventListener("click", () => {
    for (const id of ["filter-decada", "filter-altura", "filter-rio"]) document.getElementById(id).value = "";
    document.querySelectorAll("#filter-uso input").forEach((i) => { i.checked = true; });
    readFilters();
  });
}

function readFilters() {
  const usos = USO_ORDER.filter((u) => document.getElementById(`uso-${USO_ORDER.indexOf(u)}`)?.checked);
  currentFilters = { country: dom.filterCountry?.value || "all", usos, onlyNotion: dom.filterNotion.checked };
  const [de, ate] = (document.getElementById("filter-decada").value || "").split("-").map(Number);
  if (de) currentFilters.anoMin = de;
  if (yearMax != null || ate) currentFilters.anoMax = Math.min(yearMax ?? 9999, ate || 9999);
  currentFilters.alturaMin = Number(document.getElementById("filter-altura").value) || 0;
  currentFilters.rio = document.getElementById("filter-rio").value;
  renderLegend(usos);
  hooks.onFiltersChange(currentFilters);
}

let yearMax = null;
/** Linha do tempo: só barragens concluídas até este ano (null desliga). */
export function setYearMax(year) { yearMax = year; readFilters(); }
export function getFilters() { return currentFilters; }

/** Rios com pelo menos duas barragens, por ordem alfabética. */
export function fillRivers(dams) {
  const n = new Map();
  for (const d of dams) { const r = d.properties.river; if (r) n.set(r, (n.get(r) || 0) + 1); }
  const sel = document.getElementById("filter-rio");
  for (const [r, c] of [...n].filter(([, c]) => c > 1).sort((a, b) => a[0].localeCompare(b[0], "pt"))) {
    sel.add(new Option(`${r} (${c})`, r));
  }
}

/** Legenda compacta: só as categorias de uso ativas + rede relacionada/Notion. */
export function renderLegend(activeUsos = [...USO_ORDER]) {
  const items = USO_ORDER.filter((u) => activeUsos.includes(u))
    .map((u) => `<span class="lg"><span class="swatch" style="background:${USO_COLORS[u]}"></span>${escapeHtml(USO_LABELS[u])}</span>`);
  items.push(`<span class="lg"><span class="swatch line" style="background:${PALETTE.related}"></span>Rede relacionada</span>`);
  if (layerVisible["gsw"]) {
    items.push(`<span class="lg lg-sep"><span class="swatch" style="background:#3b8fd6"></span>${escapeHtml(GSW.legend)}</span>`);
  }
  if (layerVisible["submersos"]) {
    items.push(`<span class="lg lg-sep">Povoados submersos:</span>`);
    for (const c of CONFIANCA_ORDER) {
      items.push(`<span class="lg"><span class="swatch" style="background:${CONFIANCA_COLORS[c]}"></span>${escapeHtml(CONFIANCA_LABELS[c])}</span>`);
    }
  }
  dom.legend.innerHTML = items.join("");
}

/** O `main.js` avisa o painel sempre que uma camada é ligada/desligada. */
export function setLayerVisible(key, visible) {
  layerVisible[key] = !!visible;
  renderLegend(currentFilters.usos);
}

// ---------------------------------------------------------------------
// Ficha da barragem
// ---------------------------------------------------------------------

/** Fonte por baixo de um valor da ficha. */
const src = (html) => (html ? `<span class="src">${html}</span>` : "");

export function showDetail(dam) {
  const p = dam.properties || {};
  const title = damTitle(p);
  const uso = p.uso || "desconhecido";
  const usoColor = USO_COLORS[uso] || USO_COLORS["desconhecido"];
  const usoInk = USO_INK[uso] || "#ffffff";

  // Capa (foto do Notion) com fallback gráfico na cor do uso.
  const hero = `
    <div class="ficha-hero">
      <div class="hero-fallback">${heroProfile(usoColor, p.height)}</div>
      ${(p.notion_foto || p.image) ? `<img src="${escapeHtml(p.notion_foto || p.image)}" alt="" loading="lazy"
            onerror="this.remove()" />` : ""}
    </div>`;

  const chips = [];
  if (p.river) chips.push(`<span class="chip">${escapeHtml(p.river)}</span>`);
  chips.push(`<span class="chip uso" style="background:${usoColor};color:${usoInk}">${escapeHtml(USO_LABELS[uso] || uso)}</span>`);

  const facts = [];
  const addFact = (k, v, s) => { if (v != null && v !== "") facts.push(`<div class="fact${k === "Altura" ? " lead" : ""}"><div class="k">${escapeHtml(k)}</div><div class="v">${escapeHtml(v)}${src(s)}</div></div>`); };
  addFact("Altura", p.height != null ? `${fmtNumber(p.height)} m` : null, damSource(p, "altura"));
  addFact("Ano", p.start_date, damSource(p, "ano"));
  addFact("Albufeira", p.reservoir_area_ha != null ? `${fmtNumber(p.reservoir_area_ha)} ha` : null);
  addFact("Potência", p.plant_power_mw != null ? `${fmtNumber(p.plant_power_mw)} MW` : null);

  const [lng, lat] = (dam.geometry && dam.geometry.coordinates) || [];
  const bruteBtn = Number.isFinite(lat) && Number.isFinite(lng)
    ? `<a class="btn block" href="${escapeHtml(bruteMapsUrl(p, lng, lat))}" target="_blank" rel="noopener">Abrir no brute maps</a>` : "";
  const notionBtn = p.notion_url
    ? `<a class="btn notion block" href="${escapeHtml(p.notion_url)}" target="_blank" rel="noopener">Ver no Notion</a>` : "";
  const resumo = p.notion_resumo ? `<p class="muted">${escapeHtml(p.notion_resumo)}</p>` : "";

  const links = [];
  links.push(`<a class="icon-link" href="https://www.openstreetmap.org/${p.osm_type}/${p.osm_id}" target="_blank" rel="noopener">OSM</a>`);
  if (p.wikidata) links.push(`<a class="icon-link" href="https://www.wikidata.org/wiki/${encodeURIComponent(p.wikidata)}" target="_blank" rel="noopener">Wikidata</a>`);
  if (p.wikipedia) {
    const [lang, ...rest] = String(p.wikipedia).split(":");
    const article = rest.join(":") || lang;
    links.push(`<a class="icon-link" href="https://${lang}.wikipedia.org/wiki/${encodeURIComponent(article)}" target="_blank" rel="noopener">Wikipédia</a>`);
  }

  dom.detailBody.innerHTML = `
    ${hero}
    <div class="ficha-body">
      <h2 class="ficha-title">${escapeHtml(title)}</h2>
      <div class="chips">${chips.join("")}</div>
      ${resumo}
      ${facts.length ? `<div class="facts">${facts.join("")}</div>` : ""}
      ${p.reservoir_name ? `<p class="small muted">Albufeira: ${escapeHtml(p.reservoir_name)}</p>` : ""}
      ${notionBtn}
      ${bruteBtn}
      <div id="detail-storage"></div>
      <div id="detail-tech" hidden></div>
      <button id="detail-images-jump" class="btn block detail-images-jump" type="button" hidden></button>
      <div id="detail-history" hidden></div>
      <div id="detail-commons" hidden></div>
      <div id="detail-heritage"></div>
      <div id="detail-related" class="related-box"><span class="muted small">A procurar rede elétrica relacionada…</span></div>
      <div id="detail-curated" class="curated-box" hidden></div>

      <div class="contrib">
        <h3>Contribuir · ligar ao Notion</h3>
        <p class="small muted">Cola este ID no campo <strong>OSM</strong> da página no Notion.</p>
        <code id="dam-id">${escapeHtml(p.dam_id || "")}</code>
        <button class="btn block" id="copy-id" type="button">Copiar ID</button>
      </div>

      ${damSourcesHtml(p)}

      <details class="tech">
        <summary>Detalhes técnicos</summary>
        <pre>${escapeHtml(techText(p))}</pre>
      </details>

      <div class="ficha-footer">${links.join("")}</div>
    </div>
  `;

  dom.detail.hidden = false;
  document.dispatchEvent(new CustomEvent("damdetail", { detail: { props: p } }));
  // No telemóvel, abre a meio (bottom sheet).
  if (matchMedia("(max-width: 780px)").matches) setSheet("half");
  document.getElementById("copy-id")?.addEventListener("click", (e) => copyId(p.dam_id, e.currentTarget));
}

/**
 * Corte da barragem à escala: 140 m ocupam a altura toda (a mais alta do país
 * tem 132 m). Sem altura conhecida mostra só a água; não se inventa um paredão.
 */
function heroProfile(color, height) {
  const W = 340, H = 104, base = 96, top = 8;
  const h = Number(height) > 0 ? Math.min(Number(height), 140) / 140 * (base - top) : 0;
  const crest = base - h;
  const water = h ? crest + h * 0.12 : base - 10;
  const x = 196;
  const wall = h ? `<path d="M${x} ${base}V${crest}h${4 + h * 0.06}L${x + 6 + h * 0.75} ${base}z" fill="currentColor"/>
    <path d="M${x + 20 + h * 0.75} ${crest}v${h}m-3 0h6m-6 ${-h}h6" fill="none" stroke="currentColor" opacity=".45"/>` : "";
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
    <path d="M0 ${water}H${h ? x : W}V${base}H0z" fill="${color}"/>${wall}
    <path d="M0 ${base + .5}H${W}" stroke="currentColor" opacity=".45"/></svg>`;
}

export function setStorage(html) {
  const box = document.getElementById("detail-storage");
  if (box) box.innerHTML = html;
}

export function setHeritage(p) {
  const box = document.getElementById("detail-heritage");
  if (!box) return;
  const aa = p.arquitectura || [];
  const aaBox = aa.length ? `<div class="related-box">
      <div class="related-title">Arquitectura Aqui · equipamentos na região</div>
      ${aa.map((it) => `<div class="aa-item">
        ${it.image ? `<img src="${escapeHtml(it.image)}" alt="" loading="lazy" />` : ""}
        <div><a href="${escapeHtml(it.url || "#")}" target="_blank" rel="noopener">${escapeHtml(it.name)}</a>
        ${it.date ? `<span class="small muted"> · ${escapeHtml(it.date)}</span>` : ""}</div>
      </div>`).join("")}
      <div class="small muted">Fonte: <a href="https://arquitecturaaqui.eu" target="_blank" rel="noopener">Arquitectura Aqui</a> (equipamentos de uso coletivo, 1939–1985).</div>
    </div>` : "";
  const sipa = p.sipa || [];
  const sipaBox = sipa.length ? `<div class="related-box">
      <div class="related-title">Património (SIPA) · na região</div>
      ${sipa.map((it) => `<div class="aa-item">
        <div><a href="${escapeHtml(it.url || it.official_url || "#")}" target="_blank" rel="noopener">${escapeHtml(it.name)}</a>
        ${it.type ? `<span class="small muted"> · ${escapeHtml(it.type)}</span>` : ""}
        ${it.match ? `<span class="small muted"> · ${escapeHtml(it.match)}${it.distance_km != null ? ` ${fmtNumber(it.distance_km, 1)} km` : ""}</span>` : ""}
        ${it.protection ? `<div class="small muted">${escapeHtml(it.protection)}</div>` : ""}</div>
      </div>`).join("")}
      <div class="small muted">Fonte: SIPA / DGPC · registos por nome ou proximidade (≤5 km).</div>
    </div>` : "";
  box.innerHTML = aaBox + sipaBox;
}

/** Dados do registo oficial (CNPGB); só as grandes barragens têm ficha. */
export function setFichaTecnica(f) {
  const box = document.getElementById("detail-tech");
  if (!box || !f) return;
  const n = (v, unit, dec = 0) => (v == null ? null : `${fmtNumber(v, Number.isInteger(v) ? 0 : dec)} ${unit}`);
  const m3 = (v) => (v == null ? null : v >= 1e6 ? `${fmtNumber(v / 1e6, 2)} milhões m³` : `${fmtNumber(v)} m³`);
  const rows = [
    ["Tipo", f.tipo], ["Uso", f.uso], ["Capacidade", n(f.capacidade_hm3, "hm³", 2)],
    ["Coroamento", n(f.coroamento_m, "m", 1)], ["Volume de betão", m3(f.volume_betao_m3)],
    ["Volume de aterro", m3(f.volume_aterro_m3)], ["Volume de alvenaria", m3(f.volume_alvenaria_m3)],
    ["Fundação", f.fundacao], ["Descarregador", f.descarregador],
    ["Caudal máximo", n(f.descarregador_m3s, "m³/s", 1)], ["Turbinas", f.turbinas],
    ["Energia média anual", n(f.energia_gwh, "GWh", 1)], ["Projeto", f.projectista],
    ["Ano do projeto", f.ano_projecto], ["Construção", f.construtor], ["Dono da obra", f.dono],
    ["Concelho", f.concelho],
  ].filter(([, v]) => v != null && v !== "");
  box.innerHTML = `<div class="related-box"><div class="related-title">Ficha técnica</div>
    <dl class="tech-list">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join("")}</dl>
    <div class="small muted">Fonte: <a href="${escapeHtml(f.url)}" target="_blank" rel="noopener">CNPGB / APA</a></div></div>`;
  box.hidden = false;
}

function heroSvg(color) { return heroProfile(color, 0); }

function techText(p) {
  const lines = [
    `ID OSM: ${p.dam_id || "—"}`,
    `OSM: ${p.osm_type}/${p.osm_id}`,
    `Operador: ${p.operator || "—"}`,
    `Altitude: ${p.ele != null ? p.ele + " m" : "—"}`,
    `Classificação (uso): ${p.uso || "—"}`,
    `Fonte do uso: ${p.uso_fonte || "—"}`,
  ];
  if (p.reservoir_name) lines.push(`Albufeira associada: ${p.reservoir_name}${p.reservoir_area_ha != null ? ` (${p.reservoir_area_ha} ha)` : ""}`);
  return lines.join("\n");
}

export function setRelated(rel) {
  const box = document.getElementById("detail-related");
  if (!box) return;
  if (!rel || (!rel.plantNames.length && !rel.nSubs && !rel.nLines)) {
    box.innerHTML = '<span class="muted small">Sem infraestrutura elétrica associada no OSM.</span>';
    return;
  }
  const plantNames = [...new Set(rel.plantNames)].filter(Boolean);
  const parts = [];
  if (plantNames.length) parts.push(`<div class="small"><strong>Centrais:</strong> ${plantNames.map(escapeHtml).join(", ")}</div>`);
  if (rel.nSubs) parts.push(`<div class="small"><strong>Subestações:</strong> ${rel.nSubs}</div>`);
  if (rel.nLines) parts.push(`<div class="small"><strong>Linhas elétricas:</strong> ${rel.nLines}</div>`);
  box.innerHTML = `<div class="related-title">Rede relacionada (a âmbar no mapa)</div>${parts.join("")}<div class="small muted">Fonte: OpenStreetMap</div>`;
}

export function setCurated(items) {
  const box = document.getElementById("detail-curated");
  if (!box) return;
  if (!items || !items.length) { box.hidden = true; box.innerHTML = ""; return; }
  const rows = items.map((it) => {
    const conf = it.confianca || "";
    const color = CONFIANCA_COLORS[conf] || "#8b9096";
    const label = CONFIANCA_LABELS[conf] || "";
    const kind = it.layer === "bairros" ? "Bairro novo" : "Povoado submerso";
    const link = it.notion_url
      ? ` <a class="icon-link" href="${escapeHtml(it.notion_url)}" target="_blank" rel="noopener">Notion</a>` : "";
    const ressalva = it.ressalva ? `<div class="small muted">${escapeHtml(it.ressalva)}</div>` : "";
    return `<div class="curated-item">
      <span class="dot" style="background:${color}"></span>
      <strong>${escapeHtml(it.name || "—")}</strong>
      <span class="small muted">· ${escapeHtml(kind)}${label ? ` · ${escapeHtml(label)}` : ""}</span>${link}
      ${ressalva}
      ${proofsHtml(it)}
    </div>`;
  });
  box.innerHTML = `<div class="related-title">Aldeias submersas e bairros ligados</div>${rows.join("")}`;
  box.hidden = false;
}

function copyId(text, btn) {
  const done = () => { const o = btn.textContent; btn.textContent = "Copiado"; setTimeout(() => { btn.textContent = o; }, 1500); };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  else fallbackCopy(text, done);
}
function fallbackCopy(text, done) {
  const ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); done(); } catch (_) { /* ignora */ }
  document.body.removeChild(ta);
}

export function hideDetail() {
  dom.detail.hidden = true;
  dom.detail.removeAttribute("data-sheet");
  document.dispatchEvent(new CustomEvent("damdetailhide"));
}

/** Define a posição da ficha no telemóvel (collapsed/half/full). */
export function setSheet(state) {
  if (dom.detail) dom.detail.dataset.sheet = state;
}

export function showReservoir(p) {
  const name = p.name || p.name_pt || p.name_es || "Albufeira sem nome";
  const usage = p.usage || p.reservoir_type || null;
  const facts = [];
  if (p.area_ha != null) facts.push(`<div class="fact"><div class="k">Área</div><div class="v">${fmtNumber(p.area_ha)} ha</div></div>`);
  if (p.dam_id) facts.push(`<div class="fact"><div class="k">Barragem</div><div class="v">associada</div></div>`);

  dom.detailBody.innerHTML = `
    <div class="ficha-hero"><div class="hero-fallback">${heroSvg(PALETTE.water)}</div></div>
    <div class="ficha-body">
      <h2 class="ficha-title">${escapeHtml(name)}</h2>
      <div class="chips">
        <span class="chip uso" style="background:${PALETTE.water}">Albufeira</span>
        ${usage ? `<span class="chip">${escapeHtml(usage)}</span>` : ""}
      </div>
      ${facts.length ? `<div class="facts">${facts.join("")}</div>` : ""}
      ${p.dam_id
        ? `<button class="btn primary block" id="res-dam" type="button">Ver a barragem</button>`
        : `<p class="muted small">Sem barragem associada no OpenStreetMap.</p>`}
      ${p.reservoir_id ? sourcesBox([["Nome, forma e área", srcLink(`https://www.openstreetmap.org/${p.reservoir_id}`, "OpenStreetMap")]]) : ""}
    </div>`;
  dom.detail.hidden = false;
  if (matchMedia("(max-width: 780px)").matches) setSheet("half");
  document.getElementById("res-dam")?.addEventListener("click", () => hooks.onOpenDamById?.(p.dam_id));
}

/** Cartão de um ponto de interesse (património). */
export function showPoi(p) {
  const name = p.name || "Ponto de interesse";
  const kind = p.kind || "património";
  const links = [`<a class="icon-link" href="https://www.openstreetmap.org/${escapeHtml(p.osm || "")}" target="_blank" rel="noopener">OSM</a>`];
  const notion = p.notion_url
    ? `<a class="btn notion block" href="${escapeHtml(p.notion_url)}" target="_blank" rel="noopener">Ver no Notion</a>` : "";

  dom.detailBody.innerHTML = `
    <div class="ficha-hero"><div class="hero-fallback">${heroSvg(PALETTE.poi)}</div></div>
    <div class="ficha-body">
      <h2 class="ficha-title">${escapeHtml(name)}</h2>
      <div class="chips"><span class="chip uso" style="background:${PALETTE.poi}">${escapeHtml(kind)}</span></div>
      ${p.descricao ? `<p>${escapeHtml(p.descricao)}</p>` : ""}
      ${notion}
      ${sourcesBox([["Contorno do edifício", srcLink(`https://www.openstreetmap.org/${p.osm}`, "OpenStreetMap")],
        ["Que edifício é", "indicado à mão, por confirmar"],
        ...(p.fonte_url ? [["Descrição", srcLink(p.fonte_url, p.fonte)]] : [])])}
      <div class="ficha-footer">${links.join("")}</div>
    </div>`;
  dom.detail.hidden = false;
  if (matchMedia("(max-width: 780px)").matches) setSheet("half");
}

/** Cartão de uma central licenciada da DGEG. */
export function showDgeg(p) {
  const facts = [];
  const addFact = (k, v) => { if (v != null && v !== "") facts.push(`<div class="fact"><div class="k">${escapeHtml(k)}</div><div class="v">${escapeHtml(v)}</div></div>`); };
  addFact("Potência", p.power_mw != null ? `${fmtNumber(p.power_mw, 2)} MW` : null);
  addFact("Proprietário", p.operator);
  addFact("Tipo", [p.kind, p.subtype].filter(Boolean).join(" · "));
  addFact("Licença", p.license_production);
  addFact("Concelho", p.municipality);
  addFact("Distrito", p.district);

  dom.detailBody.innerHTML = `
    <div class="ficha-hero"><div class="hero-fallback">${heroSvg("#7a5c3e")}</div></div>
    <div class="ficha-body">
      <h2 class="ficha-title">${escapeHtml(p.name || "Central hidroelétrica")}</h2>
      <div class="chips">
        <span class="chip uso" style="background:#7a5c3e;color:#fff">DGEG</span>
      </div>
      ${facts.length ? `<div class="facts">${facts.join("")}</div>` : ""}
      ${sourcesBox([["Todos os dados", srcLink("https://servergeo.dgeg.gov.pt/arcgis/rest/services/Visualizadores/CH/FeatureServer", "DGEG, centrais licenciadas")]])}
    </div>`;
  dom.detail.hidden = false;
  if (matchMedia("(max-width: 780px)").matches) setSheet("half");
}

/** Cartão de um ponto curado (povoado submerso ou bairro novo). */
export function showCurated(p, coords) {
  const name = p.name || "Lugar";
  const conf = p.confianca || "por_verificar";
  const confColor = CONFIANCA_COLORS[conf] || CONFIANCA_COLORS.por_verificar;
  const confLabel = CONFIANCA_LABELS[conf] || conf;

  const facts = [];
  const addFact = (k, v) => { if (v != null && v !== "") facts.push(`<div class="fact"><div class="k">${escapeHtml(k)}</div><div class="v">${escapeHtml(v)}</div></div>`); };
  addFact("Barragem", p.barragem);
  addFact("Rio", p.rio);
  addFact("Concelho", p.concelho);
  addFact("Local (Notion)", p.local);
  if (!p.ficha) { addFact("Tipo", p.tipo); addFact("Construído por", p.promotor); }
  addFact("País", p.pais);
  addFact("Ano", p.ano);

  const coordsTxt = Array.isArray(coords) ? `${coords[1].toFixed(5)}, ${coords[0].toFixed(5)}` : null;
  const aviso = p.ressalva
    ? `<div class="aviso"><div class="aviso-title">Ressalva</div><p class="small">${escapeHtml(p.ressalva)}</p></div>` : "";
  // Ficha do bairro, resumida da tese; a página está nas provas.
  const b = parsed(p.ficha, null);
  const bairro = b ? `<div class="related-box sources"><div class="related-title">O bairro</div>
    <dl class="bairro">${[["Tipo", p.tipo], ["Construído por", p.promotor], ["Lugar", b.lugar], ["Obra da barragem", b.obra], ["Casas", b.casas], ["Equipamentos", b.equipamentos], ["Estado em 2014", b.estado_2014]].filter(([, v]) => v)
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join("")}</dl></div>` : "";
  // Referências antigas em texto solto: não contam como prova.
  const fonte = `<div class="related-box sources"><div class="related-title">O que comprova este ponto</div>${proofsHtml(p)}
    ${p.fonte && !p.notion_url ? `<p class="small muted">Referência indicada, por verificar: ${escapeHtml(p.fonte)}</p>` : ""}
    ${p.notion_url ? `<p class="small muted">Registado no ${srcLink(p.notion_url, "Notion do projeto")}</p>` : ""}</div>`;
  // «Nome (https://…)»: a fonte da posição fica clicável.
  const where = /^(.*) \((https:\/\/[^)\s]+)\)$/.exec(p.geocode || "");
  const geo = where
    ? `<p class="small muted">Localização: ${escapeHtml(where[1])} (<a href="${escapeHtml(where[2])}" target="_blank" rel="noopener">fonte</a>)</p>`
    : p.geocode ? `<p class="small muted">Localização: ${escapeHtml(p.geocode)}</p>` : "";
  const notion = p.notion_url
    ? `<a class="btn notion block" href="${escapeHtml(p.notion_url)}" target="_blank" rel="noopener">Ver no Notion</a>` : "";

  const hero = `<div class="ficha-hero"><div class="hero-fallback">${heroSvg(confColor)}</div>${
    p.notion_foto ? `<img src="${escapeHtml(p.notion_foto)}" alt="" loading="lazy" onerror="this.remove()" />` : ""}</div>`;

  dom.detailBody.innerHTML = `
    ${hero}
    <div class="ficha-body">
      <h2 class="ficha-title">${escapeHtml(name)}</h2>
      <div class="chips">
        <span class="chip uso" style="background:${confColor}">${escapeHtml(confLabel)}</span>
        ${p.barragem ? `<span class="chip">Barragem de ${escapeHtml(p.barragem)}</span>` : ""}
      </div>
      ${facts.length ? `<div class="facts">${facts.join("")}</div>` : ""}
      ${bairro}
      ${aviso}
      ${fonte}
      ${geo}
      ${notion}
      ${coordsTxt ? `<div class="ficha-footer"><span class="small muted">Coordenadas (aproximadas): ${escapeHtml(coordsTxt)}</span></div>` : ""}
    </div>`;
  dom.detail.hidden = false;
  if (matchMedia("(max-width: 780px)").matches) setSheet("half");
}

/** Cartão de um equipamento do Arquitectura Aqui. */
export function showAA(p) {
  const link = p.url
    ? `<a class="btn block" href="${escapeHtml(p.url)}" target="_blank" rel="noopener">Ver no Arquitectura Aqui</a>`
    : "";
  const img = p.image ? `<img src="${escapeHtml(p.image)}" alt="" loading="lazy" />` : "";
  dom.detailBody.innerHTML = `
    <div class="ficha-hero"><div class="hero-fallback">${heroSvg("#8a5a44")}</div>${img}</div>
    <div class="ficha-body">
      <h2 class="ficha-title">${escapeHtml(p.name || "Equipamento")}</h2>
      <div class="chips">
        <span class="chip">PT</span>
        <span class="chip uso" style="background:#8a5a44;color:#fff">Arquitectura Aqui</span>
        ${p.date ? `<span class="chip">${escapeHtml(p.date)}</span>` : ""}
      </div>
      ${p.description ? `<p class="small">${escapeHtml(p.description)}</p>` : ""}
      ${link}
      ${p.dam_id ? `<button class="btn block" id="aa-dam" type="button">Ver a barragem</button>` : ""}
      ${sourcesBox([["Todos os dados", srcLink(p.url, "Arquitectura Aqui, registo " + (p.id ?? ""))]])}
    </div>`;
  dom.detail.hidden = false;
  if (matchMedia("(max-width: 780px)").matches) setSheet("half");
  document.getElementById("aa-dam")?.addEventListener("click", () => hooks.onOpenDamById?.(p.dam_id));
}

/** Cartão de um monumento SIPA. */
export function showSipa(p) {
  const facts = [];
  const addFact = (k, v) => { if (v != null && v !== "") facts.push(`<div class="fact"><div class="k">${escapeHtml(k)}</div><div class="v">${escapeHtml(v)}</div></div>`); };
  addFact("Tipo", p.type);
  addFact("Proteção", p.protection);
  addFact("Concelho", p.municipality);
  addFact("Distrito", p.district);
  const link = p.url
    ? `<a class="btn block" href="${escapeHtml(p.url)}" target="_blank" rel="noopener">Ver no SIPA (espelho)</a>`
    : "";
  dom.detailBody.innerHTML = `
    <div class="ficha-hero"><div class="hero-fallback">${heroSvg("#7a5c3e")}</div></div>
    <div class="ficha-body">
      <h2 class="ficha-title">${escapeHtml(p.name || "Monumento SIPA")}</h2>
      <div class="chips">
        <span class="chip">PT</span>
        <span class="chip uso" style="background:#7a5c3e;color:#fff">SIPA</span>
        ${p.match ? `<span class="chip">${escapeHtml(p.match)}</span>` : ""}
      </div>
      ${facts.length ? `<div class="facts">${facts.join("")}</div>` : ""}
      ${p.description ? `<p class="small">${escapeHtml(p.description)}</p>` : ""}
      ${link}
      ${p.official_url ? `<a class="btn block" href="${escapeHtml(p.official_url)}" target="_blank" rel="noopener">Página oficial SIPA</a>` : ""}
      ${p.dam_id ? `<button class="btn block" id="sipa-dam" type="button">Ver a barragem</button>` : ""}
      ${sourcesBox([["Todos os dados", `SIPA, registo ${srcLink(p.official_url || `http://www.monumentos.gov.pt/Site/APP_PagesUser/SIPA.aspx?id=${p.id}`, p.id ?? "")}, pela ${srcLink(p.url, "cópia XYZ BIM")}`]])}
    </div>`;
  dom.detail.hidden = false;
  if (matchMedia("(max-width: 780px)").matches) setSheet("half");
  document.getElementById("sipa-dam")?.addEventListener("click", () => hooks.onOpenDamById?.(p.dam_id));
}

/** Mostra a data dos dados + contagens (usado no ecrã de boas-vindas). */
export function dataInfoHtml(manifest) {
  if (!manifest) return "Informação dos dados indisponível.";
  const when = manifest.generated_at ? new Date(manifest.generated_at).toLocaleDateString("pt-PT") : "—";
  return `Dados atualizados a <strong>${escapeHtml(when)}</strong>.`;
}
