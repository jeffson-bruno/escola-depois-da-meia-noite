import { GAME_BALANCE } from '../../config/gameBalance';
import type { StaminaState } from '../../types/survival';

export interface StaminaStepInput {
  wantsToRun: boolean;
  isMoving: boolean;
  isHidden: boolean;
  isPaused: boolean;
  deltaMs: number;
}

export interface StaminaStepResult {
  state: StaminaState;
  startedSprinting: boolean;
  stoppedSprinting: boolean;
}

/**
 * Gerenciador puro de stamina para corrida.
 * - Só consome quando há corrida com deslocamento real (isMoving === true).
 * - Quando esgota, impede nova corrida até recuperar pelo menos minimumSprintStamina.
 * - Recupera após staminaRecoveryDelayMs sem corrida.
 */
export class StaminaSystem {
  private current: number = GAME_BALANCE.player.maxStamina;
  private exhausted = false;
  private isSprinting = false;
  private recoveryDelayRemainingMs = 0;

  public canStartOrContinueSprint(): boolean {
    if (this.current <= 0) {
      return false;
    }
    if (this.exhausted && this.current < GAME_BALANCE.player.minimumSprintStamina) {
      return false;
    }
    return true;
  }

  public update(input: StaminaStepInput): StaminaStepResult {
    const prevSprinting = this.isSprinting;

    if (input.isPaused || input.deltaMs <= 0) {
      return {
        state: this.getState(),
        startedSprinting: false,
        stoppedSprinting: false,
      };
    }

    const dtSec = input.deltaMs / 1000;
    const canAttemptSprint =
      input.wantsToRun &&
      input.isMoving &&
      !input.isHidden &&
      this.canStartOrContinueSprint();

    if (canAttemptSprint) {
      const drained = Math.max(
        0,
        this.current - GAME_BALANCE.player.staminaDrainPerSec * dtSec
      );
      this.current = drained;
      this.recoveryDelayRemainingMs = GAME_BALANCE.player.staminaRecoveryDelayMs;

      if (this.current <= 0) {
        this.current = 0;
        this.exhausted = true;
        this.isSprinting = false;
      } else {
        this.exhausted = false;
        this.isSprinting = true;
      }
    } else {
      this.isSprinting = false;
      let recoveryDeltaMs = input.deltaMs;

      if (this.recoveryDelayRemainingMs > 0) {
        const consumedDelayMs = Math.min(
          this.recoveryDelayRemainingMs,
          recoveryDeltaMs
        );
        this.recoveryDelayRemainingMs -= consumedDelayMs;
        recoveryDeltaMs -= consumedDelayMs;
      }

      if (
        this.recoveryDelayRemainingMs === 0 &&
        recoveryDeltaMs > 0 &&
        this.current < GAME_BALANCE.player.maxStamina
      ) {
        this.current = Math.min(
          GAME_BALANCE.player.maxStamina,
          this.current +
            GAME_BALANCE.player.staminaRecoveryPerSec * (recoveryDeltaMs / 1000)
        );
        if (
          this.exhausted &&
          this.current >= GAME_BALANCE.player.minimumSprintStamina
        ) {
          this.exhausted = false;
        }
      }
    }

    return {
      state: this.getState(),
      startedSprinting: !prevSprinting && this.isSprinting,
      stoppedSprinting: prevSprinting && !this.isSprinting,
    };
  }

  public getState(): StaminaState {
    return {
      current: Math.round(this.current * 100) / 100,
      max: GAME_BALANCE.player.maxStamina,
      exhausted: this.exhausted,
      isSprinting: this.isSprinting,
      recoveryDelayRemainingMs: this.recoveryDelayRemainingMs,
    };
  }

  public reset(): void {
    this.current = GAME_BALANCE.player.maxStamina;
    this.exhausted = false;
    this.isSprinting = false;
    this.recoveryDelayRemainingMs = 0;
  }
}
