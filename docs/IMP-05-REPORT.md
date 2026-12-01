# Relatório Técnico Final — IMP-05 & Hotfix `BUG-IMP04-002`

## 1. Baseline Encontrado

Na inspeção inicial (Fase A — Research), o projeto apresentava o seguinte estado real antes de qualquer modificação da IMP-05:
- **Suíte anterior (`npm test`):** **15 arquivos, 64 testes aprovados (64/64)** — exatamente alinhado ao baseline reportado pós-IMP-04.1 (59 testes da IMP-04 + 5 testes do hotfix IMP-04.1 em `tests/lighting.test.ts`).
- **Tipagem / Lint / Build:** TypeScript sem erros, ESLint limpo e build de produção aprovado.
- **Infraestrutura aproveitada:** mapa `1672 × 941 px`, 93 colliders estáticos, 8 portas (`DoorModel` / `Door`), `NavigationGrid` + `findPath` (A* `8 px`), `VIGIA_NAVIGATION_CLEARANCE (20×14)`, `GameSessionManager.getVigiaQuerySnapshot()`, `HidingSystem` (4 esconderijos), `ObjectiveSystem` (`OBJ-01..08`), `PowerSystem` e `LightingSystem` com `lightBufferRT.setOrigin(0, 0)`.

---

## 2. Diagnóstico do `BUG-IMP04-002`

- **Sintoma reportado:** após a correção de posição da IMP-04.1, o feixe luminoso ainda podia apontar para o lado oposto ou incorreto conforme a posição relativa do cursor e do personagem.
- **Preservação obrigatória verificada:** `lightBufferRT.setOrigin(0, 0)`, `darknessLayer.setOrigin(0, 0)`, raycasting de oclusão, alcance (`220 px`), cone (`55°`), intensidade (`0.95`), bateria (`0.55/s`) e luz ambiental (`65 px`) foram integralmente preservados.

---

## 3. Causa Raiz do Direcionamento Incorreto

Em `SchoolScene.updateLightingFromPlayer`, o cálculo de mira executava **dois passos acoplados**:
1. Calculava um ângulo preliminar `handBase -> pointerWorld` e avançava o emissor `emitterOrigin = handBase + forwardOffset (6 px)` na direção do cursor.
2. Em seguida, **recalculava** `sessionManager.flashlight.aimAtPoint(emitterOrigin.x, emitterOrigin.y, pointerWorld.x, pointerWorld.y)`.

Quando o cursor permanecia próximo ao personagem (`distância <= 6 px` de `handBase`, cenário comum sob `zoom = 1.5×` ou enquanto o personagem caminhava em direção ao cursor parado), `emitterOrigin` **ultrapassava `pointerWorld`** (*overshoot*). No segundo `Math.atan2`, o vetor `pointerWorld - emitterOrigin` invertia o sinal em **`±180°`**, virando o cone inteiro para o lado oposto do personagem.

---

## 4. Correção Aplicada (`BUG-IMP04-002`)

- Criada a função pura autoritativa **`resolveFlashlightAimState`** em `src/game/systems/lighting/lightingModel.ts` (consumida por `SchoolScene.ts`):
  - Calcula em **passo único**: `aimAngleRad = Math.atan2(pointerWorld.y - handBase.y, pointerWorld.x - handBase.x)`.
  - Aplica zona morta central (`deadzoneRadiusPx = 2 px`) para preservar o último ângulo válido quando o cursor coincide exatamente com `handBase`.
  - Mantém `computeFlashlightEmitterOrigin(...)` colinear a esse ângulo (com raycast anti-vazamento contra paredes e portas fechadas a partir de `safeAnchor`), eliminando o segundo `atan2` e qualquer inversão de 180°.
  - Atualiza continuamente durante movimento, scroll e zoom (`screenPointerToWorld`) em `POST_UPDATE`, independentemente de caminhada/direção do sprite (Lucas e Laura).
- **Limitação documentada do asset:** o spritesheet oficial 4×4 (`64×64`) possui apenas 4 poses cardinais; não há braço articulado separado para 360°, portanto o corpo segue as 4 direções cardinais enquanto `handBase` e o feixe seguem o mouse continuamente em 360°.

---

## 5. Arquitetura Implementada para o Vigia

