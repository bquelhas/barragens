// =====================================================================
// Configuração central do frontend.
// Espelha parte de `scripts/config.py`. Alterações aqui (nome, cores,
// camadas, destaques, limiares) mudam o site sem mexer no resto do código.
// =====================================================================

// --- Identidade do projeto -------------------------------------------
export const PROJECT = {
  name: "Barragens",
  // Nomes alternativos (para referência): "Pedra e Água", "Barragens Ibéricas"
};

// --- Mapa ------------------------------------------------------------
export const MAP = {
  center: [-7.9, 39.55],  // Portugal continental
  zoom: 5.8,
  bounds: [[-9.6, 36.9], [-6.1, 42.2]],  // enquadramento inicial
  minZoom: 3,
  maxZoom: 19,
  styles: {
    // Base única: brute maps v1 (tema 2D escuro). O style é a fonte da verdade do 2D;
    // os dados do projeto entram por cima (ver js/layers.js).
    light: "https://brute.fyi/base/v1/style.json",
    dark: "https://brute.fyi/base/v1/style.json",
  },
  attribution:
    '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://mapterhorn.com" target="_blank" rel="noopener">Mapterhorn</a>',
};

// --- Paleta (betão, água, xisto, granito) ----------------------------
export const PALETTE = {
  water: "#2f7fb5",        // albufeiras (distinto dos rios do mapa base)
  waterOutline: "#1c5a80",
  waterSelected: "#123f5c",
  related: "#c8892b",      // rede elétrica relacionada (âmbar dessaturado)
  notion: "#d9a441",       // ★ / anel dourado
  poi: "#8a5a44",          // pontos de interesse (património)
  submerged: "#2f8f6b",    // povoados submersos (cor-base = documentado)
  cluster: "#17516e",
};

// Povoados submersos: a cor do ponto indica o grau de confiança da fonte.
// (Sem inventário oficial — cada caso traz a sua ressalva na ficha.)
export const CONFIANCA_COLORS = {
  confirmado: "#2f8f6b",   // verde-água — documentado em fontes
  provavel: "#c8892b",     // âmbar — provável, por confirmar
  por_verificar: "#8b9096",// cinza — por verificar
};

export const CONFIANCA_LABELS = {
  confirmado: "Confirmado em fontes",
  provavel: "Provável — por confirmar",
  por_verificar: "Por verificar",
};

export const CONFIANCA_ORDER = ["confirmado", "provavel", "por_verificar"];

// Cores por uso — escolhidas para manter contraste AA e serem
// distinguíveis em deuteranopia (azul / âmbar / verde-água / violeta / cinza,
// com diferenças de luminosidade).
export const USO_COLORS = {
  "hidroelétrica": "#2f6fb0",
  "regadio": "#e0a12a",
  "abastecimento": "#4d9f93",
  "misto": "#8e5bd0",
  "desconhecido": "#8b9096",
};

export const USO_LABELS = {
  "hidroelétrica": "Hidroelétrica",
  "regadio": "Regadio",
  "abastecimento": "Abastecimento",
  "misto": "Misto",
  "desconhecido": "Desconhecido",
};

// Cor do texto dos chips por uso: as cores claras (âmbar/verde-água/cinza)
// precisam de tinta escura para cumprir contraste AA.
export const USO_INK = {
  "hidroelétrica": "#ffffff",
  "regadio": "#3b2a00",
  "abastecimento": "#062e2a",
  "misto": "#ffffff",
  "desconhecido": "#1f2328",
};

export const USO_ORDER = ["hidroelétrica", "regadio", "abastecimento", "misto", "desconhecido"];

export const HIGHLIGHT = PALETTE.related;
export const NOTION_COLOR = PALETTE.notion;

