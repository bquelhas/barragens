---
type: Registo de fontes
title: "15 — Fontes de todos os dados"
description: "Origem, licença, data de recolha e ficheiros de cada fonte."
tags: [fontes, licencas]
resource: ../data/fontes.json
generated: { by: "process:scripts/fontes.py", at: "2026-12-23T00:00:00Z" }
sources:
  - { resource: "https://www.openstreetmap.org/copyright", title: "OpenStreetMap" }
  - { resource: "https://cnpgb.apambiente.pt/lista_barragens", title: "CNPGB / APA" }
  - { resource: "https://snirh.apambiente.pt", title: "SNIRH / APA" }
  - { resource: "https://servergeo.dgeg.gov.pt/arcgis/rest/services/Visualizadores/CH/FeatureServer", title: "DGEG" }
  - { resource: "http://www.monumentos.gov.pt", title: "SIPA" }
  - { resource: "https://arquitecturaaqui.eu", title: "Arquitectura Aqui" }
  - { resource: "https://www.notion.so", title: "Notion do projeto" }
  - { resource: "https://repositorio-aberto.up.pt/handle/10216/74777", title: "Margarida Pinho Caldeira, «O destino dos bairros das barragens»" }
  - { resource: "https://repositorio-aberto.up.pt/bitstream/10216/131987/2/441578.pdf", title: "César Machado Moreira, «Hidroeléctrica do Cávado (1944-1966)»" }
  - { resource: "https://doi.org/10.31447/35626", title: "André Pereira, «Aldeias submersas em Portugal»" }
  - { resource: "https://en.wikipedia.org/wiki/Aceredo", title: "Wikipédia" }
  - { resource: "https://www.rotadoromanico.com/documents/737/40-Sobretamega-GuiaPT.pdf", title: "Rota do Românico, guia de Sobretâmega" }
  - { resource: "https://www.vagamundos.pt/visitar-vilarinho-de-negroes/", title: "Vagamundos" }
  - { resource: "https://github.com/bquelhas/barragens/blob/main/data/submersos.geojson", title: "Povoados submersos: fontes por caso" }
  - { resource: "https://geo5.dgterritorio.gov.pt/fototeca/", title: "Webfototeca da DGT: índice" }
  - { resource: "https://geo5.dgterritorio.gov.pt/fototeca/", title: "Webfototeca da DGT: mosaicos" }
  - { resource: "https://www.dgterritorio.gov.pt", title: "Ortofotos da DGT" }
  - { resource: "https://livingatlas.arcgis.com/wayback/", title: "Esri World Imagery Wayback" }
  - { resource: "https://commons.wikimedia.org", title: "Wikimedia Commons" }
  - { resource: "https://global-surface-water.appspot.com", title: "JRC Global Surface Water" }
  - { resource: "https://mapterhorn.com", title: "Barragens em 3D" }
  - { resource: "https://brute.fyi", title: "brute maps" }
  - { resource: "https://registry.opendata.aws/terrain-tiles/", title: "Terrain Tiles" }
  - { resource: "https://github.com/bquelhas/barragens", title: "Este registo" }
---

# 15 — Fontes de todos os dados

Gerado por `scripts/fontes.py` a partir de `data/fontes.json`; editar o JSON, não este ficheiro.
Última revisão: 2026-12-23.

## Por esclarecer antes de divulgar o site

- **CNPGB / APA:** Dados públicos, mas sem licença de reutilização encontrada: confirmar com a APA.
- **DGEG:** Dados públicos, mas sem licença de reutilização encontrada: confirmar com a DGEG.
- **SIPA:** Pedir autorização para usar textos e imagens antes de divulgar o site.
- **Arquitectura Aqui:** Pedir autorização para usar textos e imagens antes de divulgar o site.
- **Webfototeca da DGT: índice:** Confirmar com a DGT as condições de uso das fotografias.
- **Webfototeca da DGT: mosaicos:** Pedir autorização à DGT antes de divulgar o site.
- **Esri World Imagery Wayback:** Confirmar os termos da Esri para um site público.

## OpenStreetMap

