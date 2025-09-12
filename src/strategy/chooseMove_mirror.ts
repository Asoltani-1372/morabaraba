// src/strategy/chooseMove_mirror.ts
import { OPPOSITE_PAIRS, PRESETS } from "../consts/Presets.js";
import type { Cell, ParsedBoard } from "../types.js";

const BOARD = PRESETS.morabaraba24;


export function chooseMoveMirror(parsed: ParsedBoard): Cell | null {
  const { occupied, empties } = parsed;
  if (!empties || empties.length === 0) return null;

  for (const [c1, c2] of OPPOSITE_PAIRS) {
    if (occupied.get(c1) === "O" && empties.includes(c2)) return c2;
    if (occupied.get(c2) === "O" && empties.includes(c1)) return c1;
  }

  return null;
}