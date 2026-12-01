import {
  ELECTRICAL_PANEL_CONFIG,
  EXIT_ZONE_CONFIG,
  HIDING_SPOT_CONFIG,
} from '../../config/hidingSpotConfig';
import { ITEM_CATALOG, NOTE_CATALOG } from '../../config/itemCatalog';
import { ITEM_SPAWN_CONFIG } from '../../config/itemSpawnConfig';
import { SCHOOL_WORLD_CONFIG } from '../../config/worldConfig';
import type { MovementState } from '../../config/characterCatalog';
import { GAME_BALANCE } from '../../config/gameBalance';
import { VIGIA_ELECTRICAL_STIMULUS_TARGET } from '../../config/vigiaConfig';
import type { DoorModel } from '../../entities/doorModel';
import type { CharacterId } from '../../types/app';
import type { Segment2D } from '../../types/collision';
import type { InteractionPromptState } from '../../types/interaction';
import type { RectBounds } from '../../types/map';
import type { WorldPoint } from '../../types/navigation';
import type {
  ActiveNoteModal,
  GameHudSnapshot,
  GameOverSummary,
  GamePhase,
  GameplayEvent,
  GameplayEventType,
  ItemSpawnDefinition,
  VictorySummary,
  VigiaWorldQuerySnapshot,
} from '../../types/survival';
import type { SoundStimulus, SoundStimulusKind } from '../vigia/vigiaTypes';
import { rectsOverlap } from '../collision/collisionGeometry';
import { FlashlightSystem } from '../flashlight/FlashlightSystem';
import {
  HidingSystem,
  type ExitPositionValidator,
} from '../hiding/HidingSystem';
import {
  buildHidingSpotPromptState,
  buildPrimaryPromptState,
  selectPrimaryInteractable,
} from '../interaction/interactionLogic';
import { InventorySystem } from '../inventory/InventorySystem';
import { ObjectiveSystem } from '../objectives/ObjectiveSystem';
import { PowerSystem } from '../power/PowerSystem';
import { StaminaSystem } from '../stamina/StaminaSystem';

export type PauseReason = 'manual' | 'inventory' | 'note' | 'transition';

export interface GameSessionManagerOptions {
  characterId: CharacterId;
  doors: readonly DoorModel[];
  wallLineOfSightSegments: readonly Segment2D[];
  getVisionBlockingSegments?: () => Segment2D[];
  itemSpawns?: readonly ItemSpawnDefinition[];
  onGameplayEvent?: (event: GameplayEvent) => void;
  onVictory?: (summary: VictorySummary) => void;
  onGameOver?: (summary: GameOverSummary) => void;
  startImmediately?: boolean;
}

/**
 * Fonte autoritativa de estado e regras de sobrevivência da partida.
 * Coordena inventário, coleta, lanterna, bateria, stamina, energia,
 * portas, objetivos, esconderijos, cronômetro e condição de vitória/derrota.
 */
export class GameSessionManager {
  public readonly characterId: CharacterId;
  public readonly inventory = new InventorySystem();
  public readonly stamina = new StaminaSystem();
  public readonly flashlight = new FlashlightSystem();
  public readonly power = new PowerSystem();
  public readonly objectives = new ObjectiveSystem();
  public readonly hiding = new HidingSystem(HIDING_SPOT_CONFIG);

  private readonly doors: readonly DoorModel[];
  private readonly doorsById: Map<string, DoorModel>;
  private readonly wallSegments: readonly Segment2D[];
  private readonly getVisionBlockingSegmentsFn?: () => Segment2D[];
  private readonly itemSpawns: readonly ItemSpawnDefinition[];
  private readonly collectedSpawnIds = new Set<string>();
  private readonly pauseReasons = new Set<PauseReason>();
  private readonly gameplayEvents: GameplayEvent[] = [];
  private readonly onGameplayEvent?: (event: GameplayEvent) => void;
  private readonly onVictory?: (summary: VictorySummary) => void;
  private readonly onGameOver?: (summary: GameOverSummary) => void;

