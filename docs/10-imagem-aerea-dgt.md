---
type: Investigação
title: "10 — Imagem aérea de Portugal"
description: "Levantamento de ortofoto e satélite: testes, licenças, medições e limites de zoom."
tags: [ortofoto, dgt, licencas]
---

# 10 — Imagem aérea de Portugal: levantamento completo

> **Origem:** investigação feita a 11 dez 2026 para a *brute maps* e **reencaminhada para este
> projeto** pelo autor — a brute maps não usa ortofoto. O resumo operacional está em
> [`09-fontes-e-autorizacoes.md`](09-fontes-e-autorizacoes.md) §4; este documento guarda os
> testes, as citações de licença e as medições que os sustentam.

Ramo `satelite-portugal` (base `integracao` @ `e1c0b86`). Investigação de 11 DEZ 2026.
Substitui e corrige `docs/SATELITE.md` (23 OUT 2026): três conclusões desse documento estão
erradas e este relatório mostra as medições que as derrubam.

**Regra deste documento:** tudo o que tem **[M]** foi pedido agora (HTTP, tipo, bytes, tempo) e o
exemplo está guardado; tudo o que tem **[E]** é estimativa ou leitura de documentação e está
marcado como tal. Não se integrou nada no produto: só se pediram *tiles* de teste.

---

## 1. Resposta curta

1. **A melhor imagem aberta de Portugal continental é a ortofoto de 25 cm da DGT de 2025**
   (`geo.dgterritorio.gov.pt/wms/ortos2025`), CC-BY 4.0, em Web Mercator, sem chave **[M]**.
2. **A OrtoSat 2023 (30 cm, satélite) continua a ser a alternativa** mas é 5× mais leve por tile
   (JPEG 16 KB vs PNG 133 KB) e cobre o país inteiro sem costuras de voo **[M]**.
3. **A ortofoto de 2021 que o relatório anterior dava como nacional é só do Norte** — Lisboa e
   Faro devolvem tile branco **[M]**. Para 25 cm no país todo: 2018 ou 2025.
4. **Madeira tem a melhor resolução do país (10 cm, 2023), mas a licença é não comercial**
   — proíbe uso comercial sem consentimento escrito **[M]**. Os Açores têm 40 cm de 2004/05
   (CC-BY) e uma ilha a 10 cm (Faial 2024, CC-BY-4.0) **[M]**.
5. **O licenciamento resolve-se a favor do uso:** a ortofoto DGT é **uso livre com atribuição**
   (CC-BY 4.0) e o CC-BY 4.0 **permite expressamente adaptar e usar comercialmente**. Servir cinza
   recortado em tiles é uma obra derivada permitida, com três obrigações (crédito, link da licença,
   indicar que houve alteração) **[M — texto citado na §4]**.
6. **PNOA não cobre Portugal** (tile devolve o *placeholder* sem dados) **[M]**, mas é a fonte certa
   para a fronteira e tem a melhor engenharia de serviço de todas as que se testaram (cache de 1 ano,
   CORS aberto) **[M]**.

---

## 2. Tabela mestra

Resolução indicada é o GSD nativo do produto. "Serve até z" é o zoom em que o serviço ainda devolve
imagem; o zoom útil (1:1) está na coluna seguinte.

