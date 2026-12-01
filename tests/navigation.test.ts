import { describe, expect, it } from 'vitest';
import { STATIC_COLLIDERS } from '../src/game/config/collisionConfig';
import { SCHOOL_DOORS } from '../src/game/config/doorConfig';
import {
  NAVIGATION_CELL_SIZE,
  ROOM_WAYPOINTS,
  VIGIA_NAVIGATION_CLEARANCE,
} from '../src/game/config/navigationConfig';
import { SCHOOL_WORLD_CONFIG } from '../src/game/config/worldConfig';
import { DoorModel } from '../src/game/entities/doorModel';
import { NavigationGrid } from '../src/game/systems/navigation/NavigationGrid';
import { findPath } from '../src/game/systems/navigation/pathfinding';

function setupNavigation(openCommonDoors = false) {
  const doors = SCHOOL_DOORS.map((def) => new DoorModel(def));
  if (openCommonDoors) {
    for (const door of doors) {
      if (door.getState() === 'CLOSED') {
        door.setStateForTesting('OPEN');
      }
    }
  }
  const grid = new NavigationGrid({
    staticColliders: STATIC_COLLIDERS,
    doors,
  });
  return { doors, grid };
}

describe('Grade de navegação e algoritmo A*', () => {
  it('converte coordenadas mundo <-> grade e rejeita posições inválidas', () => {
    const { grid } = setupNavigation();
    expect(grid.cellSize).toBe(NAVIGATION_CELL_SIZE);

    const coord = grid.worldToGrid(595, 550);
    expect(coord).not.toBeNull();
    expect(grid.isWalkable(coord!.column, coord!.row)).toBe(true);

    const world = grid.gridToWorld(coord!.column, coord!.row);
    expect(world).not.toBeNull();
    expect(Math.abs(world!.x - 595)).toBeLessThanOrEqual(grid.cellSize);
    expect(Math.abs(world!.y - 550)).toBeLessThanOrEqual(grid.cellSize);

    expect(grid.worldToGrid(-10, 100)).toBeNull();
    expect(grid.worldToGrid(SCHOOL_WORLD_CONFIG.width + 5, 100)).toBeNull();
    expect(grid.gridToWorld(-1, 0)).toBeNull();
    expect(grid.isWalkable(9999, 9999)).toBe(false);
  });

  it('bloqueia células ocupadas por paredes/móveis e rejeita caminhos com origem ou destino inválidos', () => {
    const { grid } = setupNavigation(true);

    // Dentro de parede sólida (parede norte da biblioteca)
    expect(grid.isWorldWalkable(520, 26)).toBe(false);
    // Origem inválida / destino bloqueado
    expect(
      findPath({ x: -5, y: 100 }, ROOM_WAYPOINTS.corridors, grid).found
    ).toBe(false);
    expect(
      findPath(ROOM_WAYPOINTS['classroom-01'], { x: 520, y: 26 }, grid).found
    ).toBe(false);
  });

  it('valida conectividade real entre Sala 01, corredores, biblioteca, laboratório, sala elétrica e pátio', () => {
    const { doors, grid } = setupNavigation(false);
    const c1Door = doors.find((d) => d.id === 'classroom-01-door')!;
    const labDoor = doors.find((d) => d.id === 'lab-door')!;
    const elecDoor = doors.find((d) => d.id === 'electrical-door')!;
    const c2Door = doors.find((d) => d.id === 'classroom-02-door')!;

    // Com a porta da Sala 01 fechada, não há caminho para os corredores
    expect(
      findPath(ROOM_WAYPOINTS['classroom-01'], ROOM_WAYPOINTS.corridors, grid)
        .found
    ).toBe(false);

    // Ao abrir Sala 01, o caminho até os corredores, biblioteca (já aberta), pátio e área do portão passa a existir
    c1Door.setStateForTesting('OPEN');
    grid.updateDoorRegion(c1Door);

    const pathToCorridors = findPath(
      ROOM_WAYPOINTS['classroom-01'],
      ROOM_WAYPOINTS.corridors,
      grid
    );
    expect(pathToCorridors.found).toBe(true);
    expect(pathToCorridors.points.length).toBeGreaterThan(5);

    // Nenhum ponto do caminho pode estar fora do mapa ou em célula bloqueada
    for (const cell of pathToCorridors.cells) {
      expect(grid.isWalkable(cell.column, cell.row)).toBe(true);
    }

    expect(
      findPath(ROOM_WAYPOINTS.corridors, ROOM_WAYPOINTS.library, grid).found
    ).toBe(true);
    expect(
      findPath(ROOM_WAYPOINTS.corridors, ROOM_WAYPOINTS.courtyard, grid).found
    ).toBe(true);
    expect(
      findPath(ROOM_WAYPOINTS.corridors, ROOM_WAYPOINTS['main-gate-area'], grid)
        .found
    ).toBe(true);

    // Abre laboratório, sala elétrica e sala 02
    labDoor.setStateForTesting('OPEN');
    elecDoor.setStateForTesting('OPEN');
    c2Door.setStateForTesting('OPEN');
    grid.updateDoorRegion(labDoor);
    grid.updateDoorRegion(elecDoor);
    grid.updateDoorRegion(c2Door);

    expect(
      findPath(ROOM_WAYPOINTS.corridors, ROOM_WAYPOINTS['computer-lab'], grid)
        .found
    ).toBe(true);
    expect(
      findPath(
        ROOM_WAYPOINTS.corridors,
        ROOM_WAYPOINTS['electrical-room'],
        grid
      ).found
    ).toBe(true);
    expect(
      findPath(ROOM_WAYPOINTS.corridors, ROOM_WAYPOINTS['classroom-02'], grid)
        .found
    ).toBe(true);
  });

  it('mantém Diretoria e área externa além do portão isoladas enquanto trancadas', () => {
    const { doors, grid } = setupNavigation(true);
    const officeDoor = doors.find((d) => d.id === 'office-door')!;
    const mainGate = doors.find((d) => d.id === 'main-gate')!;

    expect(
      findPath(ROOM_WAYPOINTS.corridors, ROOM_WAYPOINTS.office, grid).found
    ).toBe(false);
    expect(
      findPath(ROOM_WAYPOINTS['main-gate-area'], { x: 836, y: 920 }, grid).found
    ).toBe(false);

    // Simulação controlada de desbloqueio futuro valida a acessibilidade arquitetural
    officeDoor.setStateForTesting('OPEN');
    mainGate.setStateForTesting('OPEN');
    grid.updateDoorRegion(officeDoor);
    grid.updateDoorRegion(mainGate);

    expect(
      findPath(ROOM_WAYPOINTS.corridors, ROOM_WAYPOINTS.office, grid).found
    ).toBe(true);
    expect(
      findPath(ROOM_WAYPOINTS['main-gate-area'], { x: 836, y: 920 }, grid).found
    ).toBe(true);
  });

  it('impede corte diagonal de quinas bloqueadas e considera folga física de entidade maior', () => {
    const tightWall = [
      {
        id: 'narrow-wall-top',
        kind: 'wall' as const,
        x: 0,
        y: 0,
        width: 120,
        height: 40,
        blocksMovement: true,
        blocksVision: true,
      },
      {
        id: 'narrow-wall-bottom',
        kind: 'wall' as const,
        x: 0,
        y: 52,
        width: 120,
        height: 40,
        blocksMovement: true,
        blocksVision: true,
      },
    ];

    // Passagem tem 12 px de altura: menor que VIGIA_NAVIGATION_CLEARANCE (20x14)
    const vigiaGrid = new NavigationGrid({
      worldWidth: 160,
      worldHeight: 120,
      cellSize: 8,
      clearance: VIGIA_NAVIGATION_CLEARANCE,
      staticColliders: tightWall,
    });
    expect(vigiaGrid.isWorldWalkable(60, 46)).toBe(false);

    // Teste anti-corte diagonal em quina de duas células bloqueadas em X
    const diagWallGrid = new NavigationGrid({
      worldWidth: 64,
      worldHeight: 64,
      cellSize: 8,
      clearance: { width: 8, height: 8, margin: 0 },
      staticColliders: [
        {
          id: 'corner-a',
          kind: 'wall',
          x: 24,
          y: 16,
          width: 8,
          height: 8,
          blocksMovement: true,
          blocksVision: true,
        },
        {
          id: 'corner-b',
          kind: 'wall',
          x: 16,
          y: 24,
          width: 8,
          height: 8,
          blocksMovement: true,
          blocksVision: true,
        },
      ],
    });

    const cornerPath = findPath({ x: 20, y: 20 }, { x: 28, y: 28 }, diagWallGrid);
    expect(cornerPath.found).toBe(true);
    // Não pode pular diretamente em diagonal entre (2,2) e (3,3) através da quina bloqueada
    expect(cornerPath.cells.length).toBeGreaterThan(2);
  });
});