  private phase: GamePhase;
  private elapsedTimeMs = 0;
  private terminalEmitted = false;
  private activeNote: ActiveNoteModal | null = null;
  private statusMessage: string | null = null;
  private statusMessageExpiresAt = 0;
  private activeFeedback: { targetId: string; text: string; expiresAt: number } | null = null;
  private lastPrompt: InteractionPromptState | null = null;

  private pendingSoundStimuli: SoundStimulus[] = [];
  private nextSoundStimulusId = 1;
  private walkNoiseTimerMs = 0;
  private runNoiseTimerMs = 0;
  private flashlightBeamOrigin: WorldPoint = {
    x: SCHOOL_WORLD_CONFIG.spawn.x,
    y: SCHOOL_WORLD_CONFIG.spawn.y,
  };

  private playerPosition: WorldPoint = {
    x: SCHOOL_WORLD_CONFIG.spawn.x,
    y: SCHOOL_WORLD_CONFIG.spawn.y,
  };
  private playerBody: RectBounds = {
    x: SCHOOL_WORLD_CONFIG.spawn.x - 8,
    y: SCHOOL_WORLD_CONFIG.spawn.y,
    width: 16,
    height: 10,
  };
  private movementState: MovementState = 'IDLE';

  constructor(options: GameSessionManagerOptions) {
    this.characterId = options.characterId;
    this.doors = options.doors;
    this.doorsById = new Map(options.doors.map((d) => [d.id, d]));
    this.wallSegments = options.wallLineOfSightSegments;
    this.getVisionBlockingSegmentsFn = options.getVisionBlockingSegments;
    this.itemSpawns = options.itemSpawns ?? ITEM_SPAWN_CONFIG;
    this.onGameplayEvent = options.onGameplayEvent;
    this.onVictory = options.onVictory;
    this.onGameOver = options.onGameOver;
    this.phase = options.startImmediately ? 'PLAYING' : 'INITIALIZING';
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public isSimulationPaused(): boolean {
    return this.phase !== 'PLAYING' || this.pauseReasons.size > 0;
  }

  public markReady(): void {
    if (this.phase === 'INITIALIZING') {
      this.phase = this.pauseReasons.size > 0 ? 'PAUSED' : 'PLAYING';
    }
  }

  public addPauseReason(reason: PauseReason): boolean {
    if (this.phase === 'VICTORY' || this.phase === 'GAME_OVER') {
      return false;
    }
    this.pauseReasons.add(reason);
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
    }
    return true;
  }

  public removePauseReason(reason: PauseReason): boolean {
    const existed = this.pauseReasons.delete(reason);
    if (
      this.phase === 'PAUSED' &&
      this.pauseReasons.size === 0
    ) {
      this.phase = 'PLAYING';
    }
    return existed;
  }

  public hasPauseReason(reason: PauseReason): boolean {
    return this.pauseReasons.has(reason);
  }

  public isSpawnCollected(spawnId: string): boolean {
    return this.collectedSpawnIds.has(spawnId);
  }

  public getAvailableItemSpawns(): ItemSpawnDefinition[] {
    return this.itemSpawns.filter(
      (spawn) => !this.collectedSpawnIds.has(spawn.spawnId)
    );
  }

  public getGameplayEvents(): readonly GameplayEvent[] {
    return this.gameplayEvents;
  }

  public setStatusMessage(text: string, durationMs = 3000): void {
    this.statusMessage = text;
    this.statusMessageExpiresAt = this.elapsedTimeMs + durationMs;
  }

