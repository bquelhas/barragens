# Águas Represadas 🗺️

**Barragens, albufeiras e o seu património — Portugal e Espanha.**

Mapa interativo das **barragens**, **açudes**, **albufeiras** e
**infraestruturas associadas** (centrais hidroelétricas, subestações, linhas
elétricas, condutas e canais) de Portugal e Espanha, com dados do
**OpenStreetMap (OSM)**.

Cada barragem pode ser ligada a uma **página pública do Notion** com fotos e
mais informação.

O site é 100% estático (não precisa de servidor), usa **MapLibre GL JS** e o
mapa base do **OpenFreeMap**. Os dados são gerados por um pequeno programa em
Python e publicados automaticamente no **GitHub Pages**.

---

## 1. Ver o site agora (sem instalar nada)

Se estiveres a ver isto no GitHub, o site já pode estar publicado em:

```
https://<o-teu-utilizador>.github.io/<o-teu-repo>/
```

> **Nota:** o repositório já inclui dados reais do OpenStreetMap em `data/`.
> Se `manifest.json` tiver `"sample": true`, o site mostra um aviso amarelo
> "dados de amostra"; nesse caso corre o pipeline do passo 4.

---

## 2. Estrutura do projeto

```
index.html                     Página do mapa
css/style.css                  Estilos (claro/escuro, responsivo)
js/config.js                   Configuração do frontend (cores, camadas, estilos)
js/main.js                     Arranque: mapa, tema, estado no URL
js/layers.js                   Camadas do mapa, clustering e filtros
js/panel.js                    Painel de camadas, filtros e detalhe
js/search.js                   Pesquisa (ignora acentos)
js/utils.js                    Utilidades pequenas
data/                          Dados gerados (GeoJSON + manifest + notion.json)
scripts/config.py              Configuração do pipeline (endpoints, raios, tolerâncias)
scripts/build_data.py          Extrai do OSM e gera os GeoJSON
scripts/fetch_notion.py        Lê a base de dados do Notion
scripts/overpass.py            Cliente da Overpass API (com retries)
scripts/geo.py                 Geometria/SIG (multipolígonos, distâncias)
scripts/fixtures/              Amostra local (usada por `--offline`)
requirements.txt               Dependências Python
.github/workflows/             Ações automáticas (dados, notícia, publicação)
docs/                          Documentação técnica (ver docs/README.md)
```

---

## 3. Como funcionam os dados

1. `scripts/build_data.py` (Overpass) ou `scripts/build_data_pbf.py` (extracts
   do Geofabrik, o método usado pela GitHub Action) vão buscar ao
   **OpenStreetMap** as barragens, albufeiras, açudes e — num raio de 3 km —
   centrais, subestações, linhas elétricas e condutas.
2. Associa cada barragem à sua **albufeira** e às **centrais** mais próximas e
   classifica o **uso**: `hidroelétrica`, `regadio`, `abastecimento`, `misto`
   ou `desconhecido`.
3. Escreve ficheiros leves em `data/` (`*.geojson`) e um `data/manifest.json`.

Cada barragem tem um **ID estável** no formato `tipo/id` (ex.: `way/123456`).
É este o ID que liga ao Notion.

---

## 4. Correr o pipeline de dados no teu computador

Precisas de **Python 3.10 ou mais recente**.

### Passo a passo