Separação estrita entre configuração, modelo puro testável (Node/Vitest), entidade Phaser e UI React (sem controle de IA pelo React):
- **Configuração:** `src/game/config/gameBalance.ts` (`GAME_BALANCE.vigia`) e `src/game/config/vigiaConfig.ts`.
- **Domínio puro da IA (`src/game/systems/vigia/`):**
  - `vigiaTypes.ts`: contratos de estados, estímulos, percepção, passo de controle e diagnóstico `F7`.
  - `VigiaStateMachine.ts`: FSM autoritativa com `CAPTURE` irreversível na sessão.
  - `VigiaAggressionSystem.ts`: escalada monotônica Nível 1 -> 2 -> 3.
  - `VigiaPerceptionSystem.ts`: avaliação a `10 Hz` (visão `180 px / 100°`, ruídos discretos com atenuação `0.55`, percepção geométrica do cone da lanterna sem `readPixels`).
  - `VigiaNavigationSystem.ts`: reutilização de `NavigationGrid` + `findPath` (A*) com `strictGrid` e `doorAwareGrid`.
  - `VigiaController.ts`: coordenação de estados, proteção inicial, esconderijos A/B/C e captura.
- **Entidade Phaser:** `src/game/entities/Vigia.ts`.
- **Sessão & Cena:** `GameSessionManager.ts`, `PreloadScene.ts`, `SchoolScene.ts`, `PhaserHost.tsx`.
- **Tela de Derrota:** `src/screens/GameOver/GameOverScreen.tsx` + fluxo em `App.tsx` e `GameScreen.tsx`.

---

## 6. Arquivos Criados

- `src/game/config/vigiaConfig.ts`
- `src/game/entities/Vigia.ts`
- `src/game/systems/vigia/vigiaTypes.ts`
- `src/game/systems/vigia/VigiaStateMachine.ts`
- `src/game/systems/vigia/VigiaAggressionSystem.ts`
- `src/game/systems/vigia/VigiaPerceptionSystem.ts`
- `src/game/systems/vigia/VigiaNavigationSystem.ts`
- `src/game/systems/vigia/VigiaController.ts`
- `src/screens/GameOver/GameOverScreen.tsx`
- `tests/vigiaFsmAndAggression.test.ts` (Grupos B e F)
- `tests/vigiaPerception.test.ts` (Grupo C)
- `tests/vigiaNavigation.test.ts` (Grupo D)
- `tests/vigiaHidingCaptureLifecycle.test.ts` (Grupos E e G)
- `docs/VIGIA-AI-SYSTEM.md`
- `docs/IMP-05-REPORT.md`

---

## 7. Arquivos Modificados

- `src/game/systems/lighting/lightingModel.ts` (`resolveFlashlightAimState`)
- `src/game/config/gameBalance.ts` (parâmetros completos de `GAME_BALANCE.vigia`)
- `src/game/types/app.ts` (`'game-over'` em `AppScreen`)
- `src/game/types/survival.ts` (`PLAYER_CAPTURED`, `GAME_OVER`, `GameOverSummary`, `flashlightBeamOrigin` no snapshot)
- `src/game/types/engine.ts` (`onGameOver` em `GameSessionCallbacks`)
- `src/game/systems/session/GameSessionManager.ts` (buffer de estímulos discretos, `setFlashlightBeamOrigin`, `triggerCapture`, desempate determinístico contra `checkAndTriggerVictory`, `reset`)
- `src/game/scenes/PreloadScene.ts` (pré-carregamento de `vigia-spritesheet` `80×80` e repasse de `onGameOver`)
- `src/game/scenes/SchoolScene.ts` (correção `BUG-IMP04-002`, integração completa do `Vigia`, abertura de portas destrancadas, pausa/reinício/cleanup, diagnóstico DEV `F7`)
- `src/game/PhaserHost.tsx` (prop `onGameOver`)
- `src/screens/GameScreen/GameScreen.tsx` (bloqueio de pausa/inventário após estado terminal, prop `onGameOver`)
- `src/App.tsx` (rota `'game-over'` e transição líquida `"Você foi capturado..."`)
- `tests/lighting.test.ts` (3 novos testes do Grupo A preservando os 8 anteriores -> 11 testes)
- `docs/LIGHTING-SYSTEM.md`, `docs/GAME-SPEC.md`, `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION-ROADMAP.md`

---

## 8. Coordenadas do Spawn

- **`VIGIA_INITIAL_SPAWN`:** `{ x: 1316, y: 340 }` (Corredor Norte-Leste, próximo à Diretoria / Sala Elétrica).
- **Validação:** fora da Sala de Aula 01 (`spawn` do jogador em `595, 550`, distância `> 750 px`), célula livre na `strictGrid` com `VIGIA_NAVIGATION_CLEARANCE (20×14)`, distante de paredes e móveis e com caminho A* validado até todos os 10 waypoints.

---

