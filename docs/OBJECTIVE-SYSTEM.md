# Sistema de Objetivos, Energia e Vitória — A Escola Depois da Meia-Noite (IMP-04)

## 1. Objetivos Principais (`src/game/config/objectiveConfig.ts`)

| ID | Título | Dependências Reais | Gatilho de Conclusão |
|---|---|---|---|
| `OBJ-01` | Encontrar a lanterna | `[]` | `ITEM_COLLECTED` (`flashlight`) |
| `OBJ-02` | Encontrar a chave da diretoria | `[]` | `ITEM_COLLECTED` (`office_key`) |
| `OBJ-03` | Desbloquear a diretoria | `['OBJ-02']` | `DOOR_UNLOCKED` (`office-door`) |
| `OBJ-04` | Encontrar a chave do portão | `['OBJ-03']` | `ITEM_COLLECTED` (`gate_key`) |
| `OBJ-05` | Encontrar o fusível | `[]` | `ITEM_COLLECTED` (`fuse`) |
| `OBJ-06` | Restabelecer a energia | `['OBJ-05']` | `POWER_RESTORED` |
| `OBJ-07` | Desbloquear o portão | `['OBJ-04', 'OBJ-06']` | `DOOR_UNLOCKED` (`main-gate`) |
| `OBJ-08` | Escapar da escola | `['OBJ-07']` | `EXIT_REACHED` |

## 2. Idempotência, Eventos e Progressão Alternativa (`ObjectiveSystem.ts`)

- **Estados:** `'PENDING' | 'ACTIVE' | 'COMPLETED'`.
- **Idempotência:** eventos repetidos (ex.: `ITEM_COLLECTED` múltiplo ou reemissões) nunca concluem o mesmo objetivo duas vezes.
- **Progressão não-linear:** `OBJ-01`, `OBJ-02` e `OBJ-05` possuem dependências vazias (`[]`). O jogador pode coletar o `fuse` no Laboratório e até restabelecer a energia (`OBJ-06`) **antes** de pegar a `office_key` na Biblioteca ou abrir a Diretoria (`OBJ-03`), sem travamentos ou perda de estado.
- **Objetivo recomendado no HUD:** `ObjectiveSystem.getRecommendedObjective()` prioriza o primeiro objetivo `ACTIVE` (com dependências reais satisfeitas) na ordem narrativa, exibindo o progresso total (`X/8`).

## 3. Energia Elétrica (`PowerSystem.ts` + `ElectricalPanel.ts`)

- **Quadro elétrico:** `electrical-panel` na Sala Elétrica (`x: 1378, y: 140, width: 52, height: 100`).
- **Sem fusível:** mantém `OFF` e informa `"O quadro elétrico está danificado. Está faltando um fusível."`.
- **Com fusível:** valida alcance, linha de visão e estado `OFF`; consome exatamente `1` fusível; muda para `RESTORED`; dispara transição luminosa suave (`1200 ms`) de `0.90` para `0.50` mantendo clima noturno; marca `OBJ-06` e emite `POWER_RESTORED`. Tentativas subsequentes são idempotentes e não consomem itens.

## 4. Portão Principal e Vitória (`GameSessionManager.ts` + `VictoryScreen.tsx`)

- **Portão (`main-gate`):** inicia `LOCKED`. Requer obrigatoriamente `hasGateKey && powerState === 'RESTORED'` para destrancar e abrir, liberando colisão, navegação e passagem de luz.
- **Região de saída (`EXIT_ZONE_CONFIG`):** `x: 724, y: 896, width: 226, height: 45`, após o portão principal (`y: 856..888`).
- **Vitória (`checkAndTriggerVictory`):** exige portão desbloqueado, portão aberto (`OPEN`), energia `RESTORED`, chave validada, jogador não escondido, fase `'PLAYING'` e sobreposição física com `EXIT_ZONE_CONFIG`.
- **Encerramento:** interrompe cronômetro, movimentação, bateria e stamina; conclui `OBJ-08`; muda fase para `'VICTORY'`; emite `VICTORY_ACHIEVED` uma única vez e aciona `DarkLiquidTransition` para `VictoryScreen` (exibindo personagem, tempo final e objetivos concluídos, **sem ranking**).
