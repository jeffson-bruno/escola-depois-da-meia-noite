import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScreenTransitionController } from '../src/components/transitions/transitionController';
import { SCHOOL_DOORS } from '../src/game/config/doorConfig';
import { DoorModel } from '../src/game/entities/doorModel';
import { GameSessionManager } from '../src/game/systems/session/GameSessionManager';

describe('Dark Liquid Transition e sincronização com GAME_READY', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('executa sequência IDLE -> CLOSING -> COVERED (troca de tela) -> OPENING -> IDLE e bloqueia cliques duplicados', () => {
    const controller = new ScreenTransitionController({
      closeDurationMs: 650,
      holdMinMs: 200,
      openDurationMs: 750,
    });
    const phases: string[] = [];
    let coveredCalls = 0;
    let openedCalls = 0;

    const started = controller.start({
      awaitReadySignal: false,
      onPhaseChange: (p) => phases.push(p),
      onCovered: () => {
        coveredCalls += 1;
      },
      onOpened: () => {
        openedCalls += 1;
      },
    });

    expect(started).toBe(true);
    expect(controller.getPhase()).toBe('CLOSING');
    expect(coveredCalls).toBe(0);

    // Cliques duplicados durante transição devem ser rejeitados
    const duplicate = controller.start({
      onCovered: () => {
        coveredCalls += 1;
      },
    });
    expect(duplicate).toBe(false);

    vi.advanceTimersByTime(650);
    expect(controller.getPhase()).toBe('COVERED');
    expect(coveredCalls).toBe(1);

    vi.advanceTimersByTime(200);
    expect(controller.getPhase()).toBe('OPENING');

    vi.advanceTimersByTime(750);
    expect(controller.getPhase()).toBe('IDLE');
    expect(openedCalls).toBe(1);
    expect(phases).toEqual(['CLOSING', 'COVERED', 'OPENING', 'IDLE']);
  });

  it('aguarda o sinal GAME_READY antes de abrir a cortina e chama onBeforeOpen', () => {
    const controller = new ScreenTransitionController({
      closeDurationMs: 650,
      holdMinMs: 200,
      openDurationMs: 750,
      safetyTimeoutMs: 5000,
    });
    let revealed = false;

    controller.start({
      awaitReadySignal: true,
      onCovered: () => {},
      onBeforeOpen: () => {
        revealed = true;
      },
    });

    vi.advanceTimersByTime(650 + 200 + 500);
    // Mesmo após holdMinMs, permanece COVERED até GAME_READY
    expect(controller.getPhase()).toBe('COVERED');
    expect(revealed).toBe(false);

    controller.markGameReady();
    expect(revealed).toBe(true);
    expect(controller.getPhase()).toBe('OPENING');

    vi.advanceTimersByTime(750);
    expect(controller.getPhase()).toBe('IDLE');
  });

  it('trata timeout de segurança em falha de carregamento e suporta cancelamento limpo', () => {
    const controller = new ScreenTransitionController({
      closeDurationMs: 650,
      holdMinMs: 200,
      openDurationMs: 750,
      safetyTimeoutMs: 1500,
    });
    let timedOut = false;

    controller.start({
      awaitReadySignal: true,
      onCovered: () => {},
      onTimeout: () => {
        timedOut = true;
      },
    });

    vi.advanceTimersByTime(650 + 1500);
    expect(timedOut).toBe(true);
    expect(controller.getPhase()).toBe('IDLE');

    // Cancelamento durante CLOSING limpa estado sem disparos fantasmas
    let ghostCovered = false;
    controller.start({
      onCovered: () => {
        ghostCovered = true;
      },
    });
    controller.cancel();
    expect(controller.getPhase()).toBe('IDLE');
    vi.advanceTimersByTime(2000);
    expect(ghostCovered).toBe(false);
  });

  it('respeita prefers-reduced-motion acelerando a transição discreta', () => {
    const controller = new ScreenTransitionController();
    let opened = false;
    controller.start({
      reducedMotion: true,
      onCovered: () => {},
      onOpened: () => {
        opened = true;
      },
    });
    vi.advanceTimersByTime(120 + 40 + 140);
    expect(opened).toBe(true);
    expect(controller.getPhase()).toBe('IDLE');
  });

  it('não inicia o cronômetro nem aceita comandos da partida enquanto GameSessionManager aguarda revelação', () => {
    const doors = SCHOOL_DOORS.map((d) => new DoorModel(d));
    const session = new GameSessionManager({
      characterId: 'lucas',
      doors,
      wallLineOfSightSegments: [],
      startImmediately: false,
    });

    expect(session.getPhase()).toBe('INITIALIZING');
    expect(session.isSimulationPaused()).toBe(true);

    // Tentativa de avançar tempo/comandos antes de markReady()
    session.step({
      deltaMs: 1000,
      playerPosition: { x: 605, y: 496 },
      playerBody: { x: 597, y: 496, width: 16, height: 10 },
      movementState: 'WALK',
      wantsToRun: true,
      isMoving: true,
    });
    expect(session.getHudSnapshot().elapsedTimeMs).toBe(0);
    expect(session.interactPrimary({ x: 597, y: 496, width: 16, height: 10 }).handled).toBe(
      false
    );

    session.markReady();
    expect(session.getPhase()).toBe('PLAYING');
    session.step({
      deltaMs: 100,
      playerPosition: { x: 595, y: 550 },
      playerBody: { x: 587, y: 550, width: 16, height: 10 },
      movementState: 'IDLE',
      wantsToRun: false,
      isMoving: false,
    });
    expect(session.getHudSnapshot().elapsedTimeMs).toBe(100);
  });
});
