# Sistema de Iluminação Ambiental e Lanterna — A Escola Depois da Meia-Noite (IMP-04 / IMP-04.1 / BUG-IMP04-002 / IMP-05)

## 1. Técnica Utilizada e Remoção de Bandas Discretas

O sistema (`src/game/systems/lighting/LightingSystem.ts` + `src/game/systems/lighting/lightingModel.ts`) implementa escuridão noturna, visibilidade ambiental contínua e lanterna direcional diretamente no motor Phaser 3 (`depth: 40`):

- Substitui as bandas poligonais discretas por duas **texturas de gradiente contínuo pré-geradas em canvas offscreen** uma única vez na construção da cena (`createSmoothGradientTextures()`):
  1. `ambientTextureKey`: gradiente radial contínuo (`createRadialGradient`) ao redor do jogador.
  2. `beamTextureKey`: gradiente radial contínuo desde `r = 0 px` até `220 px` com feathering angular suave (`55°`) para o cone da lanterna direcional.
- A cada frame, cada fonte de luz é desenhada em uma `lightBufferRT` intermediária reutilizável (`512 × 512`, **explicitamente com `.setOrigin(0, 0)`**), recortada nas áreas ocultas por paredes e portas fechadas usando quadriláteros de sombra gerados por `buildShadowQuadsFromRays(...)`, e então apagada da `darknessLayer` (`RenderTexture` dimensionada para `cam.worldView` + `16 px` de margem, também com `.setOrigin(0, 0)`).
- Compatível com **WebGL** e **Canvas 2D** (`Phaser.AUTO`), sem alocação contínua de texturas ou novos objetos gráficos no `update()`, preservando os menus e HUD React 100% nítidos acima do Canvas.

## 2. Configuração Ambiental e da Lanterna (`src/game/config/lightingConfig.ts`)

| Parâmetro | Valor Vigente | Descrição |
|---|---|---|
| `powerState` | `'OFF'` | Escola sem energia elétrica no início da partida |
| `powerOffDarknessOpacity` | `0.90` | Opacidade noturna inicial com energia desligada |
| `powerRestoredDarknessOpacity` | `0.50` | Opacidade após restabelecer energia (mantém clima noturno e relevância da lanterna) |
| `restoreTransitionDurationMs` | `1200` | Transição suave de escuridão (`stepTransition`) com oscilação sutil não estroboscópica ao ligar o quadro |
| `ambientRadius` | `65 px` | Raio da visibilidade ambiental mínima ao redor do jogador |
| `ambientInnerRadius` | `22 px` | Núcleo de maior clareza imediata |
| `ambientLightIntensity` | `0.85` | Intensidade da luz mínima (continua ativa com lanterna desligada ou bateria zerada) |
| `flashlightRange` | `220 px` | Alcance máximo do cone da lanterna |
| `flashlightConeAngleDegrees` | `55°` | Abertura do feixe direcional |
| `flashlightIntensity` | `0.95` | Intensidade máxima do feixe (atenuada suavemente em bateria baixa/crítica) |
| `beamRayCount` | `72` | Quantidade base de raios do cone direcional + raios nos vértices próximos |

## 3. Pipeline de Coordenadas, Origem na Mão e Direcionamento Autoritativo (`BUG-IMP04-001` + `BUG-IMP04-002`)

1. **Âncora e emissor da lanterna (`computePlayerFlashlightAnchors` + `computeFlashlightEmitterOrigin`):**
   - `safeAnchor` permanece no centro exato do collider físico dos pés (`player.getExactBodyBounds()`), sempre em área válida de navegação para a luz ambiental de `65 px`.
   - `handBase` posiciona-se na altura da mão/tórax do sprite (`sprite.y + 5.2 px` em `visualScale = 0.65`, compatível com Lucas e Laura), avançando `+6 px` na direção de mira e passando por raycast desde `safeAnchor` contra paredes/portas fechadas (`clampedDist = hit - 1.5 px`) para garantir que o emissor **nunca vaze para o outro lado de paredes ou portas fechadas**.
