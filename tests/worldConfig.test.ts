import { describe, expect, it } from 'vitest';
import { SCHOOL_WORLD_CONFIG } from '../src/game/config/worldConfig';
import { ASSET_MANIFEST } from '../src/game/config/assetManifest';

describe('SCHOOL_WORLD_CONFIG', () => {
  it('corresponde às dimensões reais do mapa school-map-01.png (1672x941)', () => {
    expect(SCHOOL_WORLD_CONFIG.width).toBe(
      ASSET_MANIFEST.schoolMap01.dimensions?.width
    );
    expect(SCHOOL_WORLD_CONFIG.height).toBe(
      ASSET_MANIFEST.schoolMap01.dimensions?.height
    );
    expect(SCHOOL_WORLD_CONFIG.width).toBe(1672);
    expect(SCHOOL_WORLD_CONFIG.height).toBe(941);
  });

  it('define posição inicial válida dentro dos limites da Sala de Aula 01', () => {
    expect(SCHOOL_WORLD_CONFIG.spawn.x).toBeGreaterThan(0);
    expect(SCHOOL_WORLD_CONFIG.spawn.x).toBeLessThan(SCHOOL_WORLD_CONFIG.width);
    expect(SCHOOL_WORLD_CONFIG.spawn.y).toBeGreaterThan(0);
    expect(SCHOOL_WORLD_CONFIG.spawn.y).toBeLessThan(SCHOOL_WORLD_CONFIG.height);
    expect(SCHOOL_WORLD_CONFIG.camera.zoom).toBeGreaterThan(1);
  });
});
