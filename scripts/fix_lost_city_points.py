"""
Repara as coordenadas das camadas `submersos_notion` / `bairros_notion`.

O gerador antigo usava o campo `Localização` ("Norte", "Centro", "Sul",
"Vale do Tejo") como fallback de `Coordenadas` e geocodificava regiões, o que
colocou aldeias em sítios arbitrários (ex.: «Norte» -> Açores). Este script
deteta os pontos que estão longe da barragem-mãe (ou marcados como geração
duvidosa) e ancora-os no ponto real da barragem, que já está em
`data/dams_*.geojson`.

Corre em ensaio por omissão; `--apply` escreve. Não altera contagens.

Uso:
    python scripts/fix_lost_city_points.py
    python scripts/fix_lost_city_points.py --apply
    python scripts/fix_lost_city_points.py --max-km 30 --apply
"""

from __future__ import annotations

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402
import notion_ids  # noqa: E402
from fetch_lost_cities import (  # noqa: E402
    country_from_text, distance_km, is_region_text, normalize_text,
)

FILES = ("submersos_notion.geojson", "bairros_notion.geojson")


def looks_coarse(text: str | None) -> bool:
    """Texto de geocodificação com cara de região/autoestrada, não de aldeia."""
    t = normalize_text(text)
    if not t:
        return False
    if any(w in t for w in ("autoestrada", "motorway", "aeroporto", "estacao",
                            "apeadeiro", "no rodoviario")):
        return True
    for word in config.LOST_CITY_REGION_WORDS:
        w = normalize_text(word)
        if f" {w} " in f" {t} ":
            return True
    return False


def load(path):
    with path.open(encoding="utf-8") as fh:
        return json.load(fh).get("features", [])


def save(path, features):
    fc = {"type": "FeatureCollection", "features": features}
    path.write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")),
                    encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser(description="Corrige pontos do Notion ancorando-os na barragem.")
    ap.add_argument("--apply", action="store_true", help="escreve os ficheiros")
    ap.add_argument("--max-km", type=float, default=config.LOST_CITY_MAX_KEEP_KM,
                    help=f"distância máxima aceitável (km); por omissão {config.LOST_CITY_MAX_KEEP_KM}")
    args = ap.parse_args()

    resolver = notion_ids.DamResolver()
    total = ancorados = 0
    detalhes = []

    for name in FILES:
        path = config.DATA_DIR / name
        if not path.exists():
            continue
        features = load(path)
        changed = False
        for f in features:
            p = f.get("properties") or {}
            dam_id = p.get("dam_id")
            detail = resolver.dam_details.get(dam_id) if dam_id else None
            if not detail:
                continue

            total += 1
            geom = f.get("geometry") or {}
            coords = geom.get("coordinates")
            current = ({"lat": float(coords[1]), "lon": float(coords[0])}
                       if geom.get("type") == "Point" and coords else None)

            local = p.get("local") or p.get("localizacao") or ""
            prec = p.get("geocode_prec") or ""
            longe = (current is None
                     or distance_km(current, detail) > args.max_km)
            already_anchored = prec == "ancorada"
            suspeito = (not already_anchored
                        and (is_region_text(local)
                             or looks_coarse(p.get("geocode"))
                             or prec not in ("boa", "ancorada")))

            if longe or suspeito:
                f["geometry"] = {
                    "type": "Point",
                    "coordinates": [detail["lon"], detail["lat"]],
                }
                p["geocode_prec"] = "ancorada"
                p["ancorado"] = True
                p["geocode"] = f"Ancorado na barragem «{detail.get('name') or p.get('barragem') or dam_id}»"
                p["ressalva"] = (
                    f"Posição ancorada na barragem «{detail.get('name') or p.get('barragem') or dam_id}» "
                    f"(o campo «Coordenadas» do Notion não deu uma posição fiável) — confirmar."
                )
                ancorados += 1
                changed = True
                detalhes.append((name, p.get("name"), p.get("local") or "—"))

            # Só preenche o país quando está em falta; não sobrepõe um país
            # explícito no texto (ex.: aldeias espanholas de barragens PT).
            text_country = country_from_text(local) or country_from_text(p.get("geocode", ""))
            desired = text_country or p.get("pais") or detail.get("country")
            if desired and p.get("pais") != desired:
                p["pais"] = desired
                changed = True

        if args.apply and changed:
            save(path, features)
            print(f"[fix] escrito {name} ({len(features)} feições)")

    print(f"[fix] {total} pontos com barragem-mãe; {ancorados} ancorados")
    for fname, nome, local in detalhes:
        print(f"  {fname}: {nome!r} (local={local!r})")

    if not args.apply:
        print("[fix] ensaio (nada escrito). Usa --apply.")
        return 0
    if ancorados:
        # Atualiza o manifest para o site detetar a mudança.
        import fetch_lost_cities
        fetch_lost_cities.update_manifest(["submersos", "bairros"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
