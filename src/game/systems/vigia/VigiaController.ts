import { GAME_BALANCE } from '../../config/gameBalance';
import type { Direction } from '../../config/characterCatalog';
import { HIDING_SPOT_CONFIG } from '../../config/hidingSpotConfig';
import {
  VIGIA_PATROL_WAYPOINTS,
} from '../../config/vigiaConfig';
import type { WorldPoint } from '../../types/navigation';
import { VigiaAggressionSystem } from './VigiaAggressionSystem';
import { VigiaNavigationSystem } from './VigiaNavigationSystem';
import {
  VigiaPerceptionSystem,
  hasClearLineOfSight,
  isAngleWithinFov,
} from './VigiaPerceptionSystem';
import { VigiaStateMachine } from './VigiaStateMachine';
import type {
  ObservedHidingSpot,
  PerceivedStimulusRecord,
  VigiaControllerStepInput,
  VigiaControllerStepOutput,
  VigiaDiagnosticSnapshot,
} from './vigiaTypes';

function velocityToDirection(
  vx: number,
  vy: number,
  fallback: Direction
): Direction {
  if (Math.hypot(vx, vy) < 1e-2) {
    return fallback;
  }
  if (Math.abs(vx) >= Math.abs(vy)) {
    return vx >= 0 ? 'right' : 'left';
  }
  return vy >= 0 ? 'down' : 'up';
}

function directionToAngleRad(dir: Direction): number {
  switch (dir) {
    case 'right':
      return 0;
    case 'left':
      return Math.PI;
    case 'up':
      return -Math.PI / 2;
    case 'down':
    default:
      return Math.PI / 2;
  }
}

export interface VigiaControllerOptions {
  navigation: VigiaNavigationSystem;
  patrolWaypoints?: readonly WorldPoint[];
  spawnProtectionSec?: number;
}

/**
 * Cérebro comportamental do Vigia: integra FSM, percepção (10 Hz),
 * navegação A* controlada, progressão de agressividade, portas, esconderijos e captura.
 */
export class VigiaController {
  public readonly fsm = new VigiaStateMachine();
  public readonly aggression = new VigiaAggressionSystem();
  public readonly perception = new VigiaPerceptionSystem();
  public readonly navigation: VigiaNavigationSystem;

  private readonly patrolWaypoints: readonly WorldPoint[];
  private readonly initialSpawnProtectionMs: number;

  private patrolIndex = 1; // índice 0 é o próprio spawn inicial
  private patrolPauseRemainingMs = 0;
  private spawnProtectionRemainingMs: number;

  private investigateTarget: WorldPoint | null = null;
  private investigateWaitRemainingMs = 0;

  private lastKnownPlayerPos: WorldPoint | null = null;
  private searchRemainingMs = 0;
  private searchWaypoints: WorldPoint[] = [];
  private searchWaypointIndex = 0;

  private observedHidingSpot: ObservedHidingSpot | null = null;
  private hidingInspectionElapsedMs = 0;
  private wasPlayerHiddenLastStep = false;
  private lastDirectSightMs = -Infinity;
  private lastPerceivedStimulus: PerceivedStimulusRecord | null = null;

  private facingDirection: Direction = 'down';
  private facingAngleRad: number = directionToAngleRad('down');

  constructor(options: VigiaControllerOptions) {
    this.navigation = options.navigation;
    this.patrolWaypoints =
      options.patrolWaypoints && options.patrolWaypoints.length > 0
        ? options.patrolWaypoints
        : VIGIA_PATROL_WAYPOINTS;
    this.initialSpawnProtectionMs =
      (options.spawnProtectionSec ??
        GAME_BALANCE.vigia.initialSpawnProtectionSec) * 1000;
    this.spawnProtectionRemainingMs = this.initialSpawnProtectionMs;
    if (this.patrolWaypoints.length <= 1) {
      this.patrolIndex = 0;
    }
  }

  public getSpawnProtectionRemainingMs(): number {
    return this.spawnProtectionRemainingMs;
  }