// --- Camadas ---------------------------------------------------------
export const LAYERS = [
  { key: "dams", label: "Barragens", kind: "dams", minzoom: 0, default: true, legendSwatch: "circle", primary: true },
  { key: "dam_geoms", label: "Contorno das barragens", kind: "outline", minzoom: 12, default: true, internal: true, color: "#16324a", legendSwatch: "line" },
  { key: "reservoirs", label: "Albufeiras", kind: "polygon", minzoom: 4, default: true, color: PALETTE.water, legendSwatch: "polygon" },
  { key: "gsw", label: "Ocorrência de água 1984–2021", kind: "raster", minzoom: 0, default: false, color: "#3b8fd6", legendSwatch: "polygon" },
  { key: "plants", label: "Centrais hidroelétricas", kind: "point", minzoom: 6, default: true, color: "#c97a2b", legendSwatch: "circle" },
  { key: "dgeg_plants", label: "Centrais licenciadas (DGEG)", kind: "outline", minzoom: 10, default: false, color: "#7a5c3e", legendSwatch: "polygon" },
  { key: "arquitectura", label: "Arquitectura Aqui", kind: "curated", minzoom: 9, default: true, color: "#8a5a44", legendSwatch: "circle" },
  { key: "sipa", label: "Património (SIPA)", kind: "curated", minzoom: 9, default: false, color: "#7a5c3e", legendSwatch: "circle" },
  { key: "weirs", label: "Açudes", kind: "point", minzoom: 11, default: false, color: "#7fa6bd", legendSwatch: "circle" },
  { key: "substations", label: "Subestações", kind: "point", minzoom: 9, default: false, color: "#8e7cc3", legendSwatch: "circle" },
  { key: "power_lines", label: "Linhas elétricas", kind: "line", minzoom: 8, default: false, color: "#c8892b", legendSwatch: "line" },
  { key: "conduits", label: "Condutas e canais", kind: "line", minzoom: 9, default: false, color: "#4f9aa8", legendSwatch: "line" },
  { key: "pois", label: "Pontos de interesse", kind: "poi", minzoom: 11, default: true, color: "#8a5a44", legendSwatch: "polygon" },
  { key: "submersos", label: "Povoados submersos", kind: "curated", minzoom: 6, default: true, color: CONFIANCA_COLORS.confirmado, legendSwatch: "circle" },
  { key: "bairros", label: "Bairros novos", kind: "curated", minzoom: 7, default: false, color: "#b07aa1", legendSwatch: "circle" },
];

// --- Barragens de fronteira duplicadas (PT/ES) -----------------------
// As barragens, contornos, albufeiras e centrais de fronteira aparecem nos dois
// ficheiros (`*_pt` e `*_es`), porque cada corrida Overpass carimba o seu país no
// mesmo objecto OSM. O mapa remove as cópias (`js/layers.js`) e mantém, para cada
// `dam_id`, o país indicado aqui. O país foi determinado pela localização da
// **central (casa de máquinas)** — que está num só lado — e, sem central, pela
// parede (geocodificação inversa OSM/Nominatim). Ver `docs/03-modelo-dados.md`.
// Tudo o que pertence à barragem (contorno, albufeira, central) segue este país.
export const DAM_COUNTRY_OVERRIDES = {
  "node/8380438013": "ES",     // O Caneiro
  "way/165066319": "PT",       // (sem nome) — Montalegre
  "way/374350504": "ES",       // (sem nome) — Rosal de la Frontera
  "way/374350516": "ES",       // (sem nome) — Rosal de la Frontera
  "way/374350526": "ES",       // (sem nome) — Rosal de la Frontera
  "way/374350527": "ES",       // (sem nome) — Rosal de la Frontera
  "way/374351382": "ES",       // (sem nome) — Rosal de la Frontera
  "way/374355225": "PT",       // (sem nome) — Santo Aleixo da Restauração
  "relation/10298722": "PT",   // Barragem do Abrilongo
  "relation/2520396": "PT",    // Barragem de Picote
  "way/207255601": "ES",       // Salto de Saucelle
  "way/215669321": "ES",       // Salto de Aldeadávila
  "way/53085066": "ES",        // Salto de Castro
  "way/533091902": "PT",       // Barragem de Bemposta
  "way/533221133": "ES",       // Presa da Frieira
  "way/647259841": "ES",       // Presa del Arroyo de la Ribera
  "way/71588050": "PT",        // Barragem de Miranda
  "way/83809634": "ES",        // Central Hidroelétrica de Cedillo
  "way/87078962": "ES",        // Barragem do Chança
};

// --- Ícone das barragens (Parte C) -----------------------------------
export const DAM_ICON = {
  size: 32,          // px do ícone base
  minSize: 0.55,     // multiplicador mínimo (dams sem dados)
  maxSize: 1.15,     // multiplicador máximo (dams grandes)
};

