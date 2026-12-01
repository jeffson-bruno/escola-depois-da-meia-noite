import { GAME_BALANCE } from '../../config/gameBalance';
import type { Segment2D } from '../../types/collision';
import type { FlashlightState } from '../../types/lighting';
import type { WorldPoint } from '../../types/navigation';
import {
  filterSegmentsNearPoint,
  segmentsIntersect,
} from '../collision/collisionGeometry';
import { computeDirectionalBeamRays } from '../lighting/lightingModel';
import type {
  PerceivedStimulusRecord,
  SoundStimulus,
  VigiaAggressionProfile,
  VigiaPerceptionInput,
  VigiaPerceptionResult,
} from './vigiaTypes';

export function normalizeAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function isAngleWithinFov(
  facingAngleRad: number,
  targetAngleRad: number,
  fovDegrees: number
): boolean {
  const halfFovRad = ((fovDegrees * Math.PI) / 180) / 2;
  const diff = Math.abs(normalizeAngleRad(targetAngleRad - facingAngleRad));
  return diff <= halfFovRad + 1e-4;
}

/**
 * Verifica linha de visão geométrica entre dois pontos considerando paredes, limites
 * e portas fechadas/trancadas, sem qualquer atravessamento por obstáculos opacos.
 */
export function hasClearLineOfSight(
  from: WorldPoint,
  to: WorldPoint,
  blockingSegments: readonly Segment2D[]
): boolean {
  const minX = Math.min(from.x, to.x) - 2;
  const maxX = Math.max(from.x, to.x) + 2;
  const minY = Math.min(from.y, to.y) - 2;
  const maxY = Math.max(from.y, to.y) + 2;
  const ray: Segment2D = { x1: from.x, y1: from.y, x2: to.x, y2: to.y };

  for (let i = 0; i < blockingSegments.length; i++) {
    const seg = blockingSegments[i];
    if (
      Math.max(seg.x1, seg.x2) < minX ||
      Math.min(seg.x1, seg.x2) > maxX ||
      Math.max(seg.y1, seg.y2) < minY ||
      Math.min(seg.y1, seg.y2) > maxY
    ) {
      continue;
    }
    if (segmentsIntersect(ray, seg)) {
      return false;
    }
  }

  return true;
}

/**
 * Avalia se o feixe direcional da lanterna é perceptível pelo Vigia usando apenas
 * os dados geométricos do cone e raycasting (nunca leitura de pixels da GPU).
 */
export function evaluateFlashlightBeamPerception(params: {
  vigiaPosition: WorldPoint;
  vigiaFacingAngleRad: number;
  flashlight: FlashlightState;
  beamOrigin: WorldPoint;
  isPlayerHidden: boolean;
  blockingSegments: readonly Segment2D[];
  aggression: VigiaAggressionProfile;
}): { detected: boolean; origin: WorldPoint | null; distancePx: number } {
  const {
    vigiaPosition,
    vigiaFacingAngleRad,
    flashlight,
    beamOrigin,
    isPlayerHidden,
    blockingSegments,
    aggression,
  } = params;

  if (
    isPlayerHidden ||
    !flashlight.collected ||
    !flashlight.enabled ||
    flashlight.battery <= 0
  ) {
    return { detected: false, origin: null, distancePx: Infinity };
  }

  const distToOrigin = Math.hypot(
    vigiaPosition.x - beamOrigin.x,
    vigiaPosition.y - beamOrigin.y
  );

  // 1) O feixe incide diretamente sobre a posição do Vigia dentro do cone e sem parede no caminho
  if (distToOrigin <= flashlight.range) {
    const beamToVigiaAngle = Math.atan2(
      vigiaPosition.y - beamOrigin.y,
      vigiaPosition.x - beamOrigin.x
    );
    if (
      isAngleWithinFov(
        flashlight.angle,
        beamToVigiaAngle,
        flashlight.coneAngleDegrees
      ) &&
      hasClearLineOfSight(beamOrigin, vigiaPosition, blockingSegments)
    ) {
      return {
        detected: true,
        origin: { ...beamOrigin },
        distancePx: distToOrigin,
      };
    }
  }

  // 2) O Vigia enxerga a área iluminada pelo cone em seu campo de visão sem oclusão
  const maxSpotCheckRange = flashlight.range + aggression.visualRangePx;
  if (distToOrigin <= maxSpotCheckRange) {
    const nearby = filterSegmentsNearPoint(
      beamOrigin.x,
      beamOrigin.y,
      flashlight.range + 4,
      blockingSegments
    );
    const sampleRays = computeDirectionalBeamRays(
      beamOrigin.x,
      beamOrigin.y,
      flashlight.angle,
      flashlight.range,
      flashlight.coneAngleDegrees,
      nearby,
      8
    );

    for (let i = 0; i < sampleRays.length; i++) {
      const ray = sampleRays[i];
      const probeDist = Math.min(ray.dist, flashlight.range * 0.72);
      const spot: WorldPoint = {
        x: beamOrigin.x + ray.dx * probeDist,
        y: beamOrigin.y + ray.dy * probeDist,
      };
      const distVigiaToSpot = Math.hypot(
        spot.x - vigiaPosition.x,
        spot.y - vigiaPosition.y
      );
      if (distVigiaToSpot > aggression.visualRangePx * 1.15) {
        continue;
      }
      const angleToSpot = Math.atan2(
        spot.y - vigiaPosition.y,
        spot.x - vigiaPosition.x
      );
      if (
        isAngleWithinFov(
          vigiaFacingAngleRad,
          angleToSpot,
          GAME_BALANCE.vigia.fovDegrees
        ) &&
        hasClearLineOfSight(vigiaPosition, spot, blockingSegments)
      ) {
        return {
          detected: true,
          origin: { ...beamOrigin },
          distancePx: distToOrigin,
        };
      }
    }
  }

  return { detected: false, origin: null, distancePx: Infinity };
}

