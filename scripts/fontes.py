#!/usr/bin/env python3
"""Registo único das fontes: `data/fontes.json` -> `docs/15-fontes.md`.

O site lê o mesmo JSON («Fontes», no ecrã de ajuda). O teste
`tests/fontes.test.mjs` falha se um ficheiro de `data/` não tiver fonte.

    python scripts/fontes.py          # reescreve o documento
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ESTADO = {"aberta": "Licença aberta", "confirmar": "**Licença por confirmar**",
          "propria": "Do projeto", "citacao": "Citação bibliográfica"}


def main():
    reg = json.loads((RAIZ / "data" / "fontes.json").read_text(encoding="utf-8"))
    out = ["# 15 — Fontes de todos os dados", "",
           "Gerado por `scripts/fontes.py` a partir de `data/fontes.json`; editar o JSON, não este ficheiro.",
           f"Última revisão: {reg['revisto']}.", ""]
    por_fazer = [f for f in reg["fontes"] if f.get("pendente")]
    out += ["## Por esclarecer antes de divulgar o site", ""]
    out += [f"- **{f['nome']}:** {f['pendente']}" for f in por_fazer] + [""]
    for f in reg["fontes"]:
        out += [f"## {f['nome']}", "", f"- **O que usamos:** {f['uso']}", f"- **Origem:** {f['url']}",
                f"- **Licença:** {f['licenca']} ({ESTADO[f['estado']]})"]
        if f.get("recolha"):
            out.append(f"- **Recolha:** {f['recolha']}")
        if f.get("pendente"):
            out.append(f"- **POR FAZER:** {f['pendente']}")
        if f.get("nota"):
            out.append(f"- **Nota:** {f['nota']}")
        if f.get("ficheiros"):
            out.append("- **Ficheiros:** " + ", ".join(f"`data/{x}`" for x in f["ficheiros"]))
        if f.get("script"):
            out.append("- **Script:** " + ", ".join(f"`{x}`" for x in f["script"]))
        out.append("")
    (RAIZ / "docs" / "15-fontes.md").write_text("\n".join(out), encoding="utf-8")
    print(f"{len(reg['fontes'])} fontes")


if __name__ == "__main__":
    main()
