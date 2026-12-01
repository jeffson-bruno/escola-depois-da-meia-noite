# Mapeamento Espacial da Escola — `school-map-01.png` (IMP-03)

## 1. Dimensões e Convenção de Coordenadas

- **Asset oficial:** `public/assets/maps/school-map-01.png` (preservado integralmente sem alteração destrutiva).
- **Dimensões reais:** `1672 × 941 px`.
- **Origem:** canto superior esquerdo `(0, 0)`, eixo `X` crescente para a direita e eixo `Y` crescente para baixo.
- **Convenção adotada nos módulos:** todo retângulo lógico (`StaticColliderDefinition`, `DoorDefinition`, `RoomDefinition`) declara `(x, y)` como seu **canto superior esquerdo**, acompanhado de `width` e `height` em pixels do mundo (independentes do zoom `1.5×` da câmera).

## 2. Posição Inicial do Jogador

- **Ambiente:** `Sala de Aula 01` (`classroom-01`).
- **Coordenada mantida:** `x: 595, y: 550` (`SCHOOL_WORLD_CONFIG.spawn`).
- **Corpo físico nos pés em spawn:** `x: 587,2..602,8`, `y: 560,4..569,5` (`15,6 × 9,1 px`).
- **Validação espacial:** livre de paredes, carteiras, mesa do professor e da `classroom-01-door` (`618..656, 532..546`), validada automaticamente em `tests/collisionGeometry.test.ts` e na grade de navegação (`tests/navigation.test.ts`).

## 3. Ambientes Identificados (`src/game/config/mapLayout.ts`)

| ID | Nome | Região Principal `(x, y, w × h)` | Portas Associadas | Acessível na IMP-03 |
|---|---|---|---|---|
| `classroom-01` | Sala de Aula 01 | `362, 408, 294 × 190` (+ vestíbulo `618, 532, 38 × 90`) | `classroom-01-door` | Sim (após abrir porta) |
| `classroom-02` | Sala de Aula 02 | `1022, 408, 314 × 190` (+ vestíbulo `1022, 532, 36 × 90`) | `classroom-02-door` | Sim (após abrir porta) |
| `computer-lab` | Laboratório de Informática | `80, 44, 362 × 208` | `lab-door` | Sim (após abrir porta) |
| `library` | Biblioteca | `468, 44, 242 × 208` | `library-door` | Sim (porta inicia aberta) |
| `bathrooms` | Banheiros (Masc. / Fem.) | `726, 70, 348 × 182` | `—` | Não (divergência da arte) |
| `office` | Diretoria | `1098, 42, 256 × 210` | `office-door` | Não (trancada: `office_key`) |
| `electrical-room` | Sala Elétrica | `1376, 72, 226 × 180` | `electrical-door` | Sim (após abrir porta) |
| `corridors` | Corredores | `114, 308, 1488 × 94` (+ alas `166, 402` e `1356, 402`) | `lab-door`, `library-door`, `office-door`, `electrical-door` | Sim |
| `courtyard` | Pátio Central | `676, 374, 326 × 252` (+ vestíbulo frontal `796, 626, 80 × 132`) | `classroom-01-door`, `classroom-02-door`, `front-entrance-door` | Sim |
| `main-gate-area` | Área do Portão Principal | `220, 776, 1220 × 80` | `front-entrance-door`, `main-gate` | Sim (até o portão trancado) |

## 4. Portas e Passagens (`src/game/config/doorConfig.ts`)

| ID | Ambiente | Coordenadas `(x, y)` | Dimensões `(w × h)` | Estado Inicial | Requisito Futuro |
|---|---|---|---|---|---|
| `classroom-01-door` | `classroom-01` | `618, 532` | `38 × 14` | `CLOSED` | — |
| `classroom-02-door` | `classroom-02` | `1022, 532` | `36 × 14` | `CLOSED` | — |
| `lab-door` | `computer-lab` | `366, 266` | `52 × 16` | `CLOSED` | — |
| `library-door` | `library` | `672, 266` | `42 × 16` | `OPEN` | — |
| `office-door` | `office` | `1292, 266` | `42 × 16` | `LOCKED` | `office_key` |
| `electrical-door` | `electrical-room` | `1446, 266` | `52 × 16` | `CLOSED` | — |
| `front-entrance-door` | `main-gate-area` | `796, 758` | `80 × 16` | `OPEN` | — |
| `main-gate` | `main-gate-area` | `724, 856` | `226 × 32` | `LOCKED` | `gate_key` + energia |

