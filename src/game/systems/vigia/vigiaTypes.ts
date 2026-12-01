import type { Direction } from '../../config/characterCatalog';
import type { EnemyState } from '../../types/app';
import type { Segment2D } from '../../types/collision';
import type { FlashlightState, PowerState } from '../../types/lighting';
import type { RectBounds } from '../../types/map';
import type { WorldPoint } from '../../types/navigation';
import type { GamePhase, HidingState } from '../../types/survival';

export type VigiaState = EnemyState;

export type VigiaAggressionLevel = 1 | 2 | 3;

export interface VigiaAggressionProfile {
  level: VigiaAggressionLevel;
  label: string;
  patrolSpeed: number;
  investigateSpeed: number;
  chaseSpeed: number;
  searchDurationMs: number;
  visualRangePx: number;
  hearingMultiplier: number;
  visualConfirmMultiplier: number;
  patrolPauseMs: number;
}

export type SoundStimulusKind = 'walk' | 'run' | 'door' | 'power';

export interface SoundStimulus {
  id: number;
  kind: SoundStimulusKind;
  origin: WorldPoint;
  baseRangePx: number;
  timestampMs: number;
  isGlobal?: boolean;
  label: string;
}

export type PerceivedStimulusKind = 'visual' | 'audio' | 'flashlight' | 'power' | 'hiding';

export interface PerceivedStimulusRecord {
  kind: PerceivedStimulusKind;
  origin: WorldPoint;
  label: string;
  timestampMs: number;
  distancePx: number;
  attenuated?: boolean;
}

export interface ObservedHidingSpot {
  spotId: string;
  spotCenter: WorldPoint;
  inspectPoint: WorldPoint;
  observedAtMs: number;
}

export interface VigiaPerceptionInput {
  vigiaPosition: WorldPoint;
  vigiaFacingAngleRad: number;
  playerPosition: WorldPoint;
  playerBody: RectBounds;
  playerHiding: HidingState;
  flashlight: FlashlightState;
  flashlightBeamOrigin: WorldPoint;
  visionBlockingSegments: readonly Segment2D[];
  aggression: VigiaAggressionProfile;
  pendingAudioStimuli: readonly SoundStimulus[];
  deltaMs: number;
  nowMs: number;
}

export interface VigiaPerceptionResult {
  evaluatedThisStep: boolean;
  hasLineOfSight: boolean;
  playerInFov: boolean;
  playerInVisualRange: boolean;
  visualConfirmed: boolean;
  visualConfirmProgress: number;
  flashlightDetected: boolean;
  flashlightOrigin: WorldPoint | null;
  heardStimulus: PerceivedStimulusRecord | null;
  lastStimulus: PerceivedStimulusRecord | null;
}

export interface VigiaTransitionRecord {
  from: VigiaState;
  to: VigiaState;
  reason: string;
  timestampMs: number;
}

export interface VigiaControllerStepInput {
  deltaMs: number;
  nowMs: number;
  phase: GamePhase;
  isPaused: boolean;
  vigiaPosition: WorldPoint;
  vigiaBody: RectBounds;
  playerPosition: WorldPoint;
  playerBody: RectBounds;
  playerHiding: HidingState;
  flashlight: FlashlightState;
  flashlightBeamOrigin: WorldPoint;
  powerState: PowerState;
  completedObjectiveIds: readonly string[];
  visionBlockingSegments: readonly Segment2D[];
  pendingAudioStimuli: readonly SoundStimulus[];
}

export interface VigiaControllerStepOutput {
  state: VigiaState;
  aggressionLevel: VigiaAggressionLevel;
  desiredVelocity: WorldPoint;
  facingDirection: Direction;
  facingAngleRad: number;
  captureRequested: boolean;
  captureReason: string | null;
  doorIdsToOpen: string[];
  diagnostic: VigiaDiagnosticSnapshot;
}

export interface VigiaDiagnosticSnapshot {
  state: VigiaState;
  aggressionLevel: VigiaAggressionLevel;
  aggressionLabel: string;
  position: WorldPoint;
  collider: RectBounds;
  facingDirection: Direction;
  facingAngleDeg: number;
  fovDegrees: number;
  visualRangePx: number;
  audioRunRangePx: number;
  hasLineOfSight: boolean;
  playerInFov: boolean;
  visualConfirmProgress: number;
  currentPath: readonly WorldPoint[];
  nextWaypoint: WorldPoint | null;
  lastKnownPlayerPos: WorldPoint | null;
  lastStimulus: PerceivedStimulusRecord | null;
  searchRemainingMs: number;
  spawnProtectionRemainingMs: number;
  lastTransitionReason: string;
  observedHidingSpotId: string | null;
}
