import Phaser from 'phaser';
import { LIGHTING_CONFIG } from '../../config/lightingConfig';
import type { Segment2D } from '../../types/collision';
import type {
  FlashlightState,
  LightingConfig,
  LightingLayerBounds,
  LightingStatusSnapshot,
  PowerState,
} from '../../types/lighting';
import {
  buildShadowQuadsFromRays,
  computeDarknessLayerRect,
  LightingModel,
  worldOriginToBufferErasePosition,
} from './lightingModel';

const BUFFER_SIZE = 512;
const BUFFER_CENTER = BUFFER_SIZE / 2;
const DARKNESS_MARGIN_PX = 16;

let textureInstanceCounter = 0;

/**
 * Camada de iluminação ambiental + lanterna direcional no motor Phaser 3.
 * Substitui bandas poligonais discretas por texturas de gradiente radial contínuo
 * geradas uma única vez em canvas offscreen e recortadas via quadriláteros de sombra
 * em uma RenderTexture intermediária reutilizável (compatível com WebGL e Canvas 2D).
 */
export class LightingSystem {
  public readonly model: LightingModel;

  private readonly scene: Phaser.Scene;
  private readonly darknessLayer: Phaser.GameObjects.RenderTexture;
  private readonly lightBufferRT: Phaser.GameObjects.RenderTexture;
  private readonly shadowGraphics: Phaser.GameObjects.Graphics;
  private readonly ambientImage: Phaser.GameObjects.Image;
  private readonly beamImage: Phaser.GameObjects.Image;
  private readonly ambientTextureKey: string;
  private readonly beamTextureKey: string;
  private lastBlockingSegmentCount = 0;
  private lastLayerBounds: LightingLayerBounds;

  constructor(scene: Phaser.Scene, initialConfig: LightingConfig = LIGHTING_CONFIG) {
    this.scene = scene;
    this.model = new LightingModel(initialConfig);

    textureInstanceCounter += 1;
    this.ambientTextureKey = `lighting-ambient-grad-${textureInstanceCounter}`;
    this.beamTextureKey = `lighting-beam-grad-${textureInstanceCounter}`;

    this.createSmoothGradientTextures();

    const initialRect = this.computeCameraLayerRect(scene.cameras.main);
    this.lastLayerBounds = initialRect;

    this.darknessLayer = scene.add
      .renderTexture(
        initialRect.x,
        initialRect.y,
        initialRect.width,
        initialRect.height
      )
      .setOrigin(0, 0)
      .setDepth(40)
      .setVisible(this.model.isEnabled());

    // RenderTexture herda origin (0.5, 0.5) de Phaser.GameObjects.Image.
    // Sem setOrigin(0, 0), darknessLayer.erase(lightBufferRT, ...) desloca a luz em -BUFFER_CENTER (-256 px).
    this.lightBufferRT = scene.make
      .renderTexture({ width: BUFFER_SIZE, height: BUFFER_SIZE }, false)
      .setOrigin(0, 0);

    this.ambientImage = scene.make.image(
      { key: this.ambientTextureKey, add: false },
      false
    );
    this.beamImage = scene.make.image(
      { key: this.beamTextureKey, add: false },
      false
    );
    this.shadowGraphics = scene.make.graphics({}, false);
  }

