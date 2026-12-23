---
type: Prompt
title: "Prompt: ortofoto com escolha de data"
description: "Pedido que deu origem à ortofoto por data; já concretizado."
tags: [ortofoto, prompt]
status: deprecated
superseded_by: 12-ortofoto-datas.md
---

# Prompt — camada de ortofoto com escolha de data

Prompt pronto a colar num agente. Contexto de origem: `docs/09-fontes-e-autorizacoes.md` §4 e
`docs/10-imagem-aerea-dgt.md` (levantamento e medições).

---

Implementa no projeto **Águas Represadas** (`~/projetos/barragens`) uma **camada de ortofoto com
escolha de data**, para comparar a mesma albufeira em anos diferentes.

## Contexto do projeto (não inventar outro)
Site **100% estático** (GitHub Pages), **MapLibre GL JS**, mapa base OpenFreeMap, dados gerados por
um pipeline em Python e guardados em `data/`. Não há servidor, não há chaves de API, e a página tem
de continuar a abrir offline para os dados locais.

## As fontes (medidas a 11 dez 2026, todas CC-BY, sem chave, CORS aberto, EPSG:3857)

| série | data do voo | serviço WMS | camada | formato |
|---|---|---|---|---|
| 1995 | 1995 | `https://cartografia.dgterritorio.gov.pt/wms/ortos1995` | `Ortoimagens1995` | JPEG/PNG |
| 2007 | 2007 | `https://cartografia.dgterritorio.gov.pt/wms/ortos2007` | `Ortos2007-RGB` | JPEG/PNG |
| 2010 | 2010 | `https://cartografia.dgterritorio.gov.pt/wms/ortos2010` | `Ortos2010-RGB` | JPEG/PNG |
| 2015 | 2015 | `https://cartografia.dgterritorio.gov.pt/wms/ortos2015` | `Ortos2015-RGB` | JPEG/PNG |
| 2018 | 2018 | `https://cartografia.dgterritorio.gov.pt/wms/ortos2018` | `Ortos2018-RGB` | PNG 8-bit paleta |
| 2021 | 2021 · **só Norte** | `https://cartografia.dgterritorio.gov.pt/wms/ortos2021/service` | `Ortos2021-RGB` | **só PNG** (JPEG devolve erro XML) |
| 2023 | abr–out 2023 · 30 cm, mosaico único | `https://ortos.dgterritorio.gov.pt/wms/ortosat2023` | `Ortosat2023-CorVerdadeira` (confirmar o nome exato nas capacidades) | JPEG |
| 2025 | mar–jul 2025, 4 lotes N→S | `https://geo.dgterritorio.gov.pt/wms/ortos2025/service` | `Ortos2025-RGB` | JPEG/PNG |

Pedido de tile (MapLibre raster source):

```
<SERVIÇO>?service=WMS&version=1.3.0&request=GetMap&layers=<CAMADA>
&crs=EPSG:3857&bbox={bbox-epsg-3857}&width=256&height=256&format=<FORMATO>&styles=
```

Espanha (a app cobre os dois países): **PNOA**, CC-BY 4.0, WMTS
`https://www.ign.es/wmts/pnoa-ma` camada `OI.OrthoimageCoverage`, 25–50 cm, voos anuais, CORS `*`.
O PNOA **não cobre Portugal** — é só para o lado espanhol, e não deve ser pedido sobre Portugal.

Ilhas: nenhuma série da DGT as cobre. Açores 40 cm 2004–08
(`wssig4.azores.gov.pt/geoserver/ortofoto_2004_smg/wms`), Madeira 10 cm 2023 **não comercial** (não
usar sem consentimento). Fora do continente e de Espanha: mostrar mapa vetorial e dizê-lo, não
deixar a camada vazia em silêncio.

## O que construir

1. **Um `select` de datas** (não um slider de anos contínuos — as datas não são regulares): 1995,
   2007, 2010, 2015, 2018, 2021, 2023, 2025, com o ano à vista e a época no `title` («mar–jul
   2025»). A escolha fica em `localStorage` e no URL (`?orto=2025`) para poder partilhar.
2. **Trocar de série troca a fonte raster**, não empilha camadas. Uma `raster` por vez, por cima do
   mapa base e **por baixo** das camadas vetoriais de barragens e albufeiras.
3. **Opacidade** com controlo (0,3–1) e um botão «só ortofoto» (opacidade 1 e vetorial escondido),
   porque para ver a linha de água a 25 cm quer-se a imagem limpa.
