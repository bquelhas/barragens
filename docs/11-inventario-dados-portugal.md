---
type: Investigação
title: "11 — Inventário de dados de Portugal"
description: "Fontes de dados geográficos portugueses, com o resultado do pedido real a cada serviço."
tags: [fontes, inventario]
resource: fontes.json
---

# 11 — Inventário de dados de Portugal para o projeto das barragens

> **O que é isto.** O inventário exaustivo das fontes de dados geográficos portugueses que possam
> servir este projeto: barragens, albufeiras, centrais, linhas, terreno e tudo o que se lhes ligue.
> O documento legível é este; a versão para alimentar configuração é
> [`fontes.json`](fontes.json), com **uma entrada por serviço** e o resultado do pedido real.
>
> Investigação de **11 DEZ 2026**. Não se integrou nada no produto: só se pediram *capabilities*,
> um tile de 128×128 e um `GetFeature` de 10 elementos a cada serviço.

**Regra de leitura.** **[M]** = medido agora (HTTP, tipo, bytes, segundos, nº de cores), com o
valor no campo `medido` do JSON. **[E]** = estimativa ou leitura de documentação. Um serviço que
aparece como `não usar` por HTTP 0 não foi julgado mau — estava inacessível à hora indicada.

---

## 1. Método — que catálogos se percorreram, e quantos registos

A regra do autor («todos os possíveis só se prova enumerando») foi cumprida assim: em vez de listar
fontes de memória, **programou-se a colheita dos catálogos** e foi o catálogo que decidiu o que
existe. O que se percorreu, com o número que cada um devolveu **[M]**:

| catálogo | protocolo | como | registos |
|---|---|---|---|
| **SNIG / RNDG** (DGT) | CSW 2.0.2 `GetRecords` | 53 páginas de 100, `gmd:MD_Metadata`, campos ISO 19139 | **5 203** |
| **OGC API DGT** (`ogcapi.dgterritorio.gov.pt`) | OGC API – Records/Maps/Features | `/collections?f=json` | **96** coleções |
| **OGC API LNEG** (`ogcapi.lneg.pt`) | OGC API – Features/Maps | idem | **65** coleções |
| **OGC API Instituto Hidrográfico** (`ogcapi.hidrografico.pt`) | OGC API – Features/Maps | idem | **46** coleções |
| **geoCATALOGO ICNF** (`geocatalogo.icnf.pt`) | catálogo HTML + WMS por camada | extração dos 217 URL `si.icnf.pt` do próprio catálogo | **67** WMS |
| **SNIAmb / APA** | GeoNetwork + ArcGIS | `sniambgeo` em baixo; `inspire.apambiente.pt` e `sniambgeoviewer` OK | **3** serviços + 16 shapefiles |
| **IPMA** | `api.ipma.pt/open-data`, `mapservices.ipma.pt`, `portaldoclima.pt` | JSON + WMS THREDDS | **75** endpoints |
| **INE** | portal `mapas.ine.pt` | *frameset* sem serviço OGC | **0** serviços |
| **IGeoE** | loja institucional | sem serviços web públicos | **0** serviços |

Do SNIG saíram **5 203 registos**: **4 525 datasets** e **678 serviços**, que apontam para
**483 URLs de serviço distintas**. Por protocolo, os registos que expõem cada tipo **[M]**:

| protocolo | registos |
|---|---|
| WMS | 361 |
| OGC API (Maps/Features) | 168 |
| WFS | 66 |
| WCS | 5 |
| WMTS | 3 |

Juntando tudo — 483 do SNIG + 96 DGT + 65 LNEG + 46 IH + 67 ICNF + 16 fontes externas
(PNOA, EOX, Copernicus, JRC, HydroLAKES, LiDAR, SNIRH, IPMA, E-Redes, Overpass…) — o inventário
final tem **691 entradas**, uma por serviço, todas com *capabilities* pedidas e **588
com um pedido de dados real**.

### 1.1 Contagem por tema

Duas contagens, porque dizem coisas diferentes. A primeira é a **classificação do próprio
catálogo** (categoria ISO 19115 do SNIG, tal como o produtor a registou) **[M]**:

| categoria ISO | registos |
|---|---|
| planningCadastre (ordenamento) | 2 133 |
| imageryBaseMapsEarthCover (imagem) | 1 310 |
| environment | 231 |
| oceans | 214 |
| geoscientificInformation | 214 |
| farming | 180 |
| location | 148 |
| elevation (terreno) | 142 |
| climatology / meteorologia | 107 |
| structure | 86 |
| inlandWaters (águas interiores) | 75 |
| society | 69 |
| transportation | 67 |
| utilitiesCommunication | 53 |
| biota | 42 |
| boundaries | 36 |
| health / economy / defesa | 50 |
| sem categoria | 687 |

A segunda é a **classificação deste inventário**, feita pelo título do serviço, que é a que
interessa para o mapa (um "Plano de Ordenamento de Albufeira" conta como barragem, não como
ordenamento) **[M]**:

| tema | serviços | usar já | proxy/cache | não usar |
|---|---|---|---|---|
| Barragens e albufeiras | 11 | 2 | 5 | 4 |
| Imagem | 96 | 45 | 48 | 3 |
| Terreno | 37 | 18 | 18 | 1 |
| Água | 89 | 36 | 19 | 34 |
| Ocupação do solo | 112 | 28 | 80 | 4 |
| Geologia e solo | 125 | 47 | 70 | 8 |
| Limites e população | 70 | 21 | 15 | 34 |
| Clima e tempo real | 80 | 3 | 77 | 0 |
| Infraestrutura | 32 | 9 | 11 | 12 |
| Outros | 39 | 12 | 26 | 1 |
| **total** | **691** | **221** | **369** | **101** |

**O que estes números querem dizer.** O SNIG não é um catálogo de imagens: é sobretudo um catálogo
de **planos municipais** (2 133 registos, 41%). A imagem é o segundo maior bloco (1 310) e o que
interessa a este projeto — as barragens e a água — são 75 + 214 + 231 registos espalhados por
`inlandWaters`, `oceans` e `environment`. É por isso que o inventário tem de ser lido por tema e não
pelo total.

---

## 2. Estado dos hosts — o que estava de pé às 13:20 de 11 DEZ

Antes das tabelas, o mapa de disponibilidade. Isto evita a leitura errada de «não usar» **[M]**:

| host | estado | nota |
|---|---|---|
| `snig.dgterritorio.gov.pt` | ✅ 200 | CSW do SNIG |
| `ogcapi.dgterritorio.gov.pt` | ⚠️ 200 com **HTTP 429** em rajada | ver §4.3 |
| `geo.dgterritorio.gov.pt`, `geo2.dgterritorio.gov.pt` | ✅ 200 | ortofotos e COS/CLC |
| `cartografia.dgterritorio.gov.pt` | ✅ 200 | ortofotos 1995–2021 |
| `servicos.dgterritorio.pt` | ✅ 200 | SRUP, incluindo albufeiras classificadas |
| `si.icnf.pt` | ✅ 200 (67 WMS) | mas **sem EPSG:3857** |
| `ogcapi.lneg.pt` | ✅ 200 | 65 coleções |
| `sig.lneg.pt` | ✅ 200 | WMS ArcGIS, respostas vazias nas âncoras |
| `ogcapi.hidrografico.pt` | ✅ 200 | 46 coleções |
| `wssig4.azores.gov.pt` | ⚠️ **403 se levar `Origin`** | sem CORS, bloqueia pré-voo |
| `ambiente.azores.gov.pt` | ⚠️ 200/403 misto | OGC API com limites |
| `irig-sig.madeira.gov.pt` | ✅ 200 | ortofotos 10 cm |
| `geoportal-irig.madeira.gov.pt` | ❌ **503 manutenção** | o URL que a DROTe publicita |
| **`sniambgeo.apambiente.pt`** | ❌ **HTTP 0 (sem resposta)** | PAAP, toda a série de albufeiras |
| `sniambgeoviewer.apambiente.pt` | ✅ 200/302 | shapefiles e PDFs |
| `inspire.apambiente.pt` | ✅ 200 | POAAP via INSPIRE |
| `portaldoclima.pt` | ✅ 200 THREDDS | **sem CORS** |
| `ciranda.cmah.pt` | ❌ HTTP 0 (52 serviços) | Câmara de Angra do Heroísmo |
| `image.discomap.eea.europa.eu` | ❌ **503 «Temporary disruption»** | CLC/HRL/WISE da EEA |
| `overpass-api.de` | ❌ **IP banido** | ver §4.4 |

---

## 3. Tabela completa, por tema

Cada linha é um serviço (ou uma família de serviços idênticos do mesmo host, marcada `×N`).
**O JSON tem as 691 entradas uma a uma**; aqui colapsam-se as que são o mesmo endpoint com
camadas diferentes, para o documento ser legível. A coluna «medido» é do pedido de dados
(HTTP · bytes · segundos · nº de cores), não das *capabilities*.

### Barragens e albufeiras — 11 serviços