## 9. Pontos de Patrulhamento (`VIGIA_PATROL_WAYPOINTS`)

Todos os 10 pontos foram validados como caminháveis na `NavigationGrid` (`20×14`) e alcançáveis pelo A* sem exigir portas trancadas:
1. `(1316, 340)` — Corredor Norte-Leste (spawn / próximo à Diretoria)
2. `(1420, 428)` — Corredor Leste (próximo à Sala 02)
3. `(1180, 340)` — Corredor Norte-Centro-Leste
4. `(836, 340)` — Junção Norte do Pátio Central
5. `(732, 484)` — Pátio Central — Ala Oeste (próximo à Sala 01)
6. `(836, 812)` — Área do Portão Principal (via porta de vidro aberta)
7. `(940, 484)` — Pátio Central — Ala Leste
8. `(524, 340)` — Corredor Norte-Oeste
9. `(276, 340)` — Corredor Extremo Oeste (próximo ao Lab)
10. `(276, 468)` — Corredor Lateral Oeste (próximo aos armários)

---

## 10. Dimensões e Escala do Vigia

- **Spritesheet oficial:** `public/assets/aistudio/vigia-spritesheet-normalized.png` (`320 × 320 px`, grade `4×4` de `80 × 80 px` por frame, fundo transparente).
- **Escala aplicada (`visualScale`):** `0.70` -> quadro `56 × 56 px`, silhueta aparente `~49,7 px` (superior aos `~34 px` de Lucas e Laura em `scale = 0.65`).
- **Collider físico (`Arcade.Body`):** `28 × 20` local (`offsetX = 26`, `offsetY = 57`), resultando em **`19,6 × 14,0 px`** no mundo (`colliderCenterOffsetY = +18,9 px` abaixo do centro do sprite), alinhado com `VIGIA_NAVIGATION_CLEARANCE (20×14)`.
- **Profundidade:** dinâmica entre `9.8` e `10.2` conforme posição Y dos pés em relação ao jogador (`player` em `10`), sempre abaixo dos recortes de marquise/estantes (`depth: 16`) e da camada de escuridão (`depth: 40`), sem halo/círculo luminoso artificial.

---

## 11. Frames e Animações Utilizadas

Utilizados exclusivamente os 16 frames (`0..15`) reais da grade `4×4` (`down`, `up`, `left`, `right`):
- **Idle:** `down = 0`, `up = 4`, `left = 8`, `right = 12` (`vigia-idle-*`, `1 fps`).
- **Patrulha:** `[0..3]`, `[4..7]`, `[8..11]`, `[12..15]` (`vigia-patrol-*`, `6 fps`).
- **Investigação / Busca:** mesmos ciclos por direção (`vigia-investigate-*`, `8 fps`).
- **Perseguição:** mesmos ciclos por direção (`vigia-chase-*`, `11 fps`).

---

## 12. Parâmetros Finais de Balanceamento (`GAME_BALANCE.vigia`)

| Parâmetro | Valor Final | Referência / Observação |
|---|---:|---|
| Patrulha (N1 / N2 / N3) | `75 / 88 / 98 px/s` | Base `75 px/s` preservada |
| Investigação & Busca (N1 / N2 / N3) | `100 / 112 / 122 px/s` | Base `100 px/s` preservada |
| Perseguição inicial (N1/N2) | `150 px/s` | Superior à caminhada do jogador (`120 px/s`) |
| Perseguição final (N3 pós-energia) | `175 px/s` | Inferior à corrida (`190 px/s`) mantendo escape por stamina/obstáculos |
| Campo de visão (FOV) | `100°` (`±50°`) | Direção central preservada quando parado |
| Alcance visual (N1 / N2 / N3) | `180 / 195 / 205 px` | Base `180 px` com confirmação visual base `280 ms` |
| Frequência de percepção | `10 Hz` (`100 ms`) | Buffer contínuo de ruídos entre avaliações |
| Alcance auditivo | Caminhada `45 px`, Corrida `180 px`, Porta `100 px` | Atenuação `0.55` atrás de paredes; energia restaurada = estímulo global |
| Busca após perda de contato (N1 / N2 / N3) | `5,0 s / 6,0 s / 7,5 s` | Base `5 s` preservada |
| Proteção inicial | `10 s` | Pausada durante pausa da sessão |
| Recálculo A* | `360 ms` | Dentro de `300–500 ms` |
| Distância de captura / porta / inspeção | `22 px` / `34 px` / `900 ms` | Exige LoS limpa e ausência de proteção/pausa/vitória |

---

## 13. Estados e Transições Implementados

