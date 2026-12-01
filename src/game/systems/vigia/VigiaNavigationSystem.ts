import { STATIC_COLLIDERS } from '../../config/collisionConfig';
import { GAME_BALANCE } from '../../config/gameBalance';
import { VIGIA_NAVIGATION_CLEARANCE } from '../../config/navigationConfig';
import { SCHOOL_WORLD_CONFIG } from '../../config/worldConfig';
import type { DoorModel } from '../../entities/doorModel';
import type { StaticColliderDefinition } from '../../types/collision';
import type { WorldPoint } from '../../types/navigation';
import { distancePointToRect } from '../collision/collisionGeometry';
import { NavigationGrid } from '../navigation/NavigationGrid';
import { findPath } from '../navigation/pathfinding';

export interface VigiaNavigationOptions {
  worldWidth?: number;
  worldHeight?: number;
  staticColliders?: readonly StaticColliderDefinition[];
  doors: readonly DoorModel[];
  recalcIntervalMs?: number;
}

/**
 * Gerencia a navegação do Vigia reutilizando NavigationGrid + findPath (A*)
 * com folga física própria (VIGIA_NAVIGATION_CLEARANCE), recálculo controlado (300–500 ms),
 * fallback seguro para destinos fora da grade/inacessíveis e abertura apenas de portas comuns destrancadas.
 */
export class VigiaNavigationSystem {
  public readonly strictGrid: NavigationGrid;
  public readonly doorAwareGrid: NavigationGrid;

  private readonly doors: readonly DoorModel[];
  private readonly doorAwareProxies: DoorModel[];
  private readonly recalcIntervalMs: number;

  private currentPath: WorldPoint[] = [];
  private waypointIndex = 0;
  private activeTarget: WorldPoint | null = null;
  private timeSinceLastCalcMs = Infinity;
  private lastVigiaCheckPos: WorldPoint | null = null;
  private stuckElapsedMs = 0;
  private forceRecalcFlag = false;

  constructor(options: VigiaNavigationOptions) {
    const worldWidth = options.worldWidth ?? SCHOOL_WORLD_CONFIG.width;
    const worldHeight = options.worldHeight ?? SCHOOL_WORLD_CONFIG.height;
    const staticColliders = options.staticColliders ?? STATIC_COLLIDERS;
    this.doors = options.doors;
    this.recalcIntervalMs =
      options.recalcIntervalMs ?? GAME_BALANCE.vigia.pathRecalcIntervalMs;

    this.strictGrid = new NavigationGrid({
      worldWidth,
      worldHeight,
      clearance: VIGIA_NAVIGATION_CLEARANCE,
      staticColliders,
      doors: this.doors,
    });

    // Grade auxiliar de planejamento: portas destrancadas fechadas podem ser abertas pelo Vigia;
    // portas TRANCADAS (office-door, main-gate) permanecem estritamente bloqueadas.
    this.doorAwareProxies = this.doors.map((door) => {
      const proxy = Object.create(Object.getPrototypeOf(door)) as DoorModel;
      Object.defineProperties(proxy, {
        id: { get: () => door.id },
        definition: { get: () => door.definition },
        getBounds: { value: () => door.getBounds() },
        isBlockingMovement: { value: () => door.getState() === 'LOCKED' },
      });
      return proxy;
    });

    this.doorAwareGrid = new NavigationGrid({
      worldWidth,
      worldHeight,
      clearance: VIGIA_NAVIGATION_CLEARANCE,
      staticColliders,
      doors: this.doorAwareProxies,
    });
  }

  public notifyDoorStateChanged(door: DoorModel): void {
    this.strictGrid.updateDoorRegion(door);
    const proxy = this.doorAwareProxies.find((p) => p.id === door.id);
    if (proxy) {
      this.doorAwareGrid.updateDoorRegion(proxy);
    }
    this.forceRecalcFlag = true;
  }

  public rebuildAll(): void {
    this.strictGrid.rebuildAll();
    this.doorAwareGrid.rebuildAll();
    this.clearPath();
  }

  public getCurrentPath(): readonly WorldPoint[] {
    return this.currentPath;
  }

  public getNextWaypoint(): WorldPoint | null {
    if (this.waypointIndex < this.currentPath.length) {
      return this.currentPath[this.waypointIndex];
    }
    return null;
  }

  public clearPath(): void {
    this.currentPath = [];
    this.waypointIndex = 0;
    this.activeTarget = null;
    this.timeSinceLastCalcMs = Infinity;
    this.stuckElapsedMs = 0;
    this.forceRecalcFlag = false;
  }

  public isPointWalkable(point: WorldPoint): boolean {
    return this.doorAwareGrid.isWorldWalkable(point.x, point.y);
  }

