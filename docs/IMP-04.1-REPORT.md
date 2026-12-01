# Relatório Técnico — Hotfix IMP-04.1 (`BUG-IMP04-001`): Renderização e Posicionamento da Lanterna

## 1. Resumo Executivo

Este relatório documenta o diagnóstico, a correção e a validação técnica do defeito **BUG-IMP04-001** em *A Escola Depois da Meia-Noite* (`IMP-04.1`), no qual o feixe direcional da lanterna não emergia da mão do personagem e uma mancha de iluminação aparecia deslocada distante do jogador após a coleta e ativação (`F`). Todas as restrições obrigatórias da etapa foram respeitadas sem reconstruir o projeto, alterar o mapa/assets oficiais, remover raycasting/colisões ou iniciar a implementação do Vigia (`IMP-05`).

## 2. Identificação do Defeito (`BUG-IMP04-001`)

- **Sintoma observado:** O jogador coletava a lanterna, ligava/desligava via tecla `F` com dreno normal de bateria (`0.55/s`), porém nenhum feixe luminoso nascia próximo ao personagem e uma iluminação aparecia deslocada para longe de sua posição.
- **Comportamento esperado:** O feixe luminoso deve originar-se próximo à mão do personagem (Lucas e Laura), acompanhar continuamente seu movimento, o scroll e o zoom da câmera (`1.5×`), mirar em 360° na direção real do cursor no mundo e ser bloqueado por paredes e portas fechadas/trancadas.

## 3. Causa Raiz Comprovada (Motor Phaser 3.90.0)

A inspeção do código-fonte do projeto e dos módulos internos do Phaser `3.90.0` revelou duas causas principais e fatores contribuintes:

1. **Causa Raiz Primária — Origem padrão `(0.5, 0.5)` da `lightBufferRT` provocando deslocamento fixo de `(-256, -256)` px no mundo (`src/game/systems/lighting/LightingSystem.ts`):**
   - Em Phaser 3 (`Phaser.GameObjects.RenderTexture` estende `Phaser.GameObjects.Image`), toda `RenderTexture` nasce com `originX = 0.5` e `originY = 0.5`.
   - Enquanto `darknessLayer` recebia `.setOrigin(0, 0)`, o buffer intermediário `lightBufferRT` (`512 × 512`, `BUFFER_CENTER = 256`) era instanciado via `scene.make.renderTexture(..., false)` **sem `.setOrigin(0, 0)`**.
   - Ao executar `darknessLayer.erase(lightBufferRT, localOriginX - 256, localOriginY - 256)`, `DynamicTexture.batchGameObject` posiciona o centro `(256, 256)` de `lightBufferRT` nas coordenadas passadas — deslocando tanto a luz ambiental quanto o feixe da lanterna em **`(-256, -256)` pixels no espaço do mundo** (para cima e à esquerda do jogador, fora da área esperada ao redor da mão).
2. **Causa Raiz Secundária — Origem nos pés arredondada e atualização pré-física (`src/game/entities/Player.ts` e `src/game/scenes/SchoolScene.ts`):**
   - `SchoolScene.update()` calculava mira e iluminação **antes** do ciclo completo de resolução física do `Arcade.World` (`POST_UPDATE`), utilizando `getBodyBounds()` com `Math.round` no centro da hitbox dos pés em vez da altura da mão/tórax com proteção contra vazamento em paredes.
   - O listener de ponteiro escutava apenas `pointermove` (sem `pointerdown`), e `beamTex` iniciava o gradiente radial em `r = 6 px` em vez de `r = 0 px`.

## 4. Pipeline de Coordenadas e Solução Implementada

1. **Correção do buffer (`LightingSystem.ts`):**
   - `this.lightBufferRT` passa a chamar `.setOrigin(0, 0)` na criação.
   - Adicionado `computeCameraLayerRect(cam)` derivado diretamente de `cam.scrollX`, `cam.scrollY`, `cam.zoom`, `cam.width` e `cam.height`, redimensionando `darknessLayer` dinamicamente quando necessário e mantendo atualização imediata inclusive após `centerOn()` em `restartSession()`.
   - Aplicado `worldOriginToBufferErasePosition(worldX, worldY, layerRect.x, layerRect.y, BUFFER_CENTER)` garantindo que o centro `(256, 256)` do buffer recorte exatamente `(worldX, worldY)` no mundo (zero offset residual de `-256 px`, zero transform duplicada).
   - Gradiente radial de `beamTex` iniciado em `r = 0 px` para emissão contínua desde a ponta da lanterna.