2. **Direcionamento em passo único (`resolveFlashlightAimState` — correção do `BUG-IMP04-002`):**
   - **Causa raiz anterior:** `SchoolScene.updateLightingFromPlayer` executava cálculo em dois passos: (a) mirava de `handBase` para `pointerWorld`, avançava o emissor `+6 px` e (b) **recalculava** `aimAtPoint(beamOrigin, pointerWorld)` em seguida. Quando o cursor estava próximo do personagem (`<= 6 px` de `handBase`, especialmente sob zoom `1.5×` ou durante movimentação), `beamOrigin` ultrapassava `pointerWorld` e o segundo `atan2` **invertia o feixe em 180°** para o lado oposto.
   - **Solução definitiva:** `resolveFlashlightAimState` calcula `Math.atan2(pointerWorld.y - handBase.y, pointerWorld.x - handBase.x)` em **passo único autoritativo**, preservando o último ângulo válido em zona morta central (`deadzoneRadiusPx = 2 px`) e mantendo o emissor colinear ao vetor real até o cursor (Direita `0°`, Abaixo `90°`, Esquerda `±180°`, Acima `-90°`), independentemente da direção de caminhada ou animação do sprite (Lucas e Laura).
   - **Limitação visual documentada:** o spritesheet oficial 4×4 (`64×64`) possui apenas 4 direções cardinais de corpo, sem sprite separado para braço articulado em 360°; a ancoragem existente (`handBase`) e o feixe luminoso seguem continuamente o cursor em 360° sem redesenhar os assets oficiais.
3. **Conversão mouse tela -> mundo:**
   - Eventos `pointermove` e `pointerdown` ativam a mira pelo mouse; `screenPointerToWorld(...)` usa `cam.scrollX`, `cam.scrollY`, `cam.zoom (1.5×)` e dimensões reais da câmera para reprojetar continuamente o cursor a cada frame, mesmo quando o mouse permanece parado e o personagem/câmera se movem.
   - Antes do primeiro movimento do mouse na partida ou após reinício, o feixe aponta na direção atual do sprite (`up`, `down`, `left`, `right`).
4. **Alinhamento `lightBufferRT` -> `darknessLayer` (preservação do `BUG-IMP04-001`):**
   - `lightBufferRT.setOrigin(0, 0)` e `darknessLayer.setOrigin(0, 0)` são mantidos integralmente; `worldOriginToBufferErasePosition(worldX, worldY, layerRect.x, layerRect.y, 256)` recorta exatamente `(worldX, worldY)` no mundo sem offset de `-256 px`.
5. **Sincronização pós-física (`Phaser.Scenes.Events.POST_UPDATE`):**
   - O cálculo de mira e a renderização de `LightingSystem.update(...)` executam em `POST_UPDATE` (após `Arcade.World.postUpdate`), além das chamadas imediatas no `create()` e no `restartSession()`.

## 4. Integração com Percepção do Vigia (IMP-05)

- `GameSessionManager.setFlashlightBeamOrigin(beamOrigin)` expõe a origem real do emissor dentro de `getVigiaQuerySnapshot()`.
- `VigiaPerceptionSystem` (`evaluateFlashlightBeamPerception`) avalia a percepção luminosa **exclusivamente por geometria e raycasting** (zero leitura de pixels da GPU / `RenderTexture`), verificando se o feixe ativo atinge o Vigia sem oclusão ou se pontos iluminados dentro do cone (`computeDirectionalBeamRays`) entram no campo de visão desobstruído do Vigia (`INVESTIGATE` rumo à origem da luz).

## 5. Estados da Lanterna e Diagnóstico DEV (`F4` / `F6` / `F7`)

- `computeDirectionalBeamRays` e `computeVisibilityRays` compartilham os mesmos segmentos bloqueadores derivados de `CollisionSystem` (paredes, limites externos e portas `CLOSED`/`LOCKED`). Portas abertas (`OPEN`) propagam o feixe imediatamente pelo vão.
- Em bateria baixa (`<= 20%`) ou crítica (`<= 10%`), o feixe aplica modulação senoidal suave (sem flashes estroboscópicos); ao atingir `0%` ou entrar em esconderijo (`H`), desliga automaticamente preservando a visibilidade mínima ambiental (`65 px`).
- Exclusivamente em `import.meta.env.DEV`:
  - `F4`: alterna a camada de escuridão para inspeção visual do mapa.
  - `F6`: exibe diagnóstico visual da lanterna (origem real do feixe, posição do mouse no mundo, linha origem -> mouse, cone de visibilidade e limites da `darknessLayer`).
  - `F7`: exibe diagnóstico da IA do Vigia sem interferir nos atalhos anteriores.
