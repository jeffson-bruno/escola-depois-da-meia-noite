import { useEffect } from 'react';
import { ArrowLeft, FastForward, Play } from 'lucide-react';
import { ASSET_MANIFEST } from '../../game/config/assetManifest';
import { CHARACTER_CATALOG } from '../../game/config/characterCatalog';
import { audioManager } from '../../game/managers/audioManager';
import type { CharacterId } from '../../game/types/app';
import { AssetImage } from '../../components/AssetImage';
import { HorrorButton } from '../../components/HorrorButton';

interface IntroductionScreenProps {
  characterId: CharacterId;
  onContinue: () => void;
  onBack: () => void;
}

const NARRATIVE_LINES = [
  'Você acorda dentro de uma sala de aula.',
  'As luzes estão apagadas. A escola parece vazia.',
  'O portão principal está trancado.',
  'Então, você escuta passos no corredor.',
  'Você não está sozinho.',
  'Encontre uma maneira de escapar antes que O Vigia encontre você.',
];

export function IntroductionScreen({
  characterId,
  onContinue,
  onBack,
}: IntroductionScreenProps) {
  const character = CHARACTER_CATALOG[characterId];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        audioManager.playUiConfirm();
        onContinue();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        audioManager.playUiConfirm();
        onBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onContinue, onBack]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#05070b] text-slate-100 flex items-center justify-center p-6">
      {/* Reutilização coerente do fundo oficial noturno */}
      <div className="absolute inset-0 pointer-events-none select-none">
        <AssetImage
          src={ASSET_MANIFEST.bgMainMenu.path}
          alt="Corredor escuro do CETI Miguel Arcoverde à meia-noite"
          className="h-full w-full object-cover object-center opacity-45"
        />
        <div className="absolute inset-0 bg-[#05070b]/82" />
      </div>

      <article className="relative z-10 w-full max-w-2xl rounded-lg border border-slate-800 bg-[#080c14]/92 p-8 sm:p-10 shadow-2xl space-y-6">
        <header className="space-y-2 border-b border-slate-800/80 pb-4">
          <p className="font-mono-tabular text-xs font-semibold tracking-widest text-red-400">
            00:00 — CETI MIGUEL ARCOVERDE
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-50">
            Depois da Meia-Noite
          </h1>
          <p className="text-xs text-slate-400">
            Personagem selecionado: <span className="text-slate-200 font-semibold">{character.name}</span>
          </p>
        </header>

        <div className="space-y-3 text-base sm:text-lg text-slate-200 leading-relaxed">
          {NARRATIVE_LINES.map((line, index) => (
            <p
              key={line}
              className={
                index === NARRATIVE_LINES.length - 1
                  ? 'pt-2 font-semibold text-red-200'
                  : undefined
              }
            >
              {line}
            </p>
          ))}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-5">
          <HorrorButton variant="ghost" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Trocar personagem</span>
          </HorrorButton>

          <div className="flex flex-wrap items-center gap-3">
            <HorrorButton variant="secondary" onClick={onContinue}>
              <FastForward className="h-4 w-4" aria-hidden="true" />
              <span>Pular introdução</span>
            </HorrorButton>
            <HorrorButton variant="primary" onClick={onContinue}>
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Continuar</span>
            </HorrorButton>
          </div>
        </footer>
      </article>
    </div>
  );
}
