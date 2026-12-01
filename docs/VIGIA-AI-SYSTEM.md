# Sistema de Inteligência Artificial do Vigia — A Escola Depois da Meia-Noite (IMP-05)

## 1. Arquitetura

A inteligência artificial do **Vigia** foi implementada de forma modular e desacoplada do React, separando configuração, modelo puro testável (Node/Vitest) e entidade física Phaser 3:

```text
src/game/
├── config/
│   ├── gameBalance.ts                  # Parâmetros centralizados (GAME_BALANCE.vigia)
│   └── vigiaConfig.ts                  # Entidade, animações, spawn (1316, 340), 10 waypoints e perfis N1/N2/N3
├── entities/
│   └── Vigia.ts                        # Sprite Phaser 80x80 (scale 0.70), collider dos pés e animações 4 direções
├── systems/vigia/
│   ├── vigiaTypes.ts                   # Contratos Tipados (FSM, estímulos, percepção, diagnóstico F7)
│   ├── VigiaStateMachine.ts            # Máquina de Estados Finita (CAPTURE irreversível na partida)
│   ├── VigiaAggressionSystem.ts        # Progressão monotônica Nível 1 -> Nível 2 -> Nível 3
│   ├── VigiaPerceptionSystem.ts        # Percepção 10 Hz (visual, auditiva e cone geométrico da lanterna)
│   ├── VigiaNavigationSystem.ts        # Navegação A* reutilizando NavigationGrid + findPath
│   └── VigiaController.ts              # Orquestrador comportamental, proteção inicial, esconderijos e captura
└── screens/GameOver/
    └── GameOverScreen.tsx              # Tela oficial de derrota integrada à transição líquida
```

## 2. Responsabilidades

- **`Vigia.ts` (Entidade Phaser):** renderiza `vigia-spritesheet.png` (`320×320`, grade `4×4` de `80×80`, `scale = 0.70`, altura aparente `~49,7 px > ~34 px` dos estudantes), configura hitbox dos pés (`28×20` em escala local -> `19,6×14,0 px` no mundo, `offset (26, 57)`, `colliderCenterOffsetY = +18,9 px`), executa animações direcionais (`down`, `up`, `left`, `right`) para `IDLE`, `PATROL` (`6 fps`), `INVESTIGATE` (`8 fps`) e `CHASE` (`11 fps`), sincroniza profundidade (`9.8 / 10.2`, abaixo de marquises `depth 16` e escuridão `depth 40`) e **não** adiciona aura luminosa artificial ao redor do inimigo.
- **`VigiaStateMachine.ts`:** controla transições válidas entre estados e impede reversão após `CAPTURE` até `reset()`.
- **`VigiaPerceptionSystem.ts`:** avalia percepção a `10 Hz` (`100 ms`), acumulando estímulos sonoros discretos entre ticks sem depender da taxa de FPS.
- **`VigiaNavigationSystem.ts`:** reutiliza `NavigationGrid` + `findPath` (A*) com `VIGIA_NAVIGATION_CLEARANCE` (`20×14`), controle de recálculo (`360 ms`), fallback para quinas/destinos fora da grade e abertura exclusiva de portas comuns destrancadas.
- **`VigiaAggressionSystem.ts`:** ajusta dinamicamente perfil de velocidade, alcance visual, sensibilidade auditiva e tempo de busca conforme objetivos concluídos e estado da energia.
- **`VigiaController.ts`:** une FSM, percepção, navegação, proteção inicial (`10 s`), cenários de esconderijo (`A/B/C`) e verificação de captura.
- **`SchoolScene.ts` & `GameSessionManager.ts`:** integram colisões Arcade Physics, estímulos sonoros discretos, `getVigiaQuerySnapshot()`, pausa, vitória/derrota determinística e reinício seguro.

## 3. Estados e Transições da FSM

Estados oficiais: `'PATROL' | 'INVESTIGATE' | 'CHASE' | 'SEARCH' | 'CAPTURE'`.

