import Phaser from 'phaser';
import type { Segment2D } from '../types/collision';
import type { DoorDefinition, DoorInteractionResult, DoorState } from '../types/interaction';
import type { RectBounds } from '../types/map';
import { rectToBoundarySegments } from '../systems/collision/collisionGeometry';
import { DoorModel } from './doorModel';

/**
 * Entidade física e visual de uma porta/portão na cena Phaser.
 * Usa representação top-down em Pixel Art coerente com a perspectiva do mapa
 * (os assets recortados frontais são utilizados como ícones no HUD de interação).
 */
export class Door {
  public readonly model: DoorModel;
  public readonly zone: Phaser.GameObjects.Zone;
  public readonly body: Phaser.Physics.Arcade.StaticBody;
  private readonly graphics: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    definition: DoorDefinition,
    staticGroup: Phaser.Physics.Arcade.StaticGroup
  ) {
    this.model = new DoorModel(definition);

    const centerX = definition.x + definition.width / 2;
    const centerY = definition.y + definition.height / 2;

    this.zone = scene.add.zone(centerX, centerY, definition.width, definition.height);
    staticGroup.add(this.zone);
    this.body = this.zone.body as Phaser.Physics.Arcade.StaticBody;
    this.body.updateFromGameObject();

    this.graphics = scene.add.graphics();
    this.graphics.setDepth(6);

    this.syncVisualAndPhysics();
  }

  public get id(): string {
    return this.model.id;
  }

  public get definition(): DoorDefinition {
    return this.model.definition;
  }

  public getState(): DoorState {
    return this.model.getState();
  }

  public isBlockingMovement(): boolean {
    return this.model.isBlockingMovement();
  }

  public isBlockingVision(): boolean {
    return this.model.isBlockingVision();
  }

  public getVisionSegments(): Segment2D[] {
    if (!this.isBlockingVision()) {
      return [];
    }
    return rectToBoundarySegments(this.model.getBounds());
  }

  public interact(
    playerBody: RectBounds,
    hasRequiredKey = false,
    customLockedMessage?: string
  ): DoorInteractionResult {
    const result = this.model.interact(
      playerBody,
      hasRequiredKey,
      customLockedMessage
    );
    if (result.changed) {
      this.syncVisualAndPhysics();
    }
    return result;
  }

  public syncFromModel(): void {
    this.syncVisualAndPhysics();
  }

  public reset(): void {
    this.model.reset();
    this.syncVisualAndPhysics();
  }

  public destroy(): void {
    this.graphics.destroy();
    this.zone.destroy();
  }

  private syncVisualAndPhysics(): void {
    const blocking = this.model.isBlockingMovement();
    this.body.enable = blocking;
    if (blocking) {
      this.body.updateFromGameObject();
    }
    this.redraw();
  }

  private redraw(): void {
    const { x, y, width, height, isGate, id } = this.definition;
    const state = this.model.getState();
    const g = this.graphics;
    g.clear();

    if (isGate) {
      // Portão principal em grade de ferro verde-escuro com cadeado quando trancado
      g.fillStyle(0x0b1215, 0.45);
      g.fillRect(x, y + 4, width, 6);

      if (state !== 'OPEN') {
        g.fillStyle(0x166534, 0.92);
        g.fillRect(x, y + 6, width, 6);
        g.fillStyle(0x14532d, 1);
        for (let barX = x + 6; barX < x + width - 4; barX += 12) {
          g.fillRect(barX, y + 2, 3, 14);
        }
        if (state === 'LOCKED') {
          g.fillStyle(0xf59e0b, 1);
          g.fillRect(x + width / 2 - 5, y + 4, 10, 10);
          g.lineStyle(1, 0x78350f, 1);
          g.strokeRect(x + width / 2 - 5, y + 4, 10, 10);
        }
      }
      return;
    }

    const isGlassDoor = id === 'front-entrance-door';

    if (state === 'OPEN') {
      // Sombra sutil do vão aberto + folha girada em 90 graus encostada no batente esquerdo
      g.fillStyle(0x0f172a, 0.25);
      g.fillRect(x + 2, y + 2, width - 4, height - 4);

      const swingLen = Math.min(26, Math.max(18, Math.floor(width * 0.52)));
      g.fillStyle(isGlassDoor ? 0x38bdf8 : 0x7c4a24, 0.9);
      g.fillRect(x + 1, y - swingLen + 4, 6, swingLen);
      g.lineStyle(1, isGlassDoor ? 0xbae6fd : 0x3e220f, 1);
      g.strokeRect(x + 1, y - swingLen + 4, 6, swingLen);
      return;
    }

    // Batentes laterais
    g.fillStyle(0x334155, 0.95);
    g.fillRect(x, y + 2, 3, height - 4);
    g.fillRect(x + width - 3, y + 2, 3, height - 4);

    if (isGlassDoor) {
      g.fillStyle(0x0ea5e9, 0.38);
      g.fillRect(x + 3, y + 4, width - 6, height - 8);
      g.lineStyle(1, 0x94a3b8, 0.95);
      g.strokeRect(x + 3, y + 4, width - 6, height - 8);
      g.fillStyle(0xcbd5e1, 0.95);
      g.fillRect(x + width / 2 - 1, y + 4, 2, height - 8);
      return;
    }

    // Folha de porta fechada/trancada em Pixel Art top-down
    const leafColor = state === 'LOCKED' ? 0x581c1c : 0x784421;
    const borderColor = state === 'LOCKED' ? 0x2b0909 : 0x3b1f0e;
    const handleColor = state === 'LOCKED' ? 0xf59e0b : 0xfbbf24;

    g.fillStyle(leafColor, 1);
    g.fillRect(x + 3, y + 3, width - 6, height - 6);
    g.lineStyle(1, borderColor, 1);
    g.strokeRect(x + 3, y + 3, width - 6, height - 6);

    // Detalhe de madeira e maçaneta
    g.fillStyle(0x9a5b2e, 0.5);
    g.fillRect(x + 6, y + 5, width - 12, 2);
    g.fillStyle(handleColor, 1);
    g.fillRect(x + width - 9, y + Math.floor(height / 2) - 1, 3, 3);

    if (state === 'LOCKED') {
      g.fillStyle(0xa855f7, 0.95);
      g.fillRect(x + Math.floor(width / 2) - 3, y + 4, 6, 6);
    }
  }
}
