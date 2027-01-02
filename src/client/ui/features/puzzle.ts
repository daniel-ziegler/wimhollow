// The hand that draws the fence. Come close and the view moves in, unless you are in a fight. Then drag the red flag. In the last garden's clearing you can drag it before that too. There is no text.
import { TRY } from '../../address';
import { allFences, drawsFrom, holds, nearEnough, toBoard, toLand, type Garden } from '../../../rules/features/puzzle-board';
import { CLUES } from '../../../rules/features/crow';
import { fightOf } from '../../fight';
import { FENCINGS, meetsAfter, type Fencing, type Spot } from '../../fencing';
import { isAncient } from '../../view/features/ancient';
import { discAt } from '../../view/discs';
import { heightAt } from '../../view/mountain/ground';
import { soundFiles } from '../../sound-files';
import { clearing } from './clearing';
import { gardenButtons } from './gardens-try';
import { risingButtons } from './rising-try';
import { signWords, wakeOffer } from './tablet';
import './puzzle.css';
import type { StartScreen } from './screen';

const SEND_MS = 120;
/** The first corner on the way that solves a garden, for the hand that shows how to drag. */
const steps = new Map<string, number | undefined>();
function firstStep({ id, board }: Garden) {
  if (!steps.has(id)) { let way = CLUES[id]?.answer; if (!way && board.beds.length < 8) for (const fence of allFences(board)) if (holds(board, fence)) { way = fence; break; } steps.set(id, way?.[1]); }
  return steps.get(id);
}
/** How long the view stays once it's solved. The small ones let go soon enough to see the flag hop on to the next garden, and the last one once you saw its chest open: then the recipe's card comes. */
const lingerMs = (garden: Garden) => (garden.chest ? 650 : 1900);
/** The garden, with the chest that stands on its right, or the sign on the left of an old one (signOf in rules/cave.ts). */
const viewOf = (g: Garden) => (isAncient(g) ? { ...toLand(g, [500 - 625 / g.wide, 560]), wide: g.wide + 3.5, deep: g.deep + 3.2 } : g.chest ? { ...toLand(g, [555, 500]), wide: g.wide + 1.9, deep: g.deep + 0.9 } : { ...toLand(g, [500, 480]), wide: g.wide + 1.2, deep: g.deep + 1.8 });

/** How near the flag's pole or cloth a press takes it, in points of the screen. Up close a mouse has nothing else to do. A finger may want to walk away, and from farther off a click may be meant for something else. */
const REACH = { mouse: 56, finger: 44, far: 26 };
/** The middle of the flag as it is drawn: up its pole, and out along its cloth, in tiles. */
const POLE = 0.92, CLOTH = { up: 0.7, out: 0.4 };
type Point = { x: number; y: number };
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
function nearestOn(a: Point, b: Point, p: Point): Point {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return { x: a.x + dx * t, y: a.y + dy * t };
}

