// Eating: E or a click with food in hand, or the button in the bag. In a fight a click strikes, and E still eats. What it does is shown when you eat it.
// After that each food has a round sign below your health with all its buffs in it, and a ring around it that runs out.
import { linesOfBuffs, linesOfFood } from '../item-effects';
import type { FoodNews } from '../../../rules/features/food';
import { FOODS, isEdible, isFood, type BuffId, type Buffs, type FoodId } from '../../../rules/food';
import { isSeason, seasonText, SPICES, spicesIn, type Season } from '../../../rules/spices';
import { ITEMS } from '../../../rules/items';
import { buffsOf, fedOf, forgetFed, hearFed, keepSure, LED, spiceOn, wouldEat, wouldLose } from '../../fed';
import { fightOf } from '../../fight';
import { BUFF_NAMES, buffSign } from '../buff-signs';
import { picture } from '../pictures';
import { MORE_TIPS, NOW, Tip } from '../tip';
import type { Offer, StartScreen } from './screen';
import './food.css';

/** How long the words stay, and how long before its end a sign begins to blink, in milliseconds. */
const READ_MS = 6000, ENDS_MS = 20_000;
/** Eating comes after whatever stands within this many tiles, so that E at a fire with a crop in hand cooks it. */
const BEHIND = 5;
/** One for each food, however many buffs it has. rests: those that a stronger one covers right now. */
interface Sign { food: FoodId; until: number; lasts: number; does: readonly (BuffId | 'heals')[]; rests: ReadonlySet<string>; buffs: Buffs; season?: Season | undefined }
const NONE: ReadonlySet<string> = new Set();

