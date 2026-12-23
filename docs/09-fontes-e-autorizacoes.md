---
type: Investigação
title: "09 — Fontes externas e autorizações"
description: "Estado das fontes, plano SIPA e autorizações antes de publicar."
tags: [fontes, licencas, sipa]
---

# 09 — Fontes externas, SIPA e autorizações

O registo completo, com licença, data e ficheiros de cada fonte, está em
[`15-fontes.md`](15-fontes.md).

## 1. Estado das fontes

| Fonte | Estado | Onde aparece |
| --- | --- | --- |
| OpenStreetMap | Integrado | Mapa e fichas |
| Notion | Integrado | Ficha e filtro “Só com página Notion” |
| SNIRH/APA | Integrado: volume mensal desde 2001, pela cópia pública de Tiago Felícia (CC BY 4.0) | Linha do tempo e ficha |
| NASA POWER (MERRA-2) | Removido a pedido | — |
| CNPGB/APA | Integrado (fichas técnicas locais, 173 registos) | Ano/altura nas fichas |
| DGEG | Integrado | Camada “Centrais licenciadas (DGEG)” |
| Arquitectura Aqui | Integrado | Ficha + camada “Arquitectura Aqui” |
| JRC Global Surface Water | Integrado (camada opcional) | Camada “Ocorrência de água 1984–2021” |
| SIPA / DGPC | Integrado (via espelho XYZ BIM) | Ficha + camada “Património (SIPA)” |
| Webfototeca DGT | Integrado só com links/miniaturas | Ficha → Imagem do passado |
| Wikimedia Commons | Integrado | Ficha → Fotografias |
| Esri World Imagery Wayback | Integrado no selector A/B (termos por confirmar) | Ortofoto |
| ICNF / Copernicus | Não implementado | — |

- **CNPGB/APA — fichas técnicas (recolha 2026-12-11):** `data/barragens_cnpgb.geojson` (173 fichas, 162 com par OSM) e `data/barragens_cnpbg.csv`; script `scripts/fetch_cnpbg.py`.
- **Webfototeca DGT:** só metadados; as imagens são carregadas do serviço da DGT
  com crédito. A licença de reutilização **não está confirmada**.
- **Wikimedia Commons:** por imagem; a licença é mostrada na galeria.
- **Esri Wayback:** os termos de uso para um site público **têm de ser
  confirmados** antes de divulgar a opção.
- **JRC Global Surface Water:** Copernicus, uso livre com atribuição
  “© EC JRC/Google”.
- Detalhe e passo a passo de georreferenciação em
  [`14-imagem-historica.md`](14-imagem-historica.md).

## 2. Uso pessoal e autorizações

**Este projeto é, para já, de uso pessoal.** Os dados de várias fontes são
obtidos por scraping/CSV/API pública e não devem ser republicados sem revisão.

Se o site algum dia for tornado público (GitHub Pages, servidor, etc.):

1. **Pedir autorização** aos responsáveis das fontes que não tenham licença
   aberta explícita para reutilização — em especial **DGEG**,
   **Arquitectura Aqui** e **SIPA/DGPC**.
2. Confirmar os **termos de utilização** e a política de citação de cada fonte.
3. Não redistribuir **imagens** sem licença; usar link para a página original
   ou obter autorização.
4. Manter a atribuição visível (© autores/fonte) e indicar a data de extração.
5. Para o **Arquitectura Aqui** e o **SIPA**, pedir autorização específica para
   usar descrições e imagens; o link é sempre seguro, a cópia não.

Regra prática: **em caso de dúvida, linkar em vez de copiar**.

## 3. Plano SIPA

### Âmbito (Fase 0)

O piloto cobre **todas as barragens com página no Notion** — 50 registos.
A lista está em `data/sipa_scope.json` (gerada por
`scripts/build_sipa_scope.py`) e inclui `dam_id`, título Notion, nome OSM,
albufeira, rio e coordenadas.

### Fase 1 — Recolha (feita)

`scripts/fetch_sipa.py` usa o espelho público **`monumentos.xyzbim.eu`**, que
publica os dados SIPA/DGPC em JSON (`sipa-temporal.json`, `sipa-coords.json`,
`sipa-detail-*.json`). Seleciona registos por nome da barragem/albufeira ou
proximidade ≤ 5 km. Resultado atual: **453 registos em 43 barragens**, 297 com
coordenadas. O link oficial SIPA é guardado em cada registo.

### Fase 2 — Ligação e revisão (feita, revisão manual pendente)

- `data/sipa.json` — ficha de cada monumento (nome, tipo, proteção, distrito,
  concelho, descrição, uso, cronologia, URL).
- `data/sipa_map.json` — `dam_id -> [ids]`.
- `data/sipa.geojson` — pontos para o mapa.
- A correspondência distingue `nome` de `proximidade` e guarda a distância.
- **Falta** revisão manual: 453 registos é um universo largo; muitos são
  património regional, não diretamente ligado à barragem.

### Fase 3 — Interface (feita)

- Secção “Património (SIPA) · na região” na ficha (até 8 registos, com tipo,
  proteção, correspondência e distância).
- Camada “Património (SIPA)” no mapa (desligada por defeito).
- Cartão clicável com descrição, proteção e links para SIPA/XYZ BIM.

### Fase 4 — Validação (básica, feita)

`validate_data.py` verifica:
- contagens do manifest vs. ficheiros;
- registos SIPA com nome/URL;
- `dam_id` existente;
- ids do `sipa_map` presentes em `sipa.json`.