- **O que usamos:** Barragens, albufeiras, açudes, centrais, rede elétrica, condutas e pontos de interesse; lugares que dão a posição de alguns bairros.
- **Origem:** https://www.openstreetmap.org/copyright
- **Licença:** ODbL 1.0, © contribuidores do OpenStreetMap (Licença aberta)
- **Recolha:** semanal, pelo extrato da Geofabrik
- **Nota:** Anos, alturas e capacidades em falta foram completados com o CNPGB.
- **Ficheiros:** `data/dams_pt.geojson`, `data/dam_geoms_pt.geojson`, `data/reservoirs_pt.geojson`, `data/weirs_pt.geojson`, `data/plants_pt.geojson`, `data/substations_pt.geojson`, `data/power_lines_pt.geojson`, `data/conduits_pt.geojson`, `data/pois.geojson`, `data/manifest.json`
- **Script:** `scripts/build_data_pbf.py`, `scripts/build_pois.py`

## CNPGB / APA

- **O que usamos:** Fichas técnicas das grandes barragens: ano, altura, capacidade, tipo, uso, projetista, construtor.
- **Origem:** https://cnpgb.apambiente.pt/lista_barragens
- **Licença:** Dados públicos; sem licença de reutilização identificada (**Licença por confirmar**)
- **Recolha:** 2026-12-11
- **POR FAZER:** Dados públicos, mas sem licença de reutilização encontrada: confirmar com a APA.
- **Ficheiros:** `data/barragens_cnpgb.geojson`, `data/barragens_cnpbg.csv`, `data/cnpgb_fichas.json`
- **Script:** `scripts/fetch_cnpbg.py`, `scripts/build_cnpgb_fichas.py`

## SNIRH / APA

- **O que usamos:** Água guardada em 86 albufeiras, desde 2001.
- **Origem:** https://snirh.apambiente.pt
- **Licença:** Dados públicos; os ficheiros vêm da cópia de Tiago Felícia, em CC BY 4.0 (Licença aberta)
- **Recolha:** semanal
- **Nota:** Obtido em https://dados.tiagofelicia.pt/data/producao/albufeiras_snirh_diario.csv. Guardamos o último valor de cada mês; falhas até 3 meses mantêm o valor anterior no total.
- **Ficheiros:** `data/armazenamento.json`, `data/snirh_map.json`
- **Script:** `scripts/fetch_armazenamento.py`

## DGEG

- **O que usamos:** Centrais hidroelétricas licenciadas.
- **Origem:** https://servergeo.dgeg.gov.pt/arcgis/rest/services/Visualizadores/CH/FeatureServer
- **Licença:** Serviço público; sem licença de reutilização identificada (**Licença por confirmar**)
- **Recolha:** data não registada
- **POR FAZER:** Dados públicos, mas sem licença de reutilização encontrada: confirmar com a DGEG.
- **Ficheiros:** `data/dgeg_plants.geojson`
- **Script:** `scripts/fetch_dgeg.py`

## SIPA

- **O que usamos:** Património na região das barragens.
- **Origem:** http://www.monumentos.gov.pt
- **Licença:** Textos do SIPA; sem licença de reutilização identificada (**Licença por confirmar**)
- **Recolha:** 2026-11-30
- **POR FAZER:** Pedir autorização para usar textos e imagens antes de divulgar o site.
- **Nota:** Obtido através da cópia pública https://monumentos.xyzbim.eu.
- **Ficheiros:** `data/sipa.json`, `data/sipa.geojson`, `data/sipa_map.json`, `data/sipa_scope.json`
- **Script:** `scripts/fetch_sipa.py`, `scripts/build_sipa_scope.py`

## Arquitectura Aqui

- **O que usamos:** Equipamentos coletivos e a sua história.
- **Origem:** https://arquitecturaaqui.eu
- **Licença:** Base de investigação; sem licença de reutilização identificada (**Licença por confirmar**)
- **Recolha:** 2026-11-30
- **POR FAZER:** Pedir autorização para usar textos e imagens antes de divulgar o site.
- **Ficheiros:** `data/arquitectura_aqui.json`, `data/arquitectura_aqui.geojson`, `data/arquitectura_aqui_map.json`
- **Script:** `scripts/fetch_arquitectura_aqui.py`

## Notion do projeto