FSM em `VigiaStateMachine.ts`: `'PATROL' | 'INVESTIGATE' | 'CHASE' | 'SEARCH' | 'CAPTURE'`:
- `PATROL -> INVESTIGATE` (ruído discreto, energia global ou lanterna percebida) | `-> CHASE` (confirmação visual ou esconderijo observado).
- `INVESTIGATE -> PATROL` (espera `2,5 s` sem confirmar jogador) | `-> INVESTIGATE` (novo estímulo) | `-> CHASE`.
- `CHASE -> SEARCH` (perdeu LoS e alcançou última posição conhecida) | `-> CAPTURE`.
- `SEARCH -> CHASE` (reaquisição visual / esconderijo observado) | `-> INVESTIGATE` (novo estímulo) | `-> PATROL` (expiração de `5–7,5 s`).
- `CAPTURE`: terminal irreversível na partida (`canTransition` retorna `false` até `reset()`).

---

## 14. Integração com Portas e Esconderijos

- **Portas (`VigiaNavigationSystem` + `SchoolScene`):**
  - `strictGrid` bloqueia portas não abertas; `doorAwareGrid` permite rotear apenas através de portas comuns destrancadas (`CLOSED` + `isUnlocked()`).
  - Ao aproximar (`<= 34 px`), abre somente portas comuns destrancadas via `door.interact(vigiaBody, false)` e atualiza `navigationGrid` e `vigiaNavigation` (incluindo oclusão de visão).
  - Portas `LOCKED` (`office-door`, `main-gate`) permanecem intransponíveis; o Vigia não coleta chaves, não destranca e não fecha portas.
- **Esconderijos (`HidingSystem` + `VigiaController`):**
  - Cenário A (não observado): ocultação mantida sem revelação mágica.
  - Cenário B (entrada observada no cone visual ou até `1000 ms` após perda de contato em `CHASE`): navega até `exitX/exitY`, inspeciona por `900 ms` e só então solicita captura (se ainda oculto e com LoS desobstruída até o esconderijo).
  - Cenário C (saída): limpa `observedHidingSpot` e restaura percepção normal preservando inventário e bateria.

---

## 15. Integração com a Lanterna

- `VigiaPerceptionSystem.evaluateFlashlightBeamPerception` consome diretamente o ângulo e a origem corrigidos por `BUG-IMP04-002` (`flashlight.angle` + `flashlightBeamOrigin`) via `GameSessionManager.getVigiaQuerySnapshot()`.
- Avaliada apenas por raycasting e geometria (`computeDirectionalBeamRays` + `hasClearLineOfSight`), sem leitura de pixels da GPU, respeitando bateria > 0, estado ligada/desligada, paredes e portas fechadas, iniciando apenas `INVESTIGATE` (sem causar dano ou paralisia ao Vigia).

---

## 16. Condições de Captura

A captura só é confirmada quando todas as condições abaixo são verdadeiras:
1. `phase === 'PLAYING'` e `!isSimulationPaused()` (fora de pausa, diálogo/bilhete ou transição).
2. `spawnProtectionRemainingMs <= 0` (`10 s` iniciais encerrados).
3. Proximidade física válida (`distToPlayer <= 22 px` para captura direta) OU inspeção completa (`900 ms`) de esconderijo observado.
4. `hasClearLineOfSight(...) === true` (sem parede ou porta fechada bloqueando).
5. `terminalEmitted === false` no `GameSessionManager` — garantindo no máximo 1 emissão de vitória ou derrota (`checkAndTriggerVictory` executa antes de `triggerCapture` no `update()`, estabelecendo desempate determinístico).

---

## 17. Fluxo de Game Over

1. `VigiaController` solicita captura -> `SchoolScene` para imediatamente `vigia` e `player` e chama `sessionManager.triggerCapture(aggressionLevel, reason)`.
2. `GameSessionManager` trava `terminalEmitted = true`, define `phase = 'GAME_OVER'`, interrompe cronômetro, stamina e bateria, desliga lanterna, zera estímulos pendentes e emite `PLAYER_CAPTURED` + `GAME_OVER` uma única vez.
3. `GameScreen` bloqueia comandos de pausa/inventário; `App.tsx` dispara `DarkLiquidTransition` (`"Você foi capturado..."`) e exibe `GameOverScreen.tsx` sobre `game-over-background.png` (`1672 × 941`), com botões reais por teclado (`ArrowUp`/`ArrowDown`/`Esc`) e mouse alinhados sobre **"Tentar Novamente"** e **"Menu Principal"** + resumo discreto sem ranking.

---

## 18. Testes Anteriores