  public update(
    ambientX: number,
    ambientY: number,
    blockingSegments: readonly Segment2D[],
    deltaMs = 0,
    nowMs = 0,
    beamOriginX = ambientX,
    beamOriginY = ambientY
  ): void {
    this.model.setOrigin(ambientX, ambientY, beamOriginX, beamOriginY);
    this.model.stepTransition(deltaMs);
    this.lastBlockingSegmentCount = blockingSegments.length;

    const layerRect = this.computeCameraLayerRect(this.scene.cameras.main);
    this.lastLayerBounds = layerRect;

    if (!this.model.isEnabled()) {
      this.darknessLayer.setVisible(false);
      return;
    }

    this.darknessLayer.setVisible(true);

    if (
      layerRect.width !== this.darknessLayer.width ||
      layerRect.height !== this.darknessLayer.height
    ) {
      this.darknessLayer.resize(layerRect.width, layerRect.height);
    }
    this.darknessLayer.setPosition(layerRect.x, layerRect.y);

    const opacity = this.model.getEffectiveOpacity();
    this.darknessLayer.clear();
    this.darknessLayer.fill(this.model.config.darknessColor, opacity);

    // 1) Visibilidade ambiental contínua (360°, raio curto) ancorada no corpo do jogador
    const ambientRays = this.model.computeRays(blockingSegments);
    if (ambientRays.length >= 3) {
      this.lightBufferRT.clear();
      this.ambientImage.setAlpha(this.model.config.ambientLightIntensity);
      this.lightBufferRT.draw(this.ambientImage, BUFFER_CENTER, BUFFER_CENTER);

      const ambientQuads = buildShadowQuadsFromRays(
        ambientX,
        ambientY,
        ambientRays,
        this.model.config.ambientRadius,
        true
      );
      if (ambientQuads.length > 0) {
        this.drawShadowQuads(ambientQuads, ambientX, ambientY);
        this.lightBufferRT.erase(this.shadowGraphics, 0, 0);
      }

      const ambientErasePos = worldOriginToBufferErasePosition(
        ambientX,
        ambientY,
        layerRect.x,
        layerRect.y,
        BUFFER_CENTER
      );
      this.darknessLayer.erase(
        this.lightBufferRT,
        ambientErasePos.x,
        ambientErasePos.y
      );
    }

    // 2) Lanterna direcional orientada pelo mouse, saindo próxima à mão do personagem
    if (this.model.isFlashlightUsable()) {
      const flashlight = this.model.getFlashlightState();
      const beamRays = this.model.computeFlashlightRays(blockingSegments);
      if (beamRays.length >= 2) {
        let beamIntensity = this.model.config.flashlightIntensity;
        if (flashlight.criticalBattery) {
          const wave = Math.sin(nowMs * 0.024) * Math.cos(nowMs * 0.011);
          beamIntensity *= wave > -0.35 ? 0.85 : 0.45;
        } else if (flashlight.lowBattery) {
          const wave = Math.sin(nowMs * 0.015);
          beamIntensity *= wave > -0.6 ? 0.96 : 0.72;
        }

        this.lightBufferRT.clear();
        this.beamImage.setRotation(flashlight.angle);
        this.beamImage.setAlpha(beamIntensity);
        this.lightBufferRT.draw(this.beamImage, BUFFER_CENTER, BUFFER_CENTER);

        const beamQuads = buildShadowQuadsFromRays(
          beamOriginX,
          beamOriginY,
          beamRays,
          flashlight.range,
          false
        );
        if (beamQuads.length > 0) {
          this.drawShadowQuads(beamQuads, beamOriginX, beamOriginY);
          this.lightBufferRT.erase(this.shadowGraphics, 0, 0);
        }

        const beamErasePos = worldOriginToBufferErasePosition(
          beamOriginX,
          beamOriginY,
          layerRect.x,
          layerRect.y,
          BUFFER_CENTER
        );
        this.darknessLayer.erase(
          this.lightBufferRT,
          beamErasePos.x,
          beamErasePos.y
        );
      }
    }
  }

  public syncFlashlightState(state: FlashlightState): void {
    this.model.setFlashlightState(state);
  }

  public setEnabled(enabled: boolean): void {
    this.model.setEnabled(enabled);
    this.darknessLayer.setVisible(enabled);
  }

  public isEnabled(): boolean {
    return this.model.isEnabled();
  }

  public toggleEnabled(): boolean {
    const next = this.model.toggleEnabled();
    this.darknessLayer.setVisible(next);
    return next;
  }

  public setPowerState(state: PowerState, immediate = true): void {
    this.model.setPowerState(state, immediate);
  }

  public getPowerState(): PowerState {
    return this.model.getPowerState();
  }

  public getFlashlightState(): FlashlightState {
    return this.model.getFlashlightState();
  }

  public reset(): void {
    this.model.reset();
    this.darknessLayer.setVisible(this.model.isEnabled());
  }

  public getStatusSnapshot(): LightingStatusSnapshot {
    const origin = this.model.getOrigin();
    const beamOrigin = this.model.getBeamOrigin();
    const rendererType =
      this.scene.game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas';
    return {
      enabled: this.model.isEnabled(),
      powerState: this.model.getPowerState(),
      darknessOpacity: Math.round(this.model.getEffectiveOpacity() * 100) / 100,
      ambientRadius: this.model.config.ambientRadius,
      ambientInnerRadius: this.model.config.ambientInnerRadius,
      playerX: Math.round(origin.x),
      playerY: Math.round(origin.y),
      beamOriginX: Math.round(beamOrigin.x),
      beamOriginY: Math.round(beamOrigin.y),
      layerBounds: { ...this.lastLayerBounds },
      rendererType,
      blockingSegmentCount: this.lastBlockingSegmentCount,
      flashlight: this.model.getFlashlightState(),
    };
  }

  private computeCameraLayerRect(cam: Phaser.Cameras.Scene2D.Camera): LightingLayerBounds {
    const safeZoom = Math.max(0.1, cam.zoom || 1);
    const viewW = Math.floor(cam.width / safeZoom + 0.5);
    const viewH = Math.floor(cam.height / safeZoom + 0.5);
    const midX = cam.scrollX + cam.width * 0.5;
    const midY = cam.scrollY + cam.height * 0.5;
    const viewX = Math.floor(midX - viewW * 0.5 + 0.5);
    const viewY = Math.floor(midY - viewH * 0.5 + 0.5);
    return computeDarknessLayerRect(
      { x: viewX, y: viewY, width: viewW, height: viewH },
      DARKNESS_MARGIN_PX
    );
  }

