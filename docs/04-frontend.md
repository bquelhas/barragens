---
type: Referência
title: "04 — Frontend"
description: "Página, módulos JS, camadas do mapa, interações, estado no URL e acessibilidade."
tags: [frontend, maplibre]
---

# 04 — Frontend

O site é **HTML + CSS + JavaScript vanilla** (módulos ES), sem framework e sem
passo de build. Carrega **MapLibre GL JS**, o **maplibre-contour** (curvas de
nível) e as fontes via CDN.

## 1. Estrutura

```
index.html        Markup: barra, gaveta, legenda, ficha, modais, mapa
css/style.css     Estilos (tokens em :root, modo escuro, responsivo)
js/main.js        Arranque, tema, mapa, estado no URL, orquestração
js/config.js      Configuração central
js/layers.js      Camadas, filtros, seleção/destaques, modo só-ortofoto
js/ortho.js       Ortofoto DGT: data, opacidade, cinza, comparação
js/draw.js        Desenho de polígonos e exportação .osm/.geojson
js/history.js     Imagem histórica: Webfototeca, Commons e georreferenciação
js/panel.js       Gaveta, filtros, legenda, fichas
sw.js             Service worker da ortofoto (fila, retry, cache)
js/search.js      Pesquisa (ignora acentos)
js/discover.js    Boas-vindas + lista "No mapa"
js/utils.js       Utilitários
```

## 2. Arranque (`main.js`)

```mermaid
sequenceDiagram
    participant M as main.js
    participant C as config.js
    participant D as data/
    participant ML as MapLibre

    M->>C: lê PROJECT/MAP/LAYERS
    M->>M: aplica tema (localStorage ou prefers-color-scheme)
    M->>D: fetch manifest.json + notion.json
    M->>M: mostra aviso de amostra (se aplicável)
    M->>ML: cria mapa (estilo claro/escuro, centro/zoom iniciais)
    ML-->>M: style.load
    M->>M: onMapReady()
    M->>ML: init camadas + filtros por defeito
    M->>M: liga pesquisa, painel, descoberta
    M->>M: abre barragem do hash (#dam=…) se existir
    M->>M: setInterval(verifica atualizações, 60s)
```

Pontos-chave:

- **Tema**: guardado em `localStorage` (`STORAGE.theme`); alternativa ao
  `prefers-color-scheme`. Trocar de tema reescreve o estilo do mapa
  (`setStyle`) e reconstrói as camadas (`rebuildAfterStyleChange`).
- **Estado no URL** (`parseHash`/`writeHash`): `#map=z/lat/lon&dam=tipo/id`.
  Atualizado em `moveend`/`zoomend` e ao selecionar/fechar uma ficha. Torna o
  estado partilhável e recarregável.
- **Atualização automática**: a cada 60 s relê o `manifest.json`; se o
  `generated_at` mudou, recarrega `notion.json` e todas as camadas
  (`reloadData`).
- **`?debug=1`**: expõe o mapa em `window.__map`.

### Clique no mapa (prioridade)

Um único handler de clique resolve os alvos por ordem:

```mermaid
flowchart LR
    C[Clique] --> A{cluster?} -->|sim| Z[zoom do cluster]
    A -->|não| B{barragem?} -->|sim| O[Abre ficha da barragem]
    B -->|não| D{albufeira?} -->|sim| R[Ficha da barragem associada<br/>ou cartão de albufeira]
    D -->|não| E{POI?} -->|sim| P[Cartão do POI]
    E -->|não| F{curado?} -->|sim| Q[Cartão submerso/bairro]
    F -->|não| G{barragem a <=22px?} -->|sim| O
    G -->|não| H[Fecha a ficha]
```

A regra "barragem mais próxima ≤ 22 px" (`nearestDam`) garante que os ícones
continuam clicáveis mesmo sobrepostos (substitui o clustering).

## 3. Camadas (`layers.js`)

### Modelo de camadas

Cada camada é descrita em `LAYERS` (`config.js`) com `key`, `label`, `kind`
(`dams`, `point`, `line`, `polygon`, `outline`, `poi`, `curated`), `minzoom`,
`default`, `color` e `legendSwatch`.

Estado interno (`state`): `loaded`, `loading`, `data`, `visible`, `filters`,
`selectedDam`, `selectedReservoir`, `selectedFid`, `hoverFid`, `fidByDam`,
`damByFid`.

### Carregamento

- `loadLayerData(key)` lê os ficheiros de `manifest.layers[key]` com
  `?v=<generated_at>` (invalidação de cache).
