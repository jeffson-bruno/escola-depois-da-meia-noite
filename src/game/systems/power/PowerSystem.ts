import type { PowerState } from '../../types/lighting';

export interface PowerRepairResult {
  restoredNow: boolean;
  powerState: PowerState;
  message: string;
}

/**
 * Gerenciador puro do estado de energia elétrica da escola.
 */
export class PowerSystem {
  private state: PowerState = 'OFF';

  public getState(): PowerState {
    return this.state;
  }

  public isRestored(): boolean {
    return this.state === 'RESTORED';
  }

  public tryRestore(hasFuse: boolean): PowerRepairResult {
    if (this.state === 'RESTORED') {
      return {
        restoredNow: false,
        powerState: this.state,
        message: 'A energia elétrica já foi restabelecida.',
      };
    }

    if (!hasFuse) {
      return {
        restoredNow: false,
        powerState: this.state,
        message: 'O quadro elétrico está danificado. Está faltando um fusível.',
      };
    }

    this.state = 'RESTORED';
    return {
      restoredNow: true,
      powerState: this.state,
      message: 'Energia elétrica restabelecida!',
    };
  }

  public reset(): void {
    this.state = 'OFF';
  }
}
