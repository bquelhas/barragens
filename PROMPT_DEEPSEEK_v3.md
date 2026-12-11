# Prompt para o DeepSeek — v3: imagem histórica e fotografias por barragem

---

Estás a trabalhar no repositório `bquelhas/barragens` ("Águas Represadas"): mapa estático de barragens de **Portugal** (MapLibre GL JS 6 + JS vanilla, sem build), dados OSM gerados em GitHub Actions, publicado no GitHub Pages. Espanha foi retirada do site. Lê primeiro `docs/README.md`, `docs/12-ortofoto-datas.md`, `js/config.js`, `js/ortho.js`, `js/panel.js` e `.github/workflows/`, e segue as convenções existentes (configuração em `js/config.js`/`scripts/config.py`, comentários em português, docs numerados em `docs/`).

Objetivo: dar a cada barragem **imagem do passado** (antes, durante e logo depois da construção) e **fotografias**, a partir das fontes abaixo, todas já testadas. Entrega os ficheiros alterados completos, um doc novo `docs/14-imagem-historica.md`, e testes em `tests/`. Não quebres a ortofoto por data, a comparação A/B, o deep-link `#dam=`, o Notion nem o 3D.

## 1. Webfototeca da DGT — fotografia aérea 1940–2000 (prioridade)

Visor público: https://geo5.dgterritorio.gov.pt/fototeca/

Por trás do visor há dois serviços **sem chave**:

- **Enquadramentos (WFS, CORS `*`)**
  `https://geo2.dgterritorio.gov.pt/geoserver/webfototeca/wfs?service=WFS&version=1.1.0&request=GetFeature&typename=dgt:Enquadramento_fotos_v2&outputFormat=application/json&srsname=EPSG:4326&CQL_FILTER=BBOX(the_geom,<minx>,<miny>,<maxx>,<maxy>,'EPSG:4326')`
  Cada foto é um polígono (o enquadramento aproximado) com `NUMROLO`, `NUMFIADA`, `NUMFOTO`, `DATAFOTO` (AAAAMMDD), `ESCALA`, `NOMETRAB` e `SUPORTEORI`. Ignora `IMAGEM`, que é um caminho interno.
- **Imagem em baixa resolução (PNG, ~500 KB, ~800 px, sem CORS)**
  `https://geo5.dgterritorio.gov.pt/fototeca/imagem?NUMROLO=<NUMROLO>&NUMFOTO=<NUMFOTO>`

Medições feitas, para referência:

| Barragem | Fotos | Anos |
| --- | --- | --- |
| Castelo do Bode | 182 | 1957, 1965, 1979–82 |
| Vilarinho da Furna | 26 | 1965 (antes da submersão de 1972), 1987, 1989 |
| Aguieira | 43 | 1979–2000 |
| Alto Rabagão | 16 | 1985 |
| Alqueva (bbox junto ao paredão) | 0 | — |

A cobertura é parcial: são cerca de 112 000 fotos de um arquivo de cerca de 500 000.

O que fazer:

1. **Índice pré-calculado** (`scripts/fetch_fototeca.py` + passo na Action de dados, semanal ou mensal):
   - Para cada barragem, consultar o WFS com o bbox da barragem mais 1,5 km (configurável). Se a albufeira for maior, usar o bbox da albufeira.
   - Guardar em `data/fototeca_index.json`: `{ dam_id: [ { rolo, fiada, foto, data, ano, escala, suporte, trabalho, footprint: [[lon,lat]×4] } ] }`, ordenado por data.
   - Pausas entre pedidos, User-Agent genérico, cache e retries, com a mesma regra de "não apagar dados bons" das outras extrações.
   - Registar no log quantas barragens têm pelo menos uma foto e de que décadas.
2. **Secção "Fotografia aérea antiga" na ficha da barragem**:
   - Linha do tempo por ano, com a contagem de fotos e a escala.
   - Miniaturas carregadas como `<img loading="lazy">` diretamente do endpoint `imagem`. Um `<img>` não precisa de CORS.
   - Clicar numa miniatura abre um visor grande com a data, a escala e o rolo/foto, um link "Ver na Webfototeca" e o crédito "© DGT — Arquivo de Fotografia Aérea".
   - Assinalar com um selo "antes da barragem" as fotos anteriores ao ano de conclusão. O ano vem de `start_date` ou da ficha CNPGB.
3. **Enquadramentos no mapa**: ao passar o rato sobre uma miniatura, desenhar o polígono dessa foto no mapa. Opcionalmente, mostrar todos os polígonos do ano escolhido, com o contorno colorido por década.
4. **Não** republicar as imagens no repositório nem sobrepô-las ao mapa como raster. O serviço não manda cabeçalhos CORS, a licença de reutilização não está confirmada, e o enquadramento é só aproximado: a foto não está ortorretificada.

## 2. Georreferenciação manual (fotos isoladas)

