// The hand that draws the fence. Come close and the view moves in. Then drag the red flag. There is no text.
import { GARDEN, toBoard, toLand } from '../../../rules/features/puzzle-board';
import { fencing, type Spot } from '../../fencing';
import './puzzle.css';
import type { StartScreen } from './screen';

const COME = 5.4, GO = 6; // tiles from the middle of the garden
const LINGER_MS = 4500; // how long the view stays once it's solved
const SEND_MS = 120;
/** The garden with its chest, which stands on the right. */
const VIEW = { ...toLand([555, 500]), wide: GARDEN.wide + 1.9, deep: GARDEN.deep + 0.9 };

export const puzzle: StartScreen = app => {
  const garden = () => [...app.game.land.things.values()].find(t => t.kind === 'garden');
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  let finger: number | null = null, sent = '', sentAt = 0, leaveAt = 0, wasSolved = true;
  const on = (e: PointerEvent): Spot => { const { x, z } = app.ground(e.clientX, e.clientY); return toBoard(x, z); };
  const send = (done: boolean) => { sent = fencing.fence.join(); sentAt = performance.now(); app.ask('puzzle', { fence: fencing.fence, done }); };
  const release = () => { finger = null; if (fencing.drop() || sent) send(true); sent = ''; };

  // Before the game's own input hears of it, because pressing the garden must not also mean "walk here".
  window.addEventListener('pointerdown', e => {
    if (finger !== null) { e.stopImmediatePropagation(); return; }
    if (e.target !== canvas || e.button !== 0 || !fencing.near || !fencing.grab(on(e))) return;
    e.stopImmediatePropagation(); e.preventDefault();
    finger = e.pointerId; canvas.setPointerCapture(finger);
  }, true);
  window.addEventListener('pointermove', e => {
    canvas.style.cursor = finger !== null ? 'grabbing' : '';
    if (e.pointerId !== finger) return;
    e.stopImmediatePropagation();
    fencing.move(on(e));
  }, true);
  for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, e => { if (e.pointerId === finger) { e.stopImmediatePropagation(); release(); } }, true);
  window.addEventListener('blur', () => { if (finger !== null) release(); });

  return {
    welcome() { finger = null; sent = ''; fencing.forget(); fencing.sync(garden()?.state); wasSolved = fencing.solved; leaveAt = 0; },
    changed() {
      fencing.sync(garden()?.state);
      if (fencing.solved && !wasSolved) leaveAt = performance.now() + LINGER_MS;
      if (fencing.solved) finger = null;
      wasSolved = fencing.solved;
    },
    news(news) {
      const { drawing, by, raid } = news as { drawing?: number[]; by?: number; raid?: number[] };
      if (raid) fencing.startRaid(raid);
      else if (drawing && by !== app.game.you) fencing.watch(drawing);
    },
    frame(now) {
      const { x, z } = app.game.position, far = Math.hypot(x - GARDEN.x, z - GARDEN.z);
      fencing.near = garden() !== undefined && app.game.me !== undefined && far < (fencing.near ? GO : COME) && (!fencing.solved || now < leaveAt);
      document.body.classList.toggle('at-garden', fencing.near);
      app.look(fencing.near ? VIEW : null);
      if (finger !== null && fencing.fence.join() !== sent && now - sentAt > SEND_MS) send(false);
    },
  };
};