  public step(input: {
    deltaMs: number;
    playerPosition: WorldPoint;
    playerBody: RectBounds;
    movementState: MovementState;
    wantsToRun: boolean;
    isMoving: boolean;
  }): {
    prompt: InteractionPromptState | null;
    victoryAchievedNow: boolean;
  } {
    this.playerPosition = { ...input.playerPosition };
    this.playerBody = { ...input.playerBody };
    this.movementState = input.movementState;

    if (this.isSimulationPaused()) {
      return {
        prompt: this.lastPrompt,
        victoryAchievedNow: false,
      };
    }

    const safeDeltaMs = Math.max(0, Math.min(100, input.deltaMs));
    this.elapsedTimeMs += safeDeltaMs;

    if (this.statusMessage && this.elapsedTimeMs >= this.statusMessageExpiresAt) {
      this.statusMessage = null;
    }

    // Stamina
    const staminaRes = this.stamina.update({
      wantsToRun: input.wantsToRun,
      isMoving: input.isMoving,
      isHidden: this.hiding.isHidden(),
      isPaused: false,
      deltaMs: safeDeltaMs,
    });
    if (staminaRes.startedSprinting) {
      this.emitEvent('PLAYER_STARTED_SPRINT', {
        x: Math.round(this.playerPosition.x),
        y: Math.round(this.playerPosition.y),
      });
      if (input.isMoving && !this.hiding.isHidden()) {
        this.pushSoundStimulus(
          'run',
          this.getPlayerBodyCenter(),
          GAME_BALANCE.vigia.audio.runRangePx,
          'Passos apressados (corrida)'
        );
        this.runNoiseTimerMs = 0;
      }
    } else if (staminaRes.stoppedSprinting) {
      this.emitEvent('PLAYER_STOPPED_SPRINT', {
        x: Math.round(this.playerPosition.x),
        y: Math.round(this.playerPosition.y),
      });
      this.runNoiseTimerMs = 0;
    }

    // Estímulos auditivos discretos de movimento (nunca emitidos a cada frame)
    if (input.isMoving && !this.hiding.isHidden()) {
      const center = this.getPlayerBodyCenter();
      if (this.stamina.getState().isSprinting) {
        this.walkNoiseTimerMs = 0;
        this.runNoiseTimerMs += safeDeltaMs;
        if (this.runNoiseTimerMs >= GAME_BALANCE.vigia.audio.runNoiseIntervalMs) {
          this.runNoiseTimerMs -= GAME_BALANCE.vigia.audio.runNoiseIntervalMs;
          this.pushSoundStimulus(
            'run',
            center,
            GAME_BALANCE.vigia.audio.runRangePx,
            'Passos apressados (corrida)'
          );
        }
      } else {
        this.runNoiseTimerMs = 0;
        this.walkNoiseTimerMs += safeDeltaMs;
        if (this.walkNoiseTimerMs >= GAME_BALANCE.vigia.audio.walkNoiseIntervalMs) {
          this.walkNoiseTimerMs -= GAME_BALANCE.vigia.audio.walkNoiseIntervalMs;
          this.pushSoundStimulus(
            'walk',
            center,
            GAME_BALANCE.vigia.audio.walkRangePx,
            'Passos próximos (caminhada)'
          );
        }
      }
    } else {
      this.walkNoiseTimerMs = 0;
      this.runNoiseTimerMs = 0;
    }

    // Bateria da lanterna
    const batteryRes = this.flashlight.update(safeDeltaMs, false);
    if (batteryRes.depletedNow) {
      this.setStatusMessage(
        'A bateria da lanterna acabou! Pressione [R] se tiver pilhas.',
        3500
      );
    }

    // Prompt contextual
    const prompt = this.evaluatePrompt();
    this.lastPrompt = prompt;

    // Condição de vitória (travessia da região de saída além do portão aberto)
    const victoryNow = this.checkAndTriggerVictory(this.playerBody);

    return {
      prompt,
      victoryAchievedNow: victoryNow,
    };
  }

