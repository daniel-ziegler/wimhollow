// Eating: hold E or the mouse with food in hand, or hold the button in the bag. In a fight a click strikes, and E still eats. A ring over your head fills meanwhile, and a card says what the food does and what makes room for it.
// After that each food has a round sign below your health with all its buffs in it, and a ring around it that runs out.
import { linesOfBuffs, linesOfFood, SERVED, spiced } from '../item-effects';
import { unboosted } from '../../../rules/dishes';
import type { FoodNews } from '../../../rules/features/food';
import { versionOf } from '../../../rules/dishes';
import { EATS, FOODS, isEdible, type BuffId, type Buffs, type FoodId } from '../../../rules/food';
import { isSeason, seasonText, SPICES, spicesIn, type Season } from '../../../rules/spices';
import { ITEMS } from '../../../rules/items';
import { dashOf } from '../../dash';
import { hands } from '../../hands';
import { AT_HAND, BITES, buffsOf, fedOf, forgetFed, hearFed, keepSure, LED, spiceOn, wouldEat, wouldLose, stillWorks } from '../../fed';
import { fightOf } from '../../fight';
import { BUFF_NAMES, buffSign } from '../buff-signs';
import { picture } from '../pictures';
import { MORE_TIPS, NOW, Tip, titleOf } from '../tip';
import type { Offer, StartScreen } from './screen';
import './food.css';

/** How long the words stay, and how long before its end a sign begins to blink, in milliseconds. */
const READ_MS = 6000, ENDS_MS = 20_000;
/** How long the signs take to go when you fall, in milliseconds. */
const LOST_MS = 1500;
/** Eating comes after whatever stands within this many tiles, so that E at a fire with a crop in hand cooks it. */
const BEHIND = 5;
/** How long the ring stays full until the server says that it was eaten, in milliseconds. */
const WAITS = 1500;
/** What you hold to your mouth. by: the pointer that is held, 'key' for E, or null for whoever pressed the button with a keyboard or a screen reader and can't hold it. */
interface Biting { item: FoodId; nth: number; since: number; by: number | 'key' | null }
/** One for each food, however many buffs it has. rests: those that a stronger one covers right now. */
interface Sign { food: FoodId; until: number; lasts: number; does: readonly (BuffId | 'heals')[]; rests: ReadonlySet<string>; buffs: Buffs; season?: Season | undefined }
const NONE: ReadonlySet<string> = new Set();

