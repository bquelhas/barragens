// =====================================================================
// Linha do tempo: a capacidade de guardar água a crescer com cada barragem,
// e a água de facto guardada desde que há medições (2001). O ano escolhido
// também filtra o mapa.
// =====================================================================

import { DATA } from "./config.js";
import { parsed } from "./sources.js";
import { escapeHtml, fetchJson, fmtNumber, damTitle } from "./utils.js";

/** Barragens com ano e capacidade, por ordem, com a soma até cada uma. */
export function growth(dams) {
  let sum = 0;
  return dams
    .map((d) => d.properties)
    .filter((p) => p.f_ano && Number(p.capacidade_hm3) > 0)
    .sort((a, b) => a.f_ano - b.f_ano || b.capacidade_hm3 - a.capacidade_hm3)
    .map((p) => {
      sum += Number(p.capacidade_hm3);
      return { id: p.dam_id, name: damTitle(p), year: p.f_ano, cap: Number(p.capacidade_hm3), sum,
        src: (parsed(p.fontes, {}).ano || []).map((x) => (x === "osm" ? "OpenStreetMap" : "CNPGB")).join(" e ") || "sem fonte" };
    });
}

/** Capacidade total construída até ao ano (inclusive). */
export function capacityAt(steps, year) {
  let v = 0;
  for (const s of steps) { if (s.year > year) break; v = s.sum; }
  return v;
}

/** Mês n de uma série que começa em "AAAA-MM", como ano decimal. */
export function monthX(start, n) {
  const [y, m] = start.split("-").map(Number);
  return y + (m - 1 + n) / 12;
}

const $ = (id) => document.getElementById(id);
const PAD = { l: 6, r: 14, t: 16, b: 20 };

