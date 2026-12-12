#!/usr/bin/env python3
"""Fotografias de barragens no Wikimedia Commons.

Para cada barragem com nome/coordenadas:
  - geosearch (2 km, namespace 6);
  - P18 do Wikidata (se existir);
  - membros da categoria P373 do Wikidata (se existir);
  - imageinfo + extmetadata (autor, licença, miniatura 640 px).

Só entram imagens com licença livre (CC0/domínio público/CC BY/CC BY-SA, sem
NC/ND). As imagens não são copiadas: a ficha usa a miniatura do Commons.

Saídas:
  data/commons_index.json
  data/commons_meta.json
"""
from __future__ import annotations

import argparse
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
API = "https://commons.wikimedia.org/w/api.php"
WIKIDATA = "https://www.wikidata.org/w/api.php"
UA = "barragens-dados/1.0 (+https://github.com/bquelhas/barragens)"

HTML_TAG = re.compile(r"<[^>]+>")
BUCKETS = 16
BAD_LICENSE = re.compile(r"\b(nc|nd)\b|non[- ]commercial|no[- ]deriv|fair use|all rights reserved", re.I)
FREE_LICENSE = re.compile(r"cc0|public domain|cc[ -]?by(?:[ -]?sa)?|creative commons attribution", re.I)


def load_json(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def get_json(url: str, params: dict, cache: Path | None = None) -> dict:
    if cache and cache.exists():
        try:
            return json.loads(cache.read_text(encoding="utf-8"))
        except ValueError:
            pass
    q = urllib.parse.urlencode(params, doseq=True)
    req = urllib.request.Request(f"{url}?{q}", headers={"User-Agent": UA})
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read())
            if cache:
                cache.parent.mkdir(parents=True, exist_ok=True)
                cache.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            return data
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError) as exc:
            last = exc
            time.sleep(min(20, 2 ** attempt))
    print("  ! API:", last, flush=True)
    return {}


def is_free(short: str, usage: str = "") -> bool:
    text = f"{short} {usage}".strip()
    if not text:
        return False
    if BAD_LICENSE.search(text):
        return False
    return bool(FREE_LICENSE.search(text))


def clean(value: str) -> str:
    return HTML_TAG.sub("", str(value or "")).strip()


def meta_value(ext: dict, key: str) -> str:
    value = (ext.get(key) or {}).get("value")
    if isinstance(value, dict):
        value = value.get("text") or value.get("value")
    return clean(value or "")


def image_info(titles: list[str], cache_dir: Path) -> list[dict]:
    rows = []
    for start in range(0, len(titles), 40):
        chunk = titles[start:start + 40]
        params = {
            "action": "query", "format": "json", "prop": "imageinfo",
            "titles": "|".join(chunk), "iiprop": "url|extmetadata|mime|size",
            "iiurlwidth": "640",
        }
        key = "info_" + str(abs(hash("|".join(chunk)))) + ".json"
        data = get_json(API, params, cache_dir / key)
        pages = (data.get("query") or {}).get("pages") or {}
        for page in pages.values():
            info = (page.get("imageinfo") or [{}])[0]
            ext = info.get("extmetadata") or {}
            mime = str(info.get("mime") or "")
            if not mime.startswith("image/") or mime == "image/svg+xml":
                continue
            short = meta_value(ext, "LicenseShortName")
            usage = meta_value(ext, "UsageTerms")
            if not is_free(short, usage):
                continue
            thumb = info.get("thumburl") or info.get("url")
            if not thumb:
                continue
            rows.append({
                "title": page.get("title", "").removeprefix("File:"),
                "page": info.get("descriptionurl") or "",
                "thumb": thumb,
                "url": info.get("url") or "",
                "author": meta_value(ext, "Artist") or meta_value(ext, "Credit") or "Wikimedia Commons",
                "license": short or usage or "Licença livre",
                "license_url": meta_value(ext, "LicenseUrl"),
                "width": info.get("width"),
                "height": info.get("height"),
            })
    # dedup por título, preservando a ordem
    seen = set()
    out = []
    for row in rows:
        if row["title"] in seen:
            continue
        seen.add(row["title"])
        out.append(row)
    return out


