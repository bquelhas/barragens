"""
Liga o projeto Arquitectura Aqui às barragens do mapa.

Arquitectura Aqui (https://arquitecturaaqui.eu) é uma base de investigação
sobre equipamentos de uso coletivo em Portugal e Espanha (1939-1985). Interessa
sobretudo pelos bairros de trabalhadores, escolas, postos, centros sociais e
outros edifícios ligados à construção/exploração de barragens.

O site expõe JSON com `?format=json`. O script percorre a lista (100/página),
seleciona entradas cujo nome contém o nome de uma barragem/albufeira (e cuja
coordenada está perto dela) e guarda detalhes em:

    data/arquitectura_aqui.json
    data/arquitectura_aqui_map.json   (dam_id -> [ids])

Uso:
    python scripts/fetch_arquitectura_aqui.py
    python scripts/fetch_arquitectura_aqui.py --offline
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

BASE = "https://arquitecturaaqui.eu"
LIST = BASE + "/en/buildings-ensembles/@pp/100/@p/{page}?format=json"
DETAIL = BASE + "/en/buildings-ensembles/{id}/{slug}?format=json"
CACHE = Path(os.environ.get("AA_CACHE", "/tmp/opencode/aa-cache"))
PAUSE = 0.25


def log(msg: str):
    print(msg, flush=True)


def get_json(url: str, offline: bool):
    CACHE.mkdir(parents=True, exist_ok=True)
    key = re.sub(r"[^a-zA-Z0-9]+", "_", url)[-140:] + ".json"
    path = CACHE / key
    if path.exists() and path.stat().st_size > 50:
        return json.loads(path.read_text(encoding="utf-8"))
    if offline:
        return None
    req = urllib.request.Request(url, headers={"User-Agent": config.USER_AGENT})
    time.sleep(PAUSE)
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            text = resp.read().decode("utf-8", errors="replace")
        data = json.loads(text)
    except Exception as exc:  # noqa: BLE001
        log(f"[aa] falhou {url}: {exc}")
        return None
    path.write_text(text, encoding="utf-8")
    return data


def norm(text: str | None) -> str:
    text = unicodedata.normalize("NFKD", text or "")
    text = "".join(c for c in text if not unicodedata.combining(c)).lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", text).split())


def names_of(item: dict) -> list[str]:
    out = []
    n = item.get("name")
    if isinstance(n, dict):
        for v in n.values():
            if isinstance(v, str):
                out.append(v)
            elif isinstance(v, dict) and v.get("@label"):
                out.append(v["@label"])
    if not out and item.get("@name"):
        out.append(item["@name"])
    return [x.strip() for x in out if x and x.strip()]


def coords_of(item: dict):
    c = item.get("coordinates")
    if isinstance(c, dict):
        for v in c.values():
            if isinstance(v, str):
                c = v
                break
    if not isinstance(c, str):
        return None
    m = re.search(r"(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)", c)
    return (float(m.group(1)), float(m.group(2))) if m else None


def distance_km(lat1, lon1, lat2, lon2) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * 6371.0 * math.asin(min(1.0, math.sqrt(h)))


def slugify(text: str) -> str:
    text = norm(text).replace(" ", "-")
    return re.sub(r"-+", "-", text).strip("-")


def rich_text(value) -> str:
    """Extrai texto simples dos blocos JSON do Shiro."""
    if not value:
        return ""
    while isinstance(value, dict):
        if value.get("@label"):
            value = value["@label"]
            break
        if not value:
            return ""
        value = next(iter(value.values()))
    if isinstance(value, str):
        if "blocks" not in value:
            return re.sub(r"<[^>]+>", " ", html.unescape(value)).strip()
        try:
            blocks = json.loads(value)
        except Exception:  # noqa: BLE001
            return re.sub(r"<[^>]+>", " ", html.unescape(value)).strip()
        if not isinstance(blocks, dict):
            return ""
        out = []
        for b in blocks.get("blocks", []):
            data = b.get("data") or {}
            if data.get("text"):
                out.append(re.sub(r"<[^>]+>", " ", html.unescape(data["text"])))
        return " ".join(out).strip()
    if isinstance(value, (int, float)):
        return str(value)
    return ""


def image_of(item: dict) -> str | None:
    for key in ("_image", "image"):
        img = item.get(key)
        if isinstance(img, dict):
            versions = img.get("versions") or {}
            if versions.get("thumb", {}).get("url"):
                return versions["thumb"]["url"]
            if img.get("url"):
                return img["url"]
    return None


def main() -> int:
    ap = argparse.ArgumentParser(description="Liga Arquitectura Aqui às barragens.")
    ap.add_argument("--offline", action="store_true")
    args = ap.parse_args()

    dams = []
    with (config.DATA_DIR / "dams_pt.geojson").open(encoding="utf-8") as fh:
        for f in json.load(fh).get("features", []):
            p = f.get("properties") or {}
            geom = f.get("geometry") or {}
            c = geom.get("coordinates")
            if p.get("country") != "PT" or geom.get("type") != "Point" or not c:
                continue
            dams.append({**p, "_lat": c[1], "_lon": c[0]})

    tokens = {}
    for d in dams:
        for key in ("name", "reservoir_name"):
            k = reservoir_links.name_key(d.get(key))
            if k and len(k) >= 5:
                tokens.setdefault(k, []).append(d)

    items = []
    for page in range(1, 60):
        data = get_json(LIST.format(page=page), args.offline)
        if not data:
            break
        items.extend(data)
        if len(data) < 100:
            break
    log(f"[aa] {len(items)} entradas na lista")

    selected = []
    for item in items:
        names = names_of(item)
        text = norm(" | ".join(names))
        if not text:
            continue
        if any(bad in text for bad in ("observatorio", "dark sky", "posto de turismo")):
            continue
        c = coords_of(item)
        matched = []
        for token, ds in tokens.items():
            if re.search(rf"(?<!\w){re.escape(token)}(?!\w)", text):
                for d in ds:
                    if c:
                        dist = distance_km(c[0], c[1], d["_lat"], d["_lon"])
                        if dist <= 30:
                            matched.append((d, dist))
                    else:
                        matched.append((d, None))
        if not matched and "barragem" in text and c:
            # "Bairro da Barragem de X" sem token de barragem conhecido.
            best = min(dams, key=lambda d: distance_km(c[0], c[1], d["_lat"], d["_lon"]))
            dist = distance_km(c[0], c[1], best["_lat"], best["_lon"])
            if dist <= 15:
                matched.append((best, dist))
        if matched:
            matched.sort(key=lambda x: x[1] if x[1] is not None else 999)
            selected.append((item, matched[0][0]))

    log(f"[aa] {len(selected)} entradas perto de barragens")

    records = {}
    mapping = {}
    for item, dam in selected:
        full = get_json(DETAIL.format(id=item["@id"], slug=slugify(
            (names_of(item) or [item.get("@id")])[0])), args.offline)
        if not full:
            continue
        if not full.get("@id"):
            continue
        names = names_of(full) or names_of(item)
        c = coords_of(full) or coords_of(item)
        rec = {
            "id": str(full.get("@id")),
            "name": names[0] if names else item.get("@id"),
            "names": names,
            "date": full.get("@date") or item.get("@date"),
            "url": full.get("_schemaRouteContentUrl") or full.get("_url"),
            "image": image_of(full) or image_of(item),
            "lat": c[0] if c else None,
            "lon": c[1] if c else None,
            "community": rich_text(full.get("community")),
            "address": rich_text(full.get("address")),
            "description": rich_text(full.get("description")),
            "text": rich_text(full.get("text")),
            "dam_id": dam.get("dam_id"),
        }
        records[rec["id"]] = rec
        mapping.setdefault(dam["dam_id"], []).append(rec["id"])

    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    (config.DATA_DIR / "arquitectura_aqui.json").write_text(
        json.dumps({"updated_at": now, "records": records}, ensure_ascii=False, indent=2),
        encoding="utf-8")
    (config.DATA_DIR / "arquitectura_aqui_map.json").write_text(
        json.dumps({"updated_at": now, "dams": mapping}, ensure_ascii=False, indent=2),
        encoding="utf-8")

    # Camada de pontos para o mapa (só registos com coordenadas).
    features = []
    for rec in records.values():
        if rec.get("lat") is None or rec.get("lon") is None:
            continue
        props = {
            "id": rec["id"], "name": rec["name"], "date": rec.get("date"),
            "url": rec.get("url"), "image": rec.get("image"),
            "dam_id": rec.get("dam_id"), "country": "PT",
            "description": (rec.get("description") or "")[:600],
        }
        features.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [rec["lon"], rec["lat"]]},
            "properties": {k: v for k, v in props.items() if v not in ("", None)},
        })
    (config.DATA_DIR / "arquitectura_aqui.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": features},
                   ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8")

    mp = config.DATA_DIR / "manifest.json"
    if mp.exists():
        manifest = json.loads(mp.read_text(encoding="utf-8"))
        manifest.setdefault("layers", {})["arquitectura"] = ["arquitectura_aqui.geojson"]
        manifest.setdefault("counts", {})["arquitectura"] = len(features)
        manifest["total_features"] = sum(manifest["counts"].values())
        manifest["arquitectura_updated_at"] = now
        manifest["arquitectura_count"] = len(records)
        mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    log(f"[aa] {len(records)} fichas guardadas; {len(mapping)} barragens com ligações")
    for did, ids in list(mapping.items())[:20]:
        log(f"[aa]   {did}: {', '.join(ids)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
