import { useCallback, useEffect, useState } from 'react';
import type { GameSettings } from '../game/types/persistence';
import {
  loadSettings,
  resetSettings,
  saveSettings,
} from '../game/managers/settingsStorage';
import { audioManager } from '../game/managers/audioManager';

export function useSettings() {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());

  useEffect(() => {
    audioManager.applySettings(settings);
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const merged = saveSettings({ ...prev, ...patch });
      audioManager.applySettings(merged);
      return merged;
    });
  }, []);

  const restoreDefaults = useCallback(() => {
    const defaults = resetSettings();
    audioManager.applySettings(defaults);
    setSettings(defaults);
  }, []);

  return {
    settings,
    updateSettings,
    restoreDefaults,
  };
}