  public evaluatePrompt(): InteractionPromptState | null {
    if (this.hiding.isHidden()) {
      const spot = this.hiding
        .getSpots()
        .find((s) => s.id === this.hiding.getState().hidingSpotId);
      if (spot) {
        return buildHidingSpotPromptState(spot, 0, true, null);
      }
      return null;
    }

    const available = this.getAvailableItemSpawns();
    const primary = selectPrimaryInteractable(
      this.playerBody,
      this.doors,
      available,
      ELECTRICAL_PANEL_CONFIG,
      this.wallSegments
    );

    if (
      this.activeFeedback &&
      this.elapsedTimeMs >= this.activeFeedback.expiresAt
    ) {
      this.activeFeedback = null;
    }

    if (primary) {
      const targetId =
        primary.kind === 'door'
          ? primary.model.id
          : primary.kind === 'item'
            ? primary.spawn.spawnId
            : primary.panel.id;

      const feedbackText =
        this.activeFeedback && this.activeFeedback.targetId === targetId
          ? this.activeFeedback.text
          : null;

      return buildPrimaryPromptState(
        primary,
        this.power.getState(),
        feedbackText
      );
    }

    const nearestSpot = this.hiding.findNearestSpot(this.playerBody);
    if (nearestSpot) {
      const feedbackText =
        this.activeFeedback &&
        this.activeFeedback.targetId === nearestSpot.spot.id
          ? this.activeFeedback.text
          : null;
      return buildHidingSpotPromptState(
        nearestSpot.spot,
        nearestSpot.distance,
        false,
        feedbackText
      );
    }

    return null;
  }

  public interactPrimary(playerBody: RectBounds = this.playerBody): {
    handled: boolean;
    message: string | null;
    doorChanged?: DoorModel;
    collectedSpawnId?: string;
    powerRestoredNow?: boolean;
    openedNote?: ActiveNoteModal | null;
  } {
    if (this.isSimulationPaused() || this.hiding.isHidden()) {
      return { handled: false, message: null };
    }

    const candidate = selectPrimaryInteractable(
      playerBody,
      this.doors,
      this.getAvailableItemSpawns(),
      ELECTRICAL_PANEL_CONFIG,
      this.wallSegments
    );

    if (!candidate) {
      return { handled: false, message: null };
    }

    this.emitEvent('PLAYER_INTERACTED', { kind: candidate.kind });

    if (candidate.kind === 'item') {
      return this.collectSpawn(candidate.spawn);
    }

    if (candidate.kind === 'electrical-panel') {
      return this.interactElectricalPanel();
    }

    return this.interactDoor(candidate.model, playerBody);
  }

  public toggleFlashlight(): {
    changed: boolean;
    enabled: boolean;
    message?: string;
  } {
    if (this.isSimulationPaused()) {
      return {
        changed: false,
        enabled: this.flashlight.isEnabled(),
      };
    }

    const res = this.flashlight.toggle(this.hiding.isHidden());
    if (!res.changed && res.message) {
      this.setStatusMessage(res.message, 2600);
    }
    return {
      changed: res.changed,
      enabled: res.enabled,
      message: res.message,
    };
  }

  public useBatteryPack(): {
    recharged: boolean;
    message: string;
  } {
    if (this.isSimulationPaused()) {
      return {
        recharged: false,
        message: 'Jogo pausado.',
      };
    }

    const availablePacks = this.inventory.getQuantity('battery');
    const res = this.flashlight.recharge(availablePacks);
    if (res.recharged) {
      this.inventory.consumeItem('battery', 1);
      this.emitEvent('ITEM_CONSUMED', {
        itemId: 'battery',
        remaining: this.inventory.getQuantity('battery'),
      });
    }
    this.setStatusMessage(res.message, 2600);
    return {
      recharged: res.recharged,
      message: res.message,
    };
  }

