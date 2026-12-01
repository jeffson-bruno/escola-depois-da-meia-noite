import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { createPhaserGameConfig } from './config/phaserConfig';
import { PreloadScene } from './scenes/PreloadScene';
import { SchoolScene } from './scenes/SchoolScene';
import type { CharacterId } from './types/app';
import type { GameSessionController } from './types/engine';
import type { InteractionPromptState } from './types/interaction';
import type {
  GameHudSnapshot,
  GameOverSummary,
  VictorySummary,
} from './types/survival';

interface PhaserHostProps {
  characterId: CharacterId;
  startImmediately?: boolean;
  onSceneReady: () => void;
  onLoadError: (message: string) => void;
  onControllerReady: (controller: GameSessionController | null) => void;
  onInteractionPromptChange?: (prompt: InteractionPromptState | null) => void;
  onHudSnapshotChange?: (snapshot: GameHudSnapshot) => void;
  onVictory?: (summary: VictorySummary) => void;
  onGameOver?: (summary: GameOverSummary) => void;
}

/**
 * React–Phaser lifecycle bridge for active game sessions.
 * Ensures a single Phaser.Game instance per mount (StrictMode-safe)
 * and deterministic cleanup on unmount.
 */
export function PhaserHost({
  characterId,
  startImmediately = false,
  onSceneReady,
  onLoadError,
  onControllerReady,
  onInteractionPromptChange,
  onHudSnapshotChange,
  onVictory,
  onGameOver,
}: PhaserHostProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const readyRef = useRef(onSceneReady);
  const errorRef = useRef(onLoadError);
  const controllerRef = useRef(onControllerReady);
  const promptRef = useRef(onInteractionPromptChange);
  const hudRef = useRef(onHudSnapshotChange);
  const victoryRef = useRef(onVictory);
  const gameOverRef = useRef(onGameOver);

  useEffect(() => {
    readyRef.current = onSceneReady;
  }, [onSceneReady]);

  useEffect(() => {
    errorRef.current = onLoadError;
  }, [onLoadError]);

  useEffect(() => {
    controllerRef.current = onControllerReady;
  }, [onControllerReady]);

  useEffect(() => {
    promptRef.current = onInteractionPromptChange;
  }, [onInteractionPromptChange]);

  useEffect(() => {
    hudRef.current = onHudSnapshotChange;
  }, [onHudSnapshotChange]);

  useEffect(() => {
    victoryRef.current = onVictory;
  }, [onVictory]);

  useEffect(() => {
    gameOverRef.current = onGameOver;
  }, [onGameOver]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';

    let game: Phaser.Game | null = null;
    try {
      const preloadScene = new PreloadScene({
        characterId,
        startImmediately,
        onSceneReady: () => readyRef.current(),
        onLoadError: (msg) => errorRef.current(msg),
        onControllerReady: (ctrl) => controllerRef.current(ctrl),
        onInteractionPromptChange: (prompt) => promptRef.current?.(prompt),
        onHudSnapshotChange: (snapshot) => hudRef.current?.(snapshot),
        onVictory: (summary) => victoryRef.current?.(summary),
        onGameOver: (summary) => gameOverRef.current?.(summary),
      });
      const schoolScene = new SchoolScene();
      const config = createPhaserGameConfig(container, [
        preloadScene,
        schoolScene,
      ]);
      game = new Phaser.Game(config);
    } catch (err) {
      errorRef.current(
        err instanceof Error
          ? err.message
          : 'Erro ao inicializar o motor Phaser 3.'
      );
    }

    return () => {
      controllerRef.current(null);
      promptRef.current?.(null);
      if (game) {
        game.destroy(true);
        game = null;
      }
      container.innerHTML = '';
    };
  }, [characterId, startImmediately]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center bg-[#05070b]"
      aria-label="Área do jogo A Escola Depois da Meia-Noite"
    />
  );
}
