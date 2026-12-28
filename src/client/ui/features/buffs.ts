// The buffs that you have from food: one small round sign for each kind below your health, with a ring that runs out. It also keeps what the cooking screen needs to know of your kitchen (rules/buffs.ts).
import { BUFF_KINDS, FIRST_KITCHEN, KIND_NAMES, KITCHEN, levelOf, PLAIN_PLATE, type BuffKind, type Kitchen, type Plate } from '../../../rules/buffs';
import type { DishId } from '../../../rules/dishes';
import type { BuffsNews } from '../../../rules/features/buffs';
import type { Plates } from '../../../rules/features/plates';
import { ITEMS } from '../../../rules/items';
import { linesOf, plainOf } from '../effect';
import { buffEffects } from '../item-effects';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import './buffs.css';

/** What this browser knows of the kitchen, which cooking.ts fills in. */
export const home: { kitchen: Kitchen; skill: number; plates: Plates; /** The dish that you ate last, as it was cooked. */ served: { dish: DishId; power: number; lasts: number } | null; readonly level: number } = { kitchen: FIRST_KITCHEN, skill: 0, plates: {}, served: null, get level() { return levelOf(this.skill); } };
/** "+10% damage, +7% attack speed for 5 min". */
export const buffText = (dish: DishId, plate: Pick<Plate, 'power' | 'lasts'> = home.plates[dish]?.[0] ?? PLAIN_PLATE()) => linesOf(buffEffects(dish, plate)).map(line => plainOf(line.html)).join(', ');
/** It blinks when so little is left, in milliseconds. */
const SOON = 30_000;
const clock = (ms: number) => { const s = Math.ceil(ms / 1000); return s > 90 ? `${Math.ceil(s / 60)} min` : `${s} s`; };

export const buffs: StartScreen = ({ game }) => {
  if (!game.gear || !KITCHEN.on) return {};
  const row = document.createElement('div'), signs = {} as Record<BuffKind, HTMLElement>, on: { [K in BuffKind]?: { ends: number; lasts: number } } = {};
  row.id = 'buffs'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Buffs from food');
  for (const kind of BUFF_KINDS) { const sign = document.createElement('div'); sign.className = `buff ${kind}`; sign.hidden = true; signs[kind] = sign; row.append(sign); }
  const write = (sign: HTMLElement, ends: number, lasts: number, now: number) => {
    const left = Math.max(0, ends - now), text = clock(left), words = sign.querySelector('span')!;
    sign.style.setProperty('--left', `${(left / lasts * 100).toFixed(1)}%`); sign.classList.toggle('soon', left < SOON);
    if (words.textContent !== text) words.textContent = text;
  };
  return {
    welcome() { for (const kind of BUFF_KINDS) { delete on[kind]; signs[kind].hidden = true; } document.getElementById('tracks')?.prepend(row); },
    news(news) {
      const heard = news as BuffsNews;
      if ('plates' in heard) { home.plates = heard.plates; return; }
      const now = performance.now();
      for (const kind of BUFF_KINDS) {
        const one = heard.on[kind], sign = signs[kind];
        sign.hidden = !one;
        if (!one) { delete on[kind]; continue; }
        if (one.left >= one.lasts) home.served = one;
        on[kind] = { ends: now + one.left, lasts: one.lasts };
        sign.innerHTML = `<i>${picture(one.dish, false, true)}</i><b>${linesOf(buffEffects(one.dish, one)).map(line => plainOf(line.html).replace(/\sfor\s[\d.]+\s(min|s)$/, '')).join('<br>')}</b><span></span>`;
        sign.title = `${KIND_NAMES[kind]}: ${ITEMS[one.dish].name}`;
        write(sign, on[kind].ends, one.lasts, now);
      }
    },
    frame(now) { for (const kind of BUFF_KINDS) { const mine = on[kind]; if (mine) write(signs[kind], mine.ends, mine.lasts, now); } },
  };
};
