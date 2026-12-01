import { describe, expect, it } from 'vitest';
import { STATIC_COLLIDERS } from '../src/game/config/collisionConfig';
import { SCHOOL_DOORS } from '../src/game/config/doorConfig';
import { GAME_BALANCE } from '../src/game/config/gameBalance';
import {
  EXIT_ZONE_CONFIG,
  HIDING_SPOT_CONFIG,
} from '../src/game/config/hidingSpotConfig';
import { VIGIA_PATROL_WAYPOINTS } from '../src/game/config/vigiaConfig';
import { DoorModel } from '../src/game/entities/doorModel';
import { rectToBoundarySegments } from '../src/game/systems/collision/collisionGeometry';
import { GameSessionManager } from '../src/game/systems/session/GameSessionManager';
import { VigiaController } from '../src/game/systems/vigia/VigiaController';
import { VigiaNavigationSystem } from '../src/game/systems/vigia/VigiaNavigationSystem';
import type { FlashlightState } from '../src/game/types/lighting';

function makeFlashlight(overrides: Partial<FlashlightState> = {}): FlashlightState {
  return {
    collected: true,
    enabled: false,
    battery: 100,
    maxBattery: 100,
    lowBattery: false,
    criticalBattery: false,
    angle: 0,
    range: GAME_BALANCE.flashlight.rangePx,
    coneAngleDegrees: GAME_BALANCE.flashlight.coneAngleDegrees,
    ...overrides,
  };
}

function createVigiaSetup(spawnProtectionSec = 0) {
  const doors = SCHOOL_DOORS.map((d) => new DoorModel(d));
  const nav = new VigiaNavigationSystem({
    staticColliders: STATIC_COLLIDERS,
    doors,
  });
  const ctrl = new VigiaController({
    navigation: nav,
    patrolWaypoints: [
      VIGIA_PATROL_WAYPOINTS[4],
      VIGIA_PATROL_WAYPOINTS[6],
    ],
    spawnProtectionSec,
  });
  return { doors, nav, ctrl };
}

