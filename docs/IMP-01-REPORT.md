# Relatório Técnico — IMP-01 (Fundação do Projeto e Integração Inicial dos Assets)

## A. Resumo Executivo

Foi implementada a fundação modular de **A Escola Depois da Meia-Noite** (`escola-meia-noite`, v0.1.0) com React 19, TypeScript, Vite, Tailwind CSS e Phaser 3 (`3.90.0`). Os 16 arquivos PNG anexados foram preservados em `public/assets/aistudio/`, copiados para a hierarquia oficial sob `public/assets/`, auditados tecnicamente e normalizados/recortados via `scripts/normalize_assets.py`. Foram construídos o manifesto centralizado (`src/game/config/assetManifest.ts`), os parâmetros iniciais de balanceamento (`src/game/config/gameBalance.ts`), a persistência local de configurações e recordes, o gerenciador de áudio procedural via Web Audio API, a ponte React–Phaser com destruição limpa de instância, a cena técnica `BootValidationScene` e todas as telas da etapa IMP-01 (`MainMenuScreen`, `PlayTransitionScreen`, `InstructionsScreen`, `RecordsScreen`, `SettingsScreen` e `CreditsScreen`).

## B. Inventário Real dos Assets

1. `main-menu-background.png` (`1672×941`, RGB sem alpha) → `public/assets/backgrounds/main-menu-background.png` — Validado.
2. `character-selection-background.png` (`1672×941`, RGB sem alpha) → `public/assets/backgrounds/character-selection-background.png` — Validado.
3. `game-over-background.png` (`1672×941`, RGB sem alpha) → `public/assets/backgrounds/game-over-background.png` — Validado.
4. `victory-background.png` (`1671×941`, RGB sem alpha) → `public/assets/backgrounds/victory-background.png` — Validado (`1671 px` de largura).
5. `game-logo.png` (`1774×887`, RGBA transparente) → `public/assets/ui/game-logo.png` — Validado (contém o brasão do CETI Miguel Arcoverde na base).
6. `school-logo.png` — **Ausente nos anexos** (foram enviados 16 PNGs e 1 arquivo texto; o manifesto marca `ui-school-logo` como `missing-source` sem referência quebrada).
7. `lucas-reference.png` (`1672×941`, RGBA fundo escuro, enviado originalmente como `lucas-portrait_e69dfd90.png`) → `public/assets/characters/lucas/lucas-reference.png` — Validado (referência, não carregado em partida).
8. `lucas-portrait.png` (`1024×1536`, RGBA transparente, enviado como `lucas-portrait.png_d39e716f.png`) → `public/assets/characters/lucas/lucas-portrait.png` — Validado.
9. `lucas-spritesheet.png` (`1254×1254`, RGBA transparente) → `public/assets/characters/lucas/lucas-spritesheet.png` + `lucas-spritesheet-normalized.png` (`256×256`, frames `64×64`, 4×4, com linha esquerda gerada por espelhamento horizontal da direita e alinhamento pela base dos pés).
10. `laura-reference.png` (`1672×941`, RGBA fundo escuro) → `public/assets/characters/laura/laura-reference.png` — Validado (somente referência).
11. `laura-portrait.png` (`1024×1536`, RGBA transparente) → `public/assets/characters/laura/laura-portrait.png` — Validado.
12. `laura-spritesheet.png` (`1254×1254`, RGBA transparente) → `public/assets/characters/laura/laura-spritesheet.png` + `laura-spritesheet-normalized.png` (`256×256`, frames `64×64`, 4×4, com correção de espaçamento horizontal e troca das linhas esquerda/direita).
13. `vigia-reference.png` (`1671×941`, RGB sem alpha) → `public/assets/characters/vigia/vigia-reference.png` — Validado (somente referência).
14. `vigia-spritesheet.png` (`1254×1254`, RGBA transparente) → `public/assets/characters/vigia/vigia-spritesheet.png` + `vigia-spritesheet-normalized.png` (`320×320`, frames `80×80`, 4×4, dimensão dedicada para preservar altura superior aos estudantes).
15. `school-map-01.png` (`1672×941`, RGB sem alpha) → `public/assets/maps/school-map-01.png` — Validado.
16. `collectibles-spritesheet.png` (`1536×1024`, RGBA transparente) → `public/assets/items/collectibles-spritesheet.png` + 6 PNGs `64×64` (`flashlight.png`, `battery.png`, `office-key.png`, `gate-key.png`, `fuse.png`, `note.png`).
17. `interactive-objects.png` (`1536×1024`, RGBA transparente) → `public/assets/items/interactive-objects.png` + 11 recortes individuais em `public/assets/items/objects/` preservando proporção original (perspectiva frontal para UI).

## C. Validação Executada

- `npm run typecheck`: aprovado sem erros.
- `npm run lint`: aprovado sem erros ou avisos.
- `npm run test`: 4 suítes, 11 testes aprovados (`assetManifest.test.ts`, `gameBalance.test.ts`, `settingsStorage.test.ts`, `recordsStorage.test.ts`).
- `npm run build`: build de produção gerado com sucesso em `dist/`.
- Execução interativa em navegador (WebGL/Canvas ao vivo, Fullscreen e Web Audio): implementada no código e verificada estaticamente, porém não executada em navegador headless neste ambiente CLI.

## D. Próxima Etapa (IMP-02)

Pré-requisitos prontos para **IMP-02 — Seleção de personagens, movimentação e animações**:
- Retratos oficiais (`lucas-portrait.png`, `laura-portrait.png`) e background `character-selection-background.png` validados no manifesto.
- Spritesheets normalizadas em grade uniforme `4×4` com ordem padronizada (`baixo`, `cima`, `esquerda`, `direita`).
- `PhaserHost` e `GAME_BALANCE` prontos para receber a cena de seleção/introdução e o sistema de movimentação em 4 direções.
