import Phaser from 'phaser';
import type { HidingSpotDefinition } from '../types/survival';

/**
 * Marcador visual discreto dos esconderijos interativos do mapa.
 */
export class HidingSpot {
  public readonly definition: HidingSpotDefinition;
  private readonly marker: Phaser.GameObjects.Rectangle;
  private active = false;

  constructor(scene: Phaser.Scene, definition: HidingSpotDefinition) {
    this.definition = definition;
    this.marker = scene.add
      .rectangle(
        definition.x,
        definition.y,
        definition.width,
        definition.height,
        0x38bdf8,
        0.04
      )
      .setStrokeStyle(1, 0x38bdf8, 0.28)
      .setDepth(5);
  }

  public setOccupied(occupied: boolean): void {
    this.active = occupied;
    this.marker.setFillStyle(occupied ? 0x22c55e : 0x38bdf8, occupied ? 0.2 : 0.04);
    this.marker.setStrokeStyle(
      occupied ? 2 : 1,
      occupied ? 0x4ade80 : 0x38bdf8,
      occupied ? 0.85 : 0.28
    );
  }

  public isOccupied(): boolean {
    return this.active;
  }

  public reset(): void {
    this.setOccupied(false);
  }

  public destroy(): void {
    this.marker.destroy();
  }
}
