"""
Importa a ficha técnica das grandes barragens da CNPGB/APA.

Fonte: https://cnpgb.apambiente.pt/lista_barragens (páginas de detalhe).
Guarda `data/cnpgb.json` e uma ligação às barragens OSM em
`data/cnpgb_map.json`. É um scraping pequeno e pausado (uso pessoal).

Uso:
    python scripts/fetch_cnpgb.py
    python scripts/fetch_cnpgb.py --offline   # usa cache local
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

BASE = "https://cnpgb.apambiente.pt"
LIST = BASE + "/lista_barragens"
CACHE = Path(os.environ.get("CNPGB_CACHE", "/tmp/opencode/cnpgb-cache"))
PAUSE = 0.35


def log(msg: str):
    print(msg, flush=True)


def fetch(url: str, offline: bool) -> str:
    CACHE.mkdir(parents=True, exist_ok=True)
    key = re.sub(r"[^a-zA-Z0-9]+", "_", url)[-120:] + ".html"
    path = CACHE / key
    if path.exists() and path.stat().st_size > 500:
        return path.read_text(encoding="utf-8", errors="replace")
    if offline:
        raise SystemExit(f"[cnpgb] sem cache para {url}")
    req = urllib.request.Request(url, headers={"User-Agent": config.USER_AGENT})
    time.sleep(PAUSE)
    with urllib.request.urlopen(req, timeout=60) as resp:
        text = resp.read().decode("utf-8", errors="replace")
    path.write_text(text, encoding="utf-8")
    return text


def clean_text(raw: str) -> str:
    text = re.sub(r"<script.*?</script>", " ", raw, flags=re.S | re.I)
    text = re.sub(r"<style.*?</style>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"</(div|p|h[1-6]|li|tr|td|th)>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    lines = []
    for line in text.splitlines():
        line = re.sub(r"\s+", " ", line).strip()
        if line:
            lines.append(line)
    return "\n".join(lines)


def field(text: str, label: str):
    pattern = re.escape(label) + r"\s*[-–:]\s*([^\n]+)"
    m = re.search(pattern, text, re.I)
    return m.group(1).strip() if m else None


def parse_volume(value: str | None):
    """'3300 x 1000m3' -> 3.3 hm3; '12,5 hm3' -> 12.5."""
    if not value:
        return None
    v = value.replace(",", ".")
    m = re.search(r"([\d.]+)\s*x\s*1000\s*m3", v, re.I)
    if m:
        return round(float(m.group(1)) / 1000, 4)
    m = re.search(r"([\d.]+)\s*(?:hm3|hm³)", v, re.I)
    if m:
        return round(float(m.group(1)), 4)
    return None


def parse_area(value: str | None):
    """'500 x 1000m2' -> 50 ha; '12 ha' -> 12."""
    if not value:
        return None
    v = value.replace(",", ".")
    m = re.search(r"([\d.]+)\s*x\s*1000\s*m2", v, re.I)
    if m:
        return round(float(m.group(1)) / 10, 2)
    m = re.search(r"([\d.]+)\s*(?:ha|hectares)", v, re.I)
    if m:
        return round(float(m.group(1)), 2)
    return None


def parse_num(value: str | None):
    if not value:
        return None
    m = re.search(r"-?[\d.]+", value.replace(",", "."))
    return float(m.group(0)) if m else None


def parse_coords(raw: str):
    for pat in (r"ll=(-?\d+(?:\.\d+)?)%2C(-?\d+(?:\.\d+)?)",
                r"@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)"):
        m = re.search(pat, raw, re.I)
        if m:
            return float(m.group(1)), float(m.group(2))
    return None, None


def parse_detail(raw: str, name: str) -> dict:
    text = clean_text(raw)
    coords = parse_coords(raw)
    dam_type = None
    m = re.search(r"CARACTERÍSTICAS DA BARRAGEM\s*\n([^\n]+)", text, re.I)
    if m and "CARACTER" not in m.group(1).upper():
        dam_type = m.group(1).strip()

    return {
        "name": name,
        "uses": field(text, "UTILIZAÇÕES"),
        "district": field(text, "Distrito"),
        "municipality": field(text, "Concelho"),
        "place": field(text, "Local"),
        "basin": field(text, "Bacia Hidrográfica"),
        "watercourse": field(text, "Linha de Água"),
        "promoter": field(text, "Promotor"),
        "owner": field(text, "Dono de Obra (RSB)"),
        "designer": field(text, "Projectista"),
        "builder": field(text, "Construtor"),
        "year": parse_num(field(text, "Ano de Conclusão")),
        "catchment_area_km2": parse_num(field(text, "Área da Bacia Hidrográfica")),
        "flooded_area_ha": parse_area(field(text, "Área inundada ao NPA")),
        "capacity_total_hm3": parse_volume(field(text, "Capacidade total")),
        "capacity_useful_hm3": parse_volume(field(text, "Capacidade útil")),
        "dead_volume_hm3": parse_volume(field(text, "Volume morto")),
        "npa_m": parse_num(field(text, "Nível de pleno armazenamento (NPA)")),
        "nmc_m": parse_num(field(text, "Nível de máxima cheia (NMC)")),
        "dam_type": dam_type,
        "height_foundation_m": parse_num(field(text, "Altura acima da fundação")),
        "height_natural_m": parse_num(field(text, "Altura acima do terreno natural")),
        "crest_elevation_m": parse_num(field(text, "Cota do coroamento")),
        "crest_length_m": parse_num(field(text, "Comprimento do coroamento")),
        "crest_width_m": parse_num(field(text, "Largura do coroamento")),
        "foundation": field(text, "Fundação"),
        "concrete_volume": field(text, "Volume de betão"),
        "spillway": field(text, "Tipo de descarregador"),
        "spillway_max_m3s": parse_num(field(text, "Caudal máximo descarregado")),
        "latitude": coords[0],
        "longitude": coords[1],
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="Importa fichas da CNPGB.")
    ap.add_argument("--offline", action="store_true")
    args = ap.parse_args()

    links: dict[str, str] = {}
    for page in range(0, 40):
        url = LIST if page == 0 else f"{LIST}?page={page}"
        raw = fetch(url, args.offline)
        found = dict(re.findall(r'href="(/content/[^"#]+)"[^>]*>([^<]{2,120})</a>', raw))
        new = {k: v for k, v in found.items() if k not in links}
        if not new:
            break
        links.update(new)
        log(f"[cnpgb] página {page}: {len(new)} fichas")

    dams = {}
    for i, (path, title) in enumerate(sorted(links.items()), 1):
        name = html.unescape(re.sub(r"<[^>]+>", "", title)).strip()
        raw = fetch(BASE + path, args.offline)
        dams[path] = {**parse_detail(raw, name), "url": BASE + path}
        if i % 20 == 0:
            log(f"[cnpgb] {i}/{len(links)} fichas")

    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    (config.DATA_DIR / "cnpgb.json").write_text(
        json.dumps({"updated_at": now, "dams": dams}, ensure_ascii=False, indent=2),
        encoding="utf-8")

    # --- ligação às barragens OSM ----------------------------------------
    def norm(value):
        return reservoir_links.name_key(value)

    osm = []
    for path in config.DATA_DIR.glob("dams_pt.geojson"):
        with path.open(encoding="utf-8") as fh:
            for f in json.load(fh).get("features", []):
                p = f.get("properties") or {}
                geom = f.get("geometry") or {}
                c = geom.get("coordinates")
                if p.get("country") == "PT" and geom.get("type") == "Point" and c:
                    osm.append({**p, "_lat": c[1], "_lon": c[0]})

    def distance_km(lat1, lon1, lat2, lon2):
        p1, p2 = math.radians(lat1), math.radians(lat2)
        dp, dl = p2 - p1, math.radians(lon2 - lon1)
        h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
        return 2 * 6371.0 * math.asin(min(1.0, math.sqrt(h)))

    mapping = {}
    unmatched = []
    for path, d in dams.items():
        key = norm(d.get("name"))
        named = [p for p in osm if norm(p.get("name")) == key or norm(p.get("reservoir_name")) == key]
        if named:
            # O nome é suficiente; só se houver vários candidatos é que a
            # coordenada (quando existe) desempata.
            best = named[0]
            dist = None
            if d.get("latitude") is not None and len(named) > 1:
                best = min(named, key=lambda p: distance_km(d["latitude"], d["longitude"], p["_lat"], p["_lon"]))
                dist = distance_km(d["latitude"], d["longitude"], best["_lat"], best["_lon"])
            mapping[best["dam_id"]] = {**d, "osm_distance_km": round(dist, 2) if dist is not None else None}
            continue

        if d.get("latitude") is None:
            unmatched.append(d.get("name"))
            continue
        best = min(osm, key=lambda p: distance_km(d["latitude"], d["longitude"], p["_lat"], p["_lon"]))
        dist = distance_km(d["latitude"], d["longitude"], best["_lat"], best["_lon"])
        if dist > 25:
            unmatched.append(d.get("name"))
            continue
        mapping[best["dam_id"]] = {**d, "osm_distance_km": round(dist, 2)}

    (config.DATA_DIR / "cnpgb_map.json").write_text(
        json.dumps({"updated_at": now, "dams": mapping}, ensure_ascii=False, indent=2),
        encoding="utf-8")

    mp = config.DATA_DIR / "manifest.json"
    if mp.exists():
        manifest = json.loads(mp.read_text(encoding="utf-8"))
        manifest["cnpgb_updated_at"] = now
        manifest["cnpgb_count"] = len(mapping)
        mp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    log(f"[cnpgb] {len(dams)} fichas; {len(mapping)} ligadas a barragens OSM; "
        f"{len(unmatched)} sem ligação")
    for name in unmatched[:15]:
        log(f"[cnpgb]   sem ligação: {name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
