// The wheel for choosing which seed goes into an empty planter. It opens over the planter when someone has several kinds of seeds and none in hand.
// A mouse points and clicks. With keys, A and D or the arrows turn it, E plants and Escape or Q leaves. A finger taps one to choose it, and the middle to plant.
import { USE_REACH, USE_SLACK } from '../../../rules/config';
import { cropFrom, cropInfo, cropOf, grownAt, isCovered, isNightly, lovesShade, PLANTER_SEEDS, seedsIn, soilOf, type CropId } from '../../../rules/crops';
import { ITEMS, type ItemId, type Items } from '../../../rules/items';
import { loves } from '../../../rules/planters';
import type { Thing } from '../../../rules/things';
import { fightOf } from '../../fight';
import { days } from '../days';
import { picture } from '../pictures';
import { wheelTurns } from '../wheel';
import type { App } from './screen';
import './seed-wheel.css';

/** How high over the planter its middle is, in tiles, and how near an angry enemy closes it. */
const OVER = 0.5, ANGRY = 5;
/** In pixels: the room for the line beside it and half of that line, the middle, the room that each seed needs along the ring, the smallest and the largest wheel, the room to the edge of the screen, and from what stands in it to its rim. */
const HINT = 44, HINT_WIDE = 150, HUB = 76, EACH = 64, LEAST = 156, MOST = 218, EDGE = 10, RIM = 12;
/** What is written in the middle stays this far from its edge, in pixels, and gets smaller step by step until it does. */
const CLEAR = 9, SMALLER = [1, 0.94, 0.88, 0.82, 0.76, 0.7];
/** A few seeds still leave a gap in the ring as narrow as many do, in pixels. */
const GAP = 3;
const TURNS: { readonly [code: string]: number } = { KeyA: -1, ArrowLeft: -1, KeyW: -1, ArrowUp: -1, KeyD: 1, ArrowRight: 1, KeyS: 1, ArrowDown: 1 };
/** A crescent, for what grows only at night while it has no cover. */
export const MOON = '<svg class="moon" viewBox="0 0 12 12" aria-hidden="true"><path d="M7.6 .6A5.6 5.6 0 1 0 11.6 8 4.6 4.6 0 0 1 7.6 .6Z"/></svg>';
const cropOfSeed = (seed: ItemId): CropId => cropFrom(seed)!;

/** Where the count of a seed goes, and on its other side the moon, from the middle of its picture: beside it and toward the rim, so that neither touches the middle of the wheel. */
const badge = (angle: number, size: number, side: 1 | -1) => `${((Math.sin(angle) * 0.2 + side * Math.cos(angle) * 0.4) * size).toFixed(1)}px ${((side * Math.sin(angle) * 0.4 - Math.cos(angle) * 0.2) * size).toFixed(1)}px`;
/** One piece of the ring around 0, 0, between two angles clockwise from the top. */
function piece(from: number, to: number, inner: number, outer: number): string {
  const at = (angle: number, r: number) => `${(Math.sin(angle) * r).toFixed(2)} ${(-Math.cos(angle) * r).toFixed(2)}`;
  const [a, b] = [GAP / 2 / inner, GAP / 2 / outer], big = to - from > Math.PI ? 1 : 0;
  return `M${at(from + a, inner)}L${at(from + b, outer)}A${outer} ${outer} 0 ${big} 1 ${at(to - b, outer)}L${at(to - a, inner)}A${inner} ${inner} 0 ${big} 0 ${at(from + a, inner)}Z`;
}