| Origem | Destino | Gatilho Principal |
|---|---|---|
| `PATROL` | `INVESTIGATE` | Estímulo sonoro discreto alcançável, restauração global da energia ou percepção geométrica da lanterna |
| `PATROL` | `CHASE` | Confirmação visual direta do jogador (`280 ms` acumulados) ou observação de entrada em esconderijo |
| `INVESTIGATE` | `CHASE` | Confirmação visual direta ou entrada em esconderijo observada durante investigação |
| `INVESTIGATE` | `PATROL` | Chegada ao local do estímulo e espera de `2,5 s` sem confirmar presença do jogador |
| `CHASE` | `SEARCH` | Perda de linha de visão após alcançar a última posição conhecida (ou jogador oculto sem observação) |
| `SEARCH` | `CHASE` | Reaquisição visual válida durante a busca ou entrada em esconderijo observada |
| `SEARCH` | `INVESTIGATE` | Novo estímulo sonoro ou luminoso válido durante busca sem contato visual |
| `SEARCH` | `PATROL` | Expiração do tempo de busca (`5 s` N1 / `6 s` N2 / `7,5 s` N3) sem localizar o jogador |
| Qualquer ativo | `CAPTURE` | Condições físicas e geométricas válidas de captura satisfeitas (estado **terminal irreversível** na partida) |

## 4. Regras de Percepção (`10 Hz`, sem Onisciência e sem Leitura de GPU)

1. **Percepção Visual:**
   - Alcance base `180 px` (`195 px` N2, `205 px` N3), campo de visão total `100°` (`±50°` ao redor da direção central, preservando a última orientação válida quando parado).
   - O raycast (`hasClearLineOfSight`) só dispara quando o jogador está visível (`!isHidden`), dentro do alcance e dentro do cone FOV; paredes, limites e portas `CLOSED`/`LOCKED` bloqueiam imediatamente a linha de visão; portas `OPEN` liberam a visão pelo vão.
   - Janela de confirmação visual (`280 ms` base, acelerada a curta distância `<= 72 px` ou com lanterna acesa) evita perseguições instantâneas por contato tangencial de 1 frame.
2. **Percepção Auditiva Discreta:**
   - Gerada em buffer por intervalos pelo `GameSessionManager` (nunca a cada frame):
     - Caminhada: `45 px` a cada `650 ms` durante deslocamento real.
     - Corrida: `180 px` a cada `420 ms` (mais evento imediato ao iniciar sprint).
     - Interação com porta: `100 px` (abrir/fechar/destrancar).
     - Restauração da energia (`POWER_RESTORED`): estímulo especial global apontando para a Sala Elétrica `(1472, 212)`.
   - Quando há parede ou porta fechada bloqueando a linha direta do som até o Vigia, aplica atenuação `wallAttenuationFactor = 0.55` ao alcance efetivo. Indica apenas a origem do ruído, nunca rastreia o jogador continuamente.
3. **Percepção Luminosa (Lanterna):**
   - `evaluateFlashlightBeamPerception` consome o vetor corrigido por `BUG-IMP04-002` (`flashlight.angle` + `flashlightBeamOrigin`) apenas quando `collected && enabled && battery > 0 && !isHidden`.
   - Utiliza exclusivamente `computeDirectionalBeamRays` e `hasClearLineOfSight` (zero `readPixels` da GPU): detecta feixe incidindo sobre o Vigia ou região iluminada visível em seu FOV, iniciando `INVESTIGATE` na origem da lanterna (nunca atravessando paredes e nunca causando dano/paralisia ao Vigia).

## 5. Navegação A* (`VigiaNavigationSystem.ts`)

- Reutiliza `NavigationGrid` + `findPath` (A* de 8 direções com proibição de corte diagonal em quinas).
- Mantém duas malhas sincronizadas para `VIGIA_NAVIGATION_CLEARANCE (20×14 px)`:
  - `strictGrid`: bloqueia todas as portas não abertas (usada para checar linha reta direta `hasClearDirectPath` e priorizar rotas já abertas).
  - `doorAwareGrid`: permite planejar através de portas comuns destrancadas (`CLOSED` + `isUnlocked()`), mantendo portas `LOCKED` (`office-door`, `main-gate`) estritamente bloqueadas.
