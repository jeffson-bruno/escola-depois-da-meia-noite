import { useEffect, useRef } from 'react';
import { ArrowLeft, Check, Maximize2, Minimize2 } from 'lucide-react';
import { ASSET_MANIFEST } from '../../game/config/assetManifest';
import { CHARACTER_LIST } from '../../game/config/characterCatalog';
import { audioManager } from '../../game/managers/audioManager';
import type { CharacterId } from '../../game/types/app';
import { AssetImage } from '../../components/AssetImage';
import { HorrorButton } from '../../components/HorrorButton';

interface CharacterSelectionScreenProps {
  selectedCharacter: CharacterId;
  onSelectCharacter: (id: CharacterId) => void;
  onConfirm: () => void;
  onBack: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function CharacterSelectionScreen({
  selectedCharacter,
  onSelectCharacter,
  onConfirm,
  onBack,
  isFullscreen,
  onToggleFullscreen,
}: CharacterSelectionScreenProps) {
  const backBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (key === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        if (selectedCharacter !== 'lucas') {
          audioManager.playUiHover();
          onSelectCharacter('lucas');
        }
      } else if (key === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (selectedCharacter !== 'laura') {
          audioManager.playUiHover();
          onSelectCharacter('laura');
        }
      } else if (e.key === 'Enter') {
        // Avoid double activation when focus is explicitly on the Back button
        if (document.activeElement === backBtnRef.current) {
          return;
        }
        e.preventDefault();
        audioManager.playUiConfirm();
        onConfirm();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        audioManager.playUiConfirm();
        onBack();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCharacter, onSelectCharacter, onConfirm, onBack]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#05070b] text-slate-100 flex flex-col justify-between">
      {/* Background oficial da sala de aula */}
      <div className="absolute inset-0 pointer-events-none select-none">
        <AssetImage
          src={ASSET_MANIFEST.bgCharacterSelection.path}
          alt="Sala de aula noturna para seleção de personagem"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#05070b]/85 via-[#05070b]/50 to-[#05070b]/95" />
      </div>

      {/* Cabeçalho compacto */}
      <header className="relative z-10 mx-auto w-full max-w-6xl flex items-center justify-between gap-6 px-6 pt-5">
        <HorrorButton
          ref={backBtnRef}
          variant="ghost"
          onClick={onBack}
          aria-label="Voltar ao menu principal"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Voltar</span>
        </HorrorButton>

        <h1 className="font-display text-xl sm:text-3xl font-bold tracking-wide text-slate-50 text-center">
          Escolha seu personagem
        </h1>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia'}
          className="inline-flex items-center gap-2 rounded-md border border-slate-700/80 bg-[#080c14]/85 px-3.5 py-2 text-xs font-semibold text-slate-200 backdrop-blur-sm transition-colors hover:border-red-500/70 hover:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{isFullscreen ? 'Janela' : 'Tela cheia'}</span>
        </button>
      </header>

      {/* Área central: Lucas à esquerda, Laura à direita */}
      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 flex flex-col justify-center px-6 py-6 gap-6">
        <div
          role="radiogroup"
          aria-label="Personagens jogáveis"
          className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch"
        >
          {CHARACTER_LIST.map((character) => {
            const isSelected = selectedCharacter === character.id;
            return (
              <button
                key={character.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => {
                  audioManager.playUiHover();
                  onSelectCharacter(character.id);
                }}
                className={`group flex flex-col justify-between rounded-lg border p-5 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                  isSelected
                    ? 'border-red-500/90 bg-[#0b101b]/90 ring-2 ring-red-500/50 shadow-2xl shadow-red-950/60'
                    : 'border-slate-800/90 bg-[#070b13]/75 hover:border-slate-600 hover:bg-[#0b101b]/85'
                }`}
              >
                <div className="flex items-center justify-center h-64 sm:h-72 w-full mb-4">
                  <AssetImage
                    src={character.portraitPath}
                    alt={`Retrato oficial de ${character.name}`}
                    pixelated
                    className={`h-full w-auto object-contain transition-transform duration-150 ${
                      isSelected ? 'scale-[1.03]' : 'opacity-85 group-hover:opacity-100'
                    }`}
                  />
                </div>

                <div className="space-y-2 border-t border-slate-800/80 pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-2xl font-bold text-slate-50">
                      {character.name}
                    </h2>
                    <span
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-red-400' : 'text-slate-500'
                      }`}
                    >
                      {isSelected ? 'Selecionado' : 'Clique para escolher'}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {character.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Barra de ações inferiores */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <p className="text-xs text-slate-400">
            Use A / D ou as setas esquerda / direita para alternar · Enter para confirmar · Esc
            para voltar
          </p>
          <HorrorButton variant="primary" onClick={onConfirm} className="min-w-44">
            <span className="flex items-center gap-2">
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Confirmar</span>
            </span>
          </HorrorButton>
        </div>
      </main>
    </div>
  );
}
