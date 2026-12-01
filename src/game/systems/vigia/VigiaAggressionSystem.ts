import { VIGIA_AGGRESSION_PROFILES } from '../../config/vigiaConfig';
import type { PowerState } from '../../types/lighting';
import type { VigiaAggressionLevel, VigiaAggressionProfile } from './vigiaTypes';

/** Objetivos principais que elevam o estado do Vigia para Nível 2 (Alerta). */
const LEVEL_2_OBJECTIVE_IDS = new Set(['OBJ-03', 'OBJ-04', 'OBJ-05']);

export interface AggressionEvaluationResult {
  changed: boolean;
  previousLevel: VigiaAggressionLevel;
  currentLevel: VigiaAggressionLevel;
  profile: VigiaAggressionProfile;
}

/**
 * Gerenciador monotônico de agressividade progressiva do Vigia.
 * Nível 1: Patrulhamento inicial.
 * Nível 2: Alerta (após desbloqueio da diretoria, coleta da chave do portão ou coleta do fusível).
 * Nível 3: Perseguição final (após restauração da energia elétrica).
 */
export class VigiaAggressionSystem {
  private level: VigiaAggressionLevel = 1;

  public getLevel(): VigiaAggressionLevel {
    return this.level;
  }

  public getProfile(): VigiaAggressionProfile {
    return VIGIA_AGGRESSION_PROFILES[this.level];
  }

  public evaluate(
    completedObjectiveIds: readonly string[],
    powerState: PowerState
  ): AggressionEvaluationResult {
    const previousLevel = this.level;
    let candidateLevel: VigiaAggressionLevel = 1;

    if (powerState === 'RESTORED' || completedObjectiveIds.includes('OBJ-06')) {
      candidateLevel = 3;
    } else if (
      completedObjectiveIds.some((id) => LEVEL_2_OBJECTIVE_IDS.has(id))
    ) {
      candidateLevel = 2;
    }

    if (candidateLevel > this.level) {
      this.level = candidateLevel;
    }

    return {
      changed: this.level !== previousLevel,
      previousLevel,
      currentLevel: this.level,
      profile: this.getProfile(),
    };
  }

  public reset(): void {
    this.level = 1;
  }
}
