import {
  createInitialFlashlightState,
  LIGHTING_CONFIG,
} from '../../config/lightingConfig';
import type { Segment2D } from '../../types/collision';
import type {
  FlashlightState,
  LightingConfig,
  PowerState,
} from '../../types/lighting';
import {
  computeVisibilityRays,
  filterSegmentsNearPoint,
  raySegmentIntersect,
  type VisibilityRayHit,
} from '../collision/collisionGeometry';

export interface ShadowQuad {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x3: number;
  y3: number;
  x4: number;
  y4: number;
}

/**
 * Calcula raios direcionais dentro do cone da lanterna bloqueados por paredes e portas fechadas.
 */
export function computeDirectionalBeamRays(
  ox: number,
  oy: number,
  aimAngleRad: number,
  range: number,
  coneAngleDegrees: number,
  segments: readonly Segment2D[],
  uniformRayCount = 72
): VisibilityRayHit[] {
  const halfConeRad = ((coneAngleDegrees * Math.PI) / 180) / 2;
  const minAngle = aimAngleRad - halfConeRad;
  const maxAngle = aimAngleRad + halfConeRad;
  const nearbySegments = filterSegmentsNearPoint(ox, oy, range + 4, segments);

  const angles: number[] = [];
  const stepCount = Math.max(8, uniformRayCount);
  for (let i = 0; i <= stepCount; i++) {
    angles.push(minAngle + (i / stepCount) * (halfConeRad * 2));
  }

  const normalizeAngleOffset = (a: number): number => {
    let diff = a - aimAngleRad;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  };

  const maxEndpointSq = (range + 6) * (range + 6);
  for (let i = 0; i < nearbySegments.length; i++) {
    const seg = nearbySegments[i];
    const pts = [
      { dx: seg.x1 - ox, dy: seg.y1 - oy },
      { dx: seg.x2 - ox, dy: seg.y2 - oy },
    ];
    for (const pt of pts) {
      if (pt.dx * pt.dx + pt.dy * pt.dy <= maxEndpointSq) {
        const raw = Math.atan2(pt.dy, pt.dx);
        const rel = normalizeAngleOffset(raw);
        if (rel >= -halfConeRad && rel <= halfConeRad) {
          const base = aimAngleRad + rel;
          angles.push(
            Math.max(minAngle, base - 0.001),
            base,
            Math.min(maxAngle, base + 0.001)
          );
        }
      }
    }
  }

  angles.sort((a, b) => a - b);

  const hits: VisibilityRayHit[] = [];
  let prevAngle = Number.NaN;

  for (let i = 0; i < angles.length; i++) {
    const angle = angles[i];
    if (Math.abs(angle - prevAngle) < 1e-5) {
      continue;
    }
    prevAngle = angle;

    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let closest = range;

    for (let j = 0; j < nearbySegments.length; j++) {
      const hitDist = raySegmentIntersect(
        ox,
        oy,
        dx,
        dy,
        nearbySegments[j],
        closest
      );
      if (hitDist !== null && hitDist < closest) {
        closest = hitDist;
      }
    }

    hits.push({
      angle,
      dx,
      dy,
      dist: closest,
      x: ox + dx * closest,
      y: oy + dy * closest,
    });
  }

  return hits;
}

/**
 * Gera quadriláteros de sombra atrás dos raios que atingiram obstáculos
 * antes do raio máximo, para apagar de forma contínua uma textura de gradiente.
 */
export function buildShadowQuadsFromRays(
  originX: number,
  originY: number,
  rays: readonly VisibilityRayHit[],
  maxRadius: number,
  closedLoop: boolean
): ShadowQuad[] {
  if (rays.length < 2) return [];
  const quads: ShadowQuad[] = [];
  const farDist = maxRadius + 24;
  const limit = closedLoop ? rays.length : rays.length - 1;

  for (let i = 0; i < limit; i++) {
    const a = rays[i];
    const b = rays[(i + 1) % rays.length];
    if (a.dist >= maxRadius - 0.5 && b.dist >= maxRadius - 0.5) {
      continue;
    }

    quads.push({
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      x3: originX + b.dx * farDist,
      y3: originY + b.dy * farDist,
      x4: originX + a.dx * farDist,
      y4: originY + a.dy * farDist,
    });
  }

  return quads;
}