  public toggleHiding(
    playerBody: RectBounds = this.playerBody,
    validateExit?: ExitPositionValidator
  ): {
    changed: boolean;
    isHidden: boolean;
    teleportTo?: WorldPoint;
    message: string;
  } {
    if (this.isSimulationPaused()) {
      return {
        changed: false,
        isHidden: this.hiding.isHidden(),
        message: 'Jogo pausado.',
      };
    }

    if (this.hiding.isHidden()) {
      const exitRes = this.hiding.exitCurrent(validateExit);
      if (!exitRes.exited || exitRes.exitX === null || exitRes.exitY === null) {
        this.setStatusMessage(exitRes.message, 2800);
        return {
          changed: false,
          isHidden: true,
          message: exitRes.message,
        };
      }

      this.emitEvent('PLAYER_EXITED_HIDING_SPOT', {
        spotId: exitRes.spot?.id,
      });
      this.setStatusMessage(exitRes.message, 2200);
      return {
        changed: true,
        isHidden: false,
        teleportTo: { x: exitRes.exitX, y: exitRes.exitY },
        message: exitRes.message,
      };
    }

    const enterRes = this.hiding.enterNearest(playerBody);
    if (!enterRes.entered || !enterRes.spot) {
      this.setStatusMessage(enterRes.message, 2400);
      return {
        changed: false,
        isHidden: false,
        message: enterRes.message,
      };
    }

    this.flashlight.forceTurnOff();
    this.emitEvent('PLAYER_ENTERED_HIDING_SPOT', {
      spotId: enterRes.spot.id,
      roomId: enterRes.spot.roomId,
    });
    this.setStatusMessage(enterRes.message, 3200);
    return {
      changed: true,
      isHidden: true,
      teleportTo: { x: enterRes.spot.x, y: enterRes.spot.y },
      message: enterRes.message,
    };
  }

  public openNote(noteId: string): ActiveNoteModal | null {
    const note = NOTE_CATALOG[noteId];
    if (!note) {
      return null;
    }
    this.activeNote = {
      noteId: note.id,
      title: note.title,
      lines: note.lines,
    };
    this.addPauseReason('note');
    return this.activeNote;
  }

  public closeNote(): boolean {
    if (!this.activeNote) {
      return false;
    }
    this.activeNote = null;
    this.removePauseReason('note');
    return true;
  }

  public getHudSnapshot(): GameHudSnapshot {
    return {
      phase: this.phase,
      characterId: this.characterId,
      elapsedTimeMs: Math.round(this.elapsedTimeMs),
      stamina: this.stamina.getState(),
      flashlight: this.flashlight.getState(),
      powerState: this.power.getState(),
      inventory: this.inventory.getSnapshot(),
      objectives: this.objectives.getSnapshot(),
      hiding: this.hiding.getState(),
      interactionPrompt: this.lastPrompt,
      statusMessage: this.statusMessage,
      activeNote: this.activeNote,
    };
  }

  public setFlashlightBeamOrigin(origin: WorldPoint): void {
    this.flashlightBeamOrigin = { ...origin };
  }

  public consumeSoundStimuli(): SoundStimulus[] {
    if (this.pendingSoundStimuli.length === 0) {
      return [];
    }
    const drained = this.pendingSoundStimuli;
    this.pendingSoundStimuli = [];
    return drained;
  }

  public getVigiaQuerySnapshot(): VigiaWorldQuerySnapshot {
    return {
      phase: this.phase,
      playerPosition: { ...this.playerPosition },
      playerBody: { ...this.playerBody },
      movementState: this.movementState,
      isSprinting: this.stamina.getState().isSprinting,
      hiding: this.hiding.getState(),
      flashlight: this.flashlight.getState(),
      flashlightBeamOrigin: { ...this.flashlightBeamOrigin },
      powerState: this.power.getState(),
      completedObjectiveIds: this.objectives.getCompletedIds(),
      doors: this.doors.map((d) => ({
        id: d.id,
        state: d.getState(),
        bounds: d.getBounds(),
      })),
      visionBlockingSegments: this.getVisionBlockingSegmentsFn
        ? this.getVisionBlockingSegmentsFn()
        : [...this.wallSegments],
    };
  }

