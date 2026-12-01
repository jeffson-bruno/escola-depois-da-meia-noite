import { expandRect, rectsOverlap } from '../systems/collision/collisionGeometry';
import type {
  DoorDefinition,
  DoorInteractionResult,
  DoorState,
} from '../types/interaction';
import type { RectBounds } from '../types/map';

/**
 * Modelo lógico puro de uma porta ou portão.
 * Separa regras de estado, bloqueio físico, bloqueio de visão e segurança ao fechar
 * para permitir testes determinísticos sem depender de renderização.
 */
export class DoorModel {
  public readonly definition: DoorDefinition;
  private state: DoorState;
  private permanentlyUnlocked: boolean;

  constructor(definition: DoorDefinition) {
    this.definition = definition;
    this.state = definition.initialState;
    this.permanentlyUnlocked = definition.initialState !== 'LOCKED';
  }

  public get id(): string {
    return this.definition.id;
  }

  public getState(): DoorState {
    return this.state;
  }

  public isUnlocked(): boolean {
    return this.permanentlyUnlocked;
  }

  public getBounds(): RectBounds {
    return {
      x: this.definition.x,
      y: this.definition.y,
      width: this.definition.width,
      height: this.definition.height,
    };
  }

  public isBlockingMovement(): boolean {
    return this.state !== 'OPEN';
  }

  public isBlockingVision(): boolean {
    return this.definition.blocksVisionWhenClosed && this.state !== 'OPEN';
  }

  public canCloseSafely(playerBody: RectBounds): boolean {
    const doorwaySafetyZone = expandRect(this.getBounds(), 2, 2);
    return !rectsOverlap(playerBody, doorwaySafetyZone);
  }

  public getPromptLabel(): string {
    if (this.state === 'OPEN') {
      return `Fechar ${this.definition.name.toLowerCase()}`;
    }
    if (this.state === 'CLOSED') {
      return `Abrir ${this.definition.name.toLowerCase()}`;
    }
    return `Verificar ${this.definition.name.toLowerCase()}`;
  }

  public interact(
    playerBody: RectBounds,
    canUnlock = false,
    customLockedMessage?: string
  ): DoorInteractionResult {
    if (this.state === 'LOCKED') {
      if (canUnlock) {
        this.state = 'OPEN';
        this.permanentlyUnlocked = true;
        return {
          changed: true,
          unlocked: true,
          state: this.state,
          message: this.definition.isGate
            ? 'O portão está aberto. Saia da escola!'
            : `${this.definition.name} destrancada.`,
        };
      }

      return {
        changed: false,
        unlocked: false,
        state: this.state,
        message:
          customLockedMessage ??
          this.definition.lockedMessage ??
          `${this.definition.name} está trancada.`,
      };
    }

    if (this.state === 'CLOSED') {
      this.state = 'OPEN';
      return {
        changed: true,
        unlocked: false,
        state: this.state,
        message: null,
      };
    }

    if (!this.canCloseSafely(playerBody)) {
      return {
        changed: false,
        unlocked: false,
        state: this.state,
        message: 'Afaste-se da passagem para fechar a porta.',
      };
    }

    this.state = 'CLOSED';
    return {
      changed: true,
      unlocked: false,
      state: this.state,
      message: null,
    };
  }

  public setStateForTesting(state: DoorState): void {
    this.state = state;
    this.permanentlyUnlocked = state !== 'LOCKED';
  }

  public reset(): void {
    this.state = this.definition.initialState;
    this.permanentlyUnlocked = this.definition.initialState !== 'LOCKED';
  }
}

