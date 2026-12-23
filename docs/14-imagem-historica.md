---
type: Referência
title: "14 — Imagem histórica e fotografias"
description: "Webfototeca da DGT, Commons, Esri Wayback, JRC e georreferenciação manual."
tags: [fotografia, historia, dgt]
---

# 14 — Imagem histórica e fotografias por barragem

A ficha de cada barragem passa a ter, por esta ordem: capa → factos → **Ver no
Notion** → **Imagem do passado** (Webfototeca DGT e imagens georreferenciadas)
→ **Fotografias** (Wikimedia Commons) → Património (SIPA e Arquitectura Aqui)
→ Contribuir → Detalhes técnicos.

Os índices são **lazy**: só são pedidos quando a ficha abre. As imagens não são
copiadas para o repositório; são carregadas do serviço original, com crédito.

---

## 1. Fontes

| Fonte | O que dá | Estado | Licença / republicação |
| --- | --- | --- | --- |
| **Webfototeca DGT** | Fotografia aérea 1940–2000, enquadramentos aproximados | Integrada (634 barragens com fotos) | Reutilização **não confirmada**; só links e miniaturas do serviço |
| **Wikimedia Commons** | Fotografias geolocalizadas, P18 e categorias | Integrada | Licença por imagem (CC0/PD/CC BY/CC BY-SA); crédito visível |
| **Esri World Imagery Wayback** | Imagens de satélite/aéreas 2014 → 2026 | Integrada no selector e na comparação A/B | Termos Esri **por confirmar** para site público |
| **JRC Global Surface Water** | Ocorrência de água 1984–2021 | Camada opcional | Copernicus, uso livre com atribuição EC JRC/Google |
| **Georreferenciação manual** | Fotos DGT/CIGeoE/USAF/CORONA georreferenciadas no QGIS | Infraestrutura pronta (`data/historico/`) | Só entra com licença que permita republicar |

### 1.1 Webfototeca DGT

- **WFS dos enquadramentos** (CORS `*`):
  `https://geo2.dgterritorio.gov.pt/geoserver/webfototeca/wfs`
  (`dgt:Enquadramento_fotos_v2`).
- **Imagem** (PNG ~500–750 KB, ~800 px, **sem CORS**):
  `https://geo5.dgterritorio.gov.pt/fototeca/imagem?NUMROLO=…&NUMFOTO=…`.
  Um `<img>` não precisa de CORS.
- O visor público é <https://geo5.dgterritorio.gov.pt/fototeca/>.

O índice é gerado por `scripts/fetch_fototeca.py`. Para cada barragem consulta
um bbox local de **1,5 km** (configurável). A albufeira só entra com
`--reservoir-bbox`; na prática, o bbox da albufeira inteira traz centenas de
fotos da região (Castelo do Bode: 1115 fotos) em vez das fotos da obra
(88 a 1,5 km), pelo que o bbox local é o default.

**Números reais (12 dez 2026):** 634 de 785 barragens com pelo menos uma foto;
**38 495 fotos**; décadas: 1940s 1 334, 1950s 1 697, 1960s 2 182,
1970s 10 984, 1980s 11 414, 1990s 10 724, 2000s 87. Índice: **8,3 MB**,
dividido em 16 buckets (`data/fototeca/00.json`…`15.json`) + manifesto.

A secção mostra os anos e a contagem, as miniaturas do ano escolhido
(8 + “mostrar mais”), o selo **antes da barragem** quando o ano é anterior ao
`start_date` e um visor grande com data, escala, rolo/foto e crédito
“© DGT — Arquivo de Fotografia Aérea”. Passar o rato numa miniatura desenha o
`footprint` no mapa. O enquadramento é aproximado: **a foto não está
ortorretificada** e não é sobreposta como raster.

### 1.2 Wikimedia Commons

`scripts/fetch_commons.py` combina, por barragem com nome/coordenadas:

1. `list=geosearch` (2 km, namespace 6);
2. a imagem `P18` do Wikidata, quando existe;
3. os ficheiros da categoria `P373` do Wikidata, quando existe;
4. `imageinfo` com `extmetadata` (autor, licença, miniatura 640 px).