2. **Âncora na mão com bloqueio por raycast (`lightingModel.ts` + `Player.ts`):**
   - `Player.getExactBodyBounds()` expõe coordenadas físicas sem arredondamento.
   - `computePlayerFlashlightAnchors(spriteX, spriteY, exactBody, visualScale)` separa `safeAnchor` (centro exato do collider dos pés, para a luz ambiental de `65 px`) e `handBase` (`sprite.y + 5.2 px` para `visualScale = 0.65`, compatível com Lucas e Laura).
   - `computeFlashlightEmitterOrigin(...)` avança `+6 px` na direção da mira e executa raycast desde `safeAnchor` contra paredes e portas fechadas, limitando em `hit - 1.5 px` para que o feixe jamais atravesse paredes/portas quando o jogador encostar nelas.
3. **Sincronização pós-física (`SchoolScene.ts`):**
   - Registro de `handlePostPhysicsUpdate` no evento `Phaser.Scenes.Events.POST_UPDATE` (executado após `Arcade.World.postUpdate`), além das chamadas imediatas no `create()` e no `restartSession()`.
   - Escuta de `pointermove` e `pointerdown` para conversão precisa tela -> mundo via `cameras.main.getWorldPoint(pointer.x, pointer.y)` (e função pura `screenPointerToWorld`).

## 5. Diagnóstico Visual em Desenvolvimento (`F6`)

Exclusivamente sob `import.meta.env.DEV` (sem impactar produção, HUD oficial ou atalhos `F2`, `F3`, `F4`), foi adicionado o atalho **`F6`** em `SchoolScene.ts` exibindo em overlay gráfico e painel textual:
- Posição do sprite do jogador, collider físico e âncora segura (`safeAnchor`).
- Posição exata da origem do feixe (`beamOriginX`, `beamOriginY`).
- Posição do mouse no espaço do mundo e linha ligando origem do feixe ao mouse.
- Polígono/raios do cone de visibilidade da lanterna (`computeFlashlightRays`).
- Limites e origem da `darknessLayer`, além de `zoom`, `scroll` e `worldView` da câmera.

## 6. Arquivos Modificados e Criados

- **Modificados:**
  - `src/game/types/lighting.ts` (`LightingLayerBounds`, `beamOriginX/Y`, `layerBounds` em `LightingStatusSnapshot`).
  - `src/game/systems/lighting/lightingModel.ts` (`computePlayerFlashlightAnchors`, `computeFlashlightEmitterOrigin`, `screenPointerToWorld`, `computeDarknessLayerRect`, `worldOriginToBufferErasePosition`, separação `origin` vs `beamOrigin` no `LightingModel`).
  - `src/game/systems/lighting/LightingSystem.ts` (`lightBufferRT.setOrigin(0, 0)`, `computeCameraLayerRect`, gradiente radial desde `r = 0`, assinatura com `beamOriginX/Y`).
  - `src/game/entities/Player.ts` (`getExactBodyBounds()`).
  - `src/game/scenes/SchoolScene.ts` (mira com origem na mão protegida por raycast, sincronização em `POST_UPDATE`, listener `pointerdown`, diagnóstico DEV `F6`).
  - `tests/lighting.test.ts` (preservação dos 3 testes existentes + 5 novos testes de regressão da IMP-04.1).
  - `docs/LIGHTING-SYSTEM.md` (documentação atualizada do pipeline de coordenadas e diagnóstico `F6`).
- **Criado:**
  - `docs/IMP-04.1-REPORT.md` (este relatório técnico).

## 7. Testes Automatizados Adicionados e Preservados