  public destroy(): void {
    this.shadowGraphics.destroy();
    this.ambientImage.destroy();
    this.beamImage.destroy();
    this.lightBufferRT.destroy();
    this.darknessLayer.destroy();
    if (this.scene.textures.exists(this.ambientTextureKey)) {
      this.scene.textures.remove(this.ambientTextureKey);
    }
    if (this.scene.textures.exists(this.beamTextureKey)) {
      this.scene.textures.remove(this.beamTextureKey);
    }
  }

  private drawShadowQuads(
    quads: ReturnType<typeof buildShadowQuadsFromRays>,
    originX: number,
    originY: number
  ): void {
    const g = this.shadowGraphics;
    g.clear();
    g.fillStyle(0xffffff, 1);

    for (let i = 0; i < quads.length; i++) {
      const q = quads[i];
      g.beginPath();
      g.moveTo(q.x1 - originX + BUFFER_CENTER, q.y1 - originY + BUFFER_CENTER);
      g.lineTo(q.x2 - originX + BUFFER_CENTER, q.y2 - originY + BUFFER_CENTER);
      g.lineTo(q.x3 - originX + BUFFER_CENTER, q.y3 - originY + BUFFER_CENTER);
      g.lineTo(q.x4 - originX + BUFFER_CENTER, q.y4 - originY + BUFFER_CENTER);
      g.closePath();
      g.fillPath();
    }
  }

  private createSmoothGradientTextures(): void {
    const ambientRadius = this.model.config.ambientRadius;
    const innerRadius = this.model.config.ambientInnerRadius;

    // Textura de gradiente radial contínuo para luz ambiental
    const ambTex = this.scene.textures.createCanvas(
      this.ambientTextureKey,
      BUFFER_SIZE,
      BUFFER_SIZE
    );
    if (ambTex) {
      const ctx = ambTex.getContext();
      ctx.clearRect(0, 0, BUFFER_SIZE, BUFFER_SIZE);
      const grad = ctx.createRadialGradient(
        BUFFER_CENTER,
        BUFFER_CENTER,
        innerRadius * 0.45,
        BUFFER_CENTER,
        BUFFER_CENTER,
        ambientRadius
      );
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
      grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.72)');
      grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.34)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, BUFFER_SIZE, BUFFER_SIZE);
      ambTex.refresh();
    }

    // Textura de feixe cônico direcional contínuo apontado para +X (rotacionada em runtime)
    const beamRange = this.model.config.flashlightRange;
    const halfConeRad =
      ((this.model.config.flashlightConeAngleDegrees * Math.PI) / 180) / 2;
    const beamTex = this.scene.textures.createCanvas(
      this.beamTextureKey,
      BUFFER_SIZE,
      BUFFER_SIZE
    );
    if (beamTex) {
      const ctx = beamTex.getContext();
      ctx.clearRect(0, 0, BUFFER_SIZE, BUFFER_SIZE);

      // Passo 1: desenha gradiente radial contínuo desde r = 0 até beamRange
      const radial = ctx.createRadialGradient(
        BUFFER_CENTER,
        BUFFER_CENTER,
        0,
        BUFFER_CENTER,
        BUFFER_CENTER,
        beamRange
      );
      radial.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      radial.addColorStop(0.42, 'rgba(255, 255, 255, 0.84)');
      radial.addColorStop(0.78, 'rgba(255, 255, 255, 0.46)');
      radial.addColorStop(1, 'rgba(255, 255, 255, 0)');

      // Desenho em camadas concêntricas de ângulo para borda lateral suave (sem degrau duro)
      const featherLayers = [
        { scale: 1.0, alpha: 0.22 },
        { scale: 0.92, alpha: 0.35 },
        { scale: 0.82, alpha: 0.55 },
        { scale: 0.7, alpha: 0.85 },
      ];
      for (const layer of featherLayers) {
        ctx.save();
        ctx.globalAlpha = layer.alpha;
        ctx.beginPath();
        ctx.moveTo(BUFFER_CENTER, BUFFER_CENTER);
        ctx.arc(
          BUFFER_CENTER,
          BUFFER_CENTER,
          beamRange,
          -halfConeRad * layer.scale,
          halfConeRad * layer.scale
        );
        ctx.closePath();
        ctx.fillStyle = radial;
        ctx.fill();
        ctx.restore();
      }
      beamTex.refresh();
    }
  }
}
