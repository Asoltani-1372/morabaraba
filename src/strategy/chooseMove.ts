import { PRESETS } from "../consts/Presets.js";
import type { Cell, ParsedBoard } from "../types.js";

const BOARD = PRESETS.morabaraba24;

/* ---------- modes ---------- */
export type GameMode = "normal" | "mirror";

/** 180°-rotation “opposite” cell map for Morabaraba 24 */


/* ---------- board sets ---------- */
const INNER_CORNERS: Cell[] = ["C3","C5","E3","E5"]; // prefer C3/C5
const INNER_EDGES:   Cell[] = ["D3","D5","C4","E4"];
const INNER_SQUARE:  Cell[] = [...INNER_CORNERS, ...INNER_EDGES];

/* ---------- helpers ---------- */
function withMove(
  occupied: Map<Cell, "Y" | "O">,
  cell: Cell,
  mark: "Y" | "O"
): Map<Cell, "Y" | "O"> {
  const next = new Map(occupied);
  next.set(cell, mark);
  return next;
}

function countMills(occ: Map<Cell, "Y" | "O">, who: "Y" | "O"): number {
  let n = 0;
  for (const line of BOARD.winLines) {
    if (line.every((c) => occ.get(c as Cell) === who)) n++;
  }
  return n;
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

function mobility(cell: Cell): number {
  return BOARD.neighbors?.[cell]?.length ?? 0;
}
function linesThrough(cell: Cell): number {
  let k = 0; for (const line of BOARD.winLines) if (line.includes(cell)) k++;
  return k;
}
const isInnerCorner = (c: Cell) => INNER_CORNERS.includes(c);
const isInnerEdge   = (c: Cell) => INNER_EDGES.includes(c);

/* ---------- evaluation (1-ply) ---------- */
const A = 120; // mill difference
const A2 = 60; // immediate new mills this turn
const B = 12;  // threat pressure
const C = 4;   // future open-line potential
const D = 2;   // mobility tie-breaker
const E = 3;   // multi-line reuse
const S = 10;  // safety vs giving opp immediate wins
const LAMBDA = 0.8;

function newlyCompletedMills(
  before: Map<Cell,"Y"|"O">,
  after: Map<Cell,"Y"|"O">,
  who: "Y"|"O"
): number {
  return countMills(after, who) - countMills(before, who);
}

function openLinePotential(occ: Map<Cell,"Y"|"O">, who: "Y"|"O"): number {
  let n = 0;
  outer: for (const line of BOARD.winLines) {
    for (const c of line) {
      const m = occ.get(c as Cell);
      if (who === "Y" ? m === "O" : m === "Y") continue outer;
    }
    n++;
  }
  return n;
}

function evalForYAfterPlacing(
  before: Map<Cell,"Y"|"O">,
  after: Map<Cell,"Y"|"O">,
  played: Cell
): number {
  const millsY = countMills(after,"Y"), millsO = countMills(after,"O");
  const newY = newlyCompletedMills(before, after, "Y");
  const thrY = countThreats(after,"Y"), thrO = countThreats(after,"O");
  const potY = openLinePotential(after,"Y"), potO = openLinePotential(after,"O");
  const oppImmediate = countThreats(after,"O");
  return (
    A * (millsY - millsO) +
    A2 * newY +
    B * (thrY - thrO) +
    C * (potY - potO) +
    D * mobility(played) +
    E * linesThrough(played) -
    S * oppImmediate
  );
}

function evalForOAfterPlacing(
  before: Map<Cell,"Y"|"O">,
  after: Map<Cell,"Y"|"O">,
  played: Cell
): number {
  const millsO = countMills(after,"O"), millsY = countMills(after,"Y");
  const newO = newlyCompletedMills(before, after, "O");
  const thrO = countThreats(after,"O"), thrY = countThreats(after,"Y");
  const potO = openLinePotential(after,"O"), potY = openLinePotential(after,"Y");
  const yImmediate = countThreats(after,"Y");
  return (
    A * (millsO - millsY) +
    A2 * newO +
    B * (thrO - thrY) +
    C * (potO - potY) +
    D * mobility(played) +
    E * linesThrough(played) -
    S * yImmediate
  );
}

/* ---------- smart Win-vs-Block ---------- */
/**
 * If both sides have an immediate win:
 * - prefer OUR win if it leaves >= follow-up opportunities than blocking would
 * - otherwise block (block the move that covers the most opponent immediate wins)
 */
function decideWinOrBlock(
  occupied: Map<Cell,"Y"|"O">,
  ourWins: Cell[],
  oppWins: Cell[]
): Cell | null {
  if (!ourWins.length && !oppWins.length) return null;
  if (ourWins.length && !oppWins.length) return ourWins[0]; // trivial
  if (!ourWins.length && oppWins.length) return oppWins[0]; // block

  // both have wins → evaluate
  // 1) best our win by follow-up threats
  let bestOur: Cell | null = null;
  let bestTh = -1, bestTie = -Infinity;
  for (const m of ourWins) {
    const after = withMove(occupied, m, "Y");
    const th = countThreats(after, "Y"); // how many new YY. after we win
    const tie = (isInnerCorner(m) ? 1000 : isInnerEdge(m) ? 500 : 0) + mobility(m) + linesThrough(m);
    if (th > bestTh || (th === bestTh && tie > bestTie)) {
      bestOur = m; bestTh = th; bestTie = tie;
    }
  }

  // 2) best block: which block cell eliminates the most opponent wins?
  let bestBlock: Cell | null = null;
  let coveredMax = -1, blockTie = -Infinity;
  for (const b of oppWins) {
    const sim = withMove(occupied, b, "Y"); // we occupy the opp's winning empty
    // recompute how many wins remain for opponent after this block
    const remain = immediateWinners(sim, "O").length;
    const covered = oppWins.length - remain;
    const tie = (isInnerCorner(b) ? 1000 : isInnerEdge(b) ? 500 : 0) + mobility(b) + linesThrough(b);
    if (covered > coveredMax || (covered === coveredMax && tie > blockTie)) {
      bestBlock = b; coveredMax = covered; blockTie = tie;
    }
  }

  // Rule: if our win creates decent follow-up (>= opponent's after we block), take it; else block.
  if (bestOur && bestBlock) {
    const thAfterBlock = countThreats(withMove(occupied, bestBlock, "Y"), "O");
    if (bestTh >= thAfterBlock) return bestOur; // extend initiative
    return bestBlock;                             // deny their better chain
  }

  return bestOur ?? bestBlock ?? null;
}

/* ---------- main chooser ---------- */
export function chooseMove(
  parsed: ParsedBoard,
): Cell | null {
  const { occupied, empties } = parsed;
  if (!empties || empties.length === 0) return null;



  /* C) Immediate win/block with smarter tie-break when both exist */
  {
    const ourWins = immediateWinners(occupied, "Y");
    const oppWins = immediateWinners(occupied, "O");
    const choice = decideWinOrBlock(occupied, ourWins, oppWins);
    if (choice) return choice;
  }

  /* D) Threat-first among safest moves (favor inner corners, then edges) */
  {
    let minRisk = Infinity;
    const riskMap = new Map<Cell, number>();
    for (const c of empties) {
      const r = countThreats(withMove(occupied, c, "Y"), "O");
      riskMap.set(c, r);
      if (r < minRisk) minRisk = r;
    }

    let best: Cell | null = null;
    let bestTh = -1, bestTie = -Infinity;

    for (const c of empties) {
      if (riskMap.get(c)! !== minRisk) continue;
      const th = countThreats(withMove(occupied, c, "Y"), "Y");
      const tier =
        isInnerCorner(c) ? 2000 :
        isInnerEdge(c)   ? 1000 : 0;
      const tie = tier + mobility(c) * 2 + linesThrough(c);
      if (th > bestTh || (th === bestTh && tie > bestTie)) {
        best = c; bestTh = th; bestTie = tie;
      }
    }
    if (best) return best;
  }

  /* E) 1-ply minimax mill-accumulation fallback */
  {
    let best: Cell | null = null;
    let bestScore = -Infinity;

    for (const c of empties) {
      const afterUs = withMove(occupied, c, "Y");
      const ourEval = evalForYAfterPlacing(occupied, afterUs, c);

      let oppBest = -Infinity;
      for (const r of empties) {
        if (r === c) continue;
        const afterOpp = withMove(afterUs, r, "O");
        const e = evalForOAfterPlacing(afterUs, afterOpp, r);
        if (e > oppBest) oppBest = e;
      }
      if (!isFinite(oppBest)) oppBest = 0;

      const nudge = isInnerCorner(c) ? 0.001 : 0;
      const score = ourEval - LAMBDA * oppBest + nudge;

      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (best) return best;
  }

  /* F) Fallback: most connected node */
  {
    let best: Cell | null = null, bestDeg = -1;
    for (const c of empties) {
      const d = mobility(c);
      if (d > bestDeg) { bestDeg = d; best = c; }
    }
    return best;
  }
}