/**
 * Avalia estímulos auditivos discretos com atenuação por paredes/portas fechadas.
 */
export function evaluateAudioStimuli(params: {
  vigiaPosition: WorldPoint;
  stimuli: readonly SoundStimulus[];
  blockingSegments: readonly Segment2D[];
  aggression: VigiaAggressionProfile;
}): PerceivedStimulusRecord | null {
  const { vigiaPosition, stimuli, blockingSegments, aggression } = params;
  if (stimuli.length === 0) {
    return null;
  }

  let best: PerceivedStimulusRecord | null = null;
  let bestPriority = -1;

  for (let i = 0; i < stimuli.length; i++) {
    const s = stimuli[i];
    const dist = Math.hypot(
      s.origin.x - vigiaPosition.x,
      s.origin.y - vigiaPosition.y
    );

    if (s.isGlobal) {
      return {
        kind: 'power',
        origin: { ...s.origin },
        label: s.label,
        timestampMs: s.timestampMs,
        distancePx: dist,
        attenuated: false,
      };
    }

    const occluded = !hasClearLineOfSight(
      s.origin,
      vigiaPosition,
      blockingSegments
    );
    const attenuation = occluded
      ? GAME_BALANCE.vigia.audio.wallAttenuationFactor
      : 1;
    const effectiveRange =
      s.baseRangePx * aggression.hearingMultiplier * attenuation;

    if (dist > effectiveRange) {
      continue;
    }

    const priority =
      s.kind === 'door' ? 3 : s.kind === 'run' ? 2 : 1;

    if (
      priority > bestPriority ||
      (priority === bestPriority && best && dist < best.distancePx)
    ) {
      bestPriority = priority;
      best = {
        kind: 'audio',
        origin: { ...s.origin },
        label: s.label,
        timestampMs: s.timestampMs,
        distancePx: dist,
        attenuated: occluded,
      };
    }
  }

  return best;
}

/**
 * Sistema de percepção visual, auditiva e luminosa do Vigia operando em 10 Hz (100 ms),
 * independente de FPS e com buffer seguro de estímulos discretos entre ticks.
 */
export class VigiaPerceptionSystem {
  private readonly evaluationIntervalMs: number;
  private accumulatorMs = 0;
  private hasEvaluatedOnce = false;
  private visualConfirmMs = 0;
  private bufferedAudio: SoundStimulus[] = [];
  private lastResult: VigiaPerceptionResult = {
    evaluatedThisStep: false,
    hasLineOfSight: false,
    playerInFov: false,
    playerInVisualRange: false,
    visualConfirmed: false,
    visualConfirmProgress: 0,
    flashlightDetected: false,
    flashlightOrigin: null,
    heardStimulus: null,
    lastStimulus: null,
  };

  constructor(
    evaluationIntervalMs = GAME_BALANCE.vigia.perceptionIntervalMs
  ) {
    this.evaluationIntervalMs = Math.max(16, evaluationIntervalMs);
  }

