// Tells this browser's land when a Huffball's tentacle holds you, so that your own steps are slower at once, and says how to get loose the first times.
import type { TendrilNews } from '../../../rules/features/tendrils';
import { kept } from '../pane';
import type { StartScreen } from './screen';

const TORN = 'tear-a-tentacle';
export const tendrils: StartScreen = app => {
  const paces = new Map<number, number>();
  const drag = () => { const { clung } = app.game.land; if (paces.size) clung.set(app.game.position, Math.min(...paces.values())); else clung.delete(app.game.position); };
  return {
    welcome() { paces.clear(); app.game.land.clung.clear(); },
    news(news) {
      const m = news as TendrilNews;
      if (m.who !== app.game.you) return;
      if (m.t === 'cling') { if (!paces.size && !kept.read<boolean>(TORN)) app.say('It drinks your strength! Walk until the tentacle is tight, then dash to tear it.'); paces.set(m.by, m.pace); drag(); }
      else if (m.t === 'loose') { paces.delete(m.by); drag(); if (m.torn) kept.write(TORN, true); }
    },
  };
};