export interface WorldPoint2D {
  x: number;
  y: number;
}

export interface CameraWorldView {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Calcula a âncora segura no corpo físico do jogador e a altura base da mão/tórax
 * proporcional à escala do sprite (compatível com Lucas e Laura).
 */
export function computePlayerFlashlightAnchors(
  spriteX: number,
  spriteY: number,
  body: { x: number; y: number; width: number; height: number },
  visualScale = 0.65
): { safeAnchor: WorldPoint2D; handBase: WorldPoint2D } {
  const safeAnchor: WorldPoint2D = {
    x: body.x + body.width / 2,
    y: body.y + body.height / 2,
  };
  // Na spritesheet 64x64 em visualScale 0.65, a linha da mão/lanterna fica ~5px abaixo do centro do sprite
  const handYOffset = Math.round(8 * visualScale * 10) / 10;
  const handBase: WorldPoint2D = {
    x: spriteX,
    y: spriteY + handYOffset,
  };
  return { safeAnchor, handBase };
}

/**
 * Calcula o ponto de emissão da lanterna próximo à mão do personagem, garantindo
 * por raycast a partir da âncora segura (nos pés) que a origem nunca ultrapasse
 * paredes ou portas fechadas para o lado oposto.
 */
export function computeFlashlightEmitterOrigin(
  safeAnchorX: number,
  safeAnchorY: number,
  handBaseX: number,
  handBaseY: number,
  aimAngleRad: number,
  blockingSegments: readonly Segment2D[],
  forwardOffsetPx = 6
): WorldPoint2D {
  const targetX = handBaseX + Math.cos(aimAngleRad) * forwardOffsetPx;
  const targetY = handBaseY + Math.sin(aimAngleRad) * forwardOffsetPx;

  const dx = targetX - safeAnchorX;
  const dy = targetY - safeAnchorY;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-4) {
    return { x: safeAnchorX, y: safeAnchorY };
  }

  const ux = dx / dist;
  const uy = dy / dist;
  const nearby = filterSegmentsNearPoint(
    safeAnchorX,
    safeAnchorY,
    dist + 4,
    blockingSegments
  );

  let closestHit = dist;
  for (let i = 0; i < nearby.length; i++) {
    const hit = raySegmentIntersect(
      safeAnchorX,
      safeAnchorY,
      ux,
      uy,
      nearby[i],
      closestHit
    );
    if (hit !== null && hit < closestHit) {
      closestHit = hit;
    }
  }

  if (closestHit < dist) {
    const clampedDist = Math.max(0, closestHit - 1.5);
    return {
      x: safeAnchorX + ux * clampedDist,
      y: safeAnchorY + uy * clampedDist,
    };
  }

  return { x: targetX, y: targetY };
}

/**
 * Converte coordenadas de ponteiro no canvas (0..camWidth, 0..camHeight) para
 * o espaço real do mundo considerando scroll e zoom da câmera.
 */
export function screenPointerToWorld(
  pointerX: number,
  pointerY: number,
  camScrollX: number,
  camScrollY: number,
  camZoom: number,
  camWidth: number,
  camHeight: number
): WorldPoint2D {
  const safeZoom = Math.max(0.1, camZoom);
  const halfW = camWidth / 2;
  const halfH = camHeight / 2;
  const worldViewX = camScrollX + halfW - halfW / safeZoom;
  const worldViewY = camScrollY + halfH - halfH / safeZoom;
  return {
    x: worldViewX + pointerX / safeZoom,
    y: worldViewY + pointerY / safeZoom,
  };
}

export interface FlashlightAimResolutionInput {
  safeAnchor: WorldPoint2D;
  handBase: WorldPoint2D;
  pointerWorld: WorldPoint2D | null;
  previousAngleRad: number;
  fallbackAngleRad: number;
  hasValidPointer: boolean;
  blockingSegments: readonly Segment2D[];
  forwardOffsetPx?: number;
  deadzoneRadiusPx?: number;
}

export interface FlashlightAimResolutionResult {
  aimAngleRad: number;
  beamOrigin: WorldPoint2D;
  usedDeadzoneFallback: boolean;
}

