export type PowerState = 'OFF' | 'RESTORED';

export interface FlashlightState {
  collected: boolean;
  enabled: boolean;
  battery: number;
  maxBattery: number;
  angle: number;
  range: number;
  coneAngleDegrees: number;
  lowBattery: boolean;
  criticalBattery: boolean;
}

export interface LightingConfig {
  darknessOpacity: number;
  restoredDarknessOpacity: number;
  restoreTransitionDurationMs: number;
  ambientRadius: number;
  ambientInnerRadius: number;
  ambientLightIntensity: number;
  enabled: boolean;
  powerState: PowerState;
  rayCount: number;
  beamRayCount: number;
  flashlightRange: number;
  flashlightConeAngleDegrees: number;
  flashlightIntensity: number;
  darknessColor: number;
}

export interface LightingLayerBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LightingStatusSnapshot {
  enabled: boolean;
  powerState: PowerState;
  darknessOpacity: number;
  ambientRadius: number;
  ambientInnerRadius: number;
  playerX: number;
  playerY: number;
  beamOriginX: number;
  beamOriginY: number;
  layerBounds: LightingLayerBounds;
  rendererType: string;
  blockingSegmentCount: number;
  flashlight: FlashlightState;
}

