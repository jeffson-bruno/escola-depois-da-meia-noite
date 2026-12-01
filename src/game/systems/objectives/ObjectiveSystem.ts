import { OBJECTIVE_DEFINITIONS } from '../../config/objectiveConfig';
import type { ItemId } from '../../types/app';
import type {
  ObjectiveProgressItem,
  ObjectivesSnapshot,
  ObjectiveStatus,
} from '../../types/survival';

export type ObjectiveCompletionTrigger =
  | { type: 'ITEM_COLLECTED'; itemId: ItemId }
  | { type: 'DOOR_UNLOCKED'; doorId: string }
  | { type: 'POWER_RESTORED' }
  | { type: 'GATE_UNLOCKED' }
  | { type: 'EXIT_REACHED' };

/**
 * Gerenciador idempotente de objetivos orientados por eventos reais.
 * Suporta exploração não linear preservando dependências reais.
 */
export class ObjectiveSystem {
  private readonly completedIds = new Set<string>();
  private recentCompletedTitle: string | null = null;

  public applyTrigger(trigger: ObjectiveCompletionTrigger): string[] {
    const newlyCompleted: string[] = [];

    switch (trigger.type) {
      case 'ITEM_COLLECTED':
        if (trigger.itemId === 'flashlight') {
          this.complete('OBJ-01', newlyCompleted);
        } else if (trigger.itemId === 'office_key') {
          this.complete('OBJ-02', newlyCompleted);
        } else if (trigger.itemId === 'gate_key') {
          this.complete('OBJ-04', newlyCompleted);
        } else if (trigger.itemId === 'fuse') {
          this.complete('OBJ-05', newlyCompleted);
        }
        break;
      case 'DOOR_UNLOCKED':
        if (trigger.doorId === 'office-door') {
          this.complete('OBJ-03', newlyCompleted);
        } else if (trigger.doorId === 'main-gate') {
          this.complete('OBJ-07', newlyCompleted);
        }
        break;
      case 'POWER_RESTORED':
        this.complete('OBJ-06', newlyCompleted);
        break;
      case 'GATE_UNLOCKED':
        this.complete('OBJ-07', newlyCompleted);
        break;
      case 'EXIT_REACHED':
        this.complete('OBJ-08', newlyCompleted);
        break;
    }

    return newlyCompleted;
  }

  public isCompleted(objectiveId: string): boolean {
    return this.completedIds.has(objectiveId);
  }

  public getCompletedIds(): string[] {
    return Array.from(this.completedIds);
  }

  public clearRecentNotification(): void {
    this.recentCompletedTitle = null;
  }

  public getSnapshot(): ObjectivesSnapshot {
    const items: ObjectiveProgressItem[] = OBJECTIVE_DEFINITIONS.map((def) => {
      let status: ObjectiveStatus;
      if (this.completedIds.has(def.id)) {
        status = 'COMPLETED';
      } else {
        const depsReady = def.dependencies.every((depId) =>
          this.completedIds.has(depId)
        );
        status = depsReady ? 'ACTIVE' : 'PENDING';
      }

      return {
        id: def.id,
        title: def.title,
        description: def.description,
        hint: def.hint,
        status,
      };
    });

    const activeObjective =
      items.find((item) => item.status === 'ACTIVE') ?? null;

    return {
      items,
      activeObjective,
      completedCount: this.completedIds.size,
      totalCount: OBJECTIVE_DEFINITIONS.length,
      recentCompletedTitle: this.recentCompletedTitle,
    };
  }

  public reset(): void {
    this.completedIds.clear();
    this.recentCompletedTitle = null;
  }

  private complete(objectiveId: string, out: string[]): void {
    if (this.completedIds.has(objectiveId)) {
      return;
    }
    const def = OBJECTIVE_DEFINITIONS.find((d) => d.id === objectiveId);
    if (!def) {
      return;
    }
    this.completedIds.add(objectiveId);
    this.recentCompletedTitle = def.title;
    out.push(objectiveId);
  }
}