  public step(input: VigiaControllerStepInput): VigiaControllerStepOutput {
    const aggResult = this.aggression.evaluate(
      input.completedObjectiveIds,
      input.powerState
    );
    const profile = aggResult.profile;

    if (
      input.phase !== 'PLAYING' ||
      input.isPaused ||
      this.fsm.isTerminal()
    ) {
      return this.buildOutput(
        input,
        profile,
        { x: 0, y: 0 },
        false,
        null,
        [],
        false,
        false,
        0
      );
    }

    const safeDeltaMs = Math.max(0, Math.min(100, input.deltaMs));
    if (this.spawnProtectionRemainingMs > 0) {
      this.spawnProtectionRemainingMs = Math.max(
        0,
        this.spawnProtectionRemainingMs - safeDeltaMs
      );
    }

    const playerCenter: WorldPoint = {
      x: input.playerBody.x + input.playerBody.width / 2,
      y: input.playerBody.y + input.playerBody.height / 2,
    };

    // Detecta transição de entrada/saída de esconderijo antes de filtrar percepção
    this.updateHidingObservation(input);

    // Avalia percepção (10 Hz internos com buffer contínuo de áudio)
    const perception = this.perception.step({
      vigiaPosition: input.vigiaPosition,
      vigiaFacingAngleRad: this.facingAngleRad,
      playerPosition: input.playerPosition,
      playerBody: input.playerBody,
      playerHiding: input.playerHiding,
      flashlight: input.flashlight,
      flashlightBeamOrigin: input.flashlightBeamOrigin,
      visionBlockingSegments: input.visionBlockingSegments,
      aggression: profile,
      pendingAudioStimuli: input.pendingAudioStimuli,
      deltaMs: safeDeltaMs,
      nowMs: input.nowMs,
    });

    if (perception.hasLineOfSight && !input.playerHiding.isHidden) {
      this.lastDirectSightMs = input.nowMs;
      this.lastKnownPlayerPos = { ...playerCenter };
    }
    if (perception.lastStimulus) {
      this.lastPerceivedStimulus = perception.lastStimulus;
    }

    // Verifica captura direta quando jogador não está escondido
    if (!input.playerHiding.isHidden) {
      const distToPlayer = Math.hypot(
        playerCenter.x - input.vigiaPosition.x,
        playerCenter.y - input.vigiaPosition.y
      );
      const canCaptureDirect =
        this.spawnProtectionRemainingMs <= 0 &&
        distToPlayer <= GAME_BALANCE.vigia.captureDistancePx &&
        hasClearLineOfSight(
          input.vigiaPosition,
          playerCenter,
          input.visionBlockingSegments
        ) &&
        (this.fsm.getState() === 'CHASE' ||
          perception.hasLineOfSight ||
          distToPlayer <= 16);

      if (canCaptureDirect) {
        const reason = 'O Vigia capturou você nos corredores da escola.';
        this.fsm.transition('CAPTURE', reason, input.nowMs);
        this.navigation.clearPath();
        return this.buildOutput(
          input,
          profile,
          { x: 0, y: 0 },
          true,
          reason,
          [],
          perception.hasLineOfSight,
          perception.playerInFov,
          perception.visualConfirmProgress
        );
      }
    }

    let desiredVelocity: WorldPoint = { x: 0, y: 0 };
    let doorIdsToOpen: string[] = [];
    let captureRequested = false;
    let captureReason: string | null = null;

    const state = this.fsm.getState();

    if (state === 'PATROL') {
      if (perception.visualConfirmed && !input.playerHiding.isHidden) {
        this.lastKnownPlayerPos = { ...playerCenter };
        this.fsm.transition(
          'CHASE',
          'Contato visual direto durante patrulha',
          input.nowMs
        );
        this.navigation.clearPath();
      } else if (this.observedHidingSpot && input.playerHiding.isHidden) {
        this.lastKnownPlayerPos = { ...this.observedHidingSpot.inspectPoint };
        this.fsm.transition(
          'CHASE',
          'Entrada em esconderijo observada',
          input.nowMs
        );
        this.navigation.clearPath();
      } else if (perception.heardStimulus) {
        this.investigateTarget = { ...perception.heardStimulus.origin };
        this.investigateWaitRemainingMs =
          GAME_BALANCE.vigia.investigateWaitDurationMs;
        this.fsm.transition(
          'INVESTIGATE',
          perception.heardStimulus.label,
          input.nowMs
        );
        this.navigation.clearPath();
      } else if (perception.flashlightDetected && perception.flashlightOrigin) {
        this.investigateTarget = { ...perception.flashlightOrigin };
        this.investigateWaitRemainingMs =
          GAME_BALANCE.vigia.investigateWaitDurationMs;
        this.fsm.transition(
          'INVESTIGATE',
          'Feixe da lanterna percebido',
          input.nowMs
        );
        this.navigation.clearPath();
      }
    } else if (state === 'INVESTIGATE') {
      if (perception.visualConfirmed && !input.playerHiding.isHidden) {
        this.lastKnownPlayerPos = { ...playerCenter };
        this.investigateTarget = null;
        this.fsm.transition(
          'CHASE',
          'Contato visual confirmado durante investigação',
          input.nowMs
        );
        this.navigation.clearPath();
      } else if (this.observedHidingSpot && input.playerHiding.isHidden) {
        this.lastKnownPlayerPos = { ...this.observedHidingSpot.inspectPoint };
        this.investigateTarget = null;
        this.fsm.transition(
          'CHASE',
          'Entrada em esconderijo observada',
          input.nowMs
        );
        this.navigation.clearPath();
      } else if (perception.heardStimulus) {
        this.investigateTarget = { ...perception.heardStimulus.origin };
        this.investigateWaitRemainingMs =
          GAME_BALANCE.vigia.investigateWaitDurationMs;
        this.fsm.transition(
          'INVESTIGATE',
          perception.heardStimulus.label,
          input.nowMs
        );
      } else if (perception.flashlightDetected && perception.flashlightOrigin) {
        const shift = this.investigateTarget
          ? Math.hypot(
              perception.flashlightOrigin.x - this.investigateTarget.x,
              perception.flashlightOrigin.y - this.investigateTarget.y
            )
          : Infinity;
        if (shift >= 24) {
          this.investigateTarget = { ...perception.flashlightOrigin };
          this.investigateWaitRemainingMs =
            GAME_BALANCE.vigia.investigateWaitDurationMs;
        }
      }
    } else if (state === 'CHASE') {
      // Se o jogador se escondeu sem ser observado e o Vigia perdeu contato
      if (input.playerHiding.isHidden && !this.observedHidingSpot) {
        if (!this.lastKnownPlayerPos) {
          this.lastKnownPlayerPos = { ...input.vigiaPosition };
        }
      }
    } else if (state === 'SEARCH') {
      if (perception.visualConfirmed && !input.playerHiding.isHidden) {
        this.lastKnownPlayerPos = { ...playerCenter };
        this.fsm.transition(
          'CHASE',
          'Jogador reencontrado durante busca',
          input.nowMs
        );
        this.navigation.clearPath();
      } else if (this.observedHidingSpot && input.playerHiding.isHidden) {
        this.lastKnownPlayerPos = { ...this.observedHidingSpot.inspectPoint };
        this.fsm.transition(
          'CHASE',
          'Esconderijo observado durante busca',
          input.nowMs
        );
        this.navigation.clearPath();
      } else if (perception.heardStimulus) {
        this.investigateTarget = { ...perception.heardStimulus.origin };
        this.investigateWaitRemainingMs =
          GAME_BALANCE.vigia.investigateWaitDurationMs;
        this.fsm.transition(
          'INVESTIGATE',
          perception.heardStimulus.label,
          input.nowMs
        );
        this.navigation.clearPath();
      } else if (perception.flashlightDetected && perception.flashlightOrigin) {
        this.investigateTarget = { ...perception.flashlightOrigin };
        this.investigateWaitRemainingMs =
          GAME_BALANCE.vigia.investigateWaitDurationMs;
        this.fsm.transition(
          'INVESTIGATE',
          'Feixe da lanterna percebido durante busca',
          input.nowMs
        );
        this.navigation.clearPath();
      }
    }

    // Execução do movimento para o estado atual (pós-transições)
    const activeState = this.fsm.getState();

    if (activeState === 'PATROL') {
      if (this.patrolPauseRemainingMs > 0) {
        this.patrolPauseRemainingMs = Math.max(
          0,
          this.patrolPauseRemainingMs - safeDeltaMs
        );
      } else {
        const waypoint = this.patrolWaypoints[this.patrolIndex];
        const steering = this.navigation.computeSteering({
          vigiaPosition: input.vigiaPosition,
          target: waypoint,
          speedPxPerSec: profile.patrolSpeed,
          deltaMs: safeDeltaMs,
          allowDirectLine: false,
          throttled: true,
        });
        desiredVelocity = steering.velocity;
        doorIdsToOpen = steering.doorIdsToOpen;

        if (steering.arrived || !steering.reachable || steering.stuck) {
          this.patrolIndex =
            (this.patrolIndex + 1) % this.patrolWaypoints.length;
          this.patrolPauseRemainingMs = steering.arrived
            ? profile.patrolPauseMs
            : 250;
          this.navigation.clearPath();
        }
      }
    } else if (activeState === 'INVESTIGATE') {
      if (!this.investigateTarget) {
        this.fsm.transition(
          'PATROL',
          'Sem alvo de investigação',
          input.nowMs
        );
      } else {
        const steering = this.navigation.computeSteering({
          vigiaPosition: input.vigiaPosition,
          target: this.investigateTarget,
          speedPxPerSec: profile.investigateSpeed,
          deltaMs: safeDeltaMs,
          allowDirectLine: false,
          throttled: true,
        });
        doorIdsToOpen = steering.doorIdsToOpen;

        if (steering.arrived || !steering.reachable || steering.stuck) {
          desiredVelocity = { x: 0, y: 0 };
          this.investigateWaitRemainingMs = Math.max(
            0,
            this.investigateWaitRemainingMs - safeDeltaMs
          );
          if (this.investigateWaitRemainingMs <= 0) {
            this.investigateTarget = null;
            this.navigation.clearPath();
            this.fsm.transition(
              'PATROL',
              'Investigação concluída sem contato visual',
              input.nowMs
            );
          }
        } else {
          desiredVelocity = steering.velocity;
        }
      }
    } else if (activeState === 'CHASE') {
      if (input.playerHiding.isHidden && this.observedHidingSpot) {
        // Cenário B: Vigia observou a entrada no esconderijo e vai inspecionar
        const inspectPt = this.observedHidingSpot.inspectPoint;
        const distToInspect = Math.hypot(
          inspectPt.x - input.vigiaPosition.x,
          inspectPt.y - input.vigiaPosition.y
        );

        if (distToInspect <= 18) {
          desiredVelocity = { x: 0, y: 0 };
          this.facingAngleRad = Math.atan2(
            this.observedHidingSpot.spotCenter.y - input.vigiaPosition.y,
            this.observedHidingSpot.spotCenter.x - input.vigiaPosition.x
          );
          this.facingDirection = velocityToDirection(
            Math.cos(this.facingAngleRad),
            Math.sin(this.facingAngleRad),
            this.facingDirection
          );
          this.hidingInspectionElapsedMs += safeDeltaMs;

          if (
            this.hidingInspectionElapsedMs >=
              GAME_BALANCE.vigia.hidingInspectionDurationMs &&
            this.spawnProtectionRemainingMs <= 0 &&
            hasClearLineOfSight(
              input.vigiaPosition,
              inspectPt,
              input.visionBlockingSegments
            )
          ) {
            captureReason =
              'O Vigia viu você entrar no esconderijo e abriu o compartimento.';
            this.fsm.transition('CAPTURE', captureReason, input.nowMs);
            captureRequested = true;
            this.navigation.clearPath();
          }
        } else {
          const steering = this.navigation.computeSteering({
            vigiaPosition: input.vigiaPosition,
            target: inspectPt,
            speedPxPerSec: profile.chaseSpeed,
            deltaMs: safeDeltaMs,
            allowDirectLine: true,
            throttled: true,
          });
          desiredVelocity = steering.velocity;
          doorIdsToOpen = steering.doorIdsToOpen;
          if (!steering.reachable) {
            this.observedHidingSpot = null;
            this.beginSearch(input.vigiaPosition, input.nowMs, 'Esconderijo inacessível');
          }
        }
      } else {
        const directSight =
          !input.playerHiding.isHidden && perception.hasLineOfSight;
        const chaseTarget = directSight
          ? playerCenter
          : this.lastKnownPlayerPos ?? input.vigiaPosition;

        if (directSight) {
          this.lastKnownPlayerPos = { ...playerCenter };
        }

        const steering = this.navigation.computeSteering({
          vigiaPosition: input.vigiaPosition,
          target: chaseTarget,
          speedPxPerSec: profile.chaseSpeed,
          deltaMs: safeDeltaMs,
          allowDirectLine: directSight,
          throttled: true,
        });
        desiredVelocity = steering.velocity;
        doorIdsToOpen = steering.doorIdsToOpen;

        const lostSightAndReachedLastPos =
          !directSight &&
          (steering.arrived || !steering.reachable || steering.stuck);

        if (lostSightAndReachedLastPos) {
          this.beginSearch(
            chaseTarget,
            input.nowMs,
            'Contato visual perdido; iniciando busca'
          );
          desiredVelocity = { x: 0, y: 0 };
        }
      }
    } else if (activeState === 'SEARCH') {
      this.searchRemainingMs = Math.max(
        0,
        this.searchRemainingMs - safeDeltaMs
      );
      if (this.searchRemainingMs <= 0) {
        this.navigation.clearPath();
        this.searchWaypoints = [];
        this.perception.clearVisualConfirmation();
        this.fsm.transition(
          'PATROL',
          'Busca encerrada sem localizar o jogador',
          input.nowMs
        );
      } else if (this.searchWaypoints.length > 0) {
        const wp = this.searchWaypoints[this.searchWaypointIndex];
        const steering = this.navigation.computeSteering({
          vigiaPosition: input.vigiaPosition,
          target: wp,
          speedPxPerSec: profile.investigateSpeed,
          deltaMs: safeDeltaMs,
          allowDirectLine: false,
          throttled: true,
        });
        desiredVelocity = steering.velocity;
        doorIdsToOpen = steering.doorIdsToOpen;
        if (steering.arrived || !steering.reachable || steering.stuck) {
          this.searchWaypointIndex =
            (this.searchWaypointIndex + 1) % this.searchWaypoints.length;
          this.navigation.clearPath();
        }
      }
    }

    // Atualiza orientação mantendo a última direção válida quando parado
    if (Math.hypot(desiredVelocity.x, desiredVelocity.y) >= 1) {
      this.facingAngleRad = Math.atan2(desiredVelocity.y, desiredVelocity.x);
      this.facingDirection = velocityToDirection(
        desiredVelocity.x,
        desiredVelocity.y,
        this.facingDirection
      );
    }

    return this.buildOutput(
      input,
      profile,
      desiredVelocity,
      captureRequested,
      captureReason,
      doorIdsToOpen,
      perception.hasLineOfSight,
      perception.playerInFov,
      perception.visualConfirmProgress
    );
  }

