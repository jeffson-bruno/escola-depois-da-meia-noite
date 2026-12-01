# Sistema de Colisões — A Escola Depois da Meia-Noite (IMP-03)

## 1. Estratégia Geral

O cenário utiliza uma imagem única (`public/assets/maps/school-map-01.png`) em vez de um Tilemap estruturado. Por isso, a camada física é definida independentemente em código tipado (`src/game/config/collisionConfig.ts` e `src/game/config/doorConfig.ts`) e instanciada no sistema **Phaser Arcade Physics** por meio de `CollisionSystem` (`src/game/systems/collision/CollisionSystem.ts`).

## 2. Corpos Estáticos (`staticGroup`)

Cada entrada de `STATIC_COLLIDERS` com `blocksMovement: true` gera uma `Phaser.GameObjects.Zone` posicionada no centro do retângulo (`x + width / 2`, `y + height / 2`) e registrada em `scene.physics.add.staticGroup()` com `body.updateFromGameObject()`.

Contagem total atual registrada em `STATIC_COLLIDERS` (**93 corpos estáticos**):

- **Paredes (`wall`):** 37 (paredes externas, divisórias entre salas, paredes segmentadas do corredor superior e vestíbulos das salas).
- **Móveis (`furniture`):** 31 (fileiras de carteiras, mesas dos professores, mesas de leitura, bancadas de computadores, estantes, armários, bancos e painel elétrico).
- **Obstáculos (`obstacle`):** 21 (vasos de plantas, canteiros, árvore central, postes de luz, lixeiras e escadaria fechada oeste).
- **Limites externos (`boundary`):** 4 (muros frontais esquerdo/direito do cercado e áreas arborizadas externas laterais).

## 3. Corpos Dinâmicos de Portas (`doorGroup`)

As **8 portas/portão** definidas em `SCHOOL_DOORS` são instanciadas pela entidade `Door` (`src/game/entities/Door.ts`) apoiada no modelo puro `DoorModel` (`src/game/entities/doorModel.ts`):

- Cada porta possui uma `Zone` em `doorGroup` (`Phaser.Physics.Arcade.StaticGroup`) conectada a `scene.physics.add.collider(playerSprite, doorGroup)`.
- Quando o estado lógico é `CLOSED` ou `LOCKED`, `body.enable = true` (bloqueia movimentação e, quando `blocksVisionWhenClosed: true`, bloqueia visão).
- Quando aberta (`OPEN`), `body.enable = false` e a folha de porta gira visualmente em `90°`, sincronizando estado físico e visual.
- O fechamento verifica `canCloseSafely(playerBody)` com margem de `2 px`, impedindo fechar a porta sobre o corpo físico do jogador.

## 4. Corpo Físico do Jogador

Configuração preservada de `characterCatalog.ts` (`Player.ts`):

- **Spritesheet:** `64 × 64 px`, `visualScale: 0.65`.
- **Body base:** `24 × 14 px`, `offset: (20, 48)`.
- **Área efetiva nos pés:** `15,6 × 9,1 px`.
- **Velocidades:** `120 px/s` (caminhada) e `190 px/s` (corrida).

## 5. Sistema de Interação (`InteractionSystem`)

- Utiliza distância euclidiana até a borda mais próxima do retângulo da porta (`distancePointToRect`), com alcance máximo de `40 px` (`GAME_BALANCE.player.interactionDistancePx`).
- Valida linha de visão contra segmentos de parede (`hasLineOfSightToDoor`), impedindo acionar portas através de paredes sólidas.
- Dispara uma única ação por pressionamento de `E` (`Phaser.Input.Keyboard.JustDown`), ignorando entradas quando pausado.

## 6. Limitações Conhecidas

- A ordenação visual é 2D top-down baseada nos pés; apenas a marquise `"CETI Miguel Arcoverde"` recebeu camada de foreground (`depth: 16`). Outros elementos altos decorativos do mapa único permanecem no plano base (`depth: 0`), com bloqueio físico garantido na região do chão.
- Validação física contínua de corrida/diagonal no navegador depende de execução manual no preview devido à ausência de binário de navegador no ambiente CLI.
