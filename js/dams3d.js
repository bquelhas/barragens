/**
 * Hook para a geometria 3D das barragens (OSM extrudido pelo autor).
 *
 * Ficheiro opcional: `data/dams_3d.geojson` — FeatureCollection de polígonos
 * (Polygon/MultiPolygon) com:
 *   - `osm_id` (número) ou `@id` ("way/123", "relation/123") — o mesmo id do OSM
 *     que a camada `dam_geoms` usa (`osm_id` numérico);
 *   - `height` — altura da extrusão em metros (por omissão 20);
 *   - `min_height` — base da extrusão em metros (por omissão 0).
 *
 * Se o ficheiro não existir (ou estiver vazio/sem polígonos válidos), o módulo
 * não faz nada e não escreve na consola: o mapa fica exatamente como estava.
 * As feições 2D de `dam_geoms` com o mesmo `osm_id` são filtradas fora para não
 * ficarem planas debaixo da extrusão (ver `setDams3dIds` em layers.js).
 */
import { setDams3dIds } from "./layers.js";

const URL = "data/dams_3d.geojson";
const SOURCE = "dams-3d";
const LAYER = "dams-3d";
const COLOR = "#cfcac2";
const DEFAULT_HEIGHT = 20;

/** `osm_id` numérico a partir de `osm_id` ou `@id` (aceita "way/123"). */
function osmIdOf(properties) {
  const raw = properties?.osm_id ?? properties?.["@id"];
  if (raw == null) return null;
  const value = Number(String(raw).trim().split("/").pop());
  return Number.isFinite(value) ? value : null;
}

/** Só entram polígonos: uma extrusão de pontos/linhas não desenha nada útil. */
function isExtrudable(feature) {
  const type = feature?.geometry?.type;
  return type === "Polygon" || type === "MultiPolygon";
}

/**
 * Carrega e monta a camada 3D, se o ficheiro existir. Devolve `true` quando
 * montou alguma coisa. Nunca lança para o chamador.
 */
export async function initDams3d(map) {
  let collection = null;
  try {
    const response = await fetch(URL, { cache: "no-store" });
    if (!response.ok) return false;
    collection = await response.json();
  } catch {
    // sem ficheiro (404), rede em baixo ou JSON inválido: silencioso
    return false;
  }

  if (!collection || !Array.isArray(collection.features) || !collection.features.length) {
    return false;
  }

  const features = [];
  const ids = new Set();
  for (const feature of collection.features) {
    if (!isExtrudable(feature)) continue;
    const id = osmIdOf(feature.properties);
    if (id == null) continue;
    ids.add(id);
    features.push({
      ...feature,
      properties: { ...feature.properties, osm_id: id },
    });
  }
  if (!features.length) return false;

  if (map.getLayer(LAYER)) map.removeLayer(LAYER);
  if (map.getSource(SOURCE)) map.removeSource(SOURCE);

  map.addSource(SOURCE, {
    type: "geojson",
    data: { type: "FeatureCollection", features },
  });
  map.addLayer({
    id: LAYER,
    type: "fill-extrusion",
    source: SOURCE,
    paint: {
      "fill-extrusion-color": COLOR,
      "fill-extrusion-opacity": 0.9,
      // `to-number` aceita "96" ou 96; `coalesce` cobre o atributo em falta.
      "fill-extrusion-height": ["coalesce", ["to-number", ["get", "height"]], DEFAULT_HEIGHT],
      "fill-extrusion-base": ["coalesce", ["to-number", ["get", "min_height"]], 0],
    },
  });
  // Por cima da base, abaixo dos rótulos (como as restantes camadas do projeto).
  if (map.getLayer("place")) map.moveLayer(LAYER, "place");

  // Esconde o polígono/linha 2D equivalente (o ponto/ícone da barragem fica).
  setDams3dIds([...ids]);
  return true;
}
