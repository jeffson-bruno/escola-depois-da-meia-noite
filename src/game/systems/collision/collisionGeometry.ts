import type { Segment2D } from '../../types/collision';
import type { RectBounds } from '../../types/map';
import type { WorldPoint } from '../../types/navigation';

export interface VisibilityRayHit {
  angle: number;
  dx: number;
  dy: number;
  dist: number;
  x: number;
  y: number;
}

const EPSILON = 1e-6;

export function rectsOverlap(a: RectBounds, b: RectBounds): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function pointInRect(x: number, y: number, rect: RectBounds): boolean {
  return (
    x >= rect.x &&
    x <= rect.x + rect.width &&
    y >= rect.y &&
    y <= rect.y + rect.height
  );
}

export function expandRect(
  rect: RectBounds,
  padX: number,
  padY = padX
): RectBounds {
  return {
    x: rect.x - padX,
    y: rect.y - padY,
    width: rect.width + padX * 2,
    height: rect.height + padY * 2,
  };
}

export function distancePointToRect(
  px: number,
  py: number,
  rect: RectBounds
): number {
  const clampedX = Math.max(rect.x, Math.min(px, rect.x + rect.width));
  const clampedY = Math.max(rect.y, Math.min(py, rect.y + rect.height));
  const dx = px - clampedX;
  const dy = py - clampedY;
  return Math.hypot(dx, dy);
}

export function getRectCenter(rect: RectBounds): WorldPoint {
  return {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
  };
}

export function rectToBoundarySegments(rect: RectBounds): Segment2D[] {
  const x1 = rect.x;
  const y1 = rect.y;
  const x2 = rect.x + rect.width;
  const y2 = rect.y + rect.height;

  return [
    { x1, y1, x2, y2: y1 },
    { x1: x2, y1, x2, y2 },
    { x1: x2, y1: y2, x2: x1, y2 },
    { x1, y1: y2, x2: x1, y2: y1 },
  ];
}

export function segmentsIntersect(a: Segment2D, b: Segment2D): boolean {
  const rX = a.x2 - a.x1;
  const rY = a.y2 - a.y1;
  const sX = b.x2 - b.x1;
  const sY = b.y2 - b.y1;

  const denom = rX * sY - rY * sX;
  const qpx = b.x1 - a.x1;
  const qpy = b.y1 - a.y1;

  if (Math.abs(denom) < EPSILON) {
    return false;
  }

  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;

  return t > EPSILON && t < 1 - EPSILON && u >= -EPSILON && u <= 1 + EPSILON;
}

export function raySegmentIntersect(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  seg: Segment2D,
  maxDist: number
): number | null {
  const sx = seg.x2 - seg.x1;
  const sy = seg.y2 - seg.y1;
  const denom = dx * sy - dy * sx;

  if (Math.abs(denom) < EPSILON) {
    return null;
  }

  const qpx = seg.x1 - ox;
  const qpy = seg.y1 - oy;

  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;

  if (t >= 0 && t <= maxDist && u >= -EPSILON && u <= 1 + EPSILON) {
    return t;
  }

  return null;
}

export function filterSegmentsNearPoint(
  ox: number,
  oy: number,
  radius: number,
  segments: readonly Segment2D[]
): Segment2D[] {
  const minX = ox - radius;
  const maxX = ox + radius;
  const minY = oy - radius;
  const maxY = oy + radius;

  const nearby: Segment2D[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const segMinX = Math.min(seg.x1, seg.x2);
    const segMaxX = Math.max(seg.x1, seg.x2);
    const segMinY = Math.min(seg.y1, seg.y2);
    const segMaxY = Math.max(seg.y1, seg.y2);

    if (
      segMaxX >= minX &&
      segMinX <= maxX &&
      segMaxY >= minY &&
      segMinY <= maxY
    ) {
      nearby.push(seg);
    }
  }
  return nearby;
}

/**
 * Calcula raios ordenados em 360 graus (raios uniformes + vértices próximos),
 * permitindo gerar o polígono de visibilidade bloqueado por paredes e portas fechadas.
 */
export function computeVisibilityRays(
  ox: number,
  oy: number,
  radius: number,
  segments: readonly Segment2D[],
  uniformRayCount = 64
): VisibilityRayHit[] {
  const nearbySegments = filterSegmentsNearPoint(ox, oy, radius + 4, segments);
  const angles: number[] = [];

  for (let i = 0; i < uniformRayCount; i++) {
    angles.push(-Math.PI + (i / uniformRayCount) * Math.PI * 2);
  }

  const maxEndpointSq = (radius + 6) * (radius + 6);
  for (let i = 0; i < nearbySegments.length; i++) {
    const seg = nearbySegments[i];
    const dx1 = seg.x1 - ox;
    const dy1 = seg.y1 - oy;
    if (dx1 * dx1 + dy1 * dy1 <= maxEndpointSq) {
      const a1 = Math.atan2(dy1, dx1);
      angles.push(a1 - 0.001, a1, a1 + 0.001);
    }

    const dx2 = seg.x2 - ox;
    const dy2 = seg.y2 - oy;
    if (dx2 * dx2 + dy2 * dy2 <= maxEndpointSq) {
      const a2 = Math.atan2(dy2, dx2);
      angles.push(a2 - 0.001, a2, a2 + 0.001);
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
    let closest = radius;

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

export function computeVisibilityPolygon(
  ox: number,
  oy: number,
  radius: number,
  segments: readonly Segment2D[],
  uniformRayCount = 64
): WorldPoint[] {
  return computeVisibilityRays(ox, oy, radius, segments, uniformRayCount).map(
    (hit) => ({ x: hit.x, y: hit.y })
  );
}