/**
 * Contrato autoritativo em passo único para direcionamento da lanterna (BUG-IMP04-002).
 * Calcula `atan2(pointerWorld.y - handBase.y, pointerWorld.x - handBase.x)` diretamente,
 * mantendo o emissor colinear ao vetor até o cursor sem segundo passo que possa ultrapassar
 * o alvo e inverter o feixe em 180° quando o mouse está próximo ao personagem.
 */
export function resolveFlashlightAimState(
  input: FlashlightAimResolutionInput
): FlashlightAimResolutionResult {
  const forwardOffsetPx = input.forwardOffsetPx ?? 6;
  const deadzoneRadiusPx = input.deadzoneRadiusPx ?? 2;
  const safePrevious = Number.isFinite(input.previousAngleRad)
    ? input.previousAngleRad
    : input.fallbackAngleRad;

  let aimAngleRad: number;
  let usedDeadzoneFallback = false;

  if (
    input.hasValidPointer &&
    input.pointerWorld &&
    Number.isFinite(input.pointerWorld.x) &&
    Number.isFinite(input.pointerWorld.y)
  ) {
    const deltaX = input.pointerWorld.x - input.handBase.x;
    const deltaY = input.pointerWorld.y - input.handBase.y;
    const dist = Math.hypot(deltaX, deltaY);

    if (dist <= deadzoneRadiusPx) {
      aimAngleRad = safePrevious;
      usedDeadzoneFallback = true;
    } else {
      aimAngleRad = Math.atan2(deltaY, deltaX);
    }
  } else {
    aimAngleRad = Number.isFinite(input.fallbackAngleRad)
      ? input.fallbackAngleRad
      : safePrevious;
  }

  const beamOrigin = computeFlashlightEmitterOrigin(
    input.safeAnchor.x,
    input.safeAnchor.y,
    input.handBase.x,
    input.handBase.y,
    aimAngleRad,
    input.blockingSegments,
    forwardOffsetPx
  );

  return {
    aimAngleRad,
    beamOrigin,
    usedDeadzoneFallback,
  };
}

/**
 * Calcula posição e tamanho da RenderTexture de escuridão em espaço de mundo,
 * sempre cobrindo cam.worldView com margem de segurança.
 */
export function computeDarknessLayerRect(
  worldView: CameraWorldView,
  marginPx = 16
): { x: number; y: number; width: number; height: number } {
  const x = Math.floor(worldView.x) - marginPx;
  const y = Math.floor(worldView.y) - marginPx;
  const width = Math.max(2, Math.ceil(worldView.width) + marginPx * 2);
  const height = Math.max(2, Math.ceil(worldView.height) + marginPx * 2);
  return { x, y, width, height };
}

/**
 * Converte um ponto do mundo para a posição de erase do buffer 512x512
 * com origem (0, 0) sobre a darknessLayer posicionada em (layerX, layerY).
 */
export function worldOriginToBufferErasePosition(
  worldOriginX: number,
  worldOriginY: number,
  layerX: number,
  layerY: number,
  bufferCenter: number
): WorldPoint2D {
  const localOriginX = worldOriginX - layerX;
  const localOriginY = worldOriginY - layerY;
  return {
    x: localOriginX - bufferCenter,
    y: localOriginY - bufferCenter,
  };
}

/**
 * Modelo lógico puro do sistema de iluminação ambiental, lanterna direcional
 * e transição gradual de restauração de energia elétrica.
 */
export class LightingModel {
  public readonly config: LightingConfig;
  private enabled: boolean;
  private powerState: PowerState;
  private flashlight: FlashlightState;
  private originX = 0;
  private originY = 0;
  private beamOriginX = 0;
  private beamOriginY = 0;
  private currentOpacity: number;
  private powerRestoreElapsedMs = 0;
  private isPowerTransitioning = false;

