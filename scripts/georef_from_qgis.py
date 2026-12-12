#!/usr/bin/env python3
"""Converte uma imagem georreferenciada no QGIS para WebP + cantos.

Aceita:
  --points  ficheiro .points do Georreferenciador do QGIS (mapX,mapY,pixelX,pixelY,...)
  --geotiff GeoTIFF já georreferenciado (requer rasterio)

O resultado entra em data/historico/<id>.webp e no data/historico/index.json.
A licença tem de permitir republicar; o script não decide isso por ti.

Exemplo:
  python scripts/georef_from_qgis.py --points alqueva.points --image alqueva.jpg \
    --id alqueva-1958 --dam-id relation/19463731 --title "Alqueva antes da barragem" \
    --data 1958 --fonte "Voo USAF 1958" --licenca "CC0" --credito "USGS" \
    --url-origem "https://earthexplorer.usgs.gov/"
"""
from __future__ import annotations

import argparse
import json
import math
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image
from pyproj import Transformer
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
INDEX = DATA / "historico" / "index.json"
PT_BBOX = (-9.7, 36.7, -6.0, 42.3)
MAX_PX = 2048


def parse_points(path: Path) -> tuple[np.ndarray, np.ndarray, str | None]:
    """Lê o .points do QGIS: mapX,mapY,pixelX,pixelY,enable,..."""
    rows, crs = [], None
    for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = line.strip()
        if not line:
            continue
        if line.lower().startswith("#crs:"):
            crs = line.split(":", 1)[1].strip()
            continue
        if line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split(",")]
        if len(parts) < 5:
            continue
        try:
            mapx, mapy, px, py = map(float, parts[:4])
            enabled = parts[4] not in ("0", "false", "False", "")
        except ValueError:
            continue
        if enabled:
            rows.append((px, py, mapx, mapy))
    if len(rows) < 3:
        raise SystemExit("O .points precisa de pelo menos 3 pontos de controlo ativos.")
    arr = np.array(rows, dtype=float)
    return arr[:, :2], arr[:, 2:], crs


def affine_from_gcps(pixels: np.ndarray, maps: np.ndarray) -> np.ndarray:
    """Ajusta [mapX,mapY] = A · [px,py,1] por mínimos quadrados."""
    design = np.column_stack([pixels, np.ones(len(pixels))])
    ax, *_ = np.linalg.lstsq(design, maps[:, 0], rcond=None)
    ay, *_ = np.linalg.lstsq(design, maps[:, 1], rcond=None)
    return np.vstack([ax, ay])  # 2x3


def apply_affine(a: np.ndarray, px: float, py: float) -> tuple[float, float]:
    x, y = a @ np.array([px, py, 1.0])
    return float(x), float(y)


def corners_for(a: np.ndarray, width: int, height: int) -> list[list[float]]:
    # topo-esquerda, topo-direita, baixo-direita, baixo-esquerda
    pts = [(0, 0), (width, 0), (width, height), (0, height)]
    return [[round(x, 6), round(y, 6)] for x, y in (apply_affine(a, px, py) for px, py in pts)]


def to_wgs84(corners: list[list[float]], src_crs: str | None) -> list[list[float]]:
    if not src_crs or re.search(r"4326", src_crs):
        return corners
    # #CRS pode vir como "EPSG:3763" ou "3763"
    code = src_crs.split(":")[-1]
    tr = Transformer.from_crs(f"EPSG:{code}", "EPSG:4326", always_xy=True)
    out = []
    for x, y in corners:
        lon, lat = tr.transform(x, y)
        out.append([round(lon, 6), round(lat, 6)])
    return out


def geotiff_corners(path: Path) -> tuple[list[list[float]], int, int, np.ndarray | None]:
    try:
        import rasterio  # type: ignore
    except ImportError:
        raise SystemExit("Para --geotiff instala rasterio: pip install rasterio")
    with rasterio.open(path) as ds:
        b = ds.bounds
        crs = ds.crs.to_string() if ds.crs else None
        corners = [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]]
        corners = to_wgs84(corners, crs)
        rgb = ds.read([1, 2, 3] if ds.count >= 3 else [1, 1, 1])
        rgb = np.transpose(rgb, (1, 2, 0)).astype("uint8")
        return corners, ds.width, ds.height, rgb