- **O que usamos:** Páginas de barragens, aldeias submersas e bairros.
- **Origem:** https://www.notion.so
- **Licença:** Investigação própria do projeto (Do projeto)
- **Recolha:** automática
- **Nota:** Posições sem coordenadas próprias foram procuradas no Nominatim (OpenStreetMap).
- **Ficheiros:** `data/notion.json`, `data/notion_barragens.kml`, `data/submersos_notion.geojson`, `data/bairros_notion.geojson`, `data/bairros.geojson`
- **Script:** `scripts/fetch_notion.py`, `scripts/fetch_lost_cities.py`, `scripts/export_notion_kml.py`

## Margarida Pinho Caldeira, «O destino dos bairros das barragens»

- **O que usamos:** Comprova os 16 bairros e dá-lhes a ficha: tipo, lugar, casas, equipamentos e estado em 2014. Dá também a posição de nove, calculada a partir dos mapas da tese.
- **Origem:** https://repositorio-aberto.up.pt/handle/10216/74777
- **Licença:** Dissertação de mestrado, Faculdade de Engenharia da Universidade do Porto, junho de 2014; acesso aberto, reprodução parcial com menção do autor (Citação bibliográfica)
- **Recolha:** 2026-12-23
- **Nota:** Cada mapa foi ajustado às aldeias do OpenStreetMap e o resultado visto na ortofoto de 2025. Precisão de 100 a 300 m. Os outros sete bairros vêm do OpenStreetMap.
- **Ficheiros:** `data/bairros_posicoes.json`, `data/bairros_fichas.json`

## César Machado Moreira, «Hidroeléctrica do Cávado (1944-1966)»

- **O que usamos:** Confirmação dos bairros de Venda Nova, Salamonde e Alto Rabagão, e a dúvida sobre Paradela. Comprova também que empresa construiu dez dos bairros.
- **Origem:** https://repositorio-aberto.up.pt/bitstream/10216/131987/2/441578.pdf
- **Licença:** Tese de doutoramento, Faculdade de Arquitectura da Universidade do Porto (Citação bibliográfica)
- **Recolha:** 2026-12-23
- **Nota:** Também o artigo do mesmo autor na revista CLARA: https://clararevue.ulb.be/CLARA/article/download/167/208/2056

## André Pereira, «Aldeias submersas em Portugal»

- **O que usamos:** Comprova dez aldeias submersas e o ano de várias.
- **Origem:** https://doi.org/10.31447/35626
- **Licença:** Análise Social, 60 (256), 2025, e35626; acesso aberto (Citação bibliográfica)
- **Recolha:** 2026-12-23

## Wikipédia

- **O que usamos:** Aldeias do Lindoso (Aceredo, Buscalque, Lantemil, O Bao) e a posição aproximada de Vilarinho de Negrões e Canaveses.
- **Origem:** https://en.wikipedia.org/wiki/Aceredo
- **Licença:** CC BY-SA 4.0, autores da Wikipédia (Licença aberta)
- **Recolha:** 2026-12-23
- **Nota:** Também https://gl.wikipedia.org/wiki/Encoro_de_Lindoso.

## Rota do Românico, guia de Sobretâmega

- **O que usamos:** Comprova a submersão da ponte de Canaveses em 1988.
- **Origem:** https://www.rotadoromanico.com/documents/737/40-Sobretamega-GuiaPT.pdf
- **Licença:** © Rota do Românico; só citado (Citação bibliográfica)
- **Recolha:** 2026-12-23

## Vagamundos

- **O que usamos:** Vilarinho de Negrões não ficou submersa.
- **Origem:** https://www.vagamundos.pt/visitar-vilarinho-de-negroes/
- **Licença:** © Vagamundos; só citado (Citação bibliográfica)
- **Recolha:** 2026-12-23
- **Nota:** Guia de viagem; convém uma fonte mais forte.

## Povoados submersos: fontes por caso

- **O que usamos:** Dez povoados reunidos à mão. O que comprova cada um está na sua ficha.
- **Origem:** https://github.com/bquelhas/barragens/blob/main/data/submersos.geojson
- **Licença:** Compilação própria a partir de livros, imprensa e registos citados em cada caso (Do projeto)
- **Recolha:** 2026-10-16
- **Nota:** A Relva e Casais do Zêzere não têm fonte que os comprove.
- **Ficheiros:** `data/submersos.geojson`, `data/provas.json`
- **Script:** `scripts/provas.py`

