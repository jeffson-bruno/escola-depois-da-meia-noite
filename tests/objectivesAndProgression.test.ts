import { describe, expect, it } from 'vitest';
import { STATIC_COLLIDERS } from '../src/game/config/collisionConfig';
import { SCHOOL_DOORS } from '../src/game/config/doorConfig';
import {
  ELECTRICAL_PANEL_CONFIG,
  EXIT_ZONE_CONFIG,
  HIDING_SPOT_CONFIG,
} from '../src/game/config/hidingSpotConfig';
import { ITEM_SPAWN_CONFIG } from '../src/game/config/itemSpawnConfig';
import { SCHOOL_WORLD_CONFIG } from '../src/game/config/worldConfig';
import { DoorModel } from '../src/game/entities/doorModel';
import {
  distancePointToRect,
  rectToBoundarySegments,
} from '../src/game/systems/collision/collisionGeometry';
import { hasLineOfSightToRect } from '../src/game/systems/interaction/interactionLogic';
import { NavigationGrid } from '../src/game/systems/navigation/NavigationGrid';
import { findPath } from '../src/game/systems/navigation/pathfinding';
import { GameSessionManager } from '../src/game/systems/session/GameSessionManager';

function createSession(): {
  session: GameSessionManager;
  doors: DoorModel[];
  victories: number[];
} {
  const doors = SCHOOL_DOORS.map((d) => new DoorModel(d));
  const wallSegments = STATIC_COLLIDERS.filter(
    (c) => c.kind === 'wall' || c.kind === 'boundary'
  ).flatMap(rectToBoundarySegments);

  const victories: number[] = [];
  const session = new GameSessionManager({
    characterId: 'lucas',
    doors,
    wallLineOfSightSegments: wallSegments,
    startImmediately: true,
    onVictory: (summary) => {
      victories.push(summary.completionTimeMs);
    },
  });

  return { session, doors, victories };
}

function bodyAt(x: number, y: number) {
  return { x: x - 8, y: y - 5, width: 16, height: 10 };
}