  public triggerCapture(
    aggressionLevel: 1 | 2 | 3,
    captureReason = 'O Vigia capturou você nos corredores da escola.'
  ): boolean {
    if (
      this.terminalEmitted ||
      this.phase !== 'PLAYING' ||
      this.pauseReasons.size > 0
    ) {
      return false;
    }

    this.terminalEmitted = true;
    this.phase = 'GAME_OVER';
    this.flashlight.forceTurnOff();
    this.pendingSoundStimuli.length = 0;

    this.emitEvent('PLAYER_CAPTURED', {
      characterId: this.characterId,
      aggressionLevel,
      reason: captureReason,
      elapsedTimeMs: Math.round(this.elapsedTimeMs),
    });
    this.emitEvent('GAME_OVER', {
      characterId: this.characterId,
      aggressionLevel,
      elapsedTimeMs: Math.round(this.elapsedTimeMs),
    });

    const snapshot = this.objectives.getSnapshot();
    this.onGameOver?.({
      characterId: this.characterId,
      elapsedTimeMs: Math.round(this.elapsedTimeMs),
      completedObjectives: snapshot.completedCount,
      totalObjectives: snapshot.totalCount,
      aggressionLevel,
      captureReason,
    });

    return true;
  }

  public reset(startImmediately = true): void {
    this.inventory.reset();
    this.stamina.reset();
    this.flashlight.reset();
    this.power.reset();
    this.objectives.reset();
    this.hiding.reset();
    this.collectedSpawnIds.clear();
    this.pauseReasons.clear();
    this.gameplayEvents.length = 0;
    this.pendingSoundStimuli = [];
    this.nextSoundStimulusId = 1;
    this.walkNoiseTimerMs = 0;
    this.runNoiseTimerMs = 0;
    this.elapsedTimeMs = 0;
    this.terminalEmitted = false;
    this.activeNote = null;
    this.statusMessage = null;
    this.statusMessageExpiresAt = 0;
    this.activeFeedback = null;
    this.lastPrompt = null;
    this.flashlightBeamOrigin = {
      x: SCHOOL_WORLD_CONFIG.spawn.x,
      y: SCHOOL_WORLD_CONFIG.spawn.y,
    };
    this.playerPosition = {
      x: SCHOOL_WORLD_CONFIG.spawn.x,
      y: SCHOOL_WORLD_CONFIG.spawn.y,
    };
    this.playerBody = {
      x: SCHOOL_WORLD_CONFIG.spawn.x - 8,
      y: SCHOOL_WORLD_CONFIG.spawn.y,
      width: 16,
      height: 10,
    };
    this.movementState = 'IDLE';
    this.phase = startImmediately ? 'PLAYING' : 'INITIALIZING';
  }

  private collectSpawn(spawn: ItemSpawnDefinition): {
    handled: boolean;
    message: string | null;
    collectedSpawnId?: string;
    openedNote?: ActiveNoteModal | null;
  } {
    if (this.collectedSpawnIds.has(spawn.spawnId)) {
      return { handled: false, message: null };
    }

    const addRes = this.inventory.addItem(spawn.itemId, spawn.noteId);
    if (!addRes.added) {
      return { handled: false, message: null };
    }

    this.collectedSpawnIds.add(spawn.spawnId);
    if (spawn.itemId === 'flashlight') {
      this.flashlight.collect();
    }

    this.emitEvent('ITEM_COLLECTED', {
      itemId: spawn.itemId,
      spawnId: spawn.spawnId,
      roomId: spawn.roomId,
    });

    const newlyCompleted = this.objectives.applyTrigger({
      type: 'ITEM_COLLECTED',
      itemId: spawn.itemId,
    });
    for (const objectiveId of newlyCompleted) {
      this.emitEvent('OBJECTIVE_COMPLETED', { objectiveId });
    }

    const catalogEntry = ITEM_CATALOG[spawn.itemId];
    const message =
      spawn.itemId === 'flashlight'
        ? 'Lanterna coletada! Pressione [F] para ligar.'
        : spawn.itemId === 'battery'
          ? 'Pilha coletada. Pressione [R] para recarregar quando precisar.'
          : `${catalogEntry.name} coletado(a).`;

    this.setStatusMessage(message, 3200);

    let openedNote: ActiveNoteModal | null = null;
    if (spawn.itemId === 'note' && spawn.noteId) {
      openedNote = this.openNote(spawn.noteId);
    }

    return {
      handled: true,
      message,
      collectedSpawnId: spawn.spawnId,
      openedNote,
    };
  }

