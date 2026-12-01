# Inventário e Manifesto Técnico de Assets — IMP-01

## 1. Resumo da Auditoria (Research)

Foram localizados todos os **17 arquivos PNG oficiais** após a entrega complementar de `school-logo_f0a66b8a.png`. Todos os originais permanecem preservados em `public/assets/aistudio/` e organizados sob `public/assets/`.

### Divergências e Impedimentos Identificados

1. **`school-logo.png` integrado na IMP-02 (PEND-01 resolvida):** recebido como `school-logo_f0a66b8a.png` (`1536×1024`, RGBA transparente) e copiado para `public/assets/ui/school-logo.png`, utilizado de forma independente na tela de Créditos.
2. **Nomenclatura trocada em Lucas:** o arquivo enviado como `lucas-portrait_e69dfd90.png` (`1672×941`) é na verdade a ficha de referência (`lucas-reference.png`), enquanto `lucas-portrait.png_d39e716f.png` (`1024×1536`) é o retrato vertical oficial (`lucas-portrait.png`).
3. **Spritesheets brutas (`1254×1254`) desalinhadas e com direções inconsistentes:**
   - Dimensão `1254` não é divisível por `4` (`313,5 px`), e as 4 colunas não eram espaçadas uniformemente, causando cortes caso fatiadas ingenuamente em grade fixa.
   - **Lucas:** linhas 3 e 4 olhavam ambas para a **direita** (ausência de linha para a esquerda). A normalização gerou a linha esquerda por espelhamento horizontal (`-flop`) dos frames da direita.
   - **Laura:** linhas 3 e 4 estavam invertidas (linha 3 direita, linha 4 esquerda). A normalização reordenou para o padrão `baixo / cima / esquerda / direita`.
   - **Vigia:** silhueta mais alta que os estudantes; adotou-se frame de **`80×80 px`** (`320×320` total) com alinhamento pela base dos pés para preservar proporção e estatura superior.

## 2. Tabela Completa dos 17 Assets Oficiais

| # | Asset Oficial | Arquivo Original | Dimensões Reais | Alpha | Destino Final | Processamento | Situação |
|---|---|---|---|---|---|---|---|
| 1 | `main-menu-background.png` | `main-menu-background_28493744.png` | `1672×941` | Não (RGB) | `public/assets/backgrounds/main-menu-background.png` | Cópia direta | Validado |
| 2 | `character-selection-background.png` | `character-selection-background_d0866fd1.png` | `1672×941` | Não (RGB) | `public/assets/backgrounds/character-selection-background.png` | Cópia direta | Validado |
| 3 | `game-over-background.png` | `game-over-background_946d864b.png` | `1672×941` | Não (RGB) | `public/assets/backgrounds/game-over-background.png` | Cópia direta | Validado |
| 4 | `victory-background.png` | `victory-background_146f2a3b.png` | `1671×941` | Não (RGB) | `public/assets/backgrounds/victory-background.png` | Cópia direta | Validado |
| 5 | `game-logo.png` | `game-logo_e57c9224.png` | `1774×887` | Sim (RGBA) | `public/assets/ui/game-logo.png` | Cópia direta | Validado |
| 6 | `school-logo.png` | `school-logo_f0a66b8a.png` | `1536×1024` | Sim (RGBA) | `public/assets/ui/school-logo.png` | Cópia direta | Validado |
| 7 | `lucas-reference.png` | `lucas-portrait_e69dfd90.png` | `1672×941` | Sim (RGBA, fundo escuro) | `public/assets/characters/lucas/lucas-reference.png` | Cópia e renomeação correta | Validado (somente referência) |
| 8 | `lucas-portrait.png` | `lucas-portrait.png_d39e716f.png` | `1024×1536` | Sim (RGBA) | `public/assets/characters/lucas/lucas-portrait.png` | Cópia direta | Validado |
| 9 | `lucas-spritesheet.png` | `lucas-spritesheet_10158b44.png` | `1254×1254` | Sim (RGBA) | `public/assets/characters/lucas/lucas-spritesheet.png` + `-normalized.png` (`256×256`, `64×64`) | Segmentação real + espelhamento esquerda + nearest-neighbor | Normalizado |
| 10 | `laura-reference.png` | `laura-reference_65b769f1.png` | `1672×941` | Sim (RGBA, fundo escuro) | `public/assets/characters/laura/laura-reference.png` | Cópia direta | Validado (somente referência) |
| 11 | `laura-portrait.png` | `laura-portrait_d42d7389.png` | `1024×1536` | Sim (RGBA) | `public/assets/characters/laura/laura-portrait.png` | Cópia direta | Validado |
| 12 | `laura-spritesheet.png` | `laura-spritesheet_20523f19.png` | `1254×1254` | Sim (RGBA) | `public/assets/characters/laura/laura-spritesheet.png` + `-normalized.png` (`256×256`, `64×64`) | Segmentação real + reordenação de linhas + nearest-neighbor | Normalizado |
| 13 | `vigia-reference.png` | `vigia-reference_a136a358.png` | `1671×941` | Não (RGB) | `public/assets/characters/vigia/vigia-reference.png` | Cópia direta | Validado (somente referência) |
| 14 | `vigia-spritesheet.png` | `vigia-spritesheet_4c1bf99a.png` | `1254×1254` | Sim (RGBA) | `public/assets/characters/vigia/vigia-spritesheet.png` + `-normalized.png` (`320×320`, `80×80`) | Segmentação real + frame `80×80` + nearest-neighbor | Normalizado |
| 15 | `school-map-01.png` | `school-map-01.png_10b6f957.png` | `1672×941` | Não (RGB) | `public/assets/maps/school-map-01.png` | Cópia direta | Validado |
| 16 | `collectibles-spritesheet.png` | `collectibles-spritesheet_cc1c97cf.png` | `1536×1024` | Sim (RGBA) | `public/assets/items/collectibles-spritesheet.png` + 6 PNGs `64×64` | Recorte individual em `64×64` transparente | Recortado e integrado (IMP-04) |
| 17 | `interactive-objects.png` | `interactive-objects_8c6e741b.png` | `1536×1024` | Sim (RGBA) | `public/assets/items/interactive-objects.png` + 11 PNGs em `items/objects/` | Recorte individual preservando proporções (perspectiva frontal para UI) | Recortado e integrado (IMP-04) |

## 3. Uso Ativo na IMP-04

- **`public/assets/items/` (`flashlight.png`, `battery.png`, `office-key.png`, `gate-key.png`, `fuse.png`, `note.png`):** carregados por `PreloadScene.ts` como texturas do Phaser para os sprites coletáveis (`CollectibleItem.ts`) e utilizados como ícones no HUD compacto e no modal de Inventário (`[I]`).
- **`public/assets/items/objects/` (`electrical-panel-*.png`, `cabinet-locker.png`, `door-*.png`, `main-gate-*.png`):** exibidos nos prompts contextuais (`GameScreen.tsx`) e utilizados no `ElectricalPanel.ts` / `HidingSpot.ts` como ícones contextuais sem conflito com a perspectiva top-down do mapa.
- **`public/assets/backgrounds/victory-background.png`:** tela oficial de Vitória (`VictoryScreen.tsx`) preservando o banner ilustrado e os retratos dos personagens no quadrante inferior esquerdo, posicionando os dados finais da partida e ações (`JOGAR NOVAMENTE`, `MENU PRINCIPAL`) no quadrante inferior direito sem duplicar textos da arte.