/** about: what a longer press does in this planter, written beside the wheel, or nothing. */
export function seedWheel(app: App, about: (planter: Thing) => string | null) {
  const { game } = app, box = document.createElement('div'), turnsOf = wheelTurns();
  box.id = 'seeds'; box.hidden = true; box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Choose a seed to plant');
  document.getElementById('hud')!.append(box);
  /** The planter that it is for, the seeds around it, and which is chosen. */
  let planter: number | null = null, seeds: ItemId[] = [], at = 0, radius = LEAST, middle = { x: 0, y: 0 };
  /** What was planted last, which is chosen when it opens again. */
  let last: ItemId | null = null, danger = false;
  /** The bag as it was, and the seed that came into it last: people mostly want to plant what they just found. A kind that is new counts before more of one they had. */
  let had: Readonly<Items> | null = null, found: ItemId | null = null;
  function notice() {
    const { bag } = game, before = had, more = before ? PLANTER_SEEDS.filter(seed => (bag[seed] ?? 0) > (before[seed] ?? 0)) : [];
    found = more.find(seed => !before![seed]) ?? more[0] ?? found; had = { ...bag };
  }
  /** Which one it opens on: the one just found, else what was planted last, else anything before gem fruit, which everyone knows from the first trail. */
  const first = () => { const i = [found, last].map(seed => (seed ? seeds.indexOf(seed) : -1)).find(i => i >= 0) ?? seeds.findIndex(seed => seed !== 'gem_seed'); return Math.max(0, i); };
  const angry = () => { const { x, z } = game.position; return fightOf(game).nearest(x, z, ANGRY, true) !== null; };

  function shut() {
    if (planter === null) return;
    planter = null; box.hidden = true; box.innerHTML = '';
    document.body.classList.remove('at-seeds');
    (document.activeElement as HTMLElement | null)?.blur();
  }
  function plant() {
    const seed = seeds[at];
    if (planter === null || !seed) return;
    last = seed; found = null;
    app.ask('farming', { plant: planter, seed });
    shut();
  }
  function choose(to: number) {
    at = (to + seeds.length) % seeds.length;
    box.querySelectorAll('[data-seed]').forEach((one, i) => { one.classList.toggle('on', i === at); });
    const seed = seeds[at]!, crop = cropOfSeed(seed), { fruit, grows, again } = cropInfo(crop), hub = box.querySelector<HTMLElement>('.hub')!, thing = game.land.things.get(planter!), now = Date.now();
    // In this planter, without water. What grows only at night takes until enough nights have passed.
    const soil = thing && soilOf(thing, crop), nightly = !!soil && isNightly(soil), home = !!thing && loves(thing, crop), takes = days(soil ? grownAt(now, grows, { ...soil, wet: 0 }) - now : grows);
    hub.innerHTML = `<b>${ITEMS[fruit].name}</b><span>${takes}</span><span>${nightly ? `${MOON}At night or shaded` : home ? 'At home here' : again ? 'Grows back' : 'One harvest'}</span><em>Plant</em>`;
    fit(hub);
    hub.setAttribute('aria-label', `Plant ${ITEMS[seed].name}. Ready in ${takes}. ${home ? 'It is at home here and grows faster. ' : ''}${nightly ? 'It grows only at night, or day and night under a shade cover. ' : ''}${again ? 'Grows back after a harvest' : 'One harvest'}.`);
  }
  /** Nothing in the middle may touch its round edge, however long a name is. */
  function fit(hub: HTMLElement) {
    for (const size of SMALLER) {
      hub.style.setProperty('--fit', `${size}`);
      const own = hub.getBoundingClientRect(), x = own.left + own.width / 2, y = own.top + own.height / 2;
      if ([...hub.children].every(line => { const { left, right, top, bottom } = line.getBoundingClientRect(); return Math.hypot(Math.max(x - left, right - x), Math.max(y - top, bottom - y)) <= own.width / 2 - CLEAR; })) return;
    }
  }
  /** Whether it would grow only at night in this planter. A cover would help it. */
  const dark = (seed: ItemId) => { const thing = game.land.things.get(planter!); return !!thing && !isCovered(thing) && lovesShade(cropOfSeed(seed)); };
  function draw() {
    const most = Math.min(MOST, Math.min(innerWidth, innerHeight) / 2 - EDGE), step = Math.PI * 2 / seeds.length;
    // They stand along the rim, as large as there is room for.
    radius = Math.min(most, Math.max(LEAST, seeds.length * EACH / (Math.PI * 2) + RIM + EACH / 2));
    const size = Math.min(64, radius - HUB - RIM * 1.5, (radius - RIM) * step / (1 + step / 2) - 4), ring = radius - RIM - size / 2;
    box.style.setProperty('--r', `${radius}px`); box.style.setProperty('--hub', `${HUB}px`); box.style.setProperty('--size', `${size}px`);
    const thing = game.land.things.get(planter!), hint = thing && about(thing);
    box.innerHTML = `<div class="ring"><svg viewBox="${-radius} ${-radius} ${radius * 2} ${radius * 2}" aria-hidden="true"><circle r="${radius - 2}"/>${seeds.map((_, i) => `<path data-seed="${i}" d="${piece((i - 0.5) * step, (i + 0.5) * step, HUB + 3, radius - 7)}"/>`).join('')}</svg>
      ${seeds.map((seed, i) => `<i style="translate:${(Math.sin(i * step) * ring).toFixed(1)}px ${(-Math.cos(i * step) * ring).toFixed(1)}px">${picture(cropInfo(cropOfSeed(seed)).fruit, false, true)}${dark(seed) ? `<u style="translate:${badge(i * step, size, -1)}">${MOON}</u>` : ''}<b style="translate:${badge(i * step, size, 1)}">${game.bag[seed]}</b></i>`).join('')}
      <button type="button" class="hub" aria-live="polite"></button></div>${hint ? `<p>${hint}</p>` : ''}`;
    choose(at);
    place();
  }
  /** Over the planter, but never beyond the edge of the screen. */
  function place() {
    const thing = planter === null ? undefined : game.land.things.get(planter);
    if (!thing) return;
    const to = app.onScreen({ x: thing.x, y: OVER, z: thing.z }), inside = (n: number, size: number) => Math.max(radius + EDGE, Math.min(size - radius - EDGE, n));
    middle = { x: inside(to.x, innerWidth), y: inside(to.y, innerHeight) };
    const ring = box.querySelector<HTMLElement>('.ring');
    if (ring) ring.style.translate = `${middle.x.toFixed(1)}px ${middle.y.toFixed(1)}px`;
    // Under the wheel, or over it where there is no room.
    const hint = box.querySelector<HTMLElement>(':scope > p'), below = middle.y + radius + HINT < innerHeight;
    if (hint) hint.style.translate = `calc(${Math.max(HINT_WIDE, Math.min(innerWidth - HINT_WIDE, middle.x)).toFixed(1)}px - 50%) calc(${(middle.y + (below ? 1 : -1) * (radius + 8)).toFixed(1)}px - ${below ? 0 : 100}%)`;
  }
  /** Which seed is under this point of the screen: one of them, the middle, or nothing. */
  function under({ clientX, clientY }: MouseEvent): number | 'hub' | null {
    const dx = clientX - middle.x, dy = clientY - middle.y, far = Math.hypot(dx, dy), step = Math.PI * 2 / seeds.length;
    return far <= HUB ? 'hub' : far > radius ? null : (Math.round(Math.atan2(dx, -dy) / step) + seeds.length) % seeds.length;
  }

  box.addEventListener('pointermove', e => { const on = under(e); if (typeof on === 'number' && on !== at) choose(on); });
  // It plants as soon as it is pressed, because holding on fills more of the planter (fill.ts).
  box.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) return;
    const on = under(e);
    if (on === null) return;
    box.setPointerCapture(e.pointerId);
    if (on !== 'hub') choose(on);
    if (on === 'hub' || e.pointerType !== 'touch') plant();
  });
  box.addEventListener('click', e => {
    // From the keyboard it has no place, and then it is the button in the middle.
    if (e.detail === 0) plant(); else if (under(e) === null) shut();
  });
  box.addEventListener('contextmenu', e => { e.preventDefault(); shut(); });
  box.addEventListener('wheel', e => { e.preventDefault(); const turn = turnsOf(e); if (turn) choose(at + turn); }, { passive: false });
  // While it is open, no key reaches the world behind it.
  addEventListener('keydown', e => {
    if (planter === null || e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopImmediatePropagation(); e.preventDefault();
    // A key that was held down before, such as one for walking, turns nothing.
    if (e.repeat) return;
    const turn = TURNS[e.code];
    if (turn) choose(at + turn);
    else if (e.code === 'Tab') choose(at + (e.shiftKey ? -1 : 1));
    else if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') plant();
    else if (e.code === 'Escape' || e.code === 'KeyQ') shut();
  }, true);
  addEventListener('resize', () => { if (planter !== null) draw(); });

  return {
    get isOpen() { return planter !== null; },
    shut,
    /** Another world has another bag. */
    forget() { had = found = last = null; shut(); },
    open(id: number) {
      const thing = game.land.things.get(id);
      seeds = thing ? seedsIn(game.bag, thing) : [];
      if (!seeds.length) return;
      planter = id; danger = angry();
      at = first();
      box.hidden = false;
      document.body.classList.add('at-seeds');
      draw();
      box.focus({ preventScroll: true });
    },
    /** The bag changed, or someone else planted here. */
    changed() {
      notice();
      if (planter === null) return;
      const chosen = seeds[at], thing = game.land.things.get(planter);
      seeds = thing ? seedsIn(game.bag, thing) : [];
      if (!thing || cropOf(thing) || !seeds.length) { shut(); return; }
      at = Math.max(0, chosen ? seeds.indexOf(chosen) : 0);
      draw();
    },
    frame() {
      const thing = planter === null ? undefined : game.land.things.get(planter);
      if (!thing) return;
      const { x, z } = game.position;
      if (fightOf(game).isDown || Math.hypot(thing.x - x, thing.z - z) > USE_REACH + USE_SLACK || !game.land.reaches(game.position, thing) || (!danger && angry())) shut(); else place();
    },
  };
}
