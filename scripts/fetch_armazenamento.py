#!/usr/bin/env python3
"""Água guardada nas albufeiras, por mês, desde 2001 -> `data/armazenamento.json`.

Fonte: SNIRH/APA, através do espelho público em CSV (1 linha por dia, 1 coluna
por albufeira, hm³). Guarda-se o último valor de cada mês. A ligação às
barragens do OSM está em `data/snirh_map.json`.

`total` soma as albufeiras com medição em cada mês; falhas até 3 meses mantêm o
último valor, para um atraso de leitura não parecer uma seca.
"""
import csv
import io
import json
import sys
import urllib.request
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
URL = "https://dados.tiagofelicia.pt/data/producao/albufeiras_snirh_diario.csv"
MAX_FALHA = 3


def mensal(texto):
    """CSV diário -> (meses, {código: [último valor de cada mês ou None]})."""
    linhas = list(csv.DictReader(io.StringIO(texto)))
    meses = sorted({r["data"][:7] for r in linhas})
    pos = {m: i for i, m in enumerate(meses)}
    series = {k: [None] * len(meses) for k in linhas[0] if k != "data"}
    for r in linhas:
        for k in series:
            if r[k]:
                series[k][pos[r["data"][:7]]] = round(float(r[k]), 2)
    return meses, series


def total(series, n):
    soma = [0.0] * n
    for v in series.values():
        ultimo, falha = None, 0
        for i in range(n):
            if v[i] is not None:
                ultimo, falha = v[i], 0
            else:
                falha += 1
            if ultimo is not None and falha <= MAX_FALHA:
                soma[i] += ultimo
    return [round(x) for x in soma]


def main():
    if len(sys.argv) > 1:
        texto = Path(sys.argv[1]).read_text(encoding="utf-8-sig")
    else:
        with urllib.request.urlopen(URL, timeout=60) as r:
            texto = r.read().decode("utf-8-sig")
    meses, series = mensal(texto)
    if len(meses) < 300 or len(series) < 60:
        sys.exit(f"[snirh] ficheiro inesperado: {len(meses)} meses, {len(series)} albufeiras")
    codigos = json.loads((DATA / "snirh_map.json").read_text(encoding="utf-8"))["dams"]
    out = {
        "inicio": meses[0], "fim": meses[-1], "albufeiras": len(series),
        "total": total(series, len(meses)),
        "barragens": {d: series[c] for d, c in codigos.items() if c in series},
    }
    (DATA / "armazenamento.json").write_text(
        json.dumps(out, separators=(",", ":")), encoding="utf-8")
    print(f"[snirh] {len(out['barragens'])} barragens, {meses[0]} a {meses[-1]}")


if __name__ == "__main__":
    main()
