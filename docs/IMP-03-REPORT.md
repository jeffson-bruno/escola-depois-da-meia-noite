# Relatório Técnico — IMP-03: Mapa, Colisões, Portas, Navegação e Iluminação Ambiental

## 1. Resumo da Etapa

A etapa **IMP-03** resolveu estruturalmente o mapeamento físico do cenário `public/assets/maps/school-map-01.png` (`1672 × 941 px`), implantou colisões reais no sistema Phaser Arcade Physics para paredes, limites externos, móveis e portas dinâmicas (`PROBLEMA-001`), construiu a grade de navegação (`8 × 8 px`) com algoritmo A* reutilizável para o futuro Vigia e antecipou o sistema de iluminação ambiental noturna com bloqueio de visão por raycasting desde o primeiro frame (`PROBLEMA-002`).

## 2. Baseline da IMP-02

Executado antes das modificações da IMP-03:

- `npm run typecheck`: aprovado (0 erros).
- `npm run lint`: aprovado (0 erros).
- `npm run test`: 7 arquivos, 25 testes aprovados.
- `npm run build`: aprovado (`vite build`).

## 3. Auditoria Espacial e Colisões

- **Mapa oficial:** `1672 × 941 px`, preservado intacto em `public/assets/maps/school-map-01.png`.
- **Convenção única:** canto superior esquerdo `(x, y)` com `(width, height)` em coordenadas do mundo.
- **Corpos estáticos (`STATIC_COLLIDERS`):** 93 definições (37 paredes, 31 móveis, 21 obstáculos, 4 limites externos), todas gerando corpos `Phaser.Physics.Arcade.StaticBody` reais em `CollisionSystem`.
- **Portas e portão dinâmicos (`SCHOOL_DOORS`):** 8 entidades `Door` (`classroom-01-door`, `classroom-02-door`, `lab-door`, `library-door`, `office-door`, `electrical-door`, `front-entrance-door`, `main-gate`).
- **Spawn inicial:** `(595, 550)` mantido na `Sala de Aula 01`, verificado livre de obstáculos e próximo à `classroom-01-door`.
- **Imagem de diagnóstico gerada a partir das coordenadas reais:** `docs/diagnostics/school-collision-map.png`.

## 4. Navegação A* e Iluminação Ambiental

- **Grade de navegação:** `209 × 118` células de `8 × 8 px` (`24.662` células totais; `8.222` transitáveis e `16.440` bloqueadas no estado inicial), com verificação de folga física da entidade (`16 × 10 px` jogador; `20 × 14 px` Vigia), atualização incremental por porta alterada e prevenção de corte de quina diagonal no A*.
- **Iluminação ambiental:** `RenderTexture` única em espaço do mundo (`darknessOpacity: 0.90`, `ambientRadius: 65 px`, `ambientInnerRadius: 22 px`, `powerState: 'OFF'`), compatível com WebGL e Canvas 2D, com raycasting (`computeVisibilityRays`) bloqueado por paredes e portas fechadas/trancadas, sem escurecer HUD ou menus React.
- **Depuração (`DEV` apenas):** `F2` (colliders, portas, alcances, corpo do jogador, FPS), `F3` (grade de navegação na viewport) e `F4` (alternar iluminação para inspeção).

## 5. Resultados Técnicos Registrados após as Alterações

*(Valores atualizados e confirmados na validação final antes da entrega).*

- **Testes automatizados (`vitest run`):** 11 arquivos, **43 testes aprovados** (25 preservados da IMP-02 + 18 novos nas suítes `collisionGeometry.test.ts`, `doors.test.ts`, `navigation.test.ts`, `lighting.test.ts`).
- **Validação em navegador (`CT-03-01` a `CT-03-15`):** **NÃO VERIFICADO** no ambiente CLI devido à ausência de binário de navegador/Playwright no container; roteiro completo de validação manual disponibilizado para conferência no preview.