  /**
   * Encontra o ponto navegável mais próximo dentro de um raio de busca,
   * evitando falhas quando um estímulo ou jogador encosta exatamente em uma quina.
   */
  public findNearestWalkablePoint(
    target: WorldPoint,
    maxRadiusCells = 6
  ): WorldPoint | null {
    const clampedX = Math.max(
      4,
      Math.min(this.doorAwareGrid.worldWidth - 4, target.x)
    );
    const clampedY = Math.max(
      4,
      Math.min(this.doorAwareGrid.worldHeight - 4, target.y)
    );
    if (this.doorAwareGrid.isWorldWalkable(clampedX, clampedY)) {
      return { x: clampedX, y: clampedY };
    }

    const base = this.doorAwareGrid.worldToGrid(clampedX, clampedY);
    if (!base) {
      return null;
    }

    let bestPoint: WorldPoint | null = null;
    let bestDistSq = Infinity;

    for (let r = 1; r <= maxRadiusCells; r++) {
      for (let dr = -r; dr <= r; dr++) {
        for (let dc = -r; dc <= r; dc++) {
          const col = base.column + dc;
          const row = base.row + dr;
          if (!this.doorAwareGrid.isWalkable(col, row)) continue;
          const wp = this.doorAwareGrid.gridToWorld(col, row);
          if (!wp) continue;
          const dSq =
            (wp.x - clampedX) * (wp.x - clampedX) +
            (wp.y - clampedY) * (wp.y - clampedY);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestPoint = wp;
          }
        }
      }
      if (bestPoint) {
        return bestPoint;
      }
    }

