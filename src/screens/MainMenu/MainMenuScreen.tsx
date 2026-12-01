import { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  ChevronRight,
  Maximize2,
  Minimize2,
  Play,
  Settings,
} from 'lucide-react';
import { ASSET_MANIFEST } from '../../game/config/assetManifest';
import { PROJECT_INFO } from '../../game/config/projectInfo';
import type { AppScreen } from '../../game/types/app';
import { AssetImage } from '../../components/AssetImage';
import { HorrorButton } from '../../components/HorrorButton';

interface MainMenuScreenProps {
  onNavigate: (screen: AppScreen) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  disabled?: boolean;
}

const MENU_ITEMS: Array<{
  id: AppScreen;
  label: string;
  primary?: boolean;
  icon: typeof Play;
}> = [
  { id: 'character-selection', label: 'Jogar', primary: true, icon: Play },
  { id: 'instructions', label: 'Como jogar', icon: BookOpen },
  { id: 'settings', label: 'Configurações', icon: Settings },
  { id: 'credits', label: 'Créditos', icon: Award },
];

export function MainMenuScreen({
  onNavigate,
  isFullscreen,
  onToggleFullscreen,
  disabled = false,
}: MainMenuScreenProps) {
  const [focusedIndex, setFocusedIndex] = useState(0);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = (prev + 1) % MENU_ITEMS.length;
          buttonRefs.current[next]?.focus();
          return next;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => {
          const next = (prev - 1 + MENU_ITEMS.length) % MENU_ITEMS.length;
          buttonRefs.current[next]?.focus();
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#05070b] text-slate-100 flex flex-col justify-between">
      {/* Background oficial preservando a fachada da escola à direita */}
      <div className="absolute inset-0 pointer-events-none select-none">
        <AssetImage
          src={ASSET_MANIFEST.bgMainMenu.path}
          alt="Pátio noturno do CETI Miguel Arcoverde"
          className="h-full w-full object-cover object-right"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#05070b]/95 via-[#05070b]/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#05070b]/90 via-transparent to-[#05070b]/45" />
      </div>

      {/* Ação utilitária superior direita */}
      <div className="relative z-10 flex items-center justify-end px-6 pt-5">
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
          <span>{isFullscreen ? 'Modo janela' : 'Tela cheia'}</span>
        </button>
      </div>

      {/* Coluna esquerda: Logotipo oficial e navegação */}
      <div className="relative z-10 mx-auto w-full max-w-7xl flex-1 flex items-center px-6 sm:px-10 py-6">
        <div className="w-full max-w-md flex flex-col gap-6">
          <div className="w-full max-w-[400px]">
            <AssetImage
              src={ASSET_MANIFEST.uiGameLogo.path}
              alt="Logotipo oficial A Escola Depois da Meia-Noite — CETI Miguel Arcoverde"
              className="w-full h-auto drop-shadow-[0_12px_28px_rgba(0,0,0,0.85)]"
            />
          </div>

          <nav aria-label="Menu principal" className="flex flex-col gap-2.5 max-w-xs">
            {MENU_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <HorrorButton
                  key={item.id}
                  ref={(el) => {
                    buttonRefs.current[idx] = el;
                  }}
                  variant={item.primary ? 'primary' : 'secondary'}
                  active={focusedIndex === idx}
                  disabled={disabled}
                  onFocus={() => setFocusedIndex(idx)}
                  onClick={() => {
                    if (!disabled) {
                      onNavigate(item.id);
                    }
                  }}
                  className="w-full"
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 opacity-70 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </HorrorButton>
              );
            })}
          </nav>

          <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
            Use as setas do teclado ou o mouse para navegar. Pressione Enter para confirmar.
          </p>
        </div>
      </div>

      {/* Rodapé institucional discreto */}
      <footer className="relative z-10 px-6 sm:px-10 py-4 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-4 border-t border-slate-900/80 bg-[#05070b]/75 backdrop-blur-xs">
        <span>
          {PROJECT_INFO.institution} · {PROJECT_INFO.course} ({PROJECT_INFO.classGroup})
        </span>
        <span className="font-mono-tabular text-slate-500">
          {PROJECT_INFO.event} · {PROJECT_INFO.year} · v{PROJECT_INFO.version}
        </span>
      </footer>
    </div>
  );
}