def wikidata_files(qid: str, cache_dir: Path) -> tuple[list[str], str | None]:
    if not qid:
        return [], None
    data = get_json(WIKIDATA, {
        "action": "wbgetentities", "format": "json", "ids": qid, "props": "claims",
    }, cache_dir / f"wd_{qid}.json")
    ent = ((data.get("entities") or {}).get(qid) or {})
    claims = ent.get("claims") or {}
    files, category = [], None
    for claim in claims.get("P18", []):
        val = (((claim.get("mainsnak") or {}).get("datavalue") or {}).get("value"))
        if isinstance(val, str):
            files.append("File:" + val)
    for claim in claims.get("P373", []):
        val = (((claim.get("mainsnak") or {}).get("datavalue") or {}).get("value"))
        if isinstance(val, str):
            category = val
            break
    return files, category


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--sleep", type=float, default=0.12)
    ap.add_argument("--max-per-dam", type=int, default=16)
    ap.add_argument("--cache", default=os.environ.get("COMMONS_CACHE", "/tmp/opencode/commons_cache"))
    ap.add_argument("--out", default=str(DATA / "commons_index.json"))
    args = ap.parse_args()

    dams = load_json(DATA / "dams_pt.geojson", {"features": []})["features"]
    cache_dir = Path(args.cache)
    index: dict[str, list] = {}
    total = 0
    with_photos = 0
    started = time.time()

    for i, feat in enumerate(dams, 1):
        p = feat.get("properties") or {}
        name = p.get("name") or p.get("name_pt") or p.get("osrm_name")
        coords = (feat.get("geometry") or {}).get("coordinates") or []
        if not name or len(coords) < 2:
            continue
        dam_id = p.get("dam_id")
        lon, lat = float(coords[0]), float(coords[1])
        # P18 e categoria do Wikidata primeiro: são as imagens realmente ligadas
        # à barragem. O geosearch entra depois e pode acrescentar fotos próximas.
        wd_files, category = wikidata_files(p.get("wikidata") or "", cache_dir)
        titles: list[str] = list(wd_files)
        if category:
            cat = get_json(API, {
                "action": "query", "format": "json", "list": "categorymembers",
                "cmtitle": f"Category:{category}", "cmtype": "file", "cmlimit": "50",
            }, cache_dir / f"cat_{dam_id.replace('/', '_')}.json")
            for item in ((cat.get("query") or {}).get("categorymembers") or []):
                titles.append(item.get("title", ""))
        geo = get_json(API, {
            "action": "query", "format": "json", "list": "geosearch",
            "gscoord": f"{lat}|{lon}", "gsradius": "2000", "gsnamespace": "6", "gslimit": "50",
        }, cache_dir / f"geo_{dam_id.replace('/', '_')}.json")
        for item in ((geo.get("query") or {}).get("geosearch") or []):
            titles.append(item.get("title", ""))
        titles = list(dict.fromkeys(t for t in titles if t.startswith("File:")))

        rows = image_info(titles, cache_dir) if titles else []
        rows = rows[:args.max_per_dam]
        if rows:
            index[dam_id] = rows
            with_photos += 1
            total += len(rows)
        if i % 20 == 0:
            print(f"[{i}/{len(dams)}] {with_photos} barragens, {total} fotos", flush=True)
        if args.limit and i >= args.limit:
            break
        time.sleep(args.sleep)

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    payload_text = json.dumps(index, ensure_ascii=False, separators=(",", ":"))
    size = len(payload_text.encode("utf-8"))
    meta = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": API,
        "attribution": "Wikimedia Commons — autores e licenças indicados em cada imagem",
        "dams_with_photos": with_photos,
        "photos_total": total,
        "max_per_dam": args.max_per_dam,
        "index_bytes": size,
        "index_mode": "single" if size <= 1_000_000 else "buckets",
        "elapsed_s": round(time.time() - started, 1),
    }
    if size <= 1_000_000:
        out.write_text(payload_text, encoding="utf-8")
        meta["index_file"] = out.name
        old = DATA / "commons"
        if old.exists():
            for p in old.glob("*.json"):
                p.unlink()
    else:
        bucket_dir = DATA / "commons"
        bucket_dir.mkdir(parents=True, exist_ok=True)
        by_bucket: dict[int, dict[str, list]] = {}
        for dam_id, rows in index.items():
            b = zlib.crc32(dam_id.encode("utf-8")) % BUCKETS
            by_bucket.setdefault(b, {})[dam_id] = rows
        manifest = {"generated_at": meta["generated_at"], "buckets": {}, "total": with_photos}
        for b in range(BUCKETS):
            part = by_bucket.get(b, {})
            (bucket_dir / f"{b:02d}.json").write_text(
                json.dumps(part, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            manifest["buckets"][str(b)] = len(part)
        (bucket_dir / "index.json").write_text(json.dumps(manifest, ensure_ascii=True, indent=1),
                                               encoding="utf-8")
        meta["index_file"] = "commons/index.json"
        if out.exists():
            out.unlink()
    (DATA / "commons_meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1),
                                           encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
