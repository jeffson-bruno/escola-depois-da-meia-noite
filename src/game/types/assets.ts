export type AssetType =
  | 'background'
  | 'ui'
  | 'portrait'
  | 'reference'
  | 'spritesheet'
  | 'map'
  | 'item'
  | 'object';

export type AssetValidationStatus =
  | 'validated'
  | 'normalized'
  | 'sliced'
  | 'missing-source';

export interface SpriteFrameConfig {
  frameWidth: number;
  frameHeight: number;
  columns: number;
  rows: number;
  totalFrames: number;
  rowOrder: readonly ['down', 'up', 'left', 'right'];
}

export interface AssetEntry {
  key: string;
  path: string | null;
  type: AssetType;
  dimensions: { width: number; height: number } | null;
  hasAlpha: boolean;
  frameConfig?: SpriteFrameConfig;
  status: AssetValidationStatus;
  sourceOrigin: 'original' | 'processed' | 'unavailable';
  originalFile: string | null;
  notes?: string;
}
