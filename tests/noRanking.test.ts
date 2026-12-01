import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  resetSettings,
  saveSettings,
  SETTINGS_STORAGE_KEY,
} from '../src/game/managers/settingsStorage';
import type { AppScreen } from '../src/game/types/app';

const ROOT = path.resolve(__dirname, '..');

function createMockStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe('Remoção definitiva do ranking e preservação das configurações', () => {
  it('remove arquivos legados de ranking/recordes do projeto ativo', () => {
    expect(
      fs.existsSync(path.join(ROOT, 'src/screens/Records/RecordsScreen.tsx'))
    ).toBe(false);
    expect(
      fs.existsSync(path.join(ROOT, 'src/game/managers/recordsStorage.ts'))
    ).toBe(false);
    expect(
      fs.existsSync(path.join(ROOT, 'tests/recordsStorage.test.ts'))
    ).toBe(false);
  });

  it('remove a opção Recordes do menu principal e rotas de AppScreen', () => {
    const mainMenuSrc = fs.readFileSync(
      path.join(ROOT, 'src/screens/MainMenu/MainMenuScreen.tsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf-8');
    const typesSrc = fs.readFileSync(
      path.join(ROOT, 'src/game/types/app.ts'),
      'utf-8'
    );
    const victorySrc = fs.readFileSync(
      path.join(ROOT, 'src/screens/Victory/VictoryScreen.tsx'),
      'utf-8'
    );

    expect(mainMenuSrc).not.toMatch(/Recordes/);
    expect(mainMenuSrc).not.toMatch(/records/);
    expect(appSrc).not.toMatch(/RecordsScreen|case 'records'/);
    expect(typesSrc).not.toMatch(/'records'/);
    expect(victorySrc).not.toMatch(/Ranking|Recordes|recordsStorage/);

    const validScreens: AppScreen[] = [
      'main-menu',
      'character-selection',
      'introduction',
      'game',
      'victory',
      'instructions',
      'settings',
      'credits',
    ];
    expect(validScreens).toContain('victory');
  });

  it('preserva integralmente a persistência local de configurações do usuário', () => {
    const storage = createMockStorage();
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);

    const updated = saveSettings(
      {
        ...DEFAULT_SETTINGS,
        masterVolume: 0.45,
        audioEnabled: false,
        fullscreen: true,
      },
      storage
    );
    expect(updated.masterVolume).toBe(0.45);
    expect(updated.audioEnabled).toBe(false);
    expect(updated.fullscreen).toBe(true);
    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBeTruthy();

    const restored = resetSettings(storage);
    expect(restored).toEqual(DEFAULT_SETTINGS);
  });
});