describe('IMP-05 Grupo E — Integração com Esconderijos', () => {
  const locker = HIDING_SPOT_CONFIG[0]; // hide-corridor-west-lockers, exit: (184, 548)

  it('Cenário A: jogador que entra no esconderijo sem ser observado não é revelado nem capturado', () => {
    const { ctrl } = createVigiaSetup(0);
    const wallBetween = rectToBoundarySegments({
      x: 240,
      y: 480,
      width: 14,
      height: 140,
    });

    // Jogador entra escondido atrás de parede (fora da linha de visão do Vigia em x=320)
    const out = ctrl.step({
      deltaMs: 100,
      nowMs: 100,
      phase: 'PLAYING',
      isPaused: false,
      vigiaPosition: { x: 320, y: 548 },
      vigiaBody: { x: 310, y: 541, width: 20, height: 14 },
      playerPosition: { x: locker.x, y: locker.y },
      playerBody: { x: locker.x, y: locker.y, width: 16, height: 10 },
      playerHiding: { isHidden: true, hidingSpotId: locker.id },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: locker.x, y: locker.y },
      powerState: 'OFF',
      completedObjectiveIds: [],
      visionBlockingSegments: wallBetween,
      pendingAudioStimuli: [],
    });

    expect(out.diagnostic.observedHidingSpotId).toBeNull();
    expect(out.captureRequested).toBe(false);
    expect(out.state).toBe('PATROL');
  });

  it('Cenário B & C: entrada observada leva à inspeção configurável e saída restaura detecção normal', () => {
    const { ctrl } = createVigiaSetup(0);

    // Vigia no corredor oeste olhando para baixo; primeiro passo fora do esconderijo para confirmar visão
    let now = 100;
    for (let i = 0; i < 4; i++) {
      now += 100;
      ctrl.step({
        deltaMs: 100,
        nowMs: now,
        phase: 'PLAYING',
        isPaused: false,
        vigiaPosition: { x: 184, y: 470 },
        vigiaBody: { x: 174, y: 463, width: 20, height: 14 },
        playerPosition: { x: locker.exitX, y: locker.exitY },
        playerBody: { x: locker.exitX - 8, y: locker.exitY - 5, width: 16, height: 10 },
        playerHiding: { isHidden: false, hidingSpotId: null },
        flashlight: makeFlashlight(),
        flashlightBeamOrigin: { x: locker.exitX, y: locker.exitY },
        powerState: 'OFF',
        completedObjectiveIds: [],
        visionBlockingSegments: [],
        pendingAudioStimuli: [],
      });
    }
    expect(ctrl.fsm.getState()).toBe('CHASE');

    // Jogador entra no armário na frente do Vigia — não ocorre captura instantânea no mesmo frame
    now += 100;
    const enteredStep = ctrl.step({
      deltaMs: 100,
      nowMs: now,
      phase: 'PLAYING',
      isPaused: false,
      vigiaPosition: { x: 184, y: 540 },
      vigiaBody: { x: 174, y: 533, width: 20, height: 14 },
      playerPosition: { x: locker.x, y: locker.y },
      playerBody: { x: locker.x, y: locker.y, width: 16, height: 10 },
      playerHiding: { isHidden: true, hidingSpotId: locker.id },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: locker.x, y: locker.y },
      powerState: 'OFF',
      completedObjectiveIds: [],
      visionBlockingSegments: [],
      pendingAudioStimuli: [],
    });
    expect(enteredStep.diagnostic.observedHidingSpotId).toBe(locker.id);
    expect(enteredStep.captureRequested).toBe(false);

    // Após sair antes de completar a inspeção (com o Vigia ainda a 48 px de distância), o esconderijo é limpo
    now += 100;
    const exitedStep = ctrl.step({
      deltaMs: 100,
      nowMs: now,
      phase: 'PLAYING',
      isPaused: false,
      vigiaPosition: { x: 184, y: 500 },
      vigiaBody: { x: 174, y: 493, width: 20, height: 14 },
      playerPosition: { x: locker.exitX, y: locker.exitY },
      playerBody: { x: locker.exitX - 8, y: locker.exitY - 5, width: 16, height: 10 },
      playerHiding: { isHidden: false, hidingSpotId: null },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: locker.exitX, y: locker.exitY },
      powerState: 'OFF',
      completedObjectiveIds: [],
      visionBlockingSegments: [],
      pendingAudioStimuli: [],
    });
    expect(exitedStep.diagnostic.observedHidingSpotId).toBeNull();
    expect(exitedStep.captureRequested).toBe(false);

    // Se permanecer oculto em uma nova entrada observada até concluir hidingInspectionDurationMs (900ms), captura acontece
    now += 100;
    ctrl.step({
      deltaMs: 100,
      nowMs: now,
      phase: 'PLAYING',
      isPaused: false,
      vigiaPosition: { x: 184, y: 540 },
      vigiaBody: { x: 174, y: 533, width: 20, height: 14 },
      playerPosition: { x: locker.x, y: locker.y },
      playerBody: { x: locker.x, y: locker.y, width: 16, height: 10 },
      playerHiding: { isHidden: true, hidingSpotId: locker.id },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: locker.x, y: locker.y },
      powerState: 'OFF',
      completedObjectiveIds: [],
      visionBlockingSegments: [],
      pendingAudioStimuli: [],
    });

    let captured = false;
    for (let i = 0; i < 12; i++) {
      now += 100;
      const stepOut = ctrl.step({
        deltaMs: 100,
        nowMs: now,
        phase: 'PLAYING',
        isPaused: false,
        vigiaPosition: { x: 184, y: 544 },
        vigiaBody: { x: 174, y: 537, width: 20, height: 14 },
        playerPosition: { x: locker.x, y: locker.y },
        playerBody: { x: locker.x, y: locker.y, width: 16, height: 10 },
        playerHiding: { isHidden: true, hidingSpotId: locker.id },
        flashlight: makeFlashlight(),
        flashlightBeamOrigin: { x: locker.x, y: locker.y },
        powerState: 'OFF',
        completedObjectiveIds: [],
        visionBlockingSegments: [],
        pendingAudioStimuli: [],
      });
      if (stepOut.captureRequested) {
        captured = true;
        break;
      }
    }
    expect(captured).toBe(true);
  });
});

