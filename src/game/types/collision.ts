import type { RoomId } from './map';

export type ColliderKind = 'wall' | 'furniture' | 'obstacle' | 'boundary';

/**
 * Coordenadas retangulares com origem no canto superior esquerdo (x, y).
 */
export interface StaticColliderDefinition {
  id: string;
  kind: ColliderKind;
  x: number;
  y: number;
  width: number;
  height: number;
  blocksMovement: boolean;
  blocksVision: boolean;
  roomId?: RoomId;
  label?: string;
}

export interface Segment2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
