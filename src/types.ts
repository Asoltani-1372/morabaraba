export type Cell = string; // 'A1' | 'D1' | ... (keep string for brevity)

export interface BoardPreset {
  cells: Cell[];
  winLines: Cell[][];
  neighbors: Record<Cell, Cell[]>;
  strategic?: {
    crossCenters: Cell[];
    outerCorners: Cell[];
    midEdges: Cell[];
  };
}

export interface PresetsMap {
  morabaraba24: BoardPreset;
}

export interface ParsedBoard {
  state?: string;
  occupied: Map<Cell, 'Y' | 'O'>;
  empties: Cell[];
}

type Mark = 'Y' | 'O';