  private interactElectricalPanel(): {
    handled: boolean;
    message: string | null;
    powerRestoredNow?: boolean;
  } {
    const hasFuse = this.inventory.hasItem('fuse');
    const result = this.power.tryRestore(hasFuse);

    if (!result.restoredNow) {
      this.activeFeedback = {
        targetId: ELECTRICAL_PANEL_CONFIG.id,
        text: result.message,
        expiresAt: this.elapsedTimeMs + 2800,
      };
      this.setStatusMessage(result.message, 2800);
      return { handled: true, message: result.message, powerRestoredNow: false };
    }

    this.inventory.consumeItem('fuse', 1);
    this.emitEvent('ITEM_CONSUMED', { itemId: 'fuse', remaining: 0 });
    this.emitEvent('POWER_RESTORED', { roomId: 'electrical-room' });
    this.pushSoundStimulus(
      'power',
      VIGIA_ELECTRICAL_STIMULUS_TARGET,
      Number.POSITIVE_INFINITY,
      'Energia restaurada no quadro elétrico',
      true
    );

    const completed = this.objectives.applyTrigger({ type: 'POWER_RESTORED' });
    for (const objectiveId of completed) {
      this.emitEvent('OBJECTIVE_COMPLETED', { objectiveId });
    }

    this.activeFeedback = null;
    this.setStatusMessage(
      'Energia restabelecida! Agora você pode destrancar o portão com a chave.',
      4000
    );
    return {
      handled: true,
      message: result.message,
      powerRestoredNow: true,
    };
  }

  private interactDoor(
    door: DoorModel,
    playerBody: RectBounds
  ): {
    handled: boolean;
    message: string | null;
    doorChanged?: DoorModel;
  } {
    let canUnlock = false;
    let customLockedMessage: string | undefined;

    if (door.getState() === 'LOCKED') {
      if (door.id === 'main-gate') {
        const hasGateKey = this.inventory.hasItem('gate_key');
        const powerRestored = this.power.isRestored();
        const canUnlockGate = hasGateKey && powerRestored;
        canUnlock = canUnlockGate;

        if (!canUnlockGate) {
          if (hasGateKey && !powerRestored) {
            customLockedMessage =
              'Você encontrou a chave, mas o mecanismo do portão está sem energia. Restabeleça a eletricidade.';
          } else if (!hasGateKey && powerRestored) {
            customLockedMessage =
              'O portão continua trancado. Você precisa encontrar a chave.';
          } else {
            customLockedMessage = 'O portão principal está trancado.';
          }
        }
      } else if (door.definition.requiredItemId) {
        canUnlock = this.inventory.hasItem(door.definition.requiredItemId);
      }
    }

    const result = door.interact(playerBody, canUnlock, customLockedMessage);
    if (result.changed) {
      this.activeFeedback = null;

      if (result.unlocked) {
        this.emitEvent('DOOR_UNLOCKED', { doorId: door.id });
        if (door.id === 'main-gate') {
          this.emitEvent('GATE_UNLOCKED', { doorId: door.id });
        }
        const completed = this.objectives.applyTrigger({
          type: 'DOOR_UNLOCKED',
          doorId: door.id,
        });
        for (const objectiveId of completed) {
          this.emitEvent('OBJECTIVE_COMPLETED', { objectiveId });
        }
      } else if (result.state === 'OPEN') {
        this.emitEvent('DOOR_OPENED', { doorId: door.id });
      }

      const b = door.getBounds();
      this.pushSoundStimulus(
        'door',
        { x: b.x + b.width / 2, y: b.y + b.height / 2 },
        GAME_BALANCE.vigia.audio.doorRangePx,
        `Ruído na porta (${door.definition.name})`
      );

      if (result.message) {
        this.setStatusMessage(result.message, 3200);
      }

      return {
        handled: true,
        message: result.message,
        doorChanged: door,
      };
    }

    if (result.message) {
      this.activeFeedback = {
        targetId: door.id,
        text: result.message,
        expiresAt: this.elapsedTimeMs + 2800,
      };
      this.setStatusMessage(result.message, 2800);
    }

    return {
      handled: true,
      message: result.message,
    };
  }

