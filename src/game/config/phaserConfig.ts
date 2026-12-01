import Phaser from 'phaser';

export const PHASER_VIEWPORT = {
  width: 960,
  height: 540,
} as const;

export function createPhaserGameConfig(
  parent: HTMLElement,
  scene: Phaser.Types.Scenes.SceneType | Phaser.Types.Scenes.SceneType[]
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    width: PHASER_VIEWPORT.width,
    height: PHASER_VIEWPORT.height,
    backgroundColor: '#05070b',
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    scene,
  };
}