// --- Rede relacionada (C12) ------------------------------------------
export const RELATED = {
  line: 300,   // m — linhas que chegam às centrais
  sub: 400,    // m — subestações nessas ligações
  dim: 0.16,   // opacidade das camadas de rede quando há seleção
};

// --- Hillshade (B10) -------------------------------------------------
// Desligado por omissão: o relevo é dado pelas curvas de nível (`CONTOURS`).
// Continua disponível (e partilha as mesmas tiles de elevação).
export const HILLSHADE = {
  enabled: false,
  tiles: "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
  encoding: "terrarium",
  tileSize: 256,
  maxzoom: 13,
  exaggeration: 0.35,
  attribution: "Relevo: Terrain Tiles (AWS/Mapzen, CC-BY)",
};

// --- Curvas de nível (maplibre-contour) ------------------------------
// Geradas **no browser** a partir das mesmas tiles de relevo do hillshade
// (biblioteca `maplibre-contour`, carregada por CDN em `index.html`). Só
// funciona com ligação à rede; se a biblioteca falhar, o mapa segue sem curvas.
// `terrarium` é o formato nativo do plugin e o das tiles que já usamos.
export const CONTOURS = {
  // As curvas em 2D têm duas metades: a base brute (z10+) e este bloco para os
  // zooms afastados (z3–9), que a base não serve. O ligar/desligar é feito por
  // `base.setContours` + `layers.setLowZoomContours` conforme o pitch.
  enabled: true,
  encoding: "terrarium",   // "terrarium" (AWS/Mapzen) | "mapbox"
  maxzoom: 13,             // zoom máximo das tiles de relevo (igual ao DEM)
  sourceMaxzoom: 15,       // zoom máximo a que o MapLibre pede tiles ao plugin
  worker: true,            // calcular num web worker (não bloqueia o interface)
  cacheSize: 100,          // tiles de relevo guardadas em memória
  timeoutMs: 10000,
  // Intervalos por zoom, em metros: [menor, mestra]. A mestra tem de ser
  // múltipla da menor — é isso que a distingue nas linhas e nos rótulos.
  // Aos zooms mais afastados os intervalos são largos de propósito: linhas de
  // 10 m sobre a Península inteira seriam uma mancha.
  thresholds: {
    3: [500, 1000], 4: [500, 1000], 5: [500, 1000], 6: [200, 1000],
    7: [200, 1000], 8: [200, 500], 9: [100, 500], 10: [100, 500],
    11: [50, 250], 12: [25, 100], 13: [10, 50], 14: [10, 50], 15: [10, 50],
  },
  // Cores por tema (o mapa base é claro ou escuro).
  colors: {
    // Fundo brute (#0d0d0d): linhas de relevo discretas e rótulos legíveis.
    light: { minor: "#4a463f", major: "#6b675f", label: "#b9b3a8" },
    dark: { minor: "#4a463f", major: "#6b675f", label: "#b9b3a8" },
  },
  opacity: 0.45,
  // As tiles de relevo incluem batimetria (cotas negativas no oceano). Só
  // interessam as cotas acima deste valor, para o mar ficar limpo.
  minElevation: 0,
  // Rótulos das cotas: só nas linhas mestras e a partir deste zoom.
  // "Inter Regular" vem dos glyphs da base brute (os estilos do OpenFreeMap só servem Noto).
  labelMinzoom: 12,
  labelFont: "Inter Regular",
};

// --- Destaques (E16) -------------------------------------------------
// Localizados nos dados por nome normalizado (sem acentos, minúsculas).
// São omitidos os que não existirem.
export const FEATURED = [
  // O `id` é a forma segura: evita que " Miranda " case com "Presa Arroyo de
  // la Miranda". O `name` fica como fallback se o id deixar de existir.
  { name: "Alqueva", id: "relation/19463731" },
  { name: "Alto Lindoso", id: "relation/16487197" },
  { name: "Miranda", id: "way/71588050" },
  { name: "Castelo do Bode", id: "way/98711367" },
  { name: "Cabril", id: "relation/10704550" },
  { name: "Alto Rabagão", id: "relation/2449098" },
  { name: "Ribeiradio", id: "way/689172314" },
];