describe('Alcançabilidade física, energia, esconderijos, objetivos, vitória e integração', () => {
  it('garante que todos os itens essenciais, quadro elétrico, esconderijos e saída são alcançáveis via A* a partir do spawn', () => {
    const doors = SCHOOL_DOORS.map((d) => new DoorModel(d));
    // Abre todas as portas para verificar topologia de acesso completo da escola
    for (const d of doors) {
      d.setStateForTesting('OPEN');
    }

    const wallSegments = STATIC_COLLIDERS.filter(
      (c) => c.kind === 'wall' || c.kind === 'boundary'
    ).flatMap(rectToBoundarySegments);

    const grid = new NavigationGrid({
      staticColliders: STATIC_COLLIDERS,
      doors,
    });

    const spawn = SCHOOL_WORLD_CONFIG.spawn;
    const findWalkableInteractionPoint = (
      targetX: number,
      targetY: number,
      targetW: number,
      targetH: number,
      maxDist: number
    ) => {
      const targetRect = {
        x: targetX - targetW / 2,
        y: targetY - targetH / 2,
        width: targetW,
        height: targetH,
      };
      for (let r = 8; r <= maxDist; r += 6) {
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          const px = targetX + Math.cos(ang) * r;
          const py = targetY + Math.sin(ang) * r;
          if (!grid.isWorldWalkable(px, py)) continue;
          if (distancePointToRect(px, py, targetRect) > maxDist) continue;
          if (!hasLineOfSightToRect({ x: px, y: py }, targetRect, wallSegments)) {
            continue;
          }
          const path = findPath(spawn, { x: px, y: py }, grid);
          if (path.found) {
            return { x: px, y: py };
          }
        }
      }
      return null;
    };

    for (const item of ITEM_SPAWN_CONFIG) {
      const pt = findWalkableInteractionPoint(
        item.x,
        item.y,
        item.width,
        item.height,
        item.interactionRadius
      );
      expect(pt, `Item ${item.spawnId} deve ser alcançável`).not.toBeNull();
    }

    const panelCenter = {
      x:
        ELECTRICAL_PANEL_CONFIG.bounds.x +
        ELECTRICAL_PANEL_CONFIG.bounds.width / 2,
      y:
        ELECTRICAL_PANEL_CONFIG.bounds.y +
        ELECTRICAL_PANEL_CONFIG.bounds.height / 2,
    };
    const panelPt = findWalkableInteractionPoint(
      panelCenter.x,
      panelCenter.y,
      ELECTRICAL_PANEL_CONFIG.bounds.width,
      ELECTRICAL_PANEL_CONFIG.bounds.height,
      ELECTRICAL_PANEL_CONFIG.interactionDistance
    );
    expect(panelPt, 'Quadro elétrico deve ser alcançável').not.toBeNull();

    for (const spot of HIDING_SPOT_CONFIG) {
      expect(
        grid.isWorldWalkable(spot.exitX, spot.exitY),
        `Saída do esconderijo ${spot.id} deve estar em célula livre`
      ).toBe(true);
      const pathExit = findPath(spawn, { x: spot.exitX, y: spot.exitY }, grid);
      expect(
        pathExit.found,
        `Esconderijo ${spot.id} deve ser alcançável a partir do spawn`
      ).toBe(true);
    }

    const exitCenter = {
      x: EXIT_ZONE_CONFIG.x + EXIT_ZONE_CONFIG.width / 2,
      y: EXIT_ZONE_CONFIG.y + EXIT_ZONE_CONFIG.height / 2,
    };
    expect(findPath(spawn, exitCenter, grid).found).toBe(true);
  });

  it('esconderijos desligam lanterna, bloqueiam ações/movimento e validam segurança da saída', () => {
    const { session } = createSession();
    const spot = HIDING_SPOT_CONFIG[0];

    // Coleta e liga lanterna
    const flash = ITEM_SPAWN_CONFIG.find((i) => i.spawnId === 'spawn-flashlight')!;
    session.interactPrimary(bodyAt(flash.x, flash.y + 20));
    session.toggleFlashlight();
    expect(session.flashlight.isEnabled()).toBe(true);

    // Fora do alcance rejeitado
    const farEnter = session.toggleHiding(bodyAt(595, 550));
    expect(farEnter.changed).toBe(false);

    // Entrada válida no esconderijo desliga a lanterna
    const validEnter = session.toggleHiding(bodyAt(spot.exitX, spot.exitY));
    expect(validEnter.changed).toBe(true);
    expect(validEnter.isHidden).toBe(true);
    expect(session.hiding.isHidden()).toBe(true);
    expect(session.flashlight.isEnabled()).toBe(false);

    // Enquanto escondido, não interage com itens/portas
    expect(session.interactPrimary(bodyAt(spot.exitX, spot.exitY)).handled).toBe(
      false
    );

    // Saída bloqueada preserva estado escondido e não teleporta
    const blockedExit = session.toggleHiding(bodyAt(spot.x, spot.y), () => false);
    expect(blockedExit.changed).toBe(false);
    expect(session.hiding.isHidden()).toBe(true);

    // Saída válida posiciona em exitX/exitY e mantém lanterna desligada
    const okExit = session.toggleHiding(bodyAt(spot.x, spot.y), () => true);
    expect(okExit.changed).toBe(true);
    expect(okExit.teleportTo).toEqual({ x: spot.exitX, y: spot.exitY });
    expect(session.flashlight.isEnabled()).toBe(false);

    // Reinício limpa estado
    session.toggleHiding(bodyAt(spot.exitX, spot.exitY));
    session.reset(true);
    expect(session.hiding.isHidden()).toBe(false);
  });

  it('executa a progressão linear completa até a tela de vitória e restaura no reinício', () => {
    const { session, victories } = createSession();

    // 1. Lanterna (OBJ-01)
    const flash = ITEM_SPAWN_CONFIG.find((i) => i.spawnId === 'spawn-flashlight')!;
    session.interactPrimary(bodyAt(flash.x, flash.y + 20));
    expect(session.objectives.isCompleted('OBJ-01')).toBe(true);

    // 2. Chave da Diretoria na Biblioteca (OBJ-02)
    const offKey = ITEM_SPAWN_CONFIG.find((i) => i.spawnId === 'spawn-office-key')!;
    session.interactPrimary(bodyAt(offKey.x + 28, offKey.y));
    expect(session.objectives.isCompleted('OBJ-02')).toBe(true);

    // 3. Desbloqueia Diretoria (OBJ-03)
    session.interactPrimary(bodyAt(1312, 296));
    expect(session.objectives.isCompleted('OBJ-03')).toBe(true);

    // 4. Chave do Portão na Diretoria (OBJ-04)
    const gateKey = ITEM_SPAWN_CONFIG.find((i) => i.spawnId === 'spawn-gate-key')!;
    session.interactPrimary(bodyAt(gateKey.x, gateKey.y + 24));
    expect(session.objectives.isCompleted('OBJ-04')).toBe(true);

    // Sem energia, portão NÃO abre mesmo com gate_key
    const gateNoPower = session.interactPrimary(bodyAt(837, 845));
    expect(gateNoPower.message).toMatch(/sem energia/i);
    expect(session.objectives.isCompleted('OBJ-07')).toBe(false);

    // Tentativa no quadro sem fusível é rejeitada
    const panelFail = session.interactPrimary(bodyAt(1448, 200));
    expect(panelFail.powerRestoredNow).toBe(false);
    expect(session.power.getState()).toBe('OFF');

    // 5. Fusível no Lab (OBJ-05)
    const fuse = ITEM_SPAWN_CONFIG.find((i) => i.spawnId === 'spawn-fuse')!;
    session.interactPrimary(bodyAt(fuse.x + 28, fuse.y));
    expect(session.objectives.isCompleted('OBJ-05')).toBe(true);

    // 6. Quadro Elétrico (OBJ-06) consome exatamente 1 fusível e restaura energia
    const panelOk = session.interactPrimary(bodyAt(1448, 200));
    expect(panelOk.powerRestoredNow).toBe(true);
    expect(session.power.getState()).toBe('RESTORED');
    expect(session.inventory.hasItem('fuse')).toBe(false);
    expect(session.objectives.isCompleted('OBJ-06')).toBe(true);

    // Reinteração no quadro não consome itens adicionais
    const panelRepeat = session.interactPrimary(bodyAt(1448, 200));
    expect(panelRepeat.powerRestoredNow).toBe(false);

    // 7. Desbloqueia Portão Principal (OBJ-07) — abrir o portão ainda NÃO vence
    session.interactPrimary(bodyAt(837, 845));
    expect(session.objectives.isCompleted('OBJ-07')).toBe(true);
    expect(session.getPhase()).toBe('PLAYING');
    expect(victories.length).toBe(0);

    // Avança tempo real antes de sair
    session.step({
      deltaMs: 5000,
      playerPosition: { x: 837, y: 850 },
      playerBody: bodyAt(837, 850),
      movementState: 'WALK',
      wantsToRun: false,
      isMoving: true,
    });
    expect(session.getPhase()).toBe('PLAYING');

    // 8. Atravessa região de saída -> VICTORY emitida uma única vez e cronômetro para
    const stepWin = session.step({
      deltaMs: 100,
      playerPosition: { x: 837, y: 912 },
      playerBody: bodyAt(837, 912),
      movementState: 'WALK',
      wantsToRun: false,
      isMoving: true,
    });
    expect(stepWin.victoryAchievedNow).toBe(true);
    expect(session.getPhase()).toBe('VICTORY');
    expect(session.objectives.isCompleted('OBJ-08')).toBe(true);
    expect(victories.length).toBe(1);

    const timeAtWin = session.getHudSnapshot().elapsedTimeMs;
    // Chamadas extras não duplicam vitória nem avançam cronômetro
    session.step({
      deltaMs: 3000,
      playerPosition: { x: 837, y: 915 },
      playerBody: bodyAt(837, 915),
      movementState: 'WALK',
      wantsToRun: false,
      isMoving: true,
    });
    expect(victories.length).toBe(1);
    expect(session.getHudSnapshot().elapsedTimeMs).toBe(timeAtWin);

    // Reinício restaura sessão limpa
    session.reset(true);
    expect(session.getPhase()).toBe('PLAYING');
    expect(session.power.getState()).toBe('OFF');
    expect(session.inventory.isEmpty()).toBe(true);
    expect(session.objectives.getSnapshot().completedCount).toBe(0);
    expect(session.getHudSnapshot().elapsedTimeMs).toBe(0);
  });

  it('suporta ordem alternativa de exploração (fusível e energia antes da chave da diretoria)', () => {
    const { session, victories } = createSession();

    // Tenta abrir portão só com energia restaurada (sem gate_key)
    const fuse = ITEM_SPAWN_CONFIG.find((i) => i.spawnId === 'spawn-fuse')!;
    session.interactPrimary(bodyAt(fuse.x + 28, fuse.y));
    expect(session.objectives.isCompleted('OBJ-05')).toBe(true);

    session.interactPrimary(bodyAt(1448, 200));
    expect(session.power.getState()).toBe('RESTORED');
    expect(session.objectives.isCompleted('OBJ-06')).toBe(true);

    const gateNoKey = session.interactPrimary(bodyAt(837, 845));
    expect(gateNoKey.message).toMatch(/precisa encontrar a chave/i);

    // Chave da diretoria -> Diretoria -> Chave do portão -> Portão -> Saída
    const offKey = ITEM_SPAWN_CONFIG.find((i) => i.spawnId === 'spawn-office-key')!;
    session.interactPrimary(bodyAt(offKey.x + 28, offKey.y));
    session.interactPrimary(bodyAt(1312, 296));

    const gateKey = ITEM_SPAWN_CONFIG.find((i) => i.spawnId === 'spawn-gate-key')!;
    session.interactPrimary(bodyAt(gateKey.x, gateKey.y + 24));
    session.interactPrimary(bodyAt(837, 845));

    const winStep = session.step({
      deltaMs: 100,
      playerPosition: { x: 837, y: 912 },
      playerBody: bodyAt(837, 912),
      movementState: 'WALK',
      wantsToRun: false,
      isMoving: true,
    });

    expect(winStep.victoryAchievedNow).toBe(true);
    expect(session.getPhase()).toBe('VICTORY');
    expect(victories.length).toBe(1);
    expect(session.getVigiaQuerySnapshot().powerState).toBe('RESTORED');
  });
});
