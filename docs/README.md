---
type: Visão geral
title: "Documentação: visão geral"
description: "O projeto em 30 segundos e o mapa do repositório."
tags: [projeto]
---

# Documentação — Barragens

Documentação técnica do projeto **Barragens**: mapa interativo de
barragens, albufeiras e infraestruturas associadas de **Portugal e Espanha**,
com dados do **OpenStreetMap (OSM)**, site estático publicado no **GitHub
Pages**.

Este conjunto de documentos complementa o [`README.md`](../README.md) da raiz:
o README é o guia de utilizador (como publicar, como ligar o Notion); **estes
documentos são a referência técnica** (arquitetura, pipeline de dados, modelo
de dados, frontend, automação e configuração).

## Índice

A lista dos documentos está em [`index.md`](index.md) e o histórico em
[`log.md`](log.md). Esta pasta segue o
[Open Knowledge Format 0.3](https://github.com/open-knowledge-format/open-knowledge-format).

## Resumo em 30 segundos

- **Frontend**: HTML + CSS + JavaScript vanilla (módulos ES), **MapLibre GL JS**
  e **maplibre-contour** via CDN, mapa base **OpenFreeMap**, curvas de nível
  geradas no browser. Sem framework, sem passo de build.
- **Dados**: ficheiros estáticos em `data/` (`*.geojson` + `manifest.json` +
  `notion.json`), gerados por um pipeline em **Python**.
- **Pipeline**: extrai do **OSM** (Overpass API **ou** extracts do Geofabrik
  `.pbf`), associa barragem ↔ albufeira ↔ central, classifica o **uso** e
  escreve GeoJSON leves.
- **Automação**: GitHub Actions regeneram os dados do OSM (semanal), atualizam
  o Notion (manual) e publicam o site (a cada `push` em `main`).
- **Ligação externa**: cada barragem tem um **ID estável** (`tipo/id`, ex.
  `way/123456`) que a liga a uma página pública do **Notion**.

## Mapa rápido do repositório

```
index.html                 Página do mapa
css/style.css              Estilos (claro/escuro, responsivo)
js/                        Frontend (módulos ES)
data/                      Dados gerados (GeoJSON + manifest + notion)
scripts/                   Pipeline Python
.github/workflows/         Automação (dados, Notion, publicação)
docs/                      Esta documentação
```

> **Nota sobre a licença dos dados:** os dados derivam do OpenStreetMap e estão
> sob **ODbL**; a atribuição **© OpenStreetMap contributors** é obrigatória e
> está presente no frontend (controlo de atribuição do MapLibre) e no manifest.
