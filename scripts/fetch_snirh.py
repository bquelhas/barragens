"""
Importa a série histórica de armazenamento das albufeiras do SNIRH.

Fonte oficial: SNIRH/APA. Para não sobrecarregar o site oficial, este script
usa o CSV agregado (CORS aberto) que já reúne as 86 albufeiras e a série diária
desde 2001:

    https://dados.tiagofelicia.pt/data/producao/albufeiras_snirh.csv
    https://dados.tiagofelicia.pt/data/producao/albufeiras_snirh_diario.csv

Gera:
    data/snirh/index.json          metadados das albufeiras
    data/snirh/<codigo>.json       série diária (data, hm3)
    data/snirh_map.json            ligação dam_id / reservoir_id -> código

Uso:
    python scripts/fetch_snirh.py
    python scripts/fetch_snirh.py --offline   # usa cache em /tmp/snirh-cache
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import os
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402
import reservoir_links  # noqa: E402

META_URL = "https://dados.tiagofelicia.pt/data/producao/albufeiras_snirh.csv"
DAILY_URL = "https://dados.tiagofelicia.pt/data/producao/albufeiras_snirh_diario.csv"
CACHE = Path(os.environ.get("SNIRH_CACHE", "/tmp/opencode/snirh-cache"))


def log(msg: str):
    print(msg, flush=True)


def download(url: str, name: str, offline: bool) -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / name
    if path.exists() and path.stat().st_size > 1000:
        return path
    if offline:
        raise SystemExit(f"[snirh] sem cache para {name} ({path})")
    log(f"[snirh] a descarregar {url}")
    req = urllib.request.Request(url, headers={"User-Agent": config.USER_AGENT})
    with urllib.request.urlopen(req, timeout=120) as resp:
        path.write_bytes(resp.read())
    return path


def num(value):
    try:
        text = str(value).strip().replace(",", ".")
        return float(text) if text else None
    except ValueError:
        return None


def distance_km(lat1, lon1, lat2, lon2) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0 * math.asin(min(1.0, math.sqrt(h)))


def feature_points(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open(encoding="utf-8") as fh:
        data = json.load(fh)
    out = []
    for f in data.get("features", []):
        p = f.get("properties") or {}
        geom = f.get("geometry") or {}
        c = geom.get("coordinates")
        if geom.get("type") == "Point" and c:
            out.append({**p, "_lat": c[1], "_lon": c[0]})
    return out


def match_snirh(meta: dict, dams: list[dict], reservoirs: list[dict]):
    """Devolve (dam_id, reservoir_id) para uma albufeira SNIRH."""
    key = reservoir_links.name_key(meta.get("name"))
    candidates = []
    if key:
        candidates += [p for p in dams if reservoir_links.name_key(p.get("name")) == key]
        candidates += [p for p in reservoirs if reservoir_links.name_key(p.get("name")) == key]

    # Se o nome não decidir, usa a barragem/albufeira mais próxima.
    if not candidates:
        for p in dams:
            if p.get("_lat") is not None:
                candidates.append(p)
        for p in reservoirs:
            if p.get("_lat") is not None:
                candidates.append(p)

    lat, lon = meta.get("lat"), meta.get("lon")
    if lat is None or lon is None or not candidates:
        return None, None
    best = min(candidates, key=lambda p: distance_km(lat, lon, p["_lat"], p["_lon"]))
    d = distance_km(lat, lon, best["_lat"], best["_lon"])
    if d > 25:
        return None, None
    dam_id = best.get("dam_id")
    reservoir_id = best.get("reservoir_id")
    # Se o candidato é uma barragem, encontra a albufeira pelo reservoir_id dela.
    if dam_id and not reservoir_id:
        for r in reservoirs:
            if r.get("dam_id") == dam_id:
                reservoir_id = r.get("reservoir_id")
                break
    return dam_id, reservoir_id


def main() -> int:
    ap = argparse.ArgumentParser(description="Importa níveis históricos do SNIRH.")
    ap.add_argument("--offline", action="store_true", help="só usa cache local")
    args = ap.parse_args()

    meta_path = download(META_URL, "albufeiras_snirh.csv", args.offline)
    daily_path = download(DAILY_URL, "albufeiras_snirh_diario.csv", args.offline)

    with meta_path.open(encoding="utf-8-sig", newline="") as fh:
        meta_rows = list(csv.DictReader(fh))
    meta = {}
    for row in meta_rows:
        code = (row.get("coluna") or "").strip()
        if not code:
            continue
        meta[code] = {
            "code": code,
            "snirh_code": (row.get("codigo_snirh") or "").strip(),
            "name": (row.get("nome") or "").strip(),
            "basin": (row.get("bacia") or "").strip(),
            "capacity_hm3": num(row.get("capacidade_hm3")),
            "max_recorded_hm3": num(row.get("maximo_registado_hm3")),
            "max_recorded_date": (row.get("data_maximo") or "").strip(),
            "reference_hm3": num(row.get("referencia_hm3")),
            "reference": (row.get("referencia") or "").strip(),
            "start": (row.get("inicio_serie") or "").strip(),
            "last": (row.get("ultimo_dia") or "").strip(),
            "frequency": (row.get("frequencia") or "").strip(),
            "lat": num(row.get("latitude")),
            "lon": num(row.get("longitude")),
            "energy": (row.get("energia") or "").strip().lower() == "sim",
            "use": (row.get("uso") or "").strip(),
        }

    series: dict[str, list[list]] = {code: [] for code in meta}
    with daily_path.open(encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            date = (row.get("data") or "").strip()
            if not date:
                continue
            for code in meta:
                v = num(row.get(code))
                if v is not None:
                    series[code].append([date, v])

    # --- ligação às barragens/albufeiras OSM -----------------------------
    dams = [p for p in feature_points(config.DATA_DIR / "dams_pt.geojson")
            if p.get("country") == "PT"]

    # Para as albufeiras, não há Point; usa-se o centróide dos vértices.
    res_points = []
    rpath = config.DATA_DIR / "reservoirs_pt.geojson"
    if rpath.exists():
        with rpath.open(encoding="utf-8") as fh:
            for f in json.load(fh).get("features", []):
                p = f.get("properties") or {}
                geom = f.get("geometry") or {}
                coords = geom.get("coordinates")
                if not coords:
                    continue
                flat = []

                def walk(a):
                    if isinstance(a, list) and a and isinstance(a[0], (int, float)):
                        flat.append(a)
                    elif isinstance(a, list):
                        for x in a:
                            walk(x)

                walk(coords)
                if flat:
                    lon = sum(x[0] for x in flat) / len(flat)
                    lat = sum(x[1] for x in flat) / len(flat)
                    res_points.append({**p, "_lat": lat, "_lon": lon})

    by_dam: dict[str, str] = {}
    by_reservoir: dict[str, str] = {}
    unmatched = []
    for code, m in meta.items():
        dam_id, reservoir_id = match_snirh(m, dams, res_points)
        if dam_id:
            by_dam[dam_id] = code
        if reservoir_id:
            by_reservoir[reservoir_id] = code
        if not dam_id and not reservoir_id:
            unmatched.append((code, m["name"]))

    # --- escrever --------------------------------------------------------
    out_dir = config.DATA_DIR / "snirh"
    out_dir.mkdir(parents=True, exist_ok=True)
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")

    index = {"updated_at": now, "reservoirs": {c: meta[c] for c in meta}}
    (config.DATA_DIR / "snirh" / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    total_points = 0
    for code, m in meta.items():
        payload = {**m, "series": series[code]}
        total_points += len(series[code])
        (out_dir / f"{code}.json").write_text(
            json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8")

    mapping = {"updated_at": now, "dams": by_dam, "reservoirs": by_reservoir}
    (config.DATA_DIR / "snirh_map.json").write_text(
        json.dumps(mapping, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Atualiza o manifest para o site detetar a novidade.
    mp = config.DATA_DIR / "manifest.json"
    if mp.exists():
        manifest = json.loads(mp.read_text(encoding="utf-8"))
        manifest["snirh_updated_at"] = now
        manifest["snirh_count"] = len(meta)
        mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    log(f"[snirh] {len(meta)} albufeiras, {total_points} pontos diários")
    log(f"[snirh] ligadas: {len(by_dam)} barragens, {len(by_reservoir)} albufeiras; "
        f"sem ligação: {len(unmatched)}")
    for code, name in unmatched[:20]:
        log(f"[snirh]   sem ligação: {code} ({name})")
    log(f"[snirh] dados em {out_dir} e data/snirh_map.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
