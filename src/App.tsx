import { useCallback, useState } from 'react';
import { DarkLiquidTransition } from './components/transitions/DarkLiquidTransition';
import type { AppScreen, CharacterId } from './game/types/app';
import type { GameOverSummary, VictorySummary } from './game/types/survival';
import { useFullscreen } from './hooks/useFullscreen';
import { useScreenTransition } from './hooks/useScreenTransition';
import { useSettings } from './hooks/useSettings';
import { CharacterSelectionScreen } from './screens/CharacterSelection/CharacterSelectionScreen';
import { CreditsScreen } from './screens/Credits/CreditsScreen';
import { GameOverScreen } from './screens/GameOver/GameOverScreen';
import { GameScreen } from './screens/GameScreen/GameScreen';
import { InstructionsScreen } from './screens/Instructions/InstructionsScreen';
import { IntroductionScreen } from './screens/Introduction/IntroductionScreen';
import { MainMenuScreen } from './screens/MainMenu/MainMenuScreen';
import { SettingsScreen } from './screens/Settings/SettingsScreen';
import { VictoryScreen } from './screens/Victory/VictoryScreen';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('main-menu');
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>('lucas');
  const [sessionKey, setSessionKey] = useState(1);
  const [gameRevealed, setGameRevealed] = useState(false);
  const [bootTimeoutError, setBootTimeoutError] = useState<string | null>(null);
  const [victorySummary, setVictorySummary] = useState<VictorySummary | null>(null);
  const [gameOverSummary, setGameOverSummary] = useState<GameOverSummary | null>(null);

  const { settings, updateSettings, restoreDefaults } = useSettings();
  const {
    phase: transitionPhase,
    isTransitioning,
    reducedMotion,
    label: transitionLabel,
    triggerTransition,
    markGameReady,
    cancelTransition,
  } = useScreenTransition();

  const handleFullscreenSync = useCallback(
    (active: boolean) => {
      updateSettings({ fullscreen: active });
    },
    [updateSettings]
  );

  const { isFullscreen, fullscreenError, toggleFullscreen } = useFullscreen(
    settings.fullscreen,
    handleFullscreenSync
  );

  const goHome = useCallback(() => {
    cancelTransition();
    setBootTimeoutError(null);
    setGameRevealed(false);
    setVictorySummary(null);
    setGameOverSummary(null);
    setScreen('main-menu');
  }, [cancelTransition]);

  const handleMenuNavigate = useCallback(
    (target: AppScreen) => {
      if (isTransitioning) return;
      if (target === 'character-selection') {
        triggerTransition({
          label: 'Preparando a noite...',
          awaitReadySignal: false,
          onCovered: () => setScreen('character-selection'),
        });
        return;
      }
      setScreen(target);
    },
    [isTransitioning, triggerTransition]
  );

  const startGameWithTransition = useCallback(() => {
    if (isTransitioning) return;
    setBootTimeoutError(null);
    setGameRevealed(false);
    setVictorySummary(null);
    setGameOverSummary(null);

    triggerTransition({
      label: 'Carregando escola...',
      awaitReadySignal: true,
      onCovered: () => {
        setSessionKey((prev) => prev + 1);
        setScreen('game');
      },
      onBeforeOpen: () => {
        setGameRevealed(true);
      },
      onTimeout: () => {
        setBootTimeoutError(
          'Tempo limite excedido ao carregar a escola. Tente novamente ou retorne ao menu principal.'
        );
        setGameRevealed(true);
      },
    });
  }, [isTransitioning, triggerTransition]);

  const handleVictory = useCallback(
    (summary: VictorySummary) => {
      setVictorySummary(summary);
      triggerTransition({
        label: 'Portão aberto...',
        awaitReadySignal: false,
        onCovered: () => {
          setGameRevealed(false);
          setScreen('victory');
        },
      });
    },
    [triggerTransition]
  );

  const handleGameOver = useCallback(
    (summary: GameOverSummary) => {
      setGameOverSummary(summary);
      triggerTransition({
        label: 'Você foi capturado...',
        awaitReadySignal: false,
        onCovered: () => {
          setGameRevealed(false);
          setScreen('game-over');
        },
      });
    },
    [triggerTransition]
  );

  const handleExitFromGameToMenu = useCallback(() => {
    if (isTransitioning) return;
    triggerTransition({
      label: 'Retornando ao menu...',
      awaitReadySignal: false,
      onCovered: () => {
        setBootTimeoutError(null);
        setGameRevealed(false);
        setVictorySummary(null);
        setGameOverSummary(null);
        setScreen('main-menu');
      },
    });
  }, [isTransitioning, triggerTransition]);

  const renderScreen = () => {
    switch (screen) {
      case 'character-selection':
        return (
          <CharacterSelectionScreen
            selectedCharacter={selectedCharacter}
            onSelectCharacter={setSelectedCharacter}
            onConfirm={() => {
              if (!isTransitioning) setScreen('introduction');
            }}
            onBack={() => {
              if (!isTransitioning) setScreen('main-menu');
            }}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
          />
        );
      case 'introduction':
        return (
          <IntroductionScreen
            characterId={selectedCharacter}
            onContinue={startGameWithTransition}
            onBack={() => {
              if (!isTransitioning) setScreen('character-selection');
            }}
          />
        );
      case 'game':
        return (
          <GameScreen
            key={`${selectedCharacter}-${sessionKey}`}
            characterId={selectedCharacter}
            sessionKey={sessionKey}
            revealed={gameRevealed}
            externalError={bootTimeoutError}
            onSceneReady={markGameReady}
            onRetryBoot={startGameWithTransition}
            onVictory={handleVictory}
            onGameOver={handleGameOver}
            onExitToMenu={handleExitFromGameToMenu}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
          />
        );
      case 'victory':
        return (
          <VictoryScreen
            summary={
              victorySummary ?? {
                characterId: selectedCharacter,
                completionTimeMs: 0,
                completedObjectives: 8,
                totalObjectives: 8,
                powerRestored: true,
              }
            }
            onPlayAgain={startGameWithTransition}
            onMainMenu={handleExitFromGameToMenu}
          />
        );
      case 'game-over':
        return (
          <GameOverScreen
            summary={
              gameOverSummary ?? {
                characterId: selectedCharacter,
                elapsedTimeMs: 0,
                completedObjectives: 0,
                totalObjectives: 8,
                aggressionLevel: 1,
                captureReason: 'O Vigia capturou você nos corredores da escola.',
              }
            }
            onRetry={startGameWithTransition}
            onMainMenu={handleExitFromGameToMenu}
          />
        );
      case 'instructions':
        return (
          <InstructionsScreen
            onBack={goHome}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
          />
        );
      case 'settings':
        return (
          <SettingsScreen
            settings={settings}
            onUpdateSettings={updateSettings}
            onRestoreDefaults={restoreDefaults}
            isFullscreen={isFullscreen}
            fullscreenError={fullscreenError}
            onToggleFullscreen={() => void toggleFullscreen()}
            onBack={goHome}
          />
        );
      case 'credits':
        return (
          <CreditsScreen
            onBack={goHome}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
          />
        );
      case 'main-menu':
      default:
        return (
          <MainMenuScreen
            onNavigate={handleMenuNavigate}
            isFullscreen={isFullscreen}
            onToggleFullscreen={() => void toggleFullscreen()}
            disabled={isTransitioning}
          />
        );
    }
  };

  return (
    <>
      {renderScreen()}
      <DarkLiquidTransition
        phase={transitionPhase}
        reducedMotion={reducedMotion}
        label={transitionLabel}
      />
    </>
  );
}
