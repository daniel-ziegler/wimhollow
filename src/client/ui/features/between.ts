// What one piece of gear just did for another through a patch (rules/features/between.ts): a light hops between their slots, and a slot glows while something waits for its next use.
import { SOUND_LAB, TRY } from '../../address';
import { soundPage } from '../sounds/page';
import './between.css';
import type { BetweenNews } from '../../../rules/features/between';
import type { ChainNews } from '../../../rules/features/chains';
import { ITEMS, WEAR_SLOTS } from '../../../rules/items';
import { craftPage } from './craft-try';
import { feelPage } from './feel-try';
import { tryPage } from './between-try';
import type { StartScreen } from './screen';

const put = (tag: string, name: string) => { const el = document.createElement(tag); el.className = name; document.getElementById('hud')!.append(el); return el; };
const gone = (el: HTMLElement, moves: Keyframe[], duration: number) => { void el.animate(moves, { duration, easing: 'ease-in-out' }).finished.then(() => el.remove(), () => el.remove()); };
/** "−1 s", rising from there. */
function saysSooner(r: DOMRect, ms: number) {
  if (ms < 50) return;
  const el = put('b', 'between-sooner'), x = r.left + r.width / 2, y = r.top - 4;
  el.textContent = `−${Math.round(ms / 100) / 10} s`;
  gone(el, [{ transform: `translate(${x}px, ${y}px) translate(-50%, -60%) scale(0.6)`, opacity: 0 }, { transform: `translate(${x}px, ${y - 8}px) translate(-50%, -100%)`, opacity: 1, offset: 0.2 }, { transform: `translate(${x}px, ${y - 14}px) translate(-50%, -100%)`, opacity: 1, offset: 0.75 }, { transform: `translate(${x}px, ${y - 24}px) translate(-50%, -100%)`, opacity: 0 }], 1100);
}
/** On the open patchwork a spark runs through a Daisy Chain, from its green arrow to its yellow one. from: its place on the board. */
function alongPatch(from: number) {
  const [back, front] = ['[data-back]', ':not([data-back])'].map(which => document.querySelector(`#hud [data-arrow="${from}"]${which}`)?.getBoundingClientRect());
  if (!front?.width) return;
  const x = (r: DOMRect) => r.left + r.width / 2, y = (r: DOMRect) => r.top + r.height / 2, start = back?.width ? back : front;
  gone(put('i', 'between-spark on-board'), [{ transform: `translate(${x(start)}px, ${y(start)}px) scale(0.7)` }, { transform: `translate(${x(front)}px, ${y(front)}px) scale(1.3)`, offset: 0.75 }, { transform: `translate(${x(front)}px, ${y(front)}px) scale(2.2)`, opacity: 0 }], 520);
}

export const between: StartScreen = app => {
  if (!app.game.gear) return {};
  const trying = TRY.includes('show=between') ? tryPage(app) : null, feel = TRY.includes('show=feel') ? SOUND_LAB ? soundPage(app) : feelPage(app) : null, craft = TRY.includes('show=craft') ? craftPage(app) : null;
  /** The slots left of the bar. */
  const slotAt = (slot: string) => document.querySelector<HTMLElement>(`#worn [data-wear="${slot}"]`);
  let lit: readonly string[] = [];
  return {
    ...(feel && { welcome: feel.welcome }), ...(craft && { welcome: craft.welcome }),
    changed() { trying?.mark(); craft?.changed(); },
    news(news) {
      const m = news as BetweenNews | ChainNews;
      if ('lit' in m) { lit = m.lit; return; }
      const { back, front, item } = 'chain' in m ? m.chain : m.moment;
      if ('chain' in m && m.chain.ms) {
        alongPatch(m.chain.from);
        // How much sooner, over what is ready sooner: the slot, or while the patchwork is open the patch in front.
        const at = front ? slotAt(front) : null;
        if (at) saysSooner(at.getBoundingClientRect(), m.chain.ms);
      }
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