1. Abre um terminal na pasta do projeto.
2. Cria um ambiente Python isolado e instala as dependências:

   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS / Linux:
   source .venv/bin/activate

   pip install -r requirements.txt
   ```

3. Antes de publicar, **edita** `scripts/config.py` e troca o `USER_AGENT`
   pelo teu contacto (é pedido pela política de uso da Overpass):

   ```python
   USER_AGENT = "barragens-pt-es/1.0 (+https://github.com/o-teu-utilizador/o-teu-repo)"
   ```

4. Extrai os dados reais (pode demorar bastante — são dois países):

   ```bash
   python scripts/build_data.py
   ```

   > Se só quiseres testar rapidamente, sem ir à internet:
   > ```bash
   > python scripts/build_data.py --offline
   > ```
   > (usa a amostra em `scripts/fixtures/`).

5. Ver o site localmente:

   ```bash
   python -m http.server 8000
   ```

   Depois abre <http://localhost:8000> no navegador.

### Se a Overpass estiver ocupada

A API pública da Overpass é gratuita e por vezes está sobrecarregada. O script
já tenta vários espelhos, espera e repete, e divide a extração por regiões se
o país inteiro der *timeout*. Mesmo assim, tenta novamente mais tarde se falhar.

### Alternativa recomendada: extracts do Geofabrik (.pbf)

Quando a Overpass está saturada (502/504/timeout), há um caminho **mais fiável**:
usar os ficheiros oficiais do [Geofabrik](https://download.geofabrik.de/europe/),
que não dependem da Overpass:

```bash
python scripts/build_data_pbf.py --countries PT          # Portugal
python scripts/build_data_pbf.py --countries PT --skip-infra
python scripts/build_data_pbf.py --countries PT,ES       # ambos
```

Este script descarrega o `.pbf` do país (com cache em `/tmp/osm-cache`, ou o
diretório indicado na variável `OSM_CACHE`), filtra em memória com a biblioteca
`pyosmium` e produz exatamente os mesmos ficheiros em `data/`. É a forma mais
robusta para Portugal + Espanha (PT ~425 MB, ES ~1,5 GB).

> Nota: processar os `.pbf` exige alguma memória RAM (o índice de nós do
> `locations=True` fica em memória). Em máquinas com pouca RAM, corre um país
de cada vez.

---

## 5. Publicar no GitHub Pages (passo a passo, sem experiência técnica)

1. **Cria um repositório** no GitHub (pode ser público) e envia este projeto
   para lá. Pela interface web: *Add file → Upload files* (arrasta tudo).
   Pela linha de comandos:

   ```bash
   git init
   git add .
   git commit -m "Versão inicial"
   git branch -M main
   git remote add origin https://github.com/<utilizador>/<repo>.git
   git push -u origin main
   ```

2. No repositório, vai a **Settings → Pages**.
3. Em **Build and deployment → Source**, escolhe **GitHub Actions**.
4. Vai ao separador **Actions**. O workflow **"Publicar no GitHub Pages"**
   corre sozinho a cada `push` para `main`. Ao fim de 1–2 minutos, o site
   fica disponível no URL indicado no topo do workflow (ou em *Settings → Pages*).

---

## 6. Ligar as barragens ao Notion

O objetivo: cada barragem do mapa pode mostrar uma foto e um botão
**"Ver no Notion"**.

### 6.1. Preparar a base de dados no Notion

1. Cria no Notion uma **base de dados** com uma página por barragem.
2. Adiciona uma propriedade de texto chamada **`OSM`** (o antigo `ID Mapa`
   continua a ser aceite).
3. (Opcional) Adiciona as propriedades **`Resumo`** (texto) e **`Foto`** (URL
   externa, ver nota em baixo).
4. Copia o `ID OSM` a partir do mapa: clica numa barragem e usa o botão
   **"Copiar ID"**; cola esse valor na propriedade `OSM` da página.
   Também podes colar o link completo do OpenStreetMap
   (`https://www.openstreetmap.org/way/123456`) — o script normaliza sozinho.
   Podes colar o id da **barragem** ou o da **albufeira**: uma albufeira é
   traduzida automaticamente para a barragem associada.

> **Nota sobre fotos:** capas/imagens carregadas para o Notion geram ligações
> que **expiram ao fim de ~1 hora**. Por isso, para fotos estáveis, usa uma
> **URL externa** (ex.: imagem num site ou num serviço de imagens).

### 6.2. Criar uma integração do Notion

1. Vai a <https://www.notion.so/my-integrations> e cria uma **nova integração**.
2. Copia o **token** (começa por `secret_` ou `ntn_`).
3. **Partilha a base de dados com a integração**: abre a base de dados no
   Notion → menu **…** → **Connections** → adiciona a tua integração.
4. Copia o **ID da base de dados** (está no URL da base de dados, entre a barra
   e o `?`; são 32 caracteres).

### 6.3. Guardar os segredos no GitHub

1. No repositório: **Settings → Secrets and variables → Actions → New repository secret**.
2. Cria duas entradas:
   * `NOTION_TOKEN` → o token da integração.
   * `NOTION_DATABASE_ID` → o ID da base de dados.
3. Pronto. O workflow **"Dados Notion (manual)"** gera `data/notion.json` (e
   as camadas `submersos`/`bairros`) quando o lançares no separador **Actions**
   (*Run workflow*). Não corre sozinho.

Se não configurares os segredos, **o site continua a funcionar** — apenas sem
links para o Notion.

### 6.4. (Opcional) Ver o site antes de publicar

```bash
python scripts/fetch_notion.py            # gera data/notion.json
python scripts/fetch_notion.py --dry-run  # só valida, sem escrever
```

---

## 7. Atualizações automáticas

| Workflow | Quando corre | O que faz |
| --- | --- | --- |
| **Dados OSM (semanal)** | Segundas, 04:17 UTC (+ manual) | Regenera `data/*.geojson` a partir dos extracts do **Geofabrik (.pbf)** e faz commit, país a país |
| **Dados Notion (manual)** | Só quando lançado à mão | Atualiza `data/notion.json` e as camadas `submersos`/`bairros` (base Lost Cities - BD) |
| **Publicar no GitHub Pages** | A cada `push` em `main` (+ manual) | Publica o site |
| **Pré-preencher OSM (manual)** | Só quando lançado à mão | Preenche a coluna `OSM` das páginas de barragem (ensaio por omissão) |