## Webfototeca da DGT: índice

- **O que usamos:** Índice das fotografias aéreas antigas por barragem.
- **Origem:** https://geo5.dgterritorio.gov.pt/fototeca/
- **Licença:** © DGT; sem licença de reutilização identificada para as fotografias (**Licença por confirmar**)
- **Recolha:** 2026-12-11
- **POR FAZER:** Confirmar com a DGT as condições de uso das fotografias.
- **Nota:** As fotografias são pedidas ao servidor da DGT quando se abre a ficha.
- **Ficheiros:** `data/fototeca`, `data/fototeca_meta.json`
- **Script:** `scripts/fetch_fototeca.py`

## Webfototeca da DGT: mosaicos

- **O que usamos:** Alto Rabagão em 1985 (17 fotografias) e 1987 (5), juntas e georreferenciadas pelo projeto.
- **Origem:** https://geo5.dgterritorio.gov.pt/fototeca/
- **Licença:** © DGT; **autorização por pedir** (**Licença por confirmar**)
- **Recolha:** 2026-12-11
- **POR FAZER:** Pedir autorização à DGT antes de divulgar o site.
- **Nota:** Posição ajustada à ortofoto de 1995; erro mediano de 2,8 m (1985) e 4,0 m (1987).
- **Ficheiros:** `data/historico`

## Ortofotos da DGT

- **O que usamos:** Imagens aéreas de 1995 a 2025.
- **Origem:** https://www.dgterritorio.gov.pt
- **Licença:** CC BY 4.0, © DGT (Licença aberta)
- **Recolha:** em direto, dos serviços da DGT

## Esri World Imagery Wayback

- **O que usamos:** Imagens de satélite por data, desde 2014.
- **Origem:** https://livingatlas.arcgis.com/wayback/
- **Licença:** © Esri e fornecedores; termos para site público por confirmar (**Licença por confirmar**)
- **Recolha:** em direto
- **POR FAZER:** Confirmar os termos da Esri para um site público.
- **Ficheiros:** `data/wayback_releases.json`
- **Script:** `scripts/fetch_wayback.py`

## Wikimedia Commons

- **O que usamos:** Fotografias nas fichas.
- **Origem:** https://commons.wikimedia.org
- **Licença:** Varia por fotografia; autor e licença aparecem na galeria (Licença aberta)
- **Recolha:** 2026-12-12
- **Ficheiros:** `data/commons`, `data/commons_meta.json`
- **Script:** `scripts/fetch_commons.py`

## JRC Global Surface Water

- **O que usamos:** Camada de ocorrência de água, 1984 a 2021.
- **Origem:** https://global-surface-water.appspot.com
- **Licença:** © EC JRC / Google; uso livre com atribuição (Licença aberta)
- **Recolha:** em direto

## Barragens em 3D

- **O que usamos:** Volumes das barragens.
- **Origem:** https://mapterhorn.com
- **Licença:** Formas do OpenStreetMap (ODbL); cotas medidas no relevo do Mapterhorn (Licença aberta)
- **Recolha:** dezembro de 2026
- **Nota:** As alturas são calculadas, não medidas no terreno.
- **Ficheiros:** `data/dams_3d.geojson`, `data/dams_3d.example.geojson`

## brute maps

- **O que usamos:** Mapa de base e edifícios modelados.
- **Origem:** https://brute.fyi
- **Licença:** Projeto do mesmo autor; dados do OpenStreetMap, OpenFreeMap e Mapterhorn (Do projeto)
- **Recolha:** em direto
- **Ficheiros:** `data/edificios-modelados-pegadas.geojson`

## Terrain Tiles

- **O que usamos:** Relevo usado nas curvas de nível.
- **Origem:** https://registry.opendata.aws/terrain-tiles/
- **Licença:** Dados abertos, com atribuição às agências de origem (Licença aberta)
- **Recolha:** em direto

## Este registo

- **O que usamos:** Lista de fontes.
- **Origem:** https://github.com/bquelhas/barragens
- **Licença:** MIT (Do projeto)
- **Ficheiros:** `data/fontes.json`, `data/por_justificar.json`
- **Script:** `scripts/fontes.py`
