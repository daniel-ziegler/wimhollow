// Cooking at a fire: a small panel under a close view of the pot, and the recipe book, which fills up as people find mixes that work.
import { switchOff } from '../over-windows';
import { pieHint, secretText, BOOK, CARD_MS, cookbook, cookSign, foundText, howToCook, LADLE_PICTURE, knowsDish, mixOf, oddsText, outcomeText, roseText, sortBar, sortClick, sortedDishes, whereDish, whereToFind, xpText } from '../cooking-page';
import { foodLines, spiced } from '../item-effects';
import { TRY } from '../../address';
import { LADLE, mostAt, SALT } from '../../../rules/cooks';
import { cookOf, KNACK } from '../../../rules/professions';
import { clockOf, ghostTime } from '../../ghost-time';
import { hands } from '../../hands';
import { hasKnack, learned } from '../../skills';
import { tellFound } from '../skill-up';
import { wimText } from '../../wim-lines';
import { COOK_MS, COOKING, DISH_IDS, DISHES, dishOf, EMPTY_BOOK, FILLINGS, FLIP, INGREDIENTS, isDishId, isIngredient, isPart, isPlain, isPlatter, isRareIngredient, missingFrom, mixKey, pairOf, plainPart, PLATTERS, POT, VERSION_NAMES, VERSIONS, versionOf, type Book, type DishId, type Part, type Plain } from '../../../rules/dishes';
import { BASICS, WITH_STEP } from '../../../rules/recipe-book';
import { goTogether, isSpice, isTrick, seasonOf, seasonText, SPICE_IDS, SPICES, TRICKS, type SpiceId } from '../../../rules/spices';
import { beside, can, MADE, SINCE, spicesAt, STATION, stepOf, type How } from '../../../rules/station';
import { farFrom } from '../../../rules/things';
import { holds, listItems, type ItemId, type Items } from '../../../rules/items';
import { chestsBy, stockOf } from '../../../rules/features/storage';
import { LEAVE_REACH } from '../../../rules/config';
import { hasRoom, whyNotGrow, type CookingNews, type NotYet } from '../../../rules/features/cooking';
import { isFood } from '../../../rules/food';
import { ITEMS } from '../../../rules/items';
import { hearSeasoned } from '../../fed';
import { flips, offBeat } from '../../flip';
import { OVEN, PAN } from '../../view/kitchen';
import { note, tok, wake } from '../../view/slicing/sounds';
import { star } from '../leaves';
import { moments } from '../moments';
import { picture } from '../pictures';
import { sizable } from '../sizable';
import type { StartScreen } from './screen';
import type { Look } from '../../view/view';
import { isStep, runsOff } from '../walks';
import './cooking.css';
import './cook-stone.css';

const CROSS = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"><path d="m9 9 30 30M39 9 9 39"/></svg>';
const STEPS = import.meta.glob('../station/*.webp', { eager: true, import: 'default' });
/** What the button says, by where the dish is made. */
const DO: Readonly<Record<How, string>> = { pot: 'Cook', pan: 'Fry', board: 'Chop', oven: 'Bake' };
/** The sign at each part of the station: where it is, along the bar, toward whoever cooks and up, and what it says once that part is chosen. */
const PARTS: Readonly<Record<How, { name: string; at: readonly [across: number, ahead: number, up: number]; says: string }>> = {
  board: { name: 'Board', at: [-1.55, 0.5, 0.32], says: 'The board is for chopping salads.' },
  pot: { name: 'Pot', at: [0, 0, 1.62], says: 'The pot is for soups and stews.' },
  pan: { name: 'Pan', at: [PAN.x, PAN.z + 0.36, 0.26], says: 'The pan is for roasting and frying.' },
  oven: { name: 'Oven', at: [OVEN.x, OVEN.z, OVEN.y + 0.75], says: 'The oven is for pies and tarts.' },
};
const HOWS = Object.keys(PARTS) as How[];
const name = (id: Part | SpiceId) => ITEMS[id].name;
/** What a dish does. */
const dishText = (id: DishId) => (isFood(id) ? foodLines(id) : '');
/** Where the view goes: how far down the screen the pot stands above the middle, so that the panel fits below. */
const DOWN = Math.SQRT1_2, TOAST_MS = 6000;

