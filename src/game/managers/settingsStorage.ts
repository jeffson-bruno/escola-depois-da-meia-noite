import type { GameSettings } from '../types/persistence';

export const SETTINGS_STORAGE_KEY = 'escola-meia-noite:settings:v1';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.8,
  sfxVolume: 0.85,
  musicVolume: 0.65,
  audioEnabled: true,
  fullscreen: false,
};

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, Number(value.toFixed(2))));
}

export function sanitizeSettings(raw: unknown): GameSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    masterVolume: clampVolume(obj.masterVolume, DEFAULT_SETTINGS.masterVolume),
    sfxVolume: clampVolume(obj.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    musicVolume: clampVolume(obj.musicVolume, DEFAULT_SETTINGS.musicVolume),
    audioEnabled:
      typeof obj.audioEnabled === 'boolean'
        ? obj.audioEnabled
        : DEFAULT_SETTINGS.audioEnabled,
    fullscreen:
      typeof obj.fullscreen === 'boolean'
        ? obj.fullscreen
        : DEFAULT_SETTINGS.fullscreen,
  };
}

export function loadSettings(storage?: Storage): GameSettings {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const raw = target.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings, storage?: Storage): GameSettings {
  const clean = sanitizeSettings(settings);
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (target) {
    try {
      target.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore quota errors cleanly
    }
  }
  return clean;
}

export function resetSettings(storage?: Storage): GameSettings {
  return saveSettings({ ...DEFAULT_SETTINGS }, storage);
}
