---
type: Referência
title: "08 — Referência de configuração"
description: "Parâmetros de scripts/config.py e js/config.js."
tags: [configuracao]
---

# 08 — Referência de configuração

A configuração está centralizada em dois ficheiros que se **espelham**:

- `scripts/config.py` — pipeline Python.
- `js/config.js` — frontend.

## 1. `scripts/config.py`

### Caminhos

| Nome | Valor | Descrição |
| --- | --- | --- |
| `ROOT` | raiz do repositório | `Path` do projeto |
| `DATA_DIR` | `ROOT / "data"` | Onde se escrevem os dados |
| `SCRIPTS_DIR` | `scripts/` | Pasta dos scripts |
| `FIXTURES_DIR` | `scripts/fixtures` | Amostra offline |
| `LAST_GOOD_FILE` | `data/manifest.json` | Memória da última extração boa |

### Overpass

| Nome | Predefinição | Descrição |
| --- | --- | --- |
| `OVERPASS_ENDPOINTS` | 4 espelhos | Rodam por ordem aleatória |
| `USER_AGENT` | identificado | **Muda para o teu contacto antes de publicar** |
| `OVERPASS_TIMEOUT` | `900` s | Timeout do servidor Overpass |
| `HTTP_TIMEOUT` | `600` s | Timeout do cliente HTTP |
| `MAX_RETRIES` | `5` | Tentativas por query |
| `BACKOFF_BASE` | `15` s | Base do backoff exponencial |
| `BACKOFF_MAX` | `180` s | Teto do backoff |
| `PAUSE_BETWEEN_QUERIES` | `8` s | Pausa entre pedidos (política de uso) |

### Âmbito geográfico

| Nome | Descrição |
| --- | --- |
| `COUNTRIES` | `PT`/`ES` → expressão de área Overpass (`ISO3166-1`, `admin_level=2`) |
| `SUBDIVISION` | Fallback por divisões (PT `admin_level=6`, ES `admin_level=4`) |

### Camadas e raios

| Nome | Descrição |
| --- | --- |
| `BASE_LAYERS` | Query Overpass por camada base (dams, weirs, reservoirs) |
| `INFRA_LAYERS` | Query por camada de infraestrutura (plants, substations, power_lines, conduits, rivers) |
| `INFRA_RADIUS_M` | Raio do `around` por camada de infra (todos `3000` m, incluindo `rivers`) |

### Associação e classificação

| Nome | Valor | Descrição |
| --- | --- | --- |
| `RESERVOIR_NEAR_M` | `200` | Barragem "toca" a albufeira |
| `RESERVOIR_FALLBACK_M` | `200` | Albufeira mais próxima aceitável |
| `PLANT_NEAR_M` | `2000` | Central associada |
| `RIVER_NEAR_M` | `3000` | Curso de água nomeado (`river`/`stream`) associado à barragem |
| `SUBSTATION_KEEP_M` | `3000` | Subestações a manter |
| `CONDUIT_KEEP_M` | `3000` | Condutas a manter |
| `LINE_KEEP_M` | `3000` | Linhas elétricas a manter |
| `METRIC_CRS` | `EPSG:3035` | Projeção métrica (ETRS89/LAEA Europe) |
| `USO_VALUES` | lista | Ordem dos valores de `uso` |

### POIs (camada curada)

| Nome | Descrição |
| --- | --- |
| `POIS` | Lista curada (`osm`, `name`, `kind`, `descricao`, `dam_id`, `notion_url`) |
| `POI_SIMPLIFY_M` | `1.5` — tolerância de simplificação dos POIs |

### Simplificação e saída

| Nome | Valor | Descrição |
| --- | --- | --- |
| `SIMPLIFY_TOLERANCE_M` | por camada | Douglas–Peucker (m): dams 0, dam_geoms 2, reservoirs 20, power_lines 40, conduits 30, bairros 10 |
| `MIN_RESERVOIR_AREA_HA` | `5.0` | Área mínima de albufeira (se não ligada a barragem) |
| `MIN_DAM_SIZE_M` | `15.0` | Tamanho mínimo de barragem sem nome/álveo/central |
| `GENERIC_DAM_NAMES` | conjunto | Nomes que não identificam a barragem ("Presa", "Azud", "Compuerta", …); contam como sem nome |
| `COORD_DECIMALS` | `5` | Casas decimais das coordenadas (~1 m) |
| `MIN_AREA_M2` | `1.0` | Descarta polígonos degenerados |
| `MIN_LEN_M` | `1.0` | Descarta linhas degeneradas |
| `SPLIT_THRESHOLD_BYTES` | `1_500_000` | **Não usado atualmente** — reservado para futura divisão por tamanho (a escrita já é sempre por país) |

### Validação

| Nome | Valor | Descrição |
| --- | --- | --- |
| `MIN_DAMS_RATIO` | `0.8` | Nova extração ≥ 80 % das barragens anteriores |

### Notion