Em `tests/lighting.test.ts` (agora com **8 testes**, elevando o total da suíte para **64 testes em 15 arquivos**):
1. Estado inicial da iluminação e lanterna indisponível antes da coleta (preservado).
2. Transição gradual ao restaurar energia para `0.50` e `reset()` (preservado).
3. Bloqueio do cone por paredes/portas fechadas e passagem ao abrir porta (preservado).
4. Cálculo de origem na mão para **Lucas e Laura** (`visualScale = 0.65`) e clamping por raycast contra parede/porta fechada para evitar vazamento.
5. Conversão tela -> mundo (`screenPointerToWorld`) com `scroll != 0` e múltiplos fatores de `zoom` (`0.75`, `1.5`, `2.0`).
6. Alinhamento exato `darknessLayer` <-> `lightBufferRT` (`origin (0, 0)`) reconstruindo exatamente `(beamOriginX, beamOriginY)` sem offset de `-256 px` nem transformação duplicada.
7. Direcionamento contínuo nos 4 quadrantes (`360°`) acompanhando deslocamento simultâneo de jogador e câmera.
8. Estados de lanterna antes da coleta, desligada (`F`), sem bateria (`0%`), escondido (`H`), pausa, recarga (`R`) e reinício completo (`reset`).

## 8. Resultados de Build, Tipagem, Lint e Testes

Executados após as alterações finais com saída limpa:
- `npm run typecheck` (`tsc --noEmit`): **0 erros**.
- `npm run lint` (`eslint .`): **0 erros / 0 avisos**.
- `npm run test` (`vitest run`): **15 arquivos, 64 testes aprovados (64/64)**.
- `npm run build` (`vite build`): **aprovado (`dist/` gerado sem erros)**.

## 9. Verificações Manuais em Navegador (`CT-041-01` a `CT-041-15` / `CA-041-18`)

- **Classificação honesta no ambiente sandbox:** **`NÃO VERIFICADO`** em navegador real/headless neste ambiente porque não há binário Chromium/Google Chrome/Playwright instalado para renderização WebGL/Canvas ao vivo.
- **Como validar manualmente no preview/local:**
  1. Executar `npm run dev` (ou `npm run preview`) e iniciar uma partida com **Lucas** e depois com **Laura**.
  2. Coletar a lanterna e pressionar **`F`**: verificar o feixe cônico (`55°`, `220 px`) emergindo próximo à mão e girando em 360° rumo ao cursor.
  3. Pressionar **`F6`** (modo DEV) para confirmar alinhamento visual entre jogador, `Origem Feixe`, linha até `Mouse Mundo`, cone de visibilidade e limites da `darknessLayer`, sem offset deslocado.
  4. Testar caminhada/corrida nas 4 direções com câmera em movimento, aproximação em paredes/portas fechadas (sem vazamento), abertura de portas (`E`), esconderijo (`H`), pausa (`Esc`), esgotamento/recarga (`R`), energia restaurada e reinício completo.

## 10. Impacto sobre Sistemas Existentes (`IMP-01` a `IMP-04`)

- Nenhuma alteração em layout/colisões do mapa, navegação A*, regras de inventário, dreno de bateria (`0.55/s`), stamina, objetivos (`OBJ-01..08`), esconderijos, tela de Vitória ou transições líquidas (`DarkLiquidTransition`).
- Parâmetros oficiais da iluminação (`range: 220 px`, `coneAngleDegrees: 55°`, `intensity: 0.95`, `beamRayCount: 72`, `ambientRadius: 65 px`, `powerOff: 0.90`, `powerRestored: 0.50`) integralmente preservados.

## 11. Riscos Residuais e Limites Conhecidos

- Embora todas as funções puras de transformação de coordenadas, clamping por raycast, ângulos e estados de sessão estejam cobertas por testes automatizados, a renderização final WebGL/Canvas de `RenderTexture.erase` e a inspeção ocular dos casos `CT-041-01..15` dependem de execução interativa no navegador do usuário.

## 12. Status Final da Etapa

- **Hotfix `IMP-04.1` (`BUG-IMP04-001`):** Implementado, tipado, lintado, compilado e coberto por 64 testes unitários/regressão aprovados; **aguardando validação visual manual no navegador e autorização explícita antes de iniciar a `IMP-05` (Vigia)**.
