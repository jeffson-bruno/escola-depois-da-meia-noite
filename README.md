# A Escola Depois da Meia-Noite

Jogo 2D Top-down em Pixel Art de terror, exploração e sobrevivência desenvolvido para apresentação na **Feira das Profissões** do **CETI Miguel Arcoverde** (Brasileira — Piauí), pelo curso **Técnico em Desenvolvimento de Sistemas — Turma 3º Ano B (2026)**.

> Enredo inteiramente fictício para fins acadêmicos, sem relação com acontecimentos reais da instituição.

## Tecnologias

- React 19 + TypeScript
- Vite
- Phaser 3 (`3.90.0` — Arcade Physics, WebGL/Canvas, modo Pixel Art)
- Tailwind CSS
- Web Audio API (síntese procedural local)
- LocalStorage (preferências de acessibilidade e configurações locais)
- Vitest + ESLint

## Requisitos de Execução

- Node.js 20+ e npm 10+
- Navegador moderno (Firefox, Chrome ou Chromium) em resolução 16:9 (1280×720, 1366×768 ou 1920×1080)

## Instalação

```bash
npm install
```

## Execução em Desenvolvimento

```bash
npm run dev
```

Acesse `http://localhost:3000`.

## Verificação e Testes

```bash
npm run typecheck
npm run lint
npm run test
```

## Build e Execução Local de Produção

```bash
npm run build
npm run preview
```

## Situação Atual

**Etapa concluída:** `IMP-04` (Remoção definitiva do ranking, transição cinematográfica líquida `DarkLiquidTransition` com handshake `GAME_READY`, inventário e coleta determinística de itens e bilhetes, lanterna direcional por raycasting + bateria/pilhas, stamina limitada com recuperação, chave da diretoria + chave do portão + fusível + quadro elétrico com transição suave da iluminação para atmosfera noturna `0.50`, objetivos não-lineares `OBJ-01..08`, 4 esconderijos (`H`), HUD de sobrevivência, tela oficial de Vitória e contratos preparados para o Vigia da `IMP-05`).

## Próximas Etapas

- `IMP-05`: Inteligência artificial do Vigia (`PATROL`, `INVESTIGATE`, `CHASE`, `SEARCH`, `CAPTURE`), percepção visual/sonora, perseguição final e tela de Game Over.
- `IMP-06` a `IMP-07`: Áudio procedimental completo de suspense, refinamento final de polimento, validação completa em navegador e entrega para a Feira das Profissões.