- Recalcula rotas no máximo a cada `360 ms` (`pathRecalcIntervalMs`), antecipando apenas em mudança de porta, bloqueio da rota ou travamento em quina (`stuckElapsedMs >= 550 ms`).
- Trata destinos fora da grade ou bloqueados por paredes via `findNearestWalkablePoint` ou fallback seguro (`arrived / unreachable` -> retoma patrulha sem atravessar paredes nem desabilitar colisões).
- **Spawn inicial:** `(1316, 340)` no Corredor Norte-Leste (`> 750 px` distante da Sala 01), com `10` waypoints validados cobrindo Corredores Norte/Leste/Oeste, Pátio Central e área interna do Portão.

## 6. Regras de Portas

- **Porta aberta (`OPEN`):** passagem e visão livres.
- **Porta comum fechada e destrancada (`CLOSED`, `isUnlocked()`):** ao se aproximar a `<= 34 px` durante a rota planejada, o Vigia aciona `door.interact(vigiaBody, false)` para abrir a porta e atualiza `navigationGrid` + `vigiaNavigation` + geometria de oclusão.
- **Porta trancada (`LOCKED` — Diretoria e Portão Principal):** passagem estritamente bloqueada; o Vigia **não** coleta chaves, **não** consome chaves, **não** destranca a Diretoria ou o Portão Principal, **não** restaura energia e **não** fecha portas abertas.

## 7. Regras de Esconderijos (`HidingSystem`)

- **Cenário A — Entrada sem observação:** se o jogador entra no esconderijo sem linha de visão/cone válido do Vigia, `observedHidingSpot` permanece `null`; o jogador continua oculto e o Vigia não recebe localização mágica (investiga últimos estímulos/região e retorna à patrulha).
- **Cenário B — Entrada observada:** se o jogador se esconde dentro do campo de visão sem oclusão (ou logo após contato visual direto em `CHASE` `<= 1000 ms`), o Vigia registra `observedHidingSpot`, navega até `spot.exitX/Y`, olha para o armário/esconderijo e aguarda `hidingInspectionDurationMs = 900 ms` antes de confirmar `CAPTURE` (evitando derrota instantânea no frame da tecla `H`).
- **Cenário C — Saída do esconderijo:** ao sair antes da inspeção terminar, `observedHidingSpot` é limpo, o inventário e a bateria são preservados e as regras normais de visão/audição voltam a valer.

## 8. Progressão de Agressividade (`VigiaAggressionSystem`)

Progressão estritamente monotônica dentro da mesma partida (`1 -> 2 -> 3`, nunca regride e nunca emite incrementos duplicados):

| Nível | Nome | Gatilho Exato | Efeitos |
|---|---|---|---|
| **1** | Patrulhamento inicial | Início da partida | Patrulha `75 px/s`, Invest. `100 px/s`, Perseg. `150 px/s`, Visão `180 px`, Busca `5 s`, Audição `1.0×` |
| **2** | Alerta | Primeiro objetivo relevante concluído (`OBJ-03` Diretoria, `OBJ-04` Chave do Portão ou `OBJ-05` Fusível) | Patrulha `88 px/s`, Invest. `112 px/s`, Perseg. `150 px/s`, Visão `195 px`, Busca `6 s`, Audição `1.1×`, Confirmação `1.15×` |
| **3** | Perseguição final | Energia restaurada (`POWER_RESTORED` / `OBJ-06`) | Patrulha `98 px/s`, Invest. `122 px/s`, Perseg. `175 px/s`, Visão `205 px`, Busca `7,5 s`, Audição `1.2×`, Confirmação `1.35×` |

## 9. Balanceamento Comparado ao Jogador

Comparação direta com `GAME_BALANCE.player` (`walk = 120 px/s`, `run = 190 px/s`, stamina `100`, consumo `16/s`, recuperação `20/s`):
- Em caminhada (`120 px/s`), um jogador sem usar corrida é alcançado pelo Vigia em perseguição tanto no Nível 1 (`150 px/s`, vantagem `+30 px/s`) quanto no Nível 3 (`175 px/s`, vantagem `+55 px/s`).
- Em corrida (`190 px/s`), o jogador ainda é mais rápido que o Vigia no Nível 1 (`+40 px/s`) e no Nível 3 (`+15 px/s`), garantindo que gerenciar stamina, contornar obstáculos e usar esconderijos fora de visão permita escapar e preserve partidas de 3 a 5 minutos.
- Todos os valores estão centralizados em `src/game/config/gameBalance.ts` e `src/game/config/vigiaConfig.ts` (sem alteração necessária nos valores sugeridos na referência do projeto).