/** How many plants stand in one row, and how many dishes of the chosen part show. */
const ROW = 6, dishesShown = () => (innerWidth <= 560 || innerHeight <= 520 ? 5 : 7);
export const cooking: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const hud = document.getElementById('hud')!, panel = document.createElement('div'), open = document.createElement('div'), won = document.createElement('div'), grow = document.createElement('div'), signs = document.createElement('div'), pan = document.createElement('button');
  panel.id = 'cook'; panel.hidden = true; panel.tabIndex = -1; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Cooking station');
  panel.innerHTML = `<p class="hint" role="status"></p><div class="makes-here"></div><div class="row"><div class="slots"></div><div class="does"><button type="button" class="go"></button><div class="times" role="group" aria-label="How many at once" hidden></div></div></div><div class="outcome"></div><div class="salt" role="group" aria-label="Spirit salt" hidden></div><div class="shelf"></div><p class="ghost" hidden></p><div class="cook-level"></div>
    <button type="button" class="book">${BOOK}<span>Recipe book</span><b></b></button><button type="button" class="grow">Upgrade</button><button type="button" class="shut" aria-label="Leave the fire">${CROSS}</button>`;
  open.id = 'cookbook'; open.hidden = true; open.tabIndex = -1; open.setAttribute('role', 'dialog'); open.setAttribute('aria-label', 'Recipe book');
  open.innerHTML = `<div class="cover"><div class="left"><h2>Recipe book</h2><p class="found"></p><div class="sorts"></div><div class="dishes"></div></div><div class="right"></div><button type="button" class="shut" aria-label="Close the book">${CROSS}</button></div>`;
  won.id = 'cooked'; won.hidden = true; won.setAttribute('role', 'status');
  grow.id = 'grow'; grow.hidden = true; grow.tabIndex = -1; grow.setAttribute('role', 'dialog'); grow.setAttribute('aria-label', 'Upgrade the station');
  signs.id = 'cook-parts'; signs.hidden = true; signs.setAttribute('role', 'group'); signs.setAttribute('aria-label', 'Where to cook');
  signs.innerHTML = HOWS.map(how => `<button type="button" data-how="${how}"><span>${PARTS[how].name}</span></button>`).join('');
  pan.id = 'cook-flip'; pan.type = 'button'; pan.hidden = true; pan.innerHTML = '<i></i><span>Flip</span>';
  hud.append(signs, pan, panel, open, won, grow);
  sizable(panel, { name: 'cook', least: { w: 20, h: 12 }, grows: true, over: true, above: 2.7 });
  sizable(open.querySelector<HTMLElement>('.cover')!, { name: 'cookbook', least: { w: 40, h: 22 }, over: true });
  const card = Object.assign(document.createElement('div'), { className: 'card' }); grow.append(card);
  sizable(card, { name: 'station', least: { w: 38, h: 22 }, most: { w: 78, h: 48 }, over: true });
  const get = <T extends HTMLElement = HTMLElement>(what: string, from: HTMLElement = panel) => from.querySelector<T>(what)!;
  const slots = get('.slots'), shelf = get('.shelf'), go = get<HTMLButtonElement>('.go'), hint = get('.hint'), dishes = get('.dishes', open), right = get('.right', open);

  /** The spice that someone points at. */
  let pointed: SpiceId | null = null;
  let at: number | null = null, mix: Part[] = [], spices: readonly SpiceId[] = [], /** How much spirit salt goes on each dish. */ salt = 0, book: Book = EMPTY_BOOK, /** The page of the open book. null: the first one, about how it all works. */ shown: DishId | null = null, place: How = 'pot', /** How many of a dish at once someone chose last. It stays for the next dish. */ wish = 1;
  /** Until when it cooks here, and until when the last words stay. */
  let busy = 0, missed = false, words = '', said = 0, wonFor = 0;
  const known = knowsDish, cookMs = () => COOK_MS / cookOf(learned.cooking).quick;
  /** What you can cook with: what you carry, and what lies in chests nearby. */
  const stock = (): Readonly<Items> => { const fire = fireNow(); return fire ? stockOf(game.bag, chestsBy(game.land, fire)) : game.bag; };
  /** How many of what is chosen come out of a chest, because you don't carry enough. */
  const chested = () => { const all: [ItemId, number][] = [...new Set<Part | SpiceId>([...mix, ...spices])].map(id => [id, takes(id) * times()]); if (salt) all.push([SALT.item, salt * times()]); return all.reduce((sum, [item, n]) => sum + Math.max(0, n - (game.bag[item] ?? 0)), 0); };
  const takes = (id: Part | SpiceId) => mix.filter(m => m === id).length + spices.filter(s => s === id).length, left = (id: Part | SpiceId, times = 1) => (stock()[id] ?? 0) - takes(id) * times;
  /** The largest batch of what is chosen, with what this step can do and what there is. Something new is tried one at a time. */
  function most(): number {
    const dish = mix.length === POT ? dishOf(mix.map(plainPart)) : null;
    if (!dish || !known(dish) || locked(dish) || DISHES[dish].how === 'board') return 1;
    return Math.max(1, Math.min(mostAt(step(), learned.cooking), ...[...mix, ...spices].map(id => Math.floor((stock()[id] ?? 0) / takes(id))), ...(salt ? [Math.floor(salts() / salt)] : [])));
  }
  const times = () => Math.min(wish, most()), salts = () => stock()[SALT.item] ?? 0;
  const fireNow = () => (at === null ? undefined : game.land.things.get(at)), step = () => { const fire = fireNow(); return fire ? stepOf(fire) : 1; };
  /** The name of the step that brings what this dish is made in. */
  const bringer = (id: DishId) => STATION[SINCE[DISHES[id].how] - 1]!.name;
  const locked = (id: DishId) => !can(step(), DISHES[id].how);
  /** How many spices fit on, and whether the three are chosen and spices are next. */
  const room = () => spicesAt(step()), seasons = () => mix.length === POT && room() > 0 && !dudNow();
  const dudNow = () => mix.length === POT && book.tried.includes(mixKey(mix.map(plainPart)));
  /** The plants that you have, and others in pale after them until a row is full. What you just used up keeps its place. */
  const plants = () => { const have = INGREDIENTS.filter(id => stock()[id]); return [...have, ...INGREDIENTS.filter(id => !stock()[id] && !isRareIngredient(id)).slice(0, Math.max(0, ROW - have.length))]; };
  /** What goes into the pot as it is shown: once the oven is there, whole dishes that you have are on the shelf too. */
  const shelfNow = (): (Part | SpiceId)[] => seasons() ? [...SPICE_IDS].sort((a, b) => Number(!stock()[a]) - Number(!stock()[b])) : [...plants(), ...(can(step(), 'oven') ? [...FILLINGS.keys(), ...PLATTERS].filter(id => (stock()[id] ?? 0) > 0) : [])];
  const full = () => mix.length === POT && !seasons();
  const drawn = new Map<HTMLElement, string>(), put = (where: HTMLElement, html: string) => { if (drawn.get(where) !== html) { drawn.set(where, html); where.innerHTML = html; } };
  const enough = (id: DishId) => holds(stock(), mixOf(id));

  /** What fries here now, for as long as its cook can still flip it. */
  const frying = () => { const flip = at === null || !busy || fireNow()?.state.how !== 'pan' || !fireNow()?.state.mix || fireNow()?.state.by !== game.you ? undefined : flips.get(at); return flip && !flip.flipped && offBeat(flip, performance.now()) <= FLIP.good ? flip : undefined; };
  /** Once for each time in the pan. A bad moment only makes a small toss. */
  function flipIt() {
    const flip = frying(), now = performance.now(), off = flip ? offBeat(flip, now) : 0;
    // Before the ring is there, nobody means to flip yet.
    if (!flip || off < -FLIP.ring) return;
    wake(); flip.flipped = now; flip.well = Math.abs(off) <= FLIP.good;
    if (flip.well) { app.ask('cooking', { flip: at! }); [659, 880, 1175].forEach((pitch, i) => note(pitch, 0.35, 0.07, i * 0.07)); }
    tok(!flip.well); said = now + TOAST_MS;
    words = flip.well ? 'Perfect flip! Now it’s more likely to come out tasty or even delicious.' : 'A bit early, but it will taste just as good.'; draw();
  }
  function draw() {
    get('.book b').textContent = `${book.made.length}/${DISH_IDS.length}`;
    if (!open.hidden) drawBook();
    if (!grow.hidden) drawGrow();
    if (at === null) return;
    const now = performance.now(), cooks = now < busy, dish = mix.length === POT ? dishOf(mix.map(plainPart)) : null, how = dish ? DISHES[dish].how : mix.length === POT && place === 'board' ? 'pot' : place, waits = dish !== null && locked(dish), dud = dudNow();
    // A mix that makes something goes where that is made, whatever was chosen before.
    if (dish && !waits) place = how;
    // Whole dishes only go into the oven.
    const odd = mix.length === POT && !dud && !mix.every(isIngredient) && how !== 'oven', next = STATION[step()], ready = next !== undefined && notYet() === null;
    panel.classList.toggle('cooks', cooks); panel.classList.toggle('spiced', room() > 0);
    const slot = (one: Part | SpiceId | undefined | null, what: string, more = '') => `<button type="button" class="slot ${one ? 'full' : ''} ${more}" data-slot="${what}" ${one ? `aria-label="Take out ${name(one)}"` : `disabled aria-label="${more ? 'No spice, which is fine' : 'Empty'}"`}>${one ? picture(one, false, true) : ''}${more ? `<em>${isSpice(one) ? SPICES[one].name : 'Spice'}</em>` : ''}</button>`;
    // Salt shows with the spices, in the last free place. It never takes one from them: once they fill all of theirs, it gets one more.
    const pinches = Math.max(room(), spices.length + (salt ? 1 : 0)), salted = `<button type="button" class="slot full pinch" data-slot="salt" aria-label="Take out ${salt} ${ITEMS[SALT.item].name}">${picture(SALT.item, false, true)}${salt > 1 ? `<span class="count">${salt}</span>` : ''}<em>Salt</em></button>`;
    put(slots, Array.from({ length: POT }, (_, i) => slot(mix[i], String(i))).join('<i>+</i>') + (pinches ? `<i>+</i><span class="pinches">${Array.from({ length: pinches }, (_, i) => salt && i === pinches - 1 ? salted : slot(spices[i], `spice-${i}`, 'pinch')).join('')}</span>` : ''));
    signs.hidden = cooks || step() < 2;
    for (const sign of signs.querySelectorAll<HTMLElement>('[data-how]')) { const of = sign.dataset.how as How; sign.hidden = !can(step(), of); sign.setAttribute('aria-pressed', String(of === place)); }
const here = DISH_IDS.filter(id => DISHES[id].how === place), mine = here.filter(known).sort((a, b) => Number(enough(b)) - Number(enough(a))), more = here.length - Math.min(mine.length, dishesShown());
    put(get('.makes-here'), `<b>${PARTS[place].name}</b>${mine.slice(0, dishesShown()).map(id => `<button type="button" class="${enough(id) ? 'ready' : ''}" data-make="${id}" aria-label="${ITEMS[id].name}" ${hands.touch ? '' : `data-tip="${id}"`}>${picture(id, false, true)}</button>`).join('')}${more ? `<button type="button" class="rest" data-rest>+${more}<span> more</span></button>` : ''}`);
    const shown = shelfNow(), spicy = seasons(), many = times(), top = most();
    shelf.classList.toggle('many', shown.length > ROW); panel.classList.toggle('long-shelf', shown.length > ROW); shelf.classList.toggle('spices', spicy);
    put(shelf, shown.map(id => { const n = left(id, many); return `<button type="button" class="slot ${left(id) > 0 ? '' : 'out'}" data-add="${id}" ${hands.touch || spicy ? '' : `data-tip="${id}"`} aria-label="Add ${name(id)}${spicy && isSpice(id) ? `, ${SPICES[id].name}` : ''}" ${left(id) > 0 && !full() && !cooks ? '' : 'aria-disabled="true"'}>${picture(id, false, true)}<span class="count">${Math.max(0, n)}</span>${left(id) > 0 && (game.bag[id] ?? 0) <= takes(id) * many ? `<i class="chested" title="In a chest nearby">${picture('storage_chest', false, true)}</i>` : ''}${spicy && isSpice(id) ? `<em>${SPICES[id].name}</em>` : ''}</button>`; }).join(''));
    put(go, dish && known(dish) ? `${picture(dish, false, true)}<span>${DO[how]}${many > 1 ? ` ${many}` : ''}</span>` : `<span>${DO[how]}</span>`);
    // It stays in its place while there is nothing to choose, so that nothing moves under the mouse.
    const batch = get('.times'), largest = mostAt(step(), learned.cooking), why = !dish ? '' : !known(dish) ? 'Something new is made one at a time' : how === 'board' ? 'Salads are made one at a time' : many < top ? '' : top < largest ? 'You need more ingredients for another one' : 'The most in one go. A better station makes more';
    batch.hidden = largest < 2; batch.title = why; go.classList.toggle('batch', many > 1);
    put(batch, `<button type="button" data-more="-1" aria-label="One less" ${many > 1 && !cooks ? '' : 'disabled'}>−</button><b>${many}<small>/${largest}</small></b><button type="button" data-more="1" aria-label="One more" ${many < top && !cooks ? '' : 'disabled'}>+</button>`);
    drawGhost();
    put(get('.cook-level'), cookSign(false));
    // Salads take no spices and no salt.
    const box = get('.salt'), most10 = Math.min(SALT.most, salts());
    box.hidden = mix.length < POT || how === 'board' || dud || odd || waits || !salts();
    put(box, box.hidden ? '' : `${picture(SALT.item, false, true)}<span>${ITEMS[SALT.item].name}</span><button type="button" data-salt="-1" aria-label="Less salt" ${salt && !cooks ? '' : 'disabled'}>−</button><b>${salt}<small>/${SALT.most}</small></b><button type="button" data-salt="1" aria-label="More salt" ${salt < most10 && !cooks ? '' : 'disabled'}>+</button>`);
    go.disabled = cooks || mix.length < POT || dud || waits || odd;
    const upgrade = get<HTMLButtonElement>('.grow');
    upgrade.hidden = !next; upgrade.classList.toggle('ready', ready);
    go.classList.toggle('ready', !go.disabled);
    const strong = hasKnack('strong_spices') ? KNACK.cook.strong * 100 : 0, spice = pointed && spicy ? seasonText(seasonOf([pointed], 0, strong)!) : '';
    // Salads take no spices, and before there is anything in the pot there is nothing to tell.
    put(get('.outcome'), mix.length || spices.length ? outcomeText(step(), spices, dish, salt, strong, room() > 0) : '');
    hint.textContent = cooks ? how === 'pan' ? said ? words : `Sizzle, sizzle…${missed ? '' : ' Flip it when the ring closes!'}` : { pot: 'Bubble, bubble…', oven: 'Something smells good…', board: '' }[how] : said ? words : dud ? `You tried this one already. ${clue(pairOf(mix.map(plainPart), book.made)) || 'Swap something.'}`
      : odd ? 'A whole dish only goes into something you bake.' : waits ? `${known(dish!) ? `${ITEMS[dish!].name} is` : 'These want to be'} made ${MADE[how]}. Your station needs the ${bringer(dish!)} for that.`
      : how === 'board' ? known(dish!) ? `Chop these to make ${ITEMS[dish!].name}.` : 'These want to be chopped!'
      : spice ? spice : dish && known(dish) ? `${ITEMS[dish].name} is ready to ${DO[how].toLowerCase()}.${chested() ? ` ${chested()} from chest.` : ''}` : mix.length === POT ? `A new mix! What could it be?${chested() ? ` ${chested()} from chest.` : room() ? ' It works without a spice.' : ''}` : mix.length ? `Add ${POT - mix.length} more.` : `${PARTS[place].says} Pick three things.`;
  }

  /** What the ghost of a cook does here, or could. */
  function ghostText(): string {
    const { ghost = '', ghostOf = '', ghostWaits = '' } = fireNow()?.state ?? {}, mine = ghostOf === game.me?.name, whose = mine ? 'Your ghost' : `${ghostOf}’s ghost`, more = Number(fireNow()?.state.ghostLeft ?? 0) - 1, time = ghostTime(fireNow());
    if (!isDishId(ghost)) return hasKnack('ghost_cook') ? 'Cook something, and your ghost goes on making it out of a chest beside the station.' : '';
    if (ghostWaits === 'storage_chest') return `${whose} wants to make ${ITEMS[ghost].name}, but needs a storage chest right beside the station.`;
    return ghostWaits ? `${whose} waits for more ${ITEMS[ghostWaits as ItemId].name} in the chest to make ${ITEMS[ghost].name}.` : `${whose} has the next ${ITEMS[ghost].name} ready ${time && time.left > 0 ? `in ${clockOf(time.left)}` : 'any moment'}. ${more > 0 ? `After that, the chest has enough for ${more} more.` : 'The chest has enough for only this one.'}`;
  }
  /** That line, with a ring that fills until the next dish is done. */
  function drawGhost() {
    const says = ghostText(), line = get('.ghost'), time = ghostTime(fireNow());
    line.hidden = !says;
    if (line.dataset.dish !== (time?.dish ?? '')) { line.dataset.dish = time?.dish ?? ''; line.innerHTML = `${time ? `<span class="ghost-ring" aria-hidden="true"><i>${picture(time.dish, false, true)}</i></span>` : ''}<span class="says"></span>`; }
    const text = line.querySelector('.says') ?? line; if (text.textContent !== says) text.textContent = says;
    if (time) line.style.setProperty('--full', time.part.toFixed(3));
  }

  // ---- growing ----
  const notYet = (): NotYet | null => { const fire = fireNow(); return fire ? whyNotGrow(game.land, fire, stock(), book.made.length) : 'grown'; };
  function drawGrow() {
    const n = step(), next = STATION[n];
    if (!next) { grow.hidden = true; inert(); return; }
    const why = notYet(), row = (enough: boolean, sign: string, text: string, have: number, want: number, tip = '') => `<li class="${enough ? 'enough' : ''}" ${tip}>${sign}<span>${text}</span><b>${Math.min(have, want)}/${want}</b></li>`;
    // Said before people have gathered everything, too, so that it doesn't come as a surprise at the end.
    const fire = fireNow(), tight = (why === 'items' || why === 'dishes') && fire !== undefined && !hasRoom(game.land, fire, n + 1, fire);
    const WHY: Record<NotYet, string> = { grown: '', dishes: `Make ${next.dishes - book.made.length} more different ${next.dishes - book.made.length === 1 ? 'dish' : 'dishes'} first.${holds(stock(), next.needs) ? '' : ' You still need some materials, too.'}`, items: 'You still need some materials.', room: 'It gets wider. Pack it up and put it where there is more open ground.', busy: 'Wait until the dish is done.' };
    put(card, `<img class="next" src="${STEPS[`../station/step-${n + 1}.webp`] as string}" alt="" draggable="false"><div class="words"><h2>${next.name}</h2>
      <ul class="brings">${[...next.brings, `Your dishes come out ${oddsText(n + 1)}`].map(line => `<li>${line}</li>`).join('')}</ul>
      <ul class="needs">${listItems(next.needs).map(([item, want]) => row((stock()[item] ?? 0) >= want, picture(item, false, true), ITEMS[item].name, stock()[item] ?? 0, want, `data-tip="${item}"`)).join('')}${row(book.made.length >= next.dishes, BOOK, 'Different dishes made', book.made.length, next.dishes)}</ul>
      <button type="button" class="up" ${why ? 'disabled' : ''}>Upgrade</button><p class="soft">${why ? WHY[why] : ''}${tight ? ` ${WHY.room}` : ''}</p></div><button type="button" class="shut" aria-label="Close">${CROSS}</button>`);
  }
  function plan(on: boolean) { grow.hidden = !on; if (on) drawGrow(); draw(); inert(); }
  function drawBook() {
    put(get('.found', open), foundText());
    put(get('.sorts', open), sortBar());
    const button = (id: DishId) => `<button type="button" class="dish ${book.made.includes(id) ? 'made' : known(id) ? 'page' : 'unknown'} ${id === shown ? 'chosen' : ''}" data-dish="${id}" aria-pressed="${id === shown}" aria-label="${known(id) ? ITEMS[id].name : 'Unknown dish'}">${picture(id, false, true)}${known(id) ? '' : '<b>?</b>'}</button>`;
    const list = sortedDishes(DISH_IDS, button);
    put(dishes, `<button type="button" class="dish made how ${list.startsWith('<h4') ? 'wide' : ''} ${shown ? '' : 'chosen'}" data-dish="how" aria-pressed="${!shown}" aria-label="How to cook">${BOOK}<span>How to cook</span></button>${list}`);
    right.classList.toggle('how', !shown);
    if (!shown) { put(right, `<h3>How to grow and cook</h3>${howToCook()}`); return; }
    const knows = known(shown), made = book.made.includes(shown);
    const where = whereToFind(shown), pie = pieHint(shown);
    const tried = book.tried.length ? `<details><summary>Mixes that didn’t work (${book.tried.length})</summary><div class="tried">${book.tried.map(key => `<span>${key.split(',').filter(isPlain).map(one => picture(one, false, true)).join('')}</span>`).join('')}</div></details>` : '';
    put(right, `<div class="hero ${knows ? '' : 'unknown'}"><svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 78)}" fill="${knows ? '#ffdf86' : '#ead9b0'}"/></svg>${picture(shown, false, true)}</div>
      <h3>${knows ? ITEMS[shown].name : '? ? ?'}</h3>
      ${knows ? `<div class="mix">${DISHES[shown].mix.map(one => `<span>${picture(one, false, true)}${name(one)}</span>`).join('')}</div>${made ? dishText(shown) : secretText(shown)}<p class="soft">Made ${MADE[DISHES[shown].how]}.${DISHES[shown].how === 'board' ? ' Keep an even beat, and it’s more likely to come out tasty or delicious.' : ''}</p>${made && pie ? `<p class="soft">${pie}</p>` : ''}${made ? '' : '<p class="soft">You found this page, but nobody has made it yet.</p>'}` : `<p>${where}</p>`}
      ${knows && at !== null ? `<button type="button" class="use" ${enough(shown) && !locked(shown) ? '' : 'disabled'}>${locked(shown) ? `Needs the ${bringer(shown)}` : !enough(shown) ? 'You need more ingredients' : DISHES[shown].how === 'board' ? 'Chop these' : 'Take these'}</button>` : ''}${tried}`);
  }
  /** Where you stood when this opened. */
  let from = { x: 0, z: 0 }, /** How far that was when the view last moved. */ seen = { x: 0, z: 0 };
  /** How far you walked since then, for the view to keep both you and the station in it. */
  const walked = () => ({ x: game.position.x - from.x, z: game.position.z - from.z });
  function view() {
    const fire = at === null ? undefined : game.land.things.get(at);
    if (!fire) { app.look(null); return; }
    const by = walked(), far = Math.hypot(by.x, by.z), look = (to: Look) => app.look({ ...to, x: to.x + by.x / 2, z: to.z + by.z / 2, wide: to.wide + far, deep: to.deep + far });
    // The more there is beside the pot, the further back the view goes.
    const tall = innerHeight > innerWidth, wide = [3.6, 4.9, 5.1, 5.4][step() - 1]!, down = (tall ? [0.75, 1.2, 2.35, 2.35][step() - 1]! : [1.1, 1.55, 1.6, 1.45][step() - 1]!);
    // On a phone held sideways the panel is on the right, so the station goes to the left of it.
    if (innerHeight <= 520) { look({ x: fire.x + DOWN * (0.9 + 3) - 0.35, z: fire.z + DOWN * (0.9 - 3) - 0.35, wide: step() > 1 ? 10.8 : 8, deep: 5 }); return; }
    look({ x: fire.x + DOWN * down - 0.35, z: fire.z + DOWN * down - 0.35, wide, deep: [5.7, 6.9, 7.3, 8.4][step() - 1]! });
  }
  function inert() { const top = !grow.hidden ? grow : !open.hidden ? open : at !== null ? panel : null; switchOff(hud, top !== null, other => other === top || (top === panel && (other === signs || other === pan))); top?.focus({ preventScroll: true }); }
  /** What someone had chosen who walked off, for when they come back to the same station. busy: until when it cooks there, if it did. */
  let leftHere: { fire: number; mix: Part[]; spices: readonly SpiceId[]; salt: number; place: How; busy: number } | null = null;
  /** strolls: they walked away, and didn't close it. */
  function show(id: number | null, strolls = false) {
    if (at === id) return;
    if (at !== null) leftHere = strolls && mix.length ? { fire: at, mix, spices, salt, place, busy } : null;
    at = id; mix = []; spices = []; salt = 0; busy = 0; said = 0; place = 'pot'; signs.hidden = true; from = { x: game.position.x, z: game.position.z }; seen = { x: 0, z: 0 };
    if (id !== null && leftHere?.fire === id) {
      const was = leftHere, now = performance.now();
      // What cooks is out of the bag already. Of the rest, somebody may have used something up meanwhile.
      if (was.busy ? now < was.busy : listItems([...was.mix, ...was.spices].reduce<Items>((sum, one) => ({ ...sum, [one]: (sum[one] ?? 0) + 1 }), was.salt ? { [SALT.item]: was.salt } : {})).every(([item, n]) => (stock()[item] ?? 0) >= n)) ({ mix, spices, salt, place, busy } = was);
    }
    if (id !== null) leftHere = null;
    panel.hidden = id === null; won.hidden = true; open.hidden = true; grow.hidden = true;
    document.body.classList.toggle('at-pot', id !== null);
    view(); draw(); inert();
    if (id === null) (document.activeElement as HTMLElement | null)?.blur();
  }
  function turn(on: boolean) { open.hidden = !on; if (on) drawBook(); draw(); inert(); }
  const change = (to: Part[], on = spices) => { if (performance.now() < busy) return; mix = to; spices = to.length === POT ? on : []; if (to.length < POT) salt = 0; said = 0; draw(); };
  const say = (text: string) => { said = performance.now() + TOAST_MS; words = text; draw(); };
  const plus = (id: Part | SpiceId) => {
    // One plant too many takes the place of the first one. So does any spice once no more fit.
    if (seasons()) { if (isSpice(id) && !spices.includes(id) && left(id) > 0) { const tricks = hasKnack('two_tricks') ? TRICKS.most : TRICKS.first, old: readonly SpiceId[] = isTrick(id) ? spices.filter(isTrick).slice(0, -(tricks - 1) || undefined) : [], rest = spices.filter(s => !old.includes(s)), all = [...rest.slice(0, room() - 1), id]; if (goTogether(all, tricks)) change(mix, all); } return; }
    if (mix.length < POT && isPart(id) && left(id) > 0) { if (isDishId(id)) place = 'oven'; change([...mix, id]); }
  };
  /** The dish that you clicked goes in, or you hear what it still needs. */
  function make(id: DishId) {
    if (enough(id)) { change([...DISHES[id].mix]); return; }
    say(`${ITEMS[id].name} needs ${listItems(mixOf(id)).map(([item, many]) => `${many} ${ITEMS[item].name} (you have ${stock()[item] ?? 0})`).join(', ')}.`);
  }
  function chop() { const open = at; if (open !== null) { show(null); app.ask('slicing', { open }); } }
  function cook() {
    if (at === null || go.disabled) return;
    const dish = dishOf(mix.map(plainPart));
    if (dish && DISHES[dish].how === 'board') { chop(); return; }
    wake(); flips.delete(at); missed = false; busy = performance.now() + cookMs() + 1500; said = 0; won.hidden = true;
    app.ask('cooking', { fire: at, mix, where: place, times: times(), ...(spices.length && { season: spices }), ...(salt && { salt }) }); draw(); panel.focus({ preventScroll: true });
  }
  /** What two that go together still need: the first time a hint, and after a second try that failed the plant itself. */
  function clue(pair: readonly Plain[] | null): string {
    const goal = pair && missingFrom(pair, book.made);
    if (!pair || !goal) return '';
    const [a, b] = pair as [Plain, Plain], tries = book.tried.filter(key => { const left = key.split(','); return pair.every(one => { const i = left.indexOf(one); if (i >= 0) left.splice(i, 1); return i >= 0; }); }).length;
    const two = a === b ? `Two ${name(a)}` : `${name(a)} and ${name(b)}`, where = MADE[DISHES[goal.dish].how];
    return tries > 1 ? `Add ${name(goal.third)} to ${a === b ? two.toLowerCase() : two}, and you have something good ${where}.` : `${two} go well together ${where}, but the third has to be ${pair.includes(goal.third) ? `another ${name(goal.third)}` : isDishId(goal.third) ? 'a dish that you cooked before' : 'something else'}.`;
  }
  function done({ dish, item, many, of, season: spice, back, first, xp, pair }: Extract<CookingNews, { done: unknown }>['done']) {
    const last = mix;
    busy = 0; mix = []; spices = []; salt = 0; said = 0; pan.hidden = true;
    if (!dish || !item) {
      // What went in is back in the bag. The pair that fits stays on the pot, for another try.
      mix = pair ?? []; said = performance.now() + TOAST_MS;
      words = pair ? `Not quite, and you got everything back. ${clue(pair)}` : 'Those three don’t go together. You got everything back.';
      draw(); return;
    }
    shown = dish;
    // The best of them is on the card, and a line says how the others came out.
    const rose = roseText(), best = versionOf(item), boosted = best !== 'plain', some = boosted && of[best]! < many, notes = [...(first ? ['It’s in your recipe book now.'] : []), ...(some ? [`${VERSIONS.filter(v => of[v]).map(v => `${of[v]} ${VERSION_NAMES[v].toLowerCase()}`).join(', ')}.`] : []), ...(listItems(back).length ? [`Not all of it was needed. You have ${listItems(back).map(([one, n]) => `${n} ${ITEMS[one].name}`).join(' and ')} left over.`] : []), ...(!first && !boosted && !spice && last.length && isPlatter(dish) ? ['Three of a kind makes it stronger.'] : [])];
    won.classList.toggle('fine', boosted); won.classList.toggle('delicious', best === 'delicious' || best === 'exquisite'); won.classList.toggle('exquisite', best === 'exquisite');
    if (best === 'delicious' || best === 'exquisite') [523, 659, 784, 1047, 1319].forEach((pitch, i) => note(pitch, 0.6, 0.07, i * 0.09));
    won.innerHTML = `${first || boosted ? `<b class="new">${boosted ? `${VERSION_NAMES[best]}!` : 'New dish!'}</b>` : ''}<div class="hero"><svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 76)}" fill="#ffdf86"/><polygon points="${star(14, 82, 65)}" fill="#fff8dc"/></svg>${picture(item, false, true)}</div><h2>${many > 1 ? `${some ? of[best] : many} × ` : ''}${ITEMS[item].name}</h2>
      ${isFood(item) ? foodLines(item, spice ?? undefined) : ''}${spice ? spiced(spice) : ''}${notes.map(line => `<p class="soft">${line}</p>`).join('')}${xp ? xpText(xp) : ''}${rose ? `<p class="rose">${rose}</p>` : ''}${some ? '<p class="soft kept">They’re in your bag.</p>' : whereDish(game.bag, item)}`;
    won.hidden = false; wonFor = performance.now() + (first || xp || boosted || rose ? CARD_MS.new : CARD_MS.plain);
    draw();
  }

  shelf.addEventListener('click', e => { const id = (e.target as Element).closest<HTMLElement>('[data-add]')?.dataset.add; if (isPart(id) || isSpice(id)) plus(id); });
  // What a spice does shows before anyone spends it.
  const point = (e: Event) => { const id = (e.target as Element).closest<HTMLElement>('[data-add]')?.dataset.add, now = isSpice(id) ? id : null; if (now !== pointed) { pointed = now; draw(); } };
  shelf.addEventListener('pointerover', point); shelf.addEventListener('focusin', point); shelf.addEventListener('pointerleave', () => { if (pointed) { pointed = null; draw(); } });
  slots.addEventListener('click', e => { const i = (e.target as Element).closest<HTMLElement>('[data-slot]')?.dataset.slot; if (i === 'salt') { if (performance.now() >= busy) { salt = 0; said = 0; draw(); } } else if (i?.startsWith('spice-')) change(mix, spices.filter((_, k) => `spice-${k}` !== i)); else if (i) change(mix.filter((_, k) => k !== Number(i))); });
  signs.addEventListener('click', e => { const how = (e.target as Element).closest<HTMLElement>('[data-how]')?.dataset.how as How | undefined; if (!how) return; place = how; change([]); panel.focus({ preventScroll: true }); });
  get('.makes-here').addEventListener('click', e => { if ((e.target as Element).closest('[data-rest]')) { shown = DISH_IDS.find(id => DISHES[id].how === place && !known(id)) ?? shown; turn(true); return; } const id = (e.target as Element).closest<HTMLElement>('[data-make]')?.dataset.make; if (isDishId(id)) make(id); });
  go.addEventListener('click', cook);
  get('.times').addEventListener('click', e => { const more = Number((e.target as Element).closest<HTMLElement>('[data-more]')?.dataset.more); if (more) { wish = Math.max(1, times() + more); draw(); } });
  get('.salt').addEventListener('click', e => {
    const more = Number((e.target as Element).closest<HTMLElement>('[data-salt]')?.dataset.salt);
    if (!more || performance.now() < busy) return;
    salt = Math.max(0, Math.min(SALT.most, salts(), salt + more));
    const wim = more < 0 ? null : salt === 3 ? wimText('salt.some') : salt === SALT.most ? wimText('salt.full') : null, dish = dishOf(mix.map(plainPart));
    say(`${wim ? `Wim: “${wim}” ` : ''}${oddsText(step(), spices, dish, salt).replace(/^a/, 'A')}.`);
    get(`[data-salt="${more}"]`).focus({ preventScroll: true });
  });
  // As soon as it is pressed, because this is about timing.
  pan.addEventListener('pointerdown', e => { e.preventDefault(); flipIt(); });
  get('.shut').addEventListener('click', () => show(null));
  get('.sorts', open).addEventListener('click', e => { if (sortClick(e.target as Element)) { drawBook(); dishes.parentElement!.scrollTop = 0; } });
  get('.book').addEventListener('click', () => turn(true));
  get('.grow').addEventListener('click', () => plan(true));
  grow.addEventListener('click', e => { const on = e.target as Element; if (on === grow || on.closest('.shut')) plan(false); else if (on.closest('.up') && at !== null) app.ask('cooking', { grow: at }); });
  open.addEventListener('click', e => {
    const on = e.target as Element, dish = on.closest<HTMLElement>('[data-dish]')?.dataset.dish;
    if (on === open || on.closest('.shut')) turn(false);
    else if (dish === 'how' || isDishId(dish)) { shown = dish === 'how' ? null : dish; drawBook(); right.scrollTo(0, 0); }
    else if (shown && on.closest('.use')) { if (DISHES[shown].how === 'board') chop(); else { change([...DISHES[shown].mix]); turn(false); } }
  });
  // While this is open, no key reaches the world behind it, except those to walk.
  addEventListener('keydown', e => {
    if (at === null || e.ctrlKey || e.metaKey || e.altKey || isStep(e)) return;
    const flips = (e.code === 'Space' || e.code === 'Enter') && frying() && open.hidden && grow.hidden;
    if (!flips && runsOff(e)) { e.preventDefault(); show(null, true); return; }
    e.stopImmediatePropagation();
    if (flips) { e.preventDefault(); if (!e.repeat) flipIt(); return; }
    const digit = /^Digit([1-6])$/.exec(e.code), button = document.activeElement instanceof HTMLButtonElement;
    if (e.code === 'Escape' || (e.code === 'KeyE' && !e.repeat)) { if (!grow.hidden) plan(false); else if (!open.hidden) turn(false); else if (performance.now() >= busy) show(null); }
    else if (open.hidden && grow.hidden && digit) plus(shelfNow()[Number(digit[1]) - 1]!);
    else if (open.hidden && grow.hidden && e.code === 'Backspace') spices.length ? change(mix, spices.slice(0, -1)) : change(mix.slice(0, -1));
    else if (open.hidden && grow.hidden && e.code === 'Enter' && !button && !e.repeat) cook();
    else return;
    e.preventDefault();
  }, true);
  addEventListener('resize', () => { if (at !== null) view(); });

  // A page to try growing it. Whoever plays has all the materials, and can also jump to any step.
  if (TRY.includes('show=station')) {
    const steps = document.createElement('details');
    let now = Number(/step=([1-4])/.exec(TRY)?.[1] ?? 1), lucky = false;
    steps.id = 'station-steps'; steps.open = innerWidth > 700;
    const row = document.createElement('div');
    const paint = () => { row.innerHTML = `${STATION.map(({ name }, i) => `<button type="button" data-step="${i + 1}" aria-pressed="${now === i + 1}">${i + 1}. ${name}</button>`).join('')}<button type="button" data-lucky aria-pressed="${lucky}">Every dish delicious</button><button type="button" data-fill>Fill my bag again</button>`; };
    steps.innerHTML = '<summary>Test tools: jump to a step</summary>'; steps.append(row);
    steps.addEventListener('click', e => { const button = (e.target as Element).closest<HTMLButtonElement>('button'); if (!button) return; if (button.dataset.step) { now = Number(button.dataset.step); app.ask('testing', { step: now }); app.ask('testing', { supplies: true }); } else if (button.dataset.fill !== undefined) app.ask('testing', { supplies: true }); else { lucky = !lucky; app.ask('testing', { lucky }); } paint(); });
    paint(); hud.append(steps);
  }

  return {
    welcome() { show(null); },
    changed: draw,
    news(news) {
      const now = news as CookingNews;
      if ('open' in now) show(now.open);
      else if ('book' in now) { book = cookbook.book = now.book; draw(); cookbook.heard(); }
      else if ('ladle' in now) {
        cookbook.ladle = now.ladle; draw(); cookbook.heard();
        // While someone is at the station, nothing else pops up there, so it waits until they leave.
        if (now.won) moments.tell({ title: 'Your recipe book is full!', rows: [{ picture: LADLE_PICTURE, name: 'Golden ladle', text: `It hangs in every pot now. ${Math.round(LADLE * 100)} more in 100 dishes come out tasty, for everyone.` }] });
      }
      else if ('has' in now) {
        cookbook.has = true; cookbook.heard();
        if (now.read === 'first') for (const id of BASICS) moments.page(id);
        if (now.read) cookbook.show();
      }
      else if ('learned' in now) { learned.cooking = now.learned; if (now.level) cookbook.rose = now.level; if (now.found) tellFound('cooking'); draw(); cookbook.heard(); }
      else if ('seasoned' in now) hearSeasoned(game, now.seasoned);
      else if ('done' in now) { if (leftHere?.fire === now.done.fire && leftHere.busy) leftHere = null; if (now.done.fire === at) done(now.done); else if (!now.done.item) app.say('Those three don’t go together. You got everything back.'); else app.say(`${now.done.many > 1 ? `${now.done.many} × ` : ''}${ITEMS[now.done.item].name} added to your bag. ${roseText()}`.trim()); }
      else if ('grown' in now) {
        const { fire, step } = now.grown;
        if (TRY.includes('show=station')) app.ask('testing', { supplies: true });
        if (fire === at) { plan(false); view(); said = performance.now() + TOAST_MS; words = `It’s a ${STATION[step - 1]!.name} now!${WITH_STEP[step - 1]?.length ? ' You know first recipes for it.' : ''}`; place = WITH_STEP[step - 1]?.[0] ? DISHES[WITH_STEP[step - 1]![0]!].how : place; draw(); }
        else app.say(`Your cooking station is a ${STATION[step - 1]!.name} now!`);
      }
      else {
        shown = now.page;
        moments.page(now.page, now.by);
      }
    },
    frame(now) {
      if (at === null) return;
      const fire = game.land.things.get(at), { x, z } = game.position;
      if (!fire || farFrom(fire, { x, z }) > LEAVE_REACH || !game.land.reaches(game.position, fire)) { show(null, true); return; }
      const by = walked();
      if (Math.hypot(by.x - seen.x, by.z - seen.z) > 0.05) { seen = by; view(); }
      if (busy && now > busy) { busy = 0; draw(); }
      if (ghostTime(fire)) drawGhost();
      if (!won.hidden && now > wonFor) won.hidden = true;
      if (said && now > said) { said = 0; draw(); }
      const flip = open.hidden && grow.hidden ? frying() : undefined, off = flip ? offBeat(flip, now) : -Infinity;
      if (!pan.hidden && !flip && !said) { missed = true; draw(); }
      pan.hidden = off < -FLIP.ring;
      if (!pan.hidden) {
        const to = beside(fire, PAN.x, PAN.z), p = app.onScreen({ x: to.x, y: PAN.y[stepOf(fire)]! + 0.3, z: to.z });
        pan.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
        pan.style.setProperty('--ring', String(1 + 1.3 * Math.max(0, -off / FLIP.ring)));
        pan.classList.toggle('now', off >= -FLIP.good);
      }
      if (!signs.hidden) for (const sign of signs.children as HTMLCollectionOf<HTMLElement>) {
        const [across, ahead, up] = PARTS[sign.dataset.how as How].at, to = beside(fire, across, ahead), p = app.onScreen({ x: to.x, y: up, z: to.z });
        sign.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
      }
      panel.style.setProperty('--done', busy ? String(Math.min(1, Math.max(0, 1 - (busy - 1500 - COOKING.reveal - now) / (cookMs() - COOKING.reveal)))) : '0');
    },
    still: () => at !== null && 'near',
  };
};