// --- Ficheiros -------------------------------------------------------
export const DATA = {
  manifest: "data/manifest.json",
  notion: "data/notion.json",
  arquitectura: "data/arquitectura_aqui.json",
  arquitecturaMap: "data/arquitectura_aqui_map.json",
  sipa: "data/sipa.json",
  sipaMap: "data/sipa_map.json",
  fichas: "data/cnpgb_fichas.json",
  armazenamento: "data/armazenamento.json",
  fontes: "data/fontes.json",
  porJustificar: "data/por_justificar.json",
};

// --- Índices de imagem histórica (lazy, pedidos só quando a ficha abre) ---
export const HISTORY = {
  fototeca: "data/fototeca_index.json",
  fototecaDir: "data/fototeca/",
  fototecaBuckets: 16,
  commons: "data/commons_index.json",
  commonsDir: "data/commons/",
  commonsBuckets: 16,
  wayback: "data/wayback_releases.json",
  georef: "data/historico/index.json",
  georefDir: "data/historico/",
  // Wayback: a Esri permite visualizar, mas os termos de uso para um site
  // público têm de ser confirmados antes de divulgar esta opção.
};

// --- Ortofoto DGT / PNOA ---------------------------------------------
// WMS 1.3.0 em EPSG:3857, 256 px, sem chave. O prompt e as medições estão
// em docs/10-imagem-aerea-dgt.md; a tabela operacional em docs/12.
// `northOnly` é a série de 2021, que só cobre a zona Norte.
export const ORTHO = {
  minZoomOpacity: 0.3,
  defaultOpacity: 1,
  minzoom: 14,
  maxzoom: 19,
  tileSize: 256,
  northMinLat: 39.6,
  // Fronteira aproximada de Portugal continental (Natural Earth 10m,
  // simplificada; inclui o bojo de Barrancos). Só serve para escolher a fonte.
  ptMainland: [
    [-7.1049, 38.8272], [-7.2704, 38.7375], [-7.3592, 38.4464], [-7.1035, 38.1736],
    [-6.9475, 38.1966], [-7.024, 38.0226], [-7.2727, 37.977], [-7.5297, 37.5672],
    [-7.4076, 37.1649], [-7.8196, 36.9987], [-8.5801, 37.124], [-8.9979, 37.0215],
    [-8.7522, 37.7308], [-8.8087, 37.7229], [-8.8048, 37.9019], [-8.8948, 37.9525],
    [-8.7744, 38.1869], [-8.7951, 38.3592], [-8.9426, 38.4814], [-8.6068, 38.4187],
    [-8.7362, 38.4519], [-8.7733, 38.5653], [-8.7884, 38.4814], [-9.2306, 38.4187],
    [-9.1838, 38.5515], [-9.2527, 38.6655], [-9.1077, 38.6589], [-8.9426, 38.7756],
    [-9.0115, 38.9134], [-8.7651, 39.0977], [-8.9359, 39.0407], [-9.1125, 38.7142],
    [-9.4717, 38.7025], [-9.4975, 38.8098], [-9.3509, 39.1973], [-9.4093, 39.3752],
    [-9.2176, 39.4062], [-9.0904, 39.5793], [-8.8682, 40.1248], [-8.785, 40.1187],
    [-8.9084, 40.2007], [-8.753, 40.6408], [-8.5727, 40.7556], [-8.6684, 40.7475],
    [-8.6553, 40.8449], [-8.7508, 40.6531], [-8.6483, 41.1528], [-8.7372, 41.2497],
    [-8.8305, 41.6716], [-8.6962, 41.722], [-8.8803, 41.7369], [-8.8675, 41.8591],
    [-8.6269, 42.051], [-8.2224, 42.1536], [-8.204, 42.0696], [-8.0951, 42.0409],
    [-8.2317, 41.886], [-8.0935, 41.8067], [-7.9061, 41.9139], [-7.8966, 41.8579],
    [-7.722, 41.8993], [-7.4427, 41.806], [-7.2187, 41.879], [-7.1597, 41.9857],
    [-6.6095, 41.9623], [-6.5242, 41.8674], [-6.5415, 41.6589], [-6.2059, 41.5703],
    [-6.3211, 41.411], [-6.6466, 41.2676], [-6.8044, 41.0644], [-6.9425, 41.016],
    [-6.8162, 40.8568], [-6.8571, 40.4421], [-6.7944, 40.3564], [-7.0431, 40.1814],
    [-6.8797, 40.0092], [-7.0211, 39.694], [-7.5573, 39.6798], [-7.3135, 39.4574],
    [-7.2441, 39.1956], [-6.9857, 39.0668],
  ],
  spainBbox: [-9.6, 35.8, 3.4, 43.9],
  pnoa: {
    service: "https://www.ign.es/wmts/pnoa-ma",
    layer: "OI.OrthoimageCoverage",
    format: "image/jpeg",
    maxzoom: 19,
    attribution: "© IGN España / PNOA (CC-BY 4.0)",
  },
  series: [
    {
      year: 1995, label: "1995", season: "1995",
      service: "https://cartografia.dgterritorio.gov.pt/wms/ortos1995",
      layer: "Ortoimagens1995", format: "image/jpeg",
      attribution: "© DGT / Ortofotos 1995",
    },
    {
      year: 2007, label: "2007", season: "2007",
      service: "https://cartografia.dgterritorio.gov.pt/wms/ortos2007",
      layer: "Ortos2007-RGB", format: "image/jpeg",
      attribution: "© DGT / Ortofotos 2007",
    },
    {
      year: 2010, label: "2010", season: "2010",
      service: "https://cartografia.dgterritorio.gov.pt/wms/ortos2010",
      layer: "Ortos2010-RGB", format: "image/jpeg",
      attribution: "© DGT / Ortofotos 2010",
    },
    {
      year: 2015, label: "2015", season: "2015",
      service: "https://cartografia.dgterritorio.gov.pt/wms/ortos2015",
      layer: "Ortos2015-RGB", format: "image/jpeg",
      attribution: "© DGT / Ortofotos 2015",
    },
    {
      year: 2018, label: "2018", season: "2018",
      service: "https://cartografia.dgterritorio.gov.pt/wms/ortos2018",
      layer: "Ortos2018-RGB", format: "image/png",
      attribution: "© DGT / Ortofotos 2018 (PNG, 256 cores)",
    },
    {
      year: 2021, label: "2021", season: "2021 · só Norte",
      service: "https://cartografia.dgterritorio.gov.pt/wms/ortos2021/service",
      layer: "Ortos2021-RGB", format: "image/png",
      attribution: "© DGT / Ortofotos 2021", northOnly: true,
    },
    {
      year: 2023, label: "2023", season: "abr–out 2023",
      service: "https://ortos.dgterritorio.gov.pt/wms/ortosat2023",
      layer: "ortoSat2023-CorVerdadeira", format: "image/jpeg",
      attribution: "© DGT / OrtoSat 2023 (© Airbus / Inforgeo)",
    },
    {
      year: 2025, label: "2025", season: "mar–jul 2025",
      service: "https://geo.dgterritorio.gov.pt/wms/ortos2025/service",
      layer: "Ortos2025-RGB", format: "image/jpeg",
      attribution: "© DGT / Ortofotos 2025",
    },
  ],
};

