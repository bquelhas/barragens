import test from "node:test";
import assert from "node:assert/strict";
import { ORTHO } from "../js/config.js";

const years = ORTHO.series.map((s) => s.year);

test("as oito séries estão definidas e ordenadas", () => {
  assert.deepEqual(years, [1995, 2007, 2010, 2015, 2018, 2021, 2023, 2025]);
});

test("cada série tem serviço, camada, formato e atribuição", () => {
  for (const s of ORTHO.series) {
    assert.match(s.service, /^https:\/\//);
    assert.ok(s.layer);
    assert.ok(["image/jpeg", "image/png"].includes(s.format));
    assert.ok(s.attribution.includes("DGT"));
    assert.ok(s.season);
  }
});

test("2021 é a única série só-Norte e usa PNG", () => {
  const north = ORTHO.series.filter((s) => s.northOnly);
  assert.deepEqual(north.map((s) => s.year), [2021]);
  assert.equal(north[0].format, "image/png");
});

test("a camada de 2023 é a confirmada nas capacidades", () => {
  const s = ORTHO.series.find((x) => x.year === 2023);
  assert.equal(s.layer, "ortoSat2023-CorVerdadeira");
  assert.equal(s.format, "image/jpeg");
});

test("PNOA está configurado para Espanha", () => {
  assert.equal(ORTHO.pnoa.layer, "OI.OrthoimageCoverage");
  assert.match(ORTHO.pnoa.service, /ign\.es\/wmts\/pnoa-ma/);
});

function inside(lon, lat, polygon) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (((yi > lat) !== (yj > lat))
        && lon < ((xj - xi) * (lat - yi)) / ((yj - yi) || 1e-12) + xi) hit = !hit;
  }
  return hit;
}

test("ptMainland inclui o Alqueva a leste e exclui Madrid/ilhas", () => {
  assert.equal(inside(-7.35, 38.2, ORTHO.ptMainland), true);
  assert.equal(inside(-7.5, 38.19, ORTHO.ptMainland), true);
  assert.equal(inside(-9.14, 38.72, ORTHO.ptMainland), true);
  assert.equal(inside(-3.7038, 40.4168, ORTHO.ptMainland), false);
  assert.equal(inside(-16.9, 32.65, ORTHO.ptMainland), false);
});
