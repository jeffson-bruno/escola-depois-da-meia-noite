# Relatório Técnico — IMP-04: Sobrevivência, Lanterna, Inventário, Objetivos, Remoção do Ranking e Transições

## 1. Resumo da Etapa

A etapa **IMP-04** completou o ciclo jogável completo de exploração e fuga em *A Escola Depois da Meia-Noite* sem dependência de backend ou ranking competitivo: removeu definitivamente a funcionalidade de recordes/ranking, implantou a transição líquida escura (`DarkLiquidTransition`) sincronizada ao `GAME_READY` da `SchoolScene`, corrigiu as duas pendências visuais herdadas da `IMP-03` (sobreposição no Laboratório de Informática e bandas discretas na iluminação), implementou inventário e coleta determinística, lanterna direcional por raycasting + bateria/pilhas, stamina limitada, chaves e desbloqueio sincronizado da Diretoria e do Portão Principal, quadro elétrico com fusível e transição noturna suave (`0.50`), sistema de objetivos não-lineares (`OBJ-01..08`), 4 esconderijos (`H`), HUD compacto de sobrevivência, tela oficial de Vitória e contratos preparados para a IA do Vigia (`IMP-05`).

## 2. Baseline da IMP-03 e Pendências Resolvidas

- **Baseline anterior (`IMP-03`):** 11 arquivos de teste, 43 testes aprovados, `typecheck`, `lint` e `build` aprovados.
- **Pendência 1 — Sobreposição no Laboratório:** reduzidos `lab-bookshelf-south` e `lab-server-rack` em `collisionConfig.ts` e adicionadas extremidades superiores do monitor oeste e do vaso sul em `depth: 16` em `SchoolScene.ts`.
- **Pendência 2 — Bandas discretas na iluminação:** substituídos polígonos sobrepostos por texturas de gradiente contínuo offscreen combinadas com `lightBufferRT` + quadriláteros de sombra por raycasting em `LightingSystem.ts`.

## 3. Remoção do Ranking (`IMP-04B`)

- **Arquivos removidos:** `src/screens/Records/RecordsScreen.tsx`, `src/game/managers/recordsStorage.ts`, `tests/recordsStorage.test.ts`.
- **Remoções em código:** removido `'records'` de `AppScreen` (`src/game/types/app.ts`), `EscapeRecord` de `src/game/types/persistence.ts`, entrada "Recordes" de `MainMenuScreen.tsx` e rota correspondente em `App.tsx`.
- **Preservado:** `settingsStorage.ts`, tela `SettingsScreen`, relatórios históricos `IMP-01-REPORT.md`, `IMP-02-REPORT.md` e `IMP-03-REPORT.md`.

## 4. Transições, Sistemas e Conteúdo Implementado

- **Transição líquida (`DarkLiquidTransition`):** `CLOSING (650 ms) -> COVERED (mín. 200 ms + GAME_READY) -> OPENING (750 ms)`, com bloqueio de cliques duplicados, `safetyTimeoutMs (12000 ms)`, recuperação de erro e suporte a `prefers-reduced-motion`.
- **Inventário e coleta:** 6 tipos de itens (`flashlight`, `battery`, `office_key`, `gate_key`, `fuse`, `note`), 9 spawns determinísticos mapeados em salas reais e 2 bilhetes legíveis com modal pausado.
- **Lanterna e bateria:** alcance `220 px`, cone `55°`, `72` raios, consumo `0.55/s`, alertas em `<= 20` e `<= 10`, recarga `+45` (`R`), desligamento automático em `0%` ou ao esconder-se mantendo visibilidade mínima `65 px`.
- **Stamina:** máx. `100`, dreno `16/s` apenas com deslocamento real, recuperação `20/s` após `1000 ms`, retomada mínima `15`.
- **Energia, portas e saída:** `office-door` (`office_key`), `electrical-panel` (`fuse` -> `POWER_RESTORED` -> opacidade `0.90 -> 0.50` em `1200 ms`), `main-gate` (`gate_key && RESTORED`) e `EXIT_ZONE_CONFIG` (`x: 724, y: 896, 226 × 45`).
- **Esconderijos:** 4 locais (`hide-corridor-west-lockers`, `hide-lab-cabinet`, `hide-library-corner`, `hide-electrical-racks`), todos com `exitX/exitY` caminhável no `NavigationGrid`.
- **Contratos `IMP-05`:** `getVigiaQuerySnapshot()` e `GameplayEvent`s emitidos por `GameSessionManager` sem qualquer IA ou entidade Vigia instanciada.

## 5. Resultados da Validação Técnica Final

- `npm run typecheck` (`tsc --noEmit`): **0 erros**.
- `npm run lint` (`eslint .`): **0 erros / 0 avisos**.
- `npm run test` (`vitest run`): **15 arquivos, 59 testes aprovados (59/59, 0 falhas)** — 43 da base anterior menos 3 removidos de `recordsStorage.test.ts` (40 preservados/atualizados) + 19 novos testes de domínio e regressão.
- `npm run build` (`vite build`): **aprovado (`dist/` gerado)**.
- **Validação em navegador (`CT-04-01` a `CT-04-30` / `CA-04-64`):** **NÃO VERIFICADO** no ambiente headless atual devido à ausência de binário Chromium/Chrome/Playwright instalado; execute `npm run dev` ou `npm run preview` localmente para inspeção visual e física.
