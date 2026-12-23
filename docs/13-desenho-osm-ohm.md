---
type: Guia
title: "13 — Desenho para OSM e OpenHistoricalMap"
description: "Desenhar polígonos sobre a ortofoto, exportar e carregar no JOSM."
tags: [osm, openhistoricalmap, josm]
---

# 13 — Desenho de polígonos para OSM / OpenHistoricalMap

A aba **Desenho** permite traçar polígonos sobre o mapa (de preferência sobre a
ortofoto) e exportá-los num ficheiro `.osm` que se abre no **JOSM**, ou em
`.geojson` para continuar a editar. Não há upload direto: o site é estático e
não guarda credenciais OSM. O fluxo é **desenhar → exportar → validar no JOSM →
carregar com a tua conta**.

![Desenho de um polígono sobre a ortofoto de 1995](img/desenho/pc.jpg)

*Polígono traçado sobre a ortofoto de 1995, com “só ortofoto” ativo.*

---

## 1. Como desenhar (PC)

1. Escolhe a data da ortofoto na aba **Ortofoto**.
2. Liga **Só ortofoto** para esconder as camadas vetoriais atuais e ver apenas a
   imagem histórica. A camada de desenho continua visível.
3. Abre a aba **Desenho** e clica **Novo polígono**.
4. Clica no mapa para marcar os vértices. O primeiro ponto fica maior.
5. Fecha o polígono com **duplo clique**, **Enter**, ou clicando outra vez no
   primeiro vértice.
6. Preenche **Nome**, **Tipo**, datas e fonte. O desenho fica selecionado e
   podes arrastar os vértices brancos para corrigir a forma.
7. **Exportar .osm** (OSM/OHM) ou **Exportar .geojson**.

Atalhos:

| Tecla / gesto | Ação |
| --- | --- |
| Clique | Adicionar vértice |
| Duplo clique / Enter | Fechar o polígono |
| Clique no 1.º vértice | Fechar o polígono |
| Backspace / Delete | Remover o último vértice |
| Esc | Cancelar o desenho ou desselecionar |
| Arrastar vértice | Mover um canto |
| Arrastar interior | Mover o polígono inteiro |

Ao começar a desenhar, a **comparação A/B é desligada**: o desenho vive no mapa
principal e não no mapa secundário da comparação.

No telemóvel a aba **Desenho** funciona para consultar, importar e exportar;
marcar vértices por toque também funciona, mas o arrasto fino de vértices é
pensado para rato. O desenho é **desktop-first**.

---

## 2. Campos e tags

| Campo | Tag OSM/OHM | Notas |
| --- | --- | --- |
| Nome | `name` | Ex.: `Albufeira de Alqueva` |
| Tipo | `natural=water` + `water=reservoir` | Presets: albufeira, rio, zona húmida, floresta, sítio histórico, outro |
| Início | `start_date` | OHM; usa datas ISO (`1995`, `1995-06`, `1995-06-01`) |
| Fim | `end_date` | OHM; deixa vazio se ainda existe |
| Fonte | `source` | Por omissão: `Águas Represadas; ortofoto DGT <ano>` |
| Nota | `note` | Texto livre para dúvidas ou contexto |

O ficheiro exportado tem IDs **negativos**, como é normal em ficheiros `.osm`
para o JOSM; o servidor atribui os IDs definitivos no upload. O anel é sempre
fechado (o primeiro nó repete-se no fim da *way*).

O **Importar .geojson** aceita `Polygon` ou `FeatureCollection` e acrescenta os
polígonos à lista, para continuares um trabalho exportado antes.

---

## 3. Carregar no OpenStreetMap

1. Instala o [JOSM](https://josm.openstreetmap.de/) e abre o `.osm` com
   **Ficheiro → Abrir**.
2. Confirma que os polígonos e as tags estão corretos. Usa o validador
   (**Shift+V**) e corrige avisos.
3. Carrega com **Ctrl+Shift+U** e escreve um comentário de changeset claro,
   por exemplo: `Ortofoto DGT 1995: linha de água histórica em Alqueva`.
4. Confirma a licença e as regras de importação **antes** de carregar — ver §5.

Se o objetivo for uma importação em massa, o fluxo correto é a
[Import Guidelines](https://wiki.openstreetmap.org/wiki/Import/Guidelines):
discutir com a comunidade, documentar a fonte e obter autorização. Esta
ferramenta é para desenhos pontuais, não para despejar camadas inteiras.

---

## 4. Carregar no OpenHistoricalMap

O OHM usa a mesma API e o mesmo JOSM, mas com outro servidor e com datas:

1. Em JOSM: **Preferências → OSM Server**.
2. Desmarca **Use the default OSM server URL**.
3. Define **OSM Server URL** como
   `https://www.openhistoricalmap.org/api` (sem barra final).
4. **Validate** e escolhe **OAuth 2.0 → Authorize now**; autoriza no browser.
5. Abre o `.osm`, valida e carrega.

Tags úteis no OHM:

- `start_date` / `end_date` para o período em que a albufeira, aldeia ou
  floresta existiu;
- `source` com a série de ortofoto usada;
- para elementos históricos, o preset **Sítio histórico** usa
  `historic=archaeological_site` — ajusta para o valor correto da wiki do OHM
  se for outro tipo de sítio.

Os dados do OHM são dedicados ao **domínio público (CC0)**. A imagem de origem
continua a exigir atribuição: mantém a fonte no tag `source` e no comentário do
changeset.

---

## 5. Licenças e regras (importante)

- A ortofoto da DGT é **CC-BY 4.0** (ver
  [`10-imagem-aerea-dgt.md`](10-imagem-aerea-dgt.md)). Isso permite usar e
  adaptar com atribuição, mas **não garante** que o OSM aceite geometria
  traçada sobre ela.
- O OSM exige **permissão explícita** para usar material CC-BY 4.0 no seu
  licenciamento ODbL; o tema já foi discutido pela comunidade e pela OSMF
  ([blog OSMF](https://blog.openstreetmap.org/2017/03/17/use-of-cc-by-data/)).
  **Por confirmar:** se a DGT já deu essa autorização para *tracing*. Sem
  confirmação, usa o desenho para OHM ou pede autorização.
- No OHM, a base de dados é CC0, mas a atribuição da imagem deve ser mantida.
- Não carregues limites administrativos, estradas ou camadas inteiras a partir
  desta ferramenta sem seguir as regras de importação de cada projeto.

---

## 6. Limitações

- **Sem upload direto** (nem OAuth): o site é estático e não guarda tokens.
- **Só polígonos simples**: sem buracos, multipolígonos, relações ou
  simplificação geométrica.
- Os desenhos ficam no **`localStorage` do browser** (`ar-draw`), não numa
  conta; limpar os dados do site apaga-os. Exporta com frequência.
- A edição fina de vértices é desktop-first; em telemóvel o toque funciona para
  marcar pontos, mas não está otimizado.
- A área mostrada é uma aproximação esférica (a mesma fórmula usada pelo OSM),
  não um cálculo geodésico de precisão cadastral.

---

## 7. Ficheiros

- `js/draw.js` — desenho, edição, persistência e exportação.
- `index.html` / `css/style.css` — aba, formulário, lista e aviso no mapa.
- `js/main.js` / `js/panel.js` — integração com o mapa e as abas.
- `js/ortho.js` — `orthoYear()` e `stopCompare()` usados pelo desenho.
- `tests/draw.test.mjs` — área, anel fechado, tags, XML e GeoJSON.
