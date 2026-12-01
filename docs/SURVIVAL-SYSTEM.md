# Sistema de Sobrevivência — A Escola Depois da Meia-Noite (IMP-04)

## 1. Lanterna Direcional e Bateria (`FlashlightSystem.ts`)

- **Estado inicial:** `{ collected: false, enabled: false, battery: 100, maxBattery: 100, angle: 0 }` (indisponível ao jogador até coletar a lanterna na Sala de Aula 01).
- **Ativação (`F`):** pressionamento único; rejeitada se não coletada, com bateria `0`, em pausa, em transição, partida encerrada ou escondido (`H`).
- **Direcionamento:** coordenada real do ponteiro no mundo (`pointer.updateWorldPoint(camera)`) em relação à origem física do jogador. Preserva a última direção válida quando o ponteiro não se move.
- **Formato do feixe:** alcance `220 px`, cone `55°`, intensidade `0.95`, `72` raios direcionais recortados pelos mesmos segmentos opacos do `CollisionSystem` (paredes e portas fechadas/trancadas).
- **Consumo de bateria:** `0.55/s` exclusivamente durante gameplay ativo (`PLAYING` sem razões de pausa) com lanterna ligada.
  - Alerta baixo em `<= 20%`, alerta crítico em `<= 10%` (modulação luminosa suave sem flashes estroboscópicos).
  - Ao zerar (`0%`), desliga automaticamente preservando a visibilidade mínima ambiental (`65 px`) para nunca bloquear a conclusão da partida.
- **Reposição (`R`):** consome `1` unidade de pilha (`battery`) do inventário, restaura `+45` limitada a `100`, sendo rejeitada se não houver lanterna, sem pilhas, bateria já em `100` ou jogo pausado.

## 2. Stamina e Corrida (`StaminaSystem.ts`)

- **Capacidade:** `100`.
- **Consumo:** `16/s` somente quando `Shift` está pressionado, o jogador **não está escondido**, a sessão está ativa e há **deslocamento físico real** (`isMoving === true`).
- **Recuperação:** `20/s` após `1000 ms` de atraso contínuo sem corrida (funciona parado ou caminhando, inclusive com carry-over exato do tempo restante quando o delta cruza o fim do atraso).
- **Esgotamento:** ao atingir `0`, interrompe a corrida, retorna à velocidade de caminhada (`120 px/s`) e bloqueia nova corrida até atingir o mínimo de `15` de stamina, evitando alternância trêmula.

## 3. Esconderijos (`HidingSystem.ts` + `HIDING_SPOT_CONFIG`)

| ID | Ambiente | Região `(x, y, w × h)` | Alcance | Saída Validada `(exitX, exitY)` |
|---|---|---|---|---|
| `hide-corridor-west-lockers` | `corridors` | `148, 548, 36 × 76` | `40 px` | `(184, 548)` |
| `hide-lab-cabinet` | `computer-lab` | `402, 168, 36 × 56` | `40 px` | `(364, 204)` |
| `hide-library-corner` | `library` | `482, 218, 28 × 60` | `40 px` | `(516, 216)` |
| `hide-electrical-racks` | `electrical-room` | `1575, 210, 42 × 72` | `40 px` | `(1536, 212)` |

- **Entrada (`H`):** move o estado lógico para `isHidden: true`, interrompe movimentação/corrida, força desligamento da lanterna (preservando a carga) e ajusta visibilidade do personagem.
- **Saída (`H`):** valida se `exitX/exitY` está livre em `NavigationGrid` e fora de colisões antes de mover o jogador; se bloqueada, preserva ocultação e informa o jogador.

## 4. Balanceamento (`src/game/config/gameBalance.ts`)

- Caminhada `120 px/s`, Corrida `190 px/s`, Alcance de interação `42 px`, Esconderijo `40 px`.
- Vigia (reservado para IMP-05): patrulha `75 px/s`, perseguição inicial `150 px/s`, perseguição final `175 px/s`, busca `5 s`.

## 5. Contratos de Integração para o Vigia (IMP-05)

`GameSessionManager` já expõe sem implementar IA/patrulha/captura:
- **Snapshot consultivo (`getVigiaQuerySnapshot()`):** `phase`, `playerPosition`, `playerBody`, `movementState`, `isSprinting`, `hiding`, `flashlight`, `powerState`, `completedObjectiveIds`, `doors` (estado + bounds) e `visionBlockingSegments`.
- **Eventos de gameplay (`GameplayEvent`):** `PLAYER_STARTED_SPRINT`, `PLAYER_STOPPED_SPRINT`, `PLAYER_INTERACTED`, `DOOR_UNLOCKED`, `DOOR_OPENED`, `ITEM_COLLECTED`, `ITEM_CONSUMED`, `POWER_RESTORED`, `GATE_UNLOCKED`, `PLAYER_ENTERED_HIDING_SPOT`, `PLAYER_EXITED_HIDING_SPOT`, `OBJECTIVE_COMPLETED`, `EXIT_REACHED`, `VICTORY_ACHIEVED`.
