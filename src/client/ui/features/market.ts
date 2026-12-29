// The moon piece: Wim's words about it, E at the door in the cliff, and what Wim says when it sees the market again. The rules are in rules/features/market.ts.
import type { MarketNews } from '../../../rules/features/market';
import type { WimLineId } from '../../../rules/wim-lines';
import { companionOf } from '../../companion';
import { hearMarket, moonDoor } from '../../market';
import { itemInfo } from '../../../rules/items';
import { moments } from '../moments';
import { picture } from '../pictures';
import { wimText } from '../../wim-lines';
import { memoryScene } from './memory';
import { hearMemory } from '../../memory';
import type { StartScreen } from './screen';

/** From how far away the piece reaches the door, in tiles from the middle of the slab. */
const REACH = 3.4;
/** So long Wim waits with what it says, in milliseconds: until you have read what Ondalo said, and until you have looked around at the market. */
const AFTER_GIFT = 4200, AFTER_ARRIVING = 900;

export const market: StartScreen = app => {
  const { game } = app, wim = companionOf(game), memory = memoryScene(app);
  let line: WimLineId | null = null, at = 0;
  return {
    welcome() { hearMarket(game, null); hearMemory(game, false); line = null; },
    news(news) {
      const { stage, now, remembers } = news as MarketNews;
      hearMemory(game, remembers === true);
      if (now && stage === 'go') moments.tell({ title: 'A gift from Ondalo', rows: [{ picture: picture('moon_piece'), name: itemInfo('moon_piece').name }] });
      if (now) { line = stage === 'go' ? 'market.piece' : 'market.ruins'; at = performance.now() + (stage === 'go' ? AFTER_GIFT : AFTER_ARRIVING); }
      // Wim only sets off once it has said where to.
      if (!now || stage !== 'go') hearMarket(game, stage);
    },
    still: () => memory.runs,
    frame(now, elapsedMs) {
      memory.frame(elapsedMs, line !== null);
      if (!line || now < at || !wim.here || document.getElementById('trader-says')?.hidden === false) return;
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