def validate(corners: list[list[float]], dam_coords: tuple[float, float] | None) -> None:
    for lon, lat in corners:
        if not (PT_BBOX[0] <= lon <= PT_BBOX[2] and PT_BBOX[1] <= lat <= PT_BBOX[3]):
            raise SystemExit(f"Canto fora de Portugal continental: {lon}, {lat}")
    if dam_coords:
        cx = sum(c[0] for c in corners) / 4
        cy = sum(c[1] for c in corners) / 4
        d = math.hypot((cx - dam_coords[0]) * 111 * math.cos(math.radians(cy)),
                       (cy - dam_coords[1]) * 111)
        if d > 30:
            raise SystemExit(f"Imagem a {d:.1f} km da barragem; confirma os pontos de controlo.")


def dam_coords(dam_id: str) -> tuple[float, float] | None:
    try:
        data = json.loads((DATA / "dams_pt.geojson").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    for f in data.get("features", []):
        if (f.get("properties") or {}).get("dam_id") == dam_id:
            c = (f.get("geometry") or {}).get("coordinates") or []
            if len(c) >= 2:
                return float(c[0]), float(c[1])
    return None


def main() -> None:
    ap = argparse.ArgumentParser()
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--points")
    src.add_argument("--geotiff")
    ap.add_argument("--image", help="imagem de origem (obrigatória com --points)")
    ap.add_argument("--id", required=True)
    ap.add_argument("--dam-id", required=True)
    ap.add_argument("--title", required=True)
    ap.add_argument("--data", default="")
    ap.add_argument("--fonte", default="")
    ap.add_argument("--licenca", required=True)
    ap.add_argument("--credito", default="")
    ap.add_argument("--url-origem", default="")
    ap.add_argument("--notas", default="")
    ap.add_argument("--max-px", type=int, default=MAX_PX)
    ap.add_argument("--index", default=str(INDEX))
    args = ap.parse_args()

    out_dir = DATA / "historico"
    out_dir.mkdir(parents=True, exist_ok=True)

    if args.points:
        if not args.image:
            raise SystemExit("--points exige --image")
        pixels, maps, crs = parse_points(Path(args.points))
        a = affine_from_gcps(pixels, maps)
        with Image.open(args.image) as im:
            rgb = im.convert("RGB")
            width, height = rgb.size
            corners = to_wgs84(corners_for(a, width, height), crs)
            rgb.thumbnail((args.max_px, args.max_px), Image.Resampling.LANCZOS)
            dest = out_dir / f"{args.id}.webp"
            rgb.save(dest, "WEBP", quality=82, method=6)
    else:
        corners, width, height, rgb = geotiff_corners(Path(args.geotiff))
        im = Image.fromarray(rgb)
        im.thumbnail((args.max_px, args.max_px), Image.Resampling.LANCZOS)
        dest = out_dir / f"{args.id}.webp"
        im.save(dest, "WEBP", quality=82, method=6)

    coords = dam_coords(args.dam_id)
    validate(corners, coords)

    idx_path = Path(args.index)
    try:
        index = json.loads(idx_path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        index = {"generated_at": None, "entries": []}
    entry = {
        "id": args.id,
        "dam_id": args.dam_id,
        "titulo": args.title,
        "data": args.data,
        "fonte": args.fonte,
        "licenca": args.licenca,
        "credito": args.credito,
        "url_origem": args.url_origem,
        "imagem": f"data/historico/{dest.name}",
        "cantos": corners,
        "notas": args.notas,
    }
    entries = [e for e in index.get("entries", []) if e.get("id") != args.id]
    entries.append(entry)
    entries.sort(key=lambda e: (e.get("data", ""), e.get("titulo", "")))
    index = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "entries": entries,
    }
    idx_path.parent.mkdir(parents=True, exist_ok=True)
    idx_path.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"OK {dest} ({dest.stat().st_size/1024:.0f} KB)")
    print("cantos:", corners)
    print(f"índice: {idx_path} ({len(entries)} entradas)")


if __name__ == "__main__":
    main()
