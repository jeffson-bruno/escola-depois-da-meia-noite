import type { CollectibleId } from './app';
import type { RoomId } from './map';

export type DoorState = 'OPEN' | 'CLOSED' | 'LOCKED';

export type DoorOrientation = 'horizontal' | 'vertical';

/**
 * Definição de porta ou portão com origem no canto superior esquerdo (x, y).
 */
export interface DoorDefinition {
  id: string;
  name: string;
  roomId: RoomId;
  x: number;
  y: number;
  width: number;
  height: number;
  orientation: DoorOrientation;
  initialState: DoorState;
  requiredItemId?: CollectibleId;
  interactionDistance: number;
  lockedMessage?: string;
  blocksVisionWhenClosed: boolean;
  isGate?: boolean;
}

export type InteractionTargetKind =
  | 'door'
  | 'gate'
  | 'item'
  | 'electrical-panel'
  | 'hiding-spot';

export interface InteractionPromptState {
  targetId: string;
  targetName: string;
  kind: InteractionTargetKind;
  keyHint: 'E' | 'H';
  state: DoorState | 'AVAILABLE' | 'DAMAGED' | 'RESTORED' | 'HIDDEN';
  actionLabel: string;
  feedbackText: string | null;
  iconPath: string | null;
  distance: number;
}

export interface DoorInteractionResult {
  changed: boolean;
  unlocked: boolean;
  state: DoorState;
  message: string | null;
}