4. **Modo comparação (P2, só se os testes de 1–3 estiverem verdes)**: duas camadas, duas datas, com
   divisor arrastável. É o que mostra o enchimento da albufeira. Se for feito, os dois anos têm de
   estar sempre visíveis no controlo.
5. **Cinza opcional** (interruptor, desligado por omissão): `raster-saturation: -1` com
   `raster-contrast` ligeiro. Não processar píxeis — o cinza é no render.
6. **Atribuição por série, sempre visível** quando a camada está ativa: `© DGT / Ortofotos <ano>`
   (e `© IGN España / PNOA` no lado espanhol). O CC-BY obriga a crédito e a indicar alteração — se o
   cinza estiver ligado, o texto diz «conversão para cinza».

## Regras técnicas que vêm das medições

- **256 px, não 512**: 512 dá 76–114 KB por tile contra 26–29 KB a 256, para o mesmo ecrã.
- `tileSize: 256`, `maxzoom: 19` (25 cm é nativo perto de z19; acima é ampliação). Para 1995/2007,
  confirmar a resolução real antes de fixar `maxzoom` — não assumir 25 cm.
- **Concorrência**: o WMS da DGT devolve **HTTP 500 em rajadas**. Limitar a **2–3 pedidos em voo**
  com recuo exponencial (1 s, 2 s, 4 s). Num site estático isso faz-se num **service worker** que
  encaminha os pedidos para o WMS com fila e repetição; sem service worker, aceitar o risco mas
  **nunca** mostrar um erro ao utilizador por um tile falhado.
- **Cache**: pode guardar-se (a licença permite), com TTL de 7–30 dias, no Cache Storage do service
  worker. Não guardar em `data/` nem no repositório.
- **Pedido de área**: os serviços aceitam `bbox` grandes, mas não abusar — 256 px por tile, um tile
  de cada vez, e nada de pré-descarregar países.
- **Tile vazio**: detetar resposta de cor única (branco) e marcar a zona como «sem cobertura nesta
  série», em vez de a mostrar como se fosse imagem.

## Compatibilidade e limites, a tratar na interface
- **2021 só cobre o Norte**: se o utilizador escolher 2021 com o mapa no Sul, avisar («esta série
  cobre só o Norte») em vez de deixar o ecrã branco. A mesma mensagem para ilhas.
- **2025 tem quatro épocas** (março no Minho, julho no Algarve). O seletor diz a época, e o modo
  comparação avisa que parte da diferença entre dois anos pode ser estação do ano, não água.
- **Fora de Portugal continental**: a camada DGT não deve pedir nada. Se houver vista em Espanha,
  PNOA; se for mar ou fora da Península, mapa vetorial.

## Critérios de aceitação (medir, não achar)
1. Em **Alqueva (38.19, −7.50)**, **Castelo de Bode (39.54, −8.31)** e **Foz Coa (41.03, −7.13)**,
   as oito séries devolvem imagem real (200, mais de 1 000 cores distintas) — exceto 2021 fora do
   Norte, que deve ser marcada como sem cobertura.
2. Captura da **mesma vista de Alqueva** em 1995, 2018 e 2025, em `docs/img/orto/`, para se ver o
   vale antes do enchimento.
3. Trocar de data **não** deixa tiles da série anterior no ecrã.
4. Vista com o mapa em **Madrid**: 200 do PNOA e **zero pedidos** à DGT (confirmar na aba de rede).
5. Uma vista com 30 tiles: dizer quantos KB e quanto tempo até a imagem estar completa.
6. Teste automático (se o projeto tiver testes) do mapa `ano → {serviço, camada, formato, época}`,
   para uma série nova ser uma linha de dados e não código espalhado.
7. `?orto=2018` abre já nessa série e a atribuição corresponde.

## O que NÃO fazer
- Não descarregar os COG da DGT (só entidades públicas) nem re-alojar tiles: usar o WMS em direto.
- Não apresentar duas séries misturadas como se fossem um mapa só.
- Não inventar resolução nem datas; o que não estiver confirmado, fica «por confirmar» no documento.
- Não pedir chave, não criar conta, não introduzir dependência de servidor.

## Entregável
As alterações no site, `docs/12-ortofoto-datas.md` (tabela ano → serviço/layer/formato/época, os
números medidos, o que ficou por confirmar) e as capturas em `docs/img/orto/`. Commit no repositório
do projeto.
