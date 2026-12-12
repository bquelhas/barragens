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
import { setDams3dIds, isOrthoOnly } from "./layers.js";

const URL = "data/dams_3d.geojson";
const SOURCE = "dams-3d";
const LAYER = "dams-3d";
const COLOR = "#cfcac2";
const DEFAULT_HEIGHT = 20;

/**
 * Altura do desenho, em metros, a partir do **chão sob o polígono**.
 *
 * Com o 3D ligado e a partir do z10 o mapa **tem terreno** (`applyReliefZoom` em `main.js`):
 * a extrusão do MapLibre mede-se a partir da cota do terreno naquele ponto, não do plano.
 * O polígono da barragem está no **coroamento** — o chão ali já é quase o nível da água.
 *
 * Por isso a altura certa para desenhar é a **faixa acima da água** (~10 m), e não a altura da
 * obra (`height` = topo − base, que para o Alto Rabagão são 94 m a contar do fundo do vale).
 * Com 94 m o mapa desenhava uma torre de 94 m por cima do coroamento.
 *
 * O dado não é tocado: `height`, `topo` e `base` continuam no GeoJSON, e o índice 3D da app
 * usa a geometria real.
 */
const MAX_HEIGHT = 10;

/**
 * Barragens que o **site** deve saltar por já terem modelo próprio na app.
 *
 * **Vazio de propósito desde 12 dez 2026:** o site não desenha malhas BR3D — só extrusões. Saltar
 * a pegada de uma barragem que tem modelo na app deixava-a **sem nada** aqui (foi o caso da Santa
 * Luzia). Como a app e o site têm de mostrar a mesma barragem no mesmo sítio, o site extruda
 * todas; a app desenha o modelo e o gerador deixa de emitir volume para essas (ver
 * `gerar_barragens.py`, «barragens já modeladas não levam volume»).
 */
const COM_MODELO_3D = new Set([]);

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
    // já tem modelo no 3D: não se extruda por cima (a feição 2D fica, como nas restantes
    // barragens que já têm 3D; só o volume é que não se duplica)
    if (COM_MODELO_3D.has(id)) continue;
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
      // a altura real da obra não serve para o desenho: vê o comentário de MAX_HEIGHT
      "fill-extrusion-height": MAX_HEIGHT,
      "fill-extrusion-base": ["coalesce", ["to-number", ["get", "min_height"]], 0],
    },
  });
  // Por cima da base, abaixo dos rótulos (como as restantes camadas do projeto).
  if (map.getLayer("place")) map.moveLayer(LAYER, "place");
  if (isOrthoOnly()) map.setLayoutProperty(LAYER, "visibility", "none");

  // Esconde o polígono/linha 2D equivalente (o ponto/ícone da barragem fica).
  setDams3dIds([...ids]);
  return true;
}
