#!/usr/bin/env python3
"""Índice da Webfototeca da DGT (fotografia aérea 1940–2000).

Para cada barragem, consulta o WFS dos enquadramentos num bbox local (barragem
+ 1,5 km por omissão; a albufeira só com --reservoir-bbox) e guarda os metadados
das fotos. As imagens não são descarregadas nem republicadas: a ficha carrega-as
diretamente do serviço da DGT.

Saídas:
  data/fototeca_index.json          (se <= 1 MB)
  data/fototeca/index.json + N.json (se maior; 16 buckets por hash do dam_id)
  data/fototeca_meta.json           (contagens e décadas)

O WFS e a imagem estão documentados em docs/14-imagem-historica.md.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
WFS = "https://geo2.dgterritorio.gov.pt/geoserver/webfototeca/wfs"
TYPENAME = "dgt:Enquadramento_fotos_v2"
UA = "barragens-dados/1.0 (+https://github.com/bquelhas/barragens)"
BUCKETS = 16


def load_json(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def bbox_of_geometry(geom) -> tuple[float, float, float, float] | None:
    pts: list[tuple[float, float]] = []

    def walk(obj):
        if isinstance(obj, list) and len(obj) >= 2 and isinstance(obj[0], (int, float)):
            pts.append((float(obj[0]), float(obj[1])))
        elif isinstance(obj, list):
            for item in obj:
                walk(item)

    walk((geom or {}).get("coordinates"))
    if not pts:
        return None
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def expand_bbox(bb, km: float):
    minx, miny, maxx, maxy = bb
    lat = (miny + maxy) / 2
    dy = km / 111.0
    dx = km / (111.0 * max(0.2, math.cos(math.radians(lat))))
    return minx - dx, miny - dy, maxx + dx, maxy + dy


def wfs_query(bbox, cache_dir: Path, key: str, sleep_s: float) -> list[dict]:
    cache = cache_dir / f"{key}.json"
    if cache.exists():
        try:
            return json.loads(cache.read_text(encoding="utf-8"))
        except ValueError:
            pass

    cql = (f"BBOX(the_geom,{bbox[0]:.6f},{bbox[1]:.6f},"
           f"{bbox[2]:.6f},{bbox[3]:.6f},'EPSG:4326')")
    query = urllib.parse.urlencode({
        "service": "WFS",
        "version": "1.1.0",
        "request": "GetFeature",
        "typename": TYPENAME,
        "outputFormat": "application/json",
        "srsname": "EPSG:4326",
        "CQL_FILTER": cql,
    })
    url = f"{WFS}?{query}"
    last = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=90) as resp:
                body = resp.read()
            data = json.loads(body)
            feats = data.get("features", []) if isinstance(data, dict) else []
            cache.parent.mkdir(parents=True, exist_ok=True)
            cache.write_text(json.dumps(feats, ensure_ascii=False, separators=(",", ":")),
                             encoding="utf-8")
            time.sleep(sleep_s)
            return feats
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError) as exc:
            last = exc
            time.sleep(min(30, 2 ** attempt))
    print(f"  ! falha WFS {key}: {last}", flush=True)
    return []


def normalize_feature(feat: dict) -> dict | None:
    p = feat.get("properties") or {}
    rolo = str(p.get("NUMROLO") or "").strip()
    foto = str(p.get("NUMFOTO") or "").strip()
    if not rolo or not foto:
        return None
    data = str(p.get("DATAFOTO") or "").strip()
    ano = None
    if len(data) >= 4 and data[:4].isdigit():
        ano = int(data[:4])
    geom = feat.get("geometry") or {}
    ring = []
    for part in geom.get("coordinates") or []:
        if isinstance(part, list) and part and isinstance(part[0], list):
            ring = [[round(float(c[0]), 6), round(float(c[1]), 6)] for c in part]
            break
    if len(ring) > 1 and ring[0] == ring[-1]:
        ring.pop()
    return {
        "rolo": rolo,
        "fiada": str(p.get("NUMFIADA") or "").strip() or None,
        "foto": foto,
        "data": data or None,
        "ano": ano,
        "escala": str(p.get("ESCALA") or "").strip() or None,
        "suporte": str(p.get("SUPORTEORI") or "").strip() or None,
        "trabalho": str(p.get("NOMETRAB") or "").strip() or None,
        "footprint": ring or None,
    }


def bucket_of(dam_id: str) -> int:
    return zlib.crc32(dam_id.encode("utf-8")) % BUCKETS


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--bbox-km", type=float, default=1.5)
    ap.add_argument("--reservoir-bbox", action="store_true",
                    help="usar o bbox da albufeira quando maior (índice muito maior)")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--sleep", type=float, default=0.12)
    ap.add_argument("--cache", default=os.environ.get("FOTOTECA_CACHE", "/tmp/opencode/fototeca_cache"))
    ap.add_argument("--out", default=str(DATA / "fototeca_index.json"))
    args = ap.parse_args()

    cache_dir = Path(args.cache)
    dams = load_json(DATA / "dams_pt.geojson", {"features": []})["features"]
    reservoirs = load_json(DATA / "reservoirs_pt.geojson", {"features": []})["features"]
    res_by_dam: dict[str, list] = {}
    for r in reservoirs:
        did = (r.get("properties") or {}).get("dam_id")
        if did:
            res_by_dam.setdefault(did, []).append(r)

    index: dict[str, list] = {}
    with_photos = 0
    total = 0
    decades: dict[str, int] = {}
    started = time.time()

    for i, feat in enumerate(dams, 1):
        props = feat.get("properties") or {}
        dam_id = props.get("dam_id")
        if not dam_id:
            continue
        coords = (feat.get("geometry") or {}).get("coordinates") or []
        if len(coords) < 2:
            continue
        lon, lat = float(coords[0]), float(coords[1])
        bb = (lon, lat, lon, lat)
        if args.reservoir_bbox:
            boxes = [bbox_of_geometry((r.get("geometry") or {})) for r in res_by_dam.get(dam_id, [])]
            boxes = [b for b in boxes if b]
            if boxes:
                bb = (min(b[0] for b in boxes), min(b[1] for b in boxes),
                      max(b[2] for b in boxes), max(b[3] for b in boxes))
        bb = expand_bbox(bb, args.bbox_km)
        key = f"{dam_id.replace('/', '_')}_{bb[0]:.3f}_{bb[1]:.3f}_{bb[2]:.3f}_{bb[3]:.3f}"
        feats = wfs_query(bb, cache_dir, key, args.sleep)

        seen = set()
        rows = []
        for f in feats:
            row = normalize_feature(f)
            if not row:
                continue
            sig = (row["rolo"], row["fiada"], row["foto"])
            if sig in seen:
                continue
            seen.add(sig)
            rows.append(row)
        rows.sort(key=lambda r: (r["data"] or "", r["rolo"], r["foto"]))
        if rows:
            index[dam_id] = rows
            with_photos += 1
            total += len(rows)
            for r in rows:
                if r["ano"]:
                    decades[f"{(r['ano'] // 10) * 10}s"] = decades.get(f"{(r['ano'] // 10) * 10}s", 0) + 1
        if i % 25 == 0:
            print(f"[{i}/{len(dams)}] {with_photos} barragens com fotos, {total} fotos", flush=True)
        if args.limit and i >= args.limit:
            break

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(index, ensure_ascii=False, separators=(",", ":"))
    size = len(payload.encode("utf-8"))
    meta = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": WFS,
        "bbox_km": args.bbox_km,
        "reservoir_bbox": args.reservoir_bbox,
        "dams_total": len(dams),
        "dams_with_photos": with_photos,
        "photos_total": total,
        "decades": dict(sorted(decades.items())),
        "index_bytes": size,
        "index_mode": "single" if size <= 1_000_000 else "buckets",
        "elapsed_s": round(time.time() - started, 1),
    }

    if size <= 1_000_000:
        out.write_text(payload, encoding="utf-8")
        meta["index_file"] = out.name
        # limpa buckets antigos para não haver duas verdades
        old = DATA / "fototeca"
        if old.exists():
            for p in old.glob("*.json"):
                p.unlink()
    else:
        bucket_dir = DATA / "fototeca"
        bucket_dir.mkdir(parents=True, exist_ok=True)
        by_bucket: dict[int, dict[str, list]] = {}
        for dam_id, rows in index.items():
            by_bucket.setdefault(bucket_of(dam_id), {})[dam_id] = rows
        manifest = {"generated_at": meta["generated_at"], "buckets": {}, "total": with_photos}
        for b in range(BUCKETS):
            part = by_bucket.get(b, {})
            (bucket_dir / f"{b:02d}.json").write_text(
                json.dumps(part, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            manifest["buckets"][str(b)] = len(part)
        (bucket_dir / "index.json").write_text(json.dumps(manifest, ensure_ascii=True, indent=1),
                                               encoding="utf-8")
        meta["index_file"] = "fototeca/index.json"
        if out.exists():
            out.unlink()

    (DATA / "fototeca_meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1),
                                            encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False, indent=1))
    print(f"Índice: {meta['index_mode']} ({size/1024:.0f} KB)")


if __name__ == "__main__":
    main()
