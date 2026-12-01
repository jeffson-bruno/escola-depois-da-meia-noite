import { ASSET_MANIFEST } from './assetManifest';
import type { CharacterId } from '../types/app';
import type { SpriteFrameConfig } from '../types/assets';

export type Direction = 'down' | 'up' | 'left' | 'right';
export type MovementState = 'IDLE' | 'WALK' | 'RUN';

export interface CharacterAnimationSet {
  idleFrames: Record<Direction, number>;
  walkFrames: Record<Direction, readonly number[]>;
  walkFps: number;
  runFps: number;
}

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  description: string;
  portraitKey: string;
  portraitPath: string;
  textureKey: string;
  texturePath: string;
  frameConfig: SpriteFrameConfig;
  animations: CharacterAnimationSet;
  visualScale: number;
  physicsBody: {
    width: number;
    height: number;
    offsetX: number;
    offsetY: number;
  };
}

const SHARED_PLAYER_ANIMATIONS: CharacterAnimationSet = {
  idleFrames: {
    down: 0,
    up: 4,
    left: 8,
    right: 12,
  },
  walkFrames: {
    down: [0, 1, 2, 3],
    up: [4, 5, 6, 7],
    left: [8, 9, 10, 11],
    right: [12, 13, 14, 15],
  },
  walkFps: 8,
  runFps: 12,
};

const SHARED_PLAYER_BODY = {
  width: 24,
  height: 14,
  offsetX: 20,
  offsetY: 48,
} as const;

export const CHARACTER_CATALOG: Record<CharacterId, CharacterDefinition> = {
  lucas: {
    id: 'lucas',
    name: 'Lucas',
    description:
      'Estudante do CETI Miguel Arcoverde com moletom azul e mochila escolar. Ágil e atento aos ruídos do corredor.',
    portraitKey: ASSET_MANIFEST.lucasPortrait.key,
    portraitPath: ASSET_MANIFEST.lucasPortrait.path ?? '',
    textureKey: ASSET_MANIFEST.lucasSpritesheet.key,
    texturePath: ASSET_MANIFEST.lucasSpritesheet.path ?? '',
    frameConfig: ASSET_MANIFEST.lucasSpritesheet.frameConfig!,
    animations: SHARED_PLAYER_ANIMATIONS,
    visualScale: 0.65,
    physicsBody: { ...SHARED_PLAYER_BODY },
  },
  laura: {
    id: 'laura',
    name: 'Laura',
    description:
      'Estudante do CETI Miguel Arcoverde com jaqueta verde e mochila escolar. Determinada a destrancar o portão.',
    portraitKey: ASSET_MANIFEST.lauraPortrait.key,
    portraitPath: ASSET_MANIFEST.lauraPortrait.path ?? '',
    textureKey: ASSET_MANIFEST.lauraSpritesheet.key,
    texturePath: ASSET_MANIFEST.lauraSpritesheet.path ?? '',
    frameConfig: ASSET_MANIFEST.lauraSpritesheet.frameConfig!,
    animations: SHARED_PLAYER_ANIMATIONS,
    visualScale: 0.65,
    physicsBody: { ...SHARED_PLAYER_BODY },
  },
};

export const CHARACTER_LIST: readonly CharacterDefinition[] = [
  CHARACTER_CATALOG.lucas,
  CHARACTER_CATALOG.laura,
];

export function getCharacterAnimationKey(
  characterId: CharacterId,
  state: MovementState,
  direction: Direction
): string {
  return `${characterId}-${state.toLowerCase()}-${direction}`;
}
