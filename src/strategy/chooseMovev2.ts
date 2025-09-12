import { PRESETS } from "../consts/Presets.js";
import type { Cell, ParsedBoard } from "../types.js";

const BOARD = PRESETS.morabaraba24;


function withMove(
  occupied: Map<Cell, "Y" | "O">,
  cell: Cell,
  mark: "Y" | "O"
): Map<Cell, "Y" | "O"> {
  const next = new Map(occupied);
  next.set(cell, mark);
  return next;
}

function countThreats(occ: Map<Cell, "Y" | "O">, who: "Y" | "O"): number {
  let n = 0;
  for (const line of BOARD.winLines) {
    let y = 0, o = 0, e = 0;
    for (const c of line) {
      const m = occ.get(c as Cell);
      if (m === "Y") y++; else if (m === "O") o++; else e++;
    }
    if (who === "Y" && y === 2 && o === 0 && e === 1) n++;
    if (who === "O" && o === 2 && y === 0 && e === 1) n++;
  }
  return n;
}

// Immediate winners (complete “YY.” or “OO.”)
function immediateWinners(occ: Map<Cell,"Y"|"O">, who: "Y"|"O"): Cell[] {
  const wins: Cell[] = [];
  for (const line of BOARD.winLines) {
    let y = 0, o = 0; let empty: Cell | null = null;
    for (const c of line) {
      const m = occ.get(c as Cell);
      if (m === "Y") y++; else if (m === "O") o++; else empty = c as Cell;
    }
    if (who === "Y" && y === 2 && o === 0 && empty) wins.push(empty);
    if (who === "O" && o === 2 && y === 0 && empty) wins.push(empty);
  }
  return wins;
}

const LINES_FOR: Record<Cell, number[]> = (() => {
  const map: Record<string, number[]> = {};
  for (const c of BOARD.cells) map[c] = [];
  BOARD.winLines.forEach((line, idx) => {
    for (const c of line) map[c].push(idx);
  });
  return map as Record<Cell, number[]>;
})();

function createThreatPreferCorners(
  occupied: Map<Cell, "Y" | "O">,
  empties: Cell[]
): Cell | null {
  type Cand = {
    cell: Cell;
    lineIdx: number;
    isMiddle: boolean;
    risk: number;           // opponent immediate YY. (OO.) after our move
    threatsAfter: number;   // our YY. count after this move
    linesCount: number;     // lines passing through this cell
    blocksNow: boolean;     // does this move also block an opponent immediate win now?
    isFork: boolean;        // does this move create >= 2 threats?
  };

  const oppWinsNow = new Set(immediateWinners(occupied, "O")); // cells that immediately win for O now
  const cands: Cand[] = [];

  // collect all threat-creating candidates (lines with 1Y,0O,2E)
  BOARD.winLines.forEach((line, lineIdx) => {
    let y = 0, o = 0, e = 0;
    for (const c of line) {
      const m = occupied.get(c as Cell);
      if (m === "Y") y++;
      else if (m === "O") o++;
      else e++;
    }

    if (y === 1 && o === 0 && e === 2) {
      for (let i = 0; i < 3; i++) {
        const cell = line[i] as Cell;
        if (!empties.includes(cell)) continue;

        const after = withMove(occupied, cell, "Y");
        const risk = countThreats(after, "O");
        const threatsAfter = countThreats(after, "Y");
        const linesCount = LINES_FOR[cell].length;
        const isMiddle = (i === 1);

        cands.push({
          cell,
          lineIdx,
          isMiddle,
          risk,
          threatsAfter,
          linesCount,
          blocksNow: oppWinsNow.has(cell),       // placing here occupies O's winning empty
          isFork: threatsAfter >= 2,             // after placing, we have at least 2 YY.
        });
      }
    }
  });

  if (cands.length === 0) return null;

  // ---- Priority 0: if any candidate BOTH creates a threat AND blocks an O win, pick among those,
  // even if their risk isn't the absolute minimum (blocking is paramount here).
  const blockers = cands.filter(c => c.blocksNow);
  if (blockers.length) {
    // choose blocker with:
    //   1) max threatsAfter (strongest follow-up)
    //   2) prefer forks (>=2 threats) over non-forks
    //   3) prefer corner over middle
    //   4) fewer risk, then more linesCount (tie-breaks)
    let best: Cand | null = null;
    let bestScore = -Infinity;

    for (const c of blockers) {
      const forkBonus   = c.isFork ? 2.0 : 0.0;
      const cornerBonus = !c.isMiddle ? 1.0 : 0.0;
      const score =
        c.threatsAfter * 10 +   // primary: how many YY. we get after
        forkBonus * 5 +         // prefer fork creators
        cornerBonus * 1.5 +     // prefer ends over middle
        c.linesCount * 0.2 -    // slight preference for multi-line junctions
        c.risk * 0.1;           // tiny nudge to safer ones

      if (score > bestScore) { bestScore = score; best = c; }
    }
    return best!.cell;
  }

  // ---- Priority 1: otherwise, normal safety first (minimize opponent immediate wins)
  const minRisk = Math.min(...cands.map(c => c.risk));
  const safe = cands.filter(c => c.risk === minRisk);

  // ---- Priority 2: among safe, prefer fork creators (>=2 threats)
  const safeForks = safe.filter(c => c.isFork);
  const pool = safeForks.length ? safeForks : safe;

  // ---- Priority 3: score with corner-first; middle allowed if it creates forks
  let best: Cand | null = null;
  let bestScore = -Infinity;

  for (const c of pool) {
    const cornerBonus = !c.isMiddle ? 1.0 : 0.0;
    const middleForkBonus = (c.isMiddle && c.isFork) ? 1.5 : 0.0; // only reward middle if it forks
    const score =
      c.threatsAfter * 10 +        // more immediate threats is better
      (c.isFork ? 5 : 0) +         // explicit fork bonus
      cornerBonus * 1.5 +          // prefer ends
      middleForkBonus +            // allow middle when it's really good
      c.linesCount * 0.2;          // small tie-break: more lines through cell

    if (score > bestScore) { bestScore = score; best = c; }
  }

  return best?.cell ?? null;
}


