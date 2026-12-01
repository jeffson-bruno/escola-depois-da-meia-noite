import { ASSET_MANIFEST } from './assetManifest';
import type { Direction } from './characterCatalog';
import { GAME_BALANCE } from './gameBalance';
import type { SpriteFrameConfig } from '../types/assets';
import type { WorldPoint } from '../types/navigation';

export type VigiaBehaviorMode = 'IDLE' | 'PATROL' | 'INVESTIGATE' | 'CHASE';

export interface VigiaEntityConfig {
  textureKey: string;
  texturePath: string;
  frameConfig: SpriteFrameConfig;
  visualScale: number;
  physicsBody: {
    width: number;
    height: number;
    offsetX: number;
    offsetY: number;
  };
  /** Deslocamento vertical em px do centro do sprite até o centro do collider dos pés. */
  colliderCenterOffsetY: number;
  animations: {
    idleFrames: Record<Direction, number>;
    walkFrames: Record<Direction, readonly number[]>;
    patrolFps: number;
    investigateFps: number;
    chaseFps: number;
  };
}

const vigiaAsset = ASSET_MANIFEST.vigiaSpritesheet;

/**
 * Configuração física e visual do Vigia derivada diretamente de vigia-spritesheet-normalized.png
 * (320x320, grid 4x4 de 80x80, silhueta ocupando y=6..77, pés em y=77).
 * Em visualScale 0.70:
 * - Altura visual aparente: ~49.7 px (> ~34 px dos estudantes Lucas e Laura)
 * - Collider dos pés: 28 * 0.70 = 19.6 x 14.0 px (compatível com VIGIA_NAVIGATION_CLEARANCE 20x14)
 */
export const VIGIA_ENTITY_CONFIG: VigiaEntityConfig = {
  textureKey: vigiaAsset.key,
  texturePath: vigiaAsset.path ?? '',
  frameConfig: vigiaAsset.frameConfig!,
  visualScale: 0.7,
  physicsBody: {
    width: 28,
    height: 20,
    offsetX: 26,
    offsetY: 57,
  },
  colliderCenterOffsetY: (57 + 20 / 2 - 40) * 0.7, // +18.9 px abaixo do centro do sprite
  animations: {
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
    patrolFps: 6,
    investigateFps: 8,
    chaseFps: 11,
  },
};

export function getVigiaAnimationKey(
  mode: VigiaBehaviorMode,
  direction: Direction
): string {
  return `vigia-${mode.toLowerCase()}-${direction}`;
}

/**
 * Posição inicial validada do Vigia no corredor norte-leste (próximo à Diretoria / Elétrica),
 * distante do spawn do jogador na Sala de Aula 01 (595, 550) e fora de paredes/móveis.
 */
export const VIGIA_INITIAL_SPAWN: WorldPoint = {
  x: 1316,
  y: 340,
};

/**
 * Pontos de patrulhamento validados contra a NavigationGrid com folga VIGIA_NAVIGATION_CLEARANCE (20x14),
 * cobrindo corredores norte/oeste/leste, pátio central e área interna do portão sem exigir portas trancadas.
 */
export const VIGIA_PATROL_WAYPOINTS: readonly WorldPoint[] = [
  { x: 1316, y: 340 }, // Corredor Norte-Leste (próximo à Diretoria)
  { x: 1420, y: 428 }, // Corredor Leste (próximo à Sala 02)
  { x: 1180, y: 340 }, // Corredor Norte-Centro-Leste
  { x: 836, y: 340 },  // Junção Norte do Pátio Central
  { x: 732, y: 484 },  // Pátio Central — Ala Oeste (próximo à Sala 01)
  { x: 836, y: 812 },  // Área do Portão Principal (via porta de vidro aberta)
  { x: 940, y: 484 },  // Pátio Central — Ala Leste
  { x: 524, y: 340 },  // Corredor Norte-Oeste
  { x: 276, y: 340 },  // Corredor Extremo Oeste (próximo ao Lab)
  { x: 276, y: 468 },  // Corredor Lateral Oeste (próximo aos armários)
];

export const VIGIA_ELECTRICAL_STIMULUS_TARGET: WorldPoint = {
  x: 1472,
  y: 212,
};

export const VIGIA_AGGRESSION_PROFILES = {
  1: {
    level: 1 as const,
    label: 'Patrulhamento inicial',
    patrolSpeed: GAME_BALANCE.vigia.patrolSpeedPxPerSec,
    investigateSpeed: GAME_BALANCE.vigia.investigateSpeedPxPerSec,
    chaseSpeed: GAME_BALANCE.vigia.initialChaseSpeedPxPerSec,
    searchDurationMs: GAME_BALANCE.vigia.initialSearchDurationSec * 1000,
    visualRangePx: GAME_BALANCE.vigia.visualRangePx,
    hearingMultiplier: 1,
    visualConfirmMultiplier: 1,
    patrolPauseMs: GAME_BALANCE.vigia.patrolPauseMaxMs,
  },
  2: {
    level: 2 as const,
    label: 'Alerta',
    patrolSpeed: GAME_BALANCE.vigia.level2PatrolSpeedPxPerSec,
    investigateSpeed: GAME_BALANCE.vigia.level2InvestigateSpeedPxPerSec,
    chaseSpeed: GAME_BALANCE.vigia.initialChaseSpeedPxPerSec,
    searchDurationMs: GAME_BALANCE.vigia.level2SearchDurationSec * 1000,
    visualRangePx:
      GAME_BALANCE.vigia.visualRangePx + GAME_BALANCE.vigia.level2VisualRangeBonusPx,
    hearingMultiplier: GAME_BALANCE.vigia.audio.level2HearingMultiplier,
    visualConfirmMultiplier: 1.15,
    patrolPauseMs: 1200,
  },
  3: {
    level: 3 as const,
    label: 'Perseguição final',
    patrolSpeed: GAME_BALANCE.vigia.level3PatrolSpeedPxPerSec,
    investigateSpeed: GAME_BALANCE.vigia.level3InvestigateSpeedPxPerSec,
    chaseSpeed: GAME_BALANCE.vigia.finalChaseSpeedPxPerSec,
    searchDurationMs: GAME_BALANCE.vigia.level3SearchDurationSec * 1000,
    visualRangePx:
      GAME_BALANCE.vigia.visualRangePx + GAME_BALANCE.vigia.level3VisualRangeBonusPx,
    hearingMultiplier: GAME_BALANCE.vigia.audio.level3HearingMultiplier,
    visualConfirmMultiplier: 1.35,
    patrolPauseMs: GAME_BALANCE.vigia.patrolPauseMinMs,
  },
} as const;
