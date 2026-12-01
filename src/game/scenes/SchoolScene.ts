import Phaser from 'phaser';
import { ASSET_MANIFEST } from '../config/assetManifest';
import { STATIC_COLLIDERS } from '../config/collisionConfig';
import {
  ELECTRICAL_PANEL_CONFIG,
  EXIT_ZONE_CONFIG,
  HIDING_SPOT_CONFIG,
} from '../config/hidingSpotConfig';
import { ITEM_SPAWN_CONFIG } from '../config/itemSpawnConfig';
import { DEFAULT_PLAYER_CLEARANCE } from '../config/navigationConfig';
import { VIGIA_INITIAL_SPAWN } from '../config/vigiaConfig';
import { SCHOOL_WORLD_CONFIG } from '../config/worldConfig';
import { CollectibleItem } from '../entities/CollectibleItem';
import { ElectricalPanel } from '../entities/ElectricalPanel';
import { HidingSpot } from '../entities/HidingSpot';
import { Player } from '../entities/Player';
import { Vigia } from '../entities/Vigia';
import { CollisionSystem } from '../systems/collision/CollisionSystem';
import { InteractionSystem } from '../systems/interaction/InteractionSystem';
import { LightingSystem } from '../systems/lighting/LightingSystem';
import {
  computePlayerFlashlightAnchors,
  resolveFlashlightAimState,
  screenPointerToWorld,
  type WorldPoint2D,
} from '../systems/lighting/lightingModel';
import { NavigationGrid } from '../systems/navigation/NavigationGrid';
import { GameSessionManager } from '../systems/session/GameSessionManager';
import { VigiaController } from '../systems/vigia/VigiaController';
import { VigiaNavigationSystem } from '../systems/vigia/VigiaNavigationSystem';
import type { VigiaDiagnosticSnapshot } from '../systems/vigia/vigiaTypes';
import type { CharacterId } from '../types/app';
import type { GameSessionController } from '../types/engine';
import type { InteractionPromptState } from '../types/interaction';
import type {
  GameHudSnapshot,
  GameOverSummary,
  VictorySummary,
} from '../types/survival';

interface SchoolSceneInitData {
  characterId: CharacterId;
  startImmediately?: boolean;
  onSceneReady: () => void;
  onControllerReady: (controller: GameSessionController) => void;
  onInteractionPromptChange?: (prompt: InteractionPromptState | null) => void;
  onHudSnapshotChange?: (snapshot: GameHudSnapshot) => void;
  onVictory?: (summary: VictorySummary) => void;
  onGameOver?: (summary: GameOverSummary) => void;
}

interface WasdKeys {
  W: Phaser.Input.Keyboard.Key;
  A: Phaser.Input.Keyboard.Key;
  S: Phaser.Input.Keyboard.Key;
  D: Phaser.Input.Keyboard.Key;
  SHIFT: Phaser.Input.Keyboard.Key;
}

const HUD_SNAPSHOT_INTERVAL_MS = 75;

function directionToRadians(dir: 'down' | 'up' | 'left' | 'right'): number {
  switch (dir) {
    case 'up':
      return -Math.PI / 2;
    case 'left':
      return Math.PI;
    case 'right':
      return 0;
    case 'down':
    default:
      return Math.PI / 2;
  }
}

export class SchoolScene extends Phaser.Scene {
  private initData!: SchoolSceneInitData;
  private player!: Player;
  private vigia!: Vigia;
  private collisionSystem!: CollisionSystem;
  private navigationGrid!: NavigationGrid;
  private vigiaNavigation!: VigiaNavigationSystem;
  private vigiaController!: VigiaController;
  private sessionManager!: GameSessionManager;
  private interactionSystem!: InteractionSystem;
  private lightingSystem!: LightingSystem;

  private collectibles: CollectibleItem[] = [];
  private electricalPanel!: ElectricalPanel;
  private hidingSpots: HidingSpot[] = [];

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: WasdKeys;
  private flashlightKey?: Phaser.Input.Keyboard.Key;
  private batteryKey?: Phaser.Input.Keyboard.Key;
  private f2Key?: Phaser.Input.Keyboard.Key;
  private f3Key?: Phaser.Input.Keyboard.Key;
  private f4Key?: Phaser.Input.Keyboard.Key;
  private f6Key?: Phaser.Input.Keyboard.Key;
  private f7Key?: Phaser.Input.Keyboard.Key;

  private physicsPausedState = false;
  private hasPointerMoved = false;
  private lastPointerCanvasPos: WorldPoint2D | null = null;
  private lastPointerWorld: WorldPoint2D | null = null;
  private lastFrameDeltaMs = 0;
  private lastFrameTimeMs = 0;
  private lastHudEmitMs = 0;
  private lastVigiaDiagnostic: VigiaDiagnosticSnapshot | null = null;

  private debugEnabled = false;
  private navDebugEnabled = false;
  private lightingDebugEnabled = false;
  private vigiaDebugEnabled = false;
  private debugText?: Phaser.GameObjects.Text;
  private debugOverlayGraphics?: Phaser.GameObjects.Graphics;
  private navDebugGraphics?: Phaser.GameObjects.Graphics;
  private lightingDebugGraphics?: Phaser.GameObjects.Graphics;
  private lightingDebugText?: Phaser.GameObjects.Text;
  private vigiaDebugGraphics?: Phaser.GameObjects.Graphics;
  private vigiaDebugText?: Phaser.GameObjects.Text;

  private readonly handleWindowBlur = () => {
    this.resetAllInputs();
  };

  private readonly handleVisibilityChange = () => {
    if (document.hidden) {
      this.resetAllInputs();
    }
  };

