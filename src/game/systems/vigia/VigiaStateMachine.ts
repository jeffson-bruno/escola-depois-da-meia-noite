import type { VigiaState, VigiaTransitionRecord } from './vigiaTypes';

const ALLOWED_TRANSITIONS: Record<VigiaState, readonly VigiaState[]> = {
  PATROL: ['INVESTIGATE', 'CHASE', 'CAPTURE'],
  INVESTIGATE: ['PATROL', 'INVESTIGATE', 'CHASE', 'CAPTURE'],
  CHASE: ['SEARCH', 'CAPTURE'],
  SEARCH: ['CHASE', 'INVESTIGATE', 'PATROL', 'CAPTURE'],
  CAPTURE: [],
};

/**
 * Finite State Machine autoritativa do Vigia.
 * Garante transições explícitas, registro do motivo da última transição
 * e irreversibilidade do estado terminal CAPTURE dentro da mesma partida.
 */
export class VigiaStateMachine {
  private state: VigiaState = 'PATROL';
  private lastTransition: VigiaTransitionRecord = {
    from: 'PATROL',
    to: 'PATROL',
    reason: 'Início da patrulha',
    timestampMs: 0,
  };

  public getState(): VigiaState {
    return this.state;
  }

  public isTerminal(): boolean {
    return this.state === 'CAPTURE';
  }

  public getLastTransition(): VigiaTransitionRecord {
    return { ...this.lastTransition };
  }

  public canTransition(to: VigiaState): boolean {
    if (this.state === 'CAPTURE') {
      return false;
    }
    if (this.state === to && to !== 'INVESTIGATE') {
      return false;
    }
    return ALLOWED_TRANSITIONS[this.state].includes(to);
  }

  public transition(to: VigiaState, reason: string, timestampMs: number): boolean {
    if (!this.canTransition(to)) {
      return false;
    }
    const from = this.state;
    this.state = to;
    this.lastTransition = {
      from,
      to,
      reason,
      timestampMs: Math.round(timestampMs),
    };
    return true;
  }

  public reset(): void {
    this.state = 'PATROL';
    this.lastTransition = {
      from: 'PATROL',
      to: 'PATROL',
      reason: 'Reinício da partida',
      timestampMs: 0,
    };
  }
}
