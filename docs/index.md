---
okf_version: "0.3"
title: "Barragens"
description: "Documentação do mapa de barragens de Portugal: arquitetura, dados, fontes, licenças e investigação."
---

# Projeto

* [Documentação: visão geral](README.md) - O projeto em 30 segundos e o mapa do repositório.

# Referência técnica

* [01 — Arquitetura](01-arquitetura.md) - Visão geral, componentes, fluxo de dados e decisões de desenho.
* [02 — Pipeline de dados](02-pipeline-dados.md) - Scripts Python, extração do OSM, associação espacial, validação e escrita.
* [03 — Modelo de dados](03-modelo-dados.md) - Esquema do manifest, dos GeoJSON por camada, do notion.json e das chaves.
* [04 — Frontend](04-frontend.md) - Página, módulos JS, camadas do mapa, interações, estado no URL e acessibilidade.
* [05 — Automação](05-automacao.md) - Os workflows do GitHub Actions: dados, imagens, Notion e publicação.
* [06 — Integração com o Notion](06-notion.md) - Como as barragens, aldeias e bairros se ligam às páginas do Notion.
* [08 — Referência de configuração](08-referencia-config.md) - Parâmetros de scripts/config.py e js/config.js.
* [12 — Ortofoto por data (1995–2025)](12-ortofoto-datas.md) - Séries no site, seletor de data, comparação e cache do service worker.
* [14 — Imagem histórica e fotografias](14-imagem-historica.md) - Webfototeca da DGT, Commons, Esri Wayback, JRC e georreferenciação manual.

# Guias

* [07 — Desenvolvimento](07-desenvolvimento.md) - Correr localmente, testar, convenções e resolução de problemas.
* [13 — Desenho para OSM e OpenHistoricalMap](13-desenho-osm-ohm.md) - Desenhar polígonos sobre a ortofoto, exportar e carregar no JOSM.

# Fontes e investigação

* [09 — Fontes externas e autorizações](09-fontes-e-autorizacoes.md) - Estado das fontes, plano SIPA e autorizações antes de publicar.
* [10 — Imagem aérea de Portugal](10-imagem-aerea-dgt.md) - Levantamento de ortofoto e satélite: testes, licenças, medições e limites de zoom.
* [11 — Inventário de dados de Portugal](11-inventario-dados-portugal.md) - Fontes de dados geográficos portugueses, com o resultado do pedido real a cada serviço.
* [15 — Fontes de todos os dados](15-fontes.md) - Origem, licença, data de recolha e ficheiros de cada fonte.

# Arquivo

* [Prompt: ortofoto com escolha de data](prompt-satelite-datas.md) - Pedido que deu origem à ortofoto por data; já concretizado.
