// Tells this browser's land about pools and frost, so that your own steps are slow there at once, and says how to get loose from a Sipcap the first times.
import type { TendNews } from '../../../rules/features/tending';
import { kept } from '../pane';
import type { StartScreen } from './screen';

const CUT = 'cut-a-thread';
export const tending: StartScreen = app => {
  let tied = false;
  return {
    // nets.ts forgets every slow place, these too.
    welcome() { tied = false; },
    news(news) {
      const m = news as TendNews, { game } = app;
      if (m.t === 'patch') game.land.snags.set(m.id, { x: m.x, z: m.z, radius: m.wide, pace: m.pace });
      else if (m.t === 'gone') game.land.snags.delete(m.id);
      else if (m.t === 'thread' && m.who === game.you) { if (!tied && !kept.read<boolean>(CUT)) app.say('It drinks from you! Swing at the thread, or walk away until it tears.'); tied = true; }
      else if (m.t === 'snap' && tied) { tied = false; if (m.cut) kept.write(CUT, true); }
    },
  };
};