| nome | cobertura | resolução | época | licença | acesso técnico | custo |
|---|---|---|---|---|---|---|
| **Ortofotos 25 cm DGT 2025** | Continente (todo) **[M]** | 0,25 m | mar–jul 2025, 4 lotes N→S **[M]** | **CC-BY 4.0** (dados.gov.pt) **[M]** | WMS 1.3.0, EPSG:3857, `geo.dgterritorio.gov.pt/wms/ortos2025`, camada `Ortos2025-RGB`; PNG; CORS `*`; serve até z21, 1:1 em z19 **[M]** | 0 |
| **Ortofotos 25 cm DGT 2018** | Continente (todo) **[M]** | 0,25 m | 2018 | **CC-BY** **[M]** | WMS 1.3.0 3857, `cartografia.dgterritorio.gov.pt/wms/ortos2018`, camada `Ortos2018-RGB`; **PNG 8-bit paleta**; serve até z20 **[M]** | 0 |
| **Ortofotos 25 cm DGT 2021** | **Só zona Norte** **[M]** | 0,25 m (GSD 0,30 m no anúncio do dataset) **[M]** | 2021 | **CC-BY** **[M]** | WMS 1.3.0 3857, `…/ortos2021/service`, camada `Ortos2021-RGB`; **só PNG** (JPEG rejeitado) **[M]** | 0 |
| **OrtoSat 30 cm DGT 2023** | Continente (todo) **[M]** | 0,30 m (Pleiades-Neo 3/4) | abr–out 2023 | **CC-BY 4.0** **[M]** | WMS 1.3.0 3857, `ortos.dgterritorio.gov.pt/wms/ortosat2023`, camadas `…-CorVerdadeira`/`…-FalsaCor`; **JPEG**; serve até z22 **[M]** | 0 |
| **Mosaico Sentinel-2 DGT (mensal)** | Continente **[M]** | 10 m | 12 mosaicos de 2025 (jan…dez) **[M]** | **CC-BY** **[M]** | **OGC API – Maps**: `ogcapi.dgterritorio.gov.pt/collections/IPSentinel2PT-dez-2025-RGB/map`; aceita `bbox`+`crs` EPSG:3857 **[M]** | 0 |
| **COS / COSc DGT** (ocupação do solo) | Continente | vetor (não é imagem) | COS 1995…2025; COSc anual 2018…2025 | **CC-BY** **[M]** | OGC API – Maps `…/collections/COSc2025/map` (RGBA) **[M]** | 0 |
| **CAOP 2025** (limites) | Continente | vetor | 2025 | **CC-BY** | OGC API `…/collections/admin` / `municipios` / `freguesias` | 0 |
| **Açores 40 cm (por ilha)** | São Miguel, Terceira, Faial, Pico, S. Jorge, Graciosa, Sta Maria, Corvo | 0,40 m | 2004–2008 | **CC-BY** (dados.gov.pt) **[M]** | WMS 1.3.0 **3857**, `wssig4.azores.gov.pt/geoserver/ortofoto_2004_smg/wms`, camada `ortofoto_2004_smg` **[M]** | 0 |
| **Açores Faial 10 cm 2024** | Faial | 0,10 m | 2024 | **CC-BY 4.0** **[M]** | WMS QGIS `ambiente.azores.gov.pt/qgisserver/fai/orto2024/...`; **sem EPSG:3857** (só 4326/5013/5015) **[M]** | 0 |
| **Madeira Ortos 2023** | Madeira, Porto Santo, Desertas, Selvagens | **0,10 m** | jun–nov 2023 **[M]** | **CC-BY só para uso NÃO comercial**; comercial exige consentimento escrito (CMS/DROTe) **[M]** | WMS 1.3.0 **3857**, `irig-sig.madeira.gov.pt/ows/pg/qwc_config/DIR_orto_mosaico`, camada `Ortos` **[M]** | 0 (NC) |
| **PNOA / IGN (ES)** | Espanha (inclui fronteira) | 25–50 cm | máxima actualidade, voos anuais | **CC-BY 4.0 SCNE** **[M]** | WMTS 1.0.0, `ign.es/wmts/pnoa-ma`, `OI.OrthoimageCoverage`, EPSG:3857 até z19; `Cache-Control: 1 ano`, CORS `*` **[M]** | 0 |
| **Sentinel-2 L2A (AWS Open Data)** | Mundo | 10 m | 2016 → hoje, revisita 5 dias | Copernicus: acesso **livre, completo e aberto** **[M]** | COG em S3 anónimo: `sentinel-cogs.s3.us-west-2.amazonaws.com/…/B04.tif` → **HTTP 206**, 10980×10980, 16-bit **[M]** | 0 (+ tráfego AWS) |
| **Sentinel-2 / Landsat-8 / Sentinel-1 (Planetary Computer)** | Mundo | 10 / 30 / 10 m | contínuo | dados abertos; SAS anónimo **[M]** | STAC `POST /api/stac/v1/search` + token `GET /api/sas/v1/token/<coleção>` **[M]** | 0 |
| **EOX s2cloudless (mosaicos anuais)** | Mundo | 10 m | 2016…2025 | 2016 **CC-BY**; **2021+ CC-BY-NC-SA 4.0** **[M]** | WMTS `tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/{z}/{y}/{x}.jpg`, até z18 **[M]** | 0 se NC; licença comercial à parte |
| **Landsat** | Mundo | 30 m | 1984 → hoje | **domínio público** (USGS) | `usgs-landsat` S3 é **Requester Pays** → **HTTP 403 anónimo** **[M]**; alternativa: EarthExplorer/STAC USGS ou Planetary Computer **[M]** | 0 (download USGS) / egress AWS |
| **ESA WorldCover** | Mundo | 10 m | 2020, 2021 | **CC-BY 4.0** | COG em S3 anónimo `esa-worldcover.s3.eu-central-1.amazonaws.com/…N39W009…tif` → **HTTP 206**, 36000×36000 **[M]** | 0 |
| **Municipal: Ferreira do Zêzere 2025** | 1 concelho | 0,25 m | 2025 | não declarada **[M]** | ArcGIS `geoportal.mediotejo.pt/.../Ortos_2025_DGT_FerreiraDoZezere/MapServer`; **só EPSG:3763** **[M]** | 0 |
| **Municipal: Lisboa / Porto** | concelho | 7,5 cm (Porto) / 10 cm | vários | Porto: "Condições de acesso e utilização dos dados sob consulta" = **restrito** **[M]** | **inacessível de forma automática**: `geodados.cm-lisboa.pt` → 403 Cloudflare; `mapas.cm-porto.pt` → 404 **[M]** | — |
| **ESRI World Imagery** | Mundo | 30 cm em núcleos urbanos | contínuo | **contrato Esri**; sem conta ArcGIS não há licença de uso **[E]** | `server.arcgisonline.com/…/World_Imagery/MapServer/tile/{z}/{y}/{x}` devolve **200 sem chave** **[M]** — mas serviço sem ToS para isto | pago (ArcGIS) |
| **Mapbox Raster Tiles** | Mundo | variável | contínuo | contrato Mapbox, token | XYZ com token | 750 k tiles/mês grátis; depois **0,25 USD/1 000** → 0,15 **[M, tabela pública]** |
| **Google Map Tiles API** | Mundo | variável | contínuo | contrato Google; proíbe misturar com mapas não-Google | JSON de sessão + chave; **quota padrão de 15 000 tiles 2D/dia por projeto** **[M]** | 100 k tiles/mês grátis; depois **0,60 USD/1 000** → 0,045 **[M, tabela pública]** |
| **Bing Maps** | — | — | — | — | **retirado**: contas Basic/Free terminaram a 30 JUN 2025; Enterprise até 30 JUN 2028 **[M]** | — |