A imagem `P18` e a categoria do Wikidata entram **primeiro** (são as imagens
ligadas à barragem); o `geosearch` só acrescenta depois. Só entram
`image/jpeg`, `image/png` e `image/webp` e licenças **CC0, domínio público,
CC BY ou CC BY-SA**, sem `NC`/`ND`/fair use. A galeria mostra autor,
licença e link para a página original. Se a barragem não tiver capa no Notion,
a primeira foto é usada como capa.

**Números reais (12 dez 2026):** 221 de 785 barragens com fotos; **2 432
fotos**; índice **1,9 MB** em 16 buckets (`data/commons/`) + manifesto. O
`geosearch` pode trazer fotos próximas mas não da barragem; a galeria mostra a
licença e o link para o utilizador decidir.

### 1.3 Esri World Imagery Wayback

`scripts/fetch_wayback.py` lê o `WMTSCapabilities.xml` e guarda **199 releases**
(2014-02-20 → 2026-11-18), com uma por ano em `years` e todas em `all`.
O URL final já tem `GoogleMapsCompatible` e `{z}/{y}/{x}`.

No selector da ortofoto há dois grupos novos: **Esri Wayback (uma por ano)** e
**Wayback — todas as releases**. Funciona na comparação A/B. A atribuição é
“Esri, Maxar, Earthstar Geographics, and the GIS User Community — World Imagery
Wayback <data>”.

> **Termos de uso:** a Esri tem de autorizar a utilização pública desta
> camada. O código e o doc deixam o aviso; a opção não deve ser divulgada como
> definitiva antes dessa confirmação.

### 1.4 JRC Global Surface Water

Camada **“Ocorrência de água 1984–2021”**, desligada por omissão, por baixo das
albufeiras:

```
https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png
```

Tiles PNG com **CORS `*`**, até **z13** (acima amplia). A legenda indica
“% do tempo com água (1984–2021)”. Atribuição:
**© EC JRC / Google — Global Surface Water (1984–2021)**.

### 1.5 Georreferenciação manual

Pasta `data/historico/` com `index.json`:

```json
{
  "id": "alqueva-1958",
  "dam_id": "relation/19463731",
  "titulo": "Alqueva antes da barragem",
  "data": "1958",
  "fonte": "Voo USAF 1958",
  "licenca": "CC0",
  "credito": "USGS",
  "url_origem": "https://earthexplorer.usgs.gov/",
  "imagem": "data/historico/alqueva-1958.webp",
  "cantos": [[lon,lat] topo-esq, topo-dir, baixo-dir, baixo-esq],
  "notas": ""
}
```

A ficha mostra um selector e um controlo de opacidade; a imagem entra no mapa
como `image` source e também aparece no selector A/B (grupo “Histórico”).

#### Passo a passo no QGIS (para leigos)

1. **Abrir**: QGIS → *Raster → Georreferenciador*. Abre a imagem (JPG/PNG/PDF
   rasterizado).
2. **CRS de destino**: EPSG:4326 (WGS84). Em *Definições da transformação*,
   escolhe **polinómio de 1.ª ordem** (afim) para fotos verticais normais, ou
   **thin plate spline** se a foto tiver distorção de perspetiva.
3. **Pontos de controlo**: escolhe 8–12 pontos fáceis de identificar e
   distribuídos pela imagem — cruzamentos de estradas, igrejas, pontes, cantos
   de edifícios. Evita pontos na borda e pontos alinhados.
4. **Resíduos**: aceita erros médios **< 1–2 px**; se um ponto tiver resíduo
   grande, corrige-o ou remove-o. O erro final em metros depende da escala.
5. **Guardar**: *Ficheiro → Guardar pontos como…* (`.points`) e/ou
   *Ficheiro → Começar georreferenciação* para gerar um **GeoTIFF**.
6. **Converter**:
   ```bash
   python scripts/georef_from_qgis.py --points foto.points --image foto.jpg \
     --id alqueva-1958 --dam-id relation/19463731 \
     --title "Alqueva antes da barragem" --data 1958 \
     --fonte "Voo USAF 1958" --licenca "CC0" --credito "USGS" \
     --url-origem "https://earthexplorer.usgs.gov/"
   ```
   Para GeoTIFF já em 4326: `--geotiff foto.tif` (requer `rasterio`).
