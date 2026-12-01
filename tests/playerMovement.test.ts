import { describe, expect, it } from 'vitest';
import { GAME_BALANCE } from '../src/game/config/gameBalance';
import {
  computeMovementStep,
  type MovementInput,
} from '../src/game/systems/movement/playerMovement';

const NO_INPUT: MovementInput = {
  up: false,
  down: false,
  left: false,
  right: false,
  run: false,
};

describe('playerMovement', () => {
  it('retorna velocidade zero e estado IDLE sem entrada', () => {
    const res = computeMovementStep('lucas', NO_INPUT, 'down');
    expect(res.velocityX).toBe(0);
    expect(res.velocityY).toBe(0);
    expect(res.state).toBe('IDLE');
    expect(res.direction).toBe('down');
    expect(res.animationKey).toBe('lucas-idle-down');
  });

  it('aplica velocidade correta na movimentação horizontal', () => {
    const right = computeMovementStep('lucas', { ...NO_INPUT, right: true }, 'down');
    expect(right.velocityX).toBe(GAME_BALANCE.player.walkSpeedPxPerSec);
    expect(right.velocityY).toBe(0);
    expect(right.direction).toBe('right');
    expect(right.state).toBe('WALK');
    expect(right.animationKey).toBe('lucas-walk-right');

    const left = computeMovementStep('laura', { ...NO_INPUT, left: true }, 'down');
    expect(left.velocityX).toBe(-GAME_BALANCE.player.walkSpeedPxPerSec);
    expect(left.velocityY).toBe(0);
    expect(left.direction).toBe('left');
    expect(left.state).toBe('WALK');
    expect(left.animationKey).toBe('laura-walk-left');
  });

  it('aplica velocidade correta na movimentação vertical', () => {
    const up = computeMovementStep('lucas', { ...NO_INPUT, up: true }, 'down');
    expect(up.velocityX).toBe(0);
    expect(up.velocityY).toBe(-GAME_BALANCE.player.walkSpeedPxPerSec);
    expect(up.direction).toBe('up');
    expect(up.state).toBe('WALK');

    const down = computeMovementStep('laura', { ...NO_INPUT, down: true }, 'up');
    expect(down.velocityX).toBe(0);
    expect(down.velocityY).toBe(GAME_BALANCE.player.walkSpeedPxPerSec);
    expect(down.direction).toBe('down');
    expect(down.state).toBe('WALK');
  });

  it('normaliza a movimentação diagonal para não exceder a velocidade base', () => {
    const walkDiag = computeMovementStep(
      'lucas',
      { ...NO_INPUT, right: true, down: true },
      'down'
    );
    const walkMagnitude = Math.hypot(walkDiag.velocityX, walkDiag.velocityY);
    expect(walkMagnitude).toBeCloseTo(GAME_BALANCE.player.walkSpeedPxPerSec, 5);

    const runDiag = computeMovementStep(
      'laura',
      { ...NO_INPUT, left: true, up: true, run: true },
      'down'
    );
    const runMagnitude = Math.hypot(runDiag.velocityX, runDiag.velocityY);
    expect(runMagnitude).toBeCloseTo(GAME_BALANCE.player.runSpeedPxPerSec, 5);
    expect(runDiag.state).toBe('RUN');
  });

  it('cancela movimento quando teclas opostas são pressionadas', () => {
    const horizontalCancel = computeMovementStep(
      'lucas',
      { ...NO_INPUT, left: true, right: true },
      'up'
    );
    expect(horizontalCancel.velocityX).toBe(0);
    expect(horizontalCancel.velocityY).toBe(0);
    expect(horizontalCancel.state).toBe('IDLE');
    expect(horizontalCancel.direction).toBe('up');

    const verticalCancel = computeMovementStep(
      'laura',
      { ...NO_INPUT, up: true, down: true },
      'right'
    );
    expect(verticalCancel.velocityX).toBe(0);
    expect(verticalCancel.velocityY).toBe(0);
    expect(verticalCancel.state).toBe('IDLE');
    expect(verticalCancel.direction).toBe('right');
  });

  it('aplica velocidade de corrida apenas quando há movimentação direcional', () => {
    const runMove = computeMovementStep(
      'lucas',
      { ...NO_INPUT, up: true, run: true },
      'down'
    );
    expect(runMove.velocityY).toBe(-GAME_BALANCE.player.runSpeedPxPerSec);
    expect(runMove.state).toBe('RUN');
    expect(runMove.animationKey).toBe('lucas-run-up');

    const shiftOnly = computeMovementStep(
      'lucas',
      { ...NO_INPUT, run: true },
      'left'
    );
    expect(shiftOnly.velocityX).toBe(0);
    expect(shiftOnly.velocityY).toBe(0);
    expect(shiftOnly.state).toBe('IDLE');
    expect(shiftOnly.direction).toBe('left');
    expect(shiftOnly.animationKey).toBe('lucas-idle-left');
  });

  it('preserva a última direção válida ao entrar em repouso', () => {
    const walking = computeMovementStep('laura', { ...NO_INPUT, right: true }, 'down');
    expect(walking.direction).toBe('right');

    const stopped = computeMovementStep('laura', NO_INPUT, walking.direction);
    expect(stopped.direction).toBe('right');
    expect(stopped.state).toBe('IDLE');
    expect(stopped.animationKey).toBe('laura-idle-right');
  });
});
