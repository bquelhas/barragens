"""
Configuração central do pipeline de dados (barragens PT + ES).

Todos os valores que se ajustam com frequência (endpoints, raios de
associação, tolerâncias de simplificação, cores, etc.) vivem aqui.
O script `build_data.py` e o `fetch_notion.py` importam este módulo,
tal como o frontend espelha parte destes valores em `js/config.js`.
"""

from pathlib import Path

# ---------------------------------------------------------------------------
# Caminhos
# ---------------------------------------------------------------------------
ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
SCRIPTS_DIR = Path(__file__).resolve().parent
FIXTURES_DIR = SCRIPTS_DIR / "fixtures"

# Ficheiro com o resultado da última extração boa (para validação mínima).
LAST_GOOD_FILE = DATA_DIR / "manifest.json"

# ---------------------------------------------------------------------------
# Overpass API
# ---------------------------------------------------------------------------
# Vários espelhos: em caso de falha/timeout passamos para o seguinte.
OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.osm.ch/api/interpreter",
]

# User-Agent identificado (obrigatório pela política de uso da Overpass).
# Substitui o email/URL pelos teus antes de publicar.
USER_AGENT = (
    "barragens-pt-es/1.0 "
    "(+https://github.com/bquelhas/barragens; contacto: bquelhas@users.noreply.github.com)"
)

# Timeout do lado do servidor Overpass (segundos) e do cliente HTTP.
# Nota: algumas queries (ex.: todas as albufeiras de um país) demoram
# vários minutos, por isso o timeout do servidor é generoso. O timeout do
# cliente é o limite máximo de espera por resposta de um espelho.
OVERPASS_TIMEOUT = 900
HTTP_TIMEOUT = 600

# Retries com backoff exponencial (segundos).
MAX_RETRIES = 5
BACKOFF_BASE = 15
BACKOFF_MAX = 180

# Pausa entre pedidos para respeitar a política de uso da Overpass.
PAUSE_BETWEEN_QUERIES = 8

# ---------------------------------------------------------------------------
# Âmbito geográfico
# ---------------------------------------------------------------------------
# Países a extrair, com a seleção de área Overpass correspondente.
COUNTRIES = {
    "PT": 'area["ISO3166-1"="PT"][admin_level=2]',
    "ES": 'area["ISO3166-1"="ES"][admin_level=2]',
}

# Fallback: se a query por país der timeout, dividimos por subdivisões
# administrativas (distritos em PT, comunidades autónomas em ES).
SUBDIVISION = {
    "PT": {"admin_level": "6", "iso_prefix": "PT-"},  # distritos
    "ES": {"admin_level": "4", "iso_prefix": "ES-"},  # comunidades autónomas
}

# ---------------------------------------------------------------------------
# Queries OSM por camada
# ---------------------------------------------------------------------------
# Cada camada é descrita por filtros Overpass (sem área). A área/raio é
# acrescentado em `build_data.py`.
#
#  - camadas "base": extraídas para todo o país.
#  - camadas "infra": extraídas apenas num raio à volta das barragens
#    (evita descarregar centenas de milhares de linhas elétricas).
BASE_LAYERS = {
    "dams": [
        'nwr["waterway"="dam"]',
        'nwr["man_made"="dam"]',
    ],
    "weirs": [
        'nwr["waterway"="weir"]',
    ],
    "reservoirs": [
        'nwr["natural"="water"]["water"="reservoir"]',
        'nwr["landuse"="reservoir"]',
    ],
}

INFRA_LAYERS = {
    # Centrais hidroelétricas (aceita plant:source=hydro e water por robustez).
    "plants": [
        'nwr["power"="plant"]["plant:source"~"^(hydro|water)$"]',
        'nwr["power"="generator"]["generator:source"~"^(hydro|water)$"]',
    ],
    # Subestações elétricas.
    "substations": [
        'nwr["power"="substation"]',
    ],
    # Linhas elétricas de alta tensão.
    "power_lines": [
        'way["power"="line"]',
    ],
    # Condutas, canais, descarregadores e eclusas.
    "conduits": [
        'way["man_made"="pipeline"]["substance"~"water"]',
        'way["waterway"="pressurised"]',
        'way["waterway"="canal"]',
        'nwr["waterway"="spillway"]',
        'nwr["lock"="yes"]',
    ],
    # Cursos de água nomeados, para preencher `river` nas barragens.
    "rivers": [
        'way["waterway"="river"]["name"]',
        'way["waterway"="stream"]["name"]',
    ],
}

# Raio (metros) a usar no `around` da Overpass para cada camada de infra.
INFRA_RADIUS_M = {
    "plants": 3000,
    "substations": 3000,
    "power_lines": 3000,
    "conduits": 3000,
    "rivers": 3000,
}

