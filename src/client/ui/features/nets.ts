// Tells this browser's land when you are in a net, so that your own steps are slow at once, and says how to get out the first times.
import type { NetNews } from '../../../rules/features/nets';
import { kept } from '../pane';
import type { StartScreen } from './screen';

const TORN = 'tore-a-net', CAUGHT = 'Caught in a net! Swing to tear it.', FRIEND = 'A friend is caught in a net! One hit cuts them free.';
export const nets: StartScreen = app => {
  let told = false;
  return {
    welcome() { app.game.land.nets.clear(); },
    news(news) {
      const m = news as NetNews, { game } = app;
      if (m.t === 'held') {
        if (m.who !== game.you) { if (!told) app.say(FRIEND); told = true; return; }
        if (!game.land.nets.has(game.position) && !kept.read<boolean>(TORN)) app.say(CAUGHT);
        game.land.nets.set(game.position, m.pace);
      } else if (m.t === 'free' && m.who === game.you) { game.land.nets.delete(game.position); if (m.torn) kept.write(TORN, true); }
    },
  };
};
