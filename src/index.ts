import 'dotenv/config';
import { parseBoard } from './utils/boardParser.js';
import { chooseMove } from './strategy/chooseMove.js';
import { chooseMove2 } from './strategy/chooseMovev2.js';
import { chooseMoveMirror } from './strategy/chooseMove_mirror.js'
import { apiBoard, apiLogin, apiMove } from './api/api.js';
import { FAST_POLL_MS, GAME_MODE, SLOW_POLL_MS } from './consts/Presets.js';
import { addTimer } from './utils/addTimer.js';



async function main() {
  const token = await apiLogin();
  while (token) {
    const boardPayload = await apiBoard(token);
    if (!boardPayload) { await addTimer(SLOW_POLL_MS); continue; }
    const parsed = parseBoard(boardPayload);

    if (parsed.state === 'END_YOU_WIN' || parsed.state === 'END_YOU_LOST' || parsed.state === 'END_EQUALS') {
      console.log('Game is over:', parsed.state === 'END_YOU_LOST' ? 'You are loser and game is over' : parsed.state);
      break;
    }

    if ((boardPayload as any).state === 'WAIT_FOR_YOU') {
    let move
    if (GAME_MODE === "mirror") {
      move = chooseMoveMirror(parsed);
    } else {
      move = chooseMove2(parsed);
    }
      if (!move) { await addTimer(FAST_POLL_MS); continue; }
      console.log('My move:', move);
      await apiMove(token, move);
      await addTimer(FAST_POLL_MS);
    } else {
      await addTimer(SLOW_POLL_MS);
    }
  }
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});