    return null;
  }

  /**
   * Verifica se há corredor reto livre para o collider completo do Vigia
   * sem paredes, móveis ou portas fechadas no caminho.
   */
  public hasClearDirectPath(from: WorldPoint, to: WorldPoint): boolean {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 4) {
      return this.strictGrid.isWorldWalkable(to.x, to.y);
    }

    const steps = Math.max(2, Math.ceil(dist / 4));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = from.x + dx * t;
      const sy = from.y + dy * t;
      if (!this.strictGrid.isWorldWalkable(sx, sy)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Atualiza o plano A* com recálculo controlado e detecta portas destrancadas
   * que precisam ser abertas ao longo do trajeto.
   */
  public computeSteering(params: {
    vigiaPosition: WorldPoint;
    target: WorldPoint;
    speedPxPerSec: number;
    deltaMs: number;
    allowDirectLine?: boolean;
    throttled?: boolean;
  }): {
    velocity: WorldPoint;
    arrived: boolean;
    reachable: boolean;
    stuck: boolean;
    doorIdsToOpen: string[];
  } {
    const {
      vigiaPosition,
      target,
      speedPxPerSec,
      deltaMs,
      allowDirectLine = false,
      throttled = true,
    } = params;

    this.timeSinceLastCalcMs += Math.max(0, deltaMs);

    // Detecção simples de travamento físico em quina
    if (this.lastVigiaCheckPos && speedPxPerSec > 0 && deltaMs > 0) {
      const moved = Math.hypot(
        vigiaPosition.x - this.lastVigiaCheckPos.x,
        vigiaPosition.y - this.lastVigiaCheckPos.y
      );
      if (moved < 0.35) {
        this.stuckElapsedMs += deltaMs;
      } else {
        this.stuckElapsedMs = 0;
      }
    }
    this.lastVigiaCheckPos = { ...vigiaPosition };
    const isStuck = this.stuckElapsedMs >= 550;

    // 1) Se já chegou suficientemente perto do destino final
    const directDist = Math.hypot(
      target.x - vigiaPosition.x,
      target.y - vigiaPosition.y
    );
    if (directDist <= 8) {
      this.clearPath();
      return {
        velocity: { x: 0, y: 0 },
        arrived: true,
        reachable: true,
        stuck: false,
        doorIdsToOpen: [],
      };
    }

    // 2) Se há linha reta livre e permitida (ex.: perseguição sem obstáculos)
    if (allowDirectLine && this.hasClearDirectPath(vigiaPosition, target)) {
      this.currentPath = [{ ...target }];
      this.waypointIndex = 0;
      this.activeTarget = { ...target };
      const ux = (target.x - vigiaPosition.x) / directDist;
      const uy = (target.y - vigiaPosition.y) / directDist;
      return {
        velocity: { x: ux * speedPxPerSec, y: uy * speedPxPerSec },
        arrived: false,
        reachable: true,
        stuck: false,
        doorIdsToOpen: [],
      };
    }

    // 3) Recalcular A* quando necessário (respeitando intervalo controlado)
    const targetShift = this.activeTarget
      ? Math.hypot(
          target.x - this.activeTarget.x,
          target.y - this.activeTarget.y
        )
      : Infinity;

    const pathInvalid =
      this.currentPath.length === 0 ||
      this.waypointIndex >= this.currentPath.length ||
      this.isRemainingPathBlocked();

    const intervalReady =
      !throttled || this.timeSinceLastCalcMs >= this.recalcIntervalMs;

    const shouldRecalc =
      this.forceRecalcFlag ||
      pathInvalid ||
      isStuck ||
      (targetShift >= 24 && intervalReady);

    if (shouldRecalc) {
      const planned = this.planPath(vigiaPosition, target);
      this.timeSinceLastCalcMs = 0;
      this.forceRecalcFlag = false;
      if (!planned.found || planned.points.length === 0) {
        this.currentPath = [];
        this.waypointIndex = 0;
        this.activeTarget = { ...target };
        return {
          velocity: { x: 0, y: 0 },
          arrived: false,
          reachable: false,
          stuck: isStuck,
          doorIdsToOpen: [],
        };
      }
      this.currentPath = planned.points;
      this.waypointIndex = planned.points.length > 1 ? 1 : 0;
      this.activeTarget = { ...target };
      if (isStuck) {
        this.stuckElapsedMs = 0;
      }
    }

    // Avança waypoints já alcançados
    while (this.waypointIndex < this.currentPath.length) {
      const wp = this.currentPath[this.waypointIndex];
      const d = Math.hypot(wp.x - vigiaPosition.x, wp.y - vigiaPosition.y);
      if (d <= 7) {
        this.waypointIndex++;
      } else {
        break;
      }
    }

    if (this.waypointIndex >= this.currentPath.length) {
      this.clearPath();
      return {
        velocity: { x: 0, y: 0 },
        arrived: true,
        reachable: true,
        stuck: false,
        doorIdsToOpen: [],
      };
    }

    const nextWp = this.currentPath[this.waypointIndex];
    const doorIdsToOpen = this.findDoorsBlockingUpcomingPath(vigiaPosition);

    const dx = nextWp.x - vigiaPosition.x;
    const dy = nextWp.y - vigiaPosition.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1e-4) {
      return {
        velocity: { x: 0, y: 0 },
        arrived: false,
        reachable: true,
        stuck: false,
        doorIdsToOpen,
      };
    }

    return {
      velocity: {
        x: (dx / dist) * speedPxPerSec,
        y: (dy / dist) * speedPxPerSec,
      },
      arrived: false,
      reachable: true,
      stuck: false,
      doorIdsToOpen,
    };
  }

  public planPath(
    from: WorldPoint,
    to: WorldPoint
  ): { found: boolean; points: WorldPoint[] } {
    const safeStart = this.strictGrid.isWorldWalkable(from.x, from.y)
      ? from
      : this.findNearestWalkablePoint(from, 4);
    const safeGoal = this.doorAwareGrid.isWorldWalkable(to.x, to.y)
      ? to
      : this.findNearestWalkablePoint(to, 6);

    if (!safeStart || !safeGoal) {
      return { found: false, points: [] };
    }

    // Preferir caminho totalmente livre (portas já abertas) antes de usar portas fechadas destrancadas
    if (this.strictGrid.isWorldWalkable(safeGoal.x, safeGoal.y)) {
      const strictRes = findPath(safeStart, safeGoal, this.strictGrid);
      if (strictRes.found) {
        return { found: true, points: strictRes.points };
      }
    }

    const doorRes = findPath(safeStart, safeGoal, this.doorAwareGrid);
    return { found: doorRes.found, points: doorRes.points };
  }

  private isRemainingPathBlocked(): boolean {
    const checkCount = Math.min(
      this.currentPath.length,
      this.waypointIndex + 4
    );
    for (let i = this.waypointIndex; i < checkCount; i++) {
      const pt = this.currentPath[i];
      if (!this.doorAwareGrid.isWorldWalkable(pt.x, pt.y)) {
        return true;
      }
    }
    return false;
  }

  private findDoorsBlockingUpcomingPath(vigiaPos: WorldPoint): string[] {
    const openCandidates: string[] = [];
    const maxDist = GAME_BALANCE.vigia.doorInteractionDistancePx;

    for (let i = 0; i < this.doors.length; i++) {
      const door = this.doors[i];
      // Nunca destranca portas trancadas; apenas portas comuns já destrancadas e fechadas
      if (door.getState() !== 'CLOSED' || !door.isUnlocked()) {
        continue;
      }
      const dist = distancePointToRect(
        vigiaPos.x,
        vigiaPos.y,
        door.getBounds()
      );
      if (dist <= maxDist) {
        openCandidates.push(door.id);
      }
    }
    return openCandidates;
  }
}
