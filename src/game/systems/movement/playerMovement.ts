import { GAME_BALANCE } from '../../config/gameBalance';
import {
  getCharacterAnimationKey,
  type Direction,
  type MovementState,
} from '../../config/characterCatalog';
import type { CharacterId } from '../../types/app';

export interface MovementInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  run: boolean;
}

export interface MovementStepResult {
  velocityX: number;
  velocityY: number;
  direction: Direction;
  state: MovementState;
  animationKey: string;
}

/**
 * Resolves the directional vector and speed from keyboard booleans.
 * - Cancels opposing axes (left + right => 0, up + down => 0).
 * - Normalizes diagonal vectors so diagonal speed never exceeds single-axis speed.
 * - Applies run speed only when there is actual directional movement.
 */
export function computeMovementStep(
  characterId: CharacterId,
  input: MovementInput,
  currentDirection: Direction
): MovementStepResult {
  const axisX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const axisY = (input.down ? 1 : 0) - (input.up ? 1 : 0);

  if (axisX === 0 && axisY === 0) {
    return {
      velocityX: 0,
      velocityY: 0,
      direction: currentDirection,
      state: 'IDLE',
      animationKey: getCharacterAnimationKey(characterId, 'IDLE', currentDirection),
    };
  }

  const isDiagonal = axisX !== 0 && axisY !== 0;
  const normX = isDiagonal ? axisX * Math.SQRT1_2 : axisX;
  const normY = isDiagonal ? axisY * Math.SQRT1_2 : axisY;

  const state: MovementState = input.run ? 'RUN' : 'WALK';
  const speed = input.run
    ? GAME_BALANCE.player.runSpeedPxPerSec
    : GAME_BALANCE.player.walkSpeedPxPerSec;

  const direction = resolveMovementDirection(axisX, axisY, currentDirection);

  return {
    velocityX: normX * speed,
    velocityY: normY * speed,
    direction,
    state,
    animationKey: getCharacterAnimationKey(characterId, state, direction),
  };
}

/**
 * Consistent axis priority for diagonal movement:
 * horizontal axis takes precedence when moving diagonally,
 * preventing animation flickering when both keys are held.
 */
export function resolveMovementDirection(
  axisX: number,
  axisY: number,
  fallback: Direction
): Direction {
  if (axisX < 0) return 'left';
  if (axisX > 0) return 'right';
  if (axisY < 0) return 'up';
  if (axisY > 0) return 'down';
  return fallback;
}