  constructor(config: LightingConfig = LIGHTING_CONFIG) {
    this.config = {
      ...config,
      darknessOpacity: Math.max(0, Math.min(1, config.darknessOpacity)),
      restoredDarknessOpacity: Math.max(
        0,
        Math.min(1, config.restoredDarknessOpacity)
      ),
      restoreTransitionDurationMs: Math.max(1, config.restoreTransitionDurationMs),
      ambientRadius: Math.max(1, config.ambientRadius),
      ambientInnerRadius: Math.max(
        0,
        Math.min(config.ambientRadius, config.ambientInnerRadius)
      ),
    };
    this.enabled = this.config.enabled;
    this.powerState = this.config.powerState;
    this.currentOpacity =
      this.powerState === 'RESTORED'
        ? this.config.restoredDarknessOpacity
        : this.config.darknessOpacity;
    this.flashlight = createInitialFlashlightState();
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public toggleEnabled(): boolean {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  public getPowerState(): PowerState {
    return this.powerState;
  }

  public setPowerState(state: PowerState, immediate = true): void {
    if (this.powerState === state) {
      return;
    }
    this.powerState = state;
    if (immediate) {
      this.isPowerTransitioning = false;
      this.powerRestoreElapsedMs = 0;
      this.currentOpacity =
        state === 'RESTORED'
          ? this.config.restoredDarknessOpacity
          : this.config.darknessOpacity;
    } else if (state === 'RESTORED') {
      this.isPowerTransitioning = true;
      this.powerRestoreElapsedMs = 0;
    }
  }

  public stepTransition(deltaMs: number): void {
    if (!this.isPowerTransitioning || deltaMs <= 0) {
      return;
    }

    this.powerRestoreElapsedMs = Math.min(
      this.config.restoreTransitionDurationMs,
      this.powerRestoreElapsedMs + deltaMs
    );
    const t = Math.min(
      1,
      this.powerRestoreElapsedMs / this.config.restoreTransitionDurationMs
    );
    const base =
      this.config.darknessOpacity +
      (this.config.restoredDarknessOpacity - this.config.darknessOpacity) * t;
    // Oscilação suave e discreta durante o religamento das lâmpadas (sem flashes fortes)
    const gentleSurge =
      t < 0.85 ? Math.sin(t * Math.PI * 3) * 0.035 * (1 - t) : 0;

    this.currentOpacity = Math.max(
      this.config.restoredDarknessOpacity,
      Math.min(this.config.darknessOpacity, base + gentleSurge)
    );

    if (t >= 1) {
      this.isPowerTransitioning = false;
      this.currentOpacity = this.config.restoredDarknessOpacity;
    }
  }

  public getEffectiveOpacity(): number {
    if (this.isPowerTransitioning) {
      return this.currentOpacity;
    }
    return this.powerState === 'RESTORED'
      ? this.config.restoredDarknessOpacity
      : this.config.darknessOpacity;
  }

  public getFlashlightState(): FlashlightState {
    return { ...this.flashlight };
  }

  public setFlashlightState(state: FlashlightState): void {
    this.flashlight = { ...state };
  }

  public isFlashlightUsable(): boolean {
    return (
      this.flashlight.collected &&
      this.flashlight.enabled &&
      this.flashlight.battery > 0
    );
  }

  public setOrigin(
    x: number,
    y: number,
    beamX = x,
    beamY = y
  ): void {
    this.originX = x;
    this.originY = y;
    this.beamOriginX = beamX;
    this.beamOriginY = beamY;
  }

  public getOrigin(): { x: number; y: number } {
    return { x: this.originX, y: this.originY };
  }

  public getBeamOrigin(): { x: number; y: number } {
    return { x: this.beamOriginX, y: this.beamOriginY };
  }

  public computeRays(
    blockingSegments: readonly Segment2D[]
  ): VisibilityRayHit[] {
    return computeVisibilityRays(
      this.originX,
      this.originY,
      this.config.ambientRadius,
      blockingSegments,
      this.config.rayCount
    );
  }

  public computeFlashlightRays(
    blockingSegments: readonly Segment2D[]
  ): VisibilityRayHit[] {
    return computeDirectionalBeamRays(
      this.beamOriginX,
      this.beamOriginY,
      this.flashlight.angle,
      this.flashlight.range,
      this.flashlight.coneAngleDegrees,
      blockingSegments,
      this.config.beamRayCount
    );
  }

  public reset(): void {
    this.enabled = this.config.enabled;
    this.powerState = this.config.powerState;
    this.isPowerTransitioning = false;
    this.powerRestoreElapsedMs = 0;
    this.currentOpacity = this.config.darknessOpacity;
    this.flashlight = createInitialFlashlightState();
  }
}
