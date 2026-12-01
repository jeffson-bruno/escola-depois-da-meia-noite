import { describe, expect, it } from 'vitest';
import { GAME_BALANCE } from '../src/game/config/gameBalance';
import { VIGIA_AGGRESSION_PROFILES } from '../src/game/config/vigiaConfig';
import { rectToBoundarySegments } from '../src/game/systems/collision/collisionGeometry';
import {
  VigiaPerceptionSystem,
  evaluateAudioStimuli,
  evaluateFlashlightBeamPerception,
} from '../src/game/systems/vigia/VigiaPerceptionSystem';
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

describe('IMP-05 Grupo C — Sistema de Percepção Visual, Auditiva e Luminosa', () => {
  const profile1 = VIGIA_AGGRESSION_PROFILES[1];

  it('detecta jogador dentro do campo de visão (100°) e dentro do alcance, mas rejeita fora do FOV ou alcance', () => {
    const perception = new VigiaPerceptionSystem(100);

    // Vigia olhando para a direita (0 rad), jogador à frente em 100 px
    let res = perception.step({
      vigiaPosition: { x: 500, y: 400 },
      vigiaFacingAngleRad: 0,
      playerPosition: { x: 600, y: 400 },
      playerBody: { x: 592, y: 395, width: 16, height: 10 },
      playerHiding: { isHidden: false, hidingSpotId: null },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: 600, y: 400 },
      visionBlockingSegments: [],
      aggression: profile1,
      pendingAudioStimuli: [],
      deltaMs: 100,
      nowMs: 100,
    });
    expect(res.playerInFov).toBe(true);
    expect(res.playerInVisualRange).toBe(true);
    expect(res.hasLineOfSight).toBe(true);

    // Confirma após janela de confirmação visual (280 ms total)
    for (let t = 200; t <= 400; t += 100) {
      res = perception.step({
        vigiaPosition: { x: 500, y: 400 },
        vigiaFacingAngleRad: 0,
        playerPosition: { x: 600, y: 400 },
        playerBody: { x: 592, y: 395, width: 16, height: 10 },
        playerHiding: { isHidden: false, hidingSpotId: null },
        flashlight: makeFlashlight(),
        flashlightBeamOrigin: { x: 600, y: 400 },
        visionBlockingSegments: [],
        aggression: profile1,
        pendingAudioStimuli: [],
        deltaMs: 100,
        nowMs: t,
      });
    }
    expect(res.visualConfirmed).toBe(true);

    // Jogador atrás do Vigia (fora do FOV de 100°)
    const behind = perception.step({
      vigiaPosition: { x: 500, y: 400 },
      vigiaFacingAngleRad: 0,
      playerPosition: { x: 420, y: 400 },
      playerBody: { x: 412, y: 395, width: 16, height: 10 },
      playerHiding: { isHidden: false, hidingSpotId: null },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: 420, y: 400 },
      visionBlockingSegments: [],
      aggression: profile1,
      pendingAudioStimuli: [],
      deltaMs: 100,
      nowMs: 500,
    });
    expect(behind.playerInFov).toBe(false);
    expect(behind.hasLineOfSight).toBe(false);
    expect(behind.visualConfirmed).toBe(false);

    // Jogador à frente mas além do alcance visual (180 px -> 240 px)
    const tooFar = perception.step({
      vigiaPosition: { x: 500, y: 400 },
      vigiaFacingAngleRad: 0,
      playerPosition: { x: 740, y: 400 },
      playerBody: { x: 732, y: 395, width: 16, height: 10 },
      playerHiding: { isHidden: false, hidingSpotId: null },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: 740, y: 400 },
      visionBlockingSegments: [],
      aggression: profile1,
      pendingAudioStimuli: [],
      deltaMs: 100,
      nowMs: 600,
    });
    expect(tooFar.playerInVisualRange).toBe(false);
    expect(tooFar.hasLineOfSight).toBe(false);
  });

  it('bloqueia visão por parede ou porta fechada e libera quando porta abre (sem onisciência)', () => {
    const perception = new VigiaPerceptionSystem(100);
    const closedDoorSegs = rectToBoundarySegments({
      x: 540,
      y: 380,
      width: 14,
      height: 44,
    });

    const blockedByDoor = perception.step({
      vigiaPosition: { x: 500, y: 400 },
      vigiaFacingAngleRad: 0,
      playerPosition: { x: 600, y: 400 },
      playerBody: { x: 592, y: 395, width: 16, height: 10 },
      playerHiding: { isHidden: false, hidingSpotId: null },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: 600, y: 400 },
      visionBlockingSegments: closedDoorSegs,
      aggression: profile1,
      pendingAudioStimuli: [],
      deltaMs: 100,
      nowMs: 100,
    });
    expect(blockedByDoor.playerInFov).toBe(true);
    expect(blockedByDoor.hasLineOfSight).toBe(false);
    expect(blockedByDoor.visualConfirmed).toBe(false);
    // Sem oclusão livre, último estímulo não revela posição do jogador
    expect(blockedByDoor.lastStimulus).toBeNull();

    // Abre a porta (segmentos bloqueadores removidos) -> LoS restaurado
    const openedDoor = perception.step({
      vigiaPosition: { x: 500, y: 400 },
      vigiaFacingAngleRad: 0,
      playerPosition: { x: 600, y: 400 },
      playerBody: { x: 592, y: 395, width: 16, height: 10 },
      playerHiding: { isHidden: false, hidingSpotId: null },
      flashlight: makeFlashlight(),
      flashlightBeamOrigin: { x: 600, y: 400 },
      visionBlockingSegments: [],
      aggression: profile1,
      pendingAudioStimuli: [],
      deltaMs: 100,
      nowMs: 200,
    });
    expect(openedDoor.hasLineOfSight).toBe(true);
  });

  it('diferencia ruído de caminhada (45 px), corrida (180 px) e aplica atenuação através de paredes', () => {
    const walkFar = evaluateAudioStimuli({
      vigiaPosition: { x: 500, y: 400 },
      stimuli: [
        {
          id: 1,
          kind: 'walk',
          origin: { x: 590, y: 400 },
          baseRangePx: GAME_BALANCE.vigia.audio.walkRangePx,
          timestampMs: 100,
          label: 'Caminhada',
        },
      ],
      blockingSegments: [],
      aggression: profile1,
    });
    expect(walkFar).toBeNull();

    const walkNear = evaluateAudioStimuli({
      vigiaPosition: { x: 500, y: 400 },
      stimuli: [
        {
          id: 2,
          kind: 'walk',
          origin: { x: 535, y: 400 },
          baseRangePx: GAME_BALANCE.vigia.audio.walkRangePx,
          timestampMs: 150,
          label: 'Caminhada próxima',
        },
      ],
      blockingSegments: [],
      aggression: profile1,
    });
    expect(walkNear?.kind).toBe('audio');

    const runOpen = evaluateAudioStimuli({
      vigiaPosition: { x: 500, y: 400 },
      stimuli: [
        {
          id: 3,
          kind: 'run',
          origin: { x: 650, y: 400 },
          baseRangePx: GAME_BALANCE.vigia.audio.runRangePx,
          timestampMs: 200,
          label: 'Corrida',
        },
      ],
      blockingSegments: [],
      aggression: profile1,
    });
    expect(runOpen?.kind).toBe('audio');
    expect(runOpen?.attenuated).toBe(false);

    // Com parede entre 500 e 650 (dist = 150 > 180 * 0.55 = 99), o ruído atenuado não alcança
    const wall = rectToBoundarySegments({
      x: 560,
      y: 350,
      width: 12,
      height: 120,
    });
    const runBlocked = evaluateAudioStimuli({
      vigiaPosition: { x: 500, y: 400 },
      stimuli: [
        {
          id: 4,
          kind: 'run',
          origin: { x: 650, y: 400 },
          baseRangePx: GAME_BALANCE.vigia.audio.runRangePx,
          timestampMs: 300,
          label: 'Corrida atrás de parede',
        },
      ],
      blockingSegments: wall,
      aggression: profile1,
    });
    expect(runBlocked).toBeNull();
  });

  it('percebe feixe da lanterna somente quando ligada, apontada sem oclusão e ignora quando desligada ou atrás de parede', () => {
    const activeBeam = evaluateFlashlightBeamPerception({
      vigiaPosition: { x: 650, y: 400 },
      vigiaFacingAngleRad: Math.PI, // olhando para a esquerda
      flashlight: makeFlashlight({ enabled: true, angle: 0 }), // apontando para a direita (em direção ao Vigia)
      beamOrigin: { x: 500, y: 400 },
      isPlayerHidden: false,
      blockingSegments: [],
      aggression: profile1,
    });
    expect(activeBeam.detected).toBe(true);

    const beamOff = evaluateFlashlightBeamPerception({
      vigiaPosition: { x: 650, y: 400 },
      vigiaFacingAngleRad: Math.PI,
      flashlight: makeFlashlight({ enabled: false, angle: 0 }),
      beamOrigin: { x: 500, y: 400 },
      isPlayerHidden: false,
      blockingSegments: [],
      aggression: profile1,
    });
    expect(beamOff.detected).toBe(false);

    const wall = rectToBoundarySegments({
      x: 560,
      y: 340,
      width: 12,
      height: 120,
    });
    const beamOccluded = evaluateFlashlightBeamPerception({
      vigiaPosition: { x: 650, y: 400 },
      vigiaFacingAngleRad: Math.PI,
      flashlight: makeFlashlight({ enabled: true, angle: 0 }),
      beamOrigin: { x: 500, y: 400 },
      isPlayerHidden: false,
      blockingSegments: wall,
      aggression: profile1,
    });
    expect(beamOccluded.detected).toBe(false);
  });
});