# ---------------------------------------------------------------------------
# Associação espacial e classificação
# ---------------------------------------------------------------------------
# Distâncias máximas (metros) usadas nos cálculos com shapely.
RESERVOIR_NEAR_M = 200      # albufeira toca/interseta a barragem
RESERVOIR_FALLBACK_M = 200  # ou a mais próxima a <= 200 m
PLANT_NEAR_M = 2000         # central hidroelétrica associada
RIVER_NEAR_M = 3000         # curso de água nomeado associado à barragem
SUBSTATION_KEEP_M = 3000    # subestações a manter no GeoJSON
CONDUIT_KEEP_M = 3000       # condutas/canais a manter no GeoJSON
LINE_KEEP_M = 3000          # linhas elétricas a manter no GeoJSON

# Projeção métrica para os cálculos de distância/área.
METRIC_CRS = "EPSG:3035"    # ETRS89 / LAEA Europe (cobre PT + ES)

# Ordem de prioridade da classificação `uso`.
USO_VALUES = [
    "hidroelétrica",
    "regadio",
    "abastecimento",
    "misto",
    "desconhecido",
]

# ---------------------------------------------------------------------------
# Pontos de interesse (camada curada)
# ---------------------------------------------------------------------------
# Lista curada (edita-se à mão). A geometria real é extraída do extract
# Geofabrik com `scripts/build_pois.py` (sem Overpass).
POIS = [
    {
        "osm": "relation/5625754",
        "name": "Pousada de Picote",
        "kind": "pousada",
        "descricao": "Pousada do bairro da barragem de Picote, feita para técnicos superiores e administrativos em estadias curtas. Em 2014 recebia só trabalhadores da EDP.",
        "fonte": "Margarida Pinho Caldeira, FEUP, 2014, p. 46",
        "fonte_url": "https://repositorio-aberto.up.pt/bitstream/10216/74777/2/32291.pdf#page=64",
        "country": "PT",
        "dam_id": "",
        "notion_url": "",
    },
]

# Tolerância (metros) de simplificação da geometria dos POIs.
POI_SIMPLIFY_M = 1.5

# ---------------------------------------------------------------------------
# Simplificação e saída
# ---------------------------------------------------------------------------
# Tolerância (metros) de simplificação Douglas-Peucker por camada.
SIMPLIFY_TOLERANCE_M = {
    "dams": 0.0,
    "dam_geoms": 2.0,
    "weirs": 0.0,
    "reservoirs": 20.0,
    "plants": 0.0,
    "substations": 0.0,
    "power_lines": 40.0,
    "conduits": 30.0,
    "bairros": 10.0,
}

# Albufeiras: manter só as ligadas a uma barragem OU com área >= este valor.
# (descarta charcas e tanques que engordavam a camada sem utilidade)
MIN_RESERVOIR_AREA_HA = 5.0

# Barragens sem nome e sem albufeira/central associada só se mantêm se a
# estrutura tiver um tamanho mínimo (metros de linha ou m² de área) —
# descarta estruturas minúsculas (levadas, pequenos açudes sem nome).
MIN_DAM_SIZE_M = 15.0

# Nomes que não identificam uma barragem (só o tipo ou uma estrutura genérica).
# Contam como "sem nome" para filtragem, pesquisa e apresentação. A comparação
# é feita depois de `build_data.normalize_name` (sem acentos/prefixos).
GENERIC_DAM_NAMES = {
    "presa", "la presa", "azud", "azud del molino", "muro de contencion",
    "muro", "compuerta", "balsa", "estanque", "estanque de riego",
    "dique", "represa", "pantano", "embalse", "barragem", "barragens",
    "acude", "azude", "reservatorio", "presa romana", "presa vieja",
}

COORD_DECIMALS = 5  # arredondamento das coordenadas (~1 m)

# Geometrias degeneradas (área/comprimento ~0) são descartadas. O
# arredondamento a 5 casas pode colapsar polígonos/linhas minúsculos, e o
# MapLibre não gosta de geometrias de área zero.
MIN_AREA_M2 = 1.0
MIN_LEN_M = 1.0

# A partir deste tamanho (bytes) uma camada é dividida por país.
SPLIT_THRESHOLD_BYTES = 1_500_000

# ---------------------------------------------------------------------------
# Validação (o build só substitui dados bons se passar estes limites)
# ---------------------------------------------------------------------------
MIN_DAMS_RATIO = 0.8  # nova extração tem de ter >= 80% das barragens antigas

# ---------------------------------------------------------------------------
# Notion
# ---------------------------------------------------------------------------
# Nome da propriedade de texto na base de dados do Notion onde se cola o ID.
NOTION_ID_PROPERTY = "ID Mapa"
# Campos de capa/resumo, por ordem de preferência.
NOTION_COVER_PROPERTY = "Foto"     # ficheiro ou URL
NOTION_SUMMARY_PROPERTY = "Resumo"
# Domínio público do Notion (usado para converter URLs internas).
NOTION_PUBLIC_DOMAIN = "notion.site"

