import { describe, expect, it } from 'vitest';
import { GAME_BALANCE } from '../src/game/config/gameBalance';
import { FlashlightSystem } from '../src/game/systems/flashlight/FlashlightSystem';
import { StaminaSystem } from '../src/game/systems/stamina/StaminaSystem';

describe('Sistema de lanterna, bateria e reposição', () => {
  it('inicia indisponível e rejeita ativação ou recarga antes da coleta', () => {
    const flashlight = new FlashlightSystem();
    expect(flashlight.isCollected()).toBe(false);
    expect(flashlight.isEnabled()).toBe(false);

    const toggleBefore = flashlight.toggle();
    expect(toggleBefore.changed).toBe(false);
    expect(toggleBefore.reason).toBe('not-collected');

    const rechargeBefore = flashlight.recharge(2);
    expect(rechargeBefore.recharged).toBe(false);
    expect(rechargeBefore.reason).toBe('not-collected');
  });

  it('alterna ligada/desligada, consome bateria só quando ligada e ativa sem pausa, e desliga ao zerar', () => {
    const flashlight = new FlashlightSystem();
    flashlight.collect();
    expect(flashlight.isCollected()).toBe(true);

    // Desligada não consome bateria
    flashlight.update(5000, false);
    expect(flashlight.getState().battery).toBe(100);

    // Liga e verifica direcionamento pelo mouse
    expect(flashlight.toggle().enabled).toBe(true);
    const angle = flashlight.aimAtPoint(100, 100, 100, 200);
    expect(angle).toBeCloseTo(Math.PI / 2, 3);

    // Pausa não consome bateria
    flashlight.update(10000, true);
    expect(flashlight.getState().battery).toBe(100);

    // 10s ligada consome 10 * 0.55 = 5.5
    flashlight.update(10000, false);
    expect(flashlight.getState().battery).toBeCloseTo(
      100 - GAME_BALANCE.flashlight.batteryDrainPerSec * 10,
      2
    );

    // Drena o restante até esgotar
    const depletion = flashlight.update(200000, false);
    expect(depletion.depletedNow).toBe(true);
    expect(flashlight.getState().battery).toBe(0);
    expect(flashlight.isEnabled()).toBe(false);

    // Bateria zero impede ativação
    const retryOn = flashlight.toggle();
    expect(retryOn.changed).toBe(false);
    expect(retryOn.reason).toBe('empty-battery');
  });

  it('recarrega bateria com limite máximo de 100 e rejeita casos inválidos', () => {
    const flashlight = new FlashlightSystem();
    flashlight.collect();

    // Bateria cheia não consome pilha
    const fullTry = flashlight.recharge(2);
    expect(fullTry.recharged).toBe(false);
    expect(fullTry.reason).toBe('already-full');

    // Sem pilhas disponíveis é rejeitado
    flashlight.toggle();
    flashlight.update(100000, false); // drena 55 -> 45%
    expect(flashlight.recharge(0).reason).toBe('no-packs');

    // Recarrega +45% (45 -> 90)
    const r1 = flashlight.recharge(2);
    expect(r1.recharged).toBe(true);
    expect(r1.battery).toBeCloseTo(90, 1);

    // Recarrega mais uma vez e limita a 100
    const r2 = flashlight.recharge(1);
    expect(r2.recharged).toBe(true);
    expect(r2.battery).toBe(100);
  });
});

describe('Sistema de stamina e corrida', () => {
  it('consome stamina apenas em corrida com movimento real, respeita atraso, esgotamento e pausa', () => {
    const stamina = new StaminaSystem();
    expect(stamina.getState().current).toBe(100);

    // Caminhada e repouso não consomem
    stamina.update({
      wantsToRun: false,
      isMoving: true,
      isHidden: false,
      isPaused: false,
      deltaMs: 1000,
    });
    expect(stamina.getState().current).toBe(100);

    // Shift segurado sem movimento real (parado contra parede / sem tecla direcional) não consome
    stamina.update({
      wantsToRun: true,
      isMoving: false,
      isHidden: false,
      isPaused: false,
      deltaMs: 1000,
    });
    expect(stamina.getState().current).toBe(100);

    // Corrida real por 2s consome 2 * 16 = 32
    const sprintStart = stamina.update({
      wantsToRun: true,
      isMoving: true,
      isHidden: false,
      isPaused: false,
      deltaMs: 2000,
    });
    expect(sprintStart.startedSprinting).toBe(true);
    expect(stamina.getState().current).toBeCloseTo(68, 2);

    // Pausa congela estado
    stamina.update({
      wantsToRun: false,
      isMoving: false,
      isHidden: false,
      isPaused: true,
      deltaMs: 5000,
    });
    expect(stamina.getState().current).toBeCloseTo(68, 2);

    // Corre até esgotar
    stamina.update({
      wantsToRun: true,
      isMoving: true,
      isHidden: false,
      isPaused: false,
      deltaMs: 5000,
    });
    expect(stamina.getState().current).toBe(0);
    expect(stamina.getState().exhausted).toBe(true);
    expect(stamina.canStartOrContinueSprint()).toBe(false);

    // Durante atraso de 1000ms não recupera
    stamina.update({
      wantsToRun: false,
      isMoving: false,
      isHidden: false,
      isPaused: false,
      deltaMs: 800,
    });
    expect(stamina.getState().current).toBe(0);

    // Completa atraso (200ms) + 500ms de recuperação = +10 (abaixo do mínimo de 15 -> ainda bloqueado)
    stamina.update({
      wantsToRun: false,
      isMoving: false,
      isHidden: false,
      isPaused: false,
      deltaMs: 700,
    });
    expect(stamina.getState().current).toBeCloseTo(10, 1);
    expect(stamina.canStartOrContinueSprint()).toBe(false);

    // Mais 500ms (+10 -> 20 >= 15) libera corrida novamente
    stamina.update({
      wantsToRun: false,
      isMoving: false,
      isHidden: false,
      isPaused: false,
      deltaMs: 500,
    });
    expect(stamina.getState().current).toBeCloseTo(20, 1);
    expect(stamina.canStartOrContinueSprint()).toBe(true);
  });
});