export function initTimeline({ dams, count, onChange, onOpen }) {
  const box = $("timeline"), btn = $("btn-timeline"), range = $("tl-range"), play = $("tl-play"), chart = $("tl-chart");
  const all = dams();
  const steps = growth(all);
  if (!steps.length) { btn.hidden = true; return; }
  const first = Math.floor(steps[0].year / 10) * 10;
  const last = new Date().getFullYear();
  const known = all.filter((d) => d.properties.f_ano).length;
  $("tl-note").textContent = `Capacidade conhecida em ${steps.length} barragens; ${fmtNumber(all.length - known)}, `
    + "quase todas pequenas, não têm ano e saem do mapa aqui. A mais antiga, a romana de Belas (séc. III), fica fora da escala.";
  range.min = first; range.max = last; range.value = last;
  let timer = null, stored = null, asked = false, sx = null;

  function draw() {
    const W = Math.max(260, chart.clientWidth), H = W < 420 ? 170 : 210;
    const top = Math.max(steps.at(-1).sum, ...(stored?.total || [0])) * 1.04;
    sx = (y) => PAD.l + (y - first) / (last + 1 - first) * (W - PAD.l - PAD.r);
    const sy = (v) => H - PAD.b - v / top * (H - PAD.t - PAD.b);
    let line = `M${sx(first)} ${sy(0)}`;
    for (const s of steps) line += `H${sx(s.year).toFixed(1)}V${sy(s.sum).toFixed(1)}`;
    line += `H${sx(last + 1)}`;
    const grid = [5000, 10000].map((v) =>
      `<path class="tl-grid" d="M${PAD.l} ${sy(v)}H${W - PAD.r}"/><text x="${PAD.l}" y="${sy(v) - 4}">${fmtNumber(v)} hm³</text>`).join("");
    const every = W < 420 ? 40 : 20;
    let ticks = "";
    for (let y = Math.ceil(first / every) * every; y <= last; y += every) ticks += `<text x="${sx(y)}" y="${H - 5}" text-anchor="middle">${y}</text>`;
    let water = "";
    if (stored) {
      const pts = stored.total.map((v, i) => `${sx(monthX(stored.inicio, i)).toFixed(1)} ${sy(v).toFixed(1)}`);
      const x0 = pts[0].split(" ")[0], x1 = pts.at(-1).split(" ")[0];
      water = `<path class="tl-water" d="M${x0} ${sy(0)}L${pts.join("L")}L${x1} ${sy(0)}z"/><path class="tl-water-line" d="M${pts.join("L")}"/>`;
    }
    // Área do círculo proporcional ao tamanho da albufeira.
    const k = (W < 420 ? 15 : 20) / Math.sqrt(Math.max(...steps.map((s) => s.cap)));
    const dots = steps.map((s, i) => `<circle data-i="${i}" cx="${sx(s.year).toFixed(1)}" cy="${sy(s.sum - s.cap / 2).toFixed(1)}"
      r="${Math.max(1.6, k * Math.sqrt(s.cap)).toFixed(1)}"/>`).join("");
    // Só as maiores levam nome, e só quando não chocam com outro.
    const placed = [];
    const labels = [...steps].sort((a, b) => b.cap - a.cap).slice(0, 7).map((s) => {
      const x = sx(s.year) - k * Math.sqrt(s.cap) - 5, y = sy(s.sum - s.cap / 2) + 4;
      const name = s.name.replace(/^Barragem d[aeo] /, "").replace(/ - .*/, "");
      const w = name.length * 6.2;
      if (x - w < 0 || placed.some((p) => Math.abs(p.y - y) < 13 && x - w < p.x && p.x - p.w < x)) return "";
      placed.push({ x, y, w });
      return `<text class="tl-name" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="end">${escapeHtml(name)}</text>`;
    }).join("");
    chart.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Capacidade das albufeiras de ${first} a ${last}">
      ${grid}<path class="tl-cap" d="${line}V${sy(0)}z"/>${water}<path class="tl-cap-line" d="${line}"/>
      ${dots}${labels}${ticks}<path id="tl-cursor" d="M0 ${PAD.t - 8}V${H - PAD.b}"/></svg>`;
    cursor();
  }

  function storedAt(year) {
    if (!stored) return null;
    const vals = stored.total.filter((_, i) => Math.floor(monthX(stored.inicio, i) + 1e-6) === year);
    return vals.length ? [Math.min(...vals), Math.max(...vals)] : null;
  }

  function cursor() {
    const y = Number(range.value);
    $("tl-cursor")?.setAttribute("transform", `translate(${sx(y + 1)} 0)`);
    chart.querySelectorAll("circle").forEach((c) => c.classList.toggle("off", steps[c.dataset.i].year > y));
  }

  function readout() {
    const y = Number(range.value), s = storedAt(y);
    $("tl-year").textContent = `Até ${y}`;
    $("tl-count").textContent = `${fmtNumber(count())} barragens no mapa`;
    $("tl-values").textContent = `Capacidade: ${fmtNumber(capacityAt(steps, y))} hm³`
      + (s ? ` · guardada em ${y}: entre ${fmtNumber(s[0])} e ${fmtNumber(s[1])} hm³` : "");
  }

  const show = () => { onChange(Number(range.value)); cursor(); readout(); };
  const stop = () => { clearInterval(timer); timer = null; play.textContent = "Ver crescer"; };

  btn.addEventListener("click", async () => {
    box.hidden = !box.hidden;
    btn.setAttribute("aria-expanded", String(!box.hidden));
    if (box.hidden) { stop(); onChange(null); return; }
    draw(); show();
    if (asked) return;
    asked = true;
    stored = await fetchJson(DATA.armazenamento, null);
    if (stored && !box.hidden) { draw(); readout(); }
  });
  range.addEventListener("input", () => { stop(); show(); });
  play.addEventListener("click", () => {
    if (timer) { stop(); return; }
    if (Number(range.value) >= last) range.value = first;
    play.textContent = "Parar";
    timer = setInterval(() => {
      range.value = Number(range.value) + 1;
      show();
      if (Number(range.value) >= last) stop();
    }, 120);
  });
  // Passar por cima identifica a barragem mais próxima; clicar abre a ficha.
  const nearest = (e) => {
    const r = chart.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, dist = 24;
    chart.querySelectorAll("circle").forEach((c) => {
      const d = Math.max(0, Math.hypot(c.cx.baseVal.value - x, c.cy.baseVal.value - y) - c.r.baseVal.value);
      if (d < dist || (d === 0 && dist === 0 && steps[c.dataset.i].cap < best.cap)) { dist = d; best = steps[c.dataset.i]; }
    });
    return best;
  };
  chart.addEventListener("pointermove", (e) => {
    const s = nearest(e);
    if (s) $("tl-values").textContent = `${s.name}, ${s.year}: ${fmtNumber(s.cap, s.cap < 10 ? 1 : 0)} hm³ (capacidade: CNPGB; ano: ${s.src})`;
    else readout();
  });
  chart.addEventListener("pointerleave", readout);
  chart.addEventListener("click", (e) => { const s = nearest(e); if (s) onOpen(s.id); });
  addEventListener("resize", () => { if (!box.hidden) draw(); });
  document.addEventListener("filterschange", () => { if (!box.hidden) readout(); });
}

/** Pequena série de uma albufeira, para a ficha. */
export async function storageHtml(damId, capacity) {
  const data = await fetchJson(DATA.armazenamento, null);
  const v = data?.barragens?.[damId];
  if (!v) return "";
  const idx = v.map((x, i) => (x == null ? -1 : i)).filter((i) => i >= 0);
  if (idx.length < 12) return "";
  const max = Math.max(...idx.map((i) => v[i])), end = idx.at(-1);
  // Capacidade do registo abaixo do que já foi medido: não serve de referência.
  const cap = capacity && max <= capacity * 1.08 ? capacity : null;
  const top = Math.max(max, cap || 0) * 1.05, W = 296, H = 84;
  const x = (i) => (i / (v.length - 1) * W).toFixed(1), y = (n) => (H - 14 - n / top * (H - 20)).toFixed(1);
  let d = "", open = false;
  v.forEach((n, i) => { if (n == null) { open = false; return; } d += `${open ? "L" : "M"}${x(i)} ${y(n)}`; open = true; });
  const num = (n) => fmtNumber(n, n < 10 ? 1 : 0);
  const [ey, em] = data.fim.split("-").map(Number);
  const when = new Date(ey, em - 1 - (v.length - 1 - end), 1).toLocaleDateString("pt-PT", { month: "long", year: "numeric" });
  return `<div class="related-box"><div class="related-title">Água guardada</div>
    <div class="small">${num(v[end])} hm³ em ${when}${cap ? ` · ${fmtNumber(v[end] / cap * 100)}% da capacidade` : ""}</div>
    <svg class="stor" viewBox="0 0 ${W} ${H}" role="img" aria-label="Água guardada desde 2001, em hm³">
      ${cap ? `<path class="tl-grid" d="M0 ${y(cap)}H${W}"/>` : ""}<path class="tl-water-line" d="${d}"/>
      <path class="tl-grid" d="M0 ${H - 14}H${W}"/><text x="0" y="${H - 2}">${data.inicio.slice(0, 4)}</text><text x="${W}" y="${H - 2}" text-anchor="end">${ey}</text></svg>
    <div class="small muted">Desde 2001: mínimo ${num(Math.min(...idx.map((i) => v[i])))}, máximo ${num(max)} hm³${cap ? "; linha de cima: capacidade" : ""}. Fonte: SNIRH / APA, por Tiago Felícia (CC BY 4.0)</div></div>`;
}
