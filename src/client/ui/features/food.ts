// Eating: E or a click with food in hand, or the button in the bag. What it does is shown when you eat it.
// After that each buff has a round sign below your health, with a ring around it that runs out.
import { linesOfBuffs, linesOfFood } from '../item-effects';
import type { FoodNews } from '../../../rules/features/food';
import { isFood, type BuffId, type FoodId } from '../../../rules/food';
import { SEASONS } from '../../../rules/dishes';
import { ITEMS } from '../../../rules/items';
import { fedOf, forgetFed, hearFed, keepSure, LED, wouldEat, wouldLose } from '../../fed';
import { fightOf } from '../../fight';
import { BUFF_NAMES, buffSign } from '../buff-signs';
import { picture } from '../pictures';
import { MORE_TIPS, Tip } from '../tip';
import type { Offer, StartScreen } from './screen';
import './food.css';

/** How long the words stay, and how long before its end a sign begins to blink, in milliseconds. */
const READ_MS = 6000, ENDS_MS = 20_000;
/** Eating comes after whatever stands within this many tiles, so that E at a fire with a crop in hand cooks it. */
const BEHIND = 5;
type SignId = BuffId | 'heals';
interface Sign { id: SignId; food: FoodId; until: number; lasts: number; power: number }

const leftText = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export const food: StartScreen = app => {
  const { game } = app, fight = fightOf(game), says = document.createElement('div'), row = document.createElement('div');
  if (!game.gear) return {};
  says.id = 'ate'; says.setAttribute('role', 'status'); row.id = 'fed'; row.hidden = true; row.setAttribute('role', 'list'); row.setAttribute('aria-label', 'What your food does');
  document.getElementById('hud')!.append(says);
  const signs = new Map<SignId, HTMLElement>();
  let read = 0;
  const now = (): Sign[] => {
    const at = performance.now(), { eaten, healing } = fedOf(game);
    return [
      ...(healing && healing.until > at ? [{ id: 'heals' as const, food: healing.food, until: healing.until, lasts: healing.lasts, power: 0 }] : []),
      ...eaten.filter(e => e.until > at).flatMap(({ food: item, until, lasts, does }) => (Object.entries(does) as [BuffId, number][]).map(([id, power]) => ({ id, food: item, until, lasts, power }))),
    ];
  };
  const mine = () => { const { held } = app; return isFood(held) && game.bag[held] && !fight.isDown && !fight.fighting(performance.now()) && wouldEat(game, held) ? held : null; };
  const eat = (item: FoodId) => app.ask('food', { eat: item });
  const tell = (item: FoodId, name: string, lines: readonly string[]) => {
    says.innerHTML = `${picture(item, false, true)}<div><h2>${name}</h2>${lines.map(l => `<p>${l}</p>`).join('')}</div>`;
    // Whoever took it in hand with a key still sees its card there, which says the same.
    Tip.hideAll();
    says.classList.add('on'); read = performance.now() + READ_MS;
  };
  for (const id of Object.keys(BUFF_NAMES) as SignId[]) MORE_TIPS.set(`fed-${id}`, () => {
    const sign = now().find(s => s.id === id);
    if (!sign) return '';
    return `<div class="tip-text"><h2>${BUFF_NAMES[id]}</h2><p class="kind"><span>${ITEMS[sign.food].name} · ${leftText(sign.until - performance.now())} left</span></p>${(id === 'heals' ? linesOfFood(sign.food).slice(0, 1) : linesOfBuffs({ [id]: sign.power })).map(l => `<p>${l}</p>`).join('')}</div>`;
  });
  /** Puts the signs there that belong there, and only touches those that changed. */
  function draw() {
    const all = now();
    // Below your health, over the goals.
    if (!row.isConnected) document.getElementById('tracks')?.prepend(row);
    for (const [id, el] of signs) if (!all.some(s => s.id === id)) { el.remove(); signs.delete(id); }
    for (const { id, food: item } of all) {
      let el = signs.get(id);
      if (!el) {
        signs.set(id, el = document.createElement('span')); el.dataset.tip = `fed-${id}`; el.tabIndex = 0; el.setAttribute('role', 'listitem');
        el.innerHTML = `<svg class="ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle class="left" cx="24" cy="24" r="21" pathLength="100"/></svg>${buffSign(id)}<i></i>`;
      }
      el.setAttribute('aria-label', `${BUFF_NAMES[id]}, from ${ITEMS[item].name}`);
      if (el.dataset.food !== item) { el.dataset.food = item; el.querySelector('i')!.innerHTML = picture(item, false, true); }
      row.append(el);
    }
    row.hidden = !all.length;
  }
  return {
    welcome() { forgetFed(game); read = 0; says.classList.remove('on'); draw(); },
    news(news) {
      const heard = news as FoodNews, saved = heard.who === game.you && heard.saved ? now().find(s => s.id === 'saves') : undefined, gone = heard.who === game.you && heard.now ? wouldLose(game, heard.now) : [];
      hearFed(game, heard);
      if (heard.who !== game.you) return;
      draw();
      if (saved) tell(saved.food, 'Still standing', [`Your ${ITEMS[saved.food].name.toLowerCase()} kept you on your feet.`]);
      const { season } = heard;
      if (heard.now) tell(heard.now, ITEMS[heard.now].name, [...linesOfFood(heard.now), ...(season && season !== 'moonmorel' && season !== 'cloudberry' ? [`${SEASONS[season].name}: ${SEASONS[season].does}`] : []), ...(gone.length ? [`Takes the place of: ${gone.map(id => BUFF_NAMES[id]).join(', ')}`] : [])]);
    },
    /** What E would do with food in hand, until eating it again would bring nothing. */
    offer(): Offer | null {
      const item = mine();
      return item && { word: 'Eat', name: ITEMS[item].name, far: BEHIND, at: { x: game.position.x, y: 1.9, z: game.position.z }, use: () => eat(item) };
    },
    press() { const item = mine(); if (item) eat(item); return item !== null; },
    frame(at) {
      keepSure(game);
      if (LED.delete(game)) app.ask('food', { found: true });
      if (read && at > read) { read = 0; says.classList.remove('on'); }
      if (!signs.size) return;
      const all = now();
      if (all.length !== signs.size) draw();
      for (const { id, until, lasts } of all) {
        const el = signs.get(id), left = until - performance.now();
        if (!el) continue;
        el.style.setProperty('--left', (100 * Math.min(1, left / lasts)).toFixed(1));
        el.classList.toggle('ends', left < Math.min(ENDS_MS, lasts / 4));
      }
    },
  };
};
