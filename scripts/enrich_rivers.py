"""
Preenche `river` nas barragens a partir do extract PBF, sem re-extrair tudo.

O `associate` do pipeline já faz isto. Este script serve para atualizar os
dados já escritos (ou um país cujo PBF ainda não foi reprocessado) sem correr
todas as camadas: percorre o `.pbf`, guarda apenas o rio nomeado mais próximo de
cada barragem e escreve `river` em `data/dams_*.geojson`.

Uso:
    python scripts/enrich_rivers.py --countries PT
    python scripts/enrich_rivers.py --countries ES --apply
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402
import geo  # noqa: E402
import build_data_pbf  # noqa: E402
from shapely.geometry import LineString, Point  # noqa: E402
from shapely.strtree import STRtree  # noqa: E402

import osmium  # noqa: E402


class RiverHandler(osmium.SimpleHandler):
    def __init__(self, points_m):
        super().__init__()
        self.points_m = points_m
        self.tree = STRtree(points_m) if points_m else None
        self.best: dict[int, tuple[float, int, str]] = {}

    def way(self, w):
        t = w.tags
        if t.get("waterway") not in ("river", "stream") or not t.get("name"):
            return
        coords = [(nd.lon, nd.lat) for nd in w.nodes if nd.location.valid()]
        if len(coords) < 2:
            return
        gm = geo.to_metric(LineString(coords))
        for idx in self.tree.query(gm.buffer(config.RIVER_NEAR_M)):
            dist = self.points_m[idx].distance(gm)
            if dist > config.RIVER_NEAR_M:
                continue
            rank = 0 if t.get("waterway") == "river" else 1
            key = (dist, rank, t.get("name"))
            cur = self.best.get(idx)
            if cur is None or key < cur:
                self.best[idx] = key


def load_dams(country: str):
    features = []
    for path in sorted(config.DATA_DIR.glob("dams_*.geojson")):
        with path.open(encoding="utf-8") as fh:
            fc = json.load(fh)
        for f in fc.get("features", []):
            p = f.get("properties") or {}
            if p.get("country") == country:
                features.append(f)
    return features


def main() -> int:
    ap = argparse.ArgumentParser(description="Preenche o rio das barragens via PBF.")
    ap.add_argument("--countries", default="PT")
    ap.add_argument("--apply", action="store_true", help="escreve os GeoJSON")
    args = ap.parse_args()

    countries = [c.strip().upper() for c in args.countries.split(",") if c.strip()]
    for cc in countries:
        if cc not in build_data_pbf.PBF_URLS:
            raise SystemExit(f"País inválido: {cc}")
        pbf = build_data_pbf.ensure_pbf(cc)
        dams = load_dams(cc)
        points_m = []
        rows = []
        for f in dams:
            p = f.get("properties") or {}
            geom = f.get("geometry") or {}
            coords = geom.get("coordinates")
            if geom.get("type") != "Point" or not coords or not p.get("dam_id"):
                continue
            pt = geo.to_metric(Point(*coords))
            rows.append((f, len(points_m)))
            points_m.append(pt)

        if not points_m:
            print(f"[rio] {cc}: sem barragens com geometria Point")
            continue

        handler = RiverHandler(points_m)
        print(f"[rio] {cc}: a processar {pbf.name} para {len(points_m)} barragens...")
        handler.apply_file(str(pbf), locations=True,
                           idx=os.environ.get("OSM_IDX", "flex_mem"))
        found = len(handler.best)
        print(f"[rio] {cc}: {found}/{len(points_m)} barragens com rio")
        if not args.apply:
            continue

        # `load_dams` não guarda o ficheiro; agrupa-se por `dam_id` e reescreve-se
        # cada ficheiro inteiro.
        updated: dict[str, str] = {}
        for f, idx in rows:
            best = handler.best.get(idx)
            if best:
                updated[f["properties"]["dam_id"]] = best[2]
        for path in sorted(config.DATA_DIR.glob("dams_*.geojson")):
            with path.open(encoding="utf-8") as fh:
                fc = json.load(fh)
            n = 0
            for f in fc.get("features", []):
                p = f.get("properties") or {}
                name = updated.get(p.get("dam_id"))
                if name and not p.get("river"):
                    p["river"] = name
                    n += 1
            if n:
                path.write_text(
                    json.dumps(fc, ensure_ascii=False, separators=(",", ":")),
                    encoding="utf-8")
                print(f"[rio] {path.name}: {n} rios escritos")

    if args.apply:
        manifest_path = config.DATA_DIR / "manifest.json"
        if manifest_path.exists():
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            now = datetime.now(timezone.utc).isoformat(timespec="seconds")
            manifest["river_updated_at"] = now
            # O site só compara estes campos; atualizar `generated_at` faz
            # recarregar os separadores abertos.
            manifest["generated_at"] = now
            manifest_path.write_text(
                json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
