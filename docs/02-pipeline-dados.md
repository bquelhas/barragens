# 02 — Pipeline de dados

O pipeline transforma elementos do OpenStreetMap em GeoJSON leve para o site.
Há **dois caminhos** equivalentes, que produzem exatamente os mesmos ficheiros:

| Caminho | Script | Fonte | Uso |
| --- | --- | --- | --- |
| Overpass | `scripts/build_data.py` | Overpass API | local, dados pequenos/experimentais |
| Geofabrik (.pbf) | `scripts/build_data_pbf.py` | extract oficial do país | **usado pela automação** (fiável) |

O `build_data_pbf.py` **reutiliza** as funções de `build_data.py`
(associação, correção pelo nome, classificação de uso, filtragem e escrita em
`data/`). Em particular, chama `apply_name_links` tal como o caminho Overpass —
sem isso a correção em cascata perdia-se nas extrações semanais.

## 1. Fluxo geral

```mermaid
flowchart TD
    A[Extrair elementos por camada] --> B[Converter para geometria shapely]
    B --> C[Agrupar barragens iguais]
    C --> D[Associação espacial:<br/>albufeira + centrais]
    D --> E[Classificar uso]
    E --> F[Corrigir ligação por nome<br/>apply_name_links]
    F --> G[Filtrar barragens irrelevantes]
    G --> H[Ligar/filtrar albufeiras]
    H --> I[Filtrar infraestruturas por proximidade]
    I --> J[Simplificar + arredondar]
    J --> K[Escrever data/*.geojson por país]
    K --> L[Reconstruir manifest.json]
    L --> M{Validação:<br/>>= 80% das barragens?}
    M -- não --> N[Abortar sem commit]
    M -- sim --> O[Fim]
```

## 2. Camadas extraídas

Definidas em `scripts/config.py` (`BASE_LAYERS` e `INFRA_LAYERS`).

### Camadas base (todo o país)

| Camada | Tags OSM |
| --- | --- |
| `dams` | `waterway=dam` |
| `weirs` | `waterway=weir` |
| `reservoirs` | `natural=water` + `water=reservoir`; `landuse=reservoir` |

### Camadas de infraestrutura (raio à volta das barragens)

| Camada | Tags OSM | Raio |
| --- | --- | --- |
| `plants` | `power=plant`/`generator` + `plant:source`/`generator:source` ∈ {`hydro`, `water`} | 3 km |
| `substations` | `power=substation` | 3 km |
| `power_lines` | `way[power=line]` | 3 km |
| `conduits` | `man_made=pipeline` + `substance=water`; `waterway` ∈ {`pressurised`, `canal`, `spillway`}; `lock=yes` | 3 km |
| `rivers` | `waterway` ∈ {`river`, `stream`} + `name` (só para preencher `river`; não é publicado) | 3 km |

> No OSM a tag correta para hidroelétricas é `plant:source=hydro`; aceita-se
> também `water` por robustez.

## 3. Extração Overpass (`build_data.py`)

1. **Query por área** (`ql_area`): usa a área administrativa do país
   (`area["ISO3166-1"="PT"][admin_level=2]`).
2. **Query de infraestrutura** (`ql_around`): usa `around` em torno das
   barragens (e das centrais, para subestações e linhas).
3. **Fallback por subdivisões**: se a query por país der *timeout*, divide por
   distritos (PT, `admin_level=6`) ou comunidades autónomas (ES,
   `admin_level=4`) via `overpass.discover_subareas`.
4. **Infraestruturas**: vão sempre por subdivisões (a query `around` sobre
   todas as barragens do país é demasiado pesada para a Overpass pública).

O cliente `overpass.py` roda por **vários espelhos**, com **retries** e
**backoff exponencial** com *jitter*, e faz pausas entre pedidos (política de
uso). O `User-Agent` identificado é obrigatório (`config.USER_AGENT`).

### Modo offline (`--offline`)