### Exemplos encontrados

- **Pousada de Miranda do Douro** — SIPA 17467, “série Barragens”.
- **Pousada de São Pedro / Pousada de Castelo do Bode** — SIPA 17333.
- **Santuário do Salvador do Mundo** — SIPA 13335, acima do antigo cachão da
  Valeira.
- **Barragem Romana da Abobeleira** — SIPA 5835.

### Riscos

- O espelho XYZ BIM não é o SIPA oficial; confirmar sempre no SIPA/DGPC.
- O SIPA oficial (`monumentos.gov.pt`) está instável e sem API; o portal atual
  devolve **403** a pedidos automáticos.
- Muitos registos são património regional, não necessariamente ligado à
  barragem; a curadoria é obrigatória.
- Imagens e textos podem ter direitos de autor.

### Recomendação

Rever os 453 registos por barragem e marcar os que são realmente ligados à
construção/exploração da barragem (bairros, casas de guarda, escolas, postos,
pousadas). Se houver acesso a um **export/backoffice do SIPA**, importar
CSV/JSON diretamente é mais fiável do que o espelho.

---

## 4. Imagem aérea (ortofoto) — DGT

Investigado a **11 dez 2026**. Serve para ver a albufeira e a obra **em datas diferentes** — e é
o que permite mostrar o vale antes da barragem, o enchimento, e a bacia a mudar ao longo de
décadas.

**Todas as séries do continente são CC-BY** («uso livre e gratuito, apenas com menção»), em
**Web Mercator (EPSG:3857)**, com **CORS aberto** e **sem chave**. Crédito obrigatório:
`© DGT / Ortofotos <ano>`.

| série | data do voo | WMS (base) | camada | formato |
|---|---|---|---|---|
| **1995** | 1995 | `cartografia.dgterritorio.gov.pt/wms/ortos1995` | `Ortoimagens1995` | JPEG/PNG |
| **2007** | 2007 | `…/wms/ortos2007` | `Ortos2007-RGB` | JPEG/PNG |
| **2010** | 2010 | `…/wms/ortos2010` | `Ortos2010-RGB` | JPEG/PNG |
| **2015** | 2015 | `…/wms/ortos2015` | `Ortos2015-RGB` | JPEG/PNG |
| **2018** | 2018 | `…/wms/ortos2018` | `Ortos2018-RGB` | PNG 8-bit paleta |
| **2021** | 2021 | `…/wms/ortos2021/service` | `Ortos2021-RGB` | **só PNG** (JPEG dá erro) |
| **2023** (OrtoSat) | abr–out 2023 | `ortos.dgterritorio.gov.pt/wms/ortosat2023` | `…-CorVerdadeira` | JPEG |
| **2025** | **mar–jul 2025, 4 lotes N→S** | `geo.dgterritorio.gov.pt/wms/ortos2025/service` | `Ortos2025-RGB` | JPEG/PNG |

Pedido tipo (tile de 256 px, pronto para MapLibre):

```
…?service=WMS&version=1.3.0&request=GetMap&layers=Ortos2025-RGB
 &crs=EPSG:3857&bbox={bbox-epsg-3857}&width=256&height=256
 &format=image/jpeg&styles=
```

### O que está medido

- **256 px em JPEG: 26–29 KB** (2025); **512 px: 76–114 KB** — usar 256.
- Resposta em **0,17–0,24 s** por tile.
- **Rajadas dão HTTP 500**: limitar a **2–3 pedidos em voo** e repetir com recuo (1 s, 2 s, 4 s).
- **1995, 2007, 2010, 2015, 2018 e 2025** respondem em Alqueva e Castelo de Bode (200, imagem
  real, milhares de cores). Amostras em `docs/img/dgt/`.
- Alqueva em 1995 é o **vale antes do enchimento** (a barragem ficou pronta em 2002) — a
  comparação 1995 ↔ 2025 é o caso de uso mais forte destas séries.

### Limites

- **2021 é só do Norte** — Lisboa e Faro devolvem tile branco. Para 25 cm no país todo: 2018 ou 2025.
- **Nenhuma série da DGT cobre as ilhas.**
- **2025 tem quatro épocas** (março no Minho, julho no Algarve): em cor disfarça, em cinza vê-se a
  emenda entre lotes. A **OrtoSat 2023** é um mosaico único (30 cm, JPEG, ~16 KB/tile) e não tem
  esse problema.
- Resolução nativa: 25 cm ≈ **z19** (a 2025 serve até z21, mas acima de z19 é ampliação).
- A licença CC-BY permite **uso comercial** e obras derivadas; o que está restrito é o *download
  dos COG* (só entidades públicas), **não** o WMS.

### Ilhas e Espanha

- **Açores**: 40 cm de 2004–2008, CC-BY, WMS `wssig4.azores.gov.pt/geoserver/ortofoto_2004_smg/wms`
  (por ilha). **Faial 2024**, 10 cm, só EPSG:4326/5013/5015 (sem 3857).
- **Madeira**: 10 cm de jun–nov 2023 — a melhor resolução do país, mas licença **não comercial**
  (uso comercial exige consentimento escrito do Governo Regional).
- **Espanha (fronteira)**: **PNOA**, CC-BY 4.0, WMTS `ign.es/wmts/pnoa-ma` camada
  `OI.OrthoimageCoverage`, 25–50 cm, voos anuais, `Cache-Control: 1 ano`, CORS `*`. **O PNOA não
  cobre Portugal** (o tile do Porto é um *placeholder* do IGN) — é só para o lado espanhol.