- Para `dams`: aplica o Notion (`attachNotion`), calcula tamanhos
  (`computeDamSizes` → `dsize` + `fid`) e constrói índices `dam_id ↔ fid`.
- `ensureLayer` é idempotente e protege contra carregamentos concorrentes.

### Estilos notáveis

- **Ícones de barragem**: um SVG por `uso`, rasterizado em canvas por
  `ensureDamIcons` (`damicon-<uso>`), dimensionado por `dsize`. Anel dourado
  para quem tem página Notion (camada `dams-notion`).
- **Mapa base atenuado** (`attenuateBaseMap`): baixa a opacidade de POIs e
  estradas secundárias do estilo do OpenFreeMap (heurística por id/tipo,
  defensiva).
- **Curvas de nível** (`addContours`): a biblioteca `maplibre-contour` (CDN em
  `index.html`) gera tiles vetoriais de isolinhas **no browser**, a partir das
  mesmas tiles de relevo Terrarium — sem servidor e sem ficheiros no repositório.
  Camadas `contours-lines` e `contours-labels` (cotas só nas linhas mestras, a
  partir de `labelMinzoom`); intervalo por zoom em `CONTOURS.thresholds`. Sem
  cotas negativas (batimetria): o mar fica limpo. Cores por tema.
- **Relevo** (`addHillshade`): camada `hillshade` sobre a mesma fonte de
  elevação — **desligada por omissão** (`HILLSHADE.enabled: false`).
- **Destaque da albufeira** (`buildReservoirHighlight`): source/layers próprios
  filtrados por `reservoir_id`.
- **Rede elétrica relacionada** (`buildRelatedHighlight`): `src-related` +
  halo/linha/ponto em âmbar.

### Filtros (`applyFilters`)

Três eixos, aplicados por `setFilter`: país (`country`), uso (`uso ∈ usos`, quando
nem todos os usos estão activos) e "só com Notion" (`has notion_url`). Cada camada
recebe a combinação que lhe compete:

| Grupo | Camadas | Filtro aplicado |
| --- | --- | --- |
| Barragens | `dams-points`, `dams-selected`, `dams-notion` | país + uso + Notion |
| Pertencem a uma barragem (`DAM_LAYERS`) | `dam_geoms-line/-fill`, `reservoirs-fill/-outline`, `plants-point`, `submersos-point/-label`, `bairros-point/-label` | país + uso + Notion |
| Só país (`COUNTRY_LAYERS`) | `weirs-point`, `substations-point`, `power_lines-line`, `conduits-line`, `pois-fill/-line/-label` | só país |

- **Ligação à barragem (`linkToDams`).** As feições das camadas do 2.º grupo não
trazem por si os atributos que os filtros usam, logo recebem-nos da barragem
associada: por `dam_id` (contornos, albufeiras, povoados do Notion), pelos
`plant_ids` da barragem (**centrais**, que não têm `dam_id`) ou pelo **nome** da
barragem (povoados curados, que só trazem `barragem`). O índice é `damIndex()`
(por `dam_id`, por central e por nome) e é reconstruído só quando os dados das
barragens mudam.
- **O país segue a barragem.** Nas camadas que *pertencem* à barragem
  (`COUNTRY_FROM_DAM`: contorno, albufeira, central) o `country` é **substituído**
  pelo da barragem. Os povoados curados **não** entram nesta regra: o seu `pais` é
  um facto próprio e há aldeias espanholas submersas por barragens de fronteira
  (sobe para `country` só quando falta).