Lê fixtures locais em `scripts/fixtures/<CC>_<camada>.json` (amostra pequena,
sem rede). Útil para testar o pipeline e o site sem tocar na internet.

## 4. Extração Geofabrik (`build_data_pbf.py`)

1. **Descarrega** o extract do país (`portugal-latest.osm.pbf`,
   `spain-latest.osm.pbf`) para cache (`/tmp/osm-cache`, ou `OSM_CACHE`).
2. **Processa** com `pyosmium` (`osmium.SimpleHandler`) filtrando em memória
   pelas mesmas tags.
3. **Índice de nós:** `OSM_IDX` controla o índice de localizações. Por omissão
   `flex_mem` (RAM); a automação usa `sparse_file_array,/tmp/osm-node.cache`
   (ficheiro) para poupar RAM em países grandes.

```bash
python scripts/build_data_pbf.py --countries PT          # Portugal
python scripts/build_data_pbf.py --countries PT,ES       # ambos
python scripts/build_data_pbf.py --countries PT --skip-infra
```

## 5. Agrupamento de barragens (`build_dams`)

Uma barragem pode aparecer como várias features OSM (linha + área + nó).

- Agrupa features a **≤ 300 m** cujo **nome normalizado coincide** (ou uma
  delas não tem nome), com *union-find* e um índice espacial `STRtree`.
- Escolhe a feature "primária" (com nome e mais tags) e junta as tags em falta.
- Guarda a melhor geometria (prioridade `relation > way > node`) e calcula um
  **ponto representativo** (`representative_point`, garantidamente dentro).
- `dam_id` = `"{osm_type}/{osm_id}"` da feature primária.
- `members` lista todos os `tipo/id` agrupados.
- O `osm_id` das features vindas de `area()` é descodificado (`a.id >> 1`),
  porque o `pyosmium` codifica as áreas como `2n` (malha fechada) e `2n+1`
  (relação). Guardamos sempre o id real do OSM.

A normalização de nome remove acentos e prefixos comuns
("barragem de/da/do", "presa de/del", "embalse de/del").

## 6. Associação espacial e classificação (`associate`)

Para cada barragem calcula-se, em **coordenadas métricas** (EPSG:3035):

- **`reservoir_id`** — albufeira que interseta o ponto (buffer de 30 m) ou cuja
  distância ≤ `RESERVOIR_NEAR_M` (200 m); caso contrário, a mais próxima a
  ≤ `RESERVOIR_FALLBACK_M` (200 m). Guarda também `reservoir_name` e
  `reservoir_area_ha`.
- **`plant_ids`** — centrais hidroelétricas a ≤ `PLANT_NEAR_M` (2 km). Soma a
  potência máxima (`plant:output:electricity`/`generator:output:electricity`)
  em `plant_power_mw`.
- **`uso`** — classificação por prioridade:

```mermaid
flowchart TD
    S[Barragem] --> H{central associada<br/>ou albufeira usage=hydro/power?}
    H -- sim --> HI[hidroelétrica]
    H -- não --> R{albufeira usage=irrigation<br/>ou reservoir_type=irrigation?}
    R -- sim --> RE[regadio]
    R -- não --> A{albufeira usage=water_supply<br/>ou drinking_water?}
    A -- sim --> AB[abastecimento]
    A -- não --> M{mais do que uma categoria?}
    M -- sim --> MI[misto]
    M -- não --> DE[desconhecido]
```

  - Se várias categorias se aplicam → `misto`; nenhuma → `desconhecido`.
  - `usage`/`purpose`/`reservoir_type` são divididos por `;`/`,`, pelo que
    valores compostos (`irrigation;drinking_water`) contam para todas as
    categorias. As tags da própria barragem também entram na classificação.
  - `uso_fonte` guarda a proveniência (ex.: `"albufeira (usage=power); central
    associada (4)"`) para transparência — mostrada em "Detalhes técnicos".

