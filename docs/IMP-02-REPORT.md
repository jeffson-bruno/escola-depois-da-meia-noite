# Relatório Técnico — IMP-02 (Seleção de Personagens, Movimentação e Animações)

## A. Resumo Executivo

Foi executada a etapa **IMP-02**, resolvendo a pendência de ativo institucional (`school-logo.png`), validando os spritesheets normalizados e implementando o fluxo completo: **Menu Principal → Seleção de Personagens (`Lucas` ou `Laura`) → Introdução Narrativa → `PreloadScene` → `SchoolScene`** com movimentação em 4 direções, diagonal normalizada, corrida, animações (`IDLE`, `WALK`, `RUN`), câmera seguindo o jogador, pausa (`Esc`), reinício sem duplicação de instância e diagnóstico `F2` em desenvolvimento.

## B. Resolução das Pendências da IMP-01

- **PEND-01 (`school-logo.png`):** Arquivo `school-logo_f0a66b8a.png` (`1536×1024`, PNG RGBA transparente) copiado para `public/assets/ui/school-logo.png`, catalogado como `validated` em `src/game/config/assetManifest.ts` e exibido de forma independente em `CreditsScreen.tsx`.
- **PEND-02 (Validação em navegador):** Neste ambiente CLI não há binário de navegador (`chromium`, `google-chrome` ou `playwright` ausentes); portanto, os cenários interativos CT-01 a CT-10 em navegador permanecem registrados como **NÃO VERIFICADOS**, mantendo rigor factual.
- **PEND-03 (Spritesheets normalizados):** Validados via ImageMagick:
  - `lucas-spritesheet-normalized.png`: `256×256`, frames `64×64`, 16 frames, RGBA transparente.
  - `laura-spritesheet-normalized.png`: `256×256`, frames `64×64`, 16 frames, RGBA transparente.
  - `vigia-spritesheet-normalized.png`: `320×320`, frames `80×80`, 16 frames, RGBA transparente.

## C. Parâmetros Espaciais, Câmera e Animações

- **Resolução do mundo (`school-map-01.png`):** `1672 × 941 px` (limites externos aplicados via `physics.world.setBounds(0, 0, 1672, 941)`).
- **Posição inicial na Sala de Aula 01:** `(595, 550)` — área livre entre a coluna direita de carteiras, a mesa do professor e a porta de saída da sala.
- **Escala visual dos personagens:** `0.65` (aprox. `21 × 38 px` visíveis para encaixe proporcional às carteiras e vãos de porta de `~40 px`).
- **Corpo físico (região dos pés):** `24 × 14 px` com offset `(20, 48)` no espaço de frame `64×64` (equivalente a `~15,6 × 9,1 px` no mundo após escala `0.65`).
- **Câmera:** `zoom = 1.5`, `roundPixels = true`, `startFollow(..., true, 0.14, 0.14)` e `setBounds(0, 0, 1672, 941)` (área visível `~640×360 px` no viewport `960×540`, sem exibir áreas vazias fora do mapa).
- **Velocidades (`GAME_BALANCE`):** caminhada `120 px/s`, corrida `190 px/s`.
- **Animações:**
  - `IDLE`: frame estático neutro (`down: 0`, `up: 4`, `left: 8`, `right: 12`).
  - `WALK`: ciclos `[0..3]`, `[4..7]`, `[8..11]`, `[12..15]` a `8 FPS`.
  - `RUN`: mesmos ciclos a `12 FPS`.

## D. Limitações Temporárias da IMP-02

- **Colisões internas ausentes:** atravessar paredes internas e móveis é uma limitação temporária intencional desta etapa, prevista para **IMP-03**.
- **Consumo de energia (stamina), lanterna dinâmica, inventário, portas interativas e IA do Vigia:** não fazem parte do escopo da IMP-02 e serão implementados nas etapas IMP-03 a IMP-05.

## E. Validação Executada

- `npm run typecheck`: aprovado (0 erros).
- `npm run lint` (`eslint .`): aprovado (0 erros, 0 avisos).
- `npm run test` (`vitest run`): 7 arquivos, **25 testes aprovados** (11 da IMP-01 + 14 novos na IMP-02).
- `npm run build` / `compile_applet`: aprovado.
- Navegador headless / preview manual: **NÃO VERIFICADO** neste ambiente CLI.
