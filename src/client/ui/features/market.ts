// The moon piece: Wim's words about it, E at the door in the cliff, and what Wim says when it sees the market again. The rules are in rules/features/market.ts.
import type { MarketNews } from '../../../rules/features/market';
import type { WimLineId } from '../../../rules/wim-lines';
import { companionOf } from '../../companion';
import { hearMarket, moonDoor } from '../../market';
import { hearTrader } from '../../trader';
import { moments } from '../moments';
import { showing } from '../showing';
import { wimText } from '../../wim-lines';
import { memoryScene } from './memory';
import { hearMemory } from '../../memory';
import type { StartScreen } from './screen';

/** From how far away the piece reaches the door, in tiles from the middle of the slab. */
const REACH = 3.4;
/** What the card says about the piece. What it is for, Ondalo doesn't know. */
const ABOUT = 'A crescent of pale stone that Ondalo found in the forest.';
/** So long Wim waits with what it says, in milliseconds: once you have closed the card with the piece, and until you have looked around at the market. */
const AFTER_GIFT = 600, AFTER_ARRIVING = 900;

export const market: StartScreen = app => {
  const { game } = app, wim = companionOf(game), memory = memoryScene(app);
  let line: WimLineId | null = null, at = 0;
  /** The piece's card: it waits until Ondalo has finished, and then Wim waits until you have closed it. */
  let card: 'waits' | 'shows' | null = null;
  return {
    welcome() { hearMarket(game, null); hearMemory(game, false); line = null; card = null; },
    news(news) {
      const { stage, now, remembers, early, shut } = news as MarketNews;
      hearTrader(game, shut === true);
      hearMemory(game, remembers === true);
      if (now) { card = stage === 'go' ? 'waits' : null; line = stage === 'go' ? 'market.piece' : 'market.ruins'; at = performance.now() + (stage === 'go' ? AFTER_GIFT : AFTER_ARRIVING); }
      // Wim only sets off once it has said where to.
      if (!now || stage !== 'go') hearMarket(game, stage, early);
    },
    still: () => memory.runs,
    frame(now, elapsedMs) {
      memory.frame(elapsedMs, line !== null);
      if (document.getElementById('trader-says')?.hidden === false) return;
      if (card === 'waits') { moments.gift({ gift: 'moon_piece', about: ABOUT }); card = 'shows'; }
      if (card === 'shows') { if (showing.waits) return; card = null; at = now + AFTER_GIFT; }
      if (!line || now < at || !wim.here) return;
      const words = { text: wimText(line), needs: [] };
      // About the piece it doesn't wait for a click: with "Let's go!" it is on its way.
      if (line === 'market.piece') { hearMarket(game, 'go'); wim.remarks(words); wim.loops(); } else wim.gasps(words);
      line = null;
    },
    offer() {
      const door = game.bag.moon_piece ? moonDoor(game) : null;
      if (!door || door.state.open === true) return null;
      const far = Math.hypot(door.x - game.position.x, door.z - game.position.z);
      return far > REACH ? null : { word: 'Place', name: 'Moon Piece', far: Math.max(0, far - 1.4), at: { x: door.x, y: 2.6, z: door.z }, thing: door.id, use: () => app.ask('market', { place: true }) };
    },
  };
};