- **`river`** — procura o curso de água nomeado (`waterway=river|stream`) mais
  próximo do ponto da barragem, até `RIVER_NEAR_M` (3 km); em empate ganha
  `river`. A tag explícita da barragem (`waterway:name`, `river`, `is_in:river`)
  tem prioridade. Os rios são extraídos só para associação — não são publicados
  como camada.

### Nomes genéricos

Nomes como `Presa`, `La Presa`, `Azud`, `Muro de contenção` ou `Compuerta no3`
não identificam a barragem. `is_generic_dam_name` (lista `GENERIC_DAM_NAMES`)
trata-os como **sem nome** em `filter_dams` e na apresentação; o valor original
fica em `osm_name` na camada `dams`. Isso evita que pequenas estruturas sem
nome passem o filtro e que a pesquisa mostre dezenas de "Presa".

### Correcção pelo nome (`apply_name_links`)

Numa cascata, a barragem *toca* duas albufeiras (a que represa e o início da de
jusante) e a regra geométrica escolhe às vezes a errada — a ficha da barragem
passa a mostrar o nome da vizinha («Barragem de Picote → Albufeira de
Bemposta»), a albufeira abre a barragem errada e o id de uma albufeira colado no
Notion resolve para a barragem vizinha.

Logo a seguir a `associate`, `apply_name_links` (regra em `reservoir_links.py`)
liga a barragem à albufeira **cujo nome corresponde ao seu**, mas só quando a
ligação actual pertence, pelo nome, a outra barragem. Obras secundárias
(descarregadores, diques, tomadas) não têm albufeira com o seu nome, por isso
mantêm a escolha geométrica. O sentido inverso (`albufeira -> dam_id`) passa a
preferir a barragem com o nome correspondente.

O mesmo se pode aplicar aos dados já escritos, sem correr o pipeline:
`python scripts/fix_reservoir_links.py [--apply]`.

## 7. Filtragem

### Barragens (`filter_dams`)

Descarta barragens **sem nome**, **sem albufeira** e **sem central** associada
quando a estrutura é minúscula (< `MIN_DAM_SIZE_M`, 15 m) — tipicamente levadas
e pequenos açudes sem interesse.

### Albufeiras (`link_and_filter_reservoirs`)

Mantém só as **ligadas a uma barragem** (`dam_id`) **ou** com área
≥ `MIN_RESERVOIR_AREA_HA` (5 ha). Descarta charcas/tanques. Guarda `area_ha` e
o `dam_id` inverso na albufeira.

### Infraestruturas

Subestações, linhas e condutas são filtradas para ficar só o que está a
≤ 3 km de uma barragem (índice `STRtree`).

## 8. Simplificação e escrita

- **Simplificação** Douglas–Peucker em metros, por camada
  (`SIMPLIFY_TOLERANCE_M`): ex. albufeiras 20 m, linhas elétricas 40 m,
  condutas 30 m; 0 = sem simplificação (pontos).
- **Arredondamento** das coordenadas a 5 casas (`COORD_DECIMALS`, ~1 m).
- **Geometrias degeneradas** (área/comprimento ~0 após arredondar) são
  descartadas (`MIN_AREA_M2`, `MIN_LEN_M`) — o MapLibre não gosta de área zero.
- **Escrita por país** (`write_layer`): cada país no seu ficheiro
  `<camada>_<cc>.geojson`; ficheiros dos países processados são reescritos, os
  restantes ficam intactos. Um ficheiro legado `<camada>.geojson` é removido.

`manifest.json` é reconstruído a partir do disco (`rebuild_manifest`), o que
preserva os ficheiros do outro país (*merge*). Também se pode forçar só a
reconstrução com `python scripts/build_data.py --manifest-only`.

## 9. Validação "não apagar dados bons"

Depois de escrever, o build compara o total de barragens com o manifest
anterior (`LAST_GOOD_FILE = data/manifest.json`):

- Se a extração **não trouxer nenhuma barragem** → aborta.
- Se trouxer **< 80 %** das anteriores (`MIN_DAMS_RATIO`) → aborta sem commit.
- `--force` ignora esta validação.

