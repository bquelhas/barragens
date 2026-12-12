import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  chooseYear,
  imageCorners,
  isBeforeDam,
  photoUrl,
} from "../js/history.js";

test("photoUrl codifica rolo e foto para o serviço da DGT", () => {
  const url = photoUrl("29/65", "0001");
  assert.match(url, /^https:\/\/geo5\.dgterritorio\.gov\.pt\/fototeca\/imagem\?/);
  assert.match(url, /NUMROLO=29%2F65/);
  assert.match(url, /NUMFOTO=0001/);
});

test("isBeforeDam compara o ano da foto com a conclusão", () => {
  assert.equal(isBeforeDam({ ano: 1957 }, 1961), true);
  assert.equal(isBeforeDam({ ano: 1961 }, 1961), false);
  assert.equal(isBeforeDam({ ano: 1980 }, "1961"), false);
  assert.equal(isBeforeDam({ ano: null }, 1961), false);
  assert.equal(isBeforeDam({ ano: 1957 }, null), false);
});

test("chooseYear prefere o ano anterior mais próximo", () => {
  const photos = [{ ano: 1957 }, { ano: 1965 }, { ano: 1980 }, { ano: 1982 }];
  assert.equal(chooseYear(photos, 1961), 1957);
  assert.equal(chooseYear(photos, 1970), 1965);
  assert.equal(chooseYear(photos, 1990), 1982);
  assert.equal(chooseYear(photos, 1900), 1957);
  assert.equal(chooseYear(photos, null), 1957);
  assert.equal(chooseYear([], 1961), null);
});

test("imageCorners valida a ordem e os quatro cantos", () => {
  const entry = { cantos: [[-7.5, 38.2], [-7.4, 38.2], [-7.4, 38.1], [-7.5, 38.1]] };
  assert.deepEqual(imageCorners(entry), entry.cantos);
  assert.equal(imageCorners({ cantos: [[0, 0], [1, 1], [2, 2]] }), null);
  assert.equal(imageCorners({ cantos: [[0, 0], [1, 1], [2, 2], ["x", 3]] }), null);
});

test("wayback_releases.json tem uma release por ano e URLs MapLibre", () => {
  const data = JSON.parse(readFileSync(new URL("../data/wayback_releases.json", import.meta.url)));
  assert.ok(data.count >= 190, `releases inesperadas: ${data.count}`);
  const years = data.years.map((r) => r.year);
  assert.deepEqual(years, [...new Set(years)].sort((a, b) => a - b));
  assert.equal(new Set(years).size, years.length);
  for (const rel of data.all) {
    assert.match(rel.url, /\{z\}\/\{y\}\/\{x\}/);
    assert.ok(rel.release && rel.date && rel.year);
  }
  const latest = data.years[data.years.length - 1];
  assert.ok(latest.year >= 2025);
});

test("o índice georreferenciado vazio é válido", () => {
  const data = JSON.parse(readFileSync(new URL("../data/historico/index.json", import.meta.url)));
  assert.ok(Array.isArray(data.entries));
  for (const e of data.entries) {
    assert.ok(e.id && e.dam_id && e.imagem);
    assert.equal(imageCorners(e)?.length, 4);
  }
});