  public step(input: VigiaPerceptionInput): VigiaPerceptionResult {
    for (let i = 0; i < input.pendingAudioStimuli.length; i++) {
      this.bufferedAudio.push(input.pendingAudioStimuli[i]);
    }

    const safeDelta = Math.max(0, input.deltaMs);
    this.accumulatorMs += safeDelta;

    const shouldEvaluate =
      !this.hasEvaluatedOnce || this.accumulatorMs >= this.evaluationIntervalMs;

    if (!shouldEvaluate) {
      return {
        ...this.lastResult,
        evaluatedThisStep: false,
        heardStimulus: null,
      };
    }

    const evalStepMs = this.hasEvaluatedOnce
      ? this.accumulatorMs
      : Math.max(safeDelta, this.evaluationIntervalMs);
    this.accumulatorMs = 0;
    this.hasEvaluatedOnce = true;

    const playerCenter: WorldPoint = {
      x: input.playerBody.x + input.playerBody.width / 2,
      y: input.playerBody.y + input.playerBody.height / 2,
    };

    const distToPlayer = Math.hypot(
      playerCenter.x - input.vigiaPosition.x,
      playerCenter.y - input.vigiaPosition.y
    );
    const angleToPlayer = Math.atan2(
      playerCenter.y - input.vigiaPosition.y,
      playerCenter.x - input.vigiaPosition.x
    );

    const playerInVisualRange =
      !input.playerHiding.isHidden &&
      distToPlayer <= input.aggression.visualRangePx;
    const playerInFov =
      !input.playerHiding.isHidden &&
      isAngleWithinFov(
        input.vigiaFacingAngleRad,
        angleToPlayer,
        GAME_BALANCE.vigia.fovDegrees
      );

    // Só executa raycast de LoS quando o jogador está no alcance + FOV para economizar CPU
    const hasLineOfSight =
      playerInVisualRange && playerInFov
        ? hasClearLineOfSight(
            input.vigiaPosition,
            playerCenter,
            input.visionBlockingSegments
          )
        : false;

    const flashlightActive =
      input.flashlight.collected &&
      input.flashlight.enabled &&
      input.flashlight.battery > 0;

    if (hasLineOfSight) {
      const distanceBoost = distToPlayer <= 72 ? 1.85 : 1;
      const lightBoost = flashlightActive ? 1.45 : 1;
      const rate =
        input.aggression.visualConfirmMultiplier * distanceBoost * lightBoost;
      this.visualConfirmMs = Math.min(
        GAME_BALANCE.vigia.visualConfirmDurationMs,
        this.visualConfirmMs + evalStepMs * rate
      );
    } else {
      this.visualConfirmMs = Math.max(
        0,
        this.visualConfirmMs - evalStepMs * 0.85
      );
    }

    const visualConfirmProgress = Math.min(
      1,
      this.visualConfirmMs / GAME_BALANCE.vigia.visualConfirmDurationMs
    );
    const visualConfirmed =
      hasLineOfSight &&
      this.visualConfirmMs >= GAME_BALANCE.vigia.visualConfirmDurationMs;

    const audioDrain = this.bufferedAudio;
    this.bufferedAudio = [];
    const heardStimulus = evaluateAudioStimuli({
      vigiaPosition: input.vigiaPosition,
      stimuli: audioDrain,
      blockingSegments: input.visionBlockingSegments,
      aggression: input.aggression,
    });

    const beamCheck = evaluateFlashlightBeamPerception({
      vigiaPosition: input.vigiaPosition,
      vigiaFacingAngleRad: input.vigiaFacingAngleRad,
      flashlight: input.flashlight,
      beamOrigin: input.flashlightBeamOrigin,
      isPlayerHidden: input.playerHiding.isHidden,
      blockingSegments: input.visionBlockingSegments,
      aggression: input.aggression,
    });

    let lastStimulus: PerceivedStimulusRecord | null =
      this.lastResult.lastStimulus;
    if (visualConfirmed) {
      lastStimulus = {
        kind: 'visual',
        origin: { ...playerCenter },
        label: 'Contato visual direto',
        timestampMs: input.nowMs,
        distancePx: distToPlayer,
      };
    } else if (heardStimulus) {
      lastStimulus = heardStimulus;
    } else if (beamCheck.detected && beamCheck.origin) {
      lastStimulus = {
        kind: 'flashlight',
        origin: beamCheck.origin,
        label: 'Feixe da lanterna detectado',
        timestampMs: input.nowMs,
        distancePx: beamCheck.distancePx,
      };
    }

    this.lastResult = {
      evaluatedThisStep: true,
      hasLineOfSight,
      playerInFov,
      playerInVisualRange,
      visualConfirmed,
      visualConfirmProgress,
      flashlightDetected: beamCheck.detected,
      flashlightOrigin: beamCheck.origin,
      heardStimulus,
      lastStimulus,
    };

    return { ...this.lastResult };
  }

  public clearVisualConfirmation(): void {
    this.visualConfirmMs = 0;
  }

  public reset(): void {
    this.accumulatorMs = 0;
    this.hasEvaluatedOnce = false;
    this.visualConfirmMs = 0;
    this.bufferedAudio = [];
    this.lastResult = {
      evaluatedThisStep: false,
      hasLineOfSight: false,
      playerInFov: false,
      playerInVisualRange: false,
      visualConfirmed: false,
      visualConfirmProgress: 0,
      flashlightDetected: false,
      flashlightOrigin: null,
      heardStimulus: null,
      lastStimulus: null,
    };
  }
}
