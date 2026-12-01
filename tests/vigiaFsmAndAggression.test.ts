import { describe, expect, it } from 'vitest';
import { STATIC_COLLIDERS } from '../src/game/config/collisionConfig';
import { SCHOOL_DOORS } from '../src/game/config/doorConfig';
import { GAME_BALANCE } from '../src/game/config/gameBalance';
import { VIGIA_PATROL_WAYPOINTS } from '../src/game/config/vigiaConfig';
import { DoorModel } from '../src/game/entities/doorModel';
import { VigiaAggressionSystem } from '../src/game/systems/vigia/VigiaAggressionSystem';
import { VigiaController } from '../src/game/systems/vigia/VigiaController';
import { VigiaNavigationSystem } from '../src/game/systems/vigia/VigiaNavigationSystem';
import { VigiaStateMachine } from '../src/game/systems/vigia/VigiaStateMachine';
import type { FlashlightState } from '../src/game/types/lighting';
import type { VigiaControllerStepInput } from '../src/game/systems/vigia/vigiaTypes';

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

function makeStepInput(
  overrides: Partial<VigiaControllerStepInput> = {}
): VigiaControllerStepInput {
  return {
    deltaMs: 100,
    nowMs: 1000,
    phase: 'PLAYING',
    isPaused: false,
    vigiaPosition: { x: 836, y: 484 },
    vigiaBody: { x: 826, y: 477, width: 20, height: 14 },
    playerPosition: { x: 930, y: 484 },
    playerBody: { x: 922, y: 479, width: 16, height: 10 },
    playerHiding: { isHidden: false, hidingSpotId: null },
    flashlight: makeFlashlight(),
    flashlightBeamOrigin: { x: 930, y: 484 },
    powerState: 'OFF',
    completedObjectiveIds: [],
    visionBlockingSegments: [],
    pendingAudioStimuli: [],
    ...overrides,
  };
}

function createController(): VigiaController {
  const doors = SCHOOL_DOORS.map((d) => new DoorModel(d));
  const nav = new VigiaNavigationSystem({
    staticColliders: STATIC_COLLIDERS,
    doors,
  });
  return new VigiaController({
    navigation: nav,
    patrolWaypoints: [
      VIGIA_PATROL_WAYPOINTS[4], // (732, 484)
      VIGIA_PATROL_WAYPOINTS[6], // (940, 484)
    ],
    spawnProtectionSec: 0,
  });
}

