// Que fonte comprova cada dado de uma ficha, com ligação ao registo exato.

import { escapeHtml, fmtNumber } from "./utils.js";

const osmUrl = (id) => `https://www.openstreetmap.org/${id}`;

export function srcLink(url, text) {
  return /^https?:\/\//.test(url || "")
    ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(text)}</a>` : escapeHtml(text);
}

/** O MapLibre devolve listas e objetos em texto quando se clica num ponto. */
export function parsed(value, fallback) {
  if (typeof value !== "string") return value ?? fallback;
  try { return JSON.parse(value) ?? fallback; } catch (_) { return fallback; }
}

/** Ligações às fontes de um campo da barragem ("" se não houver). */
export function damSource(p, field) {
  const f = parsed(p.fontes, {});
  const names = (f[field] || []).map((s) =>
    s === "cnpgb" ? srcLink(p.cnpgb_url, "CNPGB") : srcLink(osmUrl(p.dam_id), "OpenStreetMap"));
  const other = f.difere?.[field];
  const diff = other == null ? ""
    : ` · ${srcLink(p.cnpgb_url, "CNPGB")} diz ${field === "altura" ? `${fmtNumber(other)} m` : escapeHtml(other)}`;
  return names.join(" e ") + diff;
}

/** Linhas «dado: fonte» do fim da ficha de uma barragem. */
export function damSourcesHtml(p) {
  const rows = [["Posição e forma", srcLink(osmUrl(p.dam_id), "OpenStreetMap")]];
  for (const [k, label] of [["nome", "Nome"], ["ano", "Ano"], ["altura", "Altura"], ["rio", "Rio"], ["uso", "Uso"]]) {
    const s = damSource(p, k);
    if (s) rows.push([label, s]);
  }
  if (p.reservoir_id) rows.push(["Albufeira", `${srcLink(osmUrl(p.reservoir_id), "OpenStreetMap")}, área calculada do contorno`]);
  const plants = parsed(p.plant_ids, []);
  if (p.plant_power_mw != null && plants.length) {
    rows.push(["Potência", `${plants.map((id, i) => srcLink(osmUrl(id), i ? String(i + 1) : "OpenStreetMap")).join(", ")}${plants.length > 1 ? " (soma das centrais)" : ""}`]);
  }
  if (p.notion_url) rows.push(["Página do projeto", srcLink(p.notion_url, "Notion")]);
  return sourcesBox(rows);
}

export function sourcesBox(rows) {
  return `<div class="related-box sources"><div class="related-title">O que comprova estes dados</div>
    <dl class="tech-list">${rows.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${v}</dd></div>`).join("")}</dl></div>`;
}

/** Provas de uma aldeia ou bairro: obra, página e o que lá se diz. */
export function proofsHtml(p) {
  const list = parsed(p.provas, []);
  if (!list.length) return '<p class="small"><strong>Sem fonte que o comprove.</strong></p>';
  return `<ul class="proofs">${list.map((s) => `<li class="small">${srcLink(s.url, s.texto)}: ${escapeHtml(s.diz)}.</li>`).join("")}</ul>`;
}