Como o commit é feito depois e por país, uma falha deixa os dados bons
intactos.

## 10. Scripts auxiliares

### `fetch_notion.py`

Lê a base de barragens do Notion (API oficial) e gera `data/notion.json`.
Normaliza o campo `ID Mapa` (aceita `way/123`, `way 123` ou URL do OSM),
converte o URL interno para público e deteta IDs inválidos/duplicados.
Sem token, termina sem erro (o site fica sem links). Ver
[06 — Integração Notion](06-notion.md).

### `fetch_lost_cities.py`

Integra a base de investigação **"Lost Cities - BD"**: seleciona registos
*Aldeia Submersa* / *Bairro*, associa cada um à sua barragem-mãe
(`Related Lost Cities - BD`) e **geocodifica** o campo `Coordenadas`
(Nominatim/OSM, ≤ 1 pedido/s, com cache em `scripts/geocode_cache.json`).
Quando a geocodificação é fraca, **ancora** o ponto na barragem-mãe e escreve
uma `ressalva`. Gera `data/submersos_notion.geojson` e
`data/bairros_notion.geojson` e atualiza o manifest (sem depender de `shapely`).

O título das páginas pode trazer um **código de tipo** no início — `AS`
(aldeia submersa) ou `BN` (bairro novo), ex. `AS Venda Nova`. É ignorado: o
nome que vai para o mapa fica só «Venda Nova» (o tipo já vem de `Tipo_objeto`
e é mostrado na ficha).

### `fix_reservoir_links.py`

Aplica a regra de `reservoir_links.py` (a mesma que o pipeline usa em
`apply_name_links`) aos ficheiros **já escritos** — `data/dams_*.geojson` e
`data/reservoirs_*.geojson`. Corrige a ligação barragem ↔ albufeira em cascata
(ex.: «Barragem de Picote → Albufeira de Bemposta» → «Albufeira de Picote») sem
correr o pipeline. Não muda geometria nem contagens, só `reservoir_id`,
`reservoir_name`, `reservoir_area_ha` e o `dam_id` inverso, em **todas** as
cópias PT/ES. Ensaio por omissão; `--apply` escreve. É idempotente.

### `reservoir_links.py`