| nome | entidade | tipo | 3857 | CORS | medido | licença | veredito |
|---|---|---|---|---|---|---|---|
| Programas Especiais de Albufeiras (PAAP) - Nível de pleno armazenamen… ×2 | Agência Portuguesa do Ambiente, I… | WMS | **não** | **não** | 0 · 0 B · 0.17s |  | não usar — capabilities HTTP 0 (erro) |
| Albufeiras SNIRH — série diária (espelho) (2 camadas) | espelho de dados públicos APA/SNI… | CSV | **não** | sim | 200 · 3.2 MB · 0.14s | dados públicos APA; espelho sem licença dec… | usar já |
| Atlas da Água — Albufeiras (shapefiles APA) (4 camadas) | APA | download | **não** | **não** | 200 · 1.9 MB · 0.45s | notspecified no dados.gov.pt | usar com proxy/cache — shapefile zip (1,96 MB) acessível; licença po… |
| Açudes - Região Autónoma dos Açores (RAA) | Secretaria Regional do Ambiente e… | OGCAPI-Features | sim | **não** | 403 · 5 KB · 0.09s | Licença de utilização - CC-BY-4.0 (https://… | não usar — capabilities HTTP 403 (text/html) |
| CNPGB — Lista e fichas das grandes barragens (160) (2 camadas) | Comissão Nacional Portuguesa das … | HTML-scrape | **não** | **não** | 200 · 57 KB · 0.24s | sem licença de reutilização declarada (site… | usar com proxy/cache — 160 barragens em 8 páginas, com ficha técnica… |
| CNPGB — Mapa de barragens | Comissão Nacional Portuguesa das … | HTML | **não** | **não** | 200 · 288 KB · Nones | sem licença declarada | usar com proxy/cache — 295 KB de página com o mapa; os pontos também… |
| POAAP — Planos de Ordenamento de Albufeiras (INSPIRE) | APA | WMS | **não** | sim | 200 · 13 KB · 3.85s | dados públicos APA; sem licença de reutiliz… | usar com proxy/cache — capabilities OK; só 4326/3763/4258/3035 — sem… |
| Programas Especiais de Albufeiras (PAAP) - Nível de pleno armazenamen… | Agência Portuguesa do Ambiente, I… | WFS | **não** | **não** | 0 · 0 B · 0.17s |  | não usar — capabilities HTTP 0 (erro) |
| SRUP - Albufeiras de águas públicas classificadas | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 15 KB · 0.12s | CC-BY 4.0 (dados abertos DGT) | usar com proxy/cache — só capabilities (sem pedido de dados) |
| SRUP — Albufeiras de Águas Públicas Classificadas | Direção-Geral do Território | WMS | sim | sim | 200 · 5 KB · 3.05s · 359 cores | CC-BY 4.0 (dados abertos DGT) | usar já |

### Imagem — 96 serviços

| nome | entidade | tipo | 3857 | CORS | medido | licença | veredito |
|---|---|---|---|---|---|---|---|
| Ortofotos com resolução 40 cm da ilha de São Miguel - 2004/2005 - Reg… ×18 | Secretaria Regional do Ambiente e… | OGCAPI-Maps | sim | **não** | 200 · 545 B · 0.33s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| OrtoSat 30 cm - Portugal Continental - 2023 (Cor Verdadeira) ×9 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 15 KB · 0.09s | CC-BY 4.0 (dados abertos DGT) | usar com proxy/cache — só capabilities (sem pedido de dados) |
| Eixos de Via da Região Autónoma da Madeira (RAM) ×2 (11 camadas) | Geoglobal, Sistemas de Informação… | WMS | sim | sim | 200 · 14 KB · 0.4s · 490 cores | No conditions apply | usar já |
| Análise multivariada dos sensores Sentinel-2 | Laboratório Nacional de Energia e… | WMS | sim | sim | 200 · 18 KB · 0.34s · 4304 cores | Direitos de Propriedade Intelectual | usar já |
| Carta Administrativa Oficial de Portugal - CAOP2025 (RAA) | Direção-Geral do Território | OGCAPI-Features | **não** | **não** | — | Licença de utilização - CC-BY-4.0 (https://… | não usar — erro: can only concatenate str (not "NoneType… |
| Carta Administrativa Oficial de Portugal - CAOP2025 (RAA) | Direção-Geral do Território | OGCAPI-Maps | **não** | **não** | — | Licença de utilização - CC-BY-4.0 (https://… | não usar — erro: can only concatenate str (not "NoneType… |
| Carta de Portugal Continental na escala 1:1 500 000 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.24s · 168 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Portugal Continental na escala 1:500 000 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 2 KB · 0.25s · 246 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Portugal na escala 1:2 500 000 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 97 B · 0.23s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Cartografia Vetorial (NdD2) dos Municípios da Região Autónoma da Made… (12 camadas) | Geoglobal, Sistemas De Informação… | WMS | sim | sim | 200 · 379 B · 0.11s · 1 cores | No conditions apply | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| EOX Sentinel-2 cloudless 2023 | EOX IT Services | WMTS | sim | sim | 200 · 17 KB · 0.43s · 37951 cores | CC BY-NC-SA 4.0 (2021+); comercial só com l… | não usar — NC-SA: incompatível com uso comercial e conta… |
| Mosaico composto por imagens Sentinel-2 de Portugal continental com r… (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 11 KB · 0.92s · 244 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mosaico composto por imagens Sentinel-2 de Portugal continental com r… (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 11 KB · 1.53s · 248 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mosaico composto por imagens Sentinel-2 de Portugal continental com r… (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 11 KB · 4.1s · 249 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mosaico composto por imagens Sentinel-2 de Portugal continental com r… (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 11 KB · 1.11s · 252 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mosaico composto por imagens Sentinel-2 de Portugal continental com r… (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 10 KB · 1.31s · 250 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mosaico composto por imagens Sentinel-2 de Portugal continental com r… (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 11 KB · 2.02s · 249 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mosaico composto por imagens Sentinel-2 de Portugal continental com r… (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 11 KB · 4.4s · 250 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mosaico composto por imagens Sentinel-2 de Portugal continental com r… (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 11 KB · 4.75s · 251 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mosaico composto por imagens Sentinel-2 de Portugal continental com r… (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 11 KB · 4.28s · 253 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mosaico composto por imagens Sentinel-2 de Portugal continental com r… (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 11 KB · 3.79s · 249 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| OrtoSat 30 cm - Portugal Continental – 2023 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 15 KB · 0.31s · 253 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| OrtoSat 30 cm - Portugal Continental – 2023 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 16 KB · 0.38s · 256 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| OrtoSat 30 cm - Portugal Continental – 2023 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 27 KB · 0.1s · 7596 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotomapas com resolução 10 cm da ilha Graciosa - 2024 - Região Au… (2 camadas) | Municípia, EM, SA | WMS | **não** | **não** | 200 · 26 KB · 0.3s · 6187 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Ortofotomapas com resolução 10 cm da ilha Terceira - 2024 - Região Au… (2 camadas) | Municípia, EM, SA | WMS | **não** | **não** | 200 · 16 KB · 0.3s · 4096 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Ortofotomapas com resolução 10 cm da ilha das Flores - 2024 - Região … (2 camadas) | Municípia, EM, SA | WMS | **não** | **não** | 200 · 411 B · 0.09s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Ortofotomapas com resolução 10 cm da ilha de Santa Maria - 2024 - Reg… (2 camadas) | Municípia, EM, SA | WMS | **não** | **não** | 200 · 24 KB · 0.3s · 6755 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Ortofotomapas com resolução 10 cm da ilha de São Jorge - 2024 - Regiã… (2 camadas) | Municípia, EM, SA | WMS | **não** | **não** | 200 · 11 KB · 0.3s · 2987 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Ortofotomapas com resolução 10 cm da ilha de São Miguel - 2024 - Regi… (3 camadas) | Municípia, EM, SA | WMS | **não** | **não** | 200 · 22 KB · 0.3s · 6211 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Ortofotomapas com resolução 10 cm da ilha do Corvo - 2024 - Região Au… (2 camadas) | Municípia, EM, SA | WMS | **não** | **não** | 200 · 10 KB · 0.3s · 3155 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Ortofotomapas com resolução 10 cm da ilha do Faial - 2024 - Região Au… (2 camadas) | Municípia, EM, SA | WMS | **não** | **não** | 200 · 17 KB · 0.3s · 3702 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Ortofotomapas com resolução 10 cm da ilha do Pico - 2024 - Região Aut… (2 camadas) | Municípia, EM, SA | WMS | **não** | **não** | 200 · 19 KB · 0.3s · 2765 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Ortofotos 1 m - Portugal Continental - 1995 | Direção-Geral do Território | WMS | sim | sim | 200 · 31 KB · 0.08s · 7373 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 1 m - Portugal Continental - 1995 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 34 KB · 0.11s · 7373 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 10 cm - Zonas Costeiras de Portugal Continental - 2014-2015 (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 17 KB · 0.79s · 255 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 25 cm - Portugal Continental - 2018 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 25 KB · 0.11s · 6993 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 25 cm - Portugal Continental - 2018 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 23 KB · 0.07s · 6993 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 25 cm - Portugal Continental - 2018 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 25 KB · 0.1s · 7563 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 25 cm - Portugal Continental - 2025 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 24 KB · 0.08s · 6111 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 25 cm - Portugal Continental - 2025 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 26 KB · 0.1s · 6111 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 25 cm - Portugal Continental - 2025 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 27 KB · 0.12s · 7518 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 25 cm - zona norte de Portugal Continental - 2021 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 36 KB · 0.08s · 13132 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2004-2006 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 28 KB · 0.12s · 8191 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2004-2006 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 30 KB · 0.1s · 9065 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2004-2006 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 25 KB · 0.07s · 8191 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2007 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 27 KB · 0.11s · 7764 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2007 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 29 KB · 0.1s · 8967 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2007 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 24 KB · 0.06s · 7764 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2010 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 24 KB · 0.07s · 7541 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2010 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 27 KB · 0.13s · 7541 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2010 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 28 KB · 0.1s · 8014 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2012 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 27 KB · 0.1s · 7805 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2012 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 24 KB · 0.1s · 7805 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2012 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 26 KB · 0.11s · 8077 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2015 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 24 KB · 0.1s · 7150 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2015 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 20 KB · 0.08s · 5750 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos 50 cm - Portugal Continental - 2015 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 23 KB · 0.13s · 5750 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ortofotos com resolução 40 cm da ilha Graciosa - 2007 - Região Autóno… | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 545 B · 0.09s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Ortofotos com resolução 40 cm da ilha Terceira - 2004 - Região Autóno… | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 545 B · 0.12s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Ortofotos com resolução 40 cm da ilha de Santa Maria - 2005 - Região … | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 545 B · 0.09s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Ortofotos com resolução 40 cm da ilha de São Jorge - 2004/2005 - Regi… | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 545 B · 0.1s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Ortofotos com resolução 40 cm da ilha de São Miguel - 2004/2005 - Reg… | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 42 KB · 0.14s · 15375 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Ortofotos com resolução 40 cm da ilha do Corvo - 2008 - Região Autóno… | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 545 B · 0.09s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Ortofotos com resolução 40 cm da ilha do Faial - 2004/2005/2007 - Reg… | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 545 B · 0.11s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Ortofotos com resolução 40 cm da ilha do Pico - 2007 - Região Autónom… | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 545 B · 0.09s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Ortoimagem com resolução 60 cm da ilha das Flores - 2004 - Região Aut… | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 545 B · 0.08s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| PNOA máxima actualidad (IGN, Espanha) | IGN / SCNE | WMTS | sim | sim | 200 · 19 KB · 0.13s · 29612 cores | CC-BY 4.0 scne.es | usar já |
| Redes de Transporte de Portugal Continental 1:200 000 (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 97 B · 0.33s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Toponímia de Portugal Continental 1:200 000 | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 11 KB · 0.14s | Licença de utilização - CC-BY-4.0 (https://… | usar já |

### Terreno — 37 serviços

| nome | entidade | tipo | 3857 | CORS | medido | licença | veredito |
|---|---|---|---|---|---|---|---|
| Relevo - Região Autónoma dos Açores (RAA) ×10 (10 camadas) | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 12 KB · 0.17s · 90 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Mapa de exposição de vertentes de Portugal Continental (EU DEM) ×2 | Laboratório Nacional de Energia e… | WMS | sim | sim | 200 · 1 KB · 0.16s · 9 cores | Direitos de Propriedade Intelectual | usar já |
| Altimetria - Curva de nível | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 15 KB · 0.1s | CC-BY 4.0 (dados abertos DGT) | usar com proxy/cache — só capabilities (sem pedido de dados) |
| Altimetria de Portugal Continental 1:50 000 | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 17.6 MB · 1.51s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Altimetria de Portugal Continental 1:50 000 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 730 B · 0.09s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Altimetria de Portugal Continental 1:50 000 | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 8 KB · 0.11s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Altimetria de Portugal Continental 1:50 000 (2 camadas) | Direção-Geral do Território | WFS | **não** | sim | 200 · 3 KB · 0.08s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| Carta Geológica da Região Demarcada do Douro à escala 1:25 000 (6 camadas) | Laboratório Nacional de Energia e… | WMS | sim | **não** | 200 · 392 B · 0.11s · 1 cores | Direitos de Propriedade Intelectual | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Copernicus DEM GLO-30 | ESA / Airbus | COG-S3 | sim | sim | 200 · 1 KB · 0.15s | Copernicus DEM: livre, aberto e gratuito (R… | usar com proxy/cache — COG 30 m; não é serviço de tiles — exige pré-… |
| Hipsometria de Portugal Continental | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 1 KB · 0.34s · 136 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Hipsometria de Portugal Continental (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.31s · 136 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Isobatimetria Costeira | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 2.2 MB · 0.82s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| LiDAR 2024 — nuvem 10 pt/m² + MDT/MDS 0,5 m e 2 m (5 camadas) | Direção-Geral do Território | download | **não** | **não** | — | CC-BY 4.0 (dados.gov.pt) | usar com proxy/cache — download por lotes no Centro de Dados; não é … |
| Linhas Isobatimétricas (400m, 800m) | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 60.4 MB · 3.81s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Linhas Isobatimétricas (8m, 16m, 30m) | Instituto Hidrográfico | WFS | **não** | **não** | 200 · 65 KB · 0.22s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Linhas Isobatimétricas (8m, 16m, 30m) | Instituto Hidrográfico | WMS | sim | **não** | 200 · 484 B · 0.09s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Linhas Isobatimétricas (8m, 16m, 30m) | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 567 KB · 0.3s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Marcas de Nivelamento | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 9 KB · 0.32s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Modelo Batimétrico - Guadiana | Instituto Hidrográfico | WMS | **não** | **não** | 0 · 0 B · 0.05s | Licença de utilização – CC-BY-4.0 (https://… | não usar — capabilities HTTP 0 (erro) |
| Modelo Digital do Terreno (MDT) do Arquipélago da Madeira (5 m) (4 camadas) | Direção Regional do Ordenamento d… | WMS | sim | sim | 200 · 13 KB · 0.37s · 195 cores |  | usar já |
| Modelo do Geóide - GeodPT08 (Continente) | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 167 B · 0.36s · 5 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Modelo do Geóide - GeodPT08 (Continente) (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 167 B · 0.27s · 5 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Modelo do Geóide - GeodPT08 (Continente) | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 15 KB · 0.09s | CC-BY 4.0 (dados abertos DGT) | usar com proxy/cache — só capabilities (sem pedido de dados) |
| Nomes do relevo submarino | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 7 KB · 0.06s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Nomes do relevo submarino | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 14 KB · 0.23s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Nomes do relevo submarino | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.23s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Pontos Coordenados | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 8 KB · 0.25s | Licença de utilização - CC-BY-4.0 (https://… | usar já |

### Água — 89 serviços

| nome | entidade | tipo | 3857 | CORS | medido | licença | veredito |
|---|---|---|---|---|---|---|---|
| Plano Pormenor de Salvaguarda de Angra do Heroísmo - Ilha Terceira (R… ×9 | Câmara Municipal de Angra do Hero… | WMS | **não** | **não** | 0 · 0 B · 25.03s | Sem restrições | não usar — capabilities HTTP 0 (erro) |
| Plano Pormenor de Salvaguarda de Angra do Heroísmo - Ilha Terceira (R… ×9 | Câmara Municipal de Angra do Hero… | WMTS | **não** | **não** | 0 · 0 B · 25.03s | Sem restrições | não usar — capabilities HTTP 0 (erro) |
| Plano Pormenor de Salvaguarda de Angra do Heroísmo - Ilha Terceira (R… ×9 | Câmara Municipal de Angra do Hero… | WFS | **não** | **não** | 0 · 0 B · 25.03s | Sem restrições | não usar — capabilities HTTP 0 (erro) |
| Rede HFR - Lisboa ×4 | Instituto Hidrográfico | WFS | **não** | **não** | 200 · 677 B · 0.09s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Rede HFR - Lisboa ×4 | Instituto Hidrográfico | WMS | sim | **não** | 200 · 484 B · 0.06s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Plano Diretor Municipal da Ribeira Brava ×2 (12 camadas) | Direção Regional do Ordenamento d… | WMS | sim | sim | 200 · 6 KB · 0.13s · 220 cores | No conditions apply | usar já |
| SRUP - Captação de águas subterrâneas para abastecimento público ×2 | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 15 KB · 0.2s | CC-BY 4.0 (dados abertos DGT) | usar com proxy/cache — só capabilities (sem pedido de dados) |
| Atlas do Recurso das Ondas (h=0)/Conversor Coluna Água Oscilante [kW/… | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.2s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Carta Hidrográfica de Vale de Cambra | Câmara Municipal de Vale de Cambra | WMS | **não** | **não** | 404 · 315 B · 0.08s |  | não usar — capabilities HTTP 404 (text/html) |
| Eventos com orcas registados em https://geoanavnet.hidrografico.pt | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 11 KB · 0.22s | Licença de utilização – CC-BY-4.0 (https://… | usar já |
| Eventos com orcas registados em https://geoanavnet.hidrografico.pt | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 5 KB · 0.24s | Licença de utilização – CC-BY-4.0 (https://… | usar já |
| Eventos com orcas registados em https://geoanavnet.hidrografico.pt | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 17 KB · 0.22s | Licença de utilização – CC-BY-4.0 (https://… | usar já |
| Eventos com orcas registados em https://www.orcas.pt | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 9 KB · 0.23s | ver metadados | usar já |
| Folha1/Captação de Água Subterrânea | LNEG | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.12s | CC-BY 4.0 (LNEG) | usar já |
| Folha1/Linha de Separação de Bacias Hidrográficas | LNEG | OGCAPI-Features | sim | sim | 200 · 49 KB · 0.13s | CC-BY 4.0 (LNEG) | usar já |
| Folha1/Nascentes | LNEG | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.13s | CC-BY 4.0 (LNEG) | usar já |
| Folha1/Regime de Escoamento de Cursos de Água | LNEG | OGCAPI-Features | sim | sim | 200 · 11 KB · 0.12s | CC-BY 4.0 (LNEG) | usar já |
| Folha6/Caudal instantâneo | LNEG | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.11s | CC-BY 4.0 (LNEG) | usar já |
| Folha6/Linha de Separação de Bacias Hidrográficas | LNEG | OGCAPI-Features | sim | sim | 200 · 284 KB · 0.22s | CC-BY 4.0 (LNEG) | usar já |
| Folha6/Ocorrências Naturais de Água Subterrânea | LNEG | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.1s | CC-BY 4.0 (LNEG) | usar já |
| Folha6/Regime de Escoamento de Cursos de Água | LNEG | OGCAPI-Features | sim | sim | 200 · 13 KB · 0.14s | CC-BY 4.0 (LNEG) | usar já |
| Folha6/Tipo de Ponto de Água Analisado | LNEG | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.11s | CC-BY 4.0 (LNEG) | usar já |
| Fronteira interna da zona marítima mais próxima da linha de costa | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 2.6 MB · 0.52s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| HydroLAKES v1.0 | HydroSHEDS / WWF | download | **não** | **não** | 206 · 782.3 MB · 1.02s | CC-BY 4.0 (HydroSHEDS) | usar com proxy/cache — zip de 820 MB; range requests funcionam (HTTP… |
| Inventário Nacional de Património Geológico (2 camadas) | Laboratório Nacional de Energia e… | WMS | sim | **não** | 200 · 392 B · 0.13s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| JRC Global Surface Water (mensal, 1984-2021) (5 camadas) | JRC / Comissão Europeia | XYZ | sim | sim | 200 · 2 KB · 0.3s · 80 cores | JRC GSW: dados abertos UE (ver termos do pr… | usar já |
| Levantamentos Hidrográficos com Sondador Multifeixe | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 1.1 MB · 0.52s | ver metadados | usar já |
| Linha de costa 1:150 000 | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 10.2 MB · 0.88s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Massas de Água Subterrâneas (Diretiva-Quadro da Água) - Região Autóno… (4 camadas) | Secretaria Regional do Ambiente e… | WFS | **não** | **não** | 200 · 40 KB · 0.11s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Massas de Água Subterrâneas (Diretiva-Quadro da Água) - Região Autóno… (4 camadas) | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 484 B · 0.09s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Modelo Batimétrico - ZLT | Instituto Hidrográfico | WMS | **não** | **não** | 0 · 0 B · 0.03s |  | não usar — capabilities HTTP 0 (erro) |
| Navios Naufragados (Wrecks) | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 12 KB · 0.37s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Navios Naufragados (Wrecks) | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 26 KB · 0.3s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Navios Naufragados (Wrecks) | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 10 KB · 0.25s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Navios Naufragados (Wrecks) | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 16 KB · 0.29s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Pontos de Água | LNEG | OGCAPI-Features | sim | sim | 200 · 5 KB · 0.11s | CC-BY 4.0 (LNEG) | usar já |
| Previsões do HYbrid Coordinate Ocean Model (HYCOM) | Instituto Hidrográfico | OGCAPI-EDR | sim | sim | 400 · 107 B · 0.07s | Licença de utilização - CC-BY-4.0 (https://… | não usar — pedido HTTP 400 (application/json) |
| Previsões do HYbrid Coordinate Ocean Model (HYCOM) | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 400 · 107 B · 0.05s | ver metadados | não usar — pedido HTTP 400 (application/json) |
| Previsões do modelo WAVEWATCH III (WW3) | Instituto Hidrográfico | OGCAPI-EDR | sim | sim | 400 · 107 B · 0.06s | Licença de utilização - CC-BY-4.0 (https://… | não usar — pedido HTTP 400 (application/json) |
| Previsões do modelo WAVEWATCH III (WW3) | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 400 · 107 B · 0.06s | ver metadados | não usar — pedido HTTP 400 (application/json) |
| Programa Regional de Ordenamento do Território da Região Autónoma da … | Direção Regional do Ordenamento d… | WMS | **não** | **não** | 0 · 0 B · 0.0s | No conditions apply | não usar — capabilities HTTP 0 (erro) |
| Rede HFR - Galicia | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.23s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Rede HFR - Lisboa | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 2 KB · 0.22s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Rede HFR - South | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.23s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Rede de Boias Datawell Waverider | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 10 KB · 0.06s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Rede de Boias Fugro Oceanor Wavescan | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 8 KB · 0.26s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Rede de estações de análises químicas (amostras de água) | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 9 KB · 0.23s | ver metadados | usar já |
| Rede de estações de análises químicas (amostras sólidas) | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 9 KB · 0.24s | ver metadados | usar já |
| Rede de estações de perfis CTD | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 8 KB · 0.27s | ver metadados | usar já |
| Rede de estações de perfis VPS | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 9 KB · 0.22s | ver metadados | usar já |
| Rede de estações maregráficas ativas - Observações | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 7 KB · 0.06s | ver metadados | usar já |
| Rede de radares costeiros de alta frequência | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 10 KB · 0.06s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| SNIRH — Sistema Nacional de Informação de Recursos Hídricos (4 camadas) | APA | HTML | **não** | **não** | 200 · 2 KB · 0.26s | dados públicos APA; sem licença de reutiliz… | usar com proxy/cache — aplicação PHP antiga, sem API nem CORS; só sc… |
| Sistemas Aquíferos | LNEG | OGCAPI-Features | sim | sim | 200 · 736 KB · 0.38s | CC-BY 4.0 (LNEG) | usar já |
| aquicultura aguas interiores | ICNF | WMS | **não** | sim | 200 · 457 B · 0.24s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| pontos agua | ICNF | WMS | **não** | sim | 200 · 457 B · 0.86s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| zpp aguaslivres | ICNF | WMS | **não** | sim | 200 · 457 B · 0.9s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |

### Ocupação do solo — 112 serviços

| nome | entidade | tipo | 3857 | CORS | medido | licença | veredito |
|---|---|---|---|---|---|---|---|
| Carta de Ocupação do Solo Conjuntural - 2018 ×7 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 15 KB · 0.07s | CC-BY 4.0 (dados abertos DGT) | usar com proxy/cache — só capabilities (sem pedido de dados) |
| Distribuição dos Habitats protegidos pela Diretiva Habitats (2013-201… ×5 | Secretaria Regional do Ambiente e… | OGCAPI-Features | sim | **não** | 200 · 19 KB · 0.11s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| COSRAM 2007 - Carta de Ocupação e Uso do Solo da Região Autónoma da M… ×3 (8 camadas) | Direção Regional do Ordenamento d… | WMS | sim | sim | 200 · 5 KB · 0.12s · 251 cores | No conditions apply | usar já |
| CORINE Land Cover - 1990 (4 camadas) | Direção-Geral do Território | WFS | **não** | sim | 200 · 20 KB · 0.11s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| CORINE Land Cover - 1990 (4 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 3 KB · 0.23s · 446 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| COSRAM 2018 - Carta de Ocupação e Uso do Solo da Região Autónoma da M… (3 camadas) | Direção Regional do Ordenamento d… | WMS | sim | sim | 200 · 379 B · 0.12s · 1 cores | No conditions apply | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Carta de Ocupação do Solo Conjuntural - 2018 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.31s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2018 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 3 KB · 0.68s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2020 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.38s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2020 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 3 KB · 0.9s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2021 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.26s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2021 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 3 KB · 0.81s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2022 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.34s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2022 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 3 KB · 0.82s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2023 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.26s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2023 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 3 KB · 0.79s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2023 Pré-Verão (5 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.32s · 9 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2024 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.27s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2024 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 3 KB · 1.17s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2025 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.3s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Ocupação do Solo Conjuntural - 2025 | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 200 · 3 KB · 0.97s · 10 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Perdas de Vegetação em Floresta e Mato (4 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 754 B · 0.09s · 55 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Uso e Ocupação do Solo (COS) - Série 1 -  (1995v2 - 2018v2) (5 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 3 KB · 0.21s · 473 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Uso e Ocupação do Solo (COS) - Série 2 -  (2018v3 - 2023v1) (4 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 4 KB · 0.33s · 685 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta de Uso e Ocupação do Solo (COS) - Série 2 -  (2018v3 - 2023v1) | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 400 · 107 B · 0.05s | Licença de utilização - CC-BY-4.0 (https://… | não usar — pedido HTTP 400 (image/png) |
| Carta de Uso e Ocupação do Solo (COS) - Série 2 -  (2018v3 - 2023v1) | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 400 · 107 B · 0.05s | Licença de utilização - CC-BY-4.0 (https://… | não usar — pedido HTTP 400 (image/png) |
| Carta de Uso e Ocupação do Solo (COS) - Série 2 - (2018v4 - 2025v1) | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 400 · 107 B · 0.06s | Licença de utilização - CC-BY-4.0 (https://… | não usar — pedido HTTP 400 (image/png) |
| Carta de Uso e Ocupação do Solo (COS) - Série 2 - (2018v4 - 2025v1) | Direção-Geral do Território | OGCAPI-Maps | sim | sim | 400 · 107 B · 0.09s | Licença de utilização - CC-BY-4.0 (https://… | não usar — pedido HTTP 400 (image/png) |
| ESA WorldCover 10 m | ESA | COG-S3 | sim | sim | 206 · 195 KB · 0.32s | CC-BY 4.0 | usar com proxy/cache — COG 10 m: bom para máscara de água/vegetação,… |
| Limites DRCNF | ICNF | WMS | **não** | sim | 200 · 457 B · 0.34s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| Mapa Agrícola e Florestal de Portugal Continental 1951-1980 (MAF1951-… | Direção-Geral do Território | WMS | sim | sim | 200 · 5 KB · 0.59s · 719 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mapas Intra-Anuais do Estado da Vegetação (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 2 KB · 2.87s · 58 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mapas Intra-Anuais do Estado da Vegetação (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 2 KB · 2.73s · 41 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mapas Intra-Anuais do Estado da Vegetação (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 2 KB · 3.17s · 45 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mapas Intra-Anuais do Estado da Vegetação (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 2 KB · 3.27s · 57 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Mapas Intra-Anuais do Estado da Vegetação (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 2 KB · 3.84s · 44 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| SRUP - Carta de Perigosidade de Incêndio Rural | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 15 KB · 0.09s | CC-BY 4.0 (dados abertos DGT) | usar com proxy/cache — só capabilities (sem pedido de dados) |
| ai sapadores | ICNF | WMS | **não** | sim | 200 · 457 B · 0.14s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| anilhagem aves (3 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.26s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| areas ardidas (12 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.53s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| arv class | ICNF | WMS | **não** | sim | 200 · 457 B · 0.22s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| atlas anfibios repteis obs | ICNF | WMS | **não** | sim | 200 · 457 B · 0.11s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| atlas aves (3 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 1.55s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| atlas bivalves 2007 | ICNF | WMS | **não** | sim | 200 · 457 B · 1.05s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| atlas morcegos | ICNF | WMS | **não** | sim | 200 · 457 B · 1.36s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| biosfera | ICNF | WMS | **não** | sim | 200 · 457 B · 0.27s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| carbono organico solo | ICNF | WMS | **não** | sim | 200 · 457 B · 0.27s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| censo lobo iberico (9 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 1.3s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| concessoes pesca | ICNF | WMS | **não** | sim | 200 · 457 B · 0.35s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| cont aquaticas (3 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.48s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| dados aquariport | ICNF | WMS | **não** | sim | 200 · 457 B · 0.59s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| dir aves | ICNF | WMS | **não** | sim | 200 · 457 B · 0.47s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| especies diretiva habitats (3 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 1.2s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| freg locais inter nematodo | ICNF | WMS | **não** | sim | 200 · 457 B · 0.87s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| freg prioritarias (8 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 1.79s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| freg zonas tampao nematodo | ICNF | WMS | **não** | sim | 200 · 457 B · 0.35s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| geoparques | ICNF | WMS | **não** | sim | 200 · 457 B · 0.2s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| geossitios | ICNF | WMS | **não** | sim | 200 · 457 B · 0.6s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| habitats diretiva (3 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.1s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| habitats zec (7 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.91s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| ifn (5 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.2s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| indice aridez | ICNF | WMS | **não** | sim | 200 · 457 B · 1.61s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| iqv (3 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 1.63s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| ldi | ICNF | WMS | **não** | sim | 200 · 457 B · 0.46s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| locais criticos incendio | ICNF | WMS | **não** | sim | 200 · 457 B · 1.07s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| locais icnf | ICNF | WMS | **não** | sim | 200 · 457 B · 0.14s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| lv flora10k | ICNF | WMS | **não** | sim | 200 · 457 B · 0.1s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| lv mamiferos | ICNF | WMS | **não** | sim | 200 · 457 B · 0.25s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| obs aves | ICNF | WMS | **não** | sim | 200 · 457 B · 0.75s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| peap (4 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.99s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| percursos pedestres | ICNF | WMS | **não** | sim | 200 · 457 B · 0.88s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| perigosidade conjuntural (6 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 1.12s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| perigosidade estrutural 2020 2030 | ICNF | WMS | **não** | sim | 200 · 457 B · 1.75s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| poap (2 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 1.26s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| popnrf fundeadouros | ICNF | WMS | **não** | sim | 200 · 457 B · 0.23s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| popnrf fundeadouros vertices | ICNF | WMS | **não** | sim | 200 · 457 B · 0.49s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| pradarias marinhas sado | ICNF | WMS | **não** | sim | 200 · 457 B · 1.24s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| prof total (4 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 1.1s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| psrn2000 dir aves valores | ICNF | WMS | **não** | sim | 200 · 457 B · 1.12s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| psrn2000 fauna (4 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.99s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| psrn2000 flora (3 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.34s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| psrn2000 habitats nacional | ICNF | WMS | **não** | sim | 200 · 457 B · 0.6s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| psrn2000 habitats nacional l | ICNF | WMS | **não** | sim | 200 · 457 B · 0.63s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| ramsar continente | ICNF | WMS | **não** | sim | 200 · 457 B · 0.24s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| rede primaria | ICNF | WMS | **não** | sim | 200 · 457 B · 1.14s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| refloa rf | ICNF | WMS | **não** | sim | 200 · 457 B · 0.23s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| regioes cinegeticas | ICNF | WMS | **não** | sim | 200 · 457 B · 0.48s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| reservas biogeneticas | ICNF | WMS | **não** | sim | 200 · 457 B · 0.89s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| rnap | ICNF | WMS | **não** | sim | 200 · 457 B · 0.63s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| roazes sado (3 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.32s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| rp florestais (12 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 1.43s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| sic | ICNF | WMS | **não** | sim | 200 · 457 B · 0.68s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| susc desert (5 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.52s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| tpgi (4 camadas) | ICNF | WMS | **não** | sim | 200 · 457 B · 0.5s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| zif | ICNF | WMS | **não** | sim | 200 · 457 B · 0.57s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| zonamento biosfera | ICNF | WMS | **não** | sim | 200 · 457 B · 1.15s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| zonas caca | ICNF | WMS | **não** | sim | 200 · 457 B · 0.55s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| zpe | ICNF | WMS | **não** | sim | 200 · 457 B · 0.66s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| zpp profissional | ICNF | WMS | **não** | sim | 200 · 457 B · 0.49s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| zpr pesca reservada | ICNF | WMS | **não** | sim | 200 · 457 B · 0.57s | ver condições de utilização ICNF | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |

### Geologia e solo — 125 serviços

| nome | entidade | tipo | 3857 | CORS | medido | licença | veredito |
|---|---|---|---|---|---|---|---|
| Cartografia dos Mármores de Viana do Alentejo – Alvito (1999) ×39 (8 camadas) | Laboratório Nacional de Energia e… | WMS | sim | **não** | 200 · 392 B · 0.12s · 1 cores | Direitos de Propriedade Intelectual | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Infraestrutura integrada para o transporte e armazenamento de CO2 no … ×12 (12 camadas) | Laboratório Nacional de Energia e… | WMS | sim | sim | 200 · 1 KB · 0.19s · 53 cores | Direitos de Propriedade Intelectual | usar já |
| Carta Geológica de Portugal à escala 1:500 000 ×6 (5 camadas) | Laboratório Nacional de Energia e… | WFS | **não** | sim | 200 · 435 B · 0.37s | https://creativecommons.org/licenses/by/4.0/ | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| Dados harmonizados da Carta Geológica de Portugal, escala 1:1 000 000 ×4 (5 camadas) | Laboratório Nacional de Energia e… | WMS | sim | sim | 200 · 585 B · 0.22s · 2 cores |  | usar já |
| Dados harmonizados da Carta Geológica de Portugal, escala 1:50 000 ×4 (5 camadas) | Laboratório Nacional de Energia e… | WFS | **não** | sim | 400 · 467 B · 0.16s | Licença de utilização - CC-BY-4.0 (https://… | não usar — pedido HTTP 400 (text/xml) |
| A 100 metros altura/NEPs [h/ano] | LNEG | OGCAPI-Maps | sim | sim | 200 · 455 B · 0.19s · 2 cores | CC-BY 4.0 (LNEG) | usar já |
| A 20 metros altura/Factor de escala de Weibull [m/s] | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.18s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| A 20 metros altura/Factor de forma de Weibull | LNEG | OGCAPI-Maps | sim | sim | 200 · 437 B · 0.18s · 2 cores | CC-BY 4.0 (LNEG) | usar já |
| A 20 metros altura/Fluxo de potência incidente [W/m2] | LNEG | OGCAPI-Maps | sim | sim | 200 · 392 B · 0.18s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| A 20 metros altura/Velocidade média [m/s] | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.2s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| A 80 metros altura/Factor de escala de Weibull [m/s] | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.2s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| A 80 metros altura/Factor de forma de Weibull | LNEG | OGCAPI-Maps | sim | sim | 200 · 392 B · 0.19s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| A 80 metros altura/Fluxo de potência incidente [W/m2] | LNEG | OGCAPI-Maps | sim | sim | 200 · 392 B · 0.19s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| A 80 metros altura/NEPs [h/ano] | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.2s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| A 80 metros altura/Velocidade média [m/s] | LNEG | OGCAPI-Maps | sim | sim | 200 · 412 B · 0.18s · 2 cores | CC-BY 4.0 (LNEG) | usar já |
| Atlas Geotérmico de Portugal Continental | Laboratório Nacional de Energia e… | OGCAPI-Features | **não** | **não** | — | Licença de utilização - CC-BY-4.0 (https://… | não usar — erro: can only concatenate str (not "NoneType… |
| Atlas Geotérmico de Portugal Continental | Laboratório Nacional de Energia e… | OGCAPI-Maps | **não** | **não** | — | Licença de utilização - CC-BY-4.0 (https://… | não usar — erro: can only concatenate str (not "NoneType… |
| Atlas do Recurso Eólico (h=100m)/ Fluxo de Potência Incidente do Vent… | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.19s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Atlas do Recurso Eólico (h=100m)/NEPS Sistema Fixo Jacket [h/ano] | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.19s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Atlas do Recurso Eólico (h=100m)/NEPS Sistema Fixo Monopilar [h/ano] | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.18s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Atlas do Recurso Eólico (h=100m)/NEPS Sistema Flutuante [h/ano] | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.19s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Atlas do Recurso Eólico (h=100m)/NEPS [h/ano] | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.18s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Atlas do Recurso Eólico (h=100m)/Recurso Eólico Offshore Combinado [h… | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.19s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Atlas do Recurso Eólico (h=100m)/Velocidade Horizontal do Vento [m/s] | LNEG | OGCAPI-Maps | sim | sim | 500 · 2 KB · 0.2s | CC-BY 4.0 (LNEG) | não usar — pedido HTTP 500 (text/html) |
| Atlas do Recurso das Ondas (h=0)/Conversor Dois Corpos em Arfagem [kW… | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.19s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Atlas do Recurso das Ondas (h=0)/Conversor Pala oscilante Fundo Mar [… | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.18s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Atlas do Recurso das Ondas (h=0)/Recurso Energético das Ondas [kW/m] | LNEG | OGCAPI-Maps | sim | sim | 200 · 390 B · 0.19s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Capacidade Térmica Volumétrica Superficial | LNEG | OGCAPI-Features | sim | sim | 200 · 1023 KB · 0.43s | CC-BY 4.0 (LNEG) | usar já |
| Carta Geológica da Ilha da Madeira na escala 1:50.000 (12 camadas) | Direção Regional do Ordenamento d… | WMS | sim | sim | 200 · 5 KB · 0.13s · 177 cores | No conditions apply | usar já |
| Condutividades Térmicas Superficiais | LNEG | OGCAPI-Features | sim | sim | 200 · 1023 KB · 0.51s | CC-BY 4.0 (LNEG) | usar já |
| Dados harmonizados da Carta Geológica da Região do Algarve - Folha do… (3 camadas) | Laboratório Nacional de Energia e… | WMS | sim | sim | 200 · 392 B · 0.24s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| DadosHarmonizados1M/Falhas | LNEG | OGCAPI-Features | sim | sim | 200 · 39 KB · 0.14s | CC-BY 4.0 (LNEG) | usar já |
| DadosHarmonizados1M/Idades Representativas | LNEG | OGCAPI-Features | sim | sim | 200 · 149 KB · 0.17s | CC-BY 4.0 (LNEG) | usar já |
| DadosHarmonizados1M/Litologias Representativas | LNEG | OGCAPI-Features | sim | sim | 200 · 149 KB · 0.19s | CC-BY 4.0 (LNEG) | usar já |
| DadosHarmonizados200k/Idades Representativas | LNEG | OGCAPI-Features | sim | sim | 200 · 22 KB · 0.13s | CC-BY 4.0 (LNEG) | usar já |
| DadosHarmonizados200k/Litologias Representativas | LNEG | OGCAPI-Features | sim | sim | 200 · 22 KB · 0.13s | CC-BY 4.0 (LNEG) | usar já |
| DadosHarmonizados50k/Idades Representativas | LNEG | OGCAPI-Features | sim | sim | 200 · 53 KB · 0.17s | CC-BY 4.0 (LNEG) | usar já |
| DadosHarmonizados50k/Litologias Representativas | LNEG | OGCAPI-Features | sim | sim | 200 · 53 KB · 0.15s | CC-BY 4.0 (LNEG) | usar já |
| DadosHarmonizados50k/Sondagens | LNEG | OGCAPI-Features | sim | sim | 200 · 7 KB · 0.11s | CC-BY 4.0 (LNEG) | usar já |
| Densidade de Fluxo de Calor (DFC) | LNEG | OGCAPI-Maps | sim | sim | 200 · 392 B · 0.19s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Falhas Ativas Quaternárias da Ibéria (QAFI) (4 camadas) | Laboratório Nacional de Energia e… | WMS | sim | sim | 200 · 392 B · 0.14s · 1 cores | Licença de utilização - CC-BY-SA-4.0 (https… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Folha1/Aptidão Aquífera | LNEG | OGCAPI-Features | sim | sim | 200 · 39 KB · 0.13s | CC-BY 4.0 (LNEG) | usar já |
| Folha1/Classificação Hidrogeológica | LNEG | OGCAPI-Features | sim | sim | 200 · 87 KB · 0.16s | CC-BY 4.0 (LNEG) | usar já |
| Folha1/Hidroquímica | LNEG | OGCAPI-Features | sim | sim | 200 · 4 KB · 0.18s | CC-BY 4.0 (LNEG) | usar já |
| Folha1/Indicações Relativas ao Fluxo Subterrâneo | LNEG | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.11s | CC-BY 4.0 (LNEG) | usar já |
| Folha1/Penetração Marinha | LNEG | OGCAPI-Features | sim | sim | 200 · 26 KB · 0.12s | CC-BY 4.0 (LNEG) | usar já |
| Folha1/Recursos Hidrominerais | LNEG | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.11s | CC-BY 4.0 (LNEG) | usar já |
| Folha1/Símbolos Estruturais | LNEG | OGCAPI-Features | sim | sim | 200 · 5 KB · 0.11s | CC-BY 4.0 (LNEG) | usar já |
| Folha6/Agrupamento Hidrogeológico | LNEG | OGCAPI-Features | sim | sim | 200 · 108 KB · 0.16s | CC-BY 4.0 (LNEG) | usar já |
| Folha6/Quimismo | LNEG | OGCAPI-Features | sim | sim | 200 · 4 KB · 0.11s | CC-BY 4.0 (LNEG) | usar já |
| Folha6/Recursos Hídricos Subterrâneos Renováveis por Recarga Direta (… | LNEG | OGCAPI-Features | sim | sim | 200 · 60 KB · 0.15s | CC-BY 4.0 (LNEG) | usar já |
| Folha6/Símbolos Estruturais | LNEG | OGCAPI-Features | sim | sim | 200 · 18 KB · 0.13s | CC-BY 4.0 (LNEG) | usar já |
| Gradiente Geotérmico | LNEG | OGCAPI-Maps | sim | sim | 200 · 394 B · 0.18s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Ocorrências Minerais SIORMINP | LNEG | OGCAPI-Features | sim | sim | 200 · 13 KB · 0.11s | CC-BY 4.0 (LNEG) | usar já |
| Origem dos Dados | LNEG | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.12s | CC-BY 4.0 (LNEG) | usar já |
| Rede de estações sísmicas do IPMA, Portugal (3 camadas) | Instituto Português do Mar e da A… | WMS | sim | sim | 200 · 554 B · 0.16s | Serviço de visualização sem restrições. Des… | usar já |
| Sistema de Informação de Ocorrências e Recursos Minerais Portugueses … (12 camadas) | Laboratório Nacional de Energia e… | WFS | **não** | **não** | 400 · 529 B · 0.11s | Licença de utilização - CC-BY-4.0 (https://… | não usar — pedido HTTP 400 (application/xml) |
| Sondagem | LNEG | OGCAPI-Features | sim | sim | 200 · 5 KB · 0.12s | CC-BY 4.0 (LNEG) | usar já |
| Temperaturas a 1000 m em ºC | LNEG | OGCAPI-Maps | sim | sim | 200 · 393 B · 0.2s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Temperaturas a 2000 m em ºC | LNEG | OGCAPI-Maps | sim | sim | 200 · 393 B · 0.2s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Temperaturas a 250 m em ºC | LNEG | OGCAPI-Maps | sim | sim | 200 · 392 B · 0.19s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Temperaturas a 500 m em ºC | LNEG | OGCAPI-Maps | sim | sim | 200 · 393 B · 0.27s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Temperaturas a 5000 m em ºC | LNEG | OGCAPI-Maps | sim | sim | 200 · 392 B · 0.22s · 1 cores | CC-BY 4.0 (LNEG) | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Unidades Hidrogeológicas | LNEG | OGCAPI-Features | sim | sim | 200 · 1.0 MB · 0.44s | CC-BY 4.0 (LNEG) | usar já |
| Zonamento da DFC | LNEG | OGCAPI-Features | sim | sim | 200 · 2.3 MB · 0.81s | CC-BY 4.0 (LNEG) | usar já |

### Limites e população — 70 serviços

| nome | entidade | tipo | 3857 | CORS | medido | licença | veredito |
|---|---|---|---|---|---|---|---|
| Plano Diretor Municipal de São Vicente ×9 (5 camadas) | Direção Regional do Ordenamento d… | WMS | sim | sim | 200 · 379 B · 0.12s · 1 cores | No conditions apply | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Plano Diretor Municipal de Angra do Heroísmo - Ilha Terceira (Região … ×8 | Câmara Municipal de Angra do Hero… | WMS | **não** | **não** | 0 · 0 B · 25.03s | Sem restrições | não usar — capabilities HTTP 0 (erro) |
| Plano Diretor Municipal de Angra do Heroísmo - Ilha Terceira (Região … ×8 | Câmara Municipal de Angra do Hero… | WFS | **não** | **não** | 0 · 0 B · 25.03s | Sem restrições | não usar — capabilities HTTP 0 (erro) |
| Plano Diretor Municipal de Angra do Heroísmo - Ilha Terceira (Região … ×6 | Câmara Municipal de Angra do Hero… | WMTS | **não** | **não** | 0 · 0 B · 25.03s | Sem restrições | não usar — capabilities HTTP 0 (erro) |
| Arribas Alcantiladas da Região Autónoma da Madeira ×4 (10 camadas) | Direção Regional do Ambiente e Ma… | WMS | sim | sim | 200 · 2 KB · 0.12s · 165 cores | No conditions apply | usar já |
| Plano Diretor Municipal de Angra do Heroísmo - Ilha Terceira (Região … ×2 | Câmara Municipal de Angra do Hero… | WMTS | **não** | **não** | 0 · 0 B · 25.03s | Sem restrições | não usar — capabilities HTTP 0 (erro) |
| Áreas de Acolhimento Empresarial (AAE) - Lotes ×2 | Comissão de Coordenação e Desenvo… | WFS | **não** | **não** | 0 · 0 B · 25.03s | Licença de utilização - CC-BY-4.0 (https://… | não usar — capabilities HTTP 0 (erro) |
| Cadastro Predial | Direção-Geral do Território | WMS | sim | sim | 200 · 4 KB · 0.76s · 232 cores | Este Conjunto de Dados Geográfico está lice… | usar já |
| Cadastro Predial | Direção-Geral do Território | WFS | **não** | sim | 200 · 10 KB · 1.59s | Este Conjunto de Dados Geográfico está lice… | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| Carta Administrativa Oficial de Portugal - CAOP2025 (Continente) | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 4.8 MB · 0.52s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta Administrativa Oficial de Portugal - CAOP2025 (Continente) | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 1.6 MB · 0.22s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta Administrativa Oficial de Portugal - CAOP2025 (Continente) | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 195 KB · 0.16s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta Administrativa Oficial de Portugal - CAOP2025 (Continente) | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 30.3 MB · 2.5s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta Administrativa Oficial de Portugal - CAOP2025 (Continente) | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 22.4 MB · 1.99s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta Administrativa Oficial de Portugal - CAOP2025 (Continente) | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 49.6 MB · 6.83s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta Administrativa Oficial de Portugal - CAOP2025 (Continente) (8 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 2 KB · 0.1s · 184 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta Administrativa Oficial de Portugal - CAOP2025 (Continente) | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 38.7 MB · 3.43s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta Administrativa Oficial de Portugal - CAOP2025 (Continente) | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 488 KB · 0.16s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Carta Administrativa Oficial de Portugal - CAOP2025 (RAA) (12 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 484 B · 0.06s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Carta Administrativa Oficial de Portugal - CAOP2025 (RAM) (8 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 484 B · 0.06s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Carta de Interface de Áreas Edificadas Conjuntural (3 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 2 KB · 0.07s · 202 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Linhas de fecho das desembocaduras dos rios Minho e Guadiana | Instituto Hidrográfico | WFS | **não** | **não** | 200 · 1 KB · 0.1s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Linhas de fecho das desembocaduras dos rios Minho e Guadiana | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.39s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Linhas de fecho das desembocaduras dos rios Minho e Guadiana | Instituto Hidrográfico | WMS | sim | **não** | 200 · 484 B · 0.08s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Lugares de Vale de Cambra | Câmara Municipal de Vale de Cambra | WMS | **não** | **não** | 404 · 315 B · 0.15s |  | não usar — capabilities HTTP 404 (text/html) |
| Mapa Anual de Culturas Agrícolas Temporárias (6 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 232 B · 0.3s · 5 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Planos Territoriais Municipais (PTM) | Comissão de Coordenação e Desenvo… | WMS | **não** | **não** | 0 · 0 B · 25.03s | Licença de utilização - CC-BY-4.0 (https://… | não usar — capabilities HTTP 0 (erro) |
| Planos Territoriais Municipais (PTM) | Comissão de Coordenação e Desenvo… | WFS | **não** | **não** | 0 · 0 B · 25.05s | Licença de utilização - CC-BY-4.0 (https://… | não usar — capabilities HTTP 0 (erro) |
| Planta de Compromissos Urbanísticos - Alteração do PDM de Nordeste (I… (12 camadas) | Globaleda - Telecomunicações E Si… | WMS | sim | sim | 404 · 685 B · 0.14s | Permissão de Visualização | não usar — pedido HTTP 404 (text/html) |
| Regiões de Busca e Salvamento | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 2.8 MB · 0.42s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Reserva Ecológica Nacional do Algarve - Ocorrências | Comissão de Coordenação e Desenvo… | WMS | **não** | **não** | 0 · 0 B · 25.03s | Licença de utilização - CC-BY-4.0 (https://… | não usar — capabilities HTTP 0 (erro) |
| Unidades Administrativas (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 2 KB · 0.07s · 121 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Unidades Administrativas (2 camadas) | Direção-Geral do Território | WFS | **não** | sim | 200 · 60 KB · 0.08s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| Zona Livre Tecnológica Infante D. Henrique | Instituto Hidrográfico | OGCAPI-Features | sim | **não** | 502 · 166 B · 0.07s | Licença de utilização - CC-BY-4.0 (https://… | não usar — capabilities HTTP 502 (text/html) |
| Zona Livre Tecnológica Infante D. Henrique | Instituto Hidrográfico | OGCAPI-Features | sim | **não** | 502 · 166 B · 0.05s | Licença de utilização - CC-BY-4.0 (https://… | não usar — capabilities HTTP 502 (text/html) |
| Zona Livre Tecnológica Viana do Castelo | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 3 KB · 0.23s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Zona Livre Tecnológica Viana do Castelo | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 6 KB · 0.23s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Áreas de Acolhimento Empresarial (AAE) - Lotes | Comissão de Coordenação e Desenvo… | WMS | **não** | **não** | 0 · 0 B · 25.03s | Licença de utilização - CC-BY-4.0 (https://… | não usar — capabilities HTTP 0 (erro) |

### Clima e tempo real — 80 serviços

| nome | entidade | tipo | 3857 | CORS | medido | licença | veredito |
|---|---|---|---|---|---|---|---|
| Média da Temperatura Mínima do Ar, Abril 1971-2000 ×76 | Instituto Português do Mar e da A… | WMS | sim | **não** | 200 · 943 B · 0.06s · 3 cores | O acesso à informação disponibilizada é púb… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Classificação Climática de Köppen, Portugal Continental, 1971-2000 (11 camadas) | Instituto Português do Mar e da A… | WMS | sim | sim | 200 · 374 B · 0.62s · 2 cores | Serviço de visualização sem restrições. Des… | usar já |
| Evapotranspiração Real - Região Autónoma dos Açores (RAA) | Secretaria Regional do Ambiente e… | OGCAPI-Maps | sim | **não** | 200 · 545 B · 0.21s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| IPMA — open data (estações, previsão, avisos) (3 camadas) | IPMA | JSON | **não** | sim | 200 · 49 KB · 0.08s | dados abertos IPMA (ver termos) | usar já |
| Rede de estações meteorológicas do IPMA, Portugal (3 camadas) | Instituto Português do Mar e da A… | WMS | sim | sim | 200 · 554 B · 0.15s | Serviço de visualização sem restrições. Des… | usar já |

### Infraestrutura — 32 serviços

| nome | entidade | tipo | 3857 | CORS | medido | licença | veredito |
|---|---|---|---|---|---|---|---|
| Intervenções Ocorridas na amL ×9 | TML - Transportes Metropolitanos … | OGCAPI-Maps | sim | sim | 400 · 107 B · 0.04s |  | não usar — pedido HTTP 400 (image/png) |
| ANAVnet - Avisos à Navegação e Avisos aos Navegantes Temporários (em … ×3 | Instituto Hidrográfico | WFS | **não** | **não** | 200 · 5 KB · 0.09s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| ANAVnet - Avisos à Navegação e Avisos aos Navegantes Temporários (em … ×3 | Instituto Hidrográfico | WMS | sim | **não** | 200 · 489 B · 0.06s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Património arqueológico ×2 | Património Cultural, I.P. | WFS | **não** | sim | 200 · 435 B · 0.26s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| Património arqueológico ×2 | Património Cultural, I.P. | WMS | sim | sim | 200 · 452 B · 0.2s · 3 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| ANAVnet - Avisos à Navegação e Avisos aos Navegantes Temporários (em … | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 17 KB · 0.28s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| ANAVnet - Avisos à Navegação e Avisos aos Navegantes Temporários (em … | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 11 KB · 0.3s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| ANAVnet - Avisos à Navegação e Avisos aos Navegantes Temporários (em … | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 12 KB · 0.28s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ajudas à Navegação | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 9 KB · 0.7s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Catálogo de Cartas Eletrónicas de Navegação | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 18 KB · 0.29s | Sem restrições. Licença de utilização - CC-… | usar já |
| Catálogo de Cartas de Papel | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 17 KB · 0.26s | Sem restrições. Licença de utilização - CC-… | usar já |
| E-Redes — dados abertos (rede elétrica) | E-Redes | Opendatasoft | **não** | sim | 200 · 55 KB · 0.45s | OpenDataSoft; ver termos de cada dataset | usar já |
| Edifícios da Carta Militar Itinerária de Portugal Continental à escal… | Centro de Informação Geoespacial … | WFS | **não** | **não** | 400 · 538 B · 0.28s | Licença de utilização – CC BY-NC 4.0 (https… | não usar — pedido HTTP 400 (application/xml) |
| OpenStreetMap Overpass API (2 camadas) | OSM Foundation | Overpass | **não** | **não** | 0 · 0 B · 25.13s | ODbL 1.0 | não usar — instância principal devolveu 'permanently ban… |
| Rede Nacional de Autoestradas à escala 1:10 000 | Instituto da Mobilidade e dos Tra… | WFS | **não** | sim | 200 · 1 KB · 0.46s | Sem restrições | usar com proxy/cache — só capabilities (sem pedido de dados) |
| Rede Nacional de Autoestradas à escala 1:10 000 | Instituto da Mobilidade e dos Tra… | WMTS | **não** | sim | 200 · 1 KB · 0.51s | Sem restrições | usar com proxy/cache — só capabilities (sem pedido de dados) |
| Rede de telecomunicações da CMAH - Ilha Terceira (Região Autónoma dos… | Câmara Municipal de Angra do Hero… | WMS | **não** | **não** | 0 · 0 B · 25.01s | Sem restrições | não usar — capabilities HTTP 0 (erro) |
| Redes de Transporte de Portugal Continental - Estradas | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 15 KB · 0.08s | CC-BY 4.0 (dados abertos DGT) | usar com proxy/cache — só capabilities (sem pedido de dados) |

### Outros — 39 serviços

| nome | entidade | tipo | 3857 | CORS | medido | licença | veredito |
|---|---|---|---|---|---|---|---|
| COS2018v3-S2 ×16 | Direção-Geral do Território | OGCAPI-Features | sim | sim | 200 · 15 KB · 0.1s | CC-BY 4.0 (dados abertos DGT) | usar com proxy/cache — só capabilities (sem pedido de dados) |
| Programa para a Orla Costeira da Ilha da Madeira (POCMAD) ×3 (12 camadas) | Direção Regional do Ambiente e Ma… | WMS | sim | sim | 200 · 17 KB · 1.76s · 2717 cores | No conditions apply | usar já |
| Base de Dados de sondagens geológicas - SONDABASE ×2 | Laboratório Nacional de Energia e… | WMS | sim | sim | 200 · 1 KB · 0.14s · 22 cores |  | usar já |
| Distribuição das Espécies protegidas pela Diretiva Aves (2013-2018) -… ×2 | Secretaria Regional do Ambiente e… | OGCAPI-Features | sim | **não** | 200 · 30 KB · 0.1s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Áreas Classificadas da Região Autónoma da Madeira ×2 (7 camadas) | Direção Regional do Ordenamento d… | WMS | sim | sim | 200 · 379 B · 0.15s · 1 cores | No conditions apply | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Atlas Urbano 2006 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 7 KB · 1.17s · 243 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Atlas Urbano 2012 (4 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 7 KB · 23.7s · 243 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Base de Dados Geográfica do Município de Nordeste (ilha de São Miguel… (12 camadas) | Globaleda | WMS | sim | sim | 200 · 520 B · 0.17s | Sem restrições / Sem restrições | usar já |
| Cobertura dos Sedimentos Superficiais da Plataforma Continental Portu… | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 403 KB · 0.31s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Distribuição das Espécies protegidas pela Diretiva Aves (2008-2012) -… (5 camadas) | Secretaria Regional do Ambiente e… | WMS | sim | **não** | 200 · 484 B · 0.09s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Distribuição das Espécies protegidas pela Diretiva Aves (2008-2012) -… (5 camadas) | Secretaria Regional do Ambiente e… | WFS | **não** | **não** | 200 · 13 KB · 0.09s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem CORS — precisa de proxy nosso |
| Distribuição das Espécies protegidas pela Diretiva Aves (2008-2012) -… (12 camadas) | Secretaria Regional do Ambiente e… | WMS | sim | sim | 500 · 1 KB · 0.99s | Licença de utilização - CC-BY-4.0 (https://… | não usar — pedido HTTP 500 (text/html) |
| Rede Geodésica Nacional - RGN (5 camadas) | Direção-Geral do Território | WFS | **não** | sim | 200 · 3 KB · 0.09s | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — sem EPSG:3857 — precisa de reprojeção |
| Rede Geodésica Nacional - RGN (6 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 1 KB · 0.12s · 5 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| Ruído Impulsivo | Instituto Hidrográfico | OGCAPI-Features | sim | sim | 200 · 2.8 MB · 0.46s | Licença de utilização - CC-BY-4.0 (https://… | usar já |
| SRUP - Sistemas de Gestão Integrada de Fogos Rurais - Áreas | Direção-Geral do Território | OGCAPI-Features | sim | **não** | 200 · 3.8 MB · 0.67s | CC-BY 4.0 (dados abertos DGT) | usar com proxy/cache — só capabilities (sem pedido de dados) |
| Sistema de Informação de Ocorrências e Recursos Minerais Portugueses … (9 camadas) | Laboratório Nacional de Energia e… | WMS | sim | **não** | 200 · 392 B · 0.16s · 1 cores |  | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Sítios Natura 2000 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 97 B · 0.22s · 1 cores | Licença de utilização - CC-BY-4.0 (https://… | usar com proxy/cache — pedido vazio na âncora (camada sem dados ou f… |
| Zonas Ripícolas LCLU 2012 (2 camadas) | Direção-Geral do Território | WMS | sim | sim | 200 · 3 KB · 2.23s · 244 cores | Licença de utilização - CC-BY-4.0 (https://… | usar já |

### 3.1 Amostras guardadas (`docs/img/fontes/`)

Uma por família, pequenas e a 256 px (ou 320 na ortofoto), para se ver que a camada é aquilo que o
nome diz:

| ficheiro | o que mostra | como foi obtido |
|---|---|---|
| `imagem-orto2025.jpg` | Ortofoto DGT 2025 sobre Castelo de Bode | WMS `ortos2025`, 320×320, 35 KB |
| `imagem-sentinel2.jpg` | mosaico Sentinel-2 de dez 2025, 10 m | OGC API `IPSentinel2PT-dez-2025-RGB` |
| `barragens-srup-albufeiras.png` | polígono SRUP da albufeira com zona de respeito | WMS `SDISNITWMSSRUP_AAPC_PT1` |
| `agua-jrc-gsw.png` | ocorrência de água 1984–2021 | XYZ da JRC |
| `solo-cos2025.png` | COS conjuntural 2025 | OGC API `COSc2025` |
| `terreno-hipsometria.png` | hipsometria (relevo) | OGC API `Hipsometria` |
| `geologia-lneg.geojson` | 5 unidades litológicas 1:50 000 (vetor) | OGC API LNEG `…/items` |

Não há amostra de limites nem de clima: são vetoriais/séries e as respetivas respostas estão
registadas em `fontes.json` (bytes e HTTP), não numa imagem.

---

## 4. O que os testes mostraram

### 4.1 EPSG:3857 — quem fala a língua do MapLibre

499 dos 691 serviços aceitam **EPSG:3857**. É o filtro mais duro: sem ele a camada não
entra no mapa estático sem reprojeção nossa.

O padrão repete-se: **o que é INSPIRE nacional fala 3857** (DGT, SNIG, SRUP, ortofotos, CLC) e
**o que é regional ou setorial fala 3763** (PT-TM06), 4326 ou 5013–5015 (Açores). Exemplos
medidos **[M]**:

- **ICNF**: 67 WMS, **nenhum** com 3857 — todos em 3763/4326. Serve, mas por proxy.
- **POAAP (APA, INSPIRE)**: 4326, 3763, 4258, **3035** — sem 3857.
- **WMTS da DGT de 2025**: só `PTTM_06` (3763); o WMS é que tem 3857.
- **Açores**: o Geoserver `wssig4` tem 3857; o WMS QGIS do Faial 2024
  (`ambiente.azores.gov.pt/qgisserver/fai/orto2024`) só tem 4326/5013/5015.

Nos **OGC API** a coluna «3857» do JSON quer dizer que o pedido de mapa foi feito com
`bbox-crs=EPSG:3857` e devolveu imagem — não que o serviço anuncie a lista de CRS, porque o
OGC API não a anuncia assim.

### 4.2 CORS — o que um site estático pode chamar

414 serviços devolvem `Access-Control-Allow-Origin`. Os restantes precisam de proxy nosso ou
de cache. Três casos que valem registo **[M]**:

- **`wssig4.azores.gov.pt` devolve 403 a qualquer pedido que leve `Origin`.** Não é falta de CORS:
  é bloqueio ativo. O mesmo URL sem o cabeçalho responde 200. Num browser, a camada não carrega.
- **`portaldoclima.pt` (THREDDS)** serve WMS mas não manda CORS nenhum — 74 endpoints inutilizáveis
  a partir do browser.
- **`ogcapi.dgterritorio.gov.pt` tem CORS aberto** mas estrangula por ritmo (§4.3).

### 4.3 Limites e rajadas

| serviço | limite observado | como se manifesta |
|---|---|---|
| `ogcapi.dgterritorio.gov.pt` | **HTTP 429** com 14 pedidos paralelos **[M]** | páginas de erro em vez de tiles; serializando a 1 pedido/0,4 s passa |
| WMS DGT (`geo.` e `cartografia.`) | **HTTP 500 `internal error`** em rajada **[M]** | recupera com 2 s entre pedidos |
| `sniambgeo.apambiente.pt` | inacessível | HTTP 0 |
| `ciranda.cmah.pt` | inacessível | HTTP 0 em 52 serviços |
| Overpass `overpass-api.de` | **«permanently banned»** **[M]** | texto literal na resposta |

Para um site estático isto quer dizer uma coisa simples: **nunca pedir tiles ao vivo ao
`ogcapi.dgterritorio.gov.pt`**. Ou se pré-gera, ou se põe cache à frente.

### 4.4 O caso do Overpass

`overpass-api.de` respondeu, a um `POST` de contagem de barragens em Alqueva:

> *"Your queries are permanently banned from overpass-api.de. Please install your own Overpass API
> or use a commercial service."* **[M]**

Os espelhos testados (`overpass.kumi.systems`, `overpass.private.coffee`) devolveram páginas de
erro HTML e `maps.mail.ru` deu 504 **[M]**. Conclusão prática: **o OSM continua a ser a fonte dos
dados do site, mas não se pode contar com o Overpass em tempo de execução a partir deste IP** — o
`data/*.geojson` que já está no repositório é o que há, e atualizá-lo exige outro caminho (extrato
`*.osm.pbf` + osmium, ou outro endpoint).

### 4.5 Pesos

O que custa, medido num tile de 128×128 ou num `GetFeature` de 10 elementos **[M]**:

- Ortofoto 2025 em PNG: **~133 KB por tile de 256 px** a z17; a 512 px, **503 KB**.
- OrtoSat 2023 em JPEG: **~16 KB** no mesmo sítio — 8× mais leve.
- COS/CAOP/OGC API Maps: 6–30 KB, mas **0,9 s** por pedido (render vetorial no servidor).
- `GetFeature` de 10 elementos: 5–150 KB conforme a geometria (litologias do LNEG são as maiores).

### 4.6 Um achado que a tabela esconde: os Açores passaram a 10 cm em 2024

A tabela de imagem tem oito linhas iguais a «Ortofotomapas com resolução **10 cm** da ilha de … -
**2024**», todas do servidor `ambiente.azores.gov.pt/qgisserver/<ilha>/orto2024/`. Numa primeira
passagem apareceram vazias, porque o teste as procurava no continente. Repetido o pedido com a
âncora de cada ilha, **respondem com imagem** — Ponta Delgada a 10 cm, 22 KB, 6 211 cores **[M]**.

Isto corrige o que se sabia: os Açores já não estão só nos 40 cm de 2004/2005. Há **10 cm de 2024
em todas as ilhas**, CC-BY 4.0, mas **só em 4326/5013/5014** e **sem CORS** — logo, só por proxy.
É a melhor imagem das ilhas, e a mais recente do país a par da Madeira.

---

## 5. Vereditos

Depois de medir os **691** serviços: **221** `usar já`, **369** `usar com proxy/cache nosso` e **101** `não usar` **[M]**.


**Um aviso sobre a contagem.** Dos 101 `não usar`, **52** são o host `ciranda.cmah.pt`
(Câmara de Angra do Heroísmo) — o mesmo plano municipal publicado em WMS, WFS e WMTS, o que
multiplica o número por três ou quatro. Sem esse host, os `não usar` reais são ~49.

**Como ler.** «usar já» = *capabilities* 200, pedido de dados 200 com conteúdo, 3857 e CORS. «usar
com proxy/cache nosso» = o serviço é bom mas falha um dos três (quase sempre o 3857 ou o CORS), ou é
pesado de mais para o browser pedir diretamente. «não usar» = licença que impede, ou serviço em
baixo à hora do teste, ou resposta vazia em todas as âncoras.

---

## 6. Os 10 melhores para o projeto das barragens

Por ordem de valor — não por ordem de beleza. O critério é: *quanto é que isto acrescenta a um mapa
de barragens e albufeiras, e a que custo?*

> **Antes da tabela, uma descoberta que muda a ordem.** O registo nacional de barragens que o SNIG
> não tem está no sítio da **CNPGB** (`cnpgb.apambiente.pt/lista_barragens`): **160 grandes
> barragens** em 8 páginas, cada uma com ficha técnica completa — tipo de barragem, altura acima da
> fundação, cota e comprimento do coroamento, área inundada ao NPA, capacidade total e útil, NMC,
> Nme, descarregador, descarga de fundo, promotor, construtor e anos de projeto/conclusão **[M]**.
> Não há API: é HTML, ~57 KB por página, 0,2–0,5 s, e as coordenadas aparecem como link para o
> Google Maps. É a fonte mais rica de **dados** de barragens que existe em Portugal — não é mapa,
> é a tabela.

| # | fonte | o que acrescenta | veredito | nota |
|---|---|---|---|---|
| 1 | **CNPGB — lista e fichas das 160 grandes barragens** | o registo oficial, com 15+ campos técnicos por barragem que o site não tem | **proxy/cache** | HTML scrapeable, 8 páginas; sem API e sem licença declarada |
| 2 | **SRUP — Albufeiras de Águas Públicas Classificadas** (DGT, WMS 3857) | o polígono oficial de cada albufeira classificada, com zona de respeito | **usar já** | 5–13 KB por tile, CC-BY 4.0; o único vetor «albufeira» que se serve direto |
| 3 | **Série diária de albufeiras SNIRH** (espelho, CSV/CORS) | **86 albufeiras com volume diário desde 2001** — a série que dá vida ao mapa | **usar já** | 3,4 MB, CORS `*`, última data 2026-11-25 |
| 4 | **LiDAR 2024 da DGT** (10 pt/m², MDT/MDS 0,5 m) | o vaso da albufeira e as encostas em detalhe — o que nenhuma ortofoto dá | **proxy/cache** | CC-BY 4.0; download por lotes, não é tile |
| 5 | **Ortofotos DGT 2025 (25 cm)** | a albufeira como está agora, para comparar com o nível de água | **usar já** | 133 KB/tile em PNG; a 2021 é do Norte, a 2018 é do país |
| 6 | **PAAP — Programas Especiais de Albufeiras** (APA) | nível de pleno armazenamento, zona de respeito/proteção, navegação, recreio | **não usar agora** | serviço em baixo; os **shapefiles** continuam acessíveis e são a alternativa |
| 7 | **JRC Global Surface Water** (XYZ, 1984–2021, mensal) | onde esteve água e onde nunca esteve — a memória da albufeira | **usar já** | 5 camadas, PNG público, sem chave |
| 8 | **COS 2025 / Carta de Ocupação do Solo** (DGT) | o que está inundado, o que é floresta, o que é olival à volta | **proxy/cache** | 0,9 s por pedido; melhor pré-renderizar |
| 9 | **Mosaico Sentinel-2 mensal da DGT** (10 m) | todas as datas de 2025, sem nuvens, para séries temporais | **proxy/cache** | CC-BY; 429 em rajada |
| 10 | **CAOP 2025** + **POAAP (APA, INSPIRE)** | localizar (concelho/freguesia) e o plano de ordenamento da albufeira | **proxy/cache** | CAOP no OGC API; POAAP sem 3857 |

**Menções que quase entraram:** PNOA (para as barragens do lado espanhol — o site já tem dados de
Espanha), HydroLAKES (bacia drenante, 820 MB), CLC e WorldCover (contexto e máscara de água),
E-Redes (rede elétrica, 72 datasets).

### 6.1 E as barragens pequenas?

Há três registos e **nenhum é um dataset aberto** **[M]**:

- **CNPGB** — 160 **grandes** barragens (as que a Comissão acompanha). Não inclui as pequenas.
- **RSB / Regulamento de Segurança de Barragens** — os PGRH (Planos de Gestão de Região
  Hidrográfica) publicam, por região hidrográfica, *"Localização das barragens e açudes às quais se
  aplica o RSB"*, com classes de risco. Mas o que está publicado no dados.gov.pt são **PDFs de
  mapas**, não vetores — e a consulta pública é do mapa, não da tabela.
- **APA / Atlas da Água** — shapefiles de albufeiras e barragens, que incluem estruturas que a CNPGB
  não lista. É a via mais próxima de um censo alargado, e a licença é «notspecified».

Conclusão honesta: **não existe em Portugal um censo de barragens pequenas em formato aberto.** Para
as pequenas, o que há é o OSM (`waterway=dam`, `dam=*`), que já é a base deste projeto, e é
precisamente por isso que o site tem valor.


---

## 7. O que ficou por confirmar

Coisas que este inventário **não** resolve, ditas para não parecerem resolvidas:

1. **Licença da maioria dos datasets do SNIG.** O CSW dá o título e o resumo, mas o campo de
   restrições vem vazio em muitos registos regionais e municipais. Só os da DGT têm CC-BY explícito
   e verificado. Para os das câmaras e das regiões autónomas, **confirmar antes de publicar**.
2. **`sniambgeo.apambiente.pt` estava em baixo** (HTTP 0) às 13:19–13:47 de 11 DEZ. O PAAP é o
   conjunto mais específico de barragens que existe em Portugal e não foi possível medi-lo. Os
   shapefiles equivalentes estão em `sniambgeoviewer.apambiente.pt` e foram medidos.
3. **EEA em baixo** («Temporary disruption to European Environment Agency online services») durante
   toda a sessão: CLC, HRL e WISE não puderam ser medidos nos servidores da EEA. O CLC foi medido
   **através da DGT** (`geo2.dgterritorio.gov.pt/geoserver/CLC`), que o replica.
4. **BGRI/INE**: existe, é acessível pelo portal `mapas.ine.pt`, mas é um *frameset* sem serviço OGC
   nem endpoint JSON — não foi possível enumerá-lo programaticamente em tempo útil.
5. **IGeoE**: as cartas militares 1:25 000 são produto comercial (loja), sem WMS público. As
   fotografias aéreas históricas dos anos 30–50 existem nos arquivos do IGeoE e da DGT, mas não há
   serviço aberto — só pedido.
6. **Batimetria de albufeiras**: não há cobertura nacional aberta. O que existe é pontual:
   batimetria de lagoas e costeira nos Açores (medida), isobatimétrica do Instituto Hidrográfico
   (mar), e estudos de universidades/EDP sem publicação sistemática. **É a maior lacuna** para um
   projeto de barragens.
7. **`sig.lneg.pt` (WMS ArcGIS)**: 17 camadas servem imagem e 48 devolvem tile vazio na âncora —
   são cartas de folha (geologia 1:25 000, cartas municipais) que não cobrem nem Alqueva nem o
   Porto. Não é avaria: é extensão. O mesmo conteúdo está no `ogcapi.lneg.pt`, que responde com
   GeoJSON e é mais fácil de usar.
8. **`ciranda.cmah.pt`** (52 serviços, Câmara de Angra do Heroísmo) sem resposta em nenhum pedido.
9. **Contagens do SNIG** incluem duplicados deliberados (o mesmo dataset com WMS e WFS conta duas
   vezes na coluna de protocolos, uma vez na de registos).

---

## 8. Como isto alimenta o site

O `fontes.json` foi pensado para ser lido por um gerador de configuração. Sugestão de uso:

1. Filtrar `veredito == "usar já"` e `epsg3857 == true` e `cors == true` → candidatos a camada
   MapLibre direta, com `url` e `camadas[0]`.
2. Filtrar `veredito == "usar com proxy/cache"` e `tema in (imagem, terreno, barragens)` → fila de
   pré-renderização (o mesmo pipeline que já gera os tiles das ortofotos).
3. `veredito == "não usar"` fica no ficheiro como **memória**: é a lista do que já se tentou e
   porque não serve, para não se repetir a investigação.

Os campos `medido.*` são de 11 DEZ 2026 e servem de linha de base: se um serviço mudar de
comportamento, compara-se.