const namesOf = ({ does, season }: Sign) => [...does.map(id => BUFF_NAMES[id]), ...spicesIn(season).map(id => SPICES[id].name)].join(', ');
const leftText = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export const food: StartScreen = app => {
  const { game } = app, fight = fightOf(game), says = document.createElement('div'), row = document.createElement('div');
  if (!game.gear) return {};
  says.id = 'ate'; says.setAttribute('role', 'status'); row.id = 'fed'; row.hidden = true; row.setAttribute('role', 'list'); row.setAttribute('aria-label', 'What your food does');
  document.getElementById('hud')!.append(says);
  const signs = new Map<FoodId, HTMLElement>();
  let read = 0;
  const now = (): Sign[] => {
    const at = performance.now(), { eaten, healing } = fedOf(game), on = eaten.filter(e => e.until > at), counts = buffsOf(game);
    return [
      // What gives buffs too has its sign already.
      ...(healing && healing.until > at && !on.some(e => e.food === healing.food) ? [{ food: healing.food, until: healing.until, lasts: healing.lasts, does: ['heals' as const], rests: NONE, buffs: {} }] : []),
      ...on.map(({ food: item, until, lasts, does, season }): Sign => { const ids = Object.keys(does) as BuffId[]; return { food: item, until, lasts, does: ids, rests: new Set(ids.filter(id => does[id]! < counts[id]!)), buffs: does, season }; }),
    ];
  };
  const mine = () => { const { held } = app; return isEdible(held) && game.bag[held] && !fight.isDown && wouldEat(game, held) ? held : null; };
  const eat = (item: FoodId) => app.ask('food', { eat: item });
  const tell = (item: FoodId, name: string, lines: readonly string[]) => {
    says.innerHTML = `${picture(item, false, true)}<div><h2>${name}</h2>${lines.map(l => `<p>${l}</p>`).join('')}</div>`;
    // Whoever took it in hand with a key still sees its card there, which says the same.
    Tip.hideAll();
    says.classList.add('on'); read = performance.now() + READ_MS;
  };
  for (const item of Object.keys(FOODS) as FoodId[]) MORE_TIPS.set(`fed-${item}`, () => {
    const sign = now().find(s => s.food === item);
    if (!sign) return '';
    const lines = sign.does.flatMap(id => (id === 'heals' ? linesOfFood(item, sign.season).slice(0, 1) : linesOfBuffs({ [id]: sign.buffs[id] })).map(l => `<p${sign.rests.has(id) ? ' class="rests"' : ''}>${l}</p>`));
    return `<div class="tip-text"><h2>${ITEMS[item].name}</h2><p class="kind"><span>${sign.does.length + spicesIn(sign.season).length > 1 ? '' : `${namesOf(sign)} · `}${leftText(sign.until - performance.now())} left</span></p>${lines.join('')}${sign.season ? `<p>${seasonText(sign.season)}</p>` : ''}</div>`;
  });
  // Dishes with and without a spice are one kind of item in the bag, so its card says what is on the next one.
  NOW.push(item => { const spice = isFood(item) && spiceOn(game, item); return spice ? `<p>${seasonText(spice)}</p>` : null; });
  /** Puts the signs there that belong there, and only touches those that changed. */
  function draw() {
    const all = now();
    // Below your health, over the goals.
    if (!row.isConnected) document.getElementById('tracks')?.prepend(row);
    for (const [id, el] of signs) if (!all.some(s => s.food === id)) { el.remove(); signs.delete(id); }
    for (const sign of all) {
      const { food: item, does, rests, season } = sign, shows = [...does.map(id => `${id}${rests.has(id) ? '-' : ''}`), season ?? ''].join(' '), many = sign.buffs.bounty;
      let el = signs.get(item);
      if (!el) {
        signs.set(item, el = document.createElement('span')); el.dataset.tip = `fed-${item}`; el.tabIndex = 0; el.setAttribute('role', 'listitem');
        el.innerHTML = `<svg class="ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle class="left" cx="24" cy="24" r="21" pathLength="100"/></svg><b></b><i>${picture(item, false, true)}</i><em hidden></em><u hidden></u>`;
      }
      el.setAttribute('aria-label', `${ITEMS[item].name}: ${namesOf(sign)}`);
      if (el.dataset.shows !== shows) {
        el.dataset.shows = shows;
        const box = el.querySelector('b')!;
        box.className = `of-${Math.min(4, does.length || 1)}`; box.innerHTML = does.slice(0, 4).map(id => `<span${rests.has(id) ? ' class="rests"' : ''}>${buffSign(id)}</span>`).join('') || spicesIn(season).slice(0, 1).map(id => `<span>${picture(id, false, true)}</span>`).join('');
        const pinch = el.querySelector('em')!;
        pinch.hidden = !spicesIn(season).length || !does.length; pinch.innerHTML = spicesIn(season).slice(-1).map(id => picture(id, false, true)).join('');
      }
      // How often it still works, for what counts down.
      const count = el.querySelector('u')!, says = many ? String(many) : '';
      if (count.textContent !== says) { if (count.textContent && says) count.animate([{ transform: 'scale(1.6)' }, { transform: 'none' }], 300); count.textContent = says; count.hidden = !says; }
      row.append(el);
    }
    row.hidden = !all.length;
  }
  return {
    welcome() { forgetFed(game); read = 0; says.classList.remove('on'); draw(); },
    news(news) {
      const heard = news as FoodNews, saved = heard.who === game.you && heard.saved ? now().find(s => s.does.includes('saves')) : undefined, gone = heard.who === game.you && heard.now ? wouldLose(game, heard.now) : [];
      hearFed(game, heard);
      if (heard.who !== game.you) return;
      draw();
      if (saved) tell(saved.food, 'Still standing', [`Your ${ITEMS[saved.food].name.toLowerCase()} kept you on your feet.`]);
      const { season } = heard;
      if (heard.now) tell(heard.now, ITEMS[heard.now].name, [...linesOfFood(heard.now, season), ...(isSeason(season) ? [seasonText(season)] : []), ...(gone.length ? [`Takes the place of: ${gone.map(id => ITEMS[id].name).join(', ')}`] : [])]);
    },
    /** What E would do with food in hand, until eating it again would bring nothing. */
    offer(): Offer | null {
      const item = mine();
      return item && { word: 'Eat', name: ITEMS[item].name, far: BEHIND, at: { x: game.drawnAt.x, y: 1.9, z: game.drawnAt.z }, use: () => eat(item) };
    },
    press() { const item = fight.inCombat ? null : mine(); if (item) eat(item); return item !== null; },
    frame(at) {
      keepSure(game);
      if (LED.delete(game)) app.ask('food', { found: true });
      if (read && at > read) { read = 0; says.classList.remove('on'); }
      if (!signs.size) return;
      const all = now();
      if (all.length !== signs.size || all.some(({ food: item, rests }) => rests.size !== (signs.get(item)?.querySelectorAll('.rests').length ?? 0))) draw();
      for (const { food: item, until, lasts } of all) {
        const el = signs.get(item), left = until - performance.now();
        if (!el) continue;
        el.style.setProperty('--left', (100 * Math.min(1, left / lasts)).toFixed(1));
        el.classList.toggle('ends', left < Math.min(ENDS_MS, lasts / 4));
      }
    },
  };
};
