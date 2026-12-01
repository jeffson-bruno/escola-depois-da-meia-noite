import { GAME_BALANCE } from '../../config/gameBalance';
import { createInitialFlashlightState } from '../../config/lightingConfig';
import type { FlashlightState } from '../../types/lighting';

export interface FlashlightToggleResult {
  changed: boolean;
  enabled: boolean;
  reason?: 'not-collected' | 'empty-battery' | 'hidden';
  message?: string;
}

export interface BatteryRechargeResult {
  recharged: boolean;
  reason?: 'not-collected' | 'no-packs' | 'already-full';
  battery: number;
  restoredAmount: number;
  message: string;
}

/**
 * Gerenciador puro do estado da lanterna, bateria e direcionamento.
 * Mantém o contrato claro para consumo contínuo, recarga com pilhas e bloqueios.
 */
export class FlashlightSystem {
  private state: FlashlightState = createInitialFlashlightState();

  public collect(): void {
    this.state.collected = true;
    this.syncThresholdFlags();
  }

  public isCollected(): boolean {
    return this.state.collected;
  }

  public isEnabled(): boolean {
    return this.state.collected && this.state.enabled && this.state.battery > 0;
  }

  public toggle(isHidden = false): FlashlightToggleResult {
    if (!this.state.collected) {
      return {
        changed: false,
        enabled: false,
        reason: 'not-collected',
        message: 'Você ainda não encontrou uma lanterna.',
      };
    }

    if (this.state.enabled) {
      this.state.enabled = false;
      return {
        changed: true,
        enabled: false,
      };
    }

    if (isHidden) {
      return {
        changed: false,
        enabled: false,
        reason: 'hidden',
        message: 'Não é possível acender a lanterna dentro de um esconderijo.',
      };
    }

    if (this.state.battery <= 0) {
      this.state.enabled = false;
      return {
        changed: false,
        enabled: false,
        reason: 'empty-battery',
        message: 'A bateria da lanterna acabou. Use uma pilha com [R].',
      };
    }

    this.state.enabled = true;
    return {
      changed: true,
      enabled: true,
    };
  }

  public forceTurnOff(): boolean {
    if (!this.state.enabled) {
      return false;
    }
    this.state.enabled = false;
    return true;
  }

  public setAimAngle(angleRad: number): void {
    if (Number.isFinite(angleRad)) {
      this.state.angle = angleRad;
    }
  }

  public aimAtPoint(
    originX: number,
    originY: number,
    targetX: number,
    targetY: number
  ): number {
    const dx = targetX - originX;
    const dy = targetY - originY;
    if (dx === 0 && dy === 0) {
      return this.state.angle;
    }
    const angle = Math.atan2(dy, dx);
    this.state.angle = angle;
    return angle;
  }

  public update(deltaMs: number, isPaused: boolean): { depletedNow: boolean } {
    if (isPaused || deltaMs <= 0 || !this.state.collected || !this.state.enabled) {
      return { depletedNow: false };
    }

    const drain =
      GAME_BALANCE.flashlight.batteryDrainPerSec * (deltaMs / 1000);
    this.state.battery = Math.max(0, this.state.battery - drain);
    this.syncThresholdFlags();

    if (this.state.battery <= 0) {
      this.state.battery = 0;
      this.state.enabled = false;
      this.syncThresholdFlags();
      return { depletedNow: true };
    }

    return { depletedNow: false };
  }

  public recharge(availablePacks: number): BatteryRechargeResult {
    if (!this.state.collected) {
      return {
        recharged: false,
        reason: 'not-collected',
        battery: this.state.battery,
        restoredAmount: 0,
        message: 'Encontre a lanterna antes de utilizar pilhas.',
      };
    }

    if (availablePacks <= 0) {
      return {
        recharged: false,
        reason: 'no-packs',
        battery: this.state.battery,
        restoredAmount: 0,
        message: 'Você não possui pilhas sobressalentes.',
      };
    }

    if (this.state.battery >= this.state.maxBattery) {
      return {
        recharged: false,
        reason: 'already-full',
        battery: this.state.battery,
        restoredAmount: 0,
        message: 'A bateria da lanterna já está carregada.',
      };
    }

    const before = this.state.battery;
    const after = Math.min(
      this.state.maxBattery,
      before + GAME_BALANCE.flashlight.batteryPackRestore
    );
    this.state.battery = after;
    this.syncThresholdFlags();

    return {
      recharged: true,
      battery: after,
      restoredAmount: Math.round(after - before),
      message: `Bateria recarregada (+${Math.round(after - before)}%).`,
    };
  }

  public getState(): FlashlightState {
    return {
      ...this.state,
      battery: Math.round(this.state.battery * 100) / 100,
    };
  }

  public reset(): void {
    this.state = createInitialFlashlightState();
  }

  private syncThresholdFlags(): void {
    this.state.lowBattery =
      this.state.battery > 0 &&
      this.state.battery <= GAME_BALANCE.flashlight.lowBatteryThreshold;
    this.state.criticalBattery =
      this.state.battery > 0 &&
      this.state.battery <= GAME_BALANCE.flashlight.criticalBatteryThreshold;
  }
}
