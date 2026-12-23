import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const docs = readdirSync("docs").filter((f) => f.endsWith(".md") && !["index.md", "log.md"].includes(f));
const index = readFileSync("docs/index.md", "utf8");

test("cada documento tem cabeçalho OKF e está no índice com a mesma descrição", () => {
  for (const f of docs) {
    const head = readFileSync(`docs/${f}`, "utf8").match(/^---\n([\s\S]*?)\n---\n/)?.[1];
    assert.match(head || "", /^type: \S/m, `${f}: falta o cabeçalho com type`);
    const get = (k) => JSON.parse(head.match(new RegExp(`^${k}: (".*")$`, "m"))[1]);
    assert.ok(index.includes(`* [${get("title")}](${f}) - ${get("description")}`), `${f}: correr scripts/okf.py`);
  }
});

test("as ligações do índice e do histórico existem", () => {
  for (const text of [index, readFileSync("docs/log.md", "utf8")]) {
    for (const [, target] of text.matchAll(/\]\(([^):]+)\)/g)) assert.ok(existsSync(`docs/${target}`), target);
  }
});
