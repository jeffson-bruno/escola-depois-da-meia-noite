import { describe, expect, it } from 'vitest';
import { STATIC_COLLIDERS } from '../src/game/config/collisionConfig';
import { SCHOOL_DOORS } from '../src/game/config/doorConfig';
import { DoorModel } from '../src/game/entities/doorModel';
import { findNearestValidDoor } from '../src/game/systems/interaction/interactionLogic';
import { NavigationGrid } from '../src/game/systems/navigation/NavigationGrid';
import { rectToBoundarySegments } from '../src/game/systems/collision/collisionGeometry';

function createDoors(): DoorModel[] {
  return SCHOOL_DOORS.map((def) => new DoorModel(def));
}

describe('Sistema de portas e interações', () => {
  it('inicializa portas comuns, Diretoria e Portão Principal nos estados corretos', () => {
    const doors = createDoors();
    const byId = new Map(doors.map((d) => [d.id, d]));

    expect(byId.get('classroom-01-door')?.getState()).toBe('CLOSED');
    expect(byId.get('library-door')?.getState()).toBe('OPEN');
    expect(byId.get('office-door')?.getState()).toBe('LOCKED');
    expect(byId.get('office-door')?.definition.requiredItemId).toBe('office_key');
    expect(byId.get('main-gate')?.getState()).toBe('LOCKED');
    expect(byId.get('main-gate')?.definition.requiredItemId).toBe('gate_key');
  });

  it('bloqueia movimento quando fechada ou trancada e libera quando aberta', () => {
    const labDoor = new DoorModel(
      SCHOOL_DOORS.find((d) => d.id === 'lab-door')!
    );
    const farPlayer = { x: 380, y: 230, width: 16, height: 10 };

    expect(labDoor.isBlockingMovement()).toBe(true);
    const openResult = labDoor.interact(farPlayer);
    expect(openResult.changed).toBe(true);
    expect(labDoor.getState()).toBe('OPEN');
    expect(labDoor.isBlockingMovement()).toBe(false);

    const closeResult = labDoor.interact(farPlayer);
    expect(closeResult.changed).toBe(true);
    expect(labDoor.getState()).toBe('CLOSED');
    expect(labDoor.isBlockingMovement()).toBe(true);
  });

  it('mantém Diretoria e Portão Principal trancados sem chave e exibe mensagens corretas', () => {
    const doors = createDoors();
    const officeDoor = doors.find((d) => d.id === 'office-door')!;
    const mainGate = doors.find((d) => d.id === 'main-gate')!;
    const player = { x: 1280, y: 312, width: 16, height: 10 };

    const officeAttempt = officeDoor.interact(player, false);
    expect(officeAttempt.changed).toBe(false);
    expect(officeDoor.getState()).toBe('LOCKED');
    expect(officeDoor.isBlockingMovement()).toBe(true);
    expect(officeAttempt.message).toBe(
      'A porta da diretoria está trancada. Você precisa encontrar a chave.'
    );

    const gateAttempt = mainGate.interact(
      { x: 830, y: 830, width: 16, height: 10 },
      false
    );
    expect(gateAttempt.changed).toBe(false);
    expect(mainGate.getState()).toBe('LOCKED');
    expect(gateAttempt.message).toBe('O portão principal está trancado.');
  });

  it('rejeita interações fora de alcance ou através de paredes sólidas', () => {
    const doors = createDoors();
    const wallSegments = STATIC_COLLIDERS.filter(
      (c) => c.kind === 'wall' || c.kind === 'boundary'
    ).flatMap(rectToBoundarySegments);

    // Muito distante de qualquer porta (meio do pátio central)
    const farBody = { x: 740, y: 490, width: 16, height: 10 };
    expect(findNearestValidDoor(farBody, doors, wallSegments)).toBeNull();

    // Do outro lado de uma parede sólida da Sala 01 (corredor norte, y = 365 vs porta y = 532)
    const acrossWallBody = { x: 630, y: 365, width: 16, height: 10 };
    expect(findNearestValidDoor(acrossWallBody, doors, wallSegments)).toBeNull();

    // Em frente à porta da Sala 01 dentro do alcance de 40 px
    const nearC1Door = { x: 630, y: 520, width: 16, height: 10 };
    const candidate = findNearestValidDoor(nearC1Door, doors, wallSegments);
    expect(candidate?.model.id).toBe('classroom-01-door');
  });

  it('impede fechar uma porta sobre o corpo físico do jogador e restaura no reinício', () => {
    const c1Door = new DoorModel(
      SCHOOL_DOORS.find((d) => d.id === 'classroom-01-door')!
    );

    // Abre enquanto jogador está ao lado
    c1Door.interact({ x: 630, y: 515, width: 16, height: 10 });
    expect(c1Door.getState()).toBe('OPEN');

    // Tenta fechar com o jogador dentro do vão
    const blockedClose = c1Door.interact({
      x: 630,
      y: 534,
      width: 16,
      height: 10,
    });
    expect(blockedClose.changed).toBe(false);
    expect(c1Door.getState()).toBe('OPEN');

    // Reinício restaura o estado inicial CLOSED
    c1Door.reset();
    expect(c1Door.getState()).toBe('CLOSED');
  });

  it('atualiza dinamicamente a grade de navegação ao abrir e fechar uma porta', () => {
    const doors = createDoors();
    const c1Door = doors.find((d) => d.id === 'classroom-01-door')!;
    const grid = new NavigationGrid({
      staticColliders: STATIC_COLLIDERS,
      doors,
    });

    const doorwayCell = grid.worldToGrid(637, 539)!;
    expect(grid.isWalkable(doorwayCell.column, doorwayCell.row)).toBe(false);

    c1Door.interact({ x: 630, y: 515, width: 16, height: 10 });
    grid.updateDoorRegion(c1Door);
    expect(grid.isWalkable(doorwayCell.column, doorwayCell.row)).toBe(true);

    c1Door.interact({ x: 630, y: 515, width: 16, height: 10 });
    grid.updateDoorRegion(c1Door);
    expect(grid.isWalkable(doorwayCell.column, doorwayCell.row)).toBe(false);
  });

  it('destranca a Diretoria com a chave e impede que fechar a porta a torne trancada novamente', () => {
    const officeDoor = new DoorModel(
      SCHOOL_DOORS.find((d) => d.id === 'office-door')!
    );
    const outsidePlayer = { x: 1300, y: 310, width: 16, height: 10 };

    const unlockRes = officeDoor.interact(outsidePlayer, true);
    expect(unlockRes.changed).toBe(true);
    expect(unlockRes.unlocked).toBe(true);
    expect(officeDoor.getState()).toBe('OPEN');
    expect(officeDoor.isUnlocked()).toBe(true);

    const closeRes = officeDoor.interact(outsidePlayer, false);
    expect(closeRes.changed).toBe(true);
    expect(officeDoor.getState()).toBe('CLOSED');
    expect(officeDoor.isUnlocked()).toBe(true);

    const reopenRes = officeDoor.interact(outsidePlayer, false);
    expect(reopenRes.changed).toBe(true);
    expect(officeDoor.getState()).toBe('OPEN');

    officeDoor.reset();
    expect(officeDoor.getState()).toBe('LOCKED');
    expect(officeDoor.isUnlocked()).toBe(false);
  });
});

