# 09 — Fontes externas, SIPA e autorizações

## 1. Estado das fontes

| Fonte | Estado | Onde aparece |
| --- | --- | --- |
| OpenStreetMap | Integrado | Mapa e fichas |
| Notion | Integrado | Ficha e filtro “Só com página Notion” |
| SNIRH/APA | Integrado | Série histórica na ficha |
| NASA POWER (MERRA-2) | Integrado | Precipitação anual na ficha |
| CNPGB/APA | Integrado (match por nome/coordenada) | Ficha técnica e link |
| DGEG | Integrado | Camada “Centrais licenciadas (DGEG)” |
| Arquitectura Aqui | Integrado | Ficha + camada “Arquitectura Aqui” |
| JRC Global Surface Water | Apenas link externo | Ficha |
| SIPA | **Planeado** | Ainda não implementado |
| ICNF / DGT / Copernicus | Não implementado | — |

## 2. Uso pessoal e autorizações

**Este projeto é, para já, de uso pessoal.** Os dados de várias fontes são
obtidos por scraping/CSV/API pública e não devem ser republicados sem revisão.

Se o site algum dia for tornado público (GitHub Pages, servidor, etc.):

1. **Pedir autorização** aos responsáveis das fontes que não tenham licença
   aberta explícita para reutilização — em especial **CNPGB/APA**,
   **Arquitectura Aqui**, **SIPA/DGPC**, **DGEG** e **SNIRH/APA**.
2. Confirmar os **termos de utilização** e a política de citação de cada fonte.
3. Não redistribuir **imagens** sem licença; usar link para a página original
   ou obter autorização.
4. Manter a atribuição visível (© autores/fonte) e indicar a data de extração.
5. Para o **Arquitectura Aqui** e o **SIPA**, pedir autorização específica para
   usar descrições e imagens; o link é sempre seguro, a cópia não.
6. Para **SNIRH/APA**, confirmar se a republicação dos CSVs derivados é
   permitida; para uso pessoal, mantém-se local.

Regra prática: **em caso de dúvida, linkar em vez de copiar**.

## 3. Plano SIPA

### Âmbito (Fase 0)

O piloto cobre **todas as barragens com página no Notion** — 50 registos.
A lista está em `data/sipa_scope.json` (gerada por
`scripts/build_sipa_scope.py`) e inclui `dam_id`, título Notion, nome OSM,
albufeira, rio e coordenadas.

### Fase 1 — Recolha

- `scripts/fetch_sipa.py` lê `data/sipa_scope.json`.
- Pesquisa SIPA por:
  - nome da barragem/albufeira;
  - concelho/distrito;
  - termos “barragem”, “aproveitamento hidroelétrico”, “bairro”, “casa de guarda”,
    “escola”, “posto”, “centro social”, “pousada”.
- Guarda `data/sipa.json` com:
  `id`, `name`, `category`, `protection`, `date`, `authors`, `municipality`,
  `address`, `url`, `image`, `description`, `lat`, `lon`, `dam_id`,
  `confianca` (`confirmado`/`provavel`/`por_verificar`).
- Cache local e pausa entre pedidos.

### Fase 2 — Validação e ligação

- `scripts/sipa_overrides.json` para casos ambíguos.
- Ligação por nome + concelho + coordenadas; se não houver coordenadas, marcar
  `por_verificar` e não inventar.
- Revisão manual de todos os registos do piloto.

### Fase 3 — Interface

- Secção “Património (SIPA)” na ficha, com categoria, proteção, data, autoria
  e link.
- Camada opcional “Património SIPA” no mapa, com pontos dos registos revistos.
- Filtro por concelho/barragem.

### Fase 4 — Validação

- `validate_data.py` verifica links, duplicados, coordenadas e campos mínimos.
- Relatório de quantos registos ficaram sem ligação.

### Exemplos encontrados na pesquisa pública

- **Pousada de Miranda do Douro** — SIPA 17467, “série Barragens”.
- **Santuário do Salvador do Mundo** — SIPA 13335, acima do antigo cachão da
  Valeira.
- **Barragem Romana da Abobeleira** — SIPA 5835.

### Riscos

- O site antigo do SIPA (`monumentos.gov.pt`) é frágil, não tem API pública e
  alguns pedidos automáticos são bloqueados/redirecionados.
- O portal atual do Património Cultural devolve **403** a pedidos automáticos.
- Muitos registos são património regional, não necessariamente ligado à
  barragem; a curadoria é obrigatória.
- Imagens e textos podem ter direitos de autor.

### Recomendação

Começar pelo **piloto das 50 barragens do Notion**, mas com revisão manual e
20–40 registos iniciais. Se houver acesso a um **export/backoffice do SIPA**,
importar CSV/JSON diretamente é muito mais fiável do que scraping.
