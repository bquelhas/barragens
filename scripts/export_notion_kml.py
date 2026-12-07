"""
Gera um KML apenas com os objetos ligados ao Notion.

Inclui:
  - barragens com página no Notion (data/notion.json);
  - aldeias submersas vindas do Notion (data/submersos_notion.geojson);
  - bairros novos vindos do Notion (data/bairros_notion.geojson).

O resultado é `exports/notion_barragens.kml` (a pasta `exports/` está no
.gitignore). As fotos são links externos; algumas capas do Notion podem expirar.

Uso:
    python scripts/export_notion_kml.py
    python scripts/export_notion_kml.py --out exports/notion.kml
"""

from __future__ import annotations

import argparse
import html
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402

USO_COLORS = {
    "hidroelétrica": "#2f6fb0",
    "regadio": "#e0a12a",
    "abastecimento": "#4d9f93",
    "misto": "#8e5bd0",
    "desconhecido": "#8b9096",
}
USO_STYLE = {
    "hidroelétrica": "hidro",
    "regadio": "regadio",
    "abastecimento": "abastecimento",
    "misto": "misto",
    "desconhecido": "desconhecido",
}
CONF_COLORS = {
    "confirmado": "#2f8f6b",
    "provavel": "#c8892b",
    "por_verificar": "#8b9096",
}


def kml_color(hex_color: str) -> str:
    """#rrggbb -> aabbggrr (KML)."""
    h = hex_color.lstrip("#")
    r, g, b = h[0:2], h[2:4], h[4:6]
    return f"ff{b}{g}{r}"


def cdata(text: str) -> str:
    return "<![CDATA[" + (text or "").replace("]]>", "]]]]><![CDATA[>") + "]]>"


