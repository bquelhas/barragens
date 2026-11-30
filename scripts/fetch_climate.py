"""
Série climática histórica para as albufeiras com dados SNIRH.

Usa a API pública da NASA POWER (MERRA-2, sem chave) para obter precipitação
diária e temperatura média desde 2001, agregadas por mês:

    data/climate/index.json
    data/climate/<codigo_snirh>.json

Uso:
    python scripts/fetch_climate.py
    python scripts/fetch_climate.py --offline
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timezone
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402

API = "https://power.larc.nasa.gov/api/temporal/daily/point"
CACHE = Path(os.environ.get("CLIMATE_CACHE", "/tmp/opencode/climate-cache"))
START = "20010101"
PAUSE = 0.25


def log(msg: str):
    print(msg, flush=True)


def fetch_point(meta: dict, offline: bool) -> dict | None:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / f"{meta['code']}.json"
    if path.exists() and path.stat().st_size > 100:
        return json.loads(path.read_text(encoding="utf-8"))
    if offline:
        return None

    params = {
        "parameters": "PRECTOTCORR,T2M",
        "community": "AG",
        "longitude": f"{meta['lon']:.5f}",
        "latitude": f"{meta['lat']:.5f}",
        "start": START,
        "end": date.today().strftime("%Y%m%d"),
        "format": "JSON",
    }
    url = f"{API}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"User-Agent": config.USER_AGENT})
    for attempt in range(1, 4):
        try:
            time.sleep(PAUSE)
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            return data
        except Exception as exc:  # noqa: BLE001
            log(f"[clima] {meta['code']} falhou (tentativa {attempt}): {exc}")
            time.sleep(5 * attempt)
    return None


def monthly(power: dict) -> list[list]:
    params = ((power.get("properties") or {}).get("parameter") or {})
    precip = params.get("PRECTOTCORR") or {}
    temp = params.get("T2M") or {}
    buckets: dict[str, list] = {}
    for day in sorted(set(precip) | set(temp)):
        key = f"{day[:4]}-{day[4:6]}"
        b = buckets.setdefault(key, [0.0, 0.0, 0])
        p = precip.get(day)
        t = temp.get(day)
        if p not in (None, -999) and p != -999.0:
            b[0] += float(p)
        if t not in (None, -999) and t != -999.0:
            b[1] += float(t)
            b[2] += 1
    out = []
    for key in sorted(buckets):
        p, tsum, n = buckets[key]
        out.append([key, round(p, 1), round(tsum / n, 2) if n else None])
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description="Série climática das albufeiras SNIRH.")
    ap.add_argument("--offline", action="store_true")
    args = ap.parse_args()

    index = json.loads((config.DATA_DIR / "snirh" / "index.json").read_text(encoding="utf-8"))
    points = []
    for code, meta in index.get("reservoirs", {}).items():
        if meta.get("lat") is not None and meta.get("lon") is not None:
            points.append({**meta, "code": code})
    if not points:
        raise SystemExit("[clima] sem albufeiras com coordenadas no índice SNIRH")

    out_dir = config.DATA_DIR / "climate"
    out_dir.mkdir(parents=True, exist_ok=True)
    written = 0
    for meta in points:
        data = fetch_point(meta, args.offline)
        if not data:
            continue
        series = monthly(data)
        if not series:
            continue
        payload = {
            "code": meta["code"],
            "name": meta.get("name"),
            "lat": meta.get("lat"),
            "lon": meta.get("lon"),
            "source": "NASA POWER (MERRA-2)",
            "monthly": series,
        }
        (out_dir / f"{meta['code']}.json").write_text(
            json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8")
        written += 1
        if written % 10 == 0:
            log(f"[clima] {written}/{len(points)}")

    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    (out_dir / "index.json").write_text(
        json.dumps({"updated_at": now, "count": written,
                    "source": "NASA POWER (MERRA-2)"}, ensure_ascii=False, indent=2),
        encoding="utf-8")
    mp = config.DATA_DIR / "manifest.json"
    if mp.exists():
        manifest = json.loads(mp.read_text(encoding="utf-8"))
        manifest["climate_updated_at"] = now
        manifest["climate_count"] = written
        mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    log(f"[clima] {written}/{len(points)} albufeiras -> {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
