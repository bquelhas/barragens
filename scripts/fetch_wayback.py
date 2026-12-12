#!/usr/bin/env python3
"""Lista as versões do Esri World Imagery Wayback (2014 → hoje).

Fonte: WMTSCapabilities.xml do serviço Wayback. Guarda todas as releases e
marca uma por ano (a mais recente), para o selector da ortofoto.

Saída:
  data/wayback_releases.json

Os termos de uso da Esri têm de ser confirmados antes de divulgar o site; este
script só lê o catálogo público, não descarrega imagens.
"""
from __future__ import annotations

import argparse
import json
import re
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "wayback_releases.json"
CAPS = ("https://wayback.maptiles.arcgis.com/arcgis/rest/services/"
        "World_Imagery/MapServer/WMTS/1.0.0/WMTSCapabilities.xml")
UA = "barragens-dados/1.0 (+https://github.com/bquelhas/barragens)"
NS = {
    "wmts": "https://www.opengis.net/wmts/1.0",
    "ows": "https://www.opengis.net/ows/1.1",
}


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return resp.read()


def parse(xml: bytes) -> list[dict]:
    root = ET.fromstring(xml)
    releases = []
    for layer in root.findall(".//wmts:Layer", NS):
        title = (layer.findtext("ows:Title", default="", namespaces=NS) or "").strip()
        ident = (layer.findtext("ows:Identifier", default="", namespaces=NS) or "").strip()
        m = re.search(r"Wayback\s+(\d{4})-(\d{2})-(\d{2})", title)
        if not m:
            continue
        date = f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
        rurl = layer.find("wmts:ResourceURL", NS)
        template = rurl.get("template") if rurl is not None else ""
        rm = re.search(r"/tile/(\d+)/\{TileMatrix\}/\{TileRow\}/\{TileCol\}", template or "")
        if not rm:
            continue
        releases.append({
            "id": ident or f"WB_{date}",
            "year": int(m.group(1)),
            "date": date,
            "release": rm.group(1),
            "url": template.replace("{TileMatrixSet}", "GoogleMapsCompatible")
                            .replace("{TileMatrix}", "{z}")
                            .replace("{TileRow}", "{y}")
                            .replace("{TileCol}", "{x}"),
        })
    # mais antiga primeiro, para o selector ser cronológico
    releases.sort(key=lambda r: r["date"])
    return releases


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(OUT))
    ap.add_argument("--caps", default=None, help="XML local (para testes offline)")
    args = ap.parse_args()

    xml = Path(args.caps).read_bytes() if args.caps else fetch(CAPS)
    releases = parse(xml)
    if not releases:
        raise SystemExit("Nenhuma release Wayback encontrada.")

    by_year: dict[int, dict] = {}
    for rel in releases:
        by_year[rel["year"]] = rel  # o último do ano é o mais recente
    years = [by_year[y] for y in sorted(by_year)]

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": CAPS,
        "attribution": "Esri, Maxar, Earthstar Geographics, and the GIS User Community — World Imagery Wayback",
        "count": len(releases),
        "years": years,
        "all": releases,
    }
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(releases)} releases, {len(years)} anos → {out} ({out.stat().st_size/1024:.0f} KB)")
    print("anos:", ", ".join(str(r["year"]) for r in years))


if __name__ == "__main__":
    main()
