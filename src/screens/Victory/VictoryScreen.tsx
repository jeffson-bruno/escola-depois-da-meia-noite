import { useEffect } from 'react';
import { Home, RotateCcw, ShieldCheck } from 'lucide-react';
import { AssetImage } from '../../components/AssetImage';
import { HorrorButton } from '../../components/HorrorButton';
import { ASSET_MANIFEST } from '../../game/config/assetManifest';
import { CHARACTER_CATALOG } from '../../game/config/characterCatalog';
import type { VictorySummary } from '../../game/types/survival';
import { formatElapsedClock } from '../../game/utils/timeFormat';

interface VictoryScreenProps {
  summary: VictorySummary;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function VictoryScreen({
  summary,
  onPlayAgain,
  onMainMenu,
}: VictoryScreenProps) {
  const character = CHARACTER_CATALOG[summary.characterId];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onMainMenu();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onMainMenu]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#05070b] text-slate-100 flex items-end justify-end p-5 sm:p-10">
      {/* Arte oficial de vitória preservando o banner superior e Lucas/Laura à esquerda */}
      <div className="absolute inset-0 pointer-events-none select-none">
        <AssetImage
          src={ASSET_MANIFEST.bgVictory.path}
          alt="Lucas e Laura diante do portão aberto do CETI Miguel Arcoverde ao amanhecer"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#04060a]/85 via-transparent to-[#04060a]/30" />
        <div className="absolute inset-0 bg-gradient-to-l from-[#04060a]/85 via-[#04060a]/25 to-transparent" />
      </div>

      {/* Painel compacto de desfecho posicionado no quadrante inferior direito */}
      <section
        aria-labelledby="victory-heading"
        className="relative z-10 w-full max-w-md rounded-md border border-slate-700/90 bg-[#060911]/92 p-6 sm:p-7 shadow-2xl backdrop-blur-xs space-y-5"
      >
        <header className="space-y-1.5 border-b border-slate-800/90 pb-4">
          <div className="flex items-center gap-2 text-xs font-mono-tabular tracking-widest text-emerald-400">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>FUGA CONCLUÍDA</span>
          </div>
          <h1
            id="victory-heading"
            className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-slate-50"
          >
            VOCÊ SOBREVIVEU
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Você conseguiu escapar da escola. Mas algumas perguntas continuarão sem
            resposta...
          </p>
        </header>

        <dl className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded border border-slate-800 bg-[#0b101b] px-2.5 py-2.5">
            <dt className="text-[11px] uppercase tracking-wider text-slate-400">
              Sobrevivente
            </dt>
            <dd className="mt-1 font-display text-sm font-bold text-slate-100 truncate">
              {character.name}
            </dd>
          </div>
          <div className="rounded border border-slate-800 bg-[#0b101b] px-2.5 py-2.5">
            <dt className="text-[11px] uppercase tracking-wider text-slate-400">
              Tempo
            </dt>
            <dd className="mt-1 font-mono-tabular text-sm font-bold text-slate-100">
              {formatElapsedClock(summary.completionTimeMs)}
            </dd>
          </div>
          <div className="rounded border border-slate-800 bg-[#0b101b] px-2.5 py-2.5">
            <dt className="text-[11px] uppercase tracking-wider text-slate-400">
              Objetivos
            </dt>
            <dd className="mt-1 font-mono-tabular text-sm font-bold text-emerald-300">
              {summary.completedObjectives}/{summary.totalObjectives}
            </dd>
          </div>
        </dl>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <HorrorButton
            variant="primary"
            onClick={onPlayAgain}
            className="flex-1 justify-center"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Jogar novamente</span>
          </HorrorButton>
          <HorrorButton
            variant="secondary"
            onClick={onMainMenu}
            className="flex-1 justify-center"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Menu principal</span>
          </HorrorButton>
        </div>
      </section>
    </div>
  );
}