7. O script converte para WebP (máx. 2048 px), calcula os quatro cantos, valida
   que ficam em Portugal e a menos de 30 km da barragem, e acrescenta a entrada
   ao índice. **Só aceita imagens cuja licença permita republicar.**

O `.points` do QGIS é lido como `mapX,mapY,pixelX,pixelY,enable,...` e o script
ajusta uma transformação **afim** por mínimos quadrados. Para TPS, exporta o
GeoTIFF do QGIS e usa `--geotiff`.

---

## 2. Ficha e lazy loading

- `js/history.js` ouve o evento `damdetail` emitido por `js/panel.js`, pede os
  índices em paralelo e injeta as secções.
- O índice da Fototeca é dividido por hash de `dam_id`; só é pedido o bucket da
  barragem. O Commons usa o mesmo esquema quando passa de 1 MB.
- O visor grande (lightbox), o `footprint` e o overlay georreferenciado são
  criados no mapa; ao fechar a ficha, são removidos.
- A camada JRC e o selector Wayback vivem em `js/ortho.js`/`js/layers.js` e não
  bloqueiam o arranque.

---

## 3. Automação

`.github/workflows/imagens.yml` corre **mensalmente** (dia 1, 03:23 UTC) e à
mão:

1. `fetch_fototeca.py` (bbox 1,5 km; cache em `/tmp/fototeca_cache`);
2. `fetch_commons.py` (cache em `/tmp/commons_cache`);
3. `fetch_wayback.py`;
4. commit dos índices e disparo do Pages.

Ficou separado do workflow semanal do OSM para não atrasar a extração do
Geofabrik.

---

## 4. Licenças e o que não fazer

- **Não republicar** imagens da Webfototeca DGT nem do CIGeoE/USAF/CORONA sem
  autorização escrita; o site usa link/miniatura do serviço e crédito.
- A **ortofoto DGT** do mapa é CC-BY 4.0, mas a **Webfototeca** é um arquivo
  distinto e a licença de reutilização **não está confirmada**.
- **Commons**: a licença de cada ficheiro é mostrada; não copiar para o
  repositório.
- **Esri Wayback**: termos de uso por confirmar; a camada fica marcada no
  código e no painel.
- **JRC**: atribuição EC JRC/Google; sem chave.
- Para o OSM/OHM, ver [`13-desenho-osm-ohm.md`](13-desenho-osm-ohm.md): a
  permissão de *tracing* da ortofoto DGT também está por confirmar.

---

## 5. Limitações e por confirmar

- A cobertura da Webfototeca é **parcial** (~112 mil fotos de ~500 mil) e os
  enquadramentos são aproximados, não ortorretificados.
- O índice usa o bbox local da barragem; para albufeiras grandes, fotos
  adicionais só com `--reservoir-bbox` (índice muito maior).
- O `geosearch` do Commons pode trazer fotos próximas mas não da barragem; a
  galeria mostra a licença e o link para o utilizador decidir.
- **Licença de reutilização da Webfototeca:** por confirmar.
- **Termos Esri Wayback:** por confirmar.
- **GeoTIFF:** o fluxo `--geotiff` depende de `rasterio`, que não está
  instalado por omissão no ambiente local; o fluxo `.points` só precisa de
  Pillow/numpy/pyproj.
- **Autorizações:** `data/historico/` tem dois mosaicos feitos com fotografias da DGT
  (Alto Rabagão, 1985 e 1987). **Falta pedir autorização à DGT antes de divulgar o site.**
- **Números do Commons:** ver `data/commons_meta.json` (podem variar com a API).

---

## 6. Ficheiros

- `scripts/fetch_fototeca.py`, `scripts/fetch_commons.py`,
  `scripts/fetch_wayback.py`, `scripts/georef_from_qgis.py`
- `.github/workflows/imagens.yml`
- `js/history.js`, `js/ortho.js`, `js/panel.js`, `js/main.js`, `js/layers.js`
- `js/config.js` (`HISTORY`, `GSW`, comentário Wayback)
- `index.html`, `css/style.css`
- `data/fototeca/`, `data/fototeca_meta.json`, `data/commons*`,
  `data/wayback_releases.json`, `data/historico/`
- `tests/history.test.mjs`
