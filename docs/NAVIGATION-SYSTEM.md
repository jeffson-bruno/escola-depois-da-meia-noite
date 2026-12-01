# Sistema de Navegação e Algoritmo A* — A Escola Depois da Meia-Noite (IMP-03)

## 1. Visão Geral

`NavigationGrid` (`src/game/systems/navigation/NavigationGrid.ts`) e `findPath` (`src/game/systems/navigation/pathfinding.ts`) fornecem uma representação lógica navegável da escola derivada exatamente das mesmas definições de colisão utilizadas pelo jogador (`STATIC_COLLIDERS` e `DoorModel[]`), preparando a infraestrutura para a futura IA do Vigia (IMP-05).

## 2. Tamanho das Células e Dimensões da Grade

- **Tamanho da célula (`NAVIGATION_CELL_SIZE`):** `8 × 8 px`.
- **Justificativa técnica:** as aberturas reais de porta possuem `36–52 px` e os corredores entre fileiras de carteiras nas salas possuem `22–24 px`. Células de `8 px` preservam múltiplas células navegáveis dentro dos vãos mesmo após aplicar folga física da entidade, mantendo total de células enxuto e busca A* abaixo de poucos milissegundos.
- **Dimensões da grade (`1672 × 941 px`):** `209 colunas × 118 linhas = 24.662 células`.
- **Distribuição inicial (com portas padrão e folga do jogador `16 × 10 px`):** `8.222` células transitáveis e `16.440` células bloqueadas.

## 3. Conversão e Validação de Coordenadas

- `worldToGrid(x, y)`: rejeita coordenadas não finitas, negativas ou fora de `[0, 1672) × [0, 941)`, retornando `{ column, row }` ou `null`.
- `gridToWorld(column, row)`: valida índices inteiros dentro de `[0, 208] × [0, 117]` e retorna o centro da célula no mundo.
- `isWalkable(column, row)` e `isWorldWalkable(x, y)`: retornam `false` para posições fora dos limites ou bloqueadas.

## 4. Folga Física por Entidade (`EntityClearance`)

Em vez de testar apenas o ponto central da célula, `NavigationGrid.evaluateCellBlocked` expande o centro da célula pela dimensão física informada em `clearance` (`DEFAULT_PLAYER_CLEARANCE: 16 × 10 px`; `VIGIA_NAVIGATION_CLEARANCE: 20 × 14 px` preparado para a IMP-05) e verifica interseção contra limites do mapa, `STATIC_COLLIDERS` (`blocksMovement: true`) e portas com `isBlockingMovement() === true`. Frestas menores que a largura/altura da entidade são automaticamente marcadas como bloqueadas.

## 5. Atualização Dinâmica

Quando uma porta muda de estado na `SchoolScene` (`OPEN ↔ CLOSED`), `navigationGrid.updateDoorRegion(door.model)` recalcula exclusivamente a sub-região retangular ao redor da porta afetada (considerando a folga da entidade + 1 célula de margem), evitando reconstrução integral da grade por frame.

## 6. Algoritmo A* e Conectividade

- **Movimentação:** 8 direções com heurística octil (`1` ortogonal, `√2` diagonal) e fila de prioridade (`MinHeap`).
- **Prevenção de corte de quina:** movimentos diagonais `(dc, dr)` só são permitidos quando ambos os vizinhos ortogonais `(col + dc, row)` e `(col, row + dr)` também são transitáveis.
- **Conectividade validada via testes (`tests/navigation.test.ts`):**
  - `Sala 01` permanece isolada enquanto `classroom-01-door` está fechada e conecta-se aos corredores, `Biblioteca`, `Pátio Central` e `Área do Portão Principal` ao abrir a porta inicial.
  - `Laboratório`, `Sala Elétrica` e `Sala 02` conectam-se aos corredores quando suas portas comuns são abertas.
  - `Diretoria` (`office-door`) e o exterior além do portão (`main-gate`) permanecem inacessíveis enquanto trancados e tornam-se alcançáveis em simulação controlada de desbloqueio.
