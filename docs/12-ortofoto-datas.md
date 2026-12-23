---
type: Referência
title: "12 — Ortofoto por data (1995–2025)"
description: "Séries no site, seletor de data, comparação e cache do service worker."
tags: [ortofoto, dgt]
sources:
  - { id: levantamento, resource: 10-imagem-aerea-dgt.md, title: "Imagem aérea de Portugal" }
---

# 12 — Ortofoto por data (1995–2025)

> **Origem:** pedido de produto em
> [`prompt-satelite-datas.md`](prompt-satelite-datas.md). As medições de base
> estão em [`10-imagem-aerea-dgt.md`](10-imagem-aerea-dgt.md); este documento
> descreve o que foi **integrado no site** e o que se mediu já com a interface
> a correr.

A funcionalidade está implementada em [`js/ortho.js`](../js/ortho.js), com o
catálogo de séries em [`js/config.js`](../js/config.js) (`ORTHO`) e a fila/retry
em [`sw.js`](../sw.js). O objetivo é comparar a mesma albufeira em datas
diferentes sem servidor, sem chave de API e sem descarregar COGs.

---

## 1. Séries disponíveis

Só entram no selector as séries cuja camada foi confirmada no
`GetCapabilities` do serviço. O ano escolhido é o **ano da campanha**, não a
data exata de cada fotograma.

| Ano | Serviço (WMS 1.3.0, EPSG:3857) | Camada | Formato | Época / rótulo | Notas |
| --- | --- | --- | --- | --- | --- |
| 1995 | `cartografia.dgterritorio.gov.pt/wms/ortos1995` | `Ortoimagens1995` | JPEG | 1995 | Voo antigo; imagem em tons de terra, anterior a muitas albufeiras |
| 2007 | `cartografia.dgterritorio.gov.pt/wms/ortos2007` | `Ortos2007-RGB` | JPEG | 2007 | — |
| 2010 | `cartografia.dgterritorio.gov.pt/wms/ortos2010` | `Ortos2010-RGB` | JPEG | 2010 | — |
| 2015 | `cartografia.dgterritorio.gov.pt/wms/ortos2015` | `Ortos2015-RGB` | JPEG | 2015 | — |
| 2018 | `cartografia.dgterritorio.gov.pt/wms/ortos2018` | `Ortos2018-RGB` | **PNG 8-bit (paleta)** | 2018 | Máximo de **256 cores** por tile — ver §4 |
| 2021 | `cartografia.dgterritorio.gov.pt/wms/ortos2021/service` | `Ortos2021-RGB` | **PNG** (JPEG rejeitado) | 2021 · só Norte | Cobre só o Norte de Portugal continental |
| 2023 | `ortos.dgterritorio.gov.pt/wms/ortosat2023` | `ortoSat2023-CorVerdadeira` | JPEG | abr–out 2023 | **Satélite** (Pleiades-Neo), não ortofoto aérea |
| 2025 | `geo.dgterritorio.gov.pt/wms/ortos2025/service` | `Ortos2025-RGB` | JPEG | mar–jul 2025 | Série mais recente e mais rápida |

Atribuição mostrada no canto do mapa, sempre que a raster está ativa:

- DGT: `© DGT / Ortofotos <ano>`; em 2018 acrescenta `(PNG, 256 cores)`; em
  2023 `(© Airbus / Inforgeo)`.
- Com cinza ativo, o painel e o crédito passam a indicar **“conversão para
  cinza”**, como exige a licença CC-BY (obra derivada).
- Fora de Portugal continental não é pedida ortofoto; o antigo PNOA ficou no
  código apenas como configuração legada e já não é usado.

---

## 2. Como se usa

- **Data**: `<select>` na aba **Ortofoto** da gaveta (ou no botão do topo). O
  ano escolhido fica visível na própria opção; a época vai no `title` da opção.
- **URL**: `?orto=YYYY` (ex.: `?orto=2018`). Em comparação,
  `?orto=1995&ortoB=2025&cmp=1&cmpPct=38`; opacidade, cinza e só-ortofoto vão
  em `ortoOp`, `ortoGray` e `ortoOnly`. O estado da vista fica em
  `#map=zoom/lat/lon` (e `dam=…` se houver ficha aberta). A ortofoto **arranca
  desligada**; só o URL a liga. A data não é restaurada do `localStorage`.
- **Partilhar**: botão 🔗 no topo ou **“Partilhar esta vista”** na aba
  Ortofoto. Copia o URL completo (query + vista + comparação); no telemóvel usa
  a partilha nativa. `writeHash()` preserva a query para o link não perder as
  datas ao arrastar o mapa.
- **Opacidade**: 0,3 a 1,0 (valor por omissão 1).
- **Cinza**: `raster-saturation: -1` + `raster-contrast: 0.08`.
- **Só ortofoto**: esconde as camadas vetoriais do projeto (barragens,
  albufeiras, pontos), mantendo a raster e o mapa base.
