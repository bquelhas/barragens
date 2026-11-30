# 09 — Fontes externas, SIPA e autorizações

## 1. Estado das fontes

| Fonte | Estado | Onde aparece |
| --- | --- | --- |
| OpenStreetMap | Integrado | Mapa e fichas |
| Notion | Integrado | Ficha e filtro “Só com página Notion” |
| SNIRH/APA | Removido a pedido | — |
| NASA POWER (MERRA-2) | Removido a pedido | — |
| CNPGB/APA | Removido a pedido | — |
| DGEG | Integrado | Camada “Centrais licenciadas (DGEG)” |
| Arquitectura Aqui | Integrado | Ficha + camada “Arquitectura Aqui” |
| JRC Global Surface Water | Não usado | — |
| SIPA / DGPC | Integrado (via espelho XYZ BIM) | Ficha + camada “Património (SIPA)” |
| ICNF / DGT / Copernicus | Não implementado | — |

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
