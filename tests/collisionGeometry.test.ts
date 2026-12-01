import { describe, expect, it } from 'vitest';
import { STATIC_COLLIDERS } from '../src/game/config/collisionConfig';
import { SCHOOL_DOORS } from '../src/game/config/doorConfig';
import { SCHOOL_ROOMS } from '../src/game/config/mapLayout';
import { SCHOOL_WORLD_CONFIG } from '../src/game/config/worldConfig';
import {
  distancePointToRect,
  rectsOverlap,
  segmentsIntersect,
} from '../src/game/systems/collision/collisionGeometry';

describe('Geometria e colisões estáticas do mapa', () => {
  it('garante identificadores únicos, dimensões positivas e limites válidos do mundo', () => {
    const ids = new Set<string>();

    for (const collider of STATIC_COLLIDERS) {
      expect(ids.has(collider.id)).toBe(false);
      ids.add(collider.id);

      expect(collider.width).toBeGreaterThan(0);
      expect(collider.height).toBeGreaterThan(0);
      expect(collider.x).toBeGreaterThanOrEqual(0);
      expect(collider.y).toBeGreaterThanOrEqual(0);
      expect(collider.x + collider.width).toBeLessThanOrEqual(
        SCHOOL_WORLD_CONFIG.width
      );
      expect(collider.y + collider.height).toBeLessThanOrEqual(
        SCHOOL_WORLD_CONFIG.height
      );
    }

    const roomIds = new Set(SCHOOL_ROOMS.map((r) => r.id));
    expect(roomIds.size).toBe(10);
  });

  it('detecta corretamente interseções entre retângulos, distância e segmentos', () => {
    const a = { x: 100, y: 100, width: 40, height: 20 };
    const b = { x: 130, y: 110, width: 30, height: 30 };
    const adjacent = { x: 140, y: 100, width: 20, height: 20 };

    expect(rectsOverlap(a, b)).toBe(true);
    expect(rectsOverlap(a, adjacent)).toBe(false);
    expect(distancePointToRect(150, 110, a)).toBe(10);
    expect(distancePointToRect(120, 110, a)).toBe(0);

    expect(
      segmentsIntersect(
        { x1: 0, y1: 10, x2: 20, y2: 10 },
        { x1: 10, y1: 0, x2: 10, y2: 20 }
      )
    ).toBe(true);
    expect(
      segmentsIntersect(
        { x1: 0, y1: 10, x2: 20, y2: 10 },
        { x1: 0, y1: 20, x2: 20, y2: 20 }
      )
    ).toBe(false);
  });

  it('mantém a posição inicial do jogador livre de paredes, móveis e portas', () => {
    const { spawn } = SCHOOL_WORLD_CONFIG;
    // Corpo físico efetivo nos pés (frame 64x64 * 0.65, body 24x14 offset 20,48)
    const playerSpawnBody = {
      x: spawn.x - 64 * 0.5 * 0.65 + 20 * 0.65,
      y: spawn.y - 64 * 0.5 * 0.65 + 48 * 0.65,
      width: 24 * 0.65,
      height: 14 * 0.65,
    };

    for (const collider of STATIC_COLLIDERS) {
      expect(rectsOverlap(playerSpawnBody, collider)).toBe(false);
    }

    for (const door of SCHOOL_DOORS) {
      expect(rectsOverlap(playerSpawnBody, door)).toBe(false);
    }
  });

  it('separa corretamente paredes dos vãos das portas sem sobreposição indevida', () => {
    const walls = STATIC_COLLIDERS.filter((c) => c.blocksMovement);

    for (const door of SCHOOL_DOORS) {
      expect(door.width).toBeGreaterThanOrEqual(36);
      expect(door.height).toBeGreaterThanOrEqual(14);

      for (const wall of walls) {
        expect(
          rectsOverlap(door, wall),
          `Porta ${door.id} sobrepõe obstáculo ${wall.id}`
        ).toBe(false);
      }
    }
  });
});