Regra partilhada (só stdlib) que decide a ligação pelo **nome**: `name_key`
normaliza (sem acentos, sem prefixos `barragem`/`albufeira`/`presa`/`encoro`/…,
pontuação → espaço) e `resolve` devolve as ligações a corrigir e o dono de cada
albufeira. Ver [02 — Pipeline](02-pipeline-dados.md#correcção-pelo-nome-apply_name_links).

### `fix_lost_city_points.py`

Repara as coordenadas de `submersos_notion.geojson` / `bairros_notion.geojson`.
O gerador antigo usava `Localização` ("Norte", "Centro", …) como fallback de
`Coordenadas`; este script ancora os pontos na barragem-mãe (`dam_id`) quando o
ponto atual está longe ou o texto tem cara de região/autoestrada. Ensaio por
omissão; `--apply` escreve. É idempotente.

### `fix_dam_geoms_points.py`

Remove `Point` de `dam_geoms_*.geojson` — uma barragem mapeada só como nó não
tem contorno e um ponto não é desenhável na camada de contorno. O pipeline novo
já ignora esses casos em `write_dam_geoms`.

### `fetch_snirh.py`

Importa a série histórica de armazenamento das albufeiras do SNIRH/APA a
partir do CSV agregado (86 albufeiras, série diária desde 2001). Gera
`data/snirh/index.json`, `data/snirh/<codigo>.json` e `data/snirh_map.json`
(ligação `dam_id`/`reservoir_id` → código SNIRH). O site mostra a série na ficha.
Ensaio não aplicável: escreve diretamente; `--offline` usa a cache local.

### `fetch_climate.py`

Obtém precipitação e temperatura mensais desde 2001 para cada albufeira com
SNIRH, via NASA POWER (MERRA-2, sem chave). Gera `data/climate/<codigo>.json`
e `data/climate/index.json`; a ficha mostra a precipitação anual ao lado da
série de armazenamento. Para a evolução da água por satélite, a ficha liga ao
JRC Global Surface Water.

### `fetch_dgeg.py`

Importa as centrais hidroelétricas licenciadas da DGEG via ArcGIS
FeatureServer (189 centrais em Portugal continental: potência, proprietário,
licenças, concelho). Gera `data/dgeg_plants.geojson` e a camada
`dgeg_plants` no manifest.

### `fetch_cnpgb.py`

Percorre a lista pública da CNPGB/APA e as fichas das grandes barragens
(173 fichas), extraindo tipo, altura, capacidade, ano, bacia, linha de água,
promotores e coordenadas. Gera `data/cnpgb.json` e `data/cnpgb_map.json`
(ligação por nome/coordenada a `dam_id`). Scraping pequeno e pausado; uso
pessoal.

### `build_sipa_scope.py`

Gera `data/sipa_scope.json` com **todas as barragens do Notion** (50 registos)
e os respetivos nomes, albufeira, rio e coordenadas. É o âmbito do piloto SIPA
descrito em [09 — Fontes externas](09-fontes-e-autorizacoes.md).

### `fetch_arquitectura_aqui.py`

Usa o JSON público do projeto **Arquitectura Aqui**
(https://arquitecturaaqui.eu) para encontrar equipamentos de uso coletivo
(bairros, escolas, postos, centros sociais, casas do povo) perto das barragens.
Gera `data/arquitectura_aqui.json` e `data/arquitectura_aqui_map.json`
(`dam_id -> [ids]`). A ficha mostra até 8 entradas com link e miniatura.

### `enrich_rivers.py`

Preenche `river` nas barragens já escritas percorrendo o `.pbf` do país, sem
re-extrair as restantes camadas. Guarda só o rio nomeado mais próximo de cada
barragem (pouca memória). Ensaio por omissão; `--apply` escreve. É útil quando
só se quer atualizar o rio de um país.

### `fix_generic_names.py`

Aplica a regra dos nomes genéricos aos GeoJSON já escritos (`dams` e
`dam_geoms`), guardando o nome original em `osm_name`. Ensaio por omissão;
`--apply` escreve.

### `fix_uso.py`

Recalcula `uso`/`uso_fonte` a partir das tags de uso já presentes nas
albufeiras e da existência de centrais, incluindo valores compostos. Atualiza
também o `uso` dos contornos. Ensaio por omissão; `--apply` escreve.

### `validate_data.py`

Validação local sem rede: contagens do manifest, `notion.json`, cascatas
conhecidas, `dam_geoms` sem pontos, albufeiras com `dam_id` válido e pontos do
Notion dentro da Península/perto da barragem. Sai com código 1 em erro.

### `build_pois.py`

Obtém a geometria real dos POIs curados (lista `POIS` em `config.py`) via
**API do OSM** (`/{tipo}/{id}/full`, sem Overpass) e escreve `data/pois.geojson`.

### `push_notion_osm.py` (escrita no Notion)

Primeiro script que **escreve** no Notion: preenche a coluna `OSM` de cada
página da base de barragens com o `dam_id` (ex. `way/107571431`). Corre em
ensaio (`--dry-run`) por omissão; `--apply` escreve. Ver
[06 — Integração Notion](06-notion.md#4-escrita-opcional-preencher-a-coluna-osm).

## 11. Execução local (resumo)

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Overpass (real) ou fixtures (offline)
python scripts/build_data.py
python scripts/build_data.py --offline

# Geofabrik (recomendado para PT+ES)
python scripts/build_data_pbf.py --countries PT,ES

# Ver o site
python -m http.server 8000   # http://localhost:8000
```

Ver [07 — Desenvolvimento](07-desenvolvimento.md) para detalhes.