  public reset(): void {
    this.fsm.reset();
    this.aggression.reset();
    this.perception.reset();
    this.navigation.rebuildAll();
    this.patrolIndex = this.patrolWaypoints.length > 1 ? 1 : 0;
    this.patrolPauseRemainingMs = 0;
    this.spawnProtectionRemainingMs = this.initialSpawnProtectionMs;
    this.investigateTarget = null;
    this.investigateWaitRemainingMs = 0;
    this.lastKnownPlayerPos = null;
    this.searchRemainingMs = 0;
    this.searchWaypoints = [];
    this.searchWaypointIndex = 0;
    this.observedHidingSpot = null;
    this.hidingInspectionElapsedMs = 0;
    this.wasPlayerHiddenLastStep = false;
    this.lastDirectSightMs = -Infinity;
    this.lastPerceivedStimulus = null;
    this.facingDirection = 'down';
    this.facingAngleRad = directionToAngleRad('down');
  }

  private updateHidingObservation(input: VigiaControllerStepInput): void {
    const isHiddenNow = input.playerHiding.isHidden;
    const spotId = input.playerHiding.hidingSpotId;

    if (!this.wasPlayerHiddenLastStep && isHiddenNow && spotId) {
      const spot = HIDING_SPOT_CONFIG.find((s) => s.id === spotId);
      if (spot) {
        const inspectPoint: WorldPoint = { x: spot.exitX, y: spot.exitY };
        const spotCenter: WorldPoint = {
          x: spot.x + spot.width / 2,
          y: spot.y + spot.height / 2,
        };
        const distToSpot = Math.hypot(
          inspectPoint.x - input.vigiaPosition.x,
          inspectPoint.y - input.vigiaPosition.y
        );
        const angleToSpot = Math.atan2(
          inspectPoint.y - input.vigiaPosition.y,
          inspectPoint.x - input.vigiaPosition.x
        );
        const profile = this.aggression.getProfile();
        const clearToSpot = hasClearLineOfSight(
          input.vigiaPosition,
          inspectPoint,
          input.visionBlockingSegments
        );
        const sawRecently = input.nowMs - this.lastDirectSightMs <= 1000;
        const inVisualCone =
          distToSpot <= profile.visualRangePx &&
          isAngleWithinFov(
            this.facingAngleRad,
            angleToSpot,
            GAME_BALANCE.vigia.fovDegrees
          );

        if (clearToSpot && (inVisualCone || (this.fsm.getState() === 'CHASE' && sawRecently))) {
          this.observedHidingSpot = {
            spotId: spot.id,
            spotCenter,
            inspectPoint,
            observedAtMs: input.nowMs,
          };
          this.hidingInspectionElapsedMs = 0;
          this.lastPerceivedStimulus = {
            kind: 'hiding',
            origin: inspectPoint,
            label: `Esconderijo observado (${spot.name})`,
            timestampMs: input.nowMs,
            distancePx: distToSpot,
          };
        } else {
          this.observedHidingSpot = null;
          this.hidingInspectionElapsedMs = 0;
        }
      }
    } else if (this.wasPlayerHiddenLastStep && !isHiddenNow) {
      this.observedHidingSpot = null;
      this.hidingInspectionElapsedMs = 0;
    }

    this.wasPlayerHiddenLastStep = isHiddenNow;
  }

