import test from "node:test";
import assert from "node:assert/strict";
import { yearOf } from "../js/utils.js";
import { growth, capacityAt, monthX } from "../js/timeline.js";

test("yearOf lê as formas que existem nos dados", () => {
  assert.equal(yearOf("1964"), 1964);
  assert.equal(yearOf("1964-05-01"), 1964);
  assert.equal(yearOf("11/1999"), 1999);
  assert.equal(yearOf("Séc. III dC"), null);
  assert.equal(yearOf(null), null);
});

test("growth soma por ano e ignora quem não tem ano ou capacidade", () => {
  const d = (f_ano, capacidade_hm3) => ({ properties: { f_ano, capacidade_hm3, name: "x" } });
  const s = growth([d(1964, 500), d(1951, 1000), d(null, 9), d(1970, null)]);
  assert.deepEqual(s.map((x) => [x.year, x.sum]), [[1951, 1000], [1964, 1500]]);
  assert.equal(capacityAt(s, 1950), 0);
  assert.equal(capacityAt(s, 1964), 1500);
});

test("monthX passa de mês para ano decimal", () => {
  assert.equal(monthX("2001-01", 0), 2001);
  assert.equal(monthX("2001-01", 18), 2002.5);
});