def load_features(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with path.open(encoding="utf-8") as fh:
        return json.load(fh).get("features", [])


def fmt(value, suffix=""):
    if value is None or value == "":
        return "—"
    if isinstance(value, float):
        value = f"{value:g}"
    return f"{value}{suffix}"


def html_value(value) -> str:
    return html.escape(str(value)) if value not in (None, "") else "—"


def dam_description(p: dict, meta: dict) -> str:
    title = meta.get("titulo") or p.get("name") or "Barragem"
    parts = [
        f"<b>{html_value(title)}</b><br/>",
        f"País: {html_value(p.get('country'))}<br/>",
        f"Uso: {html_value(p.get('uso'))}<br/>",
        f"Albufeira: {html_value(p.get('reservoir_name'))}<br/>",
        f"Rio: {html_value(p.get('river'))}<br/>",
        f"Altura: {fmt(p.get('height'), ' m')}<br/>",
        f"Potência: {fmt(p.get('plant_power_mw'), ' MW')}<br/>",
        f"ID OSM: {html_value(p.get('dam_id'))}<br/>",
    ]
    if meta.get("resumo"):
        parts.append(f"<p>{html_value(meta['resumo'])}</p>")
    if meta.get("url"):
        parts.append(f'<a href="{html_value(meta["url"])}">Abrir no Notion</a><br/>')
    if p.get("dam_id"):
        parts.append(
            f'<a href="https://www.openstreetmap.org/{html_value(p["dam_id"])}">OSM</a><br/>')
    if meta.get("foto_capa"):
        parts.append(
            f'<img src="{html_value(meta["foto_capa"])}" width="320"/><br/>')
    return "".join(parts)


def curated_description(p: dict, kind: str) -> str:
    link = p.get("notion_url")
    parts = [
        f"<b>{html_value(p.get('name'))}</b><br/>",
        f"Tipo: {html_value(kind)}<br/>",
        f"Barragem: {html_value(p.get('barragem'))}<br/>",
        f"Rio: {html_value(p.get('rio'))}<br/>",
        f"Concelho: {html_value(p.get('concelho'))}<br/>",
        f"País: {html_value(p.get('pais'))}<br/>",
        f"Ano: {html_value(p.get('ano'))}<br/>",
        f"Confiança: {html_value(p.get('confianca'))}<br/>",
    ]
    if p.get("ressalva"):
        parts.append(f"<p><i>{html_value(p['ressalva'])}</i></p>")
    if link:
        parts.append(f'<a href="{html_value(link)}">Abrir no Notion</a><br/>')
    return "".join(parts)


def placemark(name: str, description: str, coords, style: str, data: dict) -> str:
    lon, lat = coords
    ext = "".join(
        f"<Data name='{escape(str(k))}'><value>{escape(str(v))}</value></Data>"
        for k, v in data.items() if v not in (None, "")
    )
    return (
        "<Placemark>"
        f"<name>{escape(name or 'Sem nome')}</name>"
        f"<description>{cdata(description)}</description>"
        f"<styleUrl>#{style}</styleUrl>"
        f"<ExtendedData>{ext}</ExtendedData>"
        f"<Point><coordinates>{lon:.6f},{lat:.6f},0</coordinates></Point>"
        "</Placemark>"
    )


def style(style_id: str, color: str, icon: str = "donut.png") -> str:
    return (
        f'<Style id="{style_id}">'
        f"<IconStyle><color>{kml_color(color)}</color>"
        f"<scale>1.1</scale>"
        f"<Icon><href>http://maps.google.com/mapfiles/kml/shapes/{icon}</href></Icon>"
        "</IconStyle>"
        f"<LabelStyle><scale>0.8</scale></LabelStyle>"
        "</Style>"
    )


def main() -> int:
    ap = argparse.ArgumentParser(description="Exporta KML só com objetos do Notion.")
    ap.add_argument("--out", default="exports/notion_barragens.kml")
    args = ap.parse_args()

    manifest = json.loads((config.DATA_DIR / "manifest.json").read_text(encoding="utf-8"))
    notion = json.loads((config.DATA_DIR / "notion.json").read_text(encoding="utf-8"))

    dams = {}
    for path in sorted(config.DATA_DIR.glob("dams_*.geojson")):
        for f in load_features(path):
            p = f.get("properties") or {}
            geom = f.get("geometry") or {}
            c = geom.get("coordinates")
            did = p.get("dam_id")
            if did and did not in dams and geom.get("type") == "Point" and c:
                dams[did] = (p, c)

    styles = []
    for uso, color in USO_COLORS.items():
        styles.append(style(f"dam-{USO_STYLE[uso]}", color,
                            "water.png" if uso == "hidroelétrica" else "placemark_circle.png"))
    for conf, color in CONF_COLORS.items():
        styles.append(style(f"conf-{conf}", color, "placemark_circle.png"))

    doc_parts = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<kml xmlns="http://www.opengis.net/kml/2.2">',
        "<Document>",
        f"<name>Águas Represadas — Notion ({manifest.get('generated_at', '')})</name>",
        "<description>Só barragens e povoados/bairros com origem no Notion. "
        "Fotos e links externos; algumas capas do Notion podem expirar.</description>",
        *styles,
        "<Folder><name>Barragens com página Notion</name>",
    ]

    missing = []
    for did, meta in sorted(notion.items(), key=lambda kv: (kv[1].get("titulo") or "")):
        if did not in dams:
            missing.append(did)
            continue
        p, coords = dams[did]
        uso = p.get("uso") if p.get("uso") in USO_COLORS else "desconhecido"
        doc_parts.append(placemark(
            meta.get("titulo") or p.get("name") or did,
            dam_description(p, meta),
            coords,
            f"dam-{USO_STYLE[uso]}",
            {
                "dam_id": did,
                "pais": p.get("country"),
                "uso": p.get("uso"),
                "albufeira": p.get("reservoir_name"),
                "rio": p.get("river"),
                "notion_url": meta.get("url"),
            },
        ))
    doc_parts.append("</Folder>")

    for folder, filename, kind in (
        ("Aldeias submersas (Notion)", "submersos_notion.geojson", "Aldeia submersa"),
        ("Bairros novos (Notion)", "bairros_notion.geojson", "Bairro novo"),
    ):
        doc_parts.append(f"<Folder><name>{escape(folder)}</name>")
        for f in load_features(config.DATA_DIR / filename):
            p = f.get("properties") or {}
            geom = f.get("geometry") or {}
            c = geom.get("coordinates")
            if geom.get("type") != "Point" or not c:
                continue
            conf = p.get("confianca") if p.get("confianca") in CONF_COLORS else "por_verificar"
            doc_parts.append(placemark(
                p.get("name") or kind,
                curated_description(p, kind),
                c,
                f"conf-{conf}",
                {
                    "barragem": p.get("barragem"),
                    "dam_id": p.get("dam_id"),
                    "confianca": p.get("confianca"),
                    "notion_url": p.get("notion_url"),
                },
            ))
        doc_parts.append("</Folder>")

    doc_parts += ["</Document>", "</kml>"]
    out = Path(args.out)
    if not out.is_absolute():
        out = config.ROOT / out
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(doc_parts), encoding="utf-8")

    print(f"[kml] escrito {out}")
    print(f"[kml] {len(notion) - len(missing)} barragens + "
          f"{len(load_features(config.DATA_DIR / 'submersos_notion.geojson'))} aldeias + "
          f"{len(load_features(config.DATA_DIR / 'bairros_notion.geojson'))} bairros")
    if missing:
        print(f"[kml] aviso: {len(missing)} dam_id do Notion sem ponto: {missing}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
