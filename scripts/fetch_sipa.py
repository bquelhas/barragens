"""
Liga o SIPA/DGPC às barragens do Notion.

O site antigo do SIPA está instável/sem API. Este script usa o espelho público
`monumentos.xyzbim.eu`, que publica os dados do SIPA em JSON:

    /data/sipa-temporal.json     lista de monumentos (nome, tipo, distrito,
                                 município, proteção, cronologia)
    /data/sipa-coords.json       coordenadas por id
    /data/sipa-detail-*.json     descrições, usos, autores, cronologia

O âmbito são as **50 barragens do Notion** (`data/sipa_scope.json`). Seleciona
monumentos por nome da barragem/albufeira ou por proximidade (≤ 5 km), descarrega
os detalhes dos distritos necessários e gera:

    data/sipa.json
    data/sipa_map.json
    data/sipa.geojson

Uso:
    python scripts/fetch_sipa.py
    python scripts/fetch_sipa.py --offline
"""

from __future__ import annotations

import argparse
import html
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402
import reservoir_links  # noqa: E402

BASE = "https://monumentos.xyzbim.eu"
DATA = BASE + "/data"
CACHE = Path(os.environ.get("SIPA_CACHE", "/tmp/opencode/sipa-cache"))
PAUSE = 0.25


def log(msg: str):
    print(msg, flush=True)


def get_json(path: str, offline: bool):
    CACHE.mkdir(parents=True, exist_ok=True)
    key = path.strip("/").replace("/", "_")
    local = CACHE / key
    if local.exists() and local.stat().st_size > 100:
        return json.loads(local.read_text(encoding="utf-8"))
    if offline:
        return None
    url = f"{DATA}/{path.lstrip('/')}"
    log(f"[sipa] a descarregar {url}")
    req = urllib.request.Request(url, headers={"User-Agent": config.USER_AGENT})
    time.sleep(PAUSE)
    with urllib.request.urlopen(req, timeout=120) as resp:
        text = resp.read().decode("utf-8", errors="replace")
    local.write_text(text, encoding="utf-8")
    return json.loads(text)


def norm(text: str | None) -> str:
    text = unicodedata.normalize("NFKD", text or "")
    text = "".join(c for c in text if not unicodedata.combining(c)).lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", text).split())


def slug(text: str) -> str:
    return norm(text).replace(" ", "-")


def clean(text: str | None) -> str:
    return re.sub(r"<[^>]+>", " ", html.unescape(text or "")).strip()


def distance_km(lat1, lon1, lat2, lon2) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0 * math.asin(min(1.0, math.sqrt(h)))


def detail_url(monument_id: int) -> str:
    return f"{BASE}/sipa-monument/?id={monument_id}"


def official_url(monument_id: int) -> str:
    return f"http://www.monumentos.gov.pt/Site/APP_PagesUser/SIPA.aspx?id={monument_id}"


