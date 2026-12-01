export interface GridCoord {
  column: number;
  row: number;
}

export interface WorldPoint {
  x: number;
  y: number;
}

export interface EntityClearance {
  width: number;
  height: number;
  margin?: number;
}

export interface NavigationGridStats {
  cellSize: number;
  columns: number;
  rows: number;
  totalCells: number;
  walkableCount: number;
  blockedCount: number;
}

export interface PathResult {
  found: boolean;
  points: WorldPoint[];
  cells: GridCoord[];
  expandedNodes: number;
}
