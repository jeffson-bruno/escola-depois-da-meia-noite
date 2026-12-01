import Phaser from 'phaser';
import { ITEM_CATALOG } from '../config/itemCatalog';
import type { ItemSpawnDefinition } from '../types/survival';

/**
 * Representação visual no cenário de um item coletável utilizando o asset recortado oficial.
 */
export class CollectibleItem {
  public readonly definition: ItemSpawnDefinition;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly highlightRing: Phaser.GameObjects.Arc;
  private collected = false;

  constructor(scene: Phaser.Scene, definition: ItemSpawnDefinition) {
    this.definition = definition;
    const catalog = ITEM_CATALOG[definition.itemId];

    const ringColor =
      definition.itemId === 'note'
        ? 0xe2e8f0
        : definition.itemId === 'battery'
          ? 0x22c55e
          : 0xfbbf24;

    this.highlightRing = scene.add
      .circle(definition.x, definition.y, 13, ringColor, 0.16)
      .setStrokeStyle(1, ringColor, 0.52)
      .setDepth(5);

    this.sprite = scene.add
      .image(definition.x, definition.y, catalog.textureKey)
      .setDisplaySize(definition.width, definition.height)
      .setDepth(7);

    scene.tweens.add({
      targets: this.highlightRing,
      alpha: { from: 0.2, to: 0.55 },
      scale: { from: 0.94, to: 1.08 },
      duration: 1300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  public isCollected(): boolean {
    return this.collected;
  }

  public setCollected(collected: boolean): void {
    this.collected = collected;
    this.sprite.setVisible(!collected);
    this.highlightRing.setVisible(!collected);
  }

  public reset(): void {
    this.setCollected(false);
  }

  public destroy(): void {
    this.highlightRing.destroy();
    this.sprite.destroy();
  }
}
