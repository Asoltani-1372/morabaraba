import type { BoardPreset, Cell, PresetsMap } from "../types.js"; // if you split types

export const PRESETS: PresetsMap = {
  morabaraba24: {
    cells: [
      'A1','D1','G1',
      'B2','D2','F2',
      'C3','D3','E3',
      'A4','B4','C4','E4','F4','G4',
      'C5','D5','E5',
      'B6','D6','F6',
      'A7','D7','G7',
    ],
    winLines: [
      ['A1','D1','G1'], ['B2','D2','F2'], ['C3','D3','E3'],
      ['A4','B4','C4'], ['E4','F4','G4'], ['C5','D5','E5'],
      ['B6','D6','F6'], ['A7','D7','G7'],
      ['A1','A4','A7'], ['B2','B4','B6'], ['C3','C4','C5'],
      ['D1','D2','D3'], ['D5','D6','D7'], ['E3','E4','E5'],
      ['F2','F4','F6'], ['G1','G4','G7'],
      ['G1','F2','E3'], ['E5','F6','G7'], ['A1','B2','C3'], ['C5','B6','A7']
    ],
    neighbors: {
      A1: ['D1','A4'], D1: ['A1','G1','D2'], G1: ['D1','G4'],
      B2: ['D2','B4'], D2: ['B2','F2','D1','D3'], F2: ['D2','F4'],
      C3: ['D3','C4'], D3: ['C3','E3','D2'], E3: ['D3','E4'],
      A4: ['A1','B4','A7'], B4: ['A4','C4','B2','B6'], C4: ['B4','C3','C5'],
      E4: ['E3','F4','E5'], F4: ['E4','G4','F2','F6'], G4: ['F4','G1','G7'],
      C5: ['C4','D5'], D5: ['C5','E5','D6'], E5: ['D5','E4'],
      B6: ['B4','D6'], D6: ['B6','F6','D5','D7'], F6: ['D6','F4'],
      A7: ['A4','D7'], D7: ['A7','G7','D6'], G7: ['D7','G4'],
    },
    strategic: {
      crossCenters: ['D1','D2','D3','D5','D6','D7','A4','B4','C4','E4','F4','G4'],
      outerCorners: ['A1','G1','A7','G7'],
      midEdges: ['B2','F2','C3','E3','C5','E5','B6','F6'],
    }
  }
};


export const OPPOSITE_PAIRS: [Cell, Cell][] = [
  ["A1","G7"],
  ["B2","F6"],
  ["C3","E5"],
  ["A7","G1"],
  ["B6","F2"],
  ["C5","E3"],
  ["D1","D7"],
  ["D2","D6"],
  ["D3","D5"],
  ["A4","G4"],
  ["B4","F4"],
  ["C4","E4"],
];

export const DOMAIN   = process.env.GAME_DOMAIN ?? 'https://rbc.sysx.ir';
export const GAME_ID  = process.env.GAME_ID ?? 'game-room-1';
export const USERNAME =  '23132';
export const PASSWORD = process.env.PASSWORD ?? '123';
export const GAME_MODE = (process.env.GAME_MODE ?? "normal").toLowerCase() as "normal" | "mirror";

export  const FAST_POLL_MS = Number(process.env.FAST_POLL_MS ?? 600);
export  const SLOW_POLL_MS = Number(process.env.SLOW_POLL_MS ?? 2500);

