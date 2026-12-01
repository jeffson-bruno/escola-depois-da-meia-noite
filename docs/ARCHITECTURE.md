# Arquitetura do Projeto — IMP-05

## 1. Visão Geral e Separação de Responsabilidades

A aplicação combina **React 19** (telas externas, transições cinematográficas líquidas, seleção/introdução, HUD de sobrevivência, inventário detalhado, leitor de bilhetes, pausa, configurações, vitória e **Game Over**) e **Phaser 3** (`3.90.0`, motor 2D Canvas/WebGL com Arcade Physics e renderização Pixel Art), empacotados via **Vite** e tipados em **TypeScript**.

### Camadas Implementadas

1. **Interface React e Transições (`src/screens/`, `src/components/`, `src/hooks/`):**
   - `App.tsx`: gerencia o fluxo de telas (`main-menu`, `character-selection`, `introduction`, `game`, `victory`, `game-over`, `instructions`, `settings`, `credits` — sem ranking), o personagem escolhido (`CharacterId`), `sessionKey` para reinício limpo e os resumos terminais (`VictorySummary` / `GameOverSummary`).
   - `DarkLiquidTransition.tsx` + `transitionController.ts` + `useScreenTransition.ts`: transição líquida em onda de tinta escura (`IDLE -> CLOSING -> COVERED -> OPENING`), bloqueando cliques duplicados e sincronizada ao evento real `GAME_READY` da `SchoolScene` e às transições de vitória (`Portão aberto...`) e derrota (`Você foi capturado...`), com fallback de timeout e respeito a `prefers-reduced-motion`.
   - `MainMenuScreen`, `CharacterSelectionScreen`, `IntroductionScreen`, `InstructionsScreen`, `SettingsScreen`, `CreditsScreen`, `VictoryScreen` e `GameOverScreen` (com `game-over-background.png`, controles reais por teclado/mouse alinhados às placas e resumo discreto sem ranking).
   - `GameScreen`: hospeda `PhaserHost`, renderiza o HUD compacto de sobrevivência, bloqueia abertura de inventário/pausa após estado terminal (`VICTORY` / `GAME_OVER`) e mantém a IA do Vigia 100% desacoplada do React.

2. **Configurações e Catálogos (`src/game/config/`):**
   - `assetManifest.ts`, `characterCatalog.ts`, `worldConfig.ts`, `gameBalance.ts` (incluindo parâmetros centralizados de `GAME_BALANCE.vigia`), `phaserConfig.ts`.
   - `mapLayout.ts`, `collisionConfig.ts` (93 colliders estáticos), `doorConfig.ts` (8 portas/portão), `navigationConfig.ts` (`VIGIA_NAVIGATION_CLEARANCE = 20×14`).
   - `itemCatalog.ts`, `itemSpawnConfig.ts`, `hidingSpotConfig.ts` (quadro elétrico, 4 esconderijos, região física de saída), `objectiveConfig.ts` (`OBJ-01..08`), `lightingConfig.ts` (`0.90` OFF / `0.50` RESTORED / `1200 ms`), `vigiaConfig.ts` (entidade, spawn `(1316, 340)`, 10 waypoints e perfis de agressividade N1/N2/N3).

3. **Domínio Testável e Sistemas (`src/game/systems/`, `src/game/entities/`):**
   - `systems/session/GameSessionManager.ts`: fonte autoritativa única da sessão (`INITIALIZING | PLAYING | PAUSED | VICTORY | GAME_OVER`), cronômetro exclusivo de gameplay ativo, pilha de pausas, estímulos sonoros discretos em buffer (`consumeSoundStimuli`), contrato `getVigiaQuerySnapshot()` com `flashlightBeamOrigin` e trava determinística única `terminalEmitted` entre `checkAndTriggerVictory` e `triggerCapture`.
   - `systems/vigia/`: `VigiaStateMachine.ts` (FSM com `CAPTURE` irreversível na sessão), `VigiaAggressionSystem.ts` (níveis monotônicos 1/2/3), `VigiaPerceptionSystem.ts` (10 Hz visual/auditivo/luminoso geométrico), `VigiaNavigationSystem.ts` (`strictGrid` + `doorAwareGrid` reutilizando A*, recálculo controlado `360 ms`, fallback de quina/inacessibilidade e interação com portas destrancadas), `VigiaController.ts` e `vigiaTypes.ts`.
   - `systems/inventory/`, `systems/flashlight/`, `systems/stamina/`, `systems/power/`, `systems/objectives/`, `systems/hiding/`, `systems/collision/`, `systems/interaction/`, `systems/navigation/`, `systems/lighting/` (`resolveFlashlightAimState` em passo único para `BUG-IMP04-002` + `lightBufferRT` com origem `(0,0)`).
   - `entities/Player.ts`, `entities/Vigia.ts`, `entities/doorModel.ts` + `entities/Door.ts`, `entities/CollectibleItem.ts`, `entities/ElectricalPanel.ts`, `entities/HidingSpot.ts`.

4. **Cenas e Ponte React–Phaser (`src/game/PhaserHost.tsx`, `src/game/scenes/`):**
   - `PhaserHost.tsx`: instancia um único `Phaser.Game` por montagem, propaga `GAME_READY`, snapshots do HUD, vitória (`onVictory`) e derrota (`onGameOver`), executando `game.destroy(true)` na desmontagem (compatível com React StrictMode).
   - `PreloadScene.ts`, `SchoolScene.ts` (pré-carregamento e orquestração da `Vigia`, `VigiaController`, abertura automática apenas de portas comuns destrancadas, sincronia de profundidade, diagnóstico `F2`/`F3`/`F4`/`F6`/`F7` exclusivo de `DEV` e `cleanupScene()` completo) e `BootValidationScene.ts`.

