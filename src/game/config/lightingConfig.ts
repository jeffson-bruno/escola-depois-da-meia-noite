import type { FlashlightState, LightingConfig } from '../types/lighting';
import { GAME_BALANCE } from './gameBalance';

export const POWER_LIGHTING_CONFIG = {
  powerOffDarknessOpacity: 0.9,
  powerRestoredDarknessOpacity: 0.5,
  restoreTransitionDurationMs: 1200,
} as const;

export const LIGHTING_CONFIG: LightingConfig = {
  darknessOpacity: POWER_LIGHTING_CONFIG.powerOffDarknessOpacity,
  restoredDarknessOpacity: POWER_LIGHTING_CONFIG.powerRestoredDarknessOpacity,
  restoreTransitionDurationMs: POWER_LIGHTING_CONFIG.restoreTransitionDurationMs,
  ambientRadius: 65,
  ambientInnerRadius: 22,
  ambientLightIntensity: 0.85,
  enabled: true,
  powerState: 'OFF',
  rayCount: 64,
  beamRayCount: GAME_BALANCE.flashlight.beamRayCount,
  flashlightRange: GAME_BALANCE.flashlight.rangePx,
  flashlightConeAngleDegrees: GAME_BALANCE.flashlight.coneAngleDegrees,
  flashlightIntensity: GAME_BALANCE.flashlight.beamIntensity,
  darknessColor: 0x03050a,
};

export function createInitialFlashlightState(): FlashlightState {
  return {
    collected: false,
    enabled: false,
    battery: GAME_BALANCE.flashlight.initialBattery,
    maxBattery: GAME_BALANCE.flashlight.maxBattery,
    angle: 0,
    range: GAME_BALANCE.flashlight.rangePx,
    coneAngleDegrees: GAME_BALANCE.flashlight.coneAngleDegrees,
    lowBattery: false,
    criticalBattery: false,
  };
}

