import Phaser from 'phaser';
import type { CollectibleItem } from '../../entities/CollectibleItem';
import type { Door } from '../../entities/Door';
import type { ElectricalPanel } from '../../entities/ElectricalPanel';
import type { HidingSpot } from '../../entities/HidingSpot';
import type { Player } from '../../entities/Player';
import type { InteractionPromptState } from '../../types/interaction';
import type { GameSessionManager } from '../session/GameSessionManager';

export interface InteractionSystemOptions {
  scene: Phaser.Scene;
  sessionManager: GameSessionManager;
  player: Player;
  doors: readonly Door[];
  collectibles: readonly CollectibleItem[];
  electricalPanel: ElectricalPanel;
  hidingSpots: readonly HidingSpot[];
  isExitPositionWalkable: (x: number, y: number) => boolean;
  onDoorStateChanged: (door: Door) => void;
  onPowerRestored: () => void;
  onImmediateSnapshotNeeded: () => void;
  onPromptChanged?: (prompt: InteractionPromptState | null) => void;
}

/**
 * Coordena teclas de ação em cena (E para interagir/coletar, H para esconderijos)
 * delegando todas as regras para o GameSessionManager e sincronizando as entidades Phaser.
 */
export class InteractionSystem {
  private readonly sessionManager: GameSessionManager;
  private readonly player: Player;
  private readonly doorsById: Map<string, Door>;
  private readonly collectiblesBySpawnId: Map<string, CollectibleItem>;
  private readonly electricalPanel: ElectricalPanel;
  private readonly hidingSpotsById: Map<string, HidingSpot>;
  private readonly isExitPositionWalkable: (x: number, y: number) => boolean;
  private readonly onDoorStateChanged: (door: Door) => void;
  private readonly onPowerRestored: () => void;
  private readonly onImmediateSnapshotNeeded: () => void;
  private readonly onPromptChanged?: (prompt: InteractionPromptState | null) => void;

  private readonly interactKey?: Phaser.Input.Keyboard.Key;
  private readonly hideKey?: Phaser.Input.Keyboard.Key;
  private lastSerializedPrompt = '';

  constructor(options: InteractionSystemOptions) {
    this.sessionManager = options.sessionManager;
    this.player = options.player;
    this.doorsById = new Map(options.doors.map((d) => [d.id, d]));
    this.collectiblesBySpawnId = new Map(
      options.collectibles.map((c) => [c.definition.spawnId, c])
    );
    this.electricalPanel = options.electricalPanel;
    this.hidingSpotsById = new Map(
      options.hidingSpots.map((h) => [h.definition.id, h])
    );
    this.isExitPositionWalkable = options.isExitPositionWalkable;
    this.onDoorStateChanged = options.onDoorStateChanged;
    this.onPowerRestored = options.onPowerRestored;
    this.onImmediateSnapshotNeeded = options.onImmediateSnapshotNeeded;
    this.onPromptChanged = options.onPromptChanged;

    if (options.scene.input.keyboard) {
      this.interactKey = options.scene.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.E
      );
      this.hideKey = options.scene.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.H
      );
    }
  }

  public handleFrameInput(prompt: InteractionPromptState | null): void {
    if (this.sessionManager.isSimulationPaused()) {
      this.emitPromptIfChanged(prompt);
      return;
    }

    if (this.hideKey && Phaser.Input.Keyboard.JustDown(this.hideKey)) {
      const hidingRes = this.sessionManager.toggleHiding(
        this.player.getBodyBounds(),
        this.isExitPositionWalkable
      );
      if (hidingRes.changed && hidingRes.teleportTo) {
        if (hidingRes.isHidden) {
          this.player.setHiddenVisual(true);
          const spotId = this.sessionManager.hiding.getState().hidingSpotId;
          for (const [id, entity] of this.hidingSpotsById.entries()) {
            entity.setOccupied(id === spotId);
          }
        } else {
          this.player.setPositionImmediate(
            hidingRes.teleportTo.x,
            hidingRes.teleportTo.y
          );
          this.player.setHiddenVisual(false);
          for (const entity of this.hidingSpotsById.values()) {
            entity.setOccupied(false);
          }
        }
      }
      this.onImmediateSnapshotNeeded();
    }

    if (this.interactKey && Phaser.Input.Keyboard.JustDown(this.interactKey)) {
      const res = this.sessionManager.interactPrimary(
        this.player.getBodyBounds()
      );
      if (res.handled) {
        if (res.collectedSpawnId) {
          this.collectiblesBySpawnId
            .get(res.collectedSpawnId)
            ?.setCollected(true);
        }
        if (res.doorChanged) {
          const doorEntity = this.doorsById.get(res.doorChanged.id);
          if (doorEntity) {
            doorEntity.syncFromModel();
            this.onDoorStateChanged(doorEntity);
          }
        }
        if (res.powerRestoredNow) {
          this.electricalPanel.setPowerState('RESTORED');
          this.onPowerRestored();
        }
        this.onImmediateSnapshotNeeded();
      }
    }

    this.emitPromptIfChanged(this.sessionManager.evaluatePrompt());
  }

  public reset(): void {
    for (const collectible of this.collectiblesBySpawnId.values()) {
      collectible.reset();
    }
    this.electricalPanel.reset();
    for (const spot of this.hidingSpotsById.values()) {
      spot.reset();
    }
    this.emitPromptIfChanged(null);
  }

  private emitPromptIfChanged(prompt: InteractionPromptState | null): void {
    const serialized = prompt
      ? `${prompt.targetId}|${prompt.keyHint}|${prompt.state}|${prompt.actionLabel}|${prompt.feedbackText ?? ''}`
      : '';

    if (serialized === this.lastSerializedPrompt) {
      return;
    }

    this.lastSerializedPrompt = serialized;
    this.onPromptChanged?.(prompt);
  }
}
