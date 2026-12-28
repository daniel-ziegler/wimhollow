// Eating: E or a click with food in hand, or the button in the bag. What it does is shown when you eat it, and then a small sign counts down.
import { shortOf } from '../item-effects';
import { KITCHEN } from '../../../rules/buffs';
import { isDishId } from '../../../rules/dishes';
import { buffText, home } from './buffs';
import type { FoodNews } from '../../../rules/features/food';
import { FOODS, isFood, type FoodId } from '../../../rules/food';
import { ITEMS } from '../../../rules/items';
import { fightOf } from '../../fight';
import { picture } from '../pictures';
import type { Offer, StartScreen } from './screen';
import './food.css';

/** How long the words stay, in milliseconds. */
const READ_MS = 6000;

export const food: StartScreen = app => {
  const { game } = app, fight = fightOf(game), says = document.createElement('div'), sign = document.createElement('div');
  if (!game.gear) return {};
  says.id = 'ate'; says.setAttribute('role', 'status'); sign.id = 'fed'; sign.hidden = true;
  document.getElementById('hud')!.append(says);
  let meal: { food: FoodId; ends: number } | null = null, read = 0;
  const mine = () => { const { held } = app; return isFood(held) && game.bag[held] && (meal?.food !== held || KITCHEN.on && isDishId(held)) && !fight.isDown ? held : null; };
  const eat = (item: FoodId) => app.ask('food', { eat: item });
  const stop = () => { meal = null; read = 0; sign.hidden = true; says.classList.remove('on'); };
  return {
    welcome: stop,
    news(news) {
      const { who, food: item, left, now } = news as FoodNews;
      if (who !== game.you) return;
      if (left <= 0) { stop(); return; }
      const at = performance.now();
      meal = { food: item, ends: at + left };
      // Below your health, over the goals.
      document.getElementById('tracks')?.prepend(sign);
      sign.innerHTML = `<i>${picture(item, false, true)}</i><span></span>`; sign.title = shortOf(item); sign.hidden = false;
      if (!now) return;
      says.innerHTML = `${picture(item, false, true)}<div><h2>${ITEMS[item].name}</h2><p>${(KITCHEN.on && isDishId(item) && home.served?.dish === item && buffText(item, home.served)) || shortOf(item)}</p></div>`;
      says.classList.add('on'); read = at + READ_MS;
    },
    /** With food in hand it comes before anything else that E does, until it works. */
    offer(): Offer | null {
      const item = mine();
      return item && { word: 'Eat', name: ITEMS[item].name, far: 0, at: { x: game.position.x, y: 1.9, z: game.position.z }, use: () => eat(item) };
    },
    press() { const item = mine(); if (item) eat(item); return item !== null; },
    frame(now) {
      if (read && now > read) { read = 0; says.classList.remove('on'); }
      if (!meal) return;
      const left = meal.ends - now;
      if (left <= 0) { meal = null; sign.hidden = true; return; }
      sign.style.setProperty('--left', `${(left / FOODS[meal.food].lasts * 100).toFixed(1)}%`);
      const text = `${Math.ceil(left / 1000)} s`, words = sign.querySelector('span')!;
      if (words.textContent !== text) words.textContent = text;
    },
  };
};