| Nome | Valor | Descrição |
| --- | --- | --- |
| `NOTION_ID_PROPERTY` | `"ID Mapa"` | Propriedade de texto com o `dam_id` |
| `NOTION_COVER_PROPERTY` | `"Foto"` | Propriedade da capa |
| `NOTION_SUMMARY_PROPERTY` | `"Resumo"` | Propriedade do resumo |
| `NOTION_PUBLIC_DOMAIN` | `"notion.site"` | Domínio para converter URLs internas |
| `NOTION_OSM_OVERRIDES` | `{}` (15 entradas) | Ligações **manuais** e **correções** página → `tipo/id` do OSM (nome ambíguo, sem correspondência, id errado, aldeia/bairro sem barragem-mãe). A lista manda: corrige o valor da página quando difere. Usada por `fetch_notion.py`, `push_notion_osm.py` e `fetch_lost_cities.py` |
| `DAM_COUNTRY_OVERRIDES` | 19 entradas | País (PT/ES) das barragens de fronteira duplicadas; espelho Python de `DAM_COUNTRY_OVERRIDES` em `js/config.js`. Usado para escolher o ponto/país da cópia certa ao ancorar aldeias e bairros |
| `LOST_CITY_REGION_WORDS` | `norte`, `centro`, … | Valores de `Localização` que nunca são geocodificados; sem `Coordenadas`, o ponto é ancorado na barragem |
| `LOST_CITY_MAX_KEEP_KM` | `50.0` | Distância máxima (km) entre o ponto geocodificado e a barragem-mãe; acima disso, ancora-se e escreve-se ressalva |

> O `build_data.py` define ainda `LAYER_KEYS` (camadas que o manifest pode
> anunciar) e `CURRENT_COUNTRIES` (países da execução atual).

## 2. `js/config.js`

### Identidade

| Nome | Descrição |
| --- | --- |
| `PROJECT` | `name`, `subtitle` |

### Mapa

| Nome | Predefinição | Descrição |
| --- | --- | --- |
| `MAP.center` | `[-7.9, 39.55]` | Centro (Portugal continental) |
| `MAP.zoom` | `5.8` | Zoom inicial (Portugal inteiro; MapLibre v6 usa tiles de 512 px) |
| `MAP.minZoom` / `maxZoom` | `3` / `18` | Limites |
| `MAP.styles.light` / `dark` | OpenFreeMap | Estilos do mapa base |
| `MAP.attribution` | OSM | Atribuição obrigatória |

### Paleta e cores

| Nome | Descrição |
| --- | --- |
| `PALETTE` | `water`, `waterOutline`, `waterSelected`, `related`, `notion`, `poi`, `submerged`, `cluster` |
| `USO_COLORS` / `USO_INK` / `USO_LABELS` / `USO_ORDER` | Cores de fundo, cor do texto (contraste AA), rótulos e ordem dos usos |
| `CONFIANCA_COLORS` / `CONFIANCA_LABELS` / `CONFIANCA_ORDER` | Grau de confiança dos povoados submersos |
| `HIGHLIGHT`, `NOTION_COLOR` | Cores de destaque |

### Camadas

`LAYERS` — lista de camadas com:

| Campo | Descrição |
| --- | --- |
| `key` | Identificador (igual ao do manifest) |
| `label` | Rótulo na UI |
| `kind` | `dams` \| `point` \| `line` \| `polygon` \| `outline` \| `poi` \| `curated` \| `raster` |
| `minzoom` | Zoom mínimo de visibilidade |
| `default` | Visível ao arrancar? |
| `color` | Cor base |
| `legendSwatch` | Forma na legenda (`circle`/`line`/`polygon`) |
| `internal` | (`true` para `dam_geoms`) segue a visibilidade de `dams` |
| `primary` | (`true` para `dams`) camada principal |

### Outros

| Nome | Descrição |
| --- | --- |
| `DAM_COUNTRY_OVERRIDES` | País (PT/ES) das 19 barragens de fronteira duplicadas, por `dam_id`. O frontend remove as cópias e mantém este país. Ver [03 — Modelo de dados](03-modelo-dados.md#5-objectos-de-fronteira-duplicados) |
| `CONTOURS` | Curvas de nível (`maplibre-contour`): limiares por zoom, cores, rótulos |
| `HILLSHADE` | Relevo sombreado (desligado por omissão) |
| `DAM_ICON` | `size` (px), `minSize`, `maxSize` — dimensionamento do ícone |
| `RELATED` | `line` (300 m), `sub` (400 m), `dim` (0.16) — destaque da rede |
| `HILLSHADE` | `enabled` (`false`), `tiles`, `encoding`, `tileSize`, `maxzoom`, `exaggeration`, `attribution` |
| `CONTOURS` | `enabled`, `encoding`, `maxzoom`, `sourceMaxzoom`, `worker`, `cacheSize`, `timeoutMs`, `thresholds` (intervalos por zoom, em metros), `colors` (claro/escuro), `opacity`, `minElevation`, `labelMinzoom`, `labelFont` |
| `FEATURED` | Destaques do ecrã de boas-vindas (por `name` ou `id`) |
| `DATA` | `manifest`, `notion` (caminhos) |
| `HISTORY` | Índices lazy da imagem histórica: `fototeca`, `fototecaDir`, `fototecaBuckets`, `commons`, `commonsDir`, `commonsBuckets`, `wayback`, `georef` |
| `GSW` | Camada JRC: `tiles`, `maxzoom` (13), `attribution`, `legend` |
| `ORTHO` | Séries DGT, PNOA, `ptMainland`, zoom mínimo/máximo e opacidade |
| `CLUSTER` | `enabled` (`false`), `radius`, `maxZoom` |
| `STORAGE` | Chaves de `localStorage` (`theme`, `welcome`, `ortho*`, `draw`) |

## 3. O que se espelha entre os dois

Alguns valores existem em ambos os ficheiros e devem ser mantidos coerentes:

- **Intervalos de associação** (raios) influenciam que features existem;
  o frontend assume que já vêm resolvidas nos dados.
- **Cores e rótulos de `uso`** são definidos no frontend (`USO_COLORS`), mas a
  *ordem* dos valores espelha `USO_VALUES` do backend.
- **Limiares** (área mínima de albufeira, tamanho mínimo de barragem) são do
  backend; o frontend não os repete.
