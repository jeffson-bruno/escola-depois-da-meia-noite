import { describe, expect, it } from 'vitest';
import { GAME_BALANCE } from '../src/game/config/gameBalance';

describe('GAME_BALANCE', () => {
  it('mantém os parâmetros oficiais de balanceamento da IMP-04', () => {
    expect(GAME_BALANCE.player.walkSpeedPxPerSec).toBe(120);
    expect(GAME_BALANCE.player.runSpeedPxPerSec).toBe(190);
    expect(GAME_BALANCE.player.maxStamina).toBe(100);
    expect(GAME_BALANCE.player.staminaDrainPerSec).toBe(16);
    expect(GAME_BALANCE.player.staminaRecoveryPerSec).toBe(20);
    expect(GAME_BALANCE.player.staminaRecoveryDelayMs).toBe(1000);
    expect(GAME_BALANCE.player.minimumSprintStamina).toBe(15);
    expect(GAME_BALANCE.player.interactionDistancePx).toBe(42);
    expect(GAME_BALANCE.player.hidingInteractionRadiusPx).toBe(40);

    expect(GAME_BALANCE.flashlight.maxBattery).toBe(100);
    expect(GAME_BALANCE.flashlight.initialBattery).toBe(100);
    expect(GAME_BALANCE.flashlight.batteryDrainPerSec).toBe(0.55);
    expect(GAME_BALANCE.flashlight.batteryPackRestore).toBe(45);
    expect(GAME_BALANCE.flashlight.lowBatteryThreshold).toBe(20);
    expect(GAME_BALANCE.flashlight.criticalBatteryThreshold).toBe(10);
    expect(GAME_BALANCE.flashlight.rangePx).toBe(220);
    expect(GAME_BALANCE.flashlight.coneAngleDegrees).toBe(55);
    expect(GAME_BALANCE.flashlight.beamRayCount).toBe(72);

    expect(GAME_BALANCE.vigia.patrolSpeedPxPerSec).toBe(75);
    expect(GAME_BALANCE.vigia.initialChaseSpeedPxPerSec).toBe(150);
    expect(GAME_BALANCE.vigia.finalChaseSpeedPxPerSec).toBe(175);
    expect(GAME_BALANCE.vigia.initialSearchDurationSec).toBe(5);
  });
});
