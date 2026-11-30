"""
Recalcula o `uso` das barragens a partir das tags já presentes nos GeoJSON.

O `associate` antigo comparava `usage`/`reservoir_type` com valores exatos e
perdia valores compostos (`irrigation;drinking_water`, `power;navigation`, …).
Aqui aplica-se a mesma regra nova, sem correr o pipeline:

  - categorias da albufeira (`usage`, `purpose`, `reservoir_type`, separados
    por `;`/`,`);
  - `plant_ids` presentes => hidroelétrica;
  - uma categoria => esse uso; várias => `misto`; nenhuma => mantém o uso
    atual (ou `desconhecido`, se não houver).

Atualiza `dams_*.geojson` e o `uso` dos contornos (`dam_geoms_*.geojson`).
Ensaio por omissão; `--apply` escreve.

Uso:
    python scripts/fix_uso.py
    python scripts/fix_uso.py --apply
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


def categories(tags: dict) -> set[str]:
    values: set[str] = set()
    for key in ("usage", "purpose", "reservoir_type"):
        raw = tags.get(key) or ""
        values.update(v.strip().lower() for v in re.split(r"[;,]", raw) if v.strip())
    cats: set[str] = set()
    if values & {"hydro", "power", "hydropower", "hydroelectric",
                 "hydroelectricity", "electricity"}:
        cats.add("hidroelétrica")
    if values & {"irrigation", "irrigacao", "regadio"}:
        cats.add("regadio")
    if values & {"water_supply", "drinking_water", "water", "abastecimento",
                 "urban", "municipal"}:
        cats.add("abastecimento")
    return cats


def final_uso(cats: set[str], plant_ids: list, current: str | None) -> str:
    if plant_ids:
        cats = set(cats) | {"hidroelétrica"}
    if len(cats) > 1:
        return "misto"
    if len(cats) == 1:
        return next(iter(cats))
    return current or "desconhecido"


def main() -> int:
    ap = argparse.ArgumentParser(description="Recalcula o uso das barragens.")
    ap.add_argument("--apply", action="store_true", help="escreve os ficheiros")
    args = ap.parse_args()

    # reservoir_id -> tags relevantes
    reservoirs: dict[str, dict] = {}
    for path in sorted(config.DATA_DIR.glob("reservoirs_*.geojson")):
        for f in load(path):
            p = f.get("properties") or {}
            rid = p.get("reservoir_id")
            if rid:
                reservoirs[rid] = p

    new_uso: dict[str, str] = {}
    changed = 0
    for path in sorted(config.DATA_DIR.glob("dams_*.geojson")):
        features = load(path)
        n = 0
        for f in features:
            p = f.get("properties") or {}
            did = p.get("dam_id")
            if not did:
                continue
            r = reservoirs.get(p.get("reservoir_id")) or {}
            cats = categories(r)
            plant_ids = p.get("plant_ids") or []
            if isinstance(plant_ids, str):
                try:
                    plant_ids = json.loads(plant_ids)
                except Exception:  # noqa: BLE001
                    plant_ids = []
            uso = final_uso(cats, plant_ids, p.get("uso"))
            if uso != p.get("uso"):
                p["uso"] = uso
                n += 1
            # Refaz a proveniência para refletir a regra nova.
            fontes = []
            if cats:
                fontes.append("albufeira (tags de uso)")
            if plant_ids:
                fontes.append(f"central associada ({len(plant_ids)})")
            p["uso_fonte"] = "; ".join(fontes) if fontes else "sem tags de uso"
            new_uso[did] = uso
        if n:
            changed += n
            print(f"[uso] {path.name}: {n} usos alterados")
            if args.apply:
                save(path, features)

    for path in sorted(config.DATA_DIR.glob("dam_geoms_*.geojson")):
        features = load(path)
        n = 0
        for f in features:
            p = f.get("properties") or {}
            uso = new_uso.get(p.get("dam_id"))
            if uso and uso != p.get("uso"):
                p["uso"] = uso
                n += 1
        if n:
            changed += n
            print(f"[uso] {path.name}: {n} contornos atualizados")
            if args.apply:
                save(path, features)

    if not args.apply:
        print(f"[uso] {changed} alterações (ensaio). Usa --apply.")
        return 0
    print(f"[uso] concluído: {changed} alterações")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
