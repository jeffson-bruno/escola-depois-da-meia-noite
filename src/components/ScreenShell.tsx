import { useEffect, type ReactNode } from 'react';
import { ArrowLeft, Maximize2, Minimize2 } from 'lucide-react';
import { HorrorButton } from './HorrorButton';
import { PROJECT_INFO } from '../game/config/projectInfo';

interface ScreenShellProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  children: ReactNode;
}

export function ScreenShell({
  title,
  subtitle,
  onBack,
  isFullscreen,
  onToggleFullscreen,
  children,
}: ScreenShellProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);

  return (
    <div className="min-h-screen bg-[#05070b] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 bg-[#080c14]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <div className="flex items-center gap-4 min-w-0">
            <HorrorButton variant="ghost" onClick={onBack} aria-label="Voltar ao menu principal">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Voltar</span>
            </HorrorButton>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-wide text-slate-50 truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-400 truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia'}
            className="inline-flex items-center gap-2 rounded-md border border-slate-800 bg-[#0b101b] px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isFullscreen ? 'Janela' : 'Tela cheia'}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>

      <footer className="border-t border-slate-900 px-6 py-4 text-center text-xs text-slate-500">
        {PROJECT_INFO.title} · {PROJECT_INFO.institution} · {PROJECT_INFO.location} ·{' '}
        {PROJECT_INFO.year}
      </footer>
    </div>
  );
}