Podes mudar as frequências editando as linhas `cron:` nos ficheiros em
`.github/workflows/`.

**Segurança dos dados:** se uma extração OSM falhar ou trouxer menos de 80%
das barragens anteriores, o script **não substitui** os dados bons (usa
`--force` para ignorar, se tiveres a certeza).

---

## 8. Aldeias submersas e bairros novos (base "Lost Cities - BD")

As camadas **"Povoados submersos"** e **"Bairros novos"** alimentam-se da
base de investigação **Lost Cities - BD** do Notion, via
`scripts/fetch_lost_cities.py`:

* Lê a base pela **API do Notion** (`NOTION_TOKEN`, `NOTION_DATABASE_ID`) ou,
  em alternativa, de um **export local** (`--from-export PASTA`).
* Seleciona os registos `Tipo_objeto` = *Aldeia Submersa* / *Bairro*, associa
  cada um à sua **barragem-mãe** (campo `Related Lost Cities - BD`) e
  **geocodifica** o campo `Coordenadas` (Nominatim/OSM, 1 pedido/s, com cache em
  `scripts/geocode_cache.json`).
* Quando a geocodificação é fraca, **ancora** o ponto na barragem-mãe e escreve
  a `ressalva` correspondente (visível na ficha).
* Gera `data/submersos_notion.geojson` e `data/bairros_notion.geojson` (pontos)
  e atualiza o `manifest.json`.

```bash
python scripts/fetch_lost_cities.py                    # via Notion API
python scripts/fetch_lost_cities.py --from-export PASTA # export local (.md)
python scripts/fetch_lost_cities.py --offline          # sem rede
```

A camada de **povoados submersos** junta também uma lista **curada**
(`data/submersos.geojson`, casos de fontes históricas). O campo `confianca`
(`confirmado` / `provavel` / `por_verificar`) colore os pontos.

> **Privacidade:** o export do Notion (`notion/`) contém notas de investigação e
> ligações pessoais — está no `.gitignore` e **não** é publicado. Só os GeoJSON
> derivados (em `data/`) vão para o site.

> **Coordenadas:** o campo `Coordenadas` do Notion é texto (moradas, nomes de
> barragens, marcos), não lat/lon — por isso é geocodificado e, quando falha,
> ancorado na barragem. Todas as posições devem ser revistas; o ideal é
> acrescentar colunas `Latitude`/`Longitude` à base.

---

## 9. Limitações conhecidas

* **Albufeiras**: filtrámos as pequenas/quiméricas (mantemos as ligadas a uma
  barragem ou com área ≥ 5 ha, `MIN_RESERVOIR_AREA_HA`) e descartámos
  **estruturas minúsculas sem nome** de barragem (< `MIN_DAM_SIZE_M`, 15 m),
  tipicamente levadas e pequenos açudes sem interesse. Clicar numa albufeira
  abre a **ficha da barragem associada** (ou um cartão de albufeira, se não
  houver barragem).
* **Qualidade do OSM:** o *tagging* é inconsistente. Algumas barragens não têm
  nome, uso, altura ou operador; algumas albufeiras usam etiquetas antigas.
* **Associação espacial:** a ligação barragem↔albufeira↔central é feita por
  proximidade (200 m / 2 km / 3 km). Pode haver falsos positivos (sobretudo em
  vales com várias infraestruturas próximas).
* **Filtros e agrupamento:** os filtros (país/uso/Notion) aplicam-se também às
  camadas associadas (contornos, albufeiras, centrais, povoados) e à lista
  "No mapa". O **clustering** está disponível mas **desligado por defeito**
  (`CLUSTER.enabled` em `js/config.js`): revelou-se pouco fiável (em testes, o
  worker não produzia *tiles*). Em vez dele usamos colocação anti-colisão dos
  ícones + clique por vizinhança, o que mantém o mapa limpo e clicável.
* **Tamanho:** para Portugal + Espanha, alguns ficheiros podem ficar grandes.
  O pipeline divide automaticamente as camadas maiores por país e o site
  carrega as camadas pesadas só a partir de um certo zoom.
* **Overpass:** a API pública pode estar ocupada; a extração pode ter de ser
  repetida.
* **Notion:** só funciona com uma integração e a base de dados partilhada com
  ela; capas carregadas no Notion expiram (~1 h).

## 10. Interface e identidade (v2)

* **Nome**: *Águas Represadas* (provisório, fácil de trocar em `PROJECT` em `js/config.js`).
* **Tipografia**: *Fraunces* (títulos) + *Inter* (UI), via Google Fonts.
* **Paleta** de betão/água/xisto/granito em tokens CSS (`:root`), com modo escuro.
  Cores por uso escolhidas para contraste AA e distinção em deuteranopia.
