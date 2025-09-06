import { PRESETS } from "../consts/Presets.js";
import type { Cell, ParsedBoard } from "../types.js";

const BOARD = PRESETS.morabaraba24;

const CORNERS: Cell[] = ['A1','G1','A7','G7'];

const NEIGHBOR_CORNERS: Record<Cell, Cell[]> = {
  A1: ['G1','A7'],
  G1: ['A1','G7'],
  A7: ['A1','G7'],
  G7: ['G1','A7'],
};

const BETWEEN: Record<string, Cell> = {
  'A1-G1': 'D1', 'A1-A7': 'A4', 'G1-G7': 'G4', 'A7-G7': 'D7'
};

function betweenOf(c1: Cell, c2: Cell): Cell | null {
  const [a, b] = [c1, c2].sort();
  return (BETWEEN as Record<string, Cell>)[`${a}-${b}`] ?? null;
}

const PIVOT_BY_MIDDLE: Record<Cell, Cell[]> = {
  A4: ['B2','B6'],
  D1: ['B2','F2'],
  G4: ['F2','F6'],
  D7: ['B6','F6'],
};

const DEGREE: Record<Cell, number> =
  Object.fromEntries(BOARD.cells.map(c => [c, (BOARD.neighbors?.[c]?.length ?? 0)])) as Record<Cell, number>;

const LINES_FOR: Record<Cell, number[]> = (() => {
  const map: Record<Cell, number[]> = {} as any;
  for (const c of BOARD.cells) map[c] = [];
  BOARD.winLines.forEach((line, idx) => line.forEach(c => map[c].push(idx)));
  return map;
})();

function scoreCandidate(cell: Cell): number {
  let s = 0;
  s += (LINES_FOR[cell].length - 1) * 10;
  s += (DEGREE[cell] || 0) * 3;
  return s;
}

function immediateWinningMoves(occupied: Map<Cell,'Y'|'O'>, who: 'Y'|'O'): Cell[] {
  const wins: Cell[] = [];
  for (const line of BOARD.winLines) {
    let y = 0, o = 0, e = 0; let emptyCell: Cell | null = null;
    for (const c of line) {
      const m = occupied.get(c as Cell);
      if (m === 'Y') y++;
      else if (m === 'O') o++;
      else { e++; emptyCell = c as Cell; }
    }
    if (who === 'Y' && y === 2 && o === 0 && e === 1 && emptyCell) wins.push(emptyCell);
    if (who === 'O' && o === 2 && y === 0 && e === 1 && emptyCell) wins.push(emptyCell);
  }
  return wins;
}

function withMove(occupied: Map<Cell,'Y'|'O'>, cell: Cell, mark: 'Y'|'O'): Map<Cell,'Y'|'O'> {
  const next = new Map(occupied);
  next.set(cell, mark);
  return next;
}

function minRiskAfter(occupied: Map<Cell,'Y'|'O'>, empties: Cell[]): number {
  let min = Infinity;
  for (const c of empties) {
    const risk = immediateWinningMoves(withMove(occupied, c, 'Y'), 'O').length;
    if (risk < min) min = risk;
  }
  return min === Infinity ? 0 : min;
}

function extendOwnLine(occupied: Map<Cell,'Y'|'O'>, empties: Cell[]): Cell | null {
  let best: Cell | null = null; let bestScore = -Infinity;
  for (const line of BOARD.winLines) {
    let y=0,o=0,e=0; for (const c of line) { const m = occupied.get(c); if (m==='Y') y++; else if (m==='O') o++; else e++; }
    if (y === 1 && o === 0 && e === 2) {
      for (const c of line) {
        if (!empties.includes(c)) continue;
        let score = 50;
        score += 30;
        score += (LINES_FOR[c].length - 1) * 10;
        score += (DEGREE[c] || 0) * 3;
        if (score > bestScore) { bestScore = score; best = c; }
      }
    }
  }
  return best;
}

