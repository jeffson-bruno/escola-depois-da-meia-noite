export type RoomId =
  | 'classroom-01'
  | 'classroom-02'
  | 'library'
  | 'office'
  | 'computer-lab'
  | 'electrical-room'
  | 'courtyard'
  | 'corridors'
  | 'bathrooms'
  | 'main-gate-area';

export interface RectBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RoomDefinition {
  id: RoomId;
  name: string;
  bounds: RectBounds;
  subBounds?: readonly RectBounds[];
  accessDoorIds: readonly string[];
  accessible: boolean;
  notes?: string;
}
