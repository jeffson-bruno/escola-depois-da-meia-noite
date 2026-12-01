import {
  DEFAULT_PLAYER_CLEARANCE,
  NAVIGATION_CELL_SIZE,
} from '../../config/navigationConfig';
import { SCHOOL_WORLD_CONFIG } from '../../config/worldConfig';
import type { DoorModel } from '../../entities/doorModel';
import type { StaticColliderDefinition } from '../../types/collision';
import type { RectBounds } from '../../types/map';
import type {
  EntityClearance,
  GridCoord,
  NavigationGridStats,
  WorldPoint,
} from '../../types/navigation';
import { rectsOverlap } from '../collision/collisionGeometry';

export interface NavigationGridOptions {
  worldWidth?: number;
  worldHeight?: number;
  cellSize?: number;
  clearance?: EntityClearance;
  staticColliders: readonly StaticColliderDefinition[];
  doors?: readonly DoorModel[];
}

/**
 * Grade lógica de navegação derivada diretamente das definições de colisão e portas.
 * Considera a folga física da entidade para impedir que o Vigia ou outra entidade
 * planeje caminho por frestas menores do que seu corpo.
 */
export class NavigationGrid {
  public readonly worldWidth: number;
  public readonly worldHeight: number;
  public readonly cellSize: number;
  public readonly columns: number;
  public readonly rows: number;
  public readonly clearance: EntityClearance;

  private readonly staticColliders: readonly StaticColliderDefinition[];
  private readonly doors: readonly DoorModel[];
  private readonly blockedCells: Uint8Array;

  constructor(options: NavigationGridOptions) {
    this.worldWidth = options.worldWidth ?? SCHOOL_WORLD_CONFIG.width;
    this.worldHeight = options.worldHeight ?? SCHOOL_WORLD_CONFIG.height;
    this.cellSize = options.cellSize ?? NAVIGATION_CELL_SIZE;
    this.clearance = options.clearance ?? DEFAULT_PLAYER_CLEARANCE;
    this.columns = Math.ceil(this.worldWidth / this.cellSize);
    this.rows = Math.ceil(this.worldHeight / this.cellSize);
    this.staticColliders = options.staticColliders.filter(
      (collider) => collider.blocksMovement
    );
    this.doors = options.doors ?? [];
    this.blockedCells = new Uint8Array(this.columns * this.rows);

    this.rebuildAll();
  }

  public isValidCoord(column: number, row: number): boolean {
    return (
      Number.isInteger(column) &&
      Number.isInteger(row) &&
      column >= 0 &&
      column < this.columns &&
      row >= 0 &&
      row < this.rows
    );
  }

  public worldToGrid(x: number, y: number): GridCoord | null {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      y < 0 ||
      x >= this.worldWidth ||
      y >= this.worldHeight
    ) {
      return null;
    }

    const column = Math.floor(x / this.cellSize);
    const row = Math.floor(y / this.cellSize);
    return this.isValidCoord(column, row) ? { column, row } : null;
  }

  public gridToWorld(column: number, row: number): WorldPoint | null {
    if (!this.isValidCoord(column, row)) {
      return null;
    }

    const x = Math.min(
      this.worldWidth - 0.5,
      column * this.cellSize + this.cellSize / 2
    );
    const y = Math.min(
      this.worldHeight - 0.5,
      row * this.cellSize + this.cellSize / 2
    );

    return { x, y };
  }

  public isWalkable(column: number, row: number): boolean {
    if (!this.isValidCoord(column, row)) {
      return false;
    }
    return this.blockedCells[row * this.columns + column] === 0;
  }

  public isWorldWalkable(x: number, y: number): boolean {
    const coord = this.worldToGrid(x, y);
    if (!coord) return false;
    return this.isWalkable(coord.column, coord.row);
  }

  public updateDoorRegion(door: DoorModel): void {
    const bounds = door.getBounds();
    const padX = this.getClearanceHalfWidth() + this.cellSize;
    const padY = this.getClearanceHalfHeight() + this.cellSize;

    const minCol = Math.max(
      0,
      Math.floor((bounds.x - padX) / this.cellSize)
    );
    const maxCol = Math.min(
      this.columns - 1,
      Math.floor((bounds.x + bounds.width + padX) / this.cellSize)
    );
    const minRow = Math.max(
      0,
      Math.floor((bounds.y - padY) / this.cellSize)
    );
    const maxRow = Math.min(
      this.rows - 1,
      Math.floor((bounds.y + bounds.height + padY) / this.cellSize)
    );

    for (let row = minRow; row <= maxRow; row++) {
      for (let column = minCol; column <= maxCol; column++) {
        this.blockedCells[row * this.columns + column] = this.evaluateCellBlocked(
          column,
          row
        )
          ? 1
          : 0;
      }
    }
  }

  public rebuildAll(): void {
    for (let row = 0; row < this.rows; row++) {
      for (let column = 0; column < this.columns; column++) {
        this.blockedCells[row * this.columns + column] = this.evaluateCellBlocked(
          column,
          row
        )
          ? 1
          : 0;
      }
    }
  }

  public getStats(): NavigationGridStats {
    let blockedCount = 0;
    for (let i = 0; i < this.blockedCells.length; i++) {
      if (this.blockedCells[i] === 1) {
        blockedCount++;
      }
    }
    return {
      cellSize: this.cellSize,
      columns: this.columns,
      rows: this.rows,
      totalCells: this.blockedCells.length,
      walkableCount: this.blockedCells.length - blockedCount,
      blockedCount,
    };
  }

  private getClearanceHalfWidth(): number {
    return this.clearance.width / 2 + (this.clearance.margin ?? 0);
  }

  private getClearanceHalfHeight(): number {
    return this.clearance.height / 2 + (this.clearance.margin ?? 0);
  }

  private evaluateCellBlocked(column: number, row: number): boolean {
    const cellX = column * this.cellSize;
    const cellY = row * this.cellSize;
    const cx = cellX + this.cellSize / 2;
    const cy = cellY + this.cellSize / 2;

    const halfW = Math.max(this.cellSize / 2, this.getClearanceHalfWidth());
    const halfH = Math.max(this.cellSize / 2, this.getClearanceHalfHeight());

    // Mantém a entidade dentro dos limites válidos do mundo.
    if (
      cx - halfW < 0 ||
      cy - halfH < 0 ||
      cx + halfW > this.worldWidth ||
      cy + halfH > this.worldHeight
    ) {
      return true;
    }

    const footprint: RectBounds = {
      x: cx - halfW,
      y: cy - halfH,
      width: halfW * 2,
      height: halfH * 2,
    };

    for (let i = 0; i < this.staticColliders.length; i++) {
      if (rectsOverlap(footprint, this.staticColliders[i])) {
        return true;
      }
    }

    for (let i = 0; i < this.doors.length; i++) {
      const door = this.doors[i];
      if (door.isBlockingMovement() && rectsOverlap(footprint, door.getBounds())) {
        return true;
      }
    }

    return false;
  }
}
