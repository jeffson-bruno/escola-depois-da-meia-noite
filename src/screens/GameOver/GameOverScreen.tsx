import { useEffect, useRef } from 'react';
import { AssetImage } from '../../components/AssetImage';
import { ASSET_MANIFEST } from '../../game/config/assetManifest';
import { CHARACTER_CATALOG } from '../../game/config/characterCatalog';
import type { GameOverSummary } from '../../game/types/survival';
import { formatElapsedClock } from '../../game/utils/timeFormat';

interface GameOverScreenProps {
  summary: GameOverSummary;
  onRetry: () => void;
  onMainMenu: () => void;
}

export function GameOverScreen({
  summary,
  onRetry,
  onMainMenu,
}: GameOverScreenProps) {
  const retryButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const character = CHARACTER_CATALOG[summary.characterId];

  useEffect(() => {
    retryButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const active = document.activeElement;
        if (active === retryButtonRef.current) {
          menuButtonRef.current?.focus();
        } else {
          retryButtonRef.current?.focus();
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onMainMenu();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onMainMenu]);

  return (
    <div className="min-h-screen w-full overflow-hidden bg-[#05070b] text-slate-100 flex items-center justify-center">
      <main
        aria-labelledby="game-over-heading"
        className="relative w-full max-w-[calc(100vh*1672/941)] aspect-[1672/941] select-none shadow-2xl"
      >
        <h1 id="game-over-heading" className="sr-only">
          Game Over — Você foi capturado pelo Vigia
        </h1>

        <AssetImage
          src={ASSET_MANIFEST.bgGameOver.path}
          alt="Game Over — Você foi capturado pelo Vigia no CETI Miguel Arcoverde"
          className="h-full w-full object-fill pointer-events-none select-none"
        />

        {/* Botões reais alinhados exatamente sobre as placas oficiais da arte */}
        <button
          ref={retryButtonRef}
          type="button"
          onClick={onRetry}
          aria-label="Tentar Novamente"
          className="absolute left-[34.6%] top-[68.8%] w-[30.8%] h-[8.5%] rounded-md cursor-pointer bg-transparent transition-all duration-150 hover:bg-red-500/15 hover:ring-2 hover:ring-red-300/85 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <span className="sr-only">Tentar Novamente</span>
        </button>

        <button
          ref={menuButtonRef}
          type="button"
          onClick={onMainMenu}
          aria-label="Menu Principal"
          className="absolute left-[34.6%] top-[78.8%] w-[30.8%] h-[8.8%] rounded-md cursor-pointer bg-transparent transition-all duration-150 hover:bg-slate-200/12 hover:ring-2 hover:ring-slate-300/85 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <span className="sr-only">Menu Principal</span>
        </button>

        {/* Resumo discreto da tentativa sem ranking e fora dos elementos principais */}
        <aside
          aria-label="Resumo da tentativa"
          className="hidden sm:block absolute bottom-3 right-3 z-10 w-64 rounded border border-red-950/80 bg-[#060911]/88 px-3.5 py-2.5 backdrop-blur-xs shadow-lg"
        >
          <p className="text-[11px] text-red-200/90 leading-snug mb-2">
            {summary.captureReason}
          </p>
          <dl className="grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-2 text-[11px] font-mono-tabular">
            <div>
              <dt className="text-slate-500 uppercase text-[9px]">Aluno</dt>
              <dd className="text-slate-200 font-semibold truncate">
                {character.name}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 uppercase text-[9px]">Tempo</dt>
              <dd className="text-slate-200 font-semibold">
                {formatElapsedClock(summary.elapsedTimeMs)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 uppercase text-[9px]">Objetivos</dt>
              <dd className="text-amber-300 font-semibold">
                {summary.completedObjectives}/{summary.totalObjectives}
              </dd>
            </div>
          </dl>
        </aside>
      </main>
    </div>
  );
}
