import Phaser from 'phaser';
import type { PowerState } from '../types/lighting';
import type { ElectricalPanelDefinition } from '../types/survival';

/**
 * Representação contextual top-down do Quadro Elétrico na Sala Elétrica.
 */
export class ElectricalPanel {
  public readonly definition: ElectricalPanelDefinition;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private state: PowerState = 'OFF';

  constructor(scene: Phaser.Scene, definition: ElectricalPanelDefinition) {
    this.definition = definition;
    this.graphics = scene.add.graphics().setDepth(7);
    this.redraw();
  }

  public setPowerState(state: PowerState): void {
    if (this.state === state) {
      return;
    }
    this.state = state;
    this.redraw();
  }

  public reset(): void {
    this.state = 'OFF';
    this.redraw();
  }

  public destroy(): void {
    this.graphics.destroy();
  }

  private redraw(): void {
    const { x, y, width, height } = this.definition.bounds;
    const g = this.graphics;
    g.clear();

    const indicatorX = x + width - 6;
    const indicatorY = y + Math.floor(height / 2);

    if (this.state === 'RESTORED') {
      g.fillStyle(0x22c55e, 0.22);
      g.fillCircle(indicatorX, indicatorY, 12);
      g.fillStyle(0x4ade80, 1);
      g.fillCircle(indicatorX, indicatorY, 3);
      return;
    }

    g.fillStyle(0xef4444, 0.2);
    g.fillCircle(indicatorX, indicatorY, 12);
    g.fillStyle(0xf87171, 1);
    g.fillCircle(indicatorX, indicatorY, 3);
  }
}