- **Duplicados de fronteira.** As barragens, contornos, albufeiras e centrais de
  fronteira aparecem em `*_pt` e `*_es` (cada corrida Overpass carimba o seu país
  no mesmo objecto). `dedupe`/`dedupeDams` (em `loadLayerData`) deixam **uma**
  feição por chave estável (`dam_id`, `reservoir_id`, `tipo/id`); o país da
  barragem duplicada vem de `DAM_COUNTRY_OVERRIDES` (`js/config.js`). Ver
  [03 — Modelo de dados](03-modelo-dados.md#5-objectos-de-fronteira-duplicados).
- **Ordem obrigatória — antes de criar a fonte.** O MapLibre gera as *tiles* de
  uma fonte GeoJSON **uma só vez**, quando o `data` é definido, e não volta a ver
  propriedades acrescentadas depois. Por isso `linkToDams` corre em
  `doEnsureLayer`, **antes** de `addGeneric`/`addDams` criarem a fonte. Ligar
  depois (como no `applyFilters`) não chega: as *tiles* já não têm os atributos e
  os filtros nunca encontram nada.
- **Camadas sem barragem.** Uma albufeira ou central sem barragem associada fica
  com `uso = "desconhecido"` (tal como as barragens sem tags de uso) e só aparece
  quando esse uso está selecionado; a infraestrutura auxiliar segue apenas o país.
- **Nomes ambíguos.** `damKey` normaliza (sem acentos, sem prefixos
  `barragem`/`albufeira`/`encoro`/`embalse`, pontuação→espaço) e o índice dá
  prioridade ao **nome próprio** da barragem; só depois ao `reservoir_name`. Numa
  cascata de barragens a albufeira pode ter o nome da barragem seguinte — ver
  `docs/06-notion.md`.
- Os destaques de seleção (`reservoirs-highlight*`) e a rede relacionada não
  são filtrados.

### Seleção e destaques

- `selectDam(damId, reservoirId)`: marca `feature-state selected` (via `fid`),
  filtra o destaque da albufeira e **esbate a rede** (`dimNetwork`).
- `highlightRelated(dam)`: calcula, em memória, as centrais associadas, as
  linhas que lhes chegam (≤ 300 m) e as subestações nessas ligações (≤ 400 m),
  e desenha-as em `src-related`. Devolve nomes/contagens para a ficha.

### Reconstrução e recarga

- `rebuildAfterStyleChange()`: chamado após troca de tema; recria tudo a partir
  dos dados já em memória.
- `reloadData()`: remove tudo e recarrega do disco (usado na atualização
  automática).

## 4. Painel (`panel.js`)

- **Gaveta** com abas **"Camadas"**, **"No mapa"**, **"Ortofoto"** e
  **"Desenho"**, filtrável por país, uso e Notion; lista de camadas com
  *swatch* e `minzoom`. O filtro **Só com página Notion** vem ativo e o mapa
  abre centrado em Portugal continental.
- **Legenda** compacta e sempre visível (só categorias ativas).
- **Fichas** (bottom sheet em telemóvel, 3 posições: `collapsed`/`half`/`full`):
  - `showDetail` — ficha de barragem: capa (foto Notion ou *fallback* na cor do
    uso), chips (país/rio/uso), grelha de factos, botão **Ver no Notion**,
    **aldeias submersas e bairros ligados** (ligados por `dam_id`; se faltar,
    pelo nome da barragem-mãe), secção **Contribuir** (Copiar ID), `<details>`
    técnico e links OSM/Wikidata/Wikipédia.
  - `showReservoir`, `showPoi`, `showCurated` — cartões de albufeira, POI e
    povoado/bairro (com `confianca` e `ressalva`).
- `copyId` usa `navigator.clipboard` com *fallback* para `<textarea>`.

### 4.1 Ortofoto (`ortho.js`)

- Aba **"Ortofoto"** (ou botão no topo): `<select>` de datas 1995–2025,
  opacidade 0,3–1, cinza, **só ortofoto** e comparação A/B com divisor.
- Estado em `?orto=YYYY` (+ `ortoB`/`cmp`/`cmpPct`/`ortoOp`/`ortoGray`/
  `ortoOnly`); a ortofoto **arranca desligada** e só o URL a liga. O botão 🔗
  (ou “Partilhar esta vista”) copia o link completo; o hash da vista preserva
  a query.
- DGT em Portugal continental (com margem de ~0,12° na fronteira), nada em
  Espanha/ilhas/mar; 2021 só a
  norte de 39,6; ortofoto a partir do zoom 14.
- A raster fica acima do mapa base e abaixo dos vetores; o crédito
  (`#ortho-credit`) acompanha a série e o cinza.
- `sw.js` limita a 3 pedidos em voo, repete com backoff e guarda 14 dias em
  Cache Storage. Detalhe em [`12-ortofoto-datas.md`](12-ortofoto-datas.md).

### 4.2 Desenho (`draw.js`)

- Aba **"Desenho"** (ou botão de lápis no topo, escondido no telemóvel):
  polígonos estilo iD/JOSM com vértices, fecho por duplo clique/Enter,
  arrasto de vértices e do polígono.
- Tipos com presets OSM (`natural=water` + `water=reservoir`, floresta,
  sítio histórico, etc.) e campos para `name`, `start_date`, `end_date`,
  `source` e `note`.
- Guarda em `localStorage` (`ar-draw`); exporta `.osm` (IDs negativos para o
  JOSM) e `.geojson`; importa GeoJSON.
- As camadas de desenho entram acima da ortofoto e dos vetores e não são
  escondidas pelo modo **só ortofoto**.
- Começar a desenhar desliga a comparação A/B. Fluxo completo em
  [`13-desenho-osm-ohm.md`](13-desenho-osm-ohm.md).

### 4.3 Imagem histórica (`history.js`)

- A ficha pede os índices só ao abrir: `data/fototeca/` (16 buckets),
  `data/commons*` e `data/historico/index.json`.
- Webfototeca: linha do tempo, miniaturas lazy, selo “antes da barragem”,
  lightbox e `footprint` no mapa. As imagens são carregadas da DGT, não
  copiadas.
- Commons: galeria com autor, licença e link; a primeira foto serve de capa se
  não houver imagem Notion.
- Georreferenciação: WebP local + cantos no `index.json`; selector/opacidade e
  overlay `image` no mapa. Detalhe em
  [`14-imagem-historica.md`](14-imagem-historica.md).
- A ortofoto ganhou os grupos **Esri Wayback** no selector (e na comparação
  A/B); a camada **JRC GSW** é uma raster opcional por baixo das albufeiras.

## 5. Pesquisa (`search.js`)

- Índice construído a partir das barragens (nome, `name_pt`, `name_es`, **rio**)
  e das albufeiras (nome/`name_pt`/`name_es`).
- Compara texto **normalizado** (sem acentos, minúsculas).
- Pontuação: igual (0) < começa-por (1) < contém (2); desempata por nome.
- Limite de 12 resultados, navegação por teclado (↑/↓/Enter/Esc).

## 6. Descoberta (`discover.js`)

- **Boas-vindas** (primeira visita, recordada em `localStorage`; reabrível pelo
  botão "?"): nome/subtítulo, contadores por país (via `counts_by_country`) e
  destaques clicáveis (`FEATURED`, localizados por nome ou `id`).
- **Lista "No mapa"**: barragens no *viewport* (atualiza em `moveend`, com
  debounce), ordenável por nome/altura/ano/potência, limitada a **200** itens
  com aviso "aproxima para ver mais". Clicar/hover sincroniza com o mapa.

## 7. Utilitários (`utils.js`)

`normalize` (sem acentos) · `escapeHtml` (segurança de texto OSM/Notion) ·
`fmtNumber` (`pt-PT`) · `debounce` · `fetchJson` (com fallback) ·
`distanceM` / `segmentDistanceM` / `distanceToGeometryM` / `pointOf`
(geometria aproximada para o destaque da rede).

## 8. Interface e identidade

- **Nome**: *Águas Represadas* (`PROJECT.name`, fácil de trocar).
- **Tipografia**: *Fraunces* (títulos) + *Inter* (UI).
- **Paleta**: betão/água/xisto/granito em tokens CSS (`:root`) com modo escuro.
  Cores de uso escolhidas para contraste AA e distinção em deuteranopia.
- **Responsivo**: gaveta em ecrã inteiro e ficha em *bottom sheet* em ecrãs
  < 780 px; alvos de toque ≥ 44 px; `prefers-reduced-motion` respeitado.
- **Acessibilidade**: `aria-*`, foco visível, `aria-live` na ficha.

## 9. Onde mudar

| Quero mudar… | Ficheiro / constante |
| --- | --- |
| Nome | `js/config.js` → `PROJECT` |
| Centro/zoom, estilos do mapa base | `js/config.js` → `MAP` |
| Cores de uso / confiança | `js/config.js` → `USO_COLORS`, `CONFIANCA_COLORS` |
| Camadas, `minzoom`, visibilidade inicial | `js/config.js` → `LAYERS` |
| Relevo/hillshade (ligar/desligar, exagero) | `js/config.js` → `HILLSHADE` |
| Curvas de nível (intervalos por zoom, cores, opacidade) | `js/config.js` → `CONTOURS` |
| Clustering | `js/config.js` → `CLUSTER.enabled` |
| Destaques (boas-vindas) | `js/config.js` → `FEATURED` |
| Tamanho/raios da rede relacionada | `js/config.js` → `DAM_ICON`, `RELATED` |
| Cores/superfícies/tipografia | `css/style.css` (`:root` e `[data-theme="dark"]`) |
| Linha do tempo (capacidade construída e água guardada) | `js/timeline.js`; dados em `scripts/fetch_armazenamento.py` |
| Filtros por década, altura e rio | `js/panel.js` (`getFilters`), `js/layers.js` (`f_ano`, `f_alt`, `f_rio`) |
| Offline e instalação | `sw.js`, `manifest.webmanifest` |
| Posição real dos bairros | `data/bairros_posicoes.json` |
| Ficha de cada bairro, tirada das teses | `data/bairros_fichas.json` |

O património e as fichas técnicas (`data/cnpgb_fichas.json`) só são pedidos
quando se abre uma barragem.