- **Comparação (P2)**: segundo mapa MapLibre à direita, recortado por um
  divisor arrastável e sincronizado com o mapa principal. Um selo mostra
  `A 1995 | B 2025`.

A raster entra **por cima do mapa base e por baixo dos vetores do projeto**,
uma de cada vez (duas apenas em comparação). O mapa base mantém-se visível
quando a ortofoto está desligada ou fora de cobertura.

---

## 3. Regras de cobertura e de pedidos

- **Portugal continental**: pedidos ao WMS da DGT.
- **Espanha / fora de Portugal**: não se pede ortofoto; o mapa vetorial
  continua e o painel diz “Sem ortofoto DGT nesta vista”.
- **Fronteira**: o centro é aceite como Portugal até **0,12°** (~10 km) para
  além do polígono simplificado. Sem isto, Picote (centro no Douro, junto à
  fronteira) caía em Espanha e o selector de 1995 mostrava a imagem atual do
  PNOA em vez da ortofoto DGT de 1995.
- **Ilhas e mar**: não se pede DGT; o mapa vetorial continua.
- **2021**: só a norte de `northMinLat = 39.6`. Abaixo disso aparece o aviso
  “Esta série cobre só o Norte de Portugal continental”.
- **Zoom mínimo 14**: abaixo disso os WMS devolvem tiles vazios ou quase
  vazios (ver §4). O painel pede para aproximar em vez de mostrar manchas
  brancas.
- **Zoom máximo 19** no mapa; acima do nativo a imagem é ampliada.

---

## 4. Medições feitas com a interface a correr

### 4.1 Trinta tiles (z15, Alqueva, 256×256)

Pedidos diretos ao serviço de produção, com cache do servidor quente:

| Série | Tiles OK | Total | Média/tile | Mediana | p90 | Máximo | Tempo total |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2025 (JPEG, `geo…/ortos2025`) | 30 | **447,9 KB** | **14,9 KB** | **0,063 s** | 0,081 s | 0,111 s | **1,96 s** |
| 2018 (PNG paleta, `cartografia…/ortos2018`) | 30 | 1 864,4 KB | 62,1 KB | 0,258 s | 0,385 s | 0,385 s | 7,82 s |

O JPEG de 2025 é ~4× mais leve por tile do que o PNG de 2018. Numa vista de
1200 px o MapLibre pede cerca de 20–30 tiles, pelo que uma mudança de data
custa da ordem de **300–450 KB** em 2025 (na medição, 30 tiles = 447,9 KB).

### 4.2 Cobertura e formatos

- **2021**: tile a sul de 39,6 (ex.: −8,0 / 39,5) devolve **103 B, 1 cor**
  (branco); a norte (39,7) devolve imagem. Por isso o limiar 39,6.
- **2018**: `image/png` devolve paleta de 8 bits; o número de cores de um tile
  saturado nunca passa de **256**. É uma exceção técnica à regra “mais de
  1 000 cores”, não um defeito da imagem.
- **2021**: `image/jpeg` devolve um erro XML (388 B), não imagem. Só PNG.
- **PNOA Madrid** (z15, medição histórica): HTTP **200**, JPEG, ~21,9 KB; já não
  é pedido pelo site.
- **DGT**: CORS `*`; JPEG/PNG conforme a série; sem chave.
- **Zoom baixo**: 1995/2007/2010 devolvem tiles vazios ou de 1 cor em z12–z13
  (ex.: 667 B, 1 cor). Daí o mínimo de zoom 14.

### 4.3 Aceitação no browser (headless Chrome, service worker ativo)

| Teste | Resultado |
| --- | --- |
| `?orto=2018` aberto diretamente | Camada `ortho` montada, 1 raster, crédito “© DGT / Ortofotos 2018 (PNG, 256 cores)”, imagem real |
| Alqueva 1995 / 2018 / 2025 | Capturas em [`img/orto/`](img/orto/) — 1995 mostra o vale antes da albufeira; 2018 e 2025 mostram a água |
| Mudar 2018 → 2025 → 1995 | A fonte é substituída (URL `ortos2025` → `ortos1995`), continua **uma** camada `ortho`, crédito muda; desligar remove a camada |
| Madrid com `?orto=2025` | Apenas pedidos a `www.ign.es`; **zero** pedidos a `dgterritorio.gov.pt` |
| Comparação A/B | Divisor e selo `A 1995 | B 2025` visíveis; ambas as metades com imagem |
| Picote com `?orto=1995` | Usa `dgt-1995` (crédito “© DGT / Ortofotos 1995”), não o PNOA atual |
| Testes automáticos | `node --test tests/ortho.test.mjs` → **6/6** |

As capturas usam `#map=15.5/38.20/-7.47` (Alqueva, com “só ortofoto” ativo
para não sobrepor os vetores atuais) e a vista de Madrid
`#map=15/40.4168/-3.7038`.

---

## 5. Fila, retry e cache (`sw.js`)

