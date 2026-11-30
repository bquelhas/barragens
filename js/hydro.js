// Série histórica de armazenamento das albufeiras (SNIRH).
// Os dados são carregados só quando a ficha é aberta.

import { DATA } from "./config.js";
import { fetchJson, fmtNumber } from "./utils.js";

const cache = new Map();
const climateCache = new Map();

export function clearHydroCache() {
  cache.clear();
  climateCache.clear();
}

function niceDate(iso) {
  if (!iso) return "—";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("pt-PT", { day: "2-digit", month: "short", year: "numeric" });
}

function sparkline(points, width = 640, height = 150) {
  const xs = points.map((p) => Date.parse(`${p[0]}T00:00:00`));
  const ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = 10;
  const sx = (x) => pad + ((x - x0) / (x1 - x0 || 1)) * (width - pad * 2);
  const sy = (y) => height - pad - ((y - y0) / (y1 - y0 || 1)) * (height - pad * 2);

  let path = "";
  points.forEach((p, i) => {
    path += `${i ? "L" : "M"}${sx(xs[i]).toFixed(1)},${sy(p[1]).toFixed(1)}`;
  });
  const area = `${path}L${sx(xs[xs.length - 1]).toFixed(1)},${height - pad}L${sx(xs[0]).toFixed(1)},${height - pad}Z`;

  return `<svg class="hydro-chart" viewBox="0 0 ${width} ${height}" role="img"
      aria-label="Evolução do armazenamento da albufeira">
    <path d="${area}" class="hydro-area"/>
    <path d="${path}" class="hydro-line"/>
    <text x="${pad}" y="12" class="hydro-axis">${fmtNumber(y1)} hm³</text>
    <text x="${pad}" y="${height - 2}" class="hydro-axis">${fmtNumber(y0)} hm³</text>
  </svg>`;
}

function annualClimate(monthly) {
  const by = new Map();
  for (const row of monthly || []) {
    if (!Array.isArray(row) || row.length < 2 || !/^\d{4}-\d{2}$/.test(row[0])) continue;
    const year = row[0].slice(0, 4);
    const b = by.get(year) || { p: 0, t: 0, n: 0 };
    if (Number.isFinite(row[1])) b.p += row[1];
    if (Number.isFinite(row[2])) { b.t += row[2]; b.n += 1; }
    by.set(year, b);
  }
  return [...by.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([year, b]) => [year, Math.round(b.p), b.n ? (b.t / b.n) : null]);
}

function climateChart(annual, width = 640, height = 90) {
  if (!annual.length) return "";
  const shown = annual.slice(-20);
  const max = Math.max(...shown.map((a) => a[1]), 1);
  const pad = 4;
  const bw = (width - pad * 2) / shown.length;
  const bars = shown.map((a, i) => {
    const h = (a[1] / max) * (height - 22);
    const x = pad + i * bw;
    return `<rect x="${(x + 1).toFixed(1)}" y="${(height - 16 - h).toFixed(1)}"
      width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" class="hydro-rain"
      ><title>${a[0]}: ${fmtNumber(a[1])} mm${a[2] != null ? ` · ${fmtNumber(a[2], 1)} °C` : ""}</title></rect>`;
  }).join("");
  return `<div class="hydro-subtitle">Precipitação anual · NASA POWER</div>
    <svg class="hydro-climate-chart" viewBox="0 0 ${width} ${height}" role="img"
      aria-label="Precipitação anual na região da albufeira">
      ${bars}
      <text x="${pad}" y="${height - 2}" class="hydro-axis">${shown[0][0]}</text>
      <text x="${width - pad}" y="${height - 2}" text-anchor="end" class="hydro-axis">${shown[shown.length - 1][0]}</text>
      <text x="${pad}" y="10" class="hydro-axis">máx. ${fmtNumber(max)} mm</text>
    </svg>`;
}

/** Desenha a série no contentor `#detail-hydro` (se existir). */
export async function renderHydro(code, containerId = "detail-hydro") {
  if (!code) return null;
  const el = document.getElementById(containerId);
  if (!el) return null;

  el.hidden = false;
  el.innerHTML = '<div class="hydro-loading">A carregar série SNIRH…</div>';

  let data = cache.get(code);
  if (!data) {
    data = await fetchJson(`${DATA.snirhDir}/${encodeURIComponent(code)}.json`, null);
    if (data) cache.set(code, data);
  }
  let climate = climateCache.get(code);
  if (!climate) {
    climate = await fetchJson(`${DATA.climateDir}/${encodeURIComponent(code)}.json`, null);
    if (climate) climateCache.set(code, climate);
  }

  // A ficha pode ter sido substituída enquanto o pedido estava em curso.
  if (!document.getElementById(containerId)) return null;
  if (!data || !Array.isArray(data.series) || data.series.length === 0) {
    el.innerHTML = '<div class="muted small">Sem série SNIRH para esta albufeira.</div>';
    return null;
  }

  const points = data.series.filter((p) => Array.isArray(p) && p.length === 2 && Number.isFinite(p[1]));
  if (!points.length) {
    el.innerHTML = '<div class="muted small">Sem valores SNIRH.</div>';
    return null;
  }

  // Não desenhar 9 000 pontos: amostra uniforme, mantendo o primeiro e o último.
  const step = Math.max(1, Math.floor(points.length / 900));
  const sampled = points.filter((_, i) => i % step === 0 || i === points.length - 1);

  const last = points[points.length - 1];
  const values = points.map((p) => p[1]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const cap = Number(data.capacity_hm3);
  const pct = cap ? (last[1] / cap) * 100 : null;
  const maxPoint = points.find((p) => p[1] === max);
  const climateHtml = climateChart(annualClimate(climate?.monthly));

  el.innerHTML = `
    <div class="hydro-head">
      <span class="hydro-title">Nível da albufeira · SNIRH</span>
      <span class="hydro-current">${fmtNumber(last[1])} hm³${pct != null ? ` · ${fmtNumber(pct, 0)}% da capacidade` : ""}</span>
    </div>
    ${sparkline(sampled)}
    <div class="hydro-foot">
      <span>${niceDate(points[0][0])} — ${niceDate(last[0])}</span>
      <span>Mín. ${fmtNumber(min)} · Máx. ${fmtNumber(max)}${maxPoint ? ` (${niceDate(maxPoint[0])})` : ""}</span>
    </div>
    <div class="hydro-foot muted">
      <span>${data.name || code}${data.basin ? ` · bacia do ${data.basin}` : ""}</span>
      <span>${data.capacity_hm3 ? `Capacidade ${fmtNumber(cap)} hm³` : ""}</span>
    </div>
    ${climateHtml}
    <div class="hydro-foot muted">
      <span>Clima: NASA POWER (MERRA-2)</span>
      <a href="https://global-surface-water.appspot.com/" target="_blank" rel="noopener">Água por satélite (JRC)</a>
    </div>`;
  return data;
}
