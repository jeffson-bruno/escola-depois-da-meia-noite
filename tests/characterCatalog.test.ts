import { describe, expect, it } from 'vitest';
import {
  CHARACTER_CATALOG,
  CHARACTER_LIST,
  getCharacterAnimationKey,
  type Direction,
} from '../src/game/config/characterCatalog';

describe('CHARACTER_CATALOG', () => {
  it('contém exatamente os personagens oficiais Lucas e Laura com identificadores únicos', () => {
    const ids = CHARACTER_LIST.map((c) => c.id);
    expect(ids).toEqual(['lucas', 'laura']);
    expect(new Set(ids).size).toBe(2);
  });

  it('associa cada personagem ao seu retrato oficial correto', () => {
    expect(CHARACTER_CATALOG.lucas.portraitPath).toBe(
      '/assets/characters/lucas/lucas-portrait.png'
    );
    expect(CHARACTER_CATALOG.laura.portraitPath).toBe(
      '/assets/characters/laura/laura-portrait.png'
    );
  });

  it('associa cada personagem ao seu spritesheet normalizado correto', () => {
    expect(CHARACTER_CATALOG.lucas.texturePath).toBe(
      '/assets/characters/lucas/lucas-spritesheet-normalized.png'
    );
    expect(CHARACTER_CATALOG.laura.texturePath).toBe(
      '/assets/characters/laura/laura-spritesheet-normalized.png'
    );
    expect(CHARACTER_CATALOG.lucas.textureKey).not.toBe(
      CHARACTER_CATALOG.laura.textureKey
    );
  });

  it('possui configuração de frames 64x64 e mapeamento válido das 4 direções', () => {
    const directions: Direction[] = ['down', 'up', 'left', 'right'];

    for (const char of CHARACTER_LIST) {
      expect(char.frameConfig.frameWidth).toBe(64);
      expect(char.frameConfig.frameHeight).toBe(64);
      expect(char.frameConfig.totalFrames).toBe(16);
      expect(char.animations.walkFps).toBe(8);
      expect(char.animations.runFps).toBe(12);

      for (const dir of directions) {
        const idleFrame = char.animations.idleFrames[dir];
        const walkFrames = char.animations.walkFrames[dir];
        expect(idleFrame).toBeGreaterThanOrEqual(0);
        expect(idleFrame).toBeLessThan(16);
        expect(walkFrames).toHaveLength(4);
        expect(walkFrames[0]).toBe(idleFrame);
      }

      expect(getCharacterAnimationKey(char.id, 'IDLE', 'down')).toBe(
        `${char.id}-idle-down`
      );
      expect(getCharacterAnimationKey(char.id, 'WALK', 'left')).toBe(
        `${char.id}-walk-left`
      );
      expect(getCharacterAnimationKey(char.id, 'RUN', 'right')).toBe(
        `${char.id}-run-right`
      );
    }
  });
});