O WMS da DGT devolve **HTTP 500 em rajadas** quando recebe muitos tiles ao
mesmo tempo. O service worker:

- trata apenas os anfitriões de ortofoto (DGT; o PNOA ficou na lista por
  compatibilidade);
- mantém no máximo **3 pedidos em voo** (2–3 é o que o serviço aguenta sem
  entrar em erro);
- repete com backoff exponencial (1 s, 2 s, 4 s; até 4 tentativas) em
  429/500/502/503/504;
- guarda respostas em **Cache Storage por 14 dias**;
- deteta tiles de uma só cor (branco/vazio) e devolve um **PNG pontilhado**
  (“sem cobertura”), em vez de um quadrado branco ou de um erro. O padrão fica
  documentado no painel e no crédito do mapa. Onde a série de 1995 não tem
  cobertura (por exemplo, a faixa do Douro junto a Barrocal do Douro), aparece
  o pontilhado, não a imagem de outro ano.

Nenhum erro de tile chega à interface: no pior caso o tile fica simplesmente
transparente e o mapa base aparece por baixo.

---

## 6. Capturas

Alqueva, à mesma escala, com a data mudada no selector:

| 1995 | 2018 | 2025 |
| --- | --- | --- |
| ![Alqueva 1995](img/orto/alqueva-1995.jpg) | ![Alqueva 2018](img/orto/alqueva-2018.jpg) | ![Alqueva 2025](img/orto/alqueva-2025.jpg) |

Em 1995 a albufeira ainda não existe nesta vista; 2018 e 2025 mostram a água.
As capturas foram feitas em `#map=15.5/38.20/-7.47`.

![Painel Ortofoto](img/orto/painel-orto.jpg)

*Painel com data, época, opacidade, cinza, só-ortofoto e comparação.*

![Comparação A/B](img/orto/comparacao.jpg)

*Comparação 1995 (A) com 2025 (B), divisor arrastável.*

### Telemóvel

Testado com emulação de toque a **390×844** e **320×568**:

| Mapa | Painel |
| --- | --- |
| ![Ortofoto no telemóvel](img/orto/mobile-mapa.jpg) | ![Painel Ortofoto no telemóvel](img/orto/mobile-painel.jpg) |

- A gaveta ocupa o ecrã e a aba **Ortofoto** faz scroll vertical; as três abas
  continuam numa só linha a 320 px.
- O crédito sobe para o topo do mapa. A legenda passa a uma linha com scroll
  horizontal e fica **acima da atribuição e dos controlos** de zoom.
- O divisor A/B responde a arrasto de dedo (`pointer events` +
  `touch-action: none`).
- Sem overflow horizontal a 320 px; a barra superior mantém os botões todos.

## 7. Limitações e pontos por confirmar

- **Época exata** de 1995, 2007, 2010, 2015 e 2018: o selector mostra só o
  ano. As janelas mensais de 2023 (abr–out) e 2025 (mar–jul) vêm do anúncio
  do dataset; para as restantes não foi confirmada uma janela — **por
  confirmar**.
- **Resolução nativa** de 1995/2007/2010: não foi confirmada série a série;
  não se apresenta como “25 cm” sem prova — **por confirmar**.
- **2023 é satélite**, não ortofoto aérea; o rótulo e a atribuição dizem-no.
- A **1995 tem costuras e anotações vermelhas** no próprio mosaico da DGT
  (visíveis sobretudo junto ao rio). Não são um erro da camada nem do
  MapLibre; a imagem é servida como está.
- O `ptMainland` é uma **fronteira aproximada** (Natural Earth 10m
  simplificado); serve para decidir se há ortofoto DGT, não para decidir o país
  de um pixel. A margem de 0,12° cobre barragens de fronteira como Picote; do
  lado espanhol o tile DGT pode ficar vazio.
- **2021 é só Norte**; a sul o produto não tem imagem, e a interface avisa.
- **Madeira/Açores** não entram nesta versão: a licença da Madeira é não
  comercial e os Açores não têm EPSG:3857 em todas as séries.
- O limite de zoom 14 é uma decisão de produto baseada nos tiles vazios
  medidos, não um limite oficial do serviço.
- O serviço é publicado pela DGT sem SLA; o retry/cache do service worker
  mitiga, mas não garante disponibilidade.

---

## 8. Ficheiros tocados

- `js/ortho.js` — selector, opacidade, cinza, só-ortofoto, crédito, comparação.
- `js/config.js` — `ORTHO` (séries DGT, PNOA legado, `ptMainland`, zoom 14–19),
  `STORAGE` e `MAP.maxZoom`.
- `sw.js` — fila, retry, cache e tiles transparentes.
- `index.html` / `css/style.css` — painel, botão, crédito, divisor e selo.
- `js/main.js` / `js/layers.js` / `js/panel.js` / `js/dams3d.js` — integração,
  ordem das camadas e modo só-ortofoto.
- `tests/ortho.test.mjs` — catálogo de séries e regras (2021, 2018, PNOA legado).
