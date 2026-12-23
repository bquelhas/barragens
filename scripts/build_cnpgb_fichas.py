#!/usr/bin/env python3
"""Ficha técnica por barragem para o site: `data/cnpgb_fichas.json`.

Reduz `data/barragens_cnpgb.geojson` (485 KB, todos os campos) ao que a ficha
mostra, por `dam_id` do OSM. O site só o pede quando se abre uma ficha.
"""
import json
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
CAMPOS = {
    "tipo": "tipo_barragem", "uso": "uso", "coroamento_m": "comprimento_coroamento_m",
    "volume_betao_m3": "volume_betao_m3", "volume_aterro_m3": "volume_aterro_m3",
    "volume_alvenaria_m3": "volume_alvenaria_m3", "fundacao": "fundacao",
    "capacidade_hm3": "capacidade_total_hm3", "util_hm3": "capacidade_util_hm3",
    "npa_m": "npa_m", "descarregador": "descarregador_tipo",
    "descarregador_m3s": "descarregador_caudal_max_m3s", "projectista": "projectista",
    "construtor": "construtor", "dono": "dono_obra", "promotor": "promotor",
    "ano_projecto": "ano_projecto", "ano": "ano_conclusao", "potencia_mw": "potencia_instalada_mw",
    "energia_gwh": "energia_media_anual_gwh", "turbinas": "central_grupos_tipo",
    "concelho": "concelho", "rio": "rio", "url": "fonte_url",
}


def limpa(chave, v):
    if v in (None, ""):
        return None
    if isinstance(v, float) and v.is_integer():
        return int(v)
    if isinstance(v, str):
        v = " ".join(v.split())
        if chave == "tipo":  # resto da tabela de origem ("Barragem mista Sim")
            v = v.removesuffix(" Sim").removesuffix(" Não")
    return v


def main():
    feats = json.loads((DATA / "barragens_cnpgb.geojson").read_text(encoding="utf-8"))["features"]
    out = {}
    for f in feats:
        p = f["properties"]
        if not p.get("osm_dam_id"):
            continue
        ficha = {k: limpa(k, p.get(src)) for k, src in CAMPOS.items()}
        out[p["osm_dam_id"]] = {k: v for k, v in ficha.items() if v is not None}
    (DATA / "cnpgb_fichas.json").write_text(
        json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[cnpgb] {len(out)} fichas")


if __name__ == "__main__":
    main()
