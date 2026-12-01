import type { CharacterId, ItemId } from './app';
import type { MovementState } from '../config/characterCatalog';
import type { Segment2D } from './collision';
import type { DoorState, InteractionPromptState } from './interaction';
import type { FlashlightState, PowerState } from './lighting';
import type { RectBounds, RoomId } from './map';
import type { WorldPoint } from './navigation';

export type GamePhase =
  | 'INITIALIZING'
  | 'PLAYING'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type ItemCategory = 'tool' | 'consumable' | 'key' | 'progression' | 'lore';

export interface ItemCatalogEntry {
  id: ItemId;
  name: string;
  description: string;
  category: ItemCategory;
  stackable: boolean;
  iconPath: string;
  textureKey: string;
  isEssential: boolean;
}

export interface NoteEntry {
  id: string;
  title: string;
  roomId: RoomId;
  lines: readonly string[];
}

export interface ItemSpawnDefinition {
  spawnId: string;
  itemId: ItemId;
  noteId?: string;
  roomId: RoomId;
  x: number;
  y: number;
  width: number;
  height: number;
  interactionRadius: number;
  label: string;
}

export interface ElectricalPanelDefinition {
  id: string;
  name: string;
  roomId: RoomId;
  bounds: RectBounds;
  interactionDistance: number;
}

export interface HidingSpotDefinition {
  id: string;
  name: string;
  roomId: RoomId;
  x: number;
  y: number;
  width: number;
  height: number;
  interactionRadius: number;
  exitX: number;
  exitY: number;
}

export interface HidingState {
  isHidden: boolean;
  hidingSpotId: string | null;
}

export interface InventoryItemSlot {
  id: ItemId;
  name: string;
  description: string;
  category: ItemCategory;
  quantity: number;
  stackable: boolean;
  iconPath: string;
}

export interface InventorySnapshot {
  slots: InventoryItemSlot[];
  batteryPacks: number;
  hasFlashlight: boolean;
  hasOfficeKey: boolean;
  hasGateKey: boolean;
  hasFuse: boolean;
  notesCollected: number;
}

export interface StaminaState {
  current: number;
  max: number;
  exhausted: boolean;
  isSprinting: boolean;
  recoveryDelayRemainingMs: number;
}

export type ObjectiveStatus = 'PENDING' | 'ACTIVE' | 'COMPLETED';

export interface ObjectiveDefinition {
  id: string;
  title: string;
  description: string;
  hint: string;
  dependencies: readonly string[];
}

export interface ObjectiveProgressItem {
  id: string;
  title: string;
  description: string;
  hint: string;
  status: ObjectiveStatus;
}

export interface ObjectivesSnapshot {
  items: ObjectiveProgressItem[];
  activeObjective: ObjectiveProgressItem | null;
  completedCount: number;
  totalCount: number;
  recentCompletedTitle: string | null;
}

export interface ActiveNoteModal {
  noteId: string;
  title: string;
  lines: readonly string[];
}

export interface VictorySummary {
  characterId: CharacterId;
  completionTimeMs: number;
  completedObjectives: number;
  totalObjectives: number;
  powerRestored: boolean;
}

export interface GameOverSummary {
  characterId: CharacterId;
  elapsedTimeMs: number;
  completedObjectives: number;
  totalObjectives: number;
  aggressionLevel: 1 | 2 | 3;
  captureReason: string;
}

export type GameplayEventType =
  | 'PLAYER_STARTED_SPRINT'
  | 'PLAYER_STOPPED_SPRINT'
  | 'PLAYER_INTERACTED'
  | 'DOOR_UNLOCKED'
  | 'DOOR_OPENED'
  | 'GATE_UNLOCKED'
  | 'ITEM_COLLECTED'
  | 'ITEM_CONSUMED'
  | 'POWER_RESTORED'
  | 'PLAYER_ENTERED_HIDING_SPOT'
  | 'PLAYER_EXITED_HIDING_SPOT'
  | 'OBJECTIVE_COMPLETED'
  | 'EXIT_REACHED'
  | 'VICTORY_ACHIEVED'
  | 'PLAYER_CAPTURED'
  | 'GAME_OVER';

export interface GameplayEvent {
  type: GameplayEventType;
  timestampMs: number;
  payload?: Record<string, unknown>;
}

export interface GameHudSnapshot {
  phase: GamePhase;
  characterId: CharacterId;
  elapsedTimeMs: number;
  stamina: StaminaState;
  flashlight: FlashlightState;
  powerState: PowerState;
  inventory: InventorySnapshot;
  objectives: ObjectivesSnapshot;
  hiding: HidingState;
  interactionPrompt: InteractionPromptState | null;
  statusMessage: string | null;
  activeNote: ActiveNoteModal | null;
}

export interface VigiaWorldQuerySnapshot {
  phase: GamePhase;
  playerPosition: WorldPoint;
  playerBody: RectBounds;
  movementState: MovementState;
  isSprinting: boolean;
  hiding: HidingState;
  flashlight: FlashlightState;
  flashlightBeamOrigin?: WorldPoint;
  powerState: PowerState;
  completedObjectiveIds: string[];
  doors: Array<{
    id: string;
    state: DoorState;
    bounds: RectBounds;
  }>;
  visionBlockingSegments: Segment2D[];
}