Todos os **64 testes** da base anterior (15 arquivos de `IMP-01` a `IMP-04.1`) foram integralmente preservados sem remoções ou relaxamento de asserções.

---

## 19. Novos Testes Adicionados (+20 testes)

- **Grupo A (`tests/lighting.test.ts`, +3 testes -> 11 no arquivo):** direcionamento em 8 direções (cardinais + diagonais) para Lucas e Laura; ausência de inversão 180° próximo ao emissor e deadzone `2 px`; scroll + zoom + personagem andando com ponteiro estacionário.
- **Grupo B (`tests/vigiaFsmAndAggression.test.ts`, 3 testes):** estado inicial `PATROL` + `CAPTURE` irreversível; ciclos `PATROL -> INVESTIGATE -> PATROL` e `-> CHASE`; `CHASE -> SEARCH -> CHASE` e `SEARCH -> PATROL`.
- **Grupo C (`tests/vigiaPerception.test.ts`, 4 testes):** FOV `100°` e alcance `180 px`; oclusão por paredes/portas fechadas e abertura dinâmica; ruídos `45/180 px` com atenuação `0.55`; percepção luminosa geométrica ligada/desligada/bloqueada sem onisciência.
- **Grupo D (`tests/vigiaNavigation.test.ts`, 4 testes):** spawn `(1316, 340)` e 10 waypoints validados; desvio de paredes + anti-corte diagonal em quinas; bloqueio estrito de portas trancadas + destino fora da grade; abertura de porta destrancada + throttle A* `360 ms`.
- **Grupo E (`tests/vigiaHidingCaptureLifecycle.test.ts`, 2 testes):** Cenário A (oculto sem observação), Cenário B (entrada observada + inspeção `900 ms`) e Cenário C (saída antes da captura restaurando percepção normal).
- **Grupo F (`tests/vigiaFsmAndAggression.test.ts`, 1 teste):** progressão monotônica `1 -> 2 -> 3` sem incrementos duplicados e `reset()`.
- **Grupo G (`tests/vigiaHidingCaptureLifecycle.test.ts`, 3 testes):** bloqueios de captura (proteção `10 s`, pausa com congelamento de timer, parede); emissão única de derrota, bloqueio pós-vitória e `reset()`; invariância de comportamento entre **30 FPS e 60 FPS**.

---

## 20. Resultado Final da Suíte (`npm test`)

- **Comando:** `npm test` (`vitest run`)
- **Resultado:** **19 arquivos aprovados (19/19), 84 testes aprovados (84/84), 0 falhas** (duração: `7.70s`).

---

## 21. Resultado de TypeScript (`npm run typecheck`)

- **Comando:** `npm run typecheck` (`tsc --noEmit`)
- **Resultado:** **0 erros** (exit code `0`).

---

## 22. Resultado de ESLint (`npm run lint`)

- **Comando:** `npm run lint` (`eslint .`)
- **Resultado:** **0 erros e 0 avisos** (exit code `0`).

---

## 23. Resultado do Build (`npm run build`)

- **Comando:** `npm run build` (`vite build`)
- **Resultado:** **aprovado** (`dist/index.html` `1.44 kB`, `dist/assets/index-CDr2kwXJ.css` `45.42 kB`, `dist/assets/index-D9UyAeL2.js` `1,870.01 kB`, concluído em `1.59s`).

---

## 24. Critérios de Aceitação (`CA-05-01` a `CA-05-36`)