  private beginSearch(
    anchor: WorldPoint,
    nowMs: number,
    reason: string
  ): void {
    const profile = this.aggression.getProfile();
    this.searchRemainingMs = profile.searchDurationMs;
    this.searchWaypoints = this.buildSearchWaypoints(anchor);
    this.searchWaypointIndex = 0;
    this.navigation.clearPath();
    this.fsm.transition('SEARCH', reason, nowMs);
  }

  private buildSearchWaypoints(center: WorldPoint): WorldPoint[] {
    const offsets: WorldPoint[] = [
      { x: 44, y: 0 },
      { x: -44, y: 0 },
      { x: 0, y: 44 },
      { x: 0, y: -44 },
      { x: 0, y: 0 },
    ];
    const points: WorldPoint[] = [];
    for (const off of offsets) {
      const candidate = this.navigation.findNearestWalkablePoint(
        { x: center.x + off.x, y: center.y + off.y },
        4
      );
      if (
        candidate &&
        !points.some(
          (p) => Math.hypot(p.x - candidate.x, p.y - candidate.y) < 16
        )
      ) {
        points.push(candidate);
      }
    }
    return points.length > 0 ? points : [center];
  }

  private buildOutput(
    input: VigiaControllerStepInput,
    profile: ReturnType<VigiaAggressionSystem['getProfile']>,
    desiredVelocity: WorldPoint,
    captureRequested: boolean,
    captureReason: string | null,
    doorIdsToOpen: string[],
    hasLineOfSight: boolean,
    playerInFov: boolean,
    visualConfirmProgress: number
  ): VigiaControllerStepOutput {
    const state = this.fsm.getState();
    const lastTransition = this.fsm.getLastTransition();
    const diagnostic: VigiaDiagnosticSnapshot = {
      state,
      aggressionLevel: profile.level,
      aggressionLabel: profile.label,
      position: { ...input.vigiaPosition },
      collider: { ...input.vigiaBody },
      facingDirection: this.facingDirection,
      facingAngleDeg: Math.round((this.facingAngleRad * 180) / Math.PI),
      fovDegrees: GAME_BALANCE.vigia.fovDegrees,
      visualRangePx: profile.visualRangePx,
      audioRunRangePx:
        GAME_BALANCE.vigia.audio.runRangePx * profile.hearingMultiplier,
      hasLineOfSight,
      playerInFov,
      visualConfirmProgress,
      currentPath: [...this.navigation.getCurrentPath()],
      nextWaypoint: this.navigation.getNextWaypoint(),
      lastKnownPlayerPos: this.lastKnownPlayerPos
        ? { ...this.lastKnownPlayerPos }
        : null,
      lastStimulus: this.lastPerceivedStimulus
        ? { ...this.lastPerceivedStimulus }
        : null,
      searchRemainingMs: Math.round(this.searchRemainingMs),
      spawnProtectionRemainingMs: Math.round(this.spawnProtectionRemainingMs),
      lastTransitionReason: lastTransition.reason,
      observedHidingSpotId: this.observedHidingSpot?.spotId ?? null,
    };

    return {
      state,
      aggressionLevel: profile.level,
      desiredVelocity,
      facingDirection: this.facingDirection,
      facingAngleRad: this.facingAngleRad,
      captureRequested,
      captureReason,
      doorIdsToOpen,
      diagnostic,
    };
  }
}