export const puzzle: StartScreen = app => {
  const thingOf = ({ id }: Garden) => { for (const t of app.game.land.ofKind('garden')) if (t.state.board === id) return t; return undefined; };
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const all = FENCINGS.map(fencing => ({ fencing, garden: fencing.garden, view: viewOf(fencing.garden), wasSolved: true, leaveAt: 0 }));
  const row = all.filter(one => !one.garden.alone);
  /** The clearing with the last garden of the row. Where the land has them elsewhere, they aren't a row, and there is no such clearing. */
  const last = row.at(-1)!, before = row.at(-2), grove = before ? clearing(app, last.garden, before.garden) : null;
  if (TRY.includes('show=gardens')) gardenButtons(app);
  if (TRY.includes('show=rising')) risingButtons(app);
  let looking = false; // whether the view is at one of the gardens now
  /** The garden you can draw in, and the one that the view has moved in on. In the clearing the first comes before the second. */
  let here: Fencing | null = null, closer: (typeof all)[number] | null = null, finger: number | null = null, sent = '', sentAt = 0;
  const boardAt = ({ garden }: Fencing, { x, y }: Point): Spot => { const at = app.ground(x, y, discAt(garden.x, garden.z)); return toBoard(garden, at.x, at.z); };
  /** The point of the drawn flag that is nearest to a point of the screen. The flag stands up, so most of it shows over ground far behind its foot. */
  const onFlag = ({ garden, flag }: Fencing, p: Point): Point | null => {
    if (!flag) return null;
    const { x, z } = toLand(garden, flag.at), side = toLand(garden, [flag.at[0] + CLOTH.out / garden.wide * 1000, flag.at[1]]), top = discAt(garden.x, garden.z), up = flag.lift + CLOTH.up;
    // `onScreen` counts from the ground at each place, and everything here stands on the garden's own top.
    const over = (at: { x: number; z: number }, y: number) => app.onScreen({ x: at.x, y: y + top - heightAt(at.x, at.z), z: at.z }), foot = { x, z };
    const pole = nearestOn(over(foot, 0), over(foot, flag.lift + POLE), p);
    const cloth = nearestOn(over(foot, up), over(side, up), p);
    return apart(cloth, p) < apart(pole, p) ? cloth : pole;
  };
  /** What a press there would take hold of. */
  const under = (fencing: Fencing, p: Point, mouse: boolean) => {
    const flag = onFlag(fencing, p), perPoint = Math.abs(boardAt(fencing, { x: p.x + 1, y: p.y })[0] - boardAt(fencing, p)[0]);
    return fencing.under(boardAt(fencing, p), flag ? apart(flag, p) * perPoint : Infinity, (!closer ? REACH.far : mouse ? REACH.mouse : REACH.finger) * perPoint);
  };
  /** From the hand to the foot of what it holds, on the board. `firm` stays, so the flag hangs from where you took it. `loose` is how far you missed it by, and goes away as the hand moves. */
  let hold: { firm: Spot; loose: Spot; from: Spot } | null = null;
  const held = (fencing: Fencing, e: PointerEvent): Spot => {
    const p = boardAt(fencing, { x: e.clientX, y: e.clientY });
    if (!hold) return p;
    const { firm, loose, from } = hold, missed = Math.hypot(...loose), left = missed ? Math.max(0, 1 - Math.hypot(p[0] - from[0], p[1] - from[1]) / (missed * 2.5)) : 0;
    hold.loose = [loose[0] * left, loose[1] * left]; hold.from = p;
    return [p[0] + firm[0] + hold.loose[0], p[1] + firm[1] + hold.loose[1]];
  };
  /** Where the mouse is, for its cursor. */
  let mouse: Point | null = null, cursor = '';
  const point = () => {
    const now = finger !== null ? 'var(--cursor-grabbing, grabbing)' : mouse && here && under(here, mouse, true) ? 'var(--cursor-grab, grab)' : '';
    if (now !== cursor) canvas.style.cursor = cursor = now;
  };
  /** Every corner the hand adds or takes back, also those between two messages: when, and which corner, or below 0 how many are left. For the attempts, see `track` in the rules. */
  let trail: { at: number; to: number }[] = [], from: number[] = [], known: number[] = [];
  const begin = (fence: readonly number[]) => { trail = []; from = [...fence]; known = from; };
  const note = (fence: readonly number[]) => {
    const at = performance.now();
    let same = 0;
    while (same < known.length && known[same] === fence[same]) same++;
    if (same < known.length) trail.push({ at, to: -same });
    for (const to of fence.slice(same)) trail.push({ at, to });
    known = [...fence];
  };
  const path = (fence: readonly number[]) => { note(fence); const now = performance.now(), said = { from, trail: trail.flatMap(({ at, to }) => [Math.round(now - at), to]) }; begin(fence); return said.trail.length <= 80 ? said : {}; };
  const send = (fencing: Fencing, done: boolean) => { sent = fencing.fence.join(); sentAt = performance.now(); app.ask('puzzle', { garden: fencing.garden.id, fence: fencing.fence, done, ...path(fencing.fence) }); };
  const release = () => { finger = null; if (here && (here.drop() || sent || trail.length)) send(here, true); sent = ''; };
  const sync = () => {
    let open = true;
    for (const { fencing, garden } of all) {
      const thing = thingOf(garden);
      fencing.sync(thing?.state);
      if (garden.alone) { fencing.open = thing !== undefined && thing.state.up !== false && !thing.state.gone; continue; }
      fencing.open = (open || app.game.intro) && thing !== undefined; open &&= fencing.solved;
    }
  };

  /** On the beds, their edge or the chest. */
  const inside = ({ garden }: Fencing, [x, y]: Spot) => Math.hypot(x - 500, y - 500) < 600 || (garden.chest && Math.hypot(x - 1060, y - 550) < 150);

  // Before the game's own input hears of it, because in the closer view a press only ever draws the fence: it doesn't punch, build or walk.
  // A mouse has no other use there. A finger can still tap outside the garden to walk away.
  // From farther off, only a press that takes hold of the fence is for the puzzle.
  window.addEventListener('pointerdown', e => {
    if (finger !== null) { e.stopImmediatePropagation(); return; }
    if (e.target !== canvas || !here) return;
    const hand = { x: e.clientX, y: e.clientY }, at = boardAt(here, hand), before = [...here.fence], found = e.button === 0 ? under(here, hand, e.pointerType === 'mouse') : null, grabbed = found !== null;
    if (!grabbed && !closer) return;
    if (!grabbed && e.pointerType !== 'mouse' && !inside(here, at)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (!grabbed) return;
    const touched = found.flag ? boardAt(here, onFlag(here, hand)!) : null, foot = here.grab(found), by = touched ?? foot;
    hold = { firm: [foot[0] - by[0], foot[1] - by[1]], loose: [by[0] - at[0], by[1] - at[1]], from: at };
    begin(before); note(here.fence);
    finger = e.pointerId; canvas.setPointerCapture(finger);
    point();
  }, true);
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') mouse = e.target === canvas ? { x: e.clientX, y: e.clientY } : null;
    if (e.pointerId !== finger) return;
    e.stopImmediatePropagation();
    if (here) { here.move(held(here, e)); note(here.fence); }
  }, true);
  for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, e => { if (e.pointerId === finger) { e.stopImmediatePropagation(); release(); } }, true);
  window.addEventListener('blur', () => { if (finger !== null) release(); });

  const words = signWords(app);
  return {
    offer: wakeOffer(app),
    welcome() {
      finger = null; sent = ''; here = null; closer = null;
      grove?.welcome();
      for (const one of all) one.fencing.forget();
      sync();
      for (const one of all) { one.wasSolved = one.fencing.solved; one.leaveAt = 0; }
    },
    changed() {
      sync();
      for (const one of all) {
        if (one.fencing.solved && !one.wasSolved) { if (one === closer || one.fencing === here) soundFiles.play('puzzle'); one.leaveAt = performance.now() + Math.max(lingerMs(one.garden), meetsAfter(one.garden.board, one.fencing.fence)); if (one.fencing === here) { finger = null; app.restMouse(); } if (one === before && !app.game.intro) grove?.opens(performance.now()); /* On the longer first trail something else comes before the next puzzle. */ }
        one.wasSolved = one.fencing.solved;
      }
    },
    news(news) {
      const { garden, drawing, by, raid } = news as { garden: string; drawing?: number[]; by?: number; raid?: number[] }, fencing = FENCINGS.find(f => f.garden.id === garden);
      if (raid) fencing?.startRaid(raid);
      else if (drawing && by !== app.game.you) fencing?.watch(drawing, by ?? 0);
    },
    frame(now) {
      words();
      const { x, z } = app.game.position, fighting = fightOf(app.game).inCombat;
      point();
      // In a fight no garden takes the view or a press, and one that has them lets go.
      const within = (reach: (one: (typeof all)[number]) => number) => (app.game.me && !fighting && all.find(one => thingOf(one.garden) && one.fencing.open && (!one.fencing.solved || now < one.leaveAt)
        && Math.hypot(x - one.garden.x, z - one.garden.z) < reach(one))) || null;
      const near = within(one => nearEnough(one.garden, one === closer));
      const clear = grove && thingOf(last.garden) ? grove.frame(now, last.fencing.open, last.fencing.solved && now >= last.leaveAt) : null, view = fighting ? null : clear;
      const found = near ?? (!grove || grove.filming ? null : within(one => (one === last ? drawsFrom(one.garden) : 0)));
      if (!found && !here && !view && !looking) { for (const { fencing } of all) fencing.tick(now); return; } // the view may be at another puzzle
      if (found?.fencing !== here) { if (finger !== null) release(); here = found?.fencing ?? null; }
      // The view waits while your hand is on the fence, so that the ground doesn't move under it.
      if (finger === null || !here) closer = near;
      document.body.classList.toggle('at-garden', closer !== null || (grove?.filming === true && view !== null));
      const look = grove?.filming && view ? view : closer?.view ?? view;
      looking = look !== null;
      app.look(look);
      // Whoever has solved one knows how to drag, also after loading the page again.
      const news = !all.some(one => one.fencing.solved);
      for (const { fencing, garden } of all) { fencing.tick(now); fencing.show(now, news && closer?.fencing === fencing && fencing === here ? firstStep(garden) : undefined); }
      if (here && finger !== null && here.fence.join() !== sent && now - sentAt > SEND_MS) send(here, false);
    },
  };
};