  private readonly handlePhaserPointer = (pointer: Phaser.Input.Pointer) => {
    if (!Number.isFinite(pointer.x) || !Number.isFinite(pointer.y)) {
      return;
    }
    this.hasPointerMoved = true;
    this.lastPointerCanvasPos = { x: pointer.x, y: pointer.y };
  };

  private readonly handleWindowPointer = (event: PointerEvent) => {
    if (!this.scale) {
      return;
    }
    const canvasX = this.scale.transformX(event.pageX);
    const canvasY = this.scale.transformY(event.pageY);
    if (!Number.isFinite(canvasX) || !Number.isFinite(canvasY)) {
      return;
    }
    this.hasPointerMoved = true;
    this.lastPointerCanvasPos = { x: canvasX, y: canvasY };
  };

  constructor() {
    super({ key: 'SchoolScene' });
  }

  public init(data: SchoolSceneInitData): void {
    this.initData = data;
    this.physicsPausedState = false;
    this.hasPointerMoved = false;
    this.lastPointerCanvasPos = null;
    this.lastPointerWorld = null;
    this.lastFrameDeltaMs = 0;
    this.lastFrameTimeMs = 0;
    this.lastHudEmitMs = 0;
    this.lastVigiaDiagnostic = null;
    this.debugEnabled = false;
    this.navDebugEnabled = false;
    this.lightingDebugEnabled = false;
    this.vigiaDebugEnabled = false;
  }

  public create(): void {
    const { width: worldW, height: worldH, spawn, camera } = SCHOOL_WORLD_CONFIG;

    this.physics.world.setBounds(0, 0, worldW, worldH);

    // Camada 1: Mapa visual oficial intacto
    this.add
      .image(0, 0, ASSET_MANIFEST.schoolMap01.key)
      .setOrigin(0, 0)
      .setDepth(0);

    // Composição não destrutiva das passagens e marquise/foreground
    this.createThresholdPatches();
    this.createForegroundDepthCaps();

    // Camada 5: Entidade Player
    this.player = new Player(this, spawn.x, spawn.y, this.initData.characterId);

    // Entidade Vigia posicionada no spawn validado fora da Sala 01
    this.vigia = new Vigia(
      this,
      VIGIA_INITIAL_SPAWN.x,
      VIGIA_INITIAL_SPAWN.y
    );

    // Camadas 2 e 3: Colisões estáticas + Portas dinâmicas
    this.collisionSystem = new CollisionSystem(this, this.player.sprite);
    this.physics.add.collider(
      this.vigia.sprite,
      this.collisionSystem.staticGroup
    );
    this.physics.add.collider(
      this.vigia.sprite,
      this.collisionSystem.doorGroup
    );

    // Camada 6: Malhas de navegação sincronizadas com obstáculos e portas
    const doorModels = this.collisionSystem.doors.map((door) => door.model);
    this.navigationGrid = new NavigationGrid({
      worldWidth: worldW,
      worldHeight: worldH,
      clearance: DEFAULT_PLAYER_CLEARANCE,
      staticColliders: STATIC_COLLIDERS,
      doors: doorModels,
    });
    this.vigiaNavigation = new VigiaNavigationSystem({
      worldWidth: worldW,
      worldHeight: worldH,
      staticColliders: STATIC_COLLIDERS,
      doors: doorModels,
    });
    this.vigiaController = new VigiaController({
      navigation: this.vigiaNavigation,
    });

    // Entidades de cenário da IMP-04 (itens, quadro elétrico e esconderijos)
    this.collectibles = ITEM_SPAWN_CONFIG.map(
      (def) => new CollectibleItem(this, def)
    );
    this.electricalPanel = new ElectricalPanel(this, ELECTRICAL_PANEL_CONFIG);
    this.hidingSpots = HIDING_SPOT_CONFIG.map(
      (def) => new HidingSpot(this, def)
    );

    // Sessão autoritativa de sobrevivência
    this.sessionManager = new GameSessionManager({
      characterId: this.initData.characterId,
      doors: doorModels,
      wallLineOfSightSegments:
        this.collisionSystem.getWallLineOfSightSegments(),
      getVisionBlockingSegments: () =>
        this.collisionSystem.getVisionBlockingSegments(),
      startImmediately: Boolean(this.initData.startImmediately),
      onVictory: (summary) => {
        this.vigia.stopImmediate();
        this.syncPhysicsPauseState();
        this.emitHudSnapshotNow();
        this.initData.onVictory?.(summary);
      },
      onGameOver: (summary) => {
        this.vigia.stopImmediate();
        this.player.stopImmediate();
        this.syncPhysicsPauseState();
        this.emitHudSnapshotNow();
        this.initData.onGameOver?.(summary);
      },
    });

    // Camada 4: Sistema de interação contextual (E / H)
    this.interactionSystem = new InteractionSystem({
      scene: this,
      sessionManager: this.sessionManager,
      player: this.player,
      doors: this.collisionSystem.doors,
      collectibles: this.collectibles,
      electricalPanel: this.electricalPanel,
      hidingSpots: this.hidingSpots,
      isExitPositionWalkable: (x, y) => this.navigationGrid.isWorldWalkable(x, y),
      onDoorStateChanged: (door) => {
        this.navigationGrid.updateDoorRegion(door.model);
        this.vigiaNavigation.notifyDoorStateChanged(door.model);
      },
      onPowerRestored: () => {
        this.lightingSystem.setPowerState('RESTORED', false);
      },
      onImmediateSnapshotNeeded: () => {
        this.emitHudSnapshotNow();
      },
      onPromptChanged: (prompt) => {
        this.initData.onInteractionPromptChange?.(prompt);
      },
    });

    // Câmera centralizada no spawn antes do primeiro frame de iluminação
    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, worldH);
    cam.setZoom(camera.zoom);
    cam.roundPixels = true;
    cam.centerOn(spawn.x, spawn.y);
    cam.preRender();
    cam.startFollow(
      this.player.sprite,
      true,
      camera.followLerpX,
      camera.followLerpY
    );

