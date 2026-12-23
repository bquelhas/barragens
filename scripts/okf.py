#!/usr/bin/env python3
"""Índice OKF da documentação: cabeçalhos de `docs/*.md` -> `docs/index.md`.

`docs/` segue o Open Knowledge Format 0.3: cada documento começa por um
cabeçalho YAML com, pelo menos, `type`. As mudanças registam-se à mão em
`docs/log.md`. `tests/okf.test.mjs` falha se faltar um cabeçalho ou se o
índice estiver desatualizado.

    python scripts/okf.py     # reescreve o índice
"""
import json
import re
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
GRUPOS = [("Projeto", ["Visão geral"]), ("Referência técnica", ["Referência"]), ("Guias", ["Guia"]),
          ("Fontes e investigação", ["Registo de fontes", "Investigação"]), ("Arquivo", ["Prompt"])]


def cabecalho(f: Path) -> dict:
    m = re.match(r"---\n(.*?)\n---\n", f.read_text(encoding="utf-8"), re.S)
    pares = re.findall(r"^(\w+): (.*)$", m[1], re.M) if m else []
    return {k: json.loads(v) if v.startswith('"') else v for k, v in pares}


def main():
    docs = {f.name: cabecalho(f) for f in sorted(DOCS.glob("*.md")) if f.name not in ("index.md", "log.md")}
    conhecidos = {t for _, tipos in GRUPOS for t in tipos}
    for nome, c in docs.items():
        if c.get("type") not in conhecidos:
            raise SystemExit(f"{nome}: sem `type` conhecido ({', '.join(sorted(conhecidos))})")
    idx = DOCS / "index.md"
    topo = re.match(r"---\n.*?\n---\n", idx.read_text(encoding="utf-8"), re.S)[0]
    out = [topo]
    for grupo, tipos in GRUPOS:
        out.append(f"# {grupo}\n")
        out += [f"* [{c['title']}]({n}) - {c['description']}" for n, c in docs.items() if c["type"] in tipos]
        out.append("")
    idx.write_text("\n".join(out), encoding="utf-8")
    print(f"{len(docs)} documentos no índice")


if __name__ == "__main__":
    main()
