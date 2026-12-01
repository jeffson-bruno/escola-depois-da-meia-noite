# Sistema de Transições Cinematográficas — A Escola Depois da Meia-Noite (IMP-04)

## 1. Conceito e Implementação (`DarkLiquidTransition.tsx`)

- **Técnica visual:** componente `DarkLiquidTransition` (`src/components/transitions/DarkLiquidTransition.tsx`) composto por camadas SVG/Canvas de onda orgânica em tinta escura (`#04060a` / `#080c14`) que varre verticalmente e cobre `100%` da viewport antes da troca real da tela React, eliminando qualquer flash de tela branca ou corte seco entre fluxos.
- **Controlador determinístico (`ScreenTransitionController`):** módulo puro e testável (`src/components/transitions/transitionController.ts`) acoplado ao hook `useScreenTransition` (`src/hooks/useScreenTransition.ts`).

## 2. Máquina de Estados e Durações (`transitionTypes.ts`)

```text
IDLE ──start()──> CLOSING (650 ms) ──> COVERED (mín. 200 ms + GAME_READY*) ──> OPENING (750 ms) ──> IDLE
```

- **`IDLE`:** overlay inativo (`pointer-events-none`).
- **`CLOSING` (`closeDurationMs: 650 ms`):** onda escura sobe cobrindo toda a tela; cliques e comandos duplicados são rejeitados (`start()` retorna `false`).
- **`COVERED` (`holdMinMs: 200 ms`):** tela totalmente oculta; o callback `onCovered()` executa a troca de rota/tela apenas neste ponto.
- **`OPENING` (`openDurationMs: 750 ms`):** onda recua revelando a tela destino já carregada (`onBeforeOpen()`).

## 3. Sincronização Real com Phaser (`GAME_READY`) e Segurança

- Nos fluxos que carregam o motor gráfico (`introduction -> game` e `PlayAgain`), a transição utiliza `awaitReadySignal: true`.
- O `COVERED` mantém a cortina fechada até que **ambos** ocorram: término de `holdMinMs` (`200 ms`) **e** recebimento de `markGameReady()` emitido por `SchoolScene.create()` após centralizar câmera, gerar texturas e renderizar o primeiro frame da iluminação noturna.
- **Cronômetro e comandos:** `GameSessionManager` inicia na fase `'INITIALIZING'` com `markReady()` invocado somente no `onBeforeOpen`, garantindo que o cronômetro de jogo, stamina, bateria e comandos de teclado não comecem antes da revelação.
- **Tratamento de falhas (`safetyTimeoutMs: 12000 ms` e `onLoadError`):** caso o motor Phaser não sinalize `GAME_READY` dentro do tempo limite ou dispare erro de boot, o controlador cancela os timers com segurança, exibe uma mensagem de erro legível com botão de retorno seguro ao menu principal e não deixa o usuário preso em tela preta.

## 4. Movimento Reduzido (`prefers-reduced-motion`)

- `useScreenTransition` observa a preferência de acessibilidade do sistema (`window.matchMedia('(prefers-reduced-motion: reduce)')`).
- Quando ativo (ou configurado em `reducedMotion: true`), o controlador reduz as etapas para um crossfade rápido e suave (`<= 120 ms` fechamento, `<= 40 ms` retenção, `<= 140 ms` abertura), mantendo intacta a cobertura segura e o handshake `GAME_READY`.
