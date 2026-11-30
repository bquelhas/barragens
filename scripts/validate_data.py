"""
Validação rápida dos dados publicados (sem rede e sem shapely).

Verifica invariantes que já causaram problemas no mapa:
  - contagens do manifest vs. ficheiros;
  - `notion.json` só com `dam_id` existentes;
  - ligações em cascata conhecidas (Picote, Miranda, Valeira, Régua);
  - `dam_geoms` sem `Point` (não é desenhável com fill/line);
  - albufeiras com `dam_id` que exista;
  - pontos das aldeias/bairros do Notion dentro da Península e perto da
    barragem-mãe (ou ancorados nela);
  - duplicados PT/ES com ligações diferentes (aviso/erro).

Sai com código 1 se houver erros. Os avisos (rio/uso em falta, duplicados)
não falham por omissão; usa `--strict` para os tornar erros.

Uso:
    python scripts/validate_data.py
    python scripts/validate_data.py --strict
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402

# Caixa aproximada da Península Ibérica + ilhas (Açores/Madeira/Baleares).
IBERIA = (-32.0, 27.0, 5.5, 44.5)  # lon_min, lat_min, lon_max, lat_max

CASCADE = {
    "relation/2520396": "picote",        # Barragem de Picote
    "way/71588050": "miranda",           # Barragem de Miranda
    "relation/2915548": "valeira",       # Barragem da Valeira
    "relation/2915595": "régua",         # Barragem da Régua
}


def log(msg: str):
    print(msg, flush=True)


def load_fc(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as fh:
        return json.load(fh).get("features", [])


def norm(text: str | None) -> str:
    import unicodedata
    text = unicodedata.normalize("NFKD", text or "")
    text = "".join(c for c in text if not unicodedata.combining(c)).casefold()
    return " ".join(text.split())


def distance_km(lat1, lon1, lat2, lon2) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0 * math.asin(min(1.0, math.sqrt(h)))


def main() -> int:
    ap = argparse.ArgumentParser(description="Valida os dados em data/.")
    ap.add_argument("--strict", action="store_true", help="avisos contam como erros")
    args = ap.parse_args()

    errors: list[str] = []
    warnings: list[str] = []

    manifest_path = config.DATA_DIR / "manifest.json"
    if not manifest_path.exists():
        log("[erro] data/manifest.json não existe.")
        return 1
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    # --- contagens e ficheiros -------------------------------------------
    total = 0
    for layer, files in (manifest.get("layers") or {}).items():
        n = 0
        for name in files:
            path = config.DATA_DIR / name
            if not path.exists():
                errors.append(f"{layer}: ficheiro em falta {name}")
                continue
            n += len(load_fc(path))
        total += n
        expected = (manifest.get("counts") or {}).get(layer)
        if expected is not None and expected != n:
            errors.append(f"{layer}: manifest={expected} vs ficheiros={n}")
    if manifest.get("total_features") not in (None, total):
        errors.append(f"total_features={manifest['total_features']} vs soma={total}")

    # --- carregar camadas principais -------------------------------------
    dams = []
    for name in manifest.get("layers", {}).get("dams", []):
        dams.extend(load_fc(config.DATA_DIR / name))
    dam_by_id: dict[str, dict] = {}
    for f in dams:
        p = f.get("properties") or {}
        did = p.get("dam_id")
        if not did:
            continue
        geom = f.get("geometry") or {}
        coords = geom.get("coordinates")
        entry = dict(p)
        if geom.get("type") == "Point" and coords:
            entry["_lat"], entry["_lon"] = coords[1], coords[0]
        if did in dam_by_id:
            prev = dam_by_id[did]
            # `country` difere por definição nas cópias PT/ES; o frontend
            # resolve-o com `DAM_COUNTRY_OVERRIDES`. Só interessam divergências
            # na ligação à albufeira.
            for key in ("reservoir_id", "reservoir_name"):
                if prev.get(key) != p.get(key):
                    warnings.append(
                        f"duplicado {did}: {key} difere "
                        f"({prev.get(key)!r} vs {p.get(key)!r})")
        else:
            dam_by_id[did] = entry

    # --- cascatas conhecidas ---------------------------------------------
    for did, chave in CASCADE.items():
        p = dam_by_id.get(did)
        if not p:
            warnings.append(f"cascata: {did} não existe nos dados")
            continue
        rname = norm(p.get("reservoir_name"))
        if norm(chave) not in rname:
            errors.append(
                f"cascata: {did} ({p.get('name')}) está ligada a "
                f"{p.get('reservoir_name')!r}, esperado conter {chave!r}")

    # --- dam_geoms sem pontos --------------------------------------------
    for name in manifest.get("layers", {}).get("dam_geoms", []):
        for f in load_fc(config.DATA_DIR / name):
            if (f.get("geometry") or {}).get("type") in ("Point", "MultiPoint"):
                errors.append(f"dam_geoms: {f.get('properties', {}).get('dam_id')} é Point")
                break

    # --- albufeiras apontam para barragens existentes --------------------
    for name in manifest.get("layers", {}).get("reservoirs", []):
        for f in load_fc(config.DATA_DIR / name):
            p = f.get("properties") or {}
            did = p.get("dam_id")
            if did and did not in dam_by_id:
                errors.append(f"albufeira {p.get('reservoir_id')}: dam_id {did} não existe")

    # --- notion.json -----------------------------------------------------
    notion_path = config.DATA_DIR / "notion.json"
    if notion_path.exists():
        notion = json.loads(notion_path.read_text(encoding="utf-8"))
        for did in notion:
            if did not in dam_by_id:
                errors.append(f"notion.json: {did} não existe nos dados")

    # --- SIPA ------------------------------------------------------------
    sipa_path = config.DATA_DIR / "sipa.json"
    if sipa_path.exists():
        sipa = json.loads(sipa_path.read_text(encoding="utf-8"))
        recs = sipa.get("records") or {}
        for mid, rec in recs.items():
            if not rec.get("name"):
                errors.append(f"sipa: registo {mid} sem nome")
            if not (rec.get("url") or rec.get("official_url")):
                errors.append(f"sipa: registo {mid} sem URL")
            did = rec.get("dam_id")
            if did and did not in dam_by_id:
                errors.append(f"sipa: registo {mid} aponta para dam_id inexistente ({did})")
        smap_path = config.DATA_DIR / "sipa_map.json"
        if smap_path.exists():
            smap = json.loads(smap_path.read_text(encoding="utf-8")).get("dams") or {}
            for did, ids in smap.items():
                if did not in dam_by_id:
                    errors.append(f"sipa_map: dam_id inexistente {did}")
                for mid in ids:
                    if str(mid) not in recs:
                        errors.append(f"sipa_map: registo {mid} não existe em sipa.json")

    # --- pontos do Notion ------------------------------------------------
    for layer, fname in (("submersos", "submersos_notion.geojson"),
                         ("bairros", "bairros_notion.geojson")):
        path = config.DATA_DIR / fname
        if not path.exists():
            continue
        for f in load_fc(path):
            p = f.get("properties") or {}
            geom = f.get("geometry") or {}
            coords = geom.get("coordinates")
            nome = p.get("name") or p.get("id") or "?"
            if geom.get("type") != "Point" or not coords:
                errors.append(f"{layer}: {nome} sem geometria Point")
                continue
            lon, lat = coords
            lon_min, lat_min, lon_max, lat_max = IBERIA
            if not (lon_min <= lon <= lon_max and lat_min <= lat <= lat_max):
                errors.append(f"{layer}: {nome} fora da Península ({lat:.4f}, {lon:.4f})")
            dam = dam_by_id.get(p.get("dam_id"))
            if dam:
                dcoords = (dam.get("_lat"), dam.get("_lon"))
                if dcoords[0] is not None:
                    d = distance_km(lat, lon, dcoords[0], dcoords[1])
                    if d > config.LOST_CITY_MAX_KEEP_KM:
                        errors.append(
                            f"{layer}: {nome} está a {d:.0f} km da barragem-mãe")
            if p.get("pais") not in ("PT", "ES", None):
                errors.append(f"{layer}: {nome} país inválido {p.get('pais')!r}")

    # --- rio/uso: avisos de qualidade ------------------------------------
    sem_rio = sum(1 for p in dam_by_id.values() if not p.get("river"))
    sem_uso = sum(1 for p in dam_by_id.values() if p.get("uso") == "desconhecido")
    if sem_rio:
        warnings.append(f"{sem_rio}/{len(dam_by_id)} barragens sem rio")
    if sem_uso:
        warnings.append(f"{sem_uso}/{len(dam_by_id)} barragens com uso desconhecido")

    # --- relatório --------------------------------------------------------
    for msg in errors:
        log(f"[erro] {msg}")
    for msg in warnings:
        log(f"[aviso] {msg}")
    if errors:
        log(f"[validação] FALHOU: {len(errors)} erros, {len(warnings)} avisos")
        return 1
    if args.strict and warnings:
        log(f"[validação] FALHOU (--strict): {len(warnings)} avisos")
        return 1
    log(f"[validação] OK: {len(warnings)} avisos")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