describe('IMP-05 Grupo B — Finite State Machine do Vigia', () => {
  it('inicia no estado PATROL e garante CAPTURE irreversível na mesma partida', () => {
    const fsm = new VigiaStateMachine();
    expect(fsm.getState()).toBe('PATROL');
    expect(fsm.isTerminal()).toBe(false);

    expect(fsm.transition('INVESTIGATE', 'Ruído de porta', 100)).toBe(true);
    expect(fsm.getState()).toBe('INVESTIGATE');

    expect(fsm.transition('PATROL', 'Sem contato', 200)).toBe(true);
    expect(fsm.getState()).toBe('PATROL');

    expect(fsm.transition('CHASE', 'Avistou aluno', 300)).toBe(true);
    expect(fsm.transition('SEARCH', 'Perdeu visão', 400)).toBe(true);
    expect(fsm.transition('CHASE', 'Reencontrou aluno', 500)).toBe(true);
    expect(fsm.transition('CAPTURE', 'Contato físico válido', 600)).toBe(true);
    expect(fsm.isTerminal()).toBe(true);

    // Irreversível até reset()
    expect(fsm.transition('PATROL', 'Tentativa inválida', 700)).toBe(false);
    expect(fsm.transition('CHASE', 'Tentativa inválida', 750)).toBe(false);
    expect(fsm.getState()).toBe('CAPTURE');

    fsm.reset();
    expect(fsm.getState()).toBe('PATROL');
    expect(fsm.isTerminal()).toBe(false);
  });

  it('executa PATROL -> INVESTIGATE -> PATROL e PATROL -> INVESTIGATE -> CHASE', () => {
    const ctrl = createController();
    expect(ctrl.fsm.getState()).toBe('PATROL');

    // Estímulo sonoro próximo no pátio central (sem contato visual direto por estar atrás)
    const invStep = ctrl.step(
      makeStepInput({
        nowMs: 100,
        vigiaPosition: { x: 836, y: 484 },
        playerPosition: { x: 836, y: 340 },
        playerBody: { x: 828, y: 335, width: 16, height: 10 },
        pendingAudioStimuli: [
          {
            id: 1,
            kind: 'run',
            origin: { x: 836, y: 400 },
            baseRangePx: 180,
            timestampMs: 100,
            label: 'Corrida ouvida no pátio',
          },
        ],
      })
    );
    expect(invStep.state).toBe('INVESTIGATE');

    // Simula chegada ao ponto investigado e espera de 2,5s sem achar o jogador -> PATROL
    let pos = { x: 836, y: 400 };
    let now = 200;
    let currentState = invStep.state;
    for (let i = 0; i < 40; i++) {
      now += 100;
      const out = ctrl.step(
        makeStepInput({
          nowMs: now,
          deltaMs: 100,
          vigiaPosition: pos,
          vigiaBody: { x: pos.x - 10, y: pos.y - 7, width: 20, height: 14 },
          playerPosition: { x: 276, y: 340 },
          playerBody: { x: 268, y: 335, width: 16, height: 10 },
        })
      );
      currentState = out.state;
      pos = {
        x: pos.x + out.desiredVelocity.x * 0.1,
        y: pos.y + out.desiredVelocity.y * 0.1,
      };
    }
    expect(currentState).toBe('PATROL');

    // Novo estímulo -> INVESTIGATE, depois contato visual direto -> CHASE
    ctrl.step(
      makeStepInput({
        nowMs: now + 100,
        vigiaPosition: { x: 836, y: 484 },
        playerPosition: { x: 276, y: 340 },
        playerBody: { x: 268, y: 335, width: 16, height: 10 },
        pendingAudioStimuli: [
          {
            id: 2,
            kind: 'door',
            origin: { x: 836, y: 520 },
            baseRangePx: 100,
            timestampMs: now + 100,
            label: 'Porta aberta',
          },
        ],
      })
    );
    expect(ctrl.fsm.getState()).toBe('INVESTIGATE');

    // Agora coloca o jogador dentro do cone de visão (abaixo = +90°, dentro de 180px) por 300ms
    let chaseState = ctrl.fsm.getState();
    for (let i = 0; i < 4; i++) {
      now += 100;
      const out = ctrl.step(
        makeStepInput({
          nowMs: now + 100,
          vigiaPosition: { x: 836, y: 484 },
          playerPosition: { x: 836, y: 550 },
          playerBody: { x: 828, y: 545, width: 16, height: 10 },
        })
      );
      chaseState = out.state;
    }
    expect(chaseState).toBe('CHASE');
  });

  it('executa CHASE -> SEARCH -> CHASE e SEARCH -> PATROL ao perder contato', () => {
    const doors = SCHOOL_DOORS.map((d) => new DoorModel(d));
    const nav = new VigiaNavigationSystem({
      staticColliders: STATIC_COLLIDERS,
      doors,
    });
    const ctrl = new VigiaController({
      navigation: nav,
      patrolWaypoints: [
        VIGIA_PATROL_WAYPOINTS[3], // (836, 340)
        VIGIA_PATROL_WAYPOINTS[2], // (1180, 340)
      ],
      spawnProtectionSec: 0,
    });

    let now = 100;
    let pos = { x: 850, y: 340 };

    // Vigia patrulha para leste no corredor norte (836,340 -> 1180,340); jogador à frente no corredor (dentro do FOV 0°)
    for (let i = 0; i < 6; i++) {
      now += 100;
      const out = ctrl.step(
        makeStepInput({
          nowMs: now,
          vigiaPosition: pos,
          vigiaBody: { x: pos.x - 10, y: pos.y - 7, width: 20, height: 14 },
          playerPosition: { x: 960, y: 340 },
          playerBody: { x: 952, y: 335, width: 16, height: 10 },
        })
      );
      pos = {
        x: pos.x + out.desiredVelocity.x * 0.1,
        y: pos.y + out.desiredVelocity.y * 0.1,
      };
    }
    expect(ctrl.fsm.getState()).toBe('CHASE');

    // Jogador some atrás de parede (sem LoS) enquanto Vigia já chegou à última posição conhecida (960, 340)
    const wall = [{ x1: 970, y1: 300, x2: 970, y2: 390 }];
    const toSearch = ctrl.step(
      makeStepInput({
        nowMs: now + 100,
        vigiaPosition: { x: 958, y: 340 },
        vigiaBody: { x: 948, y: 333, width: 20, height: 14 },
        playerPosition: { x: 1020, y: 340 },
        playerBody: { x: 1012, y: 335, width: 16, height: 10 },
        visionBlockingSegments: wall,
      })
    );
    expect(toSearch.state).toBe('SEARCH');

    // Durante SEARCH, se reavistar o jogador sem parede na direção atual (leste) -> volta a CHASE
    let reacquired = toSearch.state;
    pos = { x: 958, y: 340 };
    for (let i = 0; i < 6; i++) {
      now += 100;
      const out = ctrl.step(
        makeStepInput({
          nowMs: now,
          vigiaPosition: pos,
          vigiaBody: { x: pos.x - 10, y: pos.y - 7, width: 20, height: 14 },
          playerPosition: { x: 1090, y: 340 },
          playerBody: { x: 1082, y: 335, width: 16, height: 10 },
          visionBlockingSegments: [],
        })
      );
      reacquired = out.state;
      pos = {
        x: pos.x + out.desiredVelocity.x * 0.1,
        y: pos.y + out.desiredVelocity.y * 0.1,
      };
    }
    expect(reacquired).toBe('CHASE');

    // Nova perda de visão -> SEARCH completo até expirar 5s -> PATROL
    const wall2 = [{ x1: 1095, y1: 300, x2: 1095, y2: 390 }];
    const searchStart = ctrl.step(
      makeStepInput({
        nowMs: now + 100,
        vigiaPosition: { x: 1088, y: 340 },
        vigiaBody: { x: 1078, y: 333, width: 20, height: 14 },
        playerPosition: { x: 1130, y: 340 },
        playerBody: { x: 1122, y: 335, width: 16, height: 10 },
        visionBlockingSegments: wall2,
      })
    );
    expect(searchStart.state).toBe('SEARCH');

    let finalState = searchStart.state;
    pos = { x: 1018, y: 340 };
    for (let i = 0; i < 55; i++) {
      now += 100;
      const out = ctrl.step(
        makeStepInput({
          nowMs: now,
          deltaMs: 100,
          vigiaPosition: pos,
          vigiaBody: { x: pos.x - 10, y: pos.y - 7, width: 20, height: 14 },
          playerPosition: { x: 276, y: 340 },
          playerBody: { x: 268, y: 335, width: 16, height: 10 },
          visionBlockingSegments: wall2,
        })
      );
      finalState = out.state;
      pos = {
        x: pos.x + out.desiredVelocity.x * 0.1,
        y: pos.y + out.desiredVelocity.y * 0.1,
      };
    }
    expect(finalState).toBe('PATROL');
  });
});