| ID | Critério | Classificação | Evidência |
|---|---|---|---|
| `CA-05-01` | Causa raiz do direcionamento da lanterna documentada | **APROVADO** | §3 deste relatório + `docs/LIGHTING-SYSTEM.md` §3 |
| `CA-05-02` | Feixe corretamente direcionado | **APROVADO** | `resolveFlashlightAimState` + 3 testes Grupo A (`tests/lighting.test.ts`) |
| `CA-05-03` | Hotfix anterior preservado | **APROVADO** | `lightBufferRT.setOrigin(0, 0)` mantido + 8 testes anteriores da iluminação aprovados |
| `CA-05-04` | Spritesheet oficial do Vigia integrado | **APROVADO** | `vigia-spritesheet-normalized.png` (`80×80`, `scale = 0.70`) em `PreloadScene.ts` e `Vigia.ts` |
| `CA-05-05` | Spawn válido | **APROVADO** | `(1316, 340)` validado em `tests/vigiaNavigation.test.ts` (`> 400 px` do jogador) |
| `CA-05-06` | Animações direcionais funcionais | **PARCIALMENTE APROVADO** | Animações `IDLE/PATROL/INVESTIGATE/CHASE` em 4 direções implementadas em `Vigia.ts`; inspeção visual ao vivo pendente em navegador |
| `CA-05-07` | FSM implementada | **APROVADO** | `VigiaStateMachine.ts` + Grupo B (`tests/vigiaFsmAndAggression.test.ts`) |
| `CA-05-08` | Patrulhamento funcional | **APROVADO** | 10 waypoints + `VigiaController.ts` + Grupo B/D |
| `CA-05-09` | Percepção visual funcional | **APROVADO** | `180 px`, `100°`, `10 Hz`, oclusão + Grupo C (`tests/vigiaPerception.test.ts`) |
| `CA-05-10` | Percepção auditiva funcional | **APROVADO** | Estímulos discretos `45/180/100 px`, `0.55` atenuação + Grupo C |
| `CA-05-11` | Percepção luminosa funcional | **APROVADO** | `evaluateFlashlightBeamPerception` geométrica + Grupo C |
| `CA-05-12` | Perseguição funcional | **APROVADO** | `CHASE` em `VigiaController.ts` + Grupo B |
| `CA-05-13` | Busca funcional | **APROVADO** | `SEARCH` com timer `5–7,5 s` e waypoints ao redor da última posição + Grupo B |
| `CA-05-14` | Retorno à patrulha | **APROVADO** | `INVESTIGATE -> PATROL` e `SEARCH -> PATROL` no Grupo B |
| `CA-05-15` | Navegação A* reutilizada | **APROVADO** | `VigiaNavigationSystem` usa `NavigationGrid` + `findPath` (`navigation.test.ts` + `vigiaNavigation.test.ts`) |
| `CA-05-16` | Colisões preservadas | **APROVADO** | `SchoolScene.ts` adiciona colliders estáticos e de portas ao `Vigia`; `collisionGeometry.test.ts` |
| `CA-05-17` | Portas respeitadas | **APROVADO** | Bloqueio de `LOCKED` + abertura apenas de `CLOSED` destrancadas (`vigiaNavigation.test.ts`) |
| `CA-05-18` | Esconderijos integrados | **APROVADO** | Cenários A/B/C validados no Grupo E (`tests/vigiaHidingCaptureLifecycle.test.ts`) |
| `CA-05-19` | Ausência de comportamento onisciente | **APROVADO** | Parede bloqueia visão, som indica origem pontual e esconderijo oculto não revela posição (Grupos C/E) |
| `CA-05-20` | Agressividade progressiva | **APROVADO** | `VigiaAggressionSystem.ts` + Grupo F (`tests/vigiaFsmAndAggression.test.ts`) |
| `CA-05-21` | Proteção inicial | **APROVADO** | `10 s` pausáveis em `VigiaController.ts` + Grupo G |
| `CA-05-22` | Captura válida | **APROVADO** | Verificação de distância, LoS, pausa e proteção no Grupo G |
| `CA-05-23` | Game Over funcional | **PARCIALMENTE APROVADO** | Fluxo `triggerCapture -> App -> GameOverScreen` e botões reais implementados e compilados; renderização visual no navegador pendente |
| `CA-05-24` | Reinício seguro | **APROVADO** | `restartSession()` + `session.reset()` + `vigiaController.reset()` + Grupo G |
| `CA-05-25` | Retorno ao menu funcional | **PARCIALMENTE APROVADO** | `handleExitFromGameToMenu` + `cleanupScene()` implementados; validação em navegador pendente |
| `CA-05-26` | Pausa integrada à IA | **APROVADO** | Congelamento físico, suspensão de percepção/A* e timer de proteção testados no Grupo G |
| `CA-05-27` | Vitória preservada | **APROVADO** | `checkAndTriggerVictory` + bloqueio de captura pós-vitória no Grupo G |
| `CA-05-28` | Ausência de eventos terminais duplicados | **APROVADO** | Trava `terminalEmitted` + assertiva `gameOverCalls === 1` no Grupo G |
| `CA-05-29` | Diagnóstico DEV disponível | **PARCIALMENTE APROVADO** | Atalho `F7` exclusivo sob `import.meta.env.DEV` em `SchoolScene.ts`; visualização ao vivo pendente |
| `CA-05-30` | Testes anteriores preservados | **APROVADO** | Todos os 64 testes anteriores aprovados sem regressão |
| `CA-05-31` | Novos testes aprovados | **APROVADO** | +20 novos testes (Grupos A–G) aprovados -> 84/84 |
| `CA-05-32` | TypeScript sem erros | **APROVADO** | `npm run typecheck` (`tsc --noEmit`) com 0 erros |
| `CA-05-33` | ESLint sem erros ou avisos | **APROVADO** | `npm run lint` (`eslint .`) com 0 erros e 0 avisos |
| `CA-05-34` | Build aprovado | **APROVADO** | `npm run build` (`vite build`) concluído com sucesso |
| `CA-05-35` | Validação funcional no navegador | **NÃO VERIFICADO** | Sem binário Chromium/Google Chrome/Playwright instalado no ambiente sandbox |
| `CA-05-36` | Desempenho avaliado | **PARCIALMENTE APROVADO** | Invariância 30 FPS vs 60 FPS da IA validada em Vitest + zero `readPixels`/pathfinding por frame; medição real de frame-time em navegador pendente (`NÃO VERIFICADO` ao vivo) |

