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
