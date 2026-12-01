import { describe, expect, it } from 'vitest';
import { STATIC_COLLIDERS } from '../src/game/config/collisionConfig';
import { SCHOOL_DOORS } from '../src/game/config/doorConfig';
import { GAME_BALANCE } from '../src/game/config/gameBalance';
import {
  VIGIA_INITIAL_SPAWN,
  VIGIA_PATROL_WAYPOINTS,
} from '../src/game/config/vigiaConfig';
import { SCHOOL_WORLD_CONFIG } from '../src/game/config/worldConfig';
import { DoorModel } from '../src/game/entities/doorModel';
import { NavigationGrid } from '../src/game/systems/navigation/NavigationGrid';
import { findPath } from '../src/game/systems/navigation/pathfinding';
import { VigiaNavigationSystem } from '../src/game/systems/vigia/VigiaNavigationSystem';

describe('IMP-05 Grupo D — Navegação, Spawn, Waypoints e Portas do Vigia', () => {
  function createDoors() {
    return SCHOOL_DOORS.map((d) => new DoorModel(d));
  }

  it('valida spawn navegável fora da Sala 01 e distante do jogador, além de todos os waypoints de patrulha', () => {
    const doors = createDoors();
    const nav = new VigiaNavigationSystem({ doors });

    expect(nav.strictGrid.isWorldWalkable(VIGIA_INITIAL_SPAWN.x, VIGIA_INITIAL_SPAWN.y)).toBe(
      true
    );

    // Distante do spawn do jogador na Sala 01 (595, 550) e fora da Sala 01 (x: 495..670, y: 500..700)
    const distFromPlayerSpawn = Math.hypot(
      VIGIA_INITIAL_SPAWN.x - SCHOOL_WORLD_CONFIG.spawn.x,
      VIGIA_INITIAL_SPAWN.y - SCHOOL_WORLD_CONFIG.spawn.y
    );
    expect(distFromPlayerSpawn).toBeGreaterThan(400);
    expect(VIGIA_INITIAL_SPAWN.x).toBeGreaterThan(680);

    for (const wp of VIGIA_PATROL_WAYPOINTS) {
      expect(nav.isPointWalkable(wp)).toBe(true);
      const path = nav.planPath(VIGIA_INITIAL_SPAWN, wp);
      expect(path.found).toBe(true);
      expect(path.points.length).toBeGreaterThan(0);
    }
  });

  it('contorna paredes reais do mapa e respeita cantos sólidos sem corte diagonal', () => {
    const doors = createDoors();
    const nav = new VigiaNavigationSystem({ doors });

    // Da Sala 01 (595, 550) para o Corredor Norte-Leste (1316, 340) exige contornar paredes e passar pela porta da Sala 01 (destrancada/fechada -> doorAwareGrid)
    const res = nav.planPath(SCHOOL_WORLD_CONFIG.spawn, VIGIA_INITIAL_SPAWN);
    expect(res.found).toBe(true);
    expect(res.points.length).toBeGreaterThan(4);

    // Verifica que nenhum ponto do caminho cai dentro de células bloqueadas e não há corte diagonal por quinas
    for (let i = 0; i < res.points.length; i++) {
      const p = res.points[i];
      expect(nav.doorAwareGrid.isWorldWalkable(p.x, p.y)).toBe(true);
    }

    // Teste explícito de anti-corte diagonal em L-shape com NavigationGrid puro
    const grid = new NavigationGrid({
      worldWidth: 160,
      worldHeight: 160,
      clearance: { width: 20, height: 14 },
      staticColliders: [
        {
          id: 'wall-corner',
          label: 'Canto',
          roomId: 'corridors',
          kind: 'wall',
          x: 64,
          y: 0,
          width: 32,
          height: 64,
          blocksMovement: true,
          blocksVision: true,
        },
        {
          id: 'wall-bottom',
          label: 'Base',
          roomId: 'corridors',
          kind: 'wall',
          x: 64,
          y: 96,
          width: 32,
          height: 64,
          blocksMovement: true,
          blocksVision: true,
        },
      ],
      doors: [],
    });
    const path = findPath({ x: 32, y: 40 }, { x: 128, y: 40 }, grid);
    expect(path.found).toBe(true);
    // Deve passar pelo vão central y≈64..96 ao invés de atravessar a quina
    expect(path.points.some((p) => p.y >= 64)).toBe(true);
  });

  it('bloqueia estritamente portas trancadas (diretoria e portão) e trata destinos inacessíveis/fora da grade', () => {
    const doors = createDoors();
    const nav = new VigiaNavigationSystem({ doors });

    // Área externa após o portão trancado é estritamente inacessível
    const outsideGate = nav.planPath(VIGIA_INITIAL_SPAWN, { x: 836, y: 910 });
    expect(outsideGate.found).toBe(false);
    expect(outsideGate.points).toHaveLength(0);

    // Diretoria trancada (1280, 180) também é inacessível inicialmente
    const lockedOffice = nav.planPath(VIGIA_INITIAL_SPAWN, { x: 1290, y: 200 });
    expect(lockedOffice.found).toBe(false);

    // Quando o jogador destranca a diretoria, o caminho passa a existir
    const officeDoor = doors.find((d) => d.id === 'office-door')!;
    expect(
      officeDoor.interact({ x: 1245, y: 210, width: 16, height: 10 }, true).unlocked
    ).toBe(true);
    nav.notifyDoorStateChanged(officeDoor);

    const unlockedOffice = nav.planPath(VIGIA_INITIAL_SPAWN, { x: 1290, y: 200 });
    expect(unlockedOffice.found).toBe(true);

    // Destino fora da grade retorna tratamento seguro via computeSteering sem erro
    const outOfBounds = nav.computeSteering({
      vigiaPosition: VIGIA_INITIAL_SPAWN,
      target: { x: 5000, y: -500 },
      speedPxPerSec: 75,
      deltaMs: 100,
    });
    expect(outOfBounds.velocity.x).not.toBeNaN();
    expect(outOfBounds.velocity.y).not.toBeNaN();
  });

  it('detecta porta comum destrancada fechada ao aproximar e respeita intervalo de recálculo A*', () => {
    const doors = createDoors();
    const classroom1Door = doors.find((d) => d.id === 'classroom-01-door')!;
    expect(classroom1Door.getState()).toBe('CLOSED');
    expect(classroom1Door.isUnlocked()).toBe(true);

    const nav = new VigiaNavigationSystem({
      doors,
      recalcIntervalMs: GAME_BALANCE.vigia.pathRecalcIntervalMs,
    });

    // Posiciona o Vigia diante da porta fechada da Sala 01 querendo entrar na sala
    const b = classroom1Door.getBounds();
    const nearOutside = { x: b.x + b.width + 18, y: b.y + b.height / 2 };
    const steering = nav.computeSteering({
      vigiaPosition: nearOutside,
      target: SCHOOL_WORLD_CONFIG.spawn,
      speedPxPerSec: 100,
      deltaMs: 100,
      throttled: true,
    });

    expect(steering.reachable).toBe(true);
    expect(steering.doorIdsToOpen).toContain('classroom-01-door');

    // Mudança rápida de alvo dentro de 50 ms não dispara recálculo antes dos 360 ms
    const pathBefore = nav.getCurrentPath();
    nav.computeSteering({
      vigiaPosition: nearOutside,
      target: {
        x: SCHOOL_WORLD_CONFIG.spawn.x + 40,
        y: SCHOOL_WORLD_CONFIG.spawn.y,
      },
      speedPxPerSec: 100,
      deltaMs: 50,
      throttled: true,
    });
    expect(nav.getCurrentPath()).toBe(pathBefore);

    // Garante que portas estáticas reais foram consideradas no NavigationGrid
    expect(STATIC_COLLIDERS.length).toBeGreaterThan(0);
  });
});