---

## 25. Cenários Manuais (`CT-05-01` a `CT-05-32`)

No ambiente sandbox atual **não há navegador (Chromium / Google Chrome / Playwright) disponível**, portanto todos os cenários interativos visuais em navegador abaixo são declarados com transparência como **`NÃO VERIFICADO`**:

| ID | Cenário | Classificação | Observação / Cobertura Automatizada Correspondente |
|---|---|---|---|
| `CT-05-01` | Lanterna direcionada corretamente em 360° | **NÃO VERIFICADO** | Lógica validada em `tests/lighting.test.ts` (Grupo A) |
| `CT-05-02` | Lanterna correta durante movimentação | **NÃO VERIFICADO** | Lógica scroll/zoom/movimento validada em `tests/lighting.test.ts` |
| `CT-05-03` | Spawn válido do Vigia | **NÃO VERIFICADO** | Coordenada `(1316, 340)` validada em `tests/vigiaNavigation.test.ts` |
| `CT-05-04` | Animações direcionais do Vigia | **NÃO VERIFICADO** | Configurado em `Vigia.ts` com os 16 frames oficiais |
| `CT-05-05` | Patrulhamento autônomo | **NÃO VERIFICADO** | 10 waypoints e ciclo `PATROL` validados em `vigiaNavigation` / `vigiaFsm` |
| `CT-05-06` | Vigia não atravessa paredes | **NÃO VERIFICADO** | Colliders Arcade + A* sem corte diagonal em `vigiaNavigation.test.ts` |
| `CT-05-07` | Vigia não atravessa móveis | **NÃO VERIFICADO** | Todos os 93 `STATIC_COLLIDERS` aplicados ao `Vigia` e à grade |
| `CT-05-08` | Investigação de ruído de corrida | **NÃO VERIFICADO** | Validado em `tests/vigiaFsmAndAggression.test.ts` |
| `CT-05-09` | Detecção visual do jogador | **NÃO VERIFICADO** | Validado em `tests/vigiaPerception.test.ts` |
| `CT-05-10` | Parede bloqueando detecção | **NÃO VERIFICADO** | Validado em `tests/vigiaPerception.test.ts` |
| `CT-05-11` | Percepção válida da lanterna | **NÃO VERIFICADO** | Validado em `tests/vigiaPerception.test.ts` |
| `CT-05-12` | Início de perseguição | **NÃO VERIFICADO** | Validado em `tests/vigiaFsmAndAggression.test.ts` |
| `CT-05-13` | Fuga utilizando obstáculos | **NÃO VERIFICADO** | Desbalanceamento `190 > 175 px/s` e A* em obstáculos validados |
| `CT-05-14` | Busca após perda de contato | **NÃO VERIFICADO** | Validado em `tests/vigiaFsmAndAggression.test.ts` |
| `CT-05-15` | Retorno à patrulha | **NÃO VERIFICADO** | Validado em `tests/vigiaFsmAndAggression.test.ts` |
| `CT-05-16` | Porta comum destrancada | **NÃO VERIFICADO** | Validado em `tests/vigiaNavigation.test.ts` |
| `CT-05-17` | Porta trancada | **NÃO VERIFICADO** | Validado em `tests/vigiaNavigation.test.ts` |
| `CT-05-18` | Esconderijo sem observação | **NÃO VERIFICADO** | Cenário A validado em `tests/vigiaHidingCaptureLifecycle.test.ts` |
| `CT-05-19` | Esconderijo com entrada observada | **NÃO VERIFICADO** | Cenário B/C validado em `tests/vigiaHidingCaptureLifecycle.test.ts` |
| `CT-05-20` | Agressividade após objetivos | **NÃO VERIFICADO** | Nível 2 validado em `tests/vigiaFsmAndAggression.test.ts` |
| `CT-05-21` | Agressividade após energia restaurada | **NÃO VERIFICADO** | Nível 3 validado em `tests/vigiaFsmAndAggression.test.ts` |
| `CT-05-22` | Captura válida | **NÃO VERIFICADO** | Validado em `tests/vigiaHidingCaptureLifecycle.test.ts` |
| `CT-05-23` | Tela de Game Over | **NÃO VERIFICADO** | `GameOverScreen.tsx` compilada e integrada ao `App.tsx` |
| `CT-05-24` | Botão Tentar novamente | **NÃO VERIFICADO** | Aciona `startGameWithTransition` com incremento de `sessionKey` |
| `CT-05-25` | Retorno ao menu | **NÃO VERIFICADO** | Aciona `handleExitFromGameToMenu` + `cleanupScene()` |
| `CT-05-26` | Pausa durante perseguição | **NÃO VERIFICADO** | Validado em `tests/vigiaHidingCaptureLifecycle.test.ts` |
| `CT-05-27` | Vitória com Vigia ativo | **NÃO VERIFICADO** | Desempate determinístico validado no Grupo G |
| `CT-05-28` | Partida completa com Lucas | **NÃO VERIFICADO** | Fluxo completo compilado; validação ao vivo pendente |
| `CT-05-29` | Partida completa com Laura | **NÃO VERIFICADO** | Fluxo completo compilado; validação ao vivo pendente |
| `CT-05-30` | Reiniciar três partidas consecutivas | **NÃO VERIFICADO** | `reset()` e `StrictMode` cleanup verificados em código/testes |
| `CT-05-31` | Diagnóstico `F7` | **NÃO VERIFICADO** | Overlay DEV `F7` implementado em `SchoolScene.ts` |
| `CT-05-32` | Avaliação de desempenho | **NÃO VERIFICADO** | Invariância 30/60 FPS testada em unidade; FPS em GPU real pendente |