---

## 3. Testes de acesso — o que se pediu e o que veio

Todos os pedidos abaixo são um tile de 256×256 sobre o **Porto (Sé, −8,6110 / 41,1428)**, exceto
onde indicado. Tempos = mediana de 3 pedidos seguidos, já com cache quente do lado do servidor.

| fonte | pedido | HTTP | tipo | bytes | tempo | z |
|---|---|---|---|---|---|---|
| Ortofotos DGT 2025 | WMS GetMap 3857 | 200 | `image/png` | **133 537** | **0,17 s** | 17 |
| Ortofotos DGT 2018 | WMS GetMap 3857 | 200 | `image/png` (paleta 8-bit) | 55 732 | 0,25 s | 18 |
| Ortofotos DGT 2021 | WMS GetMap 3857 | 200 | `image/png` (paleta 8-bit) | 51 413 | 0,14 s | 18 |
| Ortofotos DGT 2021, formato JPEG | `FORMAT=image/jpeg` | 200 | `text/xml` (**erro**) | 388 | — | — |
| OrtoSat 2023 | WMS GetMap 3857 | 200 | `image/jpeg` | **16 556** | 0,35 s | 18 |
| Mosaico Sentinel-2 DGT (dez 2025) | OGC API Maps | 200 | `image/png` | 62 639 | 0,40 s | 13 |
| Mosaico Sentinel-2 DGT (ago 2025) | OGC API Maps | 200 | `image/png` | 62 220 | 0,42 s | 13 |
| COSc 2025 (máscara) | OGC API Maps | 200 | `image/png` RGBA | 31 784 | **0,89 s** | 13 |
| Açores S. Miguel 40 cm | WMS GetMap 3857 | 200 | `image/png` | 154 556 | 0,22 s | 17 |
| Madeira Ortos 2023 | WMS GetMap 3857 | 200 | `image/png` | 102 543 | 0,23 s | 18 |
| PNOA (Vigo, ES) | WMTS GetTile z17 | 200 | `image/jpeg` | 19 427 | 0,09 s | 17 |
| **PNOA (Porto, PT)** | WMTS z17 | 200 | `image/jpeg` | 1 002 | 0,09 s | 17 — **sem dados** |
| EOX s2cloudless 2023 | WMTS z14 | 200 | `image/jpeg` | 17 049 | 0,35 s | 14 |
| Ferreira do Zêzere 2025 | ArcGIS `export` | 200 | `image/png` | 63 375 | 0,49 s | 1:2000 |
| ESRI World Imagery | XYZ z17 | 200 | `image/jpeg` | 23 369 | — | 17 |
| Sentinel-2 B04 COG | HTTP Range 0–128 KB | **206** | `image/tiff; profile=cloud-optimized` | 131 072 | — | — |
| WorldCover 2021 | HTTP Range 0–200 KB | **206** | `image/tiff` 36000×36000 | 200 001 | — | — |
| Landsat S3 (`usgs-landsat`) | listagem anónima | **403** | `application/xml` | 339 | — | Requester Pays |