## 5. Divergências Encontradas no Mapa Oficial

1. **Banheiros sem vãos na parede do corredor (`y = 252..308`):** na arte rasterizada de `school-map-01.png`, o Banheiro Masculino e o Banheiro Feminino aparecem desenhados atrás de uma parede verde contínua, sem aberturas de porta para o corredor. Conforme diretriz de fidelidade espacial, a parede foi mantida fechada sem inventar passagens artificiais, deixando `bathrooms` documentado como inacessível.
2. **Vestíbulos das Salas 01 e 02:** na arte original, os vãos das portas das duas salas de aula terminam contra a fachada sul (`y = 626`). Para garantir saída real da Sala 01 e acesso à Sala 02 sem alterar `school-map-01.png`, a `SchoolScene` compõe não destrutivamente dois limiares de piso (`656..676, 578..622` e `1002..1022, 578..622`) ligando cada vestíbulo ao pátio central.
3. **Passagem sob a marquise `"CETI Miguel Arcoverde"`:** a fachada frontal possui porta dupla de vidro (`y = 758`) abaixo da placa superior. Foi aberta uma passagem de vestíbulo (`796..876, 626..776`) com recorte não destrutivo da marquise em camada de foreground (`depth: 16`) para que o jogador atravesse naturalmente entre o pátio interno e a área do portão principal.
4. **Representação visual frontal dos assets em `public/assets/items/objects/`:** os recortes de portas, portão, quadro elétrico e armário possuem perspectiva frontal incompatível com sobreposição direta no mapa top-down; portanto, são usados como ícones contextuais nos prompts e HUD (`GameScreen`), enquanto portas, quadro e esconderijos no mundo usam representação top-down coerente.
5. **Ajuste de profundidade visual no Laboratório de Informática (`IMP-04`):** além da redução das caixas de colisão da estante (`lab-bookshelf-south`) e do rack (`lab-server-rack`) para liberar os pés na base, `SchoolScene.ts` recorta e renderiza as porções superiores do monitor oeste e do vaso sul em `depth: 16`, permitindo que o jogador passe visualmente atrás das extremidades altas.

## 6. Elementos de Sobrevivência no Mapa (IMP-04)

- **Itens coletáveis (`ITEM_SPAWN_CONFIG` — `src/game/config/itemSpawnConfig.ts`):** 9 spawns determinísticos distribuídos sobre mesas, carteiras e estantes em `classroom-01` (`Lanterna`, `Bilhete inicial`), `classroom-02` (`Pilhas`), `library` (`Chave da Diretoria`, `Pilhas`), `computer-lab` (`Fusível`, `Pilhas`) e `office` (`Chave do Portão`, `Memorando da Diretoria`). Coordenadas detalhadas em `docs/INVENTORY-SYSTEM.md`.
- **Quadro Elétrico (`ELECTRICAL_PANEL_CONFIG`):** `id: 'electrical-panel'` em `electrical-room` (`x: 1378, y: 140, width: 52, height: 100`, alcance `42 px`).
- **Esconderijos (`HIDING_SPOT_CONFIG`):** 4 locais distribuídos (`hide-corridor-west-lockers`, `hide-lab-cabinet`, `hide-library-corner`, `hide-electrical-racks`), todos fora dos banheiros inacessíveis e com pontos de saída validados no `NavigationGrid`. Coordenadas detalhadas em `docs/SURVIVAL-SYSTEM.md`.
- **Região Física de Saída (`EXIT_ZONE_CONFIG`):** `x: 724, y: 896, width: 226, height: 45`, situada fisicamente após o `main-gate` (`y: 856..888`), inacessível antes da abertura válida do portão.

## 7. Imagem de Diagnóstico

O mapa de diagnóstico gerado diretamente a partir de `collisionConfig.ts`, `doorConfig.ts` e `worldConfig.ts` encontra-se em `docs/diagnostics/school-collision-map.png`.