---

## 26. Evidências de Desempenho Disponíveis

- **Arquitetura de baixo custo no `update()`:**
  - Percepção do Vigia executada em **10 Hz** (`100 ms`), com raycast de linha de visão acionado apenas quando o jogador está simultaneamente dentro do alcance e do FOV.
  - Navegação A* limitada a **recálculo a cada `360 ms`** (ou mudança de porta/bloqueio), reutilizando `NavigationGrid` (`209 × 118` células) com desvio em linha reta livre durante perseguição aberta.
  - Percepção da lanterna 100% geométrica (**zero `readPixels`** da `RenderTexture`).
  - Estímulos auditivos gerados em intervalos discretos (`650 ms` caminhada, `420 ms` corrida), nunca por frame.
- **Medição automatizada disponível:** teste determinístico em `tests/vigiaHidingCaptureLifecycle.test.ts` confirmou divergência `< 8 px` de posição e `< 5 ms` de proteção inicial após 3 segundos simulados entre **30 FPS** (`deltaMs = 33,33 ms`) e **60 FPS** (`deltaMs = 16,67 ms`).
- **Lacuna registrada:** medição real de FPS e frame-time em computador de laboratório escolar / navegador ao vivo permanece pendente (`CT-05-32`).

---

## 27. Riscos e Limitações

- **Validação visual no navegador:** os 32 cenários `CT-05-01`..`CT-05-32` não puderam ser inspecionados ao vivo neste ambiente sem Chromium/Playwright; recomenda-se executar `npm run dev` no navegador e testar com **`F6`** (lanterna) e **`F7`** (Vigia) antes da apresentação final.
- **Spritesheet 4×4:** ausência de frames dedicados de agarre/ataque no asset oficial (`IMP-05` utiliza `CHASE` a `11 fps` seguido de `DarkLiquidTransition` para `GameOverScreen`).

---

## 28. Pendências para a Próxima Etapa (`IMP-06`)

1. Executar validação manual completa no navegador (`CT-05-01` a `CT-05-32`) utilizando `F6` e `F7` e confirmar FPS estável em máquina-alvo escolar.
2. Na **IMP-06** (somente após autorização explícita): implementar áudio procedimental de suspense (passos do jogador e do Vigia, abertura de portas, batimento cardíaco na perseguição, restauração da energia, efeitos de lanterna) e eventos visuais atmosféricos (luzes piscando pós-energia).

---

**Status Final:** `IMP-05` e hotfix `BUG-IMP04-002` concluídos conforme o escopo autorizado (**19 arquivos, 84/84 testes aprovados, TypeScript 0 erros, ESLint 0 erros/avisos, Build aprovado**). Implementação interrompida neste ponto aguardando validação em navegador e autorização explícita para iniciar a `IMP-06`.