### 3.1 Cobertura — três medições que corrigem o relatório anterior

- **DGT 2021 é só Norte.** Bragança devolve imagem (55 166 B, 249 cores); **Lisboa e Faro devolvem
  tile branco** (921 B, 1 cor) **[M]**. O dataset em dados.gov.pt chama-se, de facto, *"Ortofotos
  25 cm - **zona norte** de Portugal Continental - 2021"*.
- **DGT (todas as séries) não cobre ilhas.** OrtoSat 2023 e Ortos 2021 em Funchal e Ponta Delgada:
  667 B / 758 B, 1 cor = branco **[M]**. Ortos 2018 em Funchal: 103 B, 1 cor **[M]**.
- **PNOA não cobre Portugal.** O tile do Porto vem com 1 002 B e 7 cores — é o *placeholder* do
  IGN, não imagem **[M]**. Vigo e Badajoz vêm com imagem real (19 KB / 17 KB, ~30 k cores) **[M]**.

### 3.2 Limites de zoom (o que é real e o que é ampliação)

| fonte | serve até | 1:1 real | acima disso |
|---|---|---|---|
| Ortos 2021 (25 cm) | z19 | z18–19 | z20+ devolve **branco** |
| Ortos 2018 (25 cm) | z20 | z18–19 | ampliação |
| Ortos 2025 (25 cm) | z21 | z18–19 | ampliação |
| OrtoSat 2023 (30 cm) | z22 | z18–19 | ampliação |
| Sentinel-2 DGT (10 m) | — | z14 | z15+ interpolado |
| EOX s2cloudless (10 m) | z18 | z14 | z15+ interpolado |

**[M]** O teste de zoom da DGT 2021 deu 200 em z15…z19 e **branco em z20 e z21** (921 B, 1 cor).

### 3.3 Robustez do serviço da DGT (achado operacional)

**[M]** Numa rajada de ~14 pedidos em poucos segundos, o MapProxy da DGT passou a responder
**HTTP 500 `internal error`**; com 2 s de intervalo voltou a 200 em todos. Não há `Retry-After` nem
documentação de limite. Consequência prática: **não apontar a app diretamente ao WMS com rajadas**
— ou se põe cache à frente, ou se limita a concorrência no cliente.

**[M]** CORS está aberto (`Access-Control-Allow-Origin: *`) em `geo.dgterritorio.gov.pt`,
`ortos.dgterritorio.gov.pt` e `cartografia.dgterritorio.gov.pt` — dá para servir MapLibre no
browser sem proxy. **Mas** o serviço de 2025 (gunicorn) **não manda `Cache-Control`**: quem consome
tem de cachear por sua conta.

### 3.4 Amostras guardadas

Em `/tmp/opencode/sat/amostras/` (256×256, uma por fonte, com o mesmo enquadramento quando possível):
`dgt-ortos2025-porto.jpg`, `dgt-ortos2021-porto.png`, `dgt-ortos2018-porto.png`,
`dgt-ortosat2023-porto.jpg`, `dgt-sentinel2-dez2025-porto.png`, `dgt-cos2025-porto.png`,
`acores-saomiguel-40cm.png`, `madeira-ortos2023-funchal.png`, `pnoa-vigo-es.jpg`,
`eox-s2cloudless2023-porto.jpg`, `esri-worldimagery-porto.jpg`, `fzezere-ortos2025.png`.
No ramo ficam as duas comparações que interessam para a decisão:
`docs/relatorios/satelite-portugal/porto-cor.png` e `porto-cinza.png`.

---

## 4. Licenciamento — a dúvida, respondida com o texto

### 4.1 A ortofoto da DGT é de uso livre com atribuição?

**Sim.** Três fontes independentes, todas dizem o mesmo:

> *"A informação geográfica descarregada do Centro de Dados está sujeita a uma licença de utilização
> **CC-BY 4.0**, que permite a utilização livre e gratuita dos dados tendo apenas como obrigação a
> menção de que a entidade proprietária da informação é a Direção-Geral do Território."*
> — DGT, *Dados abertos* (`dgterritorio.gov.pt/dados-abertos`) **[M]**

> Licença do dataset *OrtoSat 30 cm – Portugal Continental – 2023*: **"Creative Commons Attribution
> 4.0 - CC BY 4.0"** — dados.gov.pt **[M]**

> Capacidades WMS: `<Fees>no conditions apply</Fees>` e
> `<AccessConstraints>None</AccessConstraints>` — `getCapabilities` de `ortos2025` e `ortosat2023` **[M]**

E os datasets das séries de ortofotos (1995, 2004-2006, 2007, 2010, 2012, 2015, **2018**, **2021**,
**2025**) estão todos marcados `cc-by` na API de dados.gov.pt **[M]**.

**A ressalva que existe** (e que é a origem da dúvida) está no *download*, não na visualização:

> *"Serviço de descarregamento – O serviço de descarregamento é apenas acessível a entidades da
> Administração Pública. (…) **A política de acesso a este conjunto de dados é objeto de restrições
> de disponibilização pública em virtude das condições contratuais.**"*
> — dados.gov.pt, OrtoSat 2023 **[M]**

