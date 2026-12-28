// What one piece of gear just did for another through a patch (rules/features/between.ts): a light hops between their slots, and a slot glows while something waits for its next use.
import { TRY } from '../../address';
import './between.css';
import type { BetweenNews } from '../../../rules/features/between';
import type { ChainNews } from '../../../rules/features/chains';
import { ITEMS, WEAR_SLOTS } from '../../../rules/items';
import { fightOf } from '../../fight';
import { craftPage } from './craft-try';
import { feelPage } from './feel-try';
import { tryPage } from './between-try';
import type { StartScreen } from './screen';

export const between: StartScreen = app => {
  if (!app.game.gear) return {};
  const trying = TRY.includes('show=between') ? tryPage(app) : null, feel = TRY.includes('show=feel') ? feelPage(app) : null, craft = TRY.includes('show=craft') ? craftPage(app) : null, fight = fightOf(app.game);
  /** The slots left of the bar. */
  const slotAt = (slot: string) => document.querySelector<HTMLElement>(`#worn [data-wear="${slot}"]`);
  let lit: readonly string[] = [];
  return {
    ...(feel && { welcome: feel.welcome }), ...(craft && { welcome: craft.welcome }),
    changed() { trying?.mark(); craft?.changed(); },
    news(news) {
      const m = news as BetweenNews | ChainNews;
      if ('lit' in m) { lit = m.lit; return; }
      if ('shield' in m) { fight.shieldAgain = { until: performance.now() + m.shield, every: m.every }; return; }
      const { back, front, item } = 'chain' in m ? m.chain : m.moment;
      if (!back || !front) return;
      const a = slotAt(back)?.getBoundingClientRect(), b = slotAt(front)?.getBoundingClientRect();
      if (!a || !b) return;
      // A light hops from the piece that set it off to the other one.
      const spark = document.createElement('i'), x = (r: DOMRect) => r.left + r.width / 2, y = a.top + a.height * 0.3;
      spark.className = 'between-spark'; spark.title = ITEMS[item].name;
      document.getElementById('hud')!.append(spark);
      void spark.animate([{ transform: `translate(${x(a)}px, ${y}px)` }, { transform: `translate(${(x(a) + x(b)) / 2}px, ${y - 46}px) scale(1.5)`, offset: 0.5 }, { transform: `translate(${x(b)}px, ${y}px)` }], { duration: 420, easing: 'ease-in-out' }).finished.then(() => spark.remove(), () => spark.remove());
    },
    frame(now) {
      trying?.frame(now); feel?.frame(now); craft?.frame();
      for (const slot of WEAR_SLOTS) slotAt(slot)?.classList.toggle('set-off', lit.includes(slot));
    },
  };
};
