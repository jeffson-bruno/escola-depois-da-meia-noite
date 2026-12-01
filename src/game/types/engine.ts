import type { CharacterId } from './app';
import type { GameSettings } from './persistence';
import type {
  GameOverSummary,
  VictorySummary,
  VigiaWorldQuerySnapshot,
} from './survival';

export interface EngineValidationReport {
  status: 'idle' | 'booting' | 'ready' | 'error';
  rendererType: string;
  phaserVersion: string;
  loadedAssets: number;
  totalAssets: number;
  failedAssets: Array<{ key: string; url: string }>;
  errorMessage: string | null;
}

export interface GameSessionConfig {
  characterId: CharacterId;
  settings: GameSettings;
}

export interface GameSessionCallbacks {
  onVictory?: (summary: VictorySummary) => void;
  onGameOver?: (summary: GameOverSummary) => void;
}

export interface GameSessionController {
  startPlaying: () => void;
  pause: () => void;
  resume: () => void;
  restart: () => void;
  openInventoryModal: () => void;
  closeInventoryModal: () => void;
  closeNoteModal: () => void;
  useBatteryPack: () => void;
  toggleFlashlight: () => void;
  getVigiaQuerySnapshot: () => VigiaWorldQuerySnapshot | null;
}