const namesOf = ({ does, season }: Sign) => [...does.map(id => BUFF_NAMES[id]), ...spicesIn(season).map(id => SPICES[id].name)].join(', ');
const leftText = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export const food: StartScreen = app => {
  const { game } = app, fight = fightOf(game), says = document.createElement('div'), row = document.createElement('div'), ring = document.createElement('div');
  if (!game.gear) return {};
  says.id = 'ate'; says.setAttribute('role', 'status'); row.id = 'fed'; row.hidden = true; row.setAttribute('role', 'list'); row.setAttribute('aria-label', 'What your food does');
  document.getElementById('hud')!.append(says, ring);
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
  const tell = (item: FoodId, name: string, lines: readonly string[]) => {
    says.innerHTML = `${picture(item, false, true)}<div><h2>${name}</h2>${lines.map(l => `<p>${l}</p>`).join('')}</div>`;
    // Whoever took it in hand with a key still sees its card there, which says the same.
    Tip.hideAll();
    says.classList.add('on'); read = performance.now() + READ_MS;
  };
  const about = (item: FoodId, season: Season | undefined, gone: readonly FoodId[]) => [...linesOfFood(item, season), ...(isSeason(season) ? [seasonText(season)] : []), ...(gone.length ? [`Takes the place of: ${gone.map(id => ITEMS[id].name).join(', ')}`] : [])];
  let biting: Biting | null = null, bites = 0, key = false, pointer: number | null = null;
  ring.id = 'biting'; ring.hidden = true;
  function hush() { biting = null; ring.hidden = true; app.pin(ring, null); }
  /** You let go or did something else, so the food stays. Once the ring is full it is as good as eaten. */
  function stop(letGo = false) {
    if (!biting) return;
    if (performance.now() - biting.since < EATS.takes) {
      app.ask('food', { stop: true }); says.classList.remove('on'); read = 0;
      // Newcomers held it for a moment or two, and then thought that it does nothing.
      if (letGo) app.say('Keep holding until the ring is full.');
    }
    hush();
  }
  /** Says why you can't eat this now, and for how long. */
  function refuse(item: FoodId) {
    const one = stillWorks(game, item);
    if (one && !fight.isDown) app.say(`Your ${ITEMS[one.food].name} still works for ${leftText(one.until - performance.now())}.${versionOf(one.food) === 'exquisite' ? '' : ' Only a better one can replace it.'}`);
  }
  function eat(item: FoodId) {
    if (biting) return;
    if (!wouldEat(game, item) || fight.isDown) { refuse(item); return; }
    biting = { item, nth: ++bites, since: performance.now(), by: key ? 'key' : pointer };
    app.ask('food', { eat: item, nth: bites });
    tell(item, `Eating: ${ITEMS[item].name}`, about(item, spiceOn(game, item), wouldLose(game, item)));
    ring.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle class="done" cx="24" cy="24" r="21" pathLength="100"/></svg>${picture(item, false, true)}`;
    ring.style.setProperty('--done', '0'); ring.hidden = false;
  }
  BITES.set(game, eat);
  AT_HAND.set(game, () => (hands.touch && !fight.inCombat ? biting?.item ?? mine() : null));
  const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
  addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && !typing(e)) key = true; }, true);
  addEventListener('keyup', e => { if (e.code === 'KeyE') { key = false; if (biting?.by === 'key') stop(true); } }, true);
  addEventListener('pointerdown', e => { pointer = e.pointerId; }, true);
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, e => { if (pointer === e.pointerId) pointer = null; if (biting?.by === e.pointerId) stop(e.type === 'pointerup'); }, true);
  addEventListener('blur', () => { key = false; pointer = null; stop(); });
  /** Food in hand that you can't eat yet, because the same dish still works, as good or better. */
  const refused = () => { const { held } = app; return isEdible(held) && !!game.bag[held] && !fight.isDown && stillWorks(game, held) ? held : null; };
  for (const item of Object.keys(FOODS) as FoodId[]) MORE_TIPS.set(`fed-${item}`, () => {
    const sign = now().find(s => s.food === item);
    if (!sign) return '';
    const lines = sign.does.flatMap(id => (id === 'heals' ? linesOfFood(item, sign.season).slice(0, 1) : linesOfBuffs({ [id]: sign.buffs[id] })).map(l => `<p${sign.rests.has(id) ? ' class="rests"' : ''}>${l}</p>`));
    return `<div class="tip-text"><h2>${titleOf(item)}</h2><p class="kind"><span>${sign.does.length + spicesIn(sign.season).length > 1 ? '' : `${namesOf(sign)} · `}${leftText(sign.until - performance.now())} left</span></p>${lines.join('')}${spiced(sign.season)}</div>`;
  });
  // Dishes with and without a spice are one kind of item in the bag, so its card says what is on the next one.
  SERVED.on = item => spiceOn(game, item);
  // How long the same dish still works, whatever its version, and what else would stop if you ate this one.
  NOW.push(item => {
    if (!isEdible(item)) return null;
    const same = now().find(s => unboosted(s.food) === unboosted(item)), can = wouldEat(game, item), gone = can ? wouldLose(game, item).filter(id => id !== same?.food) : [], left = same && `${same.food === item ? '' : `${ITEMS[same.food].name} `}still works for ${leftText(same.until - performance.now())}`;
    return `${left ? `<p class="fx still ${can ? '' : 'pays'}"><i class="dot"></i><span>${can ? left[0]!.toUpperCase() + left.slice(1) : `Not now: ${left}`}</span></p>` : ''}${gone.length ? `<p class="fx still"><i class="dot"></i><span><b class="when">Takes the place of:</b> ${gone.map(id => ITEMS[id].name).join(', ')}</span></p>` : ''}${spiced(spiceOn(game, item))}`;
  });
  /** You fell: the signs sink and fade before all goes dark, so that one sees them go. */
  function lose() {
    for (const [id, el] of signs) {
      signs.delete(id); el.classList.add('lost'); el.removeAttribute('data-tip'); el.tabIndex = -1;
      el.animate([{ opacity: 1, transform: 'none', filter: 'none' }, { opacity: 1, transform: 'none', filter: 'grayscale(1)', offset: 0.35 }, { opacity: 0, transform: 'translateY(14px)', filter: 'grayscale(1)' }], { duration: LOST_MS, easing: 'ease-in', fill: 'forwards' }).finished.finally(() => { el.remove(); draw(); });
    }
  }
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
    row.hidden = !row.childElementCount;
  }
  return {
    welcome() { hush(); forgetFed(game); read = 0; says.classList.remove('on'); draw(); },
    news(news) {
      const heard = news as FoodNews, saved = heard.who === game.you && heard.saved ? now().find(s => s.does.includes('saves')) : undefined, gone = heard.who === game.you && heard.now ? wouldLose(game, heard.now) : [];
      hearFed(game, heard);
      if (heard.who !== game.you) return;
      // The card of what you just ate would promise something that is gone.
      if (heard.lost) { lose(); says.classList.remove('on'); read = 0; }
      if (heard.now || heard.stops && biting && heard.nth === biting.nth) { if (heard.stops) { says.classList.remove('on'); read = 0; } hush(); }
      draw();
      if (saved) tell(saved.food, 'Still standing', [`Your ${ITEMS[saved.food].name.toLowerCase()} kept you on your feet.`]);
      const { season } = heard;
      if (heard.now) tell(heard.now, ITEMS[heard.now].name, about(heard.now, isSeason(season) ? season : undefined, gone));
    },
    /** What E would do with food in hand, until eating it again would bring nothing. */
    offer(): Offer | null {
      // While you eat, E means nothing else.
      if (biting) return { word: 'Eat', name: ITEMS[biting.item].name, far: 0, at: { ...game.drawnAt, y: 1.9 }, sign: ring, use() {} };
      const item = mine();
      return item && { word: 'Hold: Eat', name: ITEMS[item].name, far: BEHIND, at: { x: game.drawnAt.x, y: 1.9, z: game.drawnAt.z }, hold: () => eat(item), use: () => eat(item) };
    },
    spare() { const no = refused(); if (no) refuse(no); },
    pace: () => (biting ? EATS.pace : 1),
    press() {
      if (fight.inCombat) return false;
      const item = mine(), no = item ? null : refused();
      if (item) eat(item); else if (no) refuse(no);
      return item !== null || no !== null;
    },
    frame(at) {
      keepSure(game);
      if (LED.delete(game)) app.ask('food', { found: true });
      if (biting) {
        const { since } = biting, ms = performance.now() - since, swing = fight.swings.get(game.you), { x, z } = game.drawnAt;
        if (fight.isDown || dashOf(game).active || swing && swing.at > since || fight.charging.has(game.you) || game.land.nets.has(game.position)) stop();
        else if (ms > EATS.takes + WAITS) hush();
        else { ring.style.setProperty('--done', (100 * Math.min(1, ms / EATS.takes)).toFixed(1)); app.pin(ring, { x, y: 1.9, z }); read = at + READ_MS; }
      }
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