describe('IMP-05 Grupo F — Agressividade Progressiva', () => {
  it('progride monotonicamente entre níveis 1 -> 2 -> 3 sem aumentos duplicados e reseta no reinício', () => {
    const aggression = new VigiaAggressionSystem();
    expect(aggression.getLevel()).toBe(1);

    // Objetivos iniciais não elevam para Nível 2
    const step1 = aggression.evaluate(['OBJ-01', 'OBJ-02'], 'OFF');
    expect(step1.changed).toBe(false);
    expect(step1.currentLevel).toBe(1);

    // Objetivo relevante (ex.: desbloqueio da diretoria) eleva para Nível 2
    const step2 = aggression.evaluate(['OBJ-01', 'OBJ-02', 'OBJ-03'], 'OFF');
    expect(step2.changed).toBe(true);
    expect(step2.currentLevel).toBe(2);

    // Outros objetivos de mesmo patamar não geram incremento duplicado
    const step2Dup = aggression.evaluate(
      ['OBJ-01', 'OBJ-02', 'OBJ-03', 'OBJ-04', 'OBJ-05'],
      'OFF'
    );
    expect(step2Dup.changed).toBe(false);
    expect(step2Dup.currentLevel).toBe(2);

    // Energia restaurada eleva para Nível 3
    const step3 = aggression.evaluate(
      ['OBJ-01', 'OBJ-02', 'OBJ-03', 'OBJ-04', 'OBJ-05', 'OBJ-06'],
      'RESTORED'
    );
    expect(step3.changed).toBe(true);
    expect(step3.currentLevel).toBe(3);
    expect(step3.profile.chaseSpeed).toBe(
      GAME_BALANCE.vigia.finalChaseSpeedPxPerSec
    );

    // Chamada repetida em Nível 3 não duplica
    const step3Dup = aggression.evaluate(['OBJ-06'], 'RESTORED');
    expect(step3Dup.changed).toBe(false);
    expect(step3Dup.currentLevel).toBe(3);

    // Não regride dentro da mesma partida mesmo se array vier menor
    const monotonicCheck = aggression.evaluate([], 'OFF');
    expect(monotonicCheck.currentLevel).toBe(3);

    // Reset restaura Nível 1
    aggression.reset();
    expect(aggression.getLevel()).toBe(1);
    expect(aggression.getProfile().chaseSpeed).toBe(
      GAME_BALANCE.vigia.initialChaseSpeedPxPerSec
    );
  });
});
