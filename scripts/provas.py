#!/usr/bin/env python3
"""Que fonte comprova cada dado, ponto a ponto.

- Barragens: `fontes` em cada ponto de `dams_pt.geojson` diz, por campo, quem o
  comprova ("osm", "cnpgb") e, quando o CNPGB diz outra coisa, o que diz.
- Bairros: a ficha de `data/bairros_fichas.json` (tipo, promotor, casas,
  equipamentos, estado) substitui o que vem do Notion.
- Aldeias submersas e bairros: `provas` vem de `data/provas.json`, escrito à mão.

`build_data.py` e `fetch_lost_cities.py` chamam estas funções, por isso as
provas sobrevivem às atualizações automáticas.

    python scripts/provas.py     # reaplica as provas às aldeias e bairros
"""
import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"


def _num(v):
    m = re.match(r"\s*(\d+(?:[.,]\d+)?)", str(v or ""))
    return float(m.group(1).replace(",", ".")) if m else None


def _ano(v):
    m = re.search(r"\b(1\d{3}|20\d{2})\b", str(v or ""))
    return int(m.group(1)) if m else None


def fontes_barragem(props: dict, tags: dict, ficha: dict | None) -> dict:
    """{campo: [fontes]} e, em `difere`, os valores do CNPGB que não batem certo."""
    c, f, difere = ficha or {}, {}, {}
    if props.get("name"):
        f["nome"] = ["osm"] if props["name"] in tags.values() else ["cnpgb"]
    if props.get("start_date"):
        s = ["osm"] if tags.get("start_date") else []
        ano = c.get("ano_conclusao")
        if ano and _ano(props["start_date"]) == int(ano):
            s.append("cnpgb")
        elif ano:
            difere["ano"] = int(ano)
        f["ano"] = s
    if props.get("height") is not None:
        s = ["osm"] if tags.get("height") or tags.get("dam:height") else []
        alturas = [c[k] for k in ("altura_acima_fundacao_m", "altura_acima_terreno_natural_m") if c.get(k)]
        if any(abs(a - props["height"]) <= 0.5 for a in alturas):
            s.append("cnpgb")
        elif alturas:
            difere["altura"] = alturas[0]
        f["altura"] = s
    if props.get("river"):
        f["rio"] = ["cnpgb"] if props["river"] == c.get("rio") else ["osm"]
    if str(props.get("uso_fonte") or "").startswith("CNPGB"):
        f["uso"] = ["cnpgb"]
    elif props.get("uso") not in (None, "desconhecido"):
        f["uso"] = ["osm"]
    if difere:
        f["difere"] = difere
    return f


FICHA = ("lugar", "obra", "casas", "equipamentos", "estado_2014")


def aplicar_provas(features: list[dict], provas: dict, camada: str) -> int:
    """Junta `provas` (e correções) a cada ponto; devolve quantos têm prova."""
    n = 0
    fichas = {}
    if camada == "bairros_notion":
        fichas = json.loads((DATA / "bairros_fichas.json").read_text(encoding="utf-8"))["bairros"]
    for x in features:
        p = x["properties"]
        e = provas["pontos"].get(f"{camada}/{p['id']}")
        p.pop("provas", None)
        if not e:
            continue
        p["provas"] = [{"texto": provas["obras"][k]["texto"] + (f", p. {pag}" if pag else ""),
                        "url": provas["obras"][k]["url"] + (f"#page={pdf}" if pdf else ""), "diz": diz}
                       for k, pag, pdf, diz in e.get("provas", [])]
        for k in ("confianca", "ressalva", "barragem", "dam_id", "name", "geocode", "ano", "rio"):
            if k in e:
                p[k] = e[k]
        if p["id"] in fichas:
            b = fichas[p["id"]]
            p.update({k: b[k] for k in ("tipo", "promotor") if k in b})
            p["ficha"] = {k: b[k] for k in FICHA}
        if "lat" in e:
            x["geometry"] = {"type": "Point", "coordinates": [e["lon"], e["lat"]]}
            p.pop("ancorado", None)
            p["geocode_prec"] = "lugar"
        n += bool(p["provas"])
    return n


def main():
    provas = json.loads((DATA / "provas.json").read_text(encoding="utf-8"))
    for nome in ("submersos", "submersos_notion", "bairros_notion"):
        f = DATA / f"{nome}.geojson"
        d = json.loads(f.read_text(encoding="utf-8"))
        n = aplicar_provas(d["features"], provas, nome)
        f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"[provas] {nome}: {n} de {len(d['features'])} com prova")


if __name__ == "__main__":
    main()