def main() -> int:
    ap = argparse.ArgumentParser(description="Liga SIPA às barragens do Notion.")
    ap.add_argument("--offline", action="store_true")
    args = ap.parse_args()

    temporal = get_json("sipa-temporal.json", args.offline)
    coords = get_json("sipa-coords.json", args.offline)
    detail_index = get_json("sipa-detail-index.json", args.offline)
    scope = json.loads((config.DATA_DIR / "sipa_scope.json").read_text(encoding="utf-8"))
    if not temporal or not coords or not detail_index:
        raise SystemExit("[sipa] faltam ficheiros base (temporal/coords/detail-index)")

    dams = [d for d in scope.get("dams", []) if d.get("lat") is not None]
    tokens = {}
    for d in dams:
        for key in ("name", "reservoir_name", "notion_title"):
            k = reservoir_links.name_key(d.get(key))
            if k and len(k) >= 5:
                tokens.setdefault(k, []).append(d)

    selected: dict[int, dict] = {}
    for rec in temporal.get("monuments", []):
        mid = rec.get("id")
        if not mid:
            continue
        name = rec.get("n") or ""
        text = norm(name)
        c = coords.get(str(mid))
        matched = None
        match_type = None
        dist = None

        # 1) nome da barragem/albufeira
        for token, ds in tokens.items():
            if re.search(rf"(?<!\w){re.escape(token)}(?!\w)", text):
                if c:
                    d0 = min(ds, key=lambda d: distance_km(c[0], c[1], d["lat"], d["lon"]))
                    dist = distance_km(c[0], c[1], d0["lat"], d0["lon"])
                else:
                    d0 = ds[0]
                matched, match_type = d0, "nome"
                break

        # 2) proximidade (≤ 5 km) para registos sem nome correspondente
        if not matched and c:
            d0, dist = None, None
            for d in dams:
                dd = distance_km(c[0], c[1], d["lat"], d["lon"])
                if dd <= 5 and (dist is None or dd < dist):
                    d0, dist = d, dd
            if d0:
                matched, match_type = d0, "proximidade"

        if not matched:
            continue
        if dist is not None and dist > 30 and match_type == "nome":
            continue
        selected[mid] = {
            "id": mid,
            "name": name,
            "type": rec.get("t"),
            "district": rec.get("d"),
            "municipality": rec.get("m"),
            "protection": rec.get("p"),
            "start": rec.get("s"),
            "end": rec.get("e"),
            "lat": c[0] if c else None,
            "lon": c[1] if c else None,
            "dam_id": matched["dam_id"],
            "match": match_type,
            "distance_km": round(dist, 2) if dist is not None else None,
        }

    log(f"[sipa] {len(selected)} monumentos candidatos em {len(scope.get('dams', []))} barragens")

    # Detalhes só dos distritos necessários.
    districts = {r["district"] for r in selected.values() if r.get("district")}
    details: dict[str, dict] = {}
    for district in sorted(districts):
        info = detail_index.get(district)
        if not info:
            continue
        path = info["file"].replace("data/", "", 1)
        data = get_json(path, args.offline)
        if isinstance(data, dict):
            details.update(data)

    for mid, rec in selected.items():
        d = details.get(str(mid)) or {}
        rec["description"] = clean(d.get("desc"))
        rec["access"] = clean(d.get("access"))
        rec["original_use"] = clean(d.get("ou"))
        rec["current_use"] = clean(d.get("cu"))
        rec["period"] = clean(d.get("period"))
        rec["author_date"] = clean(d.get("authdate"))
        rec["bibliography"] = clean(d.get("bib"))
        rec["protection_detail"] = clean(d.get("prot"))
        rec["source"] = "SIPA / DGPC (espelho XYZ BIM)"
        rec["url"] = detail_url(mid)
        rec["official_url"] = official_url(mid)

    mapping: dict[str, list[int]] = {}
    for mid, rec in selected.items():
        mapping.setdefault(rec["dam_id"], []).append(mid)

    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    (config.DATA_DIR / "sipa.json").write_text(
        json.dumps({"updated_at": now, "records": selected}, ensure_ascii=False, indent=2),
        encoding="utf-8")
    (config.DATA_DIR / "sipa_map.json").write_text(
        json.dumps({"updated_at": now, "dams": mapping}, ensure_ascii=False, indent=2),
        encoding="utf-8")

    features = []
    for rec in selected.values():
        if rec.get("lat") is None or rec.get("lon") is None:
            continue
        features.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [rec["lon"], rec["lat"]]},
            "properties": {k: v for k, v in {
                "id": rec["id"], "name": rec["name"], "type": rec.get("type"),
                "protection": rec.get("protection"), "district": rec.get("district"),
                "municipality": rec.get("municipality"), "dam_id": rec.get("dam_id"),
                "match": rec.get("match"), "distance_km": rec.get("distance_km"),
                "url": rec.get("url"), "country": "PT",
            }.items() if v not in ("", None)},
        })
    (config.DATA_DIR / "sipa.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": features},
                   ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8")

    mp = config.DATA_DIR / "manifest.json"
    if mp.exists():
        manifest = json.loads(mp.read_text(encoding="utf-8"))
        manifest.setdefault("layers", {})["sipa"] = ["sipa.geojson"]
        manifest.setdefault("counts", {})["sipa"] = len(features)
        manifest["total_features"] = sum(manifest["counts"].values())
        manifest["sipa_updated_at"] = now
        manifest["sipa_count"] = len(selected)
        mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    log(f"[sipa] {len(selected)} registos; {len(mapping)} barragens; "
        f"{len(features)} com coordenadas")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
