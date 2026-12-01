import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  BatteryCharging,
  CheckCircle2,
  Circle,
  EyeOff,
  FileText,
  Flashlight,
  Home,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  X,
  Zap,
} from 'lucide-react';
import { HorrorButton } from '../../components/HorrorButton';
import { CHARACTER_CATALOG } from '../../game/config/characterCatalog';
import { GAME_BALANCE } from '../../game/config/gameBalance';
import { OBJECTIVE_DEFINITIONS } from '../../game/config/objectiveConfig';
import { PhaserHost } from '../../game/PhaserHost';
import type { CharacterId } from '../../game/types/app';
import type { GameSessionController } from '../../game/types/engine';
import type { InteractionPromptState } from '../../game/types/interaction';
import type {
  GameHudSnapshot,
  GameOverSummary,
  VictorySummary,
} from '../../game/types/survival';
import { formatElapsedClock } from '../../game/utils/timeFormat';

interface GameScreenProps {
  characterId: CharacterId;
  sessionKey: number;
  revealed: boolean;
  externalError?: string | null;
  onSceneReady: () => void;
  onRetryBoot: () => void;
  onVictory: (summary: VictorySummary) => void;
  onGameOver: (summary: GameOverSummary) => void;
  onExitToMenu: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

function MeterBar({
  value,
  max,
  tone,
  label,
}: {
  value: number;
  max: number;
  tone: 'stamina' | 'battery-normal' | 'battery-low' | 'battery-critical';
  label: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const fillClass =
    tone === 'stamina'
      ? 'fill-emerald-500'
      : tone === 'battery-critical'
        ? 'fill-red-500'
        : tone === 'battery-low'
          ? 'fill-amber-400'
          : 'fill-amber-200';

  return (
    <svg
      viewBox="0 0 100 6"
      preserveAspectRatio="none"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      className="h-2 w-full rounded-[2px] border border-slate-800 bg-slate-950/90"
    >
      <rect x={0} y={0} width={pct} height={6} className={fillClass} />
    </svg>
  );
}

export function GameScreen({
  characterId,
  sessionKey,
  revealed,
  externalError = null,
  onSceneReady,
  onRetryBoot,
  onVictory,
  onGameOver,
  onExitToMenu,
  isFullscreen,
  onToggleFullscreen,
}: GameScreenProps) {
  const [isManualPaused, setIsManualPaused] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hud, setHud] = useState<GameHudSnapshot | null>(null);
  const [interactionPrompt, setInteractionPrompt] =
    useState<InteractionPromptState | null>(null);
  const controllerRef = useRef<GameSessionController | null>(null);

  const character = CHARACTER_CATALOG[characterId];
  const activeError = loadError ?? externalError;

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
    onSceneReady();
  }, [onSceneReady]);

  // Libera início efetivo da simulação e cronômetro somente quando a cortina revelar a cena
  useEffect(() => {
    if (revealed && sceneReady && controllerRef.current) {
      controllerRef.current.startPlaying();
    }
  }, [revealed, sceneReady]);

  const handleLoadError = useCallback((message: string) => {
    setLoadError(message);
  }, []);

  const handleControllerReady = useCallback(
    (controller: GameSessionController | null) => {
      controllerRef.current = controller;
      if (controller && revealed && sceneReady) {
        controller.startPlaying();
      }
    },
    [revealed, sceneReady]
  );

  const handleInteractionPromptChange = useCallback(
    (prompt: InteractionPromptState | null) => {
      setInteractionPrompt(prompt);
    },
    []
  );

  const handleHudSnapshotChange = useCallback((snapshot: GameHudSnapshot) => {
    setHud(snapshot);
  }, []);

  const isTerminalPhase =
    hud?.phase === 'GAME_OVER' || hud?.phase === 'VICTORY';

  const toggleManualPause = useCallback(() => {
    const controller = controllerRef.current;
    if (!controller || activeError || !revealed || isTerminalPhase) return;
    setIsManualPaused((prev) => {
      const next = !prev;
      if (next) {
        controller.pause();
      } else {
        controller.resume();
      }
      return next;
    });
  }, [activeError, revealed, isTerminalPhase]);

  const handleResumeManualPause = useCallback(() => {
    controllerRef.current?.resume();
    setIsManualPaused(false);
  }, []);

  const handleRestart = useCallback(() => {
    controllerRef.current?.restart();
    setInteractionPrompt(null);
    setIsManualPaused(false);
    setInventoryOpen(false);
  }, []);

  const toggleInventoryModal = useCallback(() => {
    const controller = controllerRef.current;
    if (
      !controller ||
      activeError ||
      !revealed ||
      hud?.activeNote ||
      isManualPaused ||
      isTerminalPhase
    ) {
      return;
    }
    setInventoryOpen((prev) => {
      const next = !prev;
      if (next) {
        controller.openInventoryModal();
      } else {
        controller.closeInventoryModal();
      }
      return next;
    });
  }, [activeError, revealed, hud?.activeNote, isManualPaused, isTerminalPhase]);

  const closeInventoryModal = useCallback(() => {
    controllerRef.current?.closeInventoryModal();
    setInventoryOpen(false);
  }, []);

  const closeNoteModal = useCallback(() => {
    controllerRef.current?.closeNoteModal();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === ' '
      ) {
        e.preventDefault();
      }

      if (!revealed || activeError || isTerminalPhase) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        // Prioridade: fechar bilhete ou inventário sem retomar indevidamente se já estava pausado
        if (hud?.activeNote) {
          closeNoteModal();
          return;
        }
        if (inventoryOpen) {
          closeInventoryModal();
          return;
        }
        toggleManualPause();
        return;
      }

      if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        toggleInventoryModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    revealed,
    activeError,
    isTerminalPhase,
    hud?.activeNote,
    inventoryOpen,
    closeNoteModal,
    closeInventoryModal,
    toggleManualPause,
    toggleInventoryModal,
  ]);

  const stamina = hud?.stamina;
  const flashlight = hud?.flashlight;
  const inventory = hud?.inventory;
  const objectives = hud?.objectives;
  const isHidden = Boolean(hud?.hiding.isHidden);
  const activePrompt = hud?.interactionPrompt ?? interactionPrompt;
  const powerRestored = hud?.powerState === 'RESTORED';

  const batteryTone: 'battery-normal' | 'battery-low' | 'battery-critical' =
    flashlight?.criticalBattery
      ? 'battery-critical'
      : flashlight?.lowBattery
        ? 'battery-low'
        : 'battery-normal';

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#05070b] text-slate-100 flex flex-col select-none">
      {/* Barra superior compacta preservando controles essenciais */}
      <header className="border-b border-slate-900 bg-[#080c14] px-4 sm:px-5 py-2 flex items-center justify-between gap-3 shrink-0 z-10">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-sm font-bold text-slate-50 truncate">
            {character.name}
          </span>
          <span aria-hidden="true" className="text-slate-700 hidden sm:inline">
            |
          </span>
          <span className="text-[11px] sm:text-xs text-slate-400 truncate hidden sm:inline">
            WASD: mover · Shift: correr · Mouse: lanterna · E: interagir · F: luz · R: pilha · H: esconder · I: mochila
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="rounded border border-slate-800 bg-[#0b101b] px-2.5 py-1 text-xs font-mono-tabular text-slate-200">
            TEMPO {formatElapsedClock(hud?.elapsedTimeMs ?? 0)}
          </div>

          <button
            type="button"
            onClick={toggleInventoryModal}
            disabled={!sceneReady || Boolean(activeError) || !revealed || isTerminalPhase}
            className="inline-flex items-center gap-1.5 rounded border border-slate-800 bg-[#0b101b] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-amber-500/70 disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <Backpack className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span className="hidden sm:inline">Inventário [I]</span>
          </button>

          <button
            type="button"
            onClick={toggleManualPause}
            disabled={!sceneReady || Boolean(activeError) || !revealed || isTerminalPhase}
            className="inline-flex items-center gap-1.5 rounded border border-slate-800 bg-[#0b101b] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-red-500/70 disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Pausar</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Sair da tela cheia' : 'Ativar tela cheia'}
            className="inline-flex items-center gap-1.5 rounded border border-slate-800 bg-[#0b101b] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <main className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#05070b]">
        <PhaserHost
          key={sessionKey}
          characterId={characterId}
          startImmediately={false}
          onSceneReady={handleSceneReady}
          onLoadError={handleLoadError}
          onControllerReady={handleControllerReady}
          onInteractionPromptChange={handleInteractionPromptChange}
          onHudSnapshotChange={handleHudSnapshotChange}
          onVictory={onVictory}
          onGameOver={onGameOver}
        />

        {/* HUD de Sobrevivência — Painel Superior Esquerdo (Stamina + Lanterna + Energia) */}
        {hud && !activeError && (
          <aside
            aria-label="Estado de sobrevivência"
            className="pointer-events-none absolute top-3 left-3 z-10 w-60 rounded border border-slate-800/90 bg-[#060911]/82 p-3 backdrop-blur-xs space-y-2.5 shadow-lg"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                <span className="uppercase tracking-wider text-slate-300">
                  Stamina
                </span>
                <span
                  className={
                    stamina?.exhausted ? 'text-red-400 font-bold' : 'text-emerald-400'
                  }
                >
                  {Math.round(stamina?.current ?? 100)}%
                </span>
              </div>
              <MeterBar
                value={stamina?.current ?? 100}
                max={GAME_BALANCE.player.maxStamina}
                tone="stamina"
                label="Barra de stamina"
              />
            </div>

            <div className="border-t border-slate-800/80 pt-2 space-y-1.5">
              {!flashlight?.collected ? (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Flashlight className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                  <span>Lanterna não coletada</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                    <span className="flex items-center gap-1.5 text-slate-200">
                      <Flashlight
                        className={`h-3.5 w-3.5 ${
                          flashlight.enabled ? 'text-amber-300' : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        Lanterna:{' '}
                        <strong
                          className={
                            flashlight.enabled
                              ? 'text-amber-200'
                              : 'text-slate-400'
                          }
                        >
                          {flashlight.enabled ? 'Ligada' : 'Desligada'}
                        </strong>
                      </span>
                    </span>
                    <span
                      className={
                        flashlight.criticalBattery
                          ? 'text-red-400 font-bold'
                          : flashlight.lowBattery
                            ? 'text-amber-300'
                            : 'text-slate-200'
                      }
                    >
                      {Math.round(flashlight.battery)}%
                    </span>
                  </div>
                  <MeterBar
                    value={flashlight.battery}
                    max={flashlight.maxBattery}
                    tone={batteryTone}
                    label="Carga da bateria da lanterna"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-tabular pt-0.5">
                    <span>[F] Alternar</span>
                    <span>[R] Pilhas: {inventory?.batteryPacks ?? 0}</span>
                  </div>
                </>
              )}
            </div>

            {powerRestored && (
              <div className="flex items-center gap-1.5 border-t border-slate-800/80 pt-2 text-[11px] font-medium text-emerald-300">
                <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Energia elétrica restabelecida</span>
              </div>
            )}

            {isHidden && (
              <div className="flex items-center justify-between gap-2 rounded border border-emerald-700/70 bg-emerald-950/75 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200">
                <span className="flex items-center gap-1.5">
                  <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Escondido</span>
                </span>
                <span className="font-mono-tabular">[H] Sair</span>
              </div>
            )}
          </aside>
        )}

        {/* HUD de Sobrevivência — Objetivo Atual (Superior Direito) */}
        {objectives && !activeError && (
          <aside
            aria-label="Objetivo atual"
            className="pointer-events-none absolute top-3 right-3 z-10 w-64 rounded border border-slate-800/90 bg-[#060911]/82 p-3 backdrop-blur-xs space-y-1.5 shadow-lg"
          >
            <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400">
              <span>Objetivo Atual</span>
              <span className="text-amber-300 font-semibold">
                {objectives.completedCount}/{objectives.totalCount}
              </span>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-slate-100 leading-snug">
              {objectives.activeObjective
                ? objectives.activeObjective.title
                : 'Todos os objetivos concluídos'}
            </p>
            <p className="text-[11px] text-slate-400 leading-snug">
              {objectives.activeObjective
                ? objectives.activeObjective.hint
                : 'Saia da escola pelo portão principal.'}
            </p>
          </aside>
        )}

        {/* HUD Inferior Esquerdo — Inventário Compacto */}
        {inventory && !activeError && (
          <aside
            aria-label="Inventário compacto"
            className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-md rounded border border-slate-800/90 bg-[#060911]/82 px-3 py-2 backdrop-blur-xs shadow-lg"
          >
            <div className="flex items-center justify-between gap-4 mb-1.5 text-[10px] font-mono-tabular uppercase tracking-widest text-slate-400">
              <span>Inventário</span>
              <span>[I] Abrir mochila</span>
            </div>
            {inventory.slots.length === 0 ? (
              <p className="text-xs text-slate-500">Nenhum item coletado</p>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {inventory.slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center gap-1.5 rounded border border-slate-800 bg-[#0b101b]/90 px-2 py-1"
                  >
                    <img
                      src={slot.iconPath}
                      alt={slot.name}
                      className="h-5 w-5 object-contain pixelated shrink-0"
                    />
                    <span className="text-[11px] text-slate-200 font-medium">
                      {slot.name}
                    </span>
                    {slot.stackable && (
                      <span className="font-mono-tabular text-[11px] font-bold text-amber-300">
                        ×{slot.quantity}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}

        {/* Mensagem discreta de evento/feedback + Prompt Contextual */}
        {!isManualPaused && !inventoryOpen && !hud?.activeNote && !activeError && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2 max-w-md w-[calc(100%-2rem)] sm:w-auto">
            {hud?.statusMessage && (
              <div
                role="status"
                aria-live="polite"
                className="rounded border border-amber-700/70 bg-[#090d16]/92 px-3.5 py-1.5 text-xs font-medium text-amber-200 shadow-lg text-center"
              >
                {hud.statusMessage}
              </div>
            )}

            {activePrompt && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-3 rounded border border-slate-700/90 bg-[#080c14]/95 px-4 py-2 shadow-xl"
              >
                {activePrompt.iconPath && (
                  <img
                    src={activePrompt.iconPath}
                    alt=""
                    className="h-8 w-8 object-contain shrink-0 pixelated"
                  />
                )}
                <div className="min-w-0 space-y-0.5">
                  {activePrompt.feedbackText ? (
                    <p className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-amber-300">
                      {activePrompt.state === 'LOCKED' && (
                        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{activePrompt.feedbackText}</span>
                    </p>
                  ) : (
                    <p className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-100">
                      <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-slate-600 bg-slate-900 px-1.5 font-mono text-[11px] font-bold text-slate-50">
                        {activePrompt.keyHint}
                      </kbd>
                      <span>{activePrompt.actionLabel}</span>
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Modal de Leitura de Bilhete */}
        {hud?.activeNote && !activeError && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="note-modal-title"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#05070b]/82 backdrop-blur-xs p-5"
          >
            <article className="w-full max-w-lg rounded border border-amber-800/70 bg-[#0c1018] p-6 sm:p-7 shadow-2xl space-y-4">
              <header className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <FileText className="h-5 w-5 text-amber-300 shrink-0" aria-hidden="true" />
                  <h2
                    id="note-modal-title"
                    className="font-display text-lg sm:text-xl font-bold text-slate-50"
                  >
                    {hud.activeNote.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={closeNoteModal}
                  aria-label="Fechar bilhete"
                  className="rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </header>

              <div className="space-y-3 text-sm sm:text-base text-slate-200 leading-relaxed font-serif">
                {hud.activeNote.lines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-slate-800 pt-3">
                <span className="text-xs text-slate-400">
                  Pressione Esc para fechar
                </span>
                <HorrorButton variant="secondary" onClick={closeNoteModal}>
                  <span>Fechar bilhete</span>
                </HorrorButton>
              </div>
            </article>
          </div>
        )}

        {/* Modal Detalhado de Inventário e Objetivos ([I]) */}
        {inventoryOpen && !hud?.activeNote && !activeError && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventory-modal-title"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#05070b]/82 backdrop-blur-xs p-5"
          >
            <section className="w-full max-w-3xl rounded border border-slate-800 bg-[#080c14] p-6 shadow-2xl space-y-5 max-h-[88vh] overflow-y-auto">
              <header className="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
                <div>
                  <h2
                    id="inventory-modal-title"
                    className="font-display text-xl font-bold text-slate-50"
                  >
                    Mochila e Objetivos
                  </h2>
                  <p className="text-xs text-slate-400">
                    A simulação permanece pausada enquanto o inventário estiver aberto.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeInventoryModal}
                  aria-label="Fechar inventário"
                  className="rounded border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </header>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-3">
                  <h3 className="text-xs font-mono-tabular uppercase tracking-wider text-slate-400">
                    Itens Coletados
                  </h3>
                  {!inventory || inventory.slots.length === 0 ? (
                    <div className="rounded border border-slate-800/80 bg-[#0b101b] p-4 text-xs text-slate-400">
                      Sua mochila ainda está vazia. Explore a Sala 01 e os corredores.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {inventory.slots.map((slot) => (
                        <div
                          key={slot.id}
                          className="flex items-start gap-3 rounded border border-slate-800 bg-[#0b101b] p-3"
                        >
                          <img
                            src={slot.iconPath}
                            alt={slot.name}
                            className="h-9 w-9 object-contain pixelated shrink-0 mt-0.5"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-100">
                                {slot.name}
                              </span>
                              <span className="font-mono-tabular text-xs font-bold text-amber-300">
                                {slot.stackable ? `×${slot.quantity}` : 'Único'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed">
                              {slot.description}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {flashlight?.collected && (inventory?.batteryPacks ?? 0) > 0 && (
                    <div className="rounded border border-slate-800 bg-[#0b101b] p-3 flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-300">
                        Bateria atual: {Math.round(flashlight.battery)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => controllerRef.current?.useBatteryPack()}
                        className="inline-flex items-center gap-1.5 rounded border border-amber-700/70 bg-amber-950/60 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-900/70 cursor-pointer"
                      >
                        <BatteryCharging className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Usar pilha (+45%)</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-mono-tabular uppercase tracking-wider text-slate-400">
                      Checklist de Fuga
                    </h3>
                    <span className="font-mono-tabular text-xs text-amber-300">
                      {objectives?.completedCount ?? 0}/{OBJECTIVE_DEFINITIONS.length}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {(objectives?.items ?? []).map((obj) => (
                      <li
                        key={obj.id}
                        className={`flex items-start gap-2.5 rounded border p-2.5 text-xs ${
                          obj.status === 'COMPLETED'
                            ? 'border-emerald-900/70 bg-emerald-950/25 text-emerald-200'
                            : obj.status === 'ACTIVE'
                              ? 'border-amber-800/70 bg-[#0d1320] text-slate-100'
                              : 'border-slate-800/70 bg-[#090d16] text-slate-500'
                        }`}
                      >
                        {obj.status === 'COMPLETED' ? (
                          <CheckCircle2
                            className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className={`h-4 w-4 shrink-0 mt-0.5 ${
                              obj.status === 'ACTIVE'
                                ? 'text-amber-400'
                                : 'text-slate-600'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        <div className="space-y-0.5">
                          <p className="font-semibold">{obj.title}</p>
                          {obj.status === 'ACTIVE' && (
                            <p className="text-[11px] text-slate-400">
                              {obj.hint}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center justify-end border-t border-slate-800 pt-3">
                <HorrorButton variant="secondary" onClick={closeInventoryModal}>
                  <span>Continuar [I / Esc]</span>
                </HorrorButton>
              </div>
            </section>
          </div>
        )}

        {/* Erro de Carregamento ou Timeout de Segurança */}
        {activeError && (
          <div
            role="alert"
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#05070b]/92 p-6"
          >
            <div className="max-w-md w-full rounded border border-red-800 bg-[#0b101b] p-6 space-y-4 text-center">
              <AlertTriangle
                className="h-8 w-8 text-red-400 mx-auto"
                aria-hidden="true"
              />
              <h2 className="font-display text-xl font-bold text-slate-50">
                Erro ao iniciar a escola
              </h2>
              <p className="text-sm text-red-200">{activeError}</p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <HorrorButton
                  variant="primary"
                  onClick={onRetryBoot}
                  className="flex-1 justify-center"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Tentar novamente</span>
                </HorrorButton>
                <HorrorButton
                  variant="secondary"
                  onClick={onExitToMenu}
                  className="flex-1 justify-center"
                >
                  <Home className="h-4 w-4" aria-hidden="true" />
                  <span>Menu principal</span>
                </HorrorButton>
              </div>
            </div>
          </div>
        )}

        {/* Menu de Pausa (Esc) */}
        {isManualPaused && !activeError && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pause-dialog-title"
            className="absolute inset-0 z-20 flex items-center justify-center bg-[#05070b]/80 backdrop-blur-xs p-6"
          >
            <div className="w-full max-w-sm rounded border border-slate-800 bg-[#080c14] p-7 shadow-2xl space-y-5 text-center">
              <div className="space-y-1">
                <h2
                  id="pause-dialog-title"
                  className="font-display text-2xl font-bold text-slate-50"
                >
                  Jogo Pausado
                </h2>
                <p className="text-xs text-slate-400">
                  Personagem ativo: {character.name} · Tempo:{' '}
                  {formatElapsedClock(hud?.elapsedTimeMs ?? 0)}
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <HorrorButton
                  variant="primary"
                  onClick={handleResumeManualPause}
                  className="w-full"
                >
                  <span className="flex items-center gap-2.5">
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>Continuar</span>
                  </span>
                </HorrorButton>

                <HorrorButton
                  variant="secondary"
                  onClick={handleRestart}
                  className="w-full"
                >
                  <span className="flex items-center gap-2.5">
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Reiniciar</span>
                  </span>
                </HorrorButton>

                <HorrorButton
                  variant="ghost"
                  onClick={onExitToMenu}
                  className="w-full"
                >
                  <span className="flex items-center gap-2.5">
                    <Home className="h-4 w-4" aria-hidden="true" />
                    <span>Menu principal</span>
                  </span>
                </HorrorButton>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
