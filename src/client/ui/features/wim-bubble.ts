// The bubble that Wim speaks in, wherever it is.
import type { WimSays } from '../../../rules/features/wim';
import { PLANTER_SEEDS } from '../../../rules/crops';
import { itemInfo } from '../../../rules/items';
import type { Clear } from '../../keep-clear';
import { RIGHT, UP } from '../../view/ruin/picture';
import { picture } from '../pictures';
import type { App } from './screen';
import './wim.css';

/** Room between the bubble and the edge of the screen, in points. */
const EDGE = 10;

/** What it says, and what you still need for it: a picture and a count of each, and only for the first one how to get it. */
export function fillBubble(bubble: HTMLElement, { text, needs }: WimSays) {
  bubble.innerHTML = '<p></p>';
  bubble.firstElementChild!.textContent = text;
  if (needs.length) {
    const list = document.createElement('ul');
    list.innerHTML = needs.map(({ item, have, of }) => `<li title="${itemInfo(item).name}">${picture(item)}<i>${have}/${of}</i></li>`).join('');
    const { item, how } = needs[0]!, first = document.createElement('p');
    first.className = 'how'; first.textContent = `${itemInfo(item).name}: ${how.charAt(0).toLowerCase()}${how.slice(1)}`;
    bubble.append(list, first);
  }
}

/** How far the bubble leans away from you, so that it doesn't hide you: a share of half its width. */
const LEANS = 0.5;

/** Room between the bubble and what it keeps clear of, and how far its tip stays from its corners, in points. */
const GAP = 4, CORNER = 22;

const SEEDS: ReadonlySet<string> = new Set(['gem_seed', ...PLANTER_SEEDS]);
/** What E would do, how a plant is doing, why something can't be built here, your health and the goals: what lies over the world too. */
const KEEPS_CLEAR = [...['button.over', '#crop-sign', '#build-says', '#no-place'].map(one => `#hud > ${one}`), '#hearts', '#tracks #goals'].map(one => `${one}:not([hidden])`).join();
/** How near to you a seed on the ground stays free, in tiles, and how much of the screen around it, in points. */
const SEES = 7, SEED = 18;
/** What moving elsewhere counts beside moving to a side, in points: above only where there is no room at the sides, then so far aside that its tip only points toward Wim, and below, where it covers Wim, last of all. */
const ABOVE = 1000, APART = 2000, BELOW = 3000;
/** How much better another place has to be before it goes there, in points, so that it doesn't jump to and fro while Wim floats. */
const STAYS = 30;
const lastAt = new WeakMap<HTMLElement, { aside: number; down: number }>();

interface Box { left: number; right: number; top: number; bottom: number }

/** The seeds that lie around you, as people look for just those. */
function seedsNear(app: App): Box[] {
  const { game } = app, me = game.position, boxes: Box[] = [];
  for (const { kind, x, z, state } of game.land.things.values()) {
    if ((kind !== 'pickup' && kind !== 'loot') || state.gone || !SEEDS.has(state.item as string) || Math.hypot(x - me.x, z - me.z) > SEES) continue;
    const at = app.onScreen({ x, y: 0.2, z });
    boxes.push({ left: at.x - SEED, right: at.x + SEED, top: at.y - SEED, bottom: at.y + SEED });
  }
  return boxes;
}

/** Puts what Wim says over it. On a small screen it moves in from the edges, and its tip stays over Wim. It never covers `clear`, any of KEEPS_CLEAR or a seed: it moves to the side with room, or above or below them where there is none. */
export function overWim(app: App, bubble: HTMLElement, over: { x: number; y: number; z: number }, clear: Clear | null = null) {
  const { x, y } = app.onScreen(over), half = bubble.offsetWidth / 2, tall = bubble.offsetHeight, most = Math.max(0, half - CORNER);
  app.pin(bubble, over);
  const me = app.game.position, lean = (app.onScreen({ x: me.x, y: over.y, z: me.z }).x > x ? -1 : 1) * half * LEANS;
  const inside = (aside: number) => Math.max(EDGE + half - x, Math.min(innerWidth - EDGE - half - x, aside)), first = { aside: inside(lean), down: Math.max(0, EDGE + tall - y) };
  const boxes = [...[...document.querySelectorAll(KEEPS_CLEAR)].map(e => e.getBoundingClientRect()), ...seedsNear(app)].map(({ left, right, top, bottom }) => ({ left: left - GAP, right: right + GAP, top: top - GAP, bottom: bottom + GAP }));
  if (clear) {
    const corner = (side: number, up: number) => app.onScreen(clear.at.clone().addScaledVector(RIGHT, side * clear.half).addScaledVector(UP, up));
    const from = corner(-1, clear.high), to = corner(1, clear.low);
    boxes.push({ left: from.x - GAP, right: to.x + GAP, top: from.y - GAP, bottom: to.y + GAP });
  }
  const isFree = (aside: number, down: number) => !boxes.some(b => x + aside + half > b.left && x + aside - half < b.right && y + down > b.top && y + down - tall < b.bottom);
  let best = first;
  if (!isFree(first.aside, first.down)) {
    // Right beside, above or below one of them is the nearest that it can be.
    const asides = [first.aside, ...boxes.flatMap(b => [b.left - half - x, b.right + half - x]).filter(a => inside(a) === a)];
    const downs = [first.down, ...boxes.flatMap(b => [b.top - y, b.bottom + tall - y]).filter(d => y + d - tall >= EDGE && y + d <= innerHeight - EDGE)], was = lastAt.get(bubble);
    let least = Infinity;
    for (const down of downs) for (const aside of asides) {
      if (!isFree(aside, down)) continue;
      const up = first.down - down, cost = Math.abs(aside - first.aside) + (Math.abs(aside) > most ? APART : 0) + (up > 0 ? ABOVE + up : up < 0 ? BELOW - up : 0) - (was && Math.hypot(was.aside - aside, was.down - down) < STAYS ? STAYS : 0);
      if (cost < least) { least = cost; best = { aside, down }; }
    }
  }
  lastAt.set(bubble, best);
  bubble.style.marginTop = `${best.down.toFixed(1)}px`;
  bubble.style.marginLeft = `${best.aside.toFixed(1)}px`; bubble.style.setProperty('--tip', `${Math.max(-most, Math.min(most, -best.aside)).toFixed(1)}px`);
}
