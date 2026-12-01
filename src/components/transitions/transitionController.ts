import {
  DEFAULT_TRANSITION_CONFIG,
  type DarkLiquidTransitionConfig,
  type TransitionPhase,
} from './transitionTypes';

export interface StartTransitionOptions {
  awaitReadySignal?: boolean;
  reducedMotion?: boolean;
  onPhaseChange?: (phase: TransitionPhase) => void;
  onCovered: () => void;
  onBeforeOpen?: () => void;
  onOpened?: () => void;
  onTimeout?: () => void;
}

/**
 * Máquina de estados determinística para a transição cinematográfica líquida.
 * Garante bloqueio contra cliques duplicados, cobertura total antes da troca
 * de rota e sincronização opcional com o evento GAME_READY.
 */
export class ScreenTransitionController {
  private phase: TransitionPhase = 'IDLE';
  private awaitReadySignal = false;
  private readyReceived = false;
  private holdElapsed = false;
  private currentOptions: StartTransitionOptions | null = null;
  private closeTimer: ReturnType<typeof setTimeout> | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private openTimer: ReturnType<typeof setTimeout> | null = null;
  private safetyTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly baseConfig: DarkLiquidTransitionConfig;

  constructor(config: Partial<DarkLiquidTransitionConfig> = {}) {
    this.baseConfig = {
      ...DEFAULT_TRANSITION_CONFIG,
      ...config,
    };
  }

  public getPhase(): TransitionPhase {
    return this.phase;
  }

  public isActive(): boolean {
    return this.phase !== 'IDLE';
  }

  public start(options: StartTransitionOptions): boolean {
    if (this.phase !== 'IDLE') {
      return false;
    }

    const reduced = options.reducedMotion ?? this.baseConfig.reducedMotion;
    const closeMs = reduced
      ? Math.min(120, this.baseConfig.closeDurationMs)
      : this.baseConfig.closeDurationMs;
    const holdMs = reduced
      ? Math.min(40, this.baseConfig.holdMinMs)
      : this.baseConfig.holdMinMs;
    const openMs = reduced
      ? Math.min(140, this.baseConfig.openDurationMs)
      : this.baseConfig.openDurationMs;

    this.currentOptions = options;
    this.awaitReadySignal = Boolean(options.awaitReadySignal);
    this.readyReceived = !this.awaitReadySignal;
    this.holdElapsed = false;
    this.setPhase('CLOSING');

    this.closeTimer = setTimeout(() => {
      this.closeTimer = null;
      if (this.phase !== 'CLOSING') return;

      this.setPhase('COVERED');
      this.currentOptions?.onCovered();

      this.holdTimer = setTimeout(() => {
        this.holdTimer = null;
        this.holdElapsed = true;
        this.tryBeginOpening(openMs);
      }, holdMs);

      if (this.awaitReadySignal) {
        this.safetyTimer = setTimeout(() => {
          this.safetyTimer = null;
          if (this.phase === 'COVERED' && !this.readyReceived) {
            const timeoutCb = this.currentOptions?.onTimeout;
            this.cancel();
            timeoutCb?.();
          }
        }, this.baseConfig.safetyTimeoutMs);
      }
    }, closeMs);

    return true;
  }

  public markGameReady(): void {
    if (!this.awaitReadySignal) {
      return;
    }
    this.readyReceived = true;
    if (this.safetyTimer) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
    const reduced =
      this.currentOptions?.reducedMotion ?? this.baseConfig.reducedMotion;
    const openMs = reduced
      ? Math.min(140, this.baseConfig.openDurationMs)
      : this.baseConfig.openDurationMs;
    this.tryBeginOpening(openMs);
  }

  public cancel(): void {
    this.clearTimers();
    this.awaitReadySignal = false;
    this.readyReceived = false;
    this.holdElapsed = false;
    const onPhaseChange = this.currentOptions?.onPhaseChange;
    this.currentOptions = null;
    this.phase = 'IDLE';
    onPhaseChange?.('IDLE');
  }

  private tryBeginOpening(openMs: number): void {
    if (
      this.phase !== 'COVERED' ||
      !this.holdElapsed ||
      !this.readyReceived
    ) {
      return;
    }

    if (this.safetyTimer) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }

    this.currentOptions?.onBeforeOpen?.();
    this.setPhase('OPENING');

    this.openTimer = setTimeout(() => {
      this.openTimer = null;
      if (this.phase !== 'OPENING') return;
      const openedCb = this.currentOptions?.onOpened;
      const onPhaseChange = this.currentOptions?.onPhaseChange;
      this.currentOptions = null;
      this.phase = 'IDLE';
      onPhaseChange?.('IDLE');
      openedCb?.();
    }, openMs);
  }

  private setPhase(next: TransitionPhase): void {
    this.phase = next;
    this.currentOptions?.onPhaseChange?.(next);
  }

  private clearTimers(): void {
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    if (this.holdTimer) {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
    }
    if (this.openTimer) {
      clearTimeout(this.openTimer);
      this.openTimer = null;
    }
    if (this.safetyTimer) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
  }
}
