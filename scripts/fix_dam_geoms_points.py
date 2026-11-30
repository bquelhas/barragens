"""
Remove `Point` da camada `dam_geoms`.

Uma barragem mapeada apenas como nó não tem contorno. O `build_dams` antigo
podia escolher o nó como "melhor geometria" e escrever um `Point` numa camada
desenhada com `fill`/`line` (o MapLibre não desenha nada). Este script limpa os
dados já escritos; o pipeline novo (`write_dam_geoms`) já ignora esses casos.

Corre em ensaio por omissão; `--apply` escreve. Não altera a camada `dams`.

Uso:
    python scripts/fix_dam_geoms_points.py
    python scripts/fix_dam_geoms_points.py --apply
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


def load(path: Path):
    with path.open(encoding="utf-8") as fh:
        return json.load(fh).get("features", [])


def save(path: Path, features):
    path.write_text(
        json.dumps({"type": "FeatureCollection", "features": features},
                   ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser(description="Remove pontos da camada dam_geoms.")
    ap.add_argument("--apply", action="store_true", help="escreve os ficheiros")
    args = ap.parse_args()

    changed = 0
    for path in sorted(config.DATA_DIR.glob("dam_geoms_*.geojson")):
        features = load(path)
        kept = [f for f in features
                if (f.get("geometry") or {}).get("type") not in ("Point", "MultiPoint")]
        removed = len(features) - len(kept)
        if removed:
            changed += removed
            print(f"[dam_geoms] {path.name}: remover {removed} pontos de {len(features)}")
            if args.apply:
                save(path, kept)

    if not args.apply:
        print(f"[dam_geoms] {changed} pontos a remover (ensaio). Usa --apply.")
        return 0
    if not changed:
        print("[dam_geoms] nada a fazer.")
        return 0

    # Atualiza o manifest sem depender de shapely.
    manifest_path = config.DATA_DIR / "manifest.json"
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        files = sorted(p.name for p in config.DATA_DIR.glob("dam_geoms_*.geojson"))
        single = config.DATA_DIR / "dam_geoms.geojson"
        if single.exists():
            files = [single.name] + files
        total = 0
        for name in files:
            n = len(load(config.DATA_DIR / name))
            total += n
            m = re.match(r"^dam_geoms_([a-zA-Z]{2})\.geojson$", name)
            if m:
                cc = m.group(1).upper()
                manifest.setdefault("counts_by_country", {}).setdefault(cc, {})["dam_geoms"] = n
        manifest.setdefault("layers", {})["dam_geoms"] = files
        manifest.setdefault("counts", {})["dam_geoms"] = total
        manifest["total_features"] = sum(manifest["counts"].values())
        manifest_path.write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[manifest] dam_geoms={total}, total={manifest['total_features']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
