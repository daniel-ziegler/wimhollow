// Once the last enemy of a camp with a gate has fallen, the view goes to the gate for a moment while it sinks into the ground, so that everyone sees where it goes on. Any key or click ends that.
import type { IsleNews } from '../../../rules/features/camp-grounds/stage';
import { campWay, forgetWay, hearWay } from '../../camp-way';
import { fightOf } from '../../fight';
import type { StartScreen } from './screen';

/** In milliseconds: how long the view takes to get there, and when it comes back. */
const LOOK = { pace: 700, lasts: 2900, wide: 9, deep: 9 };

export const watchGate: StartScreen = app => {
  let until = 0;
  const back = () => { if (until) { until = 0; app.look(null); } };
  for (const what of ['keydown', 'pointerdown'] as const) window.addEventListener(what, () => { if (until && performance.now() > until - LOOK.lasts + LOOK.pace) back(); }, true);
  return {
    welcome() { back(); forgetWay(); },
    news(news) {
      const m = news as IsleNews;
      if (m.t === 'begin') { back(); forgetWay(); }
      if (m.t !== 'way' || !hearWay(m) || app.looking || app.still || fightOf(app.game).health <= 0) return;
      until = performance.now() + LOOK.lasts; app.look({ ...campWay.gate!, wide: LOOK.wide, deep: LOOK.deep, pace: LOOK.pace });
    },
    frame(now) { if (until && (now > until || fightOf(app.game).health <= 0)) back(); },
  };
};
