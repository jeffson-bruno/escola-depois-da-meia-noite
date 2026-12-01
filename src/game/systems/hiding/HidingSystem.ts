import { HIDING_SPOT_CONFIG } from '../../config/hidingSpotConfig';
import type { RectBounds } from '../../types/map';
import type { HidingSpotDefinition, HidingState } from '../../types/survival';
import { distancePointToRect, getRectCenter } from '../collision/collisionGeometry';

export interface HidingEnterResult {
  entered: boolean;
  spot: HidingSpotDefinition | null;
  message: string;
}

export interface HidingExitResult {
  exited: boolean;
  spot: HidingSpotDefinition | null;
  exitX: number | null;
  exitY: number | null;
  message: string;
}

export type ExitPositionValidator = (exitX: number, exitY: number) => boolean;

/**
 * Gerenciador lógico dos esconderijos (armários, racks e estantes).
 * Garante entrada por proximidade e saída exclusivamente em posições válidas e seguras.
 */
export class HidingSystem {
  private readonly spots: readonly HidingSpotDefinition[];
  private state: HidingState = {
    isHidden: false,
    hidingSpotId: null,
  };

  constructor(spots: readonly HidingSpotDefinition[] = HIDING_SPOT_CONFIG) {
    this.spots = spots;
  }

  public getSpots(): readonly HidingSpotDefinition[] {
    return this.spots;
  }

  public getState(): HidingState {
    return { ...this.state };
  }

  public isHidden(): boolean {
    return this.state.isHidden;
  }

  public findNearestSpot(playerBody: RectBounds): {
    spot: HidingSpotDefinition;
    distance: number;
  } | null {
    const center = getRectCenter(playerBody);
    let best: { spot: HidingSpotDefinition; distance: number } | null = null;

    for (const spot of this.spots) {
      const bounds: RectBounds = {
        x: spot.x - spot.width / 2,
        y: spot.y - spot.height / 2,
        width: spot.width,
        height: spot.height,
      };
      const dist = distancePointToRect(center.x, center.y, bounds);
      if (dist <= spot.interactionRadius && (!best || dist < best.distance)) {
        best = { spot, distance: dist };
      }
    }

    return best;
  }

  public enterNearest(playerBody: RectBounds): HidingEnterResult {
    if (this.state.isHidden) {
      return {
        entered: false,
        spot: null,
        message: 'Você já está escondido.',
      };
    }

    const candidate = this.findNearestSpot(playerBody);
    if (!candidate) {
      return {
        entered: false,
        spot: null,
        message: 'Aproxime-se de um armário ou esconderijo para se ocultar.',
      };
    }

    this.state = {
      isHidden: true,
      hidingSpotId: candidate.spot.id,
    };

    return {
      entered: true,
      spot: candidate.spot,
      message: `Escondido em: ${candidate.spot.name}. Pressione [H] para sair.`,
    };
  }

  public exitCurrent(validateExit?: ExitPositionValidator): HidingExitResult {
    if (!this.state.isHidden || !this.state.hidingSpotId) {
      return {
        exited: false,
        spot: null,
        exitX: null,
        exitY: null,
        message: 'Você não está em um esconderijo.',
      };
    }

    const spot = this.spots.find((s) => s.id === this.state.hidingSpotId);
    if (!spot) {
      this.state = { isHidden: false, hidingSpotId: null };
      return {
        exited: false,
        spot: null,
        exitX: null,
        exitY: null,
        message: 'Esconderijo indisponível.',
      };
    }

    if (validateExit && !validateExit(spot.exitX, spot.exitY)) {
      return {
        exited: false,
        spot,
        exitX: null,
        exitY: null,
        message: 'A saída do esconderijo está temporariamente bloqueada.',
      };
    }

    this.state = {
      isHidden: false,
      hidingSpotId: null,
    };

    return {
      exited: true,
      spot,
      exitX: spot.exitX,
      exitY: spot.exitY,
      message: 'Você saiu do esconderijo.',
    };
  }

  public reset(): void {
    this.state = {
      isHidden: false,
      hidingSpotId: null,
    };
  }
}
