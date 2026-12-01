import Phaser from 'phaser';
import { ASSET_MANIFEST } from '../config/assetManifest';
import { CHARACTER_CATALOG } from '../config/characterCatalog';
import type { CharacterId } from '../types/app';
import type { GameSessionController } from '../types/engine';
import type { InteractionPromptState } from '../types/interaction';
import type {
  GameHudSnapshot,
  GameOverSummary,
  VictorySummary,
} from '../types/survival';

export interface PreloadSceneOptions {
  characterId: CharacterId;
  startImmediately?: boolean;
  onSceneReady: () => void;
  onLoadError: (message: string) => void;
  onControllerReady: (controller: GameSessionController) => void;
  onInteractionPromptChange?: (prompt: InteractionPromptState | null) => void;
  onHudSnapshotChange?: (snapshot: GameHudSnapshot) => void;
  onVictory?: (summary: VictorySummary) => void;
  onGameOver?: (summary: GameOverSummary) => void;
}

export class PreloadScene extends Phaser.Scene {
  private options: PreloadSceneOptions;
  private failedFiles: string[] = [];

  constructor(options: PreloadSceneOptions) {
    super({ key: 'PreloadScene' });
    this.options = options;
  }

  public preload(): void {
    this.failedFiles = [];
    const { width, height } = this.scale;

    const barWidth = 340;
    const barHeight = 14;
    const barX = (width - barWidth) / 2;
    const barY = height / 2 + 12;

    this.add
      .text(width / 2, height / 2 - 22, 'Carregando escola...', {
        fontFamily: '"Cinzel", serif',
        fontSize: '18px',
        color: '#f1f5f9',
      })
      .setOrigin(0.5);

    this.add
      .rectangle(width / 2, barY + barHeight / 2, barWidth, barHeight, 0x0f172a)
      .setStrokeStyle(1, 0x334155);

    const progressFill = this.add
      .rectangle(barX + 2, barY + 2, 0, barHeight - 4, 0xdc2626)
      .setOrigin(0, 0);

    this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => {
      progressFill.width = Math.max(0, (barWidth - 4) * value);
    });

    this.load.on(
      Phaser.Loader.Events.FILE_LOAD_ERROR,
      (file: { key: string }) => {
        this.failedFiles.push(file.key);
      }
    );

    const mapAsset = ASSET_MANIFEST.schoolMap01;
    if (mapAsset.path && !this.textures.exists(mapAsset.key)) {
      this.load.image(mapAsset.key, mapAsset.path);
    }

    const itemAssets = [
      ASSET_MANIFEST.itemFlashlight,
      ASSET_MANIFEST.itemBattery,
      ASSET_MANIFEST.itemOfficeKey,
      ASSET_MANIFEST.itemGateKey,
      ASSET_MANIFEST.itemFuse,
      ASSET_MANIFEST.itemNote,
    ];
    for (const item of itemAssets) {
      if (item.path && !this.textures.exists(item.key)) {
        this.load.image(item.key, item.path);
      }
    }

    const selectedChar = CHARACTER_CATALOG[this.options.characterId];
    if (!this.textures.exists(selectedChar.textureKey)) {
      this.load.spritesheet(selectedChar.textureKey, selectedChar.texturePath, {
        frameWidth: selectedChar.frameConfig.frameWidth,
        frameHeight: selectedChar.frameConfig.frameHeight,
      });
    }

    const vigiaAsset = ASSET_MANIFEST.vigiaSpritesheet;
    if (
      vigiaAsset.path &&
      vigiaAsset.frameConfig &&
      !this.textures.exists(vigiaAsset.key)
    ) {
      this.load.spritesheet(vigiaAsset.key, vigiaAsset.path, {
        frameWidth: vigiaAsset.frameConfig.frameWidth,
        frameHeight: vigiaAsset.frameConfig.frameHeight,
      });
    }
  }

  public create(): void {
    if (this.failedFiles.length > 0) {
      this.options.onLoadError(
        `Falha ao carregar assets essenciais: ${this.failedFiles.join(', ')}`
      );
      return;
    }

    this.scene.start('SchoolScene', {
      characterId: this.options.characterId,
      startImmediately: this.options.startImmediately ?? false,
      onSceneReady: this.options.onSceneReady,
      onControllerReady: this.options.onControllerReady,
      onInteractionPromptChange: this.options.onInteractionPromptChange,
      onHudSnapshotChange: this.options.onHudSnapshotChange,
      onVictory: this.options.onVictory,
      onGameOver: this.options.onGameOver,
    });
  }
}