Isto é: os **COG originais** (o mosaico Pleiades-Neo comprado à Airbus/Inforgeo por concurso) só são
entregues à Administração Pública. O **serviço de visualização WMS é explicitamente público** ("O
serviço de visualização é de acesso público através de um serviço WMS").

### 4.2 Podemos pré-processar (cinza, recortado em tiles) e servir nós?

**Sim, em CC-BY 4.0** — e o texto da licença é inequívoco:

> *"**Share** — copy and redistribute the material in any medium or format **for any purpose, even
> commercially**."*
> *"**Adapt** — remix, transform, and build upon the material **for any purpose, even commercially**."*
> — CC BY 4.0, deed **[M]**

Converter para cinza, cortar em tiles, recomprimir e servir é "adapt". As obrigações são três:

1. **Atribuição** — "© DGT" (e, na OrtoSat, também o produtor: "© Airbus / Inforgeo" conforme o
   `publisher` do dataset).
2. **Link para a licença** — `https://creativecommons.org/licenses/by/4.0/`.
3. **Indicar que houve alteração** — *"indicate if changes were made"*; basta "imagem convertida
   para tons de cinzento e recortada em tiles" no ecrã de créditos.

O CC-BY 4.0 também proíbe *"additional restrictions"* — ou seja, **não se pode pôr a imagem atrás de
um paywall que impeça a reutilização por terceiros**, mas pode-se vendê-la (o "Pro" da app é
compatível).

**Dois cuidados que não são licença, são contrato:**
- Não **redistribuir os COG originais** (é o que o contrato com a Airbus restringe). Servir tiles
  derivados do WMS público é outra coisa.
- Pedir confirmação escrita à DGT antes de publicar em escala — é uma frase, e protege-nos. O
  relatório anterior já tinha esta acção pendente; continua pendente.

### 4.3 As outras licenças, com o texto

| fonte | texto | efeito |
|---|---|---|
| **Madeira 2023** | *"A reprodução e cópia **para usos não comerciais** é autorizada nos termos de licença Creative Commons – Atribuição (CC-BY). **O uso comercial sem consentimento por escrito da CMS é proibido.**"* (DROTe) **[M]** | **NC**: serve para uso pessoal/investigação; numa app com Pro é preciso autorização |
| **Açores 40 cm** | licença `cc-by` no dados.gov.pt; descrição remete para HVD/Reg. 2023/138 **[M]** | uso livre com atribuição |
| **Açores Faial 2024** | *"Licença de utilização - **CC-BY-4.0**"* (metadados SNIG) **[M]** | uso livre com atribuição |
| **PNOA / IGN** | *"compatible con **CC-BY 4.0**"*; crédito *"CC-BY 4.0 scne.es"* **[M]** | uso livre com atribuição |
| **Sentinel / Copernicus** | *"users shall have a **free, full and open access** to Copernicus Sentinel Data and Service Information"* (Reg. (UE) 377/2014 + Reg. Delegado 1159/2013) **[M]** | uso livre, incl. comercial |
| **Landsat** | dados USGS em **domínio público** **[M]** | uso livre |
| **ESA WorldCover** | **CC-BY 4.0** **[M]** | uso livre com atribuição |
| **EOX s2cloudless 2023** | *"released under **Creative Commons Attribution-NonCommercial-ShareAlike 4.0** International License. **For commercial usage please see** https://cloudless.eox.at"* (abstract do GetCapabilities) **[M]** | **NC-SA**: só serve se a app for gratuita, e obriga a partilhar a obra derivada na mesma licença |
| **ESRI / Mapbox / Google** | contrato; sem conta ArcGIS não há licença, e as licenças proíbem cache/redistribuição fora do SDK **[E — não consegui obter texto oficial citável da Esri]** | custo + risco |

---

## 5. Qual converte melhor para preto e branco

Medição no **mesmo tile** de z17 (Porto, Sé), luminância `0,299R+0,587G+0,114B` **[M]**:

| fonte | brilho médio | desvio-padrão | nitidez (∇² média) | saturação média |
|---|---|---|---|---|
| OrtoSat 2023 (30 cm) | 105,9 | 40,0 | **51,4** | 0,279 |
| Ortos 2018 (25 cm) | 107,1 | 45,6 | 45,5 | 0,246 |
| Ortos 2021 (25 cm, Norte) | 132,9 | 46,8 | 40,1 | 0,159 |
| Ortos 2025 (25 cm) | 140,1 | 35,3 | 25,4 | 0,125 |

E os percentis de luminância (mostram se há clipping):

| fonte | p1 | p50 | p99 | % pixels < 8 | % > 247 |
|---|---|---|---|---|---|
| OrtoSat 2023 | 31 | 107 | 201 | 0,0 | 0,0 |
| Ortos 2018 | 10 | 108 | 225 | 0,3 | 0,0 |
| Ortos 2021 | 71 | 128 | 236 | 0,0 | 0,6 |
| Ortos 2025 | 66 | 142 | 225 | 0,0 | 0,0 |

**Leitura:**
- **Nenhuma** tem clipping significativo. Converter para cinza **não perde nada de irrecuperável**:
  os quatro histogramas ocupam gamas diferentes, e uma curva de níveis por fonte resolve.
  Isto responde direto à dúvida: *sim, o cinza converte bem* — não há "buracos" de cor.
- **OrtoSat 2023 é a mais "dramática"**: maior nitidez por pixel (51,4) e mais contraste local, mas
  é a mais escura (p50=107) e a água fica quase preta. Em cinza fica com ar de fotografia aérea
  antiga — bom ou mau conforme o gosto.
- **Ortofoto 2018 é a que dá o melhor meio-tom**: mais contraste que 2021 e 2025, sombras com
  detalhe, sem estourar os brancos.
- **Ortofoto 2021 tem os pretos mais abertos** (p1=71) — em cinza fica mais "leite" nas sombras.
- **Ortofoto 2025 é a mais suave/baixa** (nitidez 25,4, saturação 0,125): é a mais limpa e a mais
  recente, mas em cinza é a mais "chapada" das quatro — precisa de mais curva de contraste.
- **Saturação baixa não é defeito**: importa só para quem for usar a cor. Em cinza, quanto menor a
  saturação, menos "peso" tem a escolha dos canais.

Imagens no ramo: `porto-cor.png` (as quatro em cor) e `porto-cinza.png` (as quatro em cinza).

---

## 6. Melhor combinação para Portugal e custo de servir

### 6.1 Proposta de três níveis

| zoom | fonte | porquê |
|---|---|---|
| **z6–z14** | **Mosaico Sentinel-2 mensal da DGT** | 10 m, CC-BY, um pedido por tile, cobre o país todo; é a única coisa razoável abaixo de z14 |
| **z15–z19** | **Ortofotos DGT 2025** (Continente) | 25 cm, 2025, em Mercator; a melhor imagem aberta do país |
| **z15–z19, alternativa** | **OrtoSat 2023** | 30 cm, mosaico único sem costura de voo, **8× mais leve por tile** (16 KB JPEG vs 133 KB PNG) |
| **ilhas** | Madeira 2023 (10 cm, **NC**) e Açores 40 cm / Faial 10 cm | não há nada nacional para as ilhas; a Madeira tem a melhor resolução do país mas a licença pesa |
| **fronteira** | **PNOA** | CC-BY 4.0, Web Mercator, cache de 1 ano |
| **z20+** | nada — ampliar do z19 | acima do z19 não há detalhe novo em nenhuma fonte |

### 6.2 Custo de servir — números

**Servir direto do WMS da DGT: 0 € de licença.** O custo é o dos pedidos e o risco de rajada
(§3.3). Sem `Cache-Control` no serviço de 2025, a app tem de cachear localmente.

**Servir nós próprios (tiles pré-gerados em cinza) [E — contas minhas, com os bytes medidos]:**

| âmbito | tiles z11–z17 | a 18 KB/tile | a 25 KB/tile |
|---|---|---|---|
| Continente | 4 262 924 | **73 GB** | 102 GB |
| Madeira + Porto Santo | 140 387 | 2,4 GB | 3,3 GB |
| Açores (bbox dos 3 grupos, inclui muito mar) | 4 188 073 | 72 GB | 100 GB |

- Armazenamento em R2 a 0,015 USD/GB-mês: **~1,1 USD/mês por 73 GB**.
- Egress: 0 € se servido atrás do Cloudflare (R2 não cobra saída).
- **O que se mediu e o que se estima:** os 18–25 KB/tile são estimativa a partir dos 27,7 KB de um
  JPEG q90 de 256 px que reencodei da orto 2025 **[M]**; em WebP cinza desce provavelmente a
  12–18 KB **[E]**.
- **Alternativa sem pré-geração**: cache à medida (primeiro pedido vai ao WMS, os seguintes saem da
  cache). Para uma app pequena é o que faz sentido — não se pré-gera 73 GB para 200 utilizadores.

### 6.3 Uma sessão de utilizador, em bytes

Um ecrã de satélite são ~30 tiles. Com a ortofoto de 2025 em PNG: **~4 MB**. Com OrtoSat 2023 em
JPEG: **~0,5 MB**. Com Sentinel-2 (z13): ~1,9 MB. **[E — 30 × o tamanho medido]**

É o argumento mais forte a favor de reencodar para JPEG/WebP cinza antes de servir: **8× menos
tráfego** do que o PNG paletizado da DGT.

---

## 7. O que não serve, e porquê

| fonte | porquê não |
|---|---|
| **Ortofoto municipal de Lisboa** | `geodados.cm-lisboa.pt` responde **403 Cloudflare** ("Just a moment…") a qualquer pedido automático; `lisboaaberta.cm-lisboa.pt` também 403 **[M]**. Não há WMS público utilizável, e a licença de cada camada não está declarada num sítio legível por máquina |
| **Ortofoto municipal do Porto** | 7,5 cm (a mais fina do país), mas o SNIG diz *"Com restrições… Condições de acesso e utilização dos dados sob consulta"* e *"Other restrictions"* **[M]**; `mapas.cm-porto.pt` → **404** nos caminhos REST **[M]** |
| **Ferreira do Zêzere 2025** | funciona **[M]**, mas **só em EPSG:3763** — não entra no MapLibre sem reprojeção no servidor — e cobre 1 concelho de 450 |
| **Sentinel-2 "cru", cena a cena** | nuvens no inverno; em Portugal, de novembro a março, uma cena limpa é sorte. O mosaico mensal da DGT resolve isto por composição — ao preço de perder o instante exato |
| **PNOA em Portugal** | não cobre: o tile do Porto é o *placeholder* do IGN **[M]**. Serve só para a fronteira |
| **EOX s2cloudless 2021+** | **CC-BY-NC-SA**: incompatível com uma app que tenha parte paga, e o SA obrigaria a licenciar a nossa camada derivada na mesma licença **[M]** |
| **EOX s2cloudless 2016** | CC-BY e compatível, mas imagem de 2016 (10 anos) **[M]** |
| **Landsat via AWS** | `usgs-landsat` é Requester Pays → **403 anónimo** **[M]**; e 30 m é grosseiro para um mapa de rua (útil só a z12–z13) |
| **Landsat WELD no GIBS** | a camada `Landsat_WELD_…_Annual` do GIBS **termina em 2000** (dimensão temporal `1983/2000`) e o tile do Porto veio **preto** **[M]** |
| **Açores 40 cm** | 2004/2005 — 20 anos. Bom para "antes/depois", mau para mapa atual |
| **Açores Faial 2024 10 cm** | ótimo detalhe, mas **sem EPSG:3857** **[M]** e só uma ilha |
| **Madeira 2023 10 cm** | a melhor resolução do país, mas **CC-BY não comercial** **[M]** |
| **ESRI / Mapbox / Google** | tecnicamente acessíveis (o tile da ESRI vem **200 sem chave** **[M]**, o que é um sintoma e não uma autorização), mas o uso numa app própria exige contrato: Mapbox 0,25 USD/1 000 tiles depois de 750 k grátis, Google 0,60 USD/1 000 depois de 100 k **[M, tabelas públicas]**. O Google tem ainda **quota padrão de 15 000 tiles 2D por dia e por projeto** — 500 sessões de 30 tiles esgotam-na **[M]** — e proíbe misturar tiles com mapas que não sejam Google **[E]** |
| **Bing** | retirado: Basic/Free acabaram a 30 JUN 2025 **[M]** |

---

## 8. Recomendação

### Por qualidade de imagem (o que se vê)

1. **Ortofotos DGT 2025 (25 cm)** — a mais recente e a mais nítida do continente; cobre o país todo
   **[M]**. Em cinza precisa de uma curva de contraste (é a mais "chapada": desvio 35 contra 47 da
   2021).
2. **Madeira 2023 (10 cm)** — se a licença for resolvida, é a melhor imagem de Portugal, ponto.
   Sem acordo comercial, não entra.
3. **OrtoSat 2023 (30 cm)** — mosaico único, sem costuras, e o mais leve de servir (16 KB/tile).
   Em cinza é a de maior contraste local.

### Por risco legal (do mais seguro para o mais arriscado)

1. **CC-BY 4.0 explícito, com `Fees: no conditions apply`**: Ortofotos DGT 2018/2021/2025,
   OrtoSat 2023, PNOA. **Risco baixo.** Adaptação e uso comercial permitidos; só falta a
   confirmação escrita da DGT para dormir descansado.
2. **Dados abertos europeus**: Sentinel-2 (Copernicus), Landsat (domínio público), WorldCover
   (CC-BY 4.0). **Risco baixo**, e sem depender de um serviço nacional.
3. **CC-BY declarado mas produto regional**: Açores 40 cm e Faial 2024. **Risco baixo** — a
   proveniência (IFAP/DSCIG) está documentada e a licença está no dados.gov.pt.
4. **CC-BY não comercial**: Madeira 2023. **Risco médio-alto** — se a app tiver Pro, é preciso
   autorização da CMS/DROTe por escrito.
5. **CC-BY-NC-SA**: EOX 2021+. **Risco alto** — o SA contamina a nossa camada.
6. **Contrato**: ESRI, Mapbox, Google. **Risco contratual e custo variável.**

### A escolha, em uma linha

**Ortofotos DGT 2025 para o continente (z15–z19), mosaico Sentinel-2 mensal da DGT por baixo
(z6–z14), OrtoSat 2023 como alternativa leve, e Madeira/Açores só depois de resolver a licença da
Madeira.** Tudo CC-BY ou aberto, tudo em Web Mercator, custo de licença zero; o custo real é
reencodar para cinza/JPEG e pôr cache à frente do WMS.

---

## 9. Método, e o que ficou por testar

**Como se testou.** `curl` com `-w` a registar HTTP/tipo/bytes/tempo; `PIL` para confirmar que o tile
tinha conteúdo (nº de cores únicas e média) e não era um *placeholder*; mesma bbox Web Mercator
calculada à mão para todos; 2 s de intervalo nos serviços da DGT depois de se descobrir o 500 em
rajada. Scripts em `/tmp/opencode/sat/` (`probe.py`, `ztile.py`, `timeit.py`).

**Não testado / em aberto:**
- **Contagem real de tiles das ilhas**: a bbox dos Açores inclui muito oceano; os 4,19 M tiles são
  um limite superior, não o número de tiles com terra.
- **Texto oficial da Esri**: as páginas de termos devolveram 404 e não houve citação fiável; a
  linha da tabela está marcada **[E]**.
- **Velocidade sustentada da DGT** com muitos utilizadores em simultâneo: só se viu o 500 em
  rajada; não se sabe o limite real nem se há bloqueio por IP.
- **Licença dos COG de 2025 vs. contrato PRR**: o dataset diz CC-BY 4.0 e é HVD; o contrato com o
  fornecedor do voo não é público. A confirmação escrita da DGT continua a ser a peça que falta.
- **WMTS da DGT**: o de 2025 existe mas só em **PT-TM06 (EPSG:3763)** — inútil para Web Mercator,
  por isso o caminho prático é o WMS em 3857.
- **MDT/MDE**: há altimetria (curvas e cotas) e hipsometria no OGC API da DGT, e MDT de 2 m em
  concelhos isolados; **não há MDT nacional aberto testado** neste trabalho — fica para outra
  volta se o terreno 3D precisar dele.
