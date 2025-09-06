import { PRESETS } from "../consts/Presets.js";
import type { ParsedBoard } from "../types.js";

const BOARD = PRESETS.morabaraba24;

export function parseBoard(payload: Record<string, unknown>): ParsedBoard {
  const entries = Object.entries(payload).map(([k, v]) => [k.toUpperCase(), v] as const);
  const occupied = new Map<string, 'Y' | 'O'>();

  for (const [k, v] of entries) {
    if (!BOARD.cells.includes(k)) continue; // ignore invalid cells (e.g., D4)
    const mark = String(v).toUpperCase();
    if (mark === 'Y' || mark === 'O') occupied.set(k, mark);
  }

  const empties = BOARD.cells.filter((c : any)=> !occupied.has(c));
  return { state: (payload as any).state, occupied, empties };
}