describe('IMP-05 Grupo G — Captura, Pausa, Vitória, Reinício e Estabilidade de FPS', () => {
  it('bloqueia captura durante proteção inicial, por parede, durante pausa e após vitória', () => {
    // 1) Proteção inicial de 10s bloqueia captura mesmo em contato físico
    const { ctrl } = createVigiaSetup(10);
    const duringProtection = ctrl.step({
      deltaMs: 100,
      nowMs: 100,
      phase: 'PLAYING',
      isPaused: false,
      vigiaPosition: { x: 836, y: 484 },
      vigiaBody: { x: 826, y: 477, width: 20, height: 14 },
      playerPosition: { x: 842, y: 484 },
      playerBody: { x: 834, y: 479, width: 16, height: 10 },
      playerHiding: { isHidden: false, hidingSpotId: null },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: 842, y: 484 },
      powerState: 'OFF',
      completedObjectiveIds: [],
      visionBlockingSegments: [],
      pendingAudioStimuli: [],
    });
    expect(duringProtection.captureRequested).toBe(false);
    expect(duringProtection.diagnostic.spawnProtectionRemainingMs).toBe(9900);

    // 2) Durante pausa, proteção inicial NÃO decrementa e captura é bloqueada
    const pausedStep = ctrl.step({
      deltaMs: 5000,
      nowMs: 5100,
      phase: 'PAUSED',
      isPaused: true,
      vigiaPosition: { x: 836, y: 484 },
      vigiaBody: { x: 826, y: 477, width: 20, height: 14 },
      playerPosition: { x: 842, y: 484 },
      playerBody: { x: 834, y: 479, width: 16, height: 10 },
      playerHiding: { isHidden: false, hidingSpotId: null },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: 842, y: 484 },
      powerState: 'OFF',
      completedObjectiveIds: [],
      visionBlockingSegments: [],
      pendingAudioStimuli: [],
    });
    expect(pausedStep.captureRequested).toBe(false);
    expect(pausedStep.desiredVelocity).toEqual({ x: 0, y: 0 });
    expect(ctrl.getSpawnProtectionRemainingMs()).toBe(9900);

    // 3) Parede entre ambos bloqueia captura mesmo sem proteção inicial
    const { ctrl: ctrlNoProt } = createVigiaSetup(0);
    const wall = rectToBoundarySegments({
      x: 838,
      y: 450,
      width: 6,
      height: 80,
    });
    const blockedByWall = ctrlNoProt.step({
      deltaMs: 100,
      nowMs: 100,
      phase: 'PLAYING',
      isPaused: false,
      vigiaPosition: { x: 832, y: 484 },
      vigiaBody: { x: 822, y: 477, width: 20, height: 14 },
      playerPosition: { x: 848, y: 484 },
      playerBody: { x: 840, y: 479, width: 16, height: 10 },
      playerHiding: { isHidden: false, hidingSpotId: null },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: 848, y: 484 },
      powerState: 'OFF',
      completedObjectiveIds: [],
      visionBlockingSegments: wall,
      pendingAudioStimuli: [],
    });
    expect(blockedByWall.captureRequested).toBe(false);

    // 4) Sem parede e após proteção inicial: captura válida + emissão única no GameSessionManager
    const validCapture = ctrlNoProt.step({
      deltaMs: 100,
      nowMs: 200,
      phase: 'PLAYING',
      isPaused: false,
      vigiaPosition: { x: 836, y: 484 },
      vigiaBody: { x: 826, y: 477, width: 20, height: 14 },
      playerPosition: { x: 844, y: 484 },
      playerBody: { x: 836, y: 479, width: 16, height: 10 },
      playerHiding: { isHidden: false, hidingSpotId: null },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: 844, y: 484 },
      powerState: 'OFF',
      completedObjectiveIds: [],
      visionBlockingSegments: [],
      pendingAudioStimuli: [],
    });
    expect(validCapture.captureRequested).toBe(true);
    expect(validCapture.state).toBe('CAPTURE');
  });

  it('garante emissão única de derrota, bloqueio após vitória e reinício completo da sessão', () => {
    const doors = SCHOOL_DOORS.map((d) => new DoorModel(d));
    let gameOverCalls = 0;
    let victoryCalls = 0;

    const session = new GameSessionManager({
      characterId: 'laura',
      doors,
      wallLineOfSightSegments: [],
      startImmediately: true,
      onVictory: () => {
        victoryCalls++;
      },
      onGameOver: () => {
        gameOverCalls++;
      },
    });

    // Simula captura válida + tentativa duplicada
    expect(session.triggerCapture(2, 'Capturada')).toBe(true);
    expect(session.triggerCapture(2, 'Duplicada')).toBe(false);
    expect(session.getPhase()).toBe('GAME_OVER');
    expect(gameOverCalls).toBe(1);

    // Vitória bloqueada após GAME_OVER
    session.power.tryRestore(true);
    doors.find((d) => d.id === 'main-gate')!.setStateForTesting('OPEN');
    expect(session.checkAndTriggerVictory(EXIT_ZONE_CONFIG)).toBe(false);
    expect(victoryCalls).toBe(0);

    // Reset completo restaura estado jogável limpo
    session.reset(true);
    expect(session.getPhase()).toBe('PLAYING');
    expect(session.power.getState()).toBe('OFF');
    expect(session.consumeSoundStimuli()).toHaveLength(0);

    // Se vitória ocorrer primeiro, captura posterior é rejeitada deterministicamente
    session.power.tryRestore(true);
    doors.find((d) => d.id === 'main-gate')!.setStateForTesting('OPEN');
    expect(session.checkAndTriggerVictory(EXIT_ZONE_CONFIG)).toBe(true);
    expect(victoryCalls).toBe(1);
    expect(session.triggerCapture(3, 'Após vitória')).toBe(false);
    expect(gameOverCalls).toBe(1);
    expect(session.getPhase()).toBe('VICTORY');
  });

  it('mantém comportamento consistente da IA entre 30 FPS e 60 FPS sem dependência de taxa de renderização', () => {
    const sim30 = createVigiaSetup(10);
    const sim60 = createVigiaSetup(10);

    const stepLoop = (
      ctrl: VigiaController,
      frames: number,
      deltaMs: number
    ) => {
      let pos = { ...VIGIA_PATROL_WAYPOINTS[4] };
      let now = 0;
      for (let i = 0; i < frames; i++) {
        now += deltaMs;
        const out = ctrl.step({
          deltaMs,
          nowMs: now,
          phase: 'PLAYING',
          isPaused: false,
          vigiaPosition: pos,
          vigiaBody: { x: pos.x - 10, y: pos.y - 7, width: 20, height: 14 },
          playerPosition: { x: 1400, y: 200 },
          playerBody: { x: 1392, y: 195, width: 16, height: 10 },
          playerHiding: { isHidden: false, hidingSpotId: null },
          flashlight: makeFlashlight(),
          flashlightBeamOrigin: { x: 1400, y: 200 },
          powerState: 'OFF',
          completedObjectiveIds: [],
          visionBlockingSegments: [],
          pendingAudioStimuli: [],
        });
        pos = {
          x: pos.x + (out.desiredVelocity.x * deltaMs) / 1000,
          y: pos.y + (out.desiredVelocity.y * deltaMs) / 1000,
        };
      }
      return { pos, prot: ctrl.getSpawnProtectionRemainingMs() };
    };

    // 3 segundos simulados a ~30 FPS (90 * 33.333ms) vs ~60 FPS (180 * 16.667ms)
    const res30 = stepLoop(sim30.ctrl, 90, 3000 / 90);
    const res60 = stepLoop(sim60.ctrl, 180, 3000 / 180);

    expect(Math.abs(res30.pos.x - res60.pos.x)).toBeLessThan(8);
    expect(Math.abs(res30.pos.y - res60.pos.y)).toBeLessThan(8);
    expect(Math.abs(res30.prot - res60.prot)).toBeLessThan(5);
  });
});