/* Opening book */
function openingBookMove(parsed: ParsedBoard): Cell | null {
  const { occupied, empties } = parsed;
  const Ys: Cell[] = []; const Os: Cell[] = [];
  for (const [cell, mark] of occupied.entries()) {
    if (mark === 'Y') Ys.push(cell as Cell);
    else Os.push(cell as Cell);
  }

  if (Ys.length === 0 && Os.length === 0) {
    const first = CORNERS.find(c => empties.includes(c));
    if (first) return first;
  }

  if (Ys.length === 1 && CORNERS.includes(Ys[0])) {
    const c0 = Ys[0];
    const candidates = NEIGHBOR_CORNERS[c0]
      .filter(c => empties.includes(c))
      .filter(c => {
        const mid = betweenOf(c0, c);
        return !mid || !Os.includes(mid);
      });

    if (candidates.length) {
      let best: Cell | null = null; let bestScore = -Infinity;
      for (const c of candidates) {
        const next = withMove(occupied, c, 'Y');
        const risk = immediateWinningMoves(next, 'O').length;
        if (risk > 0) continue;
        const threats = immediateWinningMoves(next, 'Y').length;
        const score = threats * 100 + scoreCandidate(c);
        if (score > bestScore) { bestScore = score; best = c; }
      }
      if (best) return best;
    }
  }

  const PAIRS: [Cell, Cell][] = [['A1','A7'], ['A1','G1'], ['G1','G7'], ['A7','G7']];
  for (const [c1, c2] of PAIRS) {
    if (occupied.get(c1) === 'Y' && occupied.get(c2) === 'Y') {
      const mid = betweenOf(c1, c2);
      if (mid && occupied.get(mid) === 'O') {
        const pivots = (PIVOT_BY_MIDDLE[mid] || []).filter(p => empties.includes(p));
        if (pivots.length) {
          const globalMin = minRiskAfter(occupied, empties);
          let best: Cell | null = null; let bestTh = -1; let bestTie = -Infinity;
          for (const p of pivots) {
            const next = withMove(occupied, p, 'Y');
            const risk = immediateWinningMoves(next, 'O').length;
            if (risk !== globalMin) continue;
            const th = immediateWinningMoves(next, 'Y').length;
            const tie = scoreCandidate(p);
            if (th > bestTh || (th === bestTh && tie > bestTie)) { best = p; bestTh = th; bestTie = tie; }
          }
          if (best) return best;
        }
      }
    }
  }

  return null;
}

export function chooseMove(parsed: ParsedBoard): Cell | null {
  const { occupied, empties } = parsed;
  if (!empties || empties.length === 0) return null;

  const youWin = immediateWinningMoves(occupied, 'Y');
  if (youWin.length) return youWin[0];

  const oppWin = immediateWinningMoves(occupied, 'O');
  if (oppWin.length) return oppWin[0];

  const book = openingBookMove(parsed);
  if (book) {
    const risk = immediateWinningMoves(withMove(occupied, book, 'Y'), 'O').length;
    if (risk === 0) return book;
  }

  let minRisk = Infinity;
  const riskByMove = new Map<Cell, number>();
  for (const c of empties) {
    const risk = immediateWinningMoves(withMove(occupied, c, 'Y'), 'O').length;
    riskByMove.set(c, risk);
    if (risk < minRisk) minRisk = risk;
  }

  {
    let best: Cell | null = null, bestTh = -1, bestTie = -Infinity;
    for (const c of empties) {
      if (riskByMove.get(c)!== minRisk) continue;
      const th = immediateWinningMoves(withMove(occupied, c, 'Y'), 'Y').length;
      const tie = scoreCandidate(c);
      if (th > bestTh || (th === bestTh && tie > bestTie)) { best = c; bestTh = th; bestTie = tie; }
    }
    if (best) return best;
  }

  const extend = extendOwnLine(occupied, empties);
  if (extend) return extend;

  let best: Cell | null = null, bestDeg = -1;
  for (const c of empties) {
    const d = DEGREE[c] || 0;
    if (d > bestDeg) { bestDeg = d; best = c; }
  }
  return best;
}