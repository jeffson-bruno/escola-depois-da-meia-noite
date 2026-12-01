# Sistema de Inventário e Itens — A Escola Depois da Meia-Noite (IMP-04)

## 1. Catálogo de Itens (`src/game/config/itemCatalog.ts`)

| ID (`ItemId`) | Nome | Categoria | Empilhável | Essencial | Asset / Ícone |
|---|---|---|---|---|---|
| `flashlight` | Lanterna | `tool` | Não (máx. 1) | Sim | `/assets/items/flashlight.png` |
| `battery` | Pilhas | `consumable` | Sim | Não | `/assets/items/battery.png` |
| `office_key` | Chave da Diretoria | `key` | Não (máx. 1) | Sim | `/assets/items/office-key.png` |
| `gate_key` | Chave do Portão | `key` | Não (máx. 1) | Sim | `/assets/items/gate-key.png` |
| `fuse` | Fusível | `progression` | Não (máx. 1) | Sim | `/assets/items/fuse.png` |
| `note` | Bilhete | `lore` | Sim (IDs distintos) | Não | `/assets/items/note.png` |

## 2. Spawns Determinísticos no Mapa (`src/game/config/itemSpawnConfig.ts`)

| Spawn ID | Item | Ambiente (`roomId`) | Coordenadas `(x, y)` | Alcance | Regra de Coleta |
|---|---|---|---|---|---|
| `spawn-flashlight` | `flashlight` | `classroom-01` | `(605, 474)` | `42 px` | `[E]` único, libera lanterna (`100%` bateria, inicia desligada) |
| `spawn-note-initial` | `note` (`note-initial`) | `classroom-01` | `(476, 504)` | `42 px` | `[E]` único, adiciona nota e abre leitor modal pausando simulação |
| `spawn-battery-c2` | `battery` | `classroom-02` | `(1074, 470)` | `42 px` | `[E]` empilhável (+1 pilha) |
| `spawn-office-key` | `office_key` | `library` | `(628, 212)` | `42 px` | `[E]` único, destranca `office-door` |
| `spawn-battery-lib` | `battery` | `library` | `(482, 214)` | `42 px` | `[E]` empilhável (+1 pilha) |
| `spawn-fuse` | `fuse` | `computer-lab` | `(324, 172)` | `42 px` | `[E]` único, usado no `electrical-panel` |
| `spawn-battery-lab` | `battery` | `computer-lab` | `(168, 168)` | `42 px` | `[E]` empilhável (+1 pilha) |
| `spawn-gate-key` | `gate_key` | `office` | `(1214, 196)` | `42 px` | `[E]` único (acesso via `office-door` destrancada) |
| `spawn-note-office` | `note` (`note-office`) | `office` | `(1174, 196)` | `42 px` | `[E]` único, adiciona nota e abre leitor modal |

## 3. Regras de Coleta, Empilhamento, Consumo e Restrições (`InventorySystem.ts`)

- **Coleta atômica (`GameSessionManager.interactPrimary`):** valida alcance (`42 px`), linha de visão livre de paredes (`wallLineOfSightSegments`), estado da partida (`PLAYING` sem pausa e sem ocultação) e disponibilidade do spawn antes de adicionar ao inventário, desativar o sprite no cenário e atualizar os objetivos.
- **Prioridade única:** `selectPrimaryInteractable` escolhe apenas um candidato prioritário por vez para impedir que pressionar `E` abra uma porta e colete um item no mesmo acionamento.
- **Não-duplicação e limites:** itens não empilháveis (`flashlight`, `office_key`, `gate_key`, `fuse`) rejeitam adição duplicada; quantidades nunca se tornam negativas em `consumeItem()`.
- **Consumo válido:** `battery` consome `1` unidade ao pressionar `R` apenas com lanterna coletada e bateria `< 100`; `fuse` consome exatamente `1` unidade ao instalar no `electrical-panel` com energia `'OFF'`. Chaves permanecem no inventário como registro de progressão.
- **Restrições espaciais:** nenhum item é colocado nos banheiros inacessíveis; posições de interação ao lado das mesas e estantes foram validadas com busca A* no `NavigationGrid`.