  public checkAndTriggerVictory(playerBody: RectBounds): boolean {
    if (this.terminalEmitted || this.phase !== 'PLAYING' || this.hiding.isHidden()) {
      return false;
    }

    const mainGate = this.doorsById.get('main-gate');
    if (!mainGate) {
      return false;
    }

    const gateUnlocked = mainGate.isUnlocked();
    const gateOpen = mainGate.getState() === 'OPEN';
    const powerRestored = this.power.isRestored();
    const keyValidated =
      this.inventory.hasItem('gate_key') || mainGate.isUnlocked();
    const reachedExit = rectsOverlap(playerBody, EXIT_ZONE_CONFIG);

    if (!gateUnlocked || !gateOpen || !powerRestored || !keyValidated || !reachedExit) {
      return false;
    }

    this.terminalEmitted = true;
    this.phase = 'VICTORY';
    this.flashlight.forceTurnOff();
    this.pendingSoundStimuli.length = 0;

    const completed = this.objectives.applyTrigger({ type: 'EXIT_REACHED' });
    for (const objectiveId of completed) {
      this.emitEvent('OBJECTIVE_COMPLETED', { objectiveId });
    }
    this.emitEvent('EXIT_REACHED', { elapsedTimeMs: Math.round(this.elapsedTimeMs) });
    this.emitEvent('VICTORY_ACHIEVED', {
      characterId: this.characterId,
      elapsedTimeMs: Math.round(this.elapsedTimeMs),
    });

    const snapshot = this.objectives.getSnapshot();
    this.onVictory?.({
      characterId: this.characterId,
      completionTimeMs: Math.round(this.elapsedTimeMs),
      completedObjectives: snapshot.completedCount,
      totalObjectives: snapshot.totalCount,
      powerRestored: true,
    });

    return true;
  }

  private getPlayerBodyCenter(): WorldPoint {
    return {
      x: this.playerBody.x + this.playerBody.width / 2,
      y: this.playerBody.y + this.playerBody.height / 2,
    };
  }

  private pushSoundStimulus(
    kind: SoundStimulusKind,
    origin: WorldPoint,
    baseRangePx: number,
    label: string,
    isGlobal = false
  ): void {
    this.pendingSoundStimuli.push({
      id: this.nextSoundStimulusId++,
      kind,
      origin: { ...origin },
      baseRangePx,
      timestampMs: Math.round(this.elapsedTimeMs),
      isGlobal,
      label,
    });
  }

  private emitEvent(
    type: GameplayEventType,
    payload?: Record<string, unknown>
  ): void {
    const event: GameplayEvent = {
      type,
      timestampMs: Math.round(this.elapsedTimeMs),
      payload,
    };
    this.gameplayEvents.push(event);
    this.onGameplayEvent?.(event);
  }
}