// --- JRC Global Surface Water (1984–2021) ----------------------------
// Tiles públicos do JRC/Google; CORS `*`, PNG, até z13 (acima amplia).
// Atribuição obrigatória: © EC JRC / Google — Global Surface Water.
export const GSW = {
  key: "gsw",
  label: "Ocorrência de água 1984–2021",
  tiles: [
    "https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png",
  ],
  tileSize: 256,
  minzoom: 0,
  maxzoom: 13,
  attribution: "© EC JRC / Google — Global Surface Water (1984–2021)",
  legend: "% do tempo com água (1984–2021)",
};

// --- Clustering (despoluição em zoom baixo) --------------------------
// Nota: o clustering do MapLibre revelou-se pouco fiável neste ambiente
// (o worker não produzia tiles). Fica configurável e DESLIGADO por defeito;
// a despoluição é feita pela colocação anti-colisão dos símbolos.
// Ativa com `enabled: true` se confirmar que funciona no teu browser.
export const CLUSTER = { enabled: false, radius: 46, maxZoom: 12 };

// --- Chaves de armazenamento local -----------------------------------
export const STORAGE = {
  theme: "ar-theme",
  welcome: "ar-welcome-seen",
  ortho: "ar-ortho",
  orthoOpacity: "ar-ortho-opacity",
  orthoGray: "ar-ortho-gray",
  draw: "ar-draw",
};