function seedFreshThreat(
  occupied: Map<Cell,"Y"|"O">,
  empties: Cell[]
): Cell | null {
  type Cand = { cell: Cell; isMiddle: boolean; risk: number; linesCount: number; };
  const cands: Cand[] = [];

  BOARD.winLines.forEach((line) => {
    let hasY=false, hasO=false;
    for (const c of line) {
      const m = occupied.get(c as Cell);
      if (m === "Y") hasY = true;
      if (m === "O") hasO = true;
    }
    if (!hasY && !hasO) {
      for (let i=0;i<3;i++) {
        const cell = line[i] as Cell;
        if (!empties.includes(cell)) continue;
        const after = withMove(occupied, cell, "Y");
        const risk = countThreats(after, "O");
        const linesCount = LINES_FOR[cell].length;
        const isMiddle = (i === 1);
        cands.push({ cell, isMiddle, risk, linesCount });
      }
    }
  });

  if (cands.length === 0) return null;

  const minRisk = Math.min(...cands.map(c => c.risk));
  const safe = cands.filter(c => c.risk === minRisk);

  let best: Cand | null = null;
  let bestScore = -Infinity;
  for (const c of safe) {
    // Prefer corners (not middle); tie by linesCount (fork potential)
    const cornerBonus = c.isMiddle ? 0 : 1;
    const score = cornerBonus * 10 + c.linesCount;
    if (score > bestScore) { bestScore = score; best = c; }
  }

  return best?.cell ?? null;
}

/* ---------- main chooser ---------- */

export function chooseMove2(parsed: ParsedBoard): Cell | null {
  const { occupied, empties } = parsed;
  if (!empties || empties.length === 0) return null;

  // 1) Win now
  {
    const you = immediateWinners(occupied, "Y");
    if (you.length) return you[0];
  }

  // 2) Block now
  {
    const them = immediateWinners(occupied, "O");
    if (them.length) return them[0];
  }

  // 3) Create a threat: prefer line corners; allow middle only if it makes a fork (>=2 threats)
  {
    const t = createThreatPreferCorners(occupied, empties);
    if (t) return t;
  }

  // 4) Seed a fresh threat on an empty line, corner-first
  {
    const s = seedFreshThreat(occupied, empties);
    if (s) return s;
  }

  // 5) Fallback: pick a cell that participates in the most lines (good future forks)
  {
    let best: Cell | null = null, bestLines = -1;
    for (const c of empties) {
      const k = LINES_FOR[c].length;
      if (k > bestLines) { bestLines = k; best = c; }
    }
    return best;
  }
}