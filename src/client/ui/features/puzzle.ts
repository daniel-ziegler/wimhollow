// The hand that draws the fence. Come close and the view moves in. Then drag the red flag. There is no text.
import { nearEnough, toBoard, toLand, type Garden } from '../../../rules/features/puzzle-board';
import { FENCINGS, type Fencing, type Spot } from '../../fencing';
import { clearing } from './clearing';
import './puzzle.css';
import type { StartScreen } from './screen';

const SEND_MS = 120;
/** How long the view stays once it's solved. The small ones let go soon enough to see the flag hop on to the next garden, and the last one once you saw its chest open: then the recipe's card comes. */
const lingerMs = (garden: Garden) => (garden.chest ? 650 : 1900);
/** The garden, with the chest that stands on its right. */
const viewOf = (g: Garden) => (g.chest ? { ...toLand(g, [555, 500]), wide: g.wide + 1.9, deep: g.deep + 0.9 } : { ...toLand(g, [500, 480]), wide: g.wide + 1.2, deep: g.deep + 1.8 });

export const puzzle: StartScreen = app => {
  const thingOf = ({ id }: Garden) => [...app.game.land.things.values()].find(t => t.kind === 'garden' && t.state.board === id);
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const all = FENCINGS.map(fencing => ({ fencing, garden: fencing.garden, view: viewOf(fencing.garden), wasSolved: true, leaveAt: 0 }));
  const last = all.at(-1)!, before = all.at(-2)!, grove = clearing(app, last.garden, before.garden);
  let looking = false; // whether the view is at one of the gardens now
  let here: Fencing | null = null, finger: number | null = null, sent = '', sentAt = 0;
  const on = ({ garden }: Fencing, e: PointerEvent): Spot => { const { x, z } = app.ground(e.clientX, e.clientY); return toBoard(garden, x, z); };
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
    for (const { fencing, garden } of all) { fencing.sync(thingOf(garden)?.state); fencing.open = open; open &&= fencing.solved; }
  };

  /** On the beds, their edge or the chest. */
  const inside = ({ garden }: Fencing, [x, y]: Spot) => Math.hypot(x - 500, y - 500) < 600 || (garden.chest && Math.hypot(x - 1060, y - 550) < 150);

  // Before the game's own input hears of it, because at a garden a press only ever draws the fence: it doesn't punch, build or walk.
  // A mouse has no other use there. A finger can still tap outside the garden to walk away.
  window.addEventListener('pointerdown', e => {
    if (finger !== null) { e.stopImmediatePropagation(); return; }
    if (e.target !== canvas || !here) return;
    const at = on(here, e), before = [...here.fence], grabbed = e.button === 0 && here.grab(at);
    if (!grabbed && e.pointerType !== 'mouse' && !inside(here, at)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (!grabbed) return;
    begin(before); note(here.fence);
    finger = e.pointerId; canvas.setPointerCapture(finger);
  }, true);
  window.addEventListener('pointermove', e => {
    canvas.style.cursor = finger !== null ? 'grabbing' : '';
    if (e.pointerId !== finger) return;
    e.stopImmediatePropagation();
    if (here) { here.move(on(here, e)); note(here.fence); }
  }, true);
  for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, e => { if (e.pointerId === finger) { e.stopImmediatePropagation(); release(); } }, true);
  window.addEventListener('blur', () => { if (finger !== null) release(); });

  return {
    welcome() {
      finger = null; sent = ''; here = null;
      grove.welcome();
      for (const one of all) one.fencing.forget();
      sync();
      for (const one of all) { one.wasSolved = one.fencing.solved; one.leaveAt = 0; }
    },
    changed() {
      sync();
      for (const one of all) {
        if (one.fencing.solved && !one.wasSolved) { one.leaveAt = performance.now() + lingerMs(one.garden); if (one.fencing === here) { finger = null; app.restMouse(); } if (one === before) grove.opens(performance.now()); }
        one.wasSolved = one.fencing.solved;
      }
    },
    news(news) {
      const { garden, drawing, by, raid } = news as { garden: string; drawing?: number[]; by?: number; raid?: number[] }, fencing = FENCINGS.find(f => f.garden.id === garden);
      if (raid) fencing?.startRaid(raid);
      else if (drawing && by !== app.game.you) fencing?.watch(drawing, by ?? 0);
    },
    frame(now) {
      const { x, z } = app.game.position;
      const found = app.game.me && all.find(({ fencing, garden, leaveAt }) => thingOf(garden) && fencing.open && (!fencing.solved || now < leaveAt)
        && Math.hypot(x - garden.x, z - garden.z) < nearEnough(garden, fencing === here));
      const view = thingOf(last.garden) ? grove.frame(now, last.fencing.open, last.fencing.solved) : null;
      if (!found && !here && !view && !looking) { for (const { fencing } of all) fencing.tick(now); return; } // the view may be at another puzzle
      if (found?.fencing !== here) { if (finger !== null) release(); here = found?.fencing ?? null; }
      document.body.classList.toggle('at-garden', here !== null || (grove.filming && view !== null));
      const look = grove.filming && view ? view : found?.view ?? view;
      looking = look !== null;
      app.look(look);
      for (const { fencing } of all) fencing.tick(now);
      if (here && finger !== null && here.fence.join() !== sent && now - sentAt > SEND_MS) send(here, false);
    },
  };
};
