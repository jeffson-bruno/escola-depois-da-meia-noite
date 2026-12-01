import { useEffect, useState } from 'react';
import { Maximize2, Minimize2, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { ScreenShell } from '../../components/ScreenShell';
import { HorrorButton } from '../../components/HorrorButton';
import type { GameSettings } from '../../game/types/persistence';
import { audioManager } from '../../game/managers/audioManager';

interface SettingsScreenProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onRestoreDefaults: () => void;
  isFullscreen: boolean;
  fullscreenError: string | null;
  onToggleFullscreen: () => void;
  onBack: () => void;
}

export function SettingsScreen({
  settings,
  onUpdateSettings,
  onRestoreDefaults,
  isFullscreen,
  fullscreenError,
  onToggleFullscreen,
  onBack,
}: SettingsScreenProps) {
  const [ambientActive, setAmbientActive] = useState(() =>
    audioManager.isAmbientPreviewActive()
  );

  useEffect(() => {
    return () => {
      audioManager.stopAmbientPreview();
    };
  }, []);

  const handleToggleAmbient = () => {
    const active = audioManager.toggleAmbientPreview();
    setAmbientActive(active);
  };

  const toPercent = (val: number) => `${Math.round(val * 100)}%`;

  return (
    <ScreenShell
      title="Configurações"
      subtitle="Preferências salvas localmente com efeito imediato"
      onBack={onBack}
      isFullscreen={isFullscreen}
      onToggleFullscreen={onToggleFullscreen}
    >
      <div className="max-w-2xl mx-auto space-y-6">
        <section className="rounded-lg border border-slate-800 bg-[#0b101b] p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-50">Áudio</h2>
              <p className="text-xs text-slate-400">
                Os ajustes controlam o sintetizador de áudio em tempo real.
              </p>
            </div>
            <HorrorButton
              variant={settings.audioEnabled ? 'primary' : 'secondary'}
              onClick={() => {
                const next = !settings.audioEnabled;
                onUpdateSettings({ audioEnabled: next });
                if (!next) setAmbientActive(false);
              }}
              aria-pressed={settings.audioEnabled}
            >
              {settings.audioEnabled ? (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{settings.audioEnabled ? 'Áudio ativado' : 'Áudio desativado'}</span>
            </HorrorButton>
          </div>

          <div className="space-y-5">
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-200">Volume geral</span>
                <span className="font-mono-tabular text-slate-300">
                  {toPercent(settings.masterVolume)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.masterVolume * 100)}
                disabled={!settings.audioEnabled}
                onChange={(e) =>
                  onUpdateSettings({ masterVolume: Number(e.target.value) / 100 })
                }
                className="w-full accent-red-600 cursor-pointer disabled:opacity-40"
              />
            </label>

            <label className="block space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-200">Volume dos efeitos</span>
                <span className="font-mono-tabular text-slate-300">
                  {toPercent(settings.sfxVolume)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.sfxVolume * 100)}
                disabled={!settings.audioEnabled}
                onChange={(e) =>
                  onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 })
                }
                className="w-full accent-red-600 cursor-pointer disabled:opacity-40"
              />
            </label>

            <label className="block space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-200">Volume da música</span>
                <span className="font-mono-tabular text-slate-300">
                  {toPercent(settings.musicVolume)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.musicVolume * 100)}
                disabled={!settings.audioEnabled}
                onChange={(e) =>
                  onUpdateSettings({ musicVolume: Number(e.target.value) / 100 })
                }
                className="w-full accent-red-600 cursor-pointer disabled:opacity-40"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <HorrorButton
              variant="secondary"
              disabled={!settings.audioEnabled || settings.masterVolume === 0 || settings.sfxVolume === 0}
              onClick={() => audioManager.playUiConfirm()}
            >
              <span>Testar efeito</span>
            </HorrorButton>
            <HorrorButton
              variant="secondary"
              disabled={!settings.audioEnabled || settings.masterVolume === 0 || settings.musicVolume === 0}
              onClick={handleToggleAmbient}
            >
              <span>{ambientActive ? 'Parar ambiente' : 'Testar ambiente'}</span>
            </HorrorButton>
          </div>
        </section>

        <section className="rounded-lg border border-slate-800 bg-[#0b101b] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-50">Exibição</h2>
              <p className="text-xs text-slate-400">
                Alterna entre janela e tela cheia usando a API nativa do navegador.
              </p>
            </div>
            <HorrorButton variant="secondary" onClick={onToggleFullscreen}>
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia'}</span>
            </HorrorButton>
          </div>
          {fullscreenError && (
            <p className="text-xs text-amber-300" role="status">
              {fullscreenError}
            </p>
          )}
        </section>

        <div className="flex items-center justify-end">
          <HorrorButton
            variant="ghost"
            onClick={() => {
              audioManager.stopAmbientPreview();
              setAmbientActive(false);
              onRestoreDefaults();
            }}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Restaurar padrões</span>
          </HorrorButton>
        </div>
      </div>
    </ScreenShell>
  );
}
