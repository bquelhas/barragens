"""
Trata nomes genéricos ("Presa", "Azud", "Compuerta no3", …) como sem nome.

O `build_data.filter_dams`/`write_dams` já faz isto nas próximas extrações; este
script aplica a regra aos GeoJSON já escritos. O nome original fica em
`osm_name` (camada `dams`) para não se perder o valor do OSM.

Ensaio por omissão; `--apply` escreve. Não muda contagens.

Uso:
    python scripts/fix_generic_names.py
    python scripts/fix_generic_names.py --apply
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402
import reservoir_links  # noqa: E402


def is_generic(name: str | None) -> bool:
    if not name:
        return False  # já está sem nome; nada a fazer
    key = reservoir_links.name_key(name)
    if not key:
        return True
    if key in config.GENERIC_DAM_NAMES:
        return True
    if re.match(r"^compuerta\s+(?:no|n[º°.]?\s*)?\d+$", key):
        return True
    return key.startswith("muro de contencion ")


def load(path: Path):
    with path.open(encoding="utf-8") as fh:
        return json.load(fh).get("features", [])


def save(path: Path, features):
    path.write_text(
        json.dumps({"type": "FeatureCollection", "features": features},
                   ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser(description="Remove nomes genéricos de barragens.")
    ap.add_argument("--apply", action="store_true", help="escreve os ficheiros")
    args = ap.parse_args()

    changed = 0
    for path in sorted(config.DATA_DIR.glob("dams_*.geojson")):
        features = load(path)
        n = 0
        for f in features:
            p = f.get("properties") or {}
            name = p.get("name")
            if not is_generic(name):
                continue
            # Se houver um nome alternativo útil, promove-o; senão fica sem nome.
            useful = next((v for v in (p.get("name_pt"), p.get("name_es"))
                           if v and not is_generic(v)), None)
            p["osm_name"] = name
            p["name"] = useful
            p["name_pt"] = None if is_generic(p.get("name_pt")) else p.get("name_pt")
            p["name_es"] = None if is_generic(p.get("name_es")) else p.get("name_es")
            n += 1
        if n:
            changed += n
            print(f"[nomes] {path.name}: {n} nomes genéricos")
            if args.apply:
                save(path, features)

    for path in sorted(config.DATA_DIR.glob("dam_geoms_*.geojson")):
        features = load(path)
        n = 0
        for f in features:
            p = f.get("properties") or {}
            if is_generic(p.get("name")):
                p["name"] = None
                n += 1
        if n:
            changed += n
            print(f"[nomes] {path.name}: {n} contornos sem nome")
            if args.apply:
                save(path, features)

    if not args.apply:
        print(f"[nomes] {changed} nomes a tratar (ensaio). Usa --apply.")
        return 0
    print(f"[nomes] concluído: {changed} nomes tratados")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
