import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ASSET_MANIFEST,
  getGameplayLoadableAssets,
} from '../src/game/config/assetManifest';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('ASSET_MANIFEST', () => {
  it('garante que todos os caminhos declarados existem em disco sob public/', () => {
    for (const entry of Object.values(ASSET_MANIFEST)) {
      expect(entry.path, `Asset sem caminho: ${entry.key}`).not.toBeNull();
      const relative = (entry.path as string).replace(/^\//, '');
      const fullPath = path.join(PUBLIC_DIR, relative);
      expect(fs.existsSync(fullPath), `Arquivo ausente: ${fullPath}`).toBe(true);
    }
  });

  it('valida o logotipo institucional school-logo.png integrado na pendência PEND-01', () => {
    expect(ASSET_MANIFEST.uiSchoolLogo.path).toBe('/assets/ui/school-logo.png');
    expect(ASSET_MANIFEST.uiSchoolLogo.status).toBe('validated');
    expect(ASSET_MANIFEST.uiSchoolLogo.dimensions).toEqual({
      width: 1536,
      height: 1024,
    });
    expect(ASSET_MANIFEST.uiSchoolLogo.hasAlpha).toBe(true);
  });

  it('exclui fichas de referência e spritesheets brutas do carregamento de partida', () => {
    const loadable = getGameplayLoadableAssets();
    const keys = loadable.map((a) => a.key);

    expect(keys).not.toContain('lucas-reference');
    expect(keys).not.toContain('laura-reference');
    expect(keys).not.toContain('vigia-reference');
    expect(keys).not.toContain('lucas-spritesheet-original');
    expect(keys).not.toContain('laura-spritesheet-original');
    expect(keys).not.toContain('vigia-spritesheet-original');
    expect(keys).toContain('lucas-spritesheet');
    expect(keys).toContain('laura-spritesheet');
    expect(keys).toContain('vigia-spritesheet');
    expect(keys).toContain('school-map-01');
  });

  it('valida configuração de frames das spritesheets normalizadas', () => {
    expect(ASSET_MANIFEST.lucasSpritesheet.frameConfig).toEqual({
      frameWidth: 64,
      frameHeight: 64,
      columns: 4,
      rows: 4,
      totalFrames: 16,
      rowOrder: ['down', 'up', 'left', 'right'],
    });
    expect(ASSET_MANIFEST.lauraSpritesheet.frameConfig).toEqual({
      frameWidth: 64,
      frameHeight: 64,
      columns: 4,
      rows: 4,
      totalFrames: 16,
      rowOrder: ['down', 'up', 'left', 'right'],
    });
    expect(ASSET_MANIFEST.vigiaSpritesheet.frameConfig).toEqual({
      frameWidth: 80,
      frameHeight: 80,
      columns: 4,
      rows: 4,
      totalFrames: 16,
      rowOrder: ['down', 'up', 'left', 'right'],
    });
  });
});
