import { execFileSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const reg = JSON.parse(readFileSync("data/fontes.json", "utf8")).fontes;

test("todos os ficheiros de data/ têm fonte registada", () => {
  const com = new Set(reg.flatMap((f) => f.ficheiros || []));
  const ha = readdirSync("data");
  assert.deepEqual(ha.filter((f) => !com.has(f)), [], "sem fonte em data/fontes.json");
  assert.deepEqual([...com].filter((f) => !ha.includes(f)), [], "registados mas inexistentes");
});

test("cada fonte diz o que é, de onde vem e a licença", () => {
  for (const f of reg) for (const k of ["nome", "uso", "url", "licenca", "estado"]) assert.ok(f[k], `${f.nome}: ${k}`);
});

test("cada aldeia ou bairro tem prova com ligação, ou diz que não tem", () => {
  for (const f of ["submersos", "submersos_notion", "bairros_notion"]) {
    for (const { properties: p } of JSON.parse(readFileSync(`data/${f}.geojson`, "utf8")).features) {
      assert.ok(Array.isArray(p.provas), `${f}/${p.id}: falta em data/provas.json`);
      if (p.confianca === "confirmado") assert.ok(p.provas.length, `${f}/${p.id}: confirmado sem prova`);
      for (const s of p.provas) assert.match(s.url, /^https:/);
    }
  }
});

test("o ano, a altura e o nome de cada barragem têm fonte", () => {
  for (const { properties: p } of JSON.parse(readFileSync("data/dams_pt.geojson", "utf8")).features) {
    for (const [k, v] of [["ano", p.start_date], ["altura", p.height], ["nome", p.name]]) {
      if (v) assert.ok(p.fontes[k]?.length, `${p.dam_id}: ${k} sem fonte`);
    }
  }
});

test("a lista do que falta justificar está atualizada", () => {
  const before = readFileSync("data/por_justificar.json", "utf8");
  execFileSync("python3", ["scripts/por_justificar.py"]);
  assert.equal(readFileSync("data/por_justificar.json", "utf8"), before);
});
