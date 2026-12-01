import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  resetSettings,
  sanitizeSettings,
  saveSettings,
} from '../src/game/managers/settingsStorage';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('settingsStorage', () => {
  it('retorna configurações padrão quando não há dados salvos', () => {
    const storage = createMemoryStorage();
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });

  it('persiste e recupera alterações de volume e áudio', () => {
    const storage = createMemoryStorage();
    saveSettings(
      {
        masterVolume: 0.4,
        sfxVolume: 0.25,
        musicVolume: 0.9,
        audioEnabled: false,
        fullscreen: true,
      },
      storage
    );

    expect(loadSettings(storage)).toEqual({
      masterVolume: 0.4,
      sfxVolume: 0.25,
      musicVolume: 0.9,
      audioEnabled: false,
      fullscreen: true,
    });
  });

  it('limita volumes fora da faixa [0, 1]', () => {
    const sanitized = sanitizeSettings({
      masterVolume: 2.5,
      sfxVolume: -1,
      musicVolume: Number.NaN,
      audioEnabled: 'sim',
    });

    expect(sanitized.masterVolume).toBe(1);
    expect(sanitized.sfxVolume).toBe(0);
    expect(sanitized.musicVolume).toBe(DEFAULT_SETTINGS.musicVolume);
    expect(sanitized.audioEnabled).toBe(DEFAULT_SETTINGS.audioEnabled);
  });

  it('restaura configurações padrão corretamente', () => {
    const storage = createMemoryStorage();
    saveSettings({ ...DEFAULT_SETTINGS, masterVolume: 0.1, audioEnabled: false }, storage);
    const restored = resetSettings(storage);
    expect(restored).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });
});
