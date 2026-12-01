export type TransitionPhase = 'IDLE' | 'CLOSING' | 'COVERED' | 'OPENING';

export interface DarkLiquidTransitionConfig {
  closeDurationMs: number;
  holdMinMs: number;
  openDurationMs: number;
  safetyTimeoutMs: number;
  reducedMotion: boolean;
}

export const DEFAULT_TRANSITION_CONFIG: DarkLiquidTransitionConfig = {
  closeDurationMs: 650,
  holdMinMs: 200,
  openDurationMs: 750,
  safetyTimeoutMs: 12000,
  reducedMotion: false,
};
