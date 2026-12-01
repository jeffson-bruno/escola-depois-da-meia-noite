import { describe, expect, it } from 'vitest';
import { CHARACTER_CATALOG } from '../src/game/config/characterCatalog';
import { SCHOOL_DOORS } from '../src/game/config/doorConfig';
import {
  LIGHTING_CONFIG,
  POWER_LIGHTING_CONFIG,
} from '../src/game/config/lightingConfig';
import { DoorModel } from '../src/game/entities/doorModel';
import { rectToBoundarySegments } from '../src/game/systems/collision/collisionGeometry';
import {
  buildShadowQuadsFromRays,
  computeDarknessLayerRect,
  computeDirectionalBeamRays,
  computeFlashlightEmitterOrigin,
  computePlayerFlashlightAnchors,
  LightingModel,
  resolveFlashlightAimState,
  screenPointerToWorld,
  worldOriginToBufferErasePosition,
} from '../src/game/systems/lighting/lightingModel';
import { GameSessionManager } from '../src/game/systems/session/GameSessionManager';

describe('Sistema de iluminação ambiental, lanterna direcional e energia', () => {
  it('inicia com energia OFF, iluminação habilitada, opacidade 0.90 e lanterna indisponível', () => {
    const lighting = new LightingModel(LIGHTING_CONFIG);

    expect(lighting.getPowerState()).toBe('OFF');
    expect(lighting.isEnabled()).toBe(true);
    expect(lighting.getEffectiveOpacity()).toBe(
      POWER_LIGHTING_CONFIG.powerOffDarknessOpacity
    );
    expect(lighting.config.ambientRadius).toBeGreaterThan(0);
    expect(lighting.config.ambientInnerRadius).toBeLessThan(
      lighting.config.ambientRadius
    );

    const flashlight = lighting.getFlashlightState();
    expect(flashlight.collected).toBe(false);
    expect(flashlight.enabled).toBe(false);
    expect(lighting.isFlashlightUsable()).toBe(false);
  });

  it('realiza transição gradual da escuridão ao restaurar energia mantendo atmosfera noturna (0.50)', () => {
    const lighting = new LightingModel(LIGHTING_CONFIG);
    lighting.setPowerState('RESTORED', false);

    expect(lighting.getPowerState()).toBe('RESTORED');
    const midOpacity = (() => {
      lighting.stepTransition(POWER_LIGHTING_CONFIG.restoreTransitionDurationMs / 2);
      return lighting.getEffectiveOpacity();
    })();
    expect(midOpacity).toBeLessThan(POWER_LIGHTING_CONFIG.powerOffDarknessOpacity);
    expect(midOpacity).toBeGreaterThanOrEqual(
      POWER_LIGHTING_CONFIG.powerRestoredDarknessOpacity
    );

    lighting.stepTransition(POWER_LIGHTING_CONFIG.restoreTransitionDurationMs);
    expect(lighting.getEffectiveOpacity()).toBe(
      POWER_LIGHTING_CONFIG.powerRestoredDarknessOpacity
    );

    lighting.reset();
    expect(lighting.getPowerState()).toBe('OFF');
    expect(lighting.getEffectiveOpacity()).toBe(
      POWER_LIGHTING_CONFIG.powerOffDarknessOpacity
    );
  });

  it('bloqueia feixe direcional da lanterna por paredes e portas fechadas, propagando ao abrir a porta', () => {
    const labDoorDef = SCHOOL_DOORS.find((d) => d.id === 'lab-door')!;
    const labDoor = new DoorModel(labDoorDef);

    // Jogador olhando para norte (-PI/2) logo abaixo da porta do laboratório
    const originX = 392;
    const originY = 298;

    const wallSegments = [
      ...rectToBoundarySegments({ x: 340, y: 252, width: 26, height: 56 }),
      ...rectToBoundarySegments({ x: 418, y: 252, width: 26, height: 56 }),
    ];

    const closedSegments = [
      ...wallSegments,
      ...rectToBoundarySegments(labDoor.getBounds()),
    ];
    const raysClosed = computeDirectionalBeamRays(
      originX,
      originY,
      -Math.PI / 2,
      220,
      55,
      closedSegments,
      72
    );
    const centerClosed = raysClosed[Math.floor(raysClosed.length / 2)];
    expect(centerClosed.dist).toBeLessThan(35);

    const quads = buildShadowQuadsFromRays(
      originX,
      originY,
      raysClosed,
      220,
      false
    );
    expect(quads.length).toBeGreaterThan(0);

    // Abre a porta: agora o feixe atravessa o vão até atingir 220 px (ou paredes internas além)
    labDoor.interact({ x: 384, y: 300, width: 16, height: 10 });
    const raysOpen = computeDirectionalBeamRays(
      originX,
      originY,
      -Math.PI / 2,
      220,
      55,
      wallSegments,
      72
    );
    const centerOpen = raysOpen[Math.floor(raysOpen.length / 2)];
    expect(centerOpen.dist).toBeCloseTo(220, 1);
  });

  it('calcula origem da lanterna próxima à mão para Lucas e Laura e impede vazamento através de paredes/portas', () => {
    for (const charId of ['lucas', 'laura'] as const) {
      const def = CHARACTER_CATALOG[charId];
      const spriteX = 595;
      const spriteY = 550;
      const body = {
        x: spriteX - def.physicsBody.width / 2,
        y: spriteY + 10,
        width: def.physicsBody.width,
        height: def.physicsBody.height,
      };

      const anchors = computePlayerFlashlightAnchors(
        spriteX,
        spriteY,
        body,
        def.visualScale
      );
      expect(anchors.safeAnchor.x).toBeCloseTo(spriteX, 4);
      expect(anchors.handBase.y).toBeGreaterThan(spriteY);
      expect(anchors.handBase.y).toBeLessThan(anchors.safeAnchor.y);

      const emitterOpen = computeFlashlightEmitterOrigin(
        anchors.safeAnchor.x,
        anchors.safeAnchor.y,
        anchors.handBase.x,
        anchors.handBase.y,
        0,
        [],
        6
      );
      expect(emitterOpen.x).toBeCloseTo(spriteX + 6, 4);
      expect(emitterOpen.y).toBeCloseTo(anchors.handBase.y, 4);

      // Parede horizontal logo acima dos pés (y = 556) enquanto o jogador mira para cima (-PI/2)
      const wallAboveFeet = rectToBoundarySegments({
        x: 560,
        y: 540,
        width: 80,
        height: 16,
      });
      const clampedEmitter = computeFlashlightEmitterOrigin(
        anchors.safeAnchor.x,
        anchors.safeAnchor.y,
        anchors.handBase.x,
        anchors.handBase.y,
        -Math.PI / 2,
        wallAboveFeet,
        6
      );
      // Não pode atravessar o lado oposto da parede (y < 556)
      expect(clampedEmitter.y).toBeGreaterThanOrEqual(556);
    }
  });

  it('converte ponteiro de tela para mundo corretamente com scroll != 0 e zoom != 1', () => {
    const camWidth = 960;
    const camHeight = 540;

    // Centro do canvas deve sempre cair no centro da câmera no mundo para qualquer zoom/scroll
    for (const zoom of [0.75, 1.5, 2.0]) {
      const scrollX = 240;
      const scrollY = 180;
      const centerWorld = screenPointerToWorld(
        camWidth / 2,
        camHeight / 2,
        scrollX,
        scrollY,
        zoom,
        camWidth,
        camHeight
      );
      expect(centerWorld.x).toBeCloseTo(scrollX + camWidth / 2, 4);
      expect(centerWorld.y).toBeCloseTo(scrollY + camHeight / 2, 4);

      // Canto inferior direito visível no zoom aplicado
      const edgeWorld = screenPointerToWorld(
        camWidth,
        camHeight,
        scrollX,
        scrollY,
        zoom,
        camWidth,
        camHeight
      );
      expect(edgeWorld.x).toBeCloseTo(
        scrollX + camWidth / 2 + camWidth / (2 * zoom),
        4
      );
      expect(edgeWorld.y).toBeCloseTo(
        scrollY + camHeight / 2 + camHeight / (2 * zoom),
        4
      );
    }
  });

  it('alinha darknessLayer e erase de lightBufferRT (origin 0,0) ao ponto exato da mão sem offset de 256px nem transform duplicada', () => {
    const BUFFER_SIZE = 512;
    const BUFFER_CENTER = BUFFER_SIZE / 2;
    const worldView = { x: 275, y: 370, width: 640, height: 360 };
    const layerRect = computeDarknessLayerRect(worldView, 16);

    expect(layerRect).toEqual({
      x: 259,
      y: 354,
      width: 672,
      height: 392,
    });

    const beamOriginX = 601.4;
    const beamOriginY = 555.2;
    const erasePos = worldOriginToBufferErasePosition(
      beamOriginX,
      beamOriginY,
      layerRect.x,
      layerRect.y,
      BUFFER_CENTER
    );

    // Com lightBufferRT.origin = (0, 0), o centro do buffer (256, 256) desenhado em erasePos
    // cai exatamente sobre beamOrigin no mundo (zero deslocamento de -256 px e zero offset duplo)
    const reconstructedWorldX = layerRect.x + erasePos.x + BUFFER_CENTER;
    const reconstructedWorldY = layerRect.y + erasePos.y + BUFFER_CENTER;

    expect(reconstructedWorldX).toBeCloseTo(beamOriginX, 6);
    expect(reconstructedWorldY).toBeCloseTo(beamOriginY, 6);
  });

  it('mantém direcionamento preciso nos 4 quadrantes (360°) e acompanha movimento simultâneo de jogador e câmera', () => {
    const lighting = new LightingModel(LIGHTING_CONFIG);
    const camWidth = 960;
    const camHeight = 540;
    const camZoom = 1.5;

    const quadrantTargets = [
      { screenX: 760, screenY: 270, expectedAngle: 0 }, // Leste (+X)
      { screenX: 480, screenY: 450, expectedAngle: Math.PI / 2 }, // Sul (+Y)
      { screenX: 200, screenY: 270, expectedAngle: Math.PI }, // Oeste (-X)
      { screenX: 480, screenY: 90, expectedAngle: -Math.PI / 2 }, // Norte (-Y)
    ];

    // Simulando jogador andando pelo pátio e câmera acompanhando com scroll variável
    const frames = [
      { playerX: 595, playerY: 550, scrollX: 115, scrollY: 280 },
      { playerX: 685, playerY: 612, scrollX: 205, scrollY: 342 },
      { playerX: 840, playerY: 480, scrollX: 360, scrollY: 210 },
    ];

    for (const frame of frames) {
      for (const quad of quadrantTargets) {
        const worldPoint = screenPointerToWorld(
          quad.screenX,
          quad.screenY,
          frame.scrollX,
          frame.scrollY,
          camZoom,
          camWidth,
          camHeight
        );
        const angle = Math.atan2(
          worldPoint.y - frame.playerY,
          worldPoint.x - frame.playerX
        );
        lighting.setOrigin(frame.playerX, frame.playerY, frame.playerX, frame.playerY);
        const state = lighting.getFlashlightState();
        state.collected = true;
        state.enabled = true;
        state.angle = angle;
        lighting.setFlashlightState(state);

        // Verifica que o ângulo calculado bate com o quadrante esperado
        const diff = Math.atan2(
          Math.sin(angle - quad.expectedAngle),
          Math.cos(angle - quad.expectedAngle)
        );
        expect(Math.abs(diff)).toBeLessThan(0.01);

        const rays = lighting.computeFlashlightRays([]);
        const midRay = rays[Math.floor(rays.length / 2)];
        expect(midRay.dist).toBeCloseTo(220, 1);
      }
    }
  });

  it('respeita estados de lanterna desligada, sem bateria, escondido, pausado e reinício de sessão', () => {
    const doors = SCHOOL_DOORS.map((d) => new DoorModel(d));
    const session = new GameSessionManager({
      characterId: 'laura',
      doors,
      wallLineOfSightSegments: [],
      getVisionBlockingSegments: () => [],
      startImmediately: true,
    });
    const lighting = new LightingModel(LIGHTING_CONFIG);

    // 1) Antes da coleta: feixe indisponível
    lighting.setFlashlightState(session.flashlight.getState());
    expect(lighting.isFlashlightUsable()).toBe(false);

    // 2) Coleta e liga com F
    session.flashlight.collect();
    session.toggleFlashlight();
    lighting.setFlashlightState(session.flashlight.getState());
    expect(lighting.isFlashlightUsable()).toBe(true);

    // 3) Pausa bloqueia dreno e preserva direção
    session.flashlight.aimAtPoint(595, 550, 750, 550);
    const batteryBeforePause = session.flashlight.getState().battery;
    session.addPauseReason('manual');
    session.step({
      deltaMs: 2000,
      playerPosition: { x: 595, y: 550 },
      playerBody: { x: 583, y: 560, width: 24, height: 14 },
      movementState: 'IDLE',
      wantsToRun: false,
      isMoving: false,
    });
    expect(session.flashlight.getState().battery).toBe(batteryBeforePause);
    session.removePauseReason('manual');

    // 4) Esconderijo força lanterna desligada e impede ligar
    session.flashlight.forceTurnOff();
    const toggleHidden = session.flashlight.toggle(true);
    expect(toggleHidden.changed).toBe(false);
    lighting.setFlashlightState(session.flashlight.getState());
    expect(lighting.isFlashlightUsable()).toBe(false);

    // 5) Bateria zerada impede lanterna de emitir feixe até recarga
    session.flashlight.toggle(false);
    session.flashlight.update(200_000, false);
    lighting.setFlashlightState(session.flashlight.getState());
    expect(session.flashlight.getState().battery).toBe(0);
    expect(lighting.isFlashlightUsable()).toBe(false);

    // Recarrega e religa
    session.flashlight.recharge(1);
    session.toggleFlashlight();
    lighting.setFlashlightState(session.flashlight.getState());
    expect(lighting.isFlashlightUsable()).toBe(true);

    // 6) Reinício limpa estado completamente
    session.reset(true);
    lighting.reset();
    lighting.setFlashlightState(session.flashlight.getState());
    expect(session.flashlight.isCollected()).toBe(false);
    expect(lighting.isFlashlightUsable()).toBe(false);
  });

  it('Grupo A (BUG-IMP04-002): aponta exatamente para direita, esquerda, cima, baixo e 4 diagonais para Lucas e Laura', () => {
    for (const charId of ['lucas', 'laura'] as const) {
      const def = CHARACTER_CATALOG[charId];
      const spriteX = 595;
      const spriteY = 550;
      const exactBody = {
        x: spriteX - def.physicsBody.width / 2,
        y: spriteY + 10,
        width: def.physicsBody.width,
        height: def.physicsBody.height,
      };
      const anchors = computePlayerFlashlightAnchors(
        spriteX,
        spriteY,
        exactBody,
        def.visualScale
      );

      const directions = [
        { label: 'direita', dx: 100, dy: 0, expectedDeg: 0 },
        { label: 'baixo', dx: 0, dy: 100, expectedDeg: 90 },
        { label: 'esquerda', dx: -100, dy: 0, expectedDeg: 180 },
        { label: 'cima', dx: 0, dy: -100, expectedDeg: -90 },
        { label: 'diag-SE', dx: 100, dy: 100, expectedDeg: 45 },
        { label: 'diag-SW', dx: -100, dy: 100, expectedDeg: 135 },
        { label: 'diag-NW', dx: -100, dy: -100, expectedDeg: -135 },
        { label: 'diag-NE', dx: 100, dy: -100, expectedDeg: -45 },
      ];

      for (const dir of directions) {
        const res = resolveFlashlightAimState({
          safeAnchor: anchors.safeAnchor,
          handBase: anchors.handBase,
          pointerWorld: {
            x: anchors.handBase.x + dir.dx,
            y: anchors.handBase.y + dir.dy,
          },
          previousAngleRad: 0,
          fallbackAngleRad: Math.PI / 2,
          hasValidPointer: true,
          blockingSegments: [],
        });

        const expectedRad = (dir.expectedDeg * Math.PI) / 180;
        const angularDiff = Math.abs(
          Math.atan2(
            Math.sin(res.aimAngleRad - expectedRad),
            Math.cos(res.aimAngleRad - expectedRad)
          )
        );
        expect(
          angularDiff,
          `${charId} ${dir.label} deve apontar para ${dir.expectedDeg}°`
        ).toBeLessThan(1e-6);

        // Emissor deve avançar no sentido exato do cursor, sem inversão 180°
        expect(res.beamOrigin.x - anchors.handBase.x).toBeCloseTo(
          Math.cos(expectedRad) * 6,
          4
        );
        expect(res.beamOrigin.y - anchors.handBase.y).toBeCloseTo(
          Math.sin(expectedRad) * 6,
          4
        );
      }
    }
  });

  it('Grupo A (BUG-IMP04-002): evita inversão 180° por overshoot quando mouse está próximo/coincidente ao emissor e preserva ângulo no deadzone', () => {
    const anchors = computePlayerFlashlightAnchors(
      595,
      550,
      { x: 583, y: 560, width: 24, height: 14 },
      0.65
    );

    // Mouse 4 px à esquerda de handBase (< 6 px de offset): antigo algoritmo de 2 passos invertia para 0 rad (+X)!
    const nearLeft = resolveFlashlightAimState({
      safeAnchor: anchors.safeAnchor,
      handBase: anchors.handBase,
      pointerWorld: { x: anchors.handBase.x - 4, y: anchors.handBase.y },
      previousAngleRad: 0,
      fallbackAngleRad: Math.PI / 2,
      hasValidPointer: true,
      blockingSegments: [],
    });
    expect(nearLeft.usedDeadzoneFallback).toBe(false);
    expect(Math.cos(nearLeft.aimAngleRad)).toBeCloseTo(-1, 6);

    // Mouse exatamente sobre o emissor (+6 px à direita) mantém 0 rad sem inversão
    const onEmitter = resolveFlashlightAimState({
      safeAnchor: anchors.safeAnchor,
      handBase: anchors.handBase,
      pointerWorld: { x: anchors.handBase.x + 6, y: anchors.handBase.y },
      previousAngleRad: -Math.PI / 2,
      fallbackAngleRad: Math.PI / 2,
      hasValidPointer: true,
      blockingSegments: [],
    });
    expect(onEmitter.usedDeadzoneFallback).toBe(false);
    expect(onEmitter.aimAngleRad).toBeCloseTo(0, 6);

    // Mouse coincidente com handBase (dentro do deadzone <= 2 px) preserva última orientação válida
    const prevAngle = -Math.PI / 4;
    const exactCenter = resolveFlashlightAimState({
      safeAnchor: anchors.safeAnchor,
      handBase: anchors.handBase,
      pointerWorld: { x: anchors.handBase.x + 0.5, y: anchors.handBase.y - 0.5 },
      previousAngleRad: prevAngle,
      fallbackAngleRad: Math.PI / 2,
      hasValidPointer: true,
      blockingSegments: [],
    });
    expect(exactCenter.usedDeadzoneFallback).toBe(true);
    expect(exactCenter.aimAngleRad).toBe(prevAngle);
  });

  it('Grupo A (BUG-IMP04-002): mantém mira correta com mouse parado na tela enquanto jogador anda e câmera aplica scroll/zoom', () => {
    const camWidth = 960;
    const camHeight = 540;
    const zoom = 1.5;

    // Jogador caminhando para a esquerda (fallbackAngle = PI), mas mouse parado à direita na tela
    const screenPointer = { x: camWidth * 0.8, y: camHeight * 0.5 };
    const positions = [
      { x: 595, y: 550, scrollX: 115, scrollY: 280 },
      { x: 555, y: 550, scrollX: 75, scrollY: 280 },
      { x: 515, y: 550, scrollX: 35, scrollY: 280 },
    ];

    for (const pos of positions) {
      const pointerWorld = screenPointerToWorld(
        screenPointer.x,
        screenPointer.y,
        pos.scrollX,
        pos.scrollY,
        zoom,
        camWidth,
        camHeight
      );
      const anchors = computePlayerFlashlightAnchors(
        pos.x,
        pos.y,
        { x: pos.x - 12, y: pos.y + 10, width: 24, height: 14 },
        0.65
      );
      const res = resolveFlashlightAimState({
        safeAnchor: anchors.safeAnchor,
        handBase: anchors.handBase,
        pointerWorld,
        previousAngleRad: Math.PI,
        fallbackAngleRad: Math.PI, // andando para esquerda não deve inverter a mira à direita
        hasValidPointer: true,
        blockingSegments: [],
      });

      // Como o mouse está à direita do centro, o feixe aponta para a direita (~0 rad), mesmo andando para esquerda
      expect(Math.cos(res.aimAngleRad)).toBeGreaterThan(0.95);
    }
  });
});


