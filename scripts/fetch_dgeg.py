"""
Importa as centrais hidroelétricas licenciadas da DGEG (ArcGIS FeatureServer).

Fonte: https://servergeo.dgeg.gov.pt/arcgis/rest/services/Visualizadores/CH/FeatureServer
Dados: denominação, proprietário, tipo/subtipo, licenças, potência, concelho e
distrito. Gera `data/dgeg_plants.geojson` (polígonos) e atualiza o manifest.

Uso:
    python scripts/fetch_dgeg.py
    python scripts/fetch_dgeg.py --offline   # usa cache local
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402

BASE = ("https://servergeo.dgeg.gov.pt/arcgis/rest/services/"
        "Visualizadores/CH/FeatureServer/0/query")
CACHE = Path(os.environ.get("DGEG_CACHE", "/tmp/opencode/dgeg-cache"))
OUT = config.DATA_DIR / "dgeg_plants.geojson"


def log(msg: str):
    print(msg, flush=True)


def fetch(offline: bool) -> dict:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / "dgeg_ch.geojson"
    if path.exists() and path.stat().st_size > 1000:
        return json.loads(path.read_text(encoding="utf-8"))
    if offline:
        raise SystemExit(f"[dgeg] sem cache ({path})")
    params = {
        "where": "1=1",
        "outFields": "*",
        "outSR": "4326",
        "f": "geojson",
        "resultRecordCount": "2000",
    }
    url = f"{BASE}?{urllib.parse.urlencode(params)}"
    log(f"[dgeg] a descarregar {url}")
    req = urllib.request.Request(url, headers={"User-Agent": config.USER_AGENT})
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return data


def millis_to_date(value):
    if not value:
        return None
    try:
        return datetime.fromtimestamp(value / 1000, tz=timezone.utc).date().isoformat()
    except (ValueError, OSError):
        return None


def main() -> int:
    ap = argparse.ArgumentParser(description="Importa centrais hidroelétricas da DGEG.")
    ap.add_argument("--offline", action="store_true")
    args = ap.parse_args()

    data = fetch(args.offline)
    features = []
    for f in data.get("features", []):
        p = f.get("properties") or {}
        power_kw = p.get("potencia_geradorkw")
        props = {
            "name": p.get("nome"),
            "operator": p.get("proprietario"),
            "kind": p.get("tipo_instalacao"),
            "subtype": p.get("subtipo_instalacao"),
            "power_mw": round(power_kw / 1000, 3) if power_kw else None,
            "power_kva": p.get("potencia_instaladakva"),
            "license_production": p.get("lic_producao"),
            "license_production_date": millis_to_date(p.get("data_lic_producao")),
            "license_exploration": p.get("lic_exploracao"),
            "license_exploration_date": millis_to_date(p.get("data_exploracao")),
            "municipality": p.get("concelho"),
            "district": p.get("distrito"),
            "source": "DGEG",
            "country": "PT",
        }
        features.append({
            "type": "Feature",
            "geometry": f.get("geometry"),
            "properties": {k: v for k, v in props.items() if v not in ("", None)},
        })

    OUT.write_text(
        json.dumps({"type": "FeatureCollection", "features": features},
                   ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8")

    # manifest
    mp = config.DATA_DIR / "manifest.json"
    if mp.exists():
        manifest = json.loads(mp.read_text(encoding="utf-8"))
        manifest.setdefault("layers", {})["dgeg_plants"] = [OUT.name]
        manifest.setdefault("counts", {})["dgeg_plants"] = len(features)
        manifest["total_features"] = sum(manifest["counts"].values())
        manifest["dgeg_updated_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    log(f"[dgeg] {len(features)} centrais -> {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
