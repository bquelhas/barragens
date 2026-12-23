#!/usr/bin/env python3
"""Tudo o que o site mostra sem fonte que o comprove, numa só lista.

Lê os dados publicados e escreve `data/por_justificar.json` (lido pelo site) e
`POR_JUSTIFICAR.md`. Para tirar uma linha: juntar a prova em `data/provas.json`
(o ano e a barragem contam quando constam do que a prova diz; os outros campos
declaram-se em `comprova`) ou corrigir o dado na origem, e voltar a correr.

    python scripts/por_justificar.py
"""
import json
import re
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DATA = RAIZ / "data"
CAMPOS = [("ano", "Ano"), ("rio", "Rio"), ("concelho", "Concelho"), ("tipo", "Tipo"), ("promotor", "Promotor")]
USO = {"Hidroelétrica": "energia", "Regadio": "rega"}
SEM_PROVA, CONTRADIZ, POSICAO, CAMPO, NOTA, LICENCA = (
    "Existência sem prova", "Fontes que não concordam", "Posição sem fonte",
    "Dados sem fonte", "Afirmações e escolhas sem fonte", "Licenças e autorizações")


def ler(nome):
    return json.loads((DATA / nome).read_text(encoding="utf-8"))


def norma(t):
    t = unicodedata.normalize("NFD", str(t or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"^(rio|ribeira d[aeo]s?|ribeira) ", "", t).strip()


def pontos(provas, rios, usos):
    for nome, tipo in (("submersos", "aldeia"), ("submersos_notion", "aldeia, Notion"), ("bairros_notion", "bairro")):
        for x in ler(f"{nome}.geojson")["features"]:
            p = x["properties"]
            quem, extra = f"{p['name']} ({tipo})", provas["pontos"].get(f"{nome}/{p['id']}", {})
            ditos = " ".join(s["diz"] for s in p.get("provas") or [])
            if not p.get("provas"):
                pista = "" if p.get("notion_url") else f" Pista por verificar: {p.get('fonte')}."
                yield SEM_PROVA, quem, f"Nenhuma fonte comprova este ponto.{pista}"
            for t in extra.get("contradiz", []):
                yield CONTRADIZ, quem, t
            if p.get("ancorado"):
                yield POSICAO, quem, "O ponto está em cima da barragem, não no lugar da aldeia."
            elif not p.get("geocode"):
                yield POSICAO, quem, "Coordenadas aproximadas, sem fonte."
            elif re.search(r"aproximad|confirmar", p.get("ressalva") or ""):
                yield POSICAO, quem, f"Tem fonte, mas falta confirmar: {p['geocode'].split(' (')[0]}."
            faltam = []
            for k, rotulo in CAMPOS:
                v = str(p.get(k) or "")
                if not v or k in extra.get("comprova", []):
                    continue
                if k == "ano" and set(re.findall(r"\d{4}", v)) & set(re.findall(r"\d{4}", ditos)):
                    continue
                if k == "tipo" and USO.get(v) and USO[v] in usos.get(p.get("dam_id"), ""):
                    continue  # é o uso da barragem, que tem fonte
                if k == "rio":
                    r = rios.get(p.get("dam_id")) or rios.get(norma(p.get("barragem")))
                    if r and norma(v) in [norma(n) for n in r.split(" - ")]:
                        continue
                    if r:
                        yield CONTRADIZ, quem, f"Rio: aqui diz «{v}»; a barragem está no {r}."
                        continue
                faltam.append(f"{rotulo}: {v}")
            if faltam:
                yield CAMPO, quem, "; ".join(faltam) + "."


def lista():
    provas = ler("provas.json")
    barragens = [x["properties"] for x in ler("dams_pt.geojson")["features"]]
    rios, usos = {}, {}
    for p in barragens:
        usos[p["dam_id"]] = norma(p.get("uso_fonte"))
        if p.get("river"):
            rios[p["dam_id"]] = p["river"]
            if p.get("cnpgb_id") and p.get("name"):
                rios.setdefault(re.sub(r"^barragem d?[aeo]?s? ?", "", norma(p["name"])).replace("-", " "), p["river"])
    yield from pontos(provas, rios, usos)
    for p in barragens:
        for k, v in (p.get("fontes") or {}).get("difere", {}).items():
            aqui = p["start_date"] if k == "ano" else p["height"]
            yield CONTRADIZ, p["name"], f"{k.capitalize()}: {aqui} no OpenStreetMap, {v} no CNPGB."
        for k, v in (("nome", p.get("name")), ("ano", p.get("start_date")), ("altura", p.get("height"))):
            if v and not (p.get("fontes") or {}).get(k):
                yield CAMPO, p.get("name") or p["dam_id"], f"{k.capitalize()}: {v}."
    for s in provas.get("soltas", []):
        yield NOTA, s["onde"], s["falta"]
    for f in ler("fontes.json")["fontes"]:
        if f.get("pendente"):
            yield LICENCA, f["nome"], f["pendente"]


def main():
    grupos = {g: [] for g in (SEM_PROVA, CONTRADIZ, POSICAO, CAMPO, NOTA, LICENCA)}
    for g, onde, falta in lista():
        grupos[g].append({"onde": onde, "falta": falta})
    total = sum(map(len, grupos.values()))
    (DATA / "por_justificar.json").write_text(json.dumps(
        {"total": total, "grupos": [{"nome": g, "itens": i} for g, i in grupos.items() if i]},
        ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    out = ["# Por justificar", "", f"{total} informações do site por justificar.",
           "Gerado por `scripts/por_justificar.py`; não editar aqui.", ""]
    for g, itens in grupos.items():
        if itens:
            out += [f"## {g} ({len(itens)})", ""] + [f"- [ ] **{i['onde']}:** {i['falta']}" for i in itens] + [""]
    (RAIZ / "POR_JUSTIFICAR.md").write_text("\n".join(out), encoding="utf-8")
    print(f"[por justificar] {total}: " + ", ".join(f"{g} {len(i)}" for g, i in grupos.items()))


if __name__ == "__main__":
    main()
