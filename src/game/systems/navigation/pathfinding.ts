import type { GridCoord, PathResult, WorldPoint } from '../../types/navigation';
import type { NavigationGrid } from './NavigationGrid';

interface NeighborOffset {
  dc: number;
  dr: number;
  cost: number;
  diagonal: boolean;
}

const NEIGHBORS: readonly NeighborOffset[] = [
  { dc: 0, dr: -1, cost: 1, diagonal: false },
  { dc: 1, dr: 0, cost: 1, diagonal: false },
  { dc: 0, dr: 1, cost: 1, diagonal: false },
  { dc: -1, dr: 0, cost: 1, diagonal: false },
  { dc: 1, dr: -1, cost: Math.SQRT2, diagonal: true },
  { dc: 1, dr: 1, cost: Math.SQRT2, diagonal: true },
  { dc: -1, dr: 1, cost: Math.SQRT2, diagonal: true },
  { dc: -1, dr: -1, cost: Math.SQRT2, diagonal: true },
];

class MinHeap {
  private readonly items: Array<{ index: number; f: number }> = [];

  public get size(): number {
    return this.items.length;
  }

  public push(index: number, f: number): void {
    this.items.push({ index, f });
    this.bubbleUp(this.items.length - 1);
  }

  public pop(): number | null {
    if (this.items.length === 0) return null;
    const top = this.items[0].index;
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  private bubbleUp(pos: number): void {
    let idx = pos;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.items[idx].f >= this.items[parent].f) break;
      const tmp = this.items[idx];
      this.items[idx] = this.items[parent];
      this.items[parent] = tmp;
      idx = parent;
    }
  }

  private sinkDown(pos: number): void {
    let idx = pos;
    const len = this.items.length;
    while (true) {
      const left = idx * 2 + 1;
      const right = left + 1;
      let smallest = idx;
      if (left < len && this.items[left].f < this.items[smallest].f) {
        smallest = left;
      }
      if (right < len && this.items[right].f < this.items[smallest].f) {
        smallest = right;
      }
      if (smallest === idx) break;
      const tmp = this.items[idx];
      this.items[idx] = this.items[smallest];
      this.items[smallest] = tmp;
      idx = smallest;
    }
  }
}

function octileHeuristic(
  c1: number,
  r1: number,
  c2: number,
  r2: number
): number {
  const dx = Math.abs(c1 - c2);
  const dy = Math.abs(r1 - r2);
  const min = Math.min(dx, dy);
  const max = Math.max(dx, dy);
  return max - min + Math.SQRT2 * min;
}

/**
 * Busca de caminho A* em 8 direções sobre a NavigationGrid.
 * Diagonais são bloqueadas se qualquer um dos dois vizinhos ortogonais estiver bloqueado,
 * impedindo corte de quina em paredes e batentes de portas.
 */
export function findPath(
  startWorld: WorldPoint,
  destinationWorld: WorldPoint,
  grid: NavigationGrid
): PathResult {
  const startCell = grid.worldToGrid(startWorld.x, startWorld.y);
  const goalCell = grid.worldToGrid(destinationWorld.x, destinationWorld.y);

  if (
    !startCell ||
    !goalCell ||
    !grid.isWalkable(startCell.column, startCell.row) ||
    !grid.isWalkable(goalCell.column, goalCell.row)
  ) {
    return {
      found: false,
      points: [],
      cells: [],
      expandedNodes: 0,
    };
  }

  const cols = grid.columns;
  const total = cols * grid.rows;
  const startIdx = startCell.row * cols + startCell.column;
  const goalIdx = goalCell.row * cols + goalCell.column;

  if (startIdx === goalIdx) {
    const center = grid.gridToWorld(startCell.column, startCell.row)!;
    return {
      found: true,
      points: [center],
      cells: [startCell],
      expandedNodes: 1,
    };
  }

  const gScore = new Float64Array(total);
  gScore.fill(Infinity);
  gScore[startIdx] = 0;

  const cameFrom = new Int32Array(total);
  cameFrom.fill(-1);

  const closed = new Uint8Array(total);
  const open = new MinHeap();
  open.push(
    startIdx,
    octileHeuristic(
      startCell.column,
      startCell.row,
      goalCell.column,
      goalCell.row
    )
  );

  let expandedNodes = 0;

  while (open.size > 0) {
    const current = open.pop()!;
    if (closed[current] === 1) continue;
    closed[current] = 1;
    expandedNodes++;

    if (current === goalIdx) {
      const cells: GridCoord[] = [];
      const points: WorldPoint[] = [];
      let cursor = goalIdx;
      while (cursor !== -1) {
        const col = cursor % cols;
        const row = Math.floor(cursor / cols);
        cells.push({ column: col, row });
        points.push(grid.gridToWorld(col, row)!);
        cursor = cameFrom[cursor];
      }
      cells.reverse();
      points.reverse();
      return {
        found: true,
        points,
        cells,
        expandedNodes,
      };
    }

    const curCol = current % cols;
    const curRow = Math.floor(current / cols);

    for (let i = 0; i < NEIGHBORS.length; i++) {
      const n = NEIGHBORS[i];
      const nextCol = curCol + n.dc;
      const nextRow = curRow + n.dr;

      if (!grid.isWalkable(nextCol, nextRow)) continue;

      if (n.diagonal) {
        if (
          !grid.isWalkable(curCol + n.dc, curRow) ||
          !grid.isWalkable(curCol, curRow + n.dr)
        ) {
          continue;
        }
      }

      const nextIdx = nextRow * cols + nextCol;
      if (closed[nextIdx] === 1) continue;

      const tentativeG = gScore[current] + n.cost;
      if (tentativeG < gScore[nextIdx]) {
        cameFrom[nextIdx] = current;
        gScore[nextIdx] = tentativeG;
        const f =
          tentativeG +
          octileHeuristic(nextCol, nextRow, goalCell.column, goalCell.row);
        open.push(nextIdx, f);
      }
    }
  }

  return {
    found: false,
    points: [],
    cells: [],
    expandedNodes,
  };
}