* **Mapa base**: relevo (hillshade) subtil — Terrain Tiles (AWS/Mapzen, CC-BY) —
  e atenuação de POIs/estradas secundárias.
* **Camadas/lista/recolhível**: botão **Camadas** (gaveta com abas “Camadas” e
  “No mapa”); legenda compacta ao centro, só com as categorias ativas.
* **Ficha**: capa (foto do Notion, com *fallback* gráfico na cor do uso), chips
  (país/rio/uso), grelha de factos, botão **Ver no Notion**, secção **Contribuir**
  (Copiar ID) e `<details>` de detalhes técnicos; destaca a albufeira e a
  **rede elétrica relacionada** (a âmbar), esbatendo o resto da rede.
* **Pontos de interesse (património)**: camada curada (ex.: *Pousada de Picote*,
  antiga casa da guarda da barragem). A lista edita-se em `scripts/config.py`
  (`POIS`, com `osm`, `name`, `kind`, `descricao`, `dam_id`, `notion_url`) e a
  geometria real é obtida da API do OSM com `python scripts/build_pois.py`,
  que gera `data/pois.geojson` (sem Overpass).
* **Povoados submersos**: camada curada (`data/submersos.geojson`) com povoados
  com registo de perda de núcleo habitacional por albufeiras. Cada ponto traz
  `barragem`, `rio`, `concelho`, `ano`, `confianca` (`confirmado` / `provavel` /
  `por_verificar`), `fonte` e uma `ressalva`. A **cor do ponto codifica a
  confiança** e a ficha mostra a ressalva de cada caso. Não existe inventário
  oficial — é um levantamento curado, a confirmar caso a caso (coordenadas
  aproximadas). O pipeline preserva a camada: `submersos` está em `LAYER_KEYS`
  (`scripts/build_data.py`) e o ficheiro único `data/submersos.geojson` é
  apanhado pelo `rebuild_manifest`.
* **Ícones de barragem** desenhados (um por uso), dimensionados pela altura ou
  potência; anel dourado para quem tem página Notion.
* **Boas-vindas** (primeira visita, reabrível com “?”): contadores por país e
  destaques clicáveis.
* **Telemóvel**: gaveta em ecrã inteiro, **ficha em bottom sheet** (3 posições),
  pesquisa compacta, alvos de toque ≥ 44 px, `prefers-reduced-motion` respeitado.

### Onde mudar

* Nome/subtítulo, cores de uso, camadas, destaques e limiares: `js/config.js`.
* Relevo (ligar/desligar, exagero): `HILLSHADE` em `js/config.js`.
* Clustering: `CLUSTER.enabled` em `js/config.js`.

## 11. Próximos passos sugeridos

* Correr `python scripts/validate_data.py` antes de publicar.
* Ampliar a cobertura de `river` (rios/streams) e de `uso`; o
  `validate_data.py` mostra quantas barragens ainda ficam sem rio ou com uso
  desconhecido.
* Afinar a associação de centrais (2 km) e de albufeiras (200 m) nos vales com
  várias infraestruturas.
* Opcional: estatísticas por país/uso e exportação CSV.

## 12. Documentação técnica

Para quem mexe no código, há um conjunto de documentos técnicos em
[`docs/`](docs/README.md): arquitetura, pipeline de dados, modelo de dados,
frontend, automação (GitHub Actions), integração Notion, desenvolvimento e
referência de configuração.

---

## Fontes externas e uso pessoal

Além do OpenStreetMap e do Notion, o site inclui dados da **DGEG**, do
**Arquitectura Aqui** e do **SIPA/DGPC**, e liga a imagens da **Webfototeca
DGT** e do **Wikimedia Commons**. Para já, isto é **uso pessoal**.

**Se o site for tornado público**, é preciso **pedir autorização** aos
responsáveis das fontes cujos termos não permitam reutilização — em especial
DGEG, Arquitectura Aqui, SIPA/DGPC e Webfototeca DGT — e confirmar os
direitos das imagens. Em caso de dúvida, **linkar em vez de copiar**. A camada
**Esri Wayback** também tem os termos de uso por confirmar. Ver
[`docs/09-fontes-e-autorizacoes.md`](docs/09-fontes-e-autorizacoes.md) e
[`docs/14-imagem-historica.md`](docs/14-imagem-historica.md).

## Licenças e atribuição

* **Código:** MIT (ver `LICENSE`).
* **Dados:** derivados do OpenStreetMap, sob licença **ODbL**.
  Atribuição obrigatória: **© OpenStreetMap contributors**.
* **Mapa base:** [OpenFreeMap](https://openfreemap.org) (estilos `positron` e
  `dark`), sobre dados do OpenStreetMap.