## 10. Captura, Integração com Sessão e Desempate Vitória vs Derrota

- Condições obrigatórias para `CAPTURE`: `phase === 'PLAYING'`, `!isPaused`, `spawnProtectionRemainingMs <= 0`, distância física válida (`<= 22 px`), `hasClearLineOfSight` sem parede/porta fechada bloqueando e estado de ocultação compatível (não escondido ou esconderijo observado após `900 ms`).
- **`GameSessionManager` (`triggerCapture` vs `checkAndTriggerVictory`):** ambos verificam a trava booleana única `terminalEmitted` e `phase === 'PLAYING'`. No `SchoolScene.update()`, `sessionManager.step(...)` executa antes do `vigiaController.step(...)`; portanto, se o jogador cruzar `EXIT_ZONE_CONFIG` com o portão aberto no mesmo ciclo, `VICTORY` trava `terminalEmitted = true` e qualquer captura subsequente no mesmo frame ou após é rejeitada deterministicamente. Caso contrário, `triggerCapture` trava `terminalEmitted = true`, define `phase = 'GAME_OVER'`, desliga lanterna, zera buffer de ruídos e emite `PLAYER_CAPTURED` + `GAME_OVER` uma única vez.

## 11. Ciclo de Vida, Reinício e Compatibilidade com React StrictMode

- Em `GameOverScreen.tsx` (`game-over-background.png`), **"Tentar Novamente"** dispara `startGameWithTransition` incrementando `sessionKey` (remontagem limpa do `PhaserHost` e destruição do `Phaser.Game` anterior via `cleanupScene()` + `game.destroy(true)`), enquanto `SchoolScene.restartSession()` também restaura integralmente jogador, Vigia em `(1316, 340)`, `vigiaController.reset()`, `sessionManager.reset(true)`, portas, itens, energia, lanterna e iluminação.
- Compatível com **React StrictMode**: `PhaserHost` garante instância única por montagem e remoção de listeners de janela (`blur`, `pointermove`, `pointerdown`), documento (`visibilitychange`) e cena (`POST_UPDATE`).
- Durante pausa (`manual`, `inventory`, `note`, `transition`), `VigiaController.step` retorna velocidade zero e não decrementa `spawnProtectionRemainingMs`, `searchRemainingMs` nem avança `perception` ou A*, preservando delta limitado (`<= 100 ms`) contra saltos ao retomar.

## 12. Diagnóstico em Desenvolvimento (`F7`)

Disponível exclusivamente quando `import.meta.env.DEV === true` (através da tecla **`F7`**, coexistindo com `F2`, `F3`, `F4` e `F6`):
- Desenha em mundo: hitbox física do Vigia, círculo de alcance visual, círculo de alcance auditivo de corrida, setor angular do cone FOV (`100°`), linha de visão até o jogador (verde/laranja), polilinha do caminho A* e próximo waypoint, última posição conhecida e último estímulo percebido.
- Painel textual fixo exibe: estado da FSM, nível/rótulo de agressividade, coordenadas e collider, direção e ângulo, status de LoS e progresso de confirmação visual, quantidade de pontos A* + próximo waypoint, última posição conhecida, último estímulo, tempo restante de busca, proteção inicial restante, esconderijo observado e motivo da última transição.

## 13. Limitações Conhecidas

- O spritesheet oficial 4×4 do Vigia possui apenas ciclos de caminhada/idle em 4 direções cardinais (`PATROL`, `INVESTIGATE` e `CHASE` diferenciam-se pela cadência de `fps`: `6`, `8` e `11 fps`), sem frames exclusivos de ataque ou agarramento.
- O ambiente de execução headless atual não possui Chromium/Playwright instalado; por isso, a validação visual ao vivo dos casos manuais `CT-05-01`..`CT-05-32` permanece pendente de execução interativa no navegador do usuário (com todos os sistemas testados em profundidade via Vitest).