    // Camada 7: Iluminação ambiental + lanterna direcional desde o frame 1
    this.lightingSystem = new LightingSystem(this);
    this.updateLightingFromPlayer(0, 0);
    this.events.on(
      Phaser.Scenes.Events.POST_UPDATE,
      this.handlePostPhysicsUpdate,
      this
    );

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = this.input.keyboard.addKeys('W,A,S,D,SHIFT') as WasdKeys;
      this.flashlightKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.F
      );
      this.batteryKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.R
      );

      if (import.meta.env.DEV) {
        this.f2Key = this.input.keyboard.addKey(
          Phaser.Input.Keyboard.KeyCodes.F2
        );
        this.f2Key.on('down', () => this.toggleDebugOverlay());

        this.f3Key = this.input.keyboard.addKey(
          Phaser.Input.Keyboard.KeyCodes.F3
        );
        this.f3Key.on('down', () => this.toggleNavDebugOverlay());

        this.f4Key = this.input.keyboard.addKey(
          Phaser.Input.Keyboard.KeyCodes.F4
        );
        this.f4Key.on('down', () => {
          this.lightingSystem.toggleEnabled();
          this.updateLightingFromPlayer(0, 0);
        });

        this.f6Key = this.input.keyboard.addKey(
          Phaser.Input.Keyboard.KeyCodes.F6
        );
        this.f6Key.on('down', () => this.toggleLightingDebugOverlay());

        this.f7Key = this.input.keyboard.addKey(
          Phaser.Input.Keyboard.KeyCodes.F7
        );
        this.f7Key.on('down', () => this.toggleVigiaDebugOverlay());
      }
    }

    this.input.on('pointermove', this.handlePhaserPointer);
    this.input.on('pointerdown', this.handlePhaserPointer);

    if (import.meta.env.DEV) {
      this.navDebugGraphics = this.add.graphics().setDepth(97).setVisible(false);
      this.debugOverlayGraphics = this.add
        .graphics()
        .setDepth(98)
        .setVisible(false);
      this.lightingDebugGraphics = this.add
        .graphics()
        .setDepth(99)
        .setVisible(false);
      this.vigiaDebugGraphics = this.add
        .graphics()
        .setDepth(99.5)
        .setVisible(false);
      this.debugText = this.add
        .text(14, 14, '', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '11px',
          color: '#e2e8f0',
          backgroundColor: 'rgba(5, 7, 11, 0.88)',
          padding: { x: 8, y: 6 },
        })
        .setScrollFactor(0)
        .setDepth(100)
        .setVisible(false);
      this.lightingDebugText = this.add
        .text(14, 112, '', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '11px',
          color: '#fde68a',
          backgroundColor: 'rgba(5, 7, 11, 0.90)',
          padding: { x: 8, y: 6 },
        })
        .setScrollFactor(0)
        .setDepth(101)
        .setVisible(false);
      this.vigiaDebugText = this.add
        .text(14, 210, '', {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '11px',
          color: '#fecaca',
          backgroundColor: 'rgba(5, 7, 11, 0.90)',
          padding: { x: 8, y: 6 },
        })
        .setScrollFactor(0)
        .setDepth(102)
        .setVisible(false);
    }

    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('pointermove', this.handleWindowPointer);
    window.addEventListener('pointerdown', this.handleWindowPointer);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanupScene, this);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanupScene, this);

    this.syncPhysicsPauseState();
    this.emitHudSnapshotNow();

    this.initData.onControllerReady({
      startPlaying: () => {
        this.sessionManager.markReady();
        this.syncPhysicsPauseState();
        this.emitHudSnapshotNow();
      },
      pause: () => {
        this.sessionManager.addPauseReason('manual');
        this.syncPhysicsPauseState();
        this.emitHudSnapshotNow();
      },
      resume: () => {
        this.sessionManager.removePauseReason('manual');
        this.syncPhysicsPauseState();
        this.emitHudSnapshotNow();
      },
      restart: () => this.restartSession(),
      openInventoryModal: () => {
        this.sessionManager.addPauseReason('inventory');
        this.syncPhysicsPauseState();
        this.emitHudSnapshotNow();
      },
      closeInventoryModal: () => {
        this.sessionManager.removePauseReason('inventory');
        this.syncPhysicsPauseState();
        this.emitHudSnapshotNow();
      },
      closeNoteModal: () => {
        this.sessionManager.closeNote();
        this.syncPhysicsPauseState();
        this.emitHudSnapshotNow();
      },
      useBatteryPack: () => {
        this.sessionManager.useBatteryPack();
        this.emitHudSnapshotNow();
      },
      toggleFlashlight: () => {
        this.sessionManager.toggleFlashlight();
        this.emitHudSnapshotNow();
      },
      getVigiaQuerySnapshot: () => this.sessionManager.getVigiaQuerySnapshot(),
    });

    this.initData.onSceneReady();
  }

  public update(time: number, delta: number): void {
    this.lastFrameTimeMs = time;
    this.lastFrameDeltaMs = delta;
    this.syncPhysicsPauseState();
    if (this.sessionManager.isSimulationPaused()) {
      return;
    }

    const isHidden = this.sessionManager.hiding.isHidden();
    const up = Boolean(this.wasd?.W.isDown || this.cursors?.up.isDown);
    const down = Boolean(this.wasd?.S.isDown || this.cursors?.down.isDown);
    const left = Boolean(this.wasd?.A.isDown || this.cursors?.left.isDown);
    const right = Boolean(this.wasd?.D.isDown || this.cursors?.right.isDown);
    const run = Boolean(this.wasd?.SHIFT.isDown || this.cursors?.shift.isDown);

    const hasDirectionalInput =
      up !== down || left !== right;

    let movementState;
    if (isHidden) {
      this.player.stopImmediate();
      movementState = 'IDLE' as const;
    } else {
      const canSprint = this.sessionManager.stamina.canStartOrContinueSprint();
      const stepRes = this.player.update(
        { up, down, left, right, run },
        canSprint
      );
      movementState = stepRes.state;
    }

    // Lanterna (F) e reposição de bateria (R)
    if (
      this.flashlightKey &&
      Phaser.Input.Keyboard.JustDown(this.flashlightKey)
    ) {
      this.sessionManager.toggleFlashlight();
      this.emitHudSnapshotNow();
    }

    if (this.batteryKey && Phaser.Input.Keyboard.JustDown(this.batteryKey)) {
      this.sessionManager.useBatteryPack();
      this.emitHudSnapshotNow();
    }

    const body = this.player.getBodyBounds();
    const stepOutcome = this.sessionManager.step({
      deltaMs: delta,
      playerPosition: { x: this.player.sprite.x, y: this.player.sprite.y },
      playerBody: body,
      movementState,
      wantsToRun: run,
      isMoving: !isHidden && hasDirectionalInput,
    });

    if (stepOutcome.victoryAchievedNow) {
      this.vigia.stopImmediate();
      this.syncPhysicsPauseState();
      this.emitHudSnapshotNow();
      return;
    }

    this.interactionSystem.handleFrameInput(stepOutcome.prompt);

    // Passo da IA do Vigia após atualização da sessão e interações (sem onisciência e respeitando vitória)
    const vigiaSnapshot = this.sessionManager.getVigiaQuerySnapshot();
    const vigiaCenter = this.vigia.getColliderCenter();
    const vigiaBody = this.vigia.getExactBodyBounds();
    const pendingAudio = this.sessionManager.consumeSoundStimuli();

    const vigiaStep = this.vigiaController.step({
      deltaMs: delta,
      nowMs: time,
      phase: vigiaSnapshot.phase,
      isPaused: this.sessionManager.isSimulationPaused(),
      vigiaPosition: vigiaCenter,
      vigiaBody,
      playerPosition: vigiaSnapshot.playerPosition,
      playerBody: vigiaSnapshot.playerBody,
      playerHiding: vigiaSnapshot.hiding,
      flashlight: vigiaSnapshot.flashlight,
      flashlightBeamOrigin:
        vigiaSnapshot.flashlightBeamOrigin ?? vigiaSnapshot.playerPosition,
      powerState: vigiaSnapshot.powerState,
      completedObjectiveIds: vigiaSnapshot.completedObjectiveIds,
      visionBlockingSegments: vigiaSnapshot.visionBlockingSegments,
      pendingAudioStimuli: pendingAudio,
    });
    this.lastVigiaDiagnostic = vigiaStep.diagnostic;

    for (const doorId of vigiaStep.doorIdsToOpen) {
      const door = this.collisionSystem.doors.find((d) => d.id === doorId);
      if (door && door.getState() === 'CLOSED' && door.model.isUnlocked()) {
        const res = door.interact(vigiaBody, false);
        if (res.changed) {
          this.navigationGrid.updateDoorRegion(door.model);
          this.vigiaNavigation.notifyDoorStateChanged(door.model);
        }
      }
    }

    if (vigiaStep.captureRequested) {
      this.vigia.stopImmediate();
      this.player.stopImmediate();
      this.sessionManager.triggerCapture(
        vigiaStep.aggressionLevel,
        vigiaStep.captureReason ?? undefined
      );
      this.syncPhysicsPauseState();
      this.emitHudSnapshotNow();
      return;
    }

    this.vigia.applySteering(
      vigiaStep.desiredVelocity.x,
      vigiaStep.desiredVelocity.y,
      vigiaStep.facingDirection,
      vigiaStep.state
    );
    this.vigia.syncDepthAgainstPlayer(body.y, body.height);

    if (time - this.lastHudEmitMs >= HUD_SNAPSHOT_INTERVAL_MS) {
      this.lastHudEmitMs = time;
      this.emitHudSnapshotNow();
    }

    if (import.meta.env.DEV) {
      if (this.navDebugEnabled) {
        this.renderNavigationDebugOverlay();
      }
      if (this.debugEnabled) {
        this.updateDebugOverlay();
      }
      if (this.vigiaDebugEnabled) {
        this.renderVigiaDebugOverlay();
      }
    }
  }

  private createThresholdPatches(): void {
    const g = this.add.graphics().setDepth(1);

    // Piso contínuo nas passagens das Salas 01 e 02 para o Pátio Central
    g.fillStyle(0x9a887d, 0.92);
    g.fillRect(656, 578, 20, 44);
    g.fillRect(1002, 578, 20, 44);

    g.lineStyle(1, 0x6f5f56, 0.7);
    for (let y = 588; y <= 618; y += 10) {
      g.lineBetween(656, y, 676, y);
      g.lineBetween(1002, y, 1022, y);
    }

    g.fillStyle(0xd9d2c7, 0.95);
    g.fillRect(656, 575, 20, 3);
    g.fillRect(1002, 575, 20, 3);

    // Piso interno do vestíbulo sob a marquise principal
    g.fillStyle(0x7d6d63, 0.85);
    g.fillRect(796, 626, 80, 132);
    g.lineStyle(1, 0x574b44, 0.65);
    for (let y = 640; y < 756; y += 16) {
      g.lineBetween(796, y, 876, y);
    }
  }

  private createForegroundDepthCaps(): void {
    const mapKey = ASSET_MANIFEST.schoolMap01.key;
    // Marquise frontal "CETI Miguel Arcoverde"
    this.add
      .image(0, 0, mapKey)
      .setOrigin(0, 0)
      .setCrop(766, 626, 140, 108)
      .setDepth(16);

    // Topo dos monitores e plantas das estantes do Lab de Informática (IMP-03 §6)
    this.add
      .image(0, 0, mapKey)
      .setOrigin(0, 0)
      .setCrop(152, 128, 180, 22)
      .setDepth(16);
    this.add
      .image(0, 0, mapKey)
      .setOrigin(0, 0)
      .setCrop(80, 76, 56, 34)
      .setDepth(16);
    this.add
      .image(0, 0, mapKey)
      .setOrigin(0, 0)
      .setCrop(384, 74, 58, 34)
      .setDepth(16);
  }

  private handlePostPhysicsUpdate(): void {
    if (this.sessionManager.isSimulationPaused()) {
      if (import.meta.env.DEV && this.lightingDebugEnabled) {
        this.renderLightingDebugOverlay();
      }
      return;
    }

    this.updateLightingFromPlayer(this.lastFrameDeltaMs, this.lastFrameTimeMs);
    if (import.meta.env.DEV && this.lightingDebugEnabled) {
      this.renderLightingDebugOverlay();
    }
  }

  private getCurrentPointerWorld(): WorldPoint2D | null {
    if (!this.hasPointerMoved) {
      return null;
    }
    const cam = this.cameras.main;
    const pointerPos = this.lastPointerCanvasPos ?? {
      x: this.input.activePointer.x,
      y: this.input.activePointer.y,
    };
    return screenPointerToWorld(
      pointerPos.x,
      pointerPos.y,
      cam.scrollX,
      cam.scrollY,
      cam.zoom || 1,
      cam.width,
      cam.height
    );
  }

  private updateLightingFromPlayer(deltaMs: number, nowMs: number): void {
    const exactBody = this.player.getExactBodyBounds();
    const blockingSegments = this.collisionSystem.getVisionBlockingSegments();
    const anchors = computePlayerFlashlightAnchors(
      this.player.sprite.x,
      this.player.sprite.y,
      exactBody,
      this.player.definition.visualScale
    );

    const pointerWorld = this.getCurrentPointerWorld();
    this.lastPointerWorld = pointerWorld;

    const currentState = this.sessionManager.flashlight.getState();
    const fallbackAngle = directionToRadians(this.player.getDirection());

    const resolvedAim = resolveFlashlightAimState({
      safeAnchor: anchors.safeAnchor,
      handBase: anchors.handBase,
      pointerWorld,
      previousAngleRad: currentState.angle,
      fallbackAngleRad: fallbackAngle,
      hasValidPointer: pointerWorld !== null,
      blockingSegments,
      forwardOffsetPx: 6,
    });

    this.sessionManager.flashlight.setAimAngle(resolvedAim.aimAngleRad);
    this.sessionManager.setFlashlightBeamOrigin(resolvedAim.beamOrigin);

    this.lightingSystem.syncFlashlightState(
      this.sessionManager.flashlight.getState()
    );
    this.lightingSystem.update(
      anchors.safeAnchor.x,
      anchors.safeAnchor.y,
      blockingSegments,
      deltaMs,
      nowMs,
      resolvedAim.beamOrigin.x,
      resolvedAim.beamOrigin.y
    );
  }

  private syncPhysicsPauseState(): void {
    const shouldPause = this.sessionManager.isSimulationPaused();
    if (shouldPause === this.physicsPausedState) {
      return;
    }
    this.physicsPausedState = shouldPause;

    if (shouldPause) {
      this.player.stopImmediate();
      this.vigia?.stopImmediate();
      this.resetAllInputs();
      this.physics.world.pause();
      this.anims.pauseAll();
    } else {
      this.resetAllInputs();
      this.physics.world.resume();
      this.anims.resumeAll();
    }
  }

  private emitHudSnapshotNow(): void {
    this.initData.onHudSnapshotChange?.(this.sessionManager.getHudSnapshot());
  }

  private restartSession(): void {
    const { spawn } = SCHOOL_WORLD_CONFIG;
    this.resetAllInputs();
    this.physicsPausedState = false;
    this.physics.world.resume();
    this.anims.resumeAll();

    this.player.reset(spawn.x, spawn.y);
    this.vigia.reset(VIGIA_INITIAL_SPAWN.x, VIGIA_INITIAL_SPAWN.y);
    this.collisionSystem.resetDoors();
    this.navigationGrid.rebuildAll();
    this.vigiaController.reset();
    this.sessionManager.reset(true);
    this.interactionSystem.reset();
    this.lightingSystem.reset();
    this.lastVigiaDiagnostic = null;

    this.cameras.main.centerOn(spawn.x, spawn.y);
    this.cameras.main.preRender();
    this.updateLightingFromPlayer(0, 0);
    this.emitHudSnapshotNow();
  }

  private resetAllInputs(): void {
    if (this.input.keyboard) {
      this.input.keyboard.resetKeys();
    }
    this.player?.stopImmediate();
    this.vigia?.stopImmediate();
  }

  private toggleDebugOverlay(): void {
    if (!import.meta.env.DEV) return;
    this.debugEnabled = !this.debugEnabled;
    this.debugText?.setVisible(this.debugEnabled);
    this.debugOverlayGraphics?.setVisible(this.debugEnabled);
    if (this.debugEnabled) {
      this.updateDebugOverlay();
    }
  }

  private toggleNavDebugOverlay(): void {
    if (!import.meta.env.DEV) return;
    this.navDebugEnabled = !this.navDebugEnabled;
    this.navDebugGraphics?.setVisible(this.navDebugEnabled);
    if (this.navDebugEnabled) {
      this.renderNavigationDebugOverlay();
    }
  }

  private renderNavigationDebugOverlay(): void {
    if (!this.navDebugGraphics) return;
    const g = this.navDebugGraphics;
    g.clear();

    const view = this.cameras.main.worldView;
    const cs = this.navigationGrid.cellSize;
    const minCol = Math.max(0, Math.floor(view.x / cs));
    const maxCol = Math.min(
      this.navigationGrid.columns - 1,
      Math.ceil((view.x + view.width) / cs)
    );
    const minRow = Math.max(0, Math.floor(view.y / cs));
    const maxRow = Math.min(
      this.navigationGrid.rows - 1,
      Math.ceil((view.y + view.height) / cs)
    );

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const walkable = this.navigationGrid.isWalkable(col, row);
        g.fillStyle(walkable ? 0x22c55e : 0xef4444, walkable ? 0.16 : 0.24);
        g.fillRect(col * cs, row * cs, cs - 1, cs - 1);
      }
    }
  }

  private toggleLightingDebugOverlay(): void {
    if (!import.meta.env.DEV) return;
    this.lightingDebugEnabled = !this.lightingDebugEnabled;
    this.lightingDebugGraphics?.setVisible(this.lightingDebugEnabled);
    this.lightingDebugText?.setVisible(this.lightingDebugEnabled);
    if (this.lightingDebugEnabled) {
      this.renderLightingDebugOverlay();
    }
  }

  private renderLightingDebugOverlay(): void {
    if (!this.lightingDebugGraphics || !this.lightingDebugText) return;
    const g = this.lightingDebugGraphics;
    g.clear();

    const cam = this.cameras.main;
    const exactBody = this.player.getExactBodyBounds();
    const light = this.lightingSystem.getStatusSnapshot();
    const beamOrigin = this.lightingSystem.model.getBeamOrigin();
    const ambientOrigin = this.lightingSystem.model.getOrigin();
    const segments = this.collisionSystem.getVisionBlockingSegments();
    const beamRays = this.lightingSystem.model.computeFlashlightRays(segments);

    // 1) Limites e origem da darknessLayer
    g.lineStyle(1.5, 0x06b6d4, 0.85);
    g.strokeRect(
      light.layerBounds.x,
      light.layerBounds.y,
      light.layerBounds.width,
      light.layerBounds.height
    );
    g.fillStyle(0x06b6d4, 0.9);
    g.fillCircle(light.layerBounds.x, light.layerBounds.y, 4);

    // 2) Cone / polígono de visibilidade do feixe
    if (beamRays.length >= 2) {
      g.fillStyle(0xfacc15, 0.14);
      g.beginPath();
      g.moveTo(beamOrigin.x, beamOrigin.y);
      for (let i = 0; i < beamRays.length; i++) {
        g.lineTo(beamRays[i].x, beamRays[i].y);
      }
      g.closePath();
      g.fillPath();

      g.lineStyle(1, 0xfacc15, 0.55);
      g.lineBetween(beamOrigin.x, beamOrigin.y, beamRays[0].x, beamRays[0].y);
      g.lineBetween(
        beamOrigin.x,
        beamOrigin.y,
        beamRays[beamRays.length - 1].x,
        beamRays[beamRays.length - 1].y
      );
    }

    // 3) Posição do jogador e corpo físico
    g.lineStyle(1.5, 0x3b82f6, 0.95);
    g.strokeRect(exactBody.x, exactBody.y, exactBody.width, exactBody.height);
    g.fillStyle(0x22c55e, 1);
    g.fillCircle(this.player.sprite.x, this.player.sprite.y, 3);
    g.fillStyle(0x38bdf8, 1);
    g.fillCircle(ambientOrigin.x, ambientOrigin.y, 3);

    // 4) Origem do feixe da lanterna
    g.fillStyle(0xf97316, 1);
    g.fillCircle(beamOrigin.x, beamOrigin.y, 4);
    g.lineStyle(1.5, 0xfdba74, 1);
    g.strokeCircle(beamOrigin.x, beamOrigin.y, 6);

    // 5) Mouse no espaço do mundo e linha origem -> mouse
    const liveMouseWorld = this.getCurrentPointerWorld() ?? this.lastPointerWorld;
    if (liveMouseWorld) {
      g.lineStyle(1.5, 0xec4899, 0.85);
      g.lineBetween(
        beamOrigin.x,
        beamOrigin.y,
        liveMouseWorld.x,
        liveMouseWorld.y
      );
      g.fillStyle(0xec4899, 1);
      g.fillCircle(liveMouseWorld.x, liveMouseWorld.y, 4);
      g.lineStyle(1, 0xf9a8d4, 0.95);
      g.lineBetween(
        liveMouseWorld.x - 7,
        liveMouseWorld.y,
        liveMouseWorld.x + 7,
        liveMouseWorld.y
      );
      g.lineBetween(
        liveMouseWorld.x,
        liveMouseWorld.y - 7,
        liveMouseWorld.x,
        liveMouseWorld.y + 7
      );
    }

    const angleDeg = Math.round((light.flashlight.angle * 180) / Math.PI);
    const mouseLabel = liveMouseWorld
      ? `(${liveMouseWorld.x.toFixed(1)}, ${liveMouseWorld.y.toFixed(1)})`
      : 'INATIVO (direção do sprite)';

    this.lightingDebugText.setText([
      `DIAGNOSTICO LANTERNA [F6] (DEV)`,
      `Jogador Sprite: (${this.player.sprite.x.toFixed(1)}, ${this.player.sprite.y.toFixed(1)}) | Corpo/Ambient: (${ambientOrigin.x.toFixed(1)}, ${ambientOrigin.y.toFixed(1)})`,
      `Origem Feixe: (${beamOrigin.x.toFixed(1)}, ${beamOrigin.y.toFixed(1)}) | Mouse Mundo: ${mouseLabel} | Angulo: ${angleDeg}°`,
      `Camera: zoom=${cam.zoom.toFixed(2)} scroll=(${cam.scrollX.toFixed(1)}, ${cam.scrollY.toFixed(1)}) worldView=(${Math.round(cam.worldView.x)}, ${Math.round(cam.worldView.y)}, ${Math.round(cam.worldView.width)}x${Math.round(cam.worldView.height)})`,
      `darknessLayer: (${light.layerBounds.x}, ${light.layerBounds.y}, ${light.layerBounds.width}x${light.layerBounds.height}) | lightBufferRT origin=(0,0)`,
      `Lanterna: ${light.flashlight.collected ? (light.flashlight.enabled ? 'ON' : 'OFF') : 'N/C'} | Bat: ${Math.round(light.flashlight.battery)}% | Raios cone: ${beamRays.length}`,
    ]);
  }

  private toggleVigiaDebugOverlay(): void {
    if (!import.meta.env.DEV) return;
    this.vigiaDebugEnabled = !this.vigiaDebugEnabled;
    this.vigiaDebugGraphics?.setVisible(this.vigiaDebugEnabled);
    this.vigiaDebugText?.setVisible(this.vigiaDebugEnabled);
    if (this.vigiaDebugEnabled) {
      this.renderVigiaDebugOverlay();
    }
  }

  private renderVigiaDebugOverlay(): void {
    if (!this.vigiaDebugGraphics || !this.vigiaDebugText) return;
    const g = this.vigiaDebugGraphics;
    g.clear();

    const snap = this.lastVigiaDiagnostic;
    const vCenter = this.vigia.getColliderCenter();
    const vBody = this.vigia.getExactBodyBounds();

    // 1) Collider físico do Vigia
    g.lineStyle(2, 0xef4444, 0.95);
    g.strokeRect(vBody.x, vBody.y, vBody.width, vBody.height);
    g.fillStyle(0xf87171, 1);
    g.fillCircle(vCenter.x, vCenter.y, 3);

    if (snap) {
      // 2) Alcance visual e alcance auditivo de corrida
      g.lineStyle(1, 0xfacc15, 0.45);
      g.strokeCircle(vCenter.x, vCenter.y, snap.visualRangePx);
      g.lineStyle(1, 0x38bdf8, 0.35);
      g.strokeCircle(vCenter.x, vCenter.y, snap.audioRunRangePx);

      // 3) Cone do campo de visão (100°)
      const centerRad = (snap.facingAngleDeg * Math.PI) / 180;
      const halfRad = ((snap.fovDegrees * Math.PI) / 180) / 2;
      g.fillStyle(0xef4444, 0.12);
      g.beginPath();
      g.moveTo(vCenter.x, vCenter.y);
      const coneSegments = 16;
      for (let i = 0; i <= coneSegments; i++) {
        const a = centerRad - halfRad + (halfRad * 2 * i) / coneSegments;
        g.lineTo(
          vCenter.x + Math.cos(a) * snap.visualRangePx,
          vCenter.y + Math.sin(a) * snap.visualRangePx
        );
      }
      g.closePath();
      g.fillPath();

      // Direção central
      g.lineStyle(1.5, 0xfca5a5, 0.9);
      g.lineBetween(
        vCenter.x,
        vCenter.y,
        vCenter.x + Math.cos(centerRad) * 38,
        vCenter.y + Math.sin(centerRad) * 38
      );

      // 4) Linha de visão até o jogador
      const pBody = this.player.getExactBodyBounds();
      const pCenterX = pBody.x + pBody.width / 2;
      const pCenterY = pBody.y + pBody.height / 2;
      if (snap.hasLineOfSight || snap.playerInFov) {
        g.lineStyle(1.5, snap.hasLineOfSight ? 0x22c55e : 0xf97316, 0.8);
        g.lineBetween(vCenter.x, vCenter.y, pCenterX, pCenterY);
      }

      // 5) Caminho A* atual + próximo waypoint
      if (snap.currentPath.length > 0) {
        g.lineStyle(2, 0xa855f7, 0.85);
        g.beginPath();
        g.moveTo(vCenter.x, vCenter.y);
        for (const pt of snap.currentPath) {
          g.lineTo(pt.x, pt.y);
        }
        g.strokePath();
      }
      if (snap.nextWaypoint) {
        g.fillStyle(0xc084fc, 1);
        g.fillCircle(snap.nextWaypoint.x, snap.nextWaypoint.y, 4);
      }

      // 6) Última posição conhecida & último estímulo
      if (snap.lastKnownPlayerPos) {
        g.lineStyle(1.5, 0xfbbf24, 0.95);
        g.strokeCircle(
          snap.lastKnownPlayerPos.x,
          snap.lastKnownPlayerPos.y,
          7
        );
      }
      if (snap.lastStimulus) {
        g.fillStyle(0x38bdf8, 0.95);
        g.fillCircle(snap.lastStimulus.origin.x, snap.lastStimulus.origin.y, 4);
      }
    }

    const wpLabel = snap?.nextWaypoint
      ? `(${Math.round(snap.nextWaypoint.x)}, ${Math.round(snap.nextWaypoint.y)})`
      : 'N/A';
    const lkpLabel = snap?.lastKnownPlayerPos
      ? `(${Math.round(snap.lastKnownPlayerPos.x)}, ${Math.round(snap.lastKnownPlayerPos.y)})`
      : 'N/A';
    const stimLabel = snap?.lastStimulus
      ? `${snap.lastStimulus.kind}: ${snap.lastStimulus.label}`
      : 'Nenhum';

    this.vigiaDebugText.setText([
      `DIAGNOSTICO VIGIA [F7] (DEV)`,
      `FSM: ${snap?.state ?? 'PATROL'} | Agressividade: N${snap?.aggressionLevel ?? 1} (${snap?.aggressionLabel ?? 'Patrulhamento inicial'})`,
      `Pos Vigia: (${vCenter.x.toFixed(1)}, ${vCenter.y.toFixed(1)}) | Collider: (${Math.round(vBody.x)}, ${Math.round(vBody.y)}, ${Math.round(vBody.width)}x${Math.round(vBody.height)})`,
      `Direcao: ${snap?.facingDirection ?? 'down'} (${snap?.facingAngleDeg ?? 90}°) | FOV: ${snap?.fovDegrees ?? 100}° | Vis: ${snap?.visualRangePx ?? 180}px | Audio(run): ${Math.round(snap?.audioRunRangePx ?? 180)}px`,
      `LoS: ${snap?.hasLineOfSight ? 'SIM' : 'NAO'} (${Math.round((snap?.visualConfirmProgress ?? 0) * 100)}%) | A*: ${snap?.currentPath.length ?? 0} pts | Prox WP: ${wpLabel}`,
      `Ultima Pos Conhecida: ${lkpLabel} | Ultimo Estimulo: ${stimLabel}`,
      `Busca: ${((snap?.searchRemainingMs ?? 0) / 1000).toFixed(1)}s | Prot. Inicial: ${((snap?.spawnProtectionRemainingMs ?? 0) / 1000).toFixed(1)}s | Esconderijo Obs: ${snap?.observedHidingSpotId ?? 'N/A'}`,
      `Ultima Transicao: ${snap?.lastTransitionReason ?? 'Inicio da patrulha'}`,
    ]);
  }

  private updateDebugOverlay(): void {
    if (!this.debugText || !this.debugOverlayGraphics) return;
    const vel = this.player.getVelocity();
    const body = this.player.getBodyBounds();
    const fps = Math.round(this.game.loop.actualFps);
    const counts = this.collisionSystem.getCounts();
    const light = this.lightingSystem.getStatusSnapshot();
    const navStats = this.navigationGrid.getStats();
    const hud = this.sessionManager.getHudSnapshot();

    const g = this.debugOverlayGraphics;
    g.clear();

    for (const def of this.collisionSystem.staticDefinitions) {
      const color =
        def.kind === 'wall' || def.kind === 'boundary' ? 0xef4444 : 0xf97316;
      g.lineStyle(1, color, 0.85);
      g.fillStyle(color, 0.14);
      g.fillRect(def.x, def.y, def.width, def.height);
      g.strokeRect(def.x, def.y, def.width, def.height);
    }

    for (const door of this.collisionSystem.doors) {
      const state = door.getState();
      const color =
        state === 'OPEN'
          ? 0x22c55e
          : state === 'LOCKED'
            ? 0xa855f7
            : 0xfacc15;
      const b = door.definition;
      g.lineStyle(2, color, 0.95);
      g.strokeRect(b.x, b.y, b.width, b.height);
    }

    // Região de saída além do portão
    g.lineStyle(2, 0x38bdf8, 0.9);
    g.strokeRect(
      EXIT_ZONE_CONFIG.x,
      EXIT_ZONE_CONFIG.y,
      EXIT_ZONE_CONFIG.width,
      EXIT_ZONE_CONFIG.height
    );

    const { spawn } = SCHOOL_WORLD_CONFIG;
    g.lineStyle(2, 0x3b82f6, 1);
    g.strokeRect(body.x, body.y, body.width, body.height);

    this.debugText.setText([
      `DEBUG IMP-05 (F2: Colliders | F3: Grade | F4: Luz | F6: Lanterna | F7: Vigia)`,
      `Personagem: ${this.player.characterId} | Pos: (${Math.round(this.player.sprite.x)}, ${Math.round(this.player.sprite.y)}) | Spawn: (${spawn.x}, ${spawn.y})`,
      `Vel: (${vel.x}, ${vel.y}) | Stamina: ${Math.round(hud.stamina.current)}% | Escondido: ${hud.hiding.isHidden ? 'SIM' : 'NAO'}`,
      `Lanterna: ${hud.flashlight.collected ? (hud.flashlight.enabled ? 'ON' : 'OFF') : 'N/C'} | Bateria: ${Math.round(hud.flashlight.battery)}% | Energia: ${light.powerState} | Opac: ${light.darknessOpacity}`,
      `Estaticos: ${counts.totalStaticBodies} | Portas: ${counts.dynamicDoors} | A* livres: ${navStats.walkableCount} | FPS: ${fps}`,
    ]);
  }

  private cleanupScene(): void {
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('pointermove', this.handleWindowPointer);
    window.removeEventListener('pointerdown', this.handleWindowPointer);
    document.removeEventListener(
      'visibilitychange',
      this.handleVisibilityChange
    );
    this.events.off(
      Phaser.Scenes.Events.POST_UPDATE,
      this.handlePostPhysicsUpdate,
      this
    );
    this.input.off('pointermove', this.handlePhaserPointer);
    this.input.off('pointerdown', this.handlePhaserPointer);
    this.initData.onInteractionPromptChange?.(null);

    for (const collectible of this.collectibles) {
      collectible.destroy();
    }
    this.collectibles = [];
    this.electricalPanel?.destroy();
    for (const spot of this.hidingSpots) {
      spot.destroy();
    }
    this.hidingSpots = [];

    this.vigia?.destroy();
    this.lightingSystem?.destroy();
    this.collisionSystem?.destroy();
    this.debugOverlayGraphics?.destroy();
    this.navDebugGraphics?.destroy();
    this.lightingDebugGraphics?.destroy();
    this.vigiaDebugGraphics?.destroy();
    this.debugText?.destroy();
    this.lightingDebugText?.destroy();
    this.vigiaDebugText?.destroy();
  }
}