# Ligações definidas à mão página → barragem, para os casos em que o casamento
# automático não chega ou dá o resultado errado: nome ambíguo (várias barragens
# com o mesmo nome), nome sem correspondência, id que aponta para outra
# barragem, ou uma aldeia/bairro sem a barragem-mãe ligada na base.
#
# Chave = título da página tal como está no Notion (o código inicial `AS `/`BN `
# é ignorado; caixa e acentos também). Valor = id do OpenStreetMap, `tipo/id`.
#
# A lista MANDA: se o valor da página for diferente, é corrigido. Para deixar de
# corrigir uma página, basta tirá-la daqui.
NOTION_OSM_OVERRIDES = {
    # Nome ambíguo nos dados (3 ou 2 candidatos).
    "Fratel": "relation/2431469",
    "Ribeira do Arade": "way/84985422",
    "Vilar": "way/147544190",
    "Miranda do Douro": "way/71588050",
    # Sem correspondência por nome.
    "Facho/Vareta": "way/1232230351",      # Barragem do Facho II
    "Bravura/Odiáxere": "way/159677144",   # Barragem de Odeáxere
    # Aldeia/bairro sem a barragem-mãe ligada na base.
    "AS Vilarinho de Negrões": "relation/2449098",   # Barragem do Alto Rabagão
    "BN Belver": "way/369746884",
    # Correções: o id que lá estava apontava para outra barragem (a associação
    # automática trocou-as — quase sempre com barragens de Espanha, por causa
    # dos nomes das albufeiras em cascata no Douro).
    "Régua": "relation/2915595",           # apontava para um açude sem nome
    "Picote": "relation/2520396",          # Barragem de Picote (estava na de Miranda)
    "Valeira": "relation/2915548",         # Barragem da Valeira (estava em "Embalse del Val")
    "Alto Cávado": "relation/18456918",    # Barragem do Alto Cávado
    "Covão do Meio": "relation/10888990",  # Barragem de Covão do Meio
    # Confirmado pela fonte: barragem no rio Cabrum, 17 m, 4,6 MW, concluída em
    # 1955 (estava em way/190040360, a "Presa do Rei", na Galiza).
    "Freigil": "relation/20692566",        # Barragem de Freigil
    # "Barragem do Ermal" tem `alt_name` = "Barragem de Guilhofrei" — os dois
    # nomes do titulo desta pagina (estava na mesma "Presa do Rei").
    "Ermal / Guilhofrei": "relation/2462599",
}

# ---------------------------------------------------------------------------
# Barragens de fronteira duplicadas (PT/ES)
# ---------------------------------------------------------------------------
# O mesmo objecto OSM aparece no extract dos dois países. Este dicionário diz
# qual é o país "dono" de cada duplicado. É o espelho Python de
# `DAM_COUNTRY_OVERRIDES` em `js/config.js` (mantém os dois em sincronia).
DAM_COUNTRY_OVERRIDES = {
    "node/8380438013": "ES",     # O Caneiro
    "way/165066319": "PT",       # (sem nome) — Montalegre
    "way/374350504": "ES",       # (sem nome) — Rosal de la Frontera
    "way/374350516": "ES",       # (sem nome) — Rosal de la Frontera
    "way/374350526": "ES",       # (sem nome) — Rosal de la Frontera
    "way/374350527": "ES",       # (sem nome) — Rosal de la Frontera
    "way/374351382": "ES",       # (sem nome) — Rosal de la Frontera
    "way/374355225": "PT",       # (sem nome) — Santo Aleixo da Restauração
    "relation/10298722": "PT",   # Barragem do Abrilongo
    "relation/2520396": "PT",    # Barragem de Picote
    "way/207255601": "ES",       # Salto de Saucelle
    "way/215669321": "ES",       # Salto de Aldeadávila
    "way/53085066": "ES",        # Salto de Castro
    "way/533091902": "PT",       # Barragem de Bemposta
    "way/533221133": "ES",       # Presa da Frieira
    "way/647259841": "ES",       # Presa del Arroyo de la Ribera
    "way/71588050": "PT",        # Barragem de Miranda
    "way/83809634": "ES",        # Central Hidroelétrica de Cedillo
    "way/87078962": "ES",        # Barragem do Chança
}

# ---------------------------------------------------------------------------
# Aldeias submersas / bairros novos (Lost Cities - BD)
# ---------------------------------------------------------------------------
# Valores de `Localização` que não são coordenadas: nunca devem ser
# geocodificados. Se uma página só tiver isto, o ponto é ancorado na barragem.
LOST_CITY_REGION_WORDS = {
    "norte", "centro", "sul", "vale do tejo", "alentejo", "algarve",
    "beira", "beira baixa", "beira alta", "beira litoral", "tras os montes",
    "minho", "douro", "ribatejo", "estremadura",
}

# Distância máxima (km) entre um ponto geocodificado e a barragem-mãe.
# Acima disto, o ponto é ancorado na barragem (e leva ressalva).
LOST_CITY_MAX_KEEP_KM = 50.0
