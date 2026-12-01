import Phaser from 'phaser';
import { ASSET_MANIFEST, getGameplayLoadableAssets } from '../config/assetManifest';
import type { EngineValidationReport } from '../types/engine';

export interface BootSceneCallbacks {
  onReport: (report: EngineValidationReport) => void;
}

/**
 * Technical validation scene for IMP-01.
 * Verifies Phaser 3 initialization, manifest asset loading, error tracking,
 * pixel-art rendering mode, and clean scene teardown without simulating
 * the actual gameplay from future milestones (IMP-02+).
 */
export class BootValidationScene extends Phaser.Scene {
  private callbacks?: BootSceneCallbacks;
  private failedAssets: Array<{ key: string; url: string }> = [];
  private loadedCount = 0;
  private totalCount = 0;

  constructor(callbacks?: BootSceneCallbacks) {
    super({ key: 'BootValidationScene' });
    this.callbacks = callbacks;
  }

  public preload(): void {
    const assets = getGameplayLoadableAssets();
    this.totalCount = assets.length;
    this.loadedCount = 0;
    this.failedAssets = [];

    this.emitReport('booting', null);

    this.load.on(Phaser.Loader.Events.FILE_COMPLETE, () => {
      this.loadedCount += 1;
      this.emitReport('booting', null);
    });

    this.load.on(
      Phaser.Loader.Events.FILE_LOAD_ERROR,
      (file: { key: string; url?: string }) => {
        this.failedAssets.push({
          key: file.key,
          url: file.url ?? 'desconhecida',
        });
        this.emitReport('error', `Falha ao carregar asset: ${file.key}`);
      }
    );

    for (const entry of assets) {
      if (!entry.path) continue;
      if (entry.type === 'spritesheet' && entry.frameConfig) {
        this.load.spritesheet(entry.key, entry.path, {
          frameWidth: entry.frameConfig.frameWidth,
          frameHeight: entry.frameConfig.frameHeight,
        });
      } else {
        this.load.image(entry.key, entry.path);
      }
    }
  }

  public create(): void {
    const { width, height } = this.scale;

    if (this.failedAssets.length > 0) {
      this.emitReport(
        'error',
        `${this.failedAssets.length} arquivo(s) apresentaram erro no carregamento.`
      );
    } else {
      this.emitReport('ready', null);
    }

    // Subtle school map preview framed inside the Phaser canvas to confirm
    // real texture rendering with pixelArt=true (no gameplay simulation).
    if (this.textures.exists(ASSET_MANIFEST.schoolMap01.key)) {
      const mapPreview = this.add.image(
        width / 2,
        height / 2,
        ASSET_MANIFEST.schoolMap01.key
      );
      const scale = Math.min(width / mapPreview.width, height / mapPreview.height);
      mapPreview.setScale(scale);
      mapPreview.setAlpha(0.28);
    }

    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x05070b, 0.55);
    overlay.setDepth(1);

    // Render normalized spritesheets side-by-side to prove frame slicing integrity
    const previewY = height / 2 - 12;
    const spriteEntries = [
      { key: ASSET_MANIFEST.lucasSpritesheet.key, x: width / 2 - 150, label: 'Lucas (64x64)' },
      { key: ASSET_MANIFEST.lauraSpritesheet.key, x: width / 2, label: 'Laura (64x64)' },
      { key: ASSET_MANIFEST.vigiaSpritesheet.key, x: width / 2 + 150, label: 'O Vigia (80x80)' },
    ];

    for (const item of spriteEntries) {
      if (this.textures.exists(item.key)) {
        const sprite = this.add.sprite(item.x, previewY, item.key, 0);
        sprite.setDepth(2);
        sprite.setScale(1.4);

        const animKey = `${item.key}-preview-down`;
        if (!this.anims.exists(animKey)) {
          this.anims.create({
            key: animKey,
            frames: this.anims.generateFrameNumbers(item.key, { start: 0, end: 3 }),
            frameRate: 6,
            repeat: -1,
          });
        }
        sprite.play(animKey);
      }

      this.add
        .text(item.x, previewY + 74, item.label, {
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          fontSize: '13px',
          color: '#cbd5e1',
        })
        .setOrigin(0.5)
        .setDepth(2);
    }

    this.add
      .text(
        width / 2,
        56,
        'Cena Técnica de Validação — Phaser 3 (IMP-01)',
        {
          fontFamily: '"Cinzel", serif',
          fontSize: '20px',
          color: '#f8fafc',
        }
      )
      .setOrigin(0.5)
      .setDepth(2);

    this.add
      .text(
        width / 2,
        height - 46,
        `Texturas carregadas: ${this.loadedCount}/${this.totalCount} · Pixel Art ativo · Seleção de personagem na IMP-02`,
        {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '12px',
          color: '#94a3b8',
        }
      )
      .setOrigin(0.5)
      .setDepth(2);
  }

  private emitReport(
    status: EngineValidationReport['status'],
    errorMessage: string | null
  ): void {
    if (!this.callbacks) return;
    const rendererType =
      this.game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas 2D';
    this.callbacks.onReport({
      status,
      rendererType,
      phaserVersion: Phaser.VERSION,
      loadedAssets: this.loadedCount,
      totalAssets: this.totalCount,
      failedAssets: [...this.failedAssets],
      errorMessage,
    });
  }
}
