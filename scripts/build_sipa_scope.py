"""
Constrói o âmbito do piloto SIPA: **todas as barragens com página no Notion**.

Lê `data/notion.json` (dam_id -> metadados) e `data/dams_*.geojson`, e escreve
`data/sipa_scope.json` com dam_id, título Notion, nome OSM, coordenadas,
albufeira e concelho/distrito quando existirem. É a lista de entrada para
`fetch_sipa.py`.

Uso:
    python scripts/build_sipa_scope.py
"""

from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import config  # noqa: E402


def main() -> int:
    notion = json.loads((config.DATA_DIR / "notion.json").read_text(encoding="utf-8"))
    dams = {}
    for path in sorted(config.DATA_DIR.glob("dams_*.geojson")):
        with path.open(encoding="utf-8") as fh:
            for f in json.load(fh).get("features", []):
                p = f.get("properties") or {}
                did = p.get("dam_id")
                if did and did not in dams:
                    geom = f.get("geometry") or {}
                    c = geom.get("coordinates")
                    dams[did] = {
                        **p,
                        "_lat": c[1] if geom.get("type") == "Point" and c else None,
                        "_lon": c[0] if geom.get("type") == "Point" and c else None,
                    }

    rows = []
    for did, meta in notion.items():
        p = dams.get(did) or {}
        rows.append({
            "dam_id": did,
            "notion_title": meta.get("titulo"),
            "notion_url": meta.get("url"),
            "name": p.get("name"),
            "reservoir_name": p.get("reservoir_name"),
            "river": p.get("river"),
            "lat": p.get("_lat"),
            "lon": p.get("_lon"),
        })

    payload = {
        "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "data/notion.json",
        "count": len(rows),
        "dams": rows,
    }
    (config.DATA_DIR / "sipa_scope.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[sipa] âmbito com {len(rows)} barragens -> data/sipa_scope.json")
    for r in rows[:5]:
        print(f"  {r['dam_id']} · {r['notion_title']} · {r['name']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
