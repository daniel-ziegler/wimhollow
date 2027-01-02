// What others, or your own light, give you for a few seconds (rules/features/gifts.ts): a round sign below your health like those of food, whose ring runs out, and small signs over friends. The numbers show when you point at either.
import { GLARE } from '../../../rules/element-tricks';
import type { BuffId } from '../../../rules/food';
import type { Gift } from '../../../rules/shared-gifts';
import { allyBars } from '../../ally-bars';
import type { Game } from '../../game';
import { tricksOf } from '../../tricks';
import { buffSign } from '../buff-signs';
import { picture } from '../pictures';
import { MORE_TIPS } from '../tip';
import type { StartScreen } from './screen';
import './gift-signs.css';

const SIGNS: readonly (readonly [keyof Gift, BuffId | 'heals'])[] = [['stronger', 'strikes'], ['quicker', 'quick'], ['crits', 'crits'], ['guards', 'armor'], ['heals', 'heals']];
const part = (n: number) => `${Math.round(n * 100)}%`, SAYS: { readonly [K in keyof Gift]-?: (n: number) => string } = { stronger: n => `+${part(n)} damage`, quicker: n => `+${part(n)} attack speed`, crits: n => `+${part(n)} critical hits`, guards: n => `${part(n)} less harm`, heals: n => `${Math.round(n * 10) / 10} health a second` };
const has = (gift: Gift) => SIGNS.filter(([what]) => gift[what]);
/** In a few words each, for the card of whoever you point at too. */
export const giftWords = (gift: Gift): string[] => has(gift).map(([what]) => SAYS[what](gift[what]!));
export const giftOn = (game: Game, who: number): Gift | null => { const gift = tricksOf(game).now.gifts.find(g => g.who === who)?.gift; return gift && has(gift).length ? gift : null; };

/** How much of a light's time is left, from 1 to 0. Whatever stands on the ground, such as a banner, gives for as long as you stay. */
const leftOf = (game: Game, who: number) => { const gone = performance.now() - (tricksOf(game).reached.get(who) ?? -Infinity); return gone < GLARE.lasts ? 1 - gone / GLARE.lasts : null; };

export const giftSigns: StartScreen = app => {
  const { game } = app, sign = document.createElement('span'); let shows = '', lit = 0;
  sign.id = 'given'; sign.dataset.tip = 'given'; sign.tabIndex = 0; sign.setAttribute('role', 'listitem');
  MORE_TIPS.set('given', () => { const gift = giftOn(game, game.you); return gift ? `<div class="tip-text"><h2>${leftOf(game, game.you) === null ? 'From a banner' : 'In the light'}</h2>${giftWords(gift).map(w => `<p>${w}</p>`).join('')}</div>` : ''; });
  allyBars.gets = who => { const gift = giftOn(game, who); return gift ? has(gift).map(([, id]) => id).join() : ''; };
  const draw = (gift: Gift | null) => {
    const row = document.getElementById('fed'), ids = gift ? has(gift).map(([, id]) => id) : [], says = ids.join();
    if (!row || says === shows && (!gift || sign.isConnected)) return;
    shows = says;
    if (!gift) { sign.remove(); row.hidden = !row.childElementCount; return; }
    sign.setAttribute('aria-label', giftWords(gift).join(', '));
    sign.innerHTML = `<svg class="ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle class="left" cx="24" cy="24" r="21" pathLength="100"/></svg><b class="of-${Math.min(4, ids.length)}">${ids.slice(0, 4).map(id => `<span>${buffSign(id)}</span>`).join('')}</b><i>${picture('radiance_patch', false, true)}</i>`;
    if (!sign.isConnected) { if (!row.isConnected) document.getElementById('tracks')?.prepend(row); row.prepend(sign); row.hidden = false; }
  };
  return { frame() {
    const gift = giftOn(game, game.you); draw(gift); if (!gift) return;
    const left = leftOf(game, game.you), at = tricksOf(game).reached.get(game.you) ?? 0;
    sign.style.setProperty('--left', (100 * (left ?? 1)).toFixed(1)); sign.classList.toggle('stays', left === null);
    // A new light fills it up again, and you see that.
    if (at !== lit) { if (lit && performance.now() - at < 300) sign.animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], 260); lit = at; }
  } };
};