Fluxo para quem georreferencia à mão no QGIS (Georreferenciador) uma foto da Webfototeca, do CIGeoE (voo RAF de 1947), do voo USAF de 1958 ou um fotograma CORONA (USGS EarthExplorer).

O quê:

- Pasta `data/historico/` com um `index.json`. Cada entrada tem:
  `{ id, dam_id, titulo, data, fonte, licenca, credito, url_origem, imagem: "data/historico/<id>.webp", cantos: [[lon,lat] sup-esq, sup-dir, inf-dir, inf-esq], notas }`.
- Camada MapLibre do tipo `image` para cada entrada, ligada à barragem. Na ficha aparece "Imagem histórica georreferenciada" com um seletor e um controlo de opacidade, e entra também como opção na comparação A/B, ao lado das ortofotos DGT.
- `scripts/georef_from_qgis.py`:
  - Converte o resultado do QGIS (GeoTIFF reprojetado para EPSG:4326, ou um ficheiro `.points`) em WebP (máximo 2048 px) e nos 4 cantos.
  - Valida que a imagem fica dentro de Portugal e perto da barragem.
- Documentar em `docs/14-imagem-historica.md`:
  - o passo a passo no QGIS para um leigo: transformação polinomial de 1.ª ordem ou thin plate spline, pontos de controlo em cruzamentos e igrejas, e o erro aceitável;
  - a regra de que só entram imagens com licença que permita republicar. Isto é obrigatório para fotos da DGT ou do CIGeoE, que é preciso pedir.

## 3. Fotografias do Wikimedia Commons

- Na Action, para cada barragem com nome, chamar a API `list=geosearch` (raio de 2 km, namespace 6). Juntar a imagem `P18` do Wikidata, se a barragem tiver `wikidata`, e as fotos da categoria do Commons, se existir.
- Obter `imageinfo` com `extmetadata` (autor, licença, URL de miniatura de 640 px).
- Guardar em `data/commons_index.json`. Excluir ficheiros sem licença livre e os que não são fotografias (PDF, SVG, mapas).
- Na ficha, mostrar uma galeria "Fotografias (Wikimedia Commons)" com o crédito "Autor · Licença · Commons" visível em cada imagem. Se a barragem não tiver capa no Notion, usar a primeira foto como capa.

Referência medida: 50 ficheiros com coordenadas a menos de 5 km de Castelo do Bode. O User-Agent deve ser genérico; não usar e-mails pessoais.

## 4. Esri World Imagery Wayback (2014–hoje)

- O WMTS `https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/WMTS/1.0.0/WMTSCapabilities.xml` lista cerca de 199 versões, de 2014-02-20 a 2026-11-18. Cada versão tem um `ResourceURL` com um id de release, no formato `.../tile/<release>/{z}/{y}/{x}`. Tem CORS `*` e devolve JPEG.
- Na Action, guardar a lista de versões em `data/wayback_releases.json`. Reduzir a uma por ano (a mais recente de cada ano) e manter todas como opção avançada.
- No seletor de datas da ortofoto, juntar ao grupo "DGT" um grupo "Esri Wayback (satélite/aéreo)" com os anos de 2014 em diante. Funciona também na comparação A/B.
  - Atribuição: "Esri, Maxar, Earthstar Geographics, and the GIS User Community — World Imagery Wayback <data>".
  - Num comentário em `js/config.js` e no doc, avisar que os termos de uso da Esri têm de ser confirmados antes de divulgar o site.

## 5. JRC Global Surface Water (1984–2021)

- Camada opcional "Ocorrência de água 1984–2021", a partir dos tiles XYZ públicos do JRC. Confirma o URL atual no site do Global Surface Water Explorer e regista-o no doc.
- Fica por baixo das albufeiras, com a legenda "% do tempo com água".
- Serve para ver a evolução do enchimento e os níveis baixos.

## 6. Ficha: ordem das secções

Pela ordem: capa → factos → Ver no Notion → **Imagem do passado** (Webfototeca e georreferenciadas) → **Fotografias** (Commons) → Património (SIPA, Arquitectura Aqui) → Contribuir → Detalhes técnicos.

Todas as secções carregam só quando a ficha abre (`fetch` lazy do índice, partido por distrito se passar de 1 MB).

## 7. Qualidade

- Testes `node --test` para:
  - escolher as fotos por barragem;
  - classificar "antes / depois da construção";
  - converter os cantos da imagem georreferenciada;
  - montar o URL do Wayback.
- Os scripts Python correm localmente sem segredos.
- No README e no `docs/09-fontes-e-autorizacoes.md`: uma tabela com cada fonte, a licença, o que se pode republicar e o que é só ligação.
- No fim: lista do que não conseguiste verificar e números reais, ou seja, quantas barragens ficaram com fotos aéreas antigas, quantas com fotos do Commons, e o tamanho dos índices.

Antes de escrever o código, apresenta o plano (ficheiros a criar ou mudar e decisões). Depois entrega tudo.
