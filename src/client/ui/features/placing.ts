// Putting a seed or workbench on the ground: a see-through one shows where it would go, with a sign over it.
// Taking one back: hold Q beside it, or the button below it. It takes a moment, because Q is right next to the keys for walking and E.
import { USE_REACH } from '../../../rules/config';
import { removeWord } from '../../../rules/features/placing';
import { itemInfo, ITEMS } from '../../../rules/items';
import type { Thing } from '../../../rules/things';
import { wand } from '../../building';
import { fightOf } from '../../fight';
import { ghostAhead, ghostAt, placing as hand } from '../../placing';
import './placing.css';
import type { StartScreen } from './screen';

/** How long you stay beside something before the button shows, so that it doesn't come up all over a garden as you walk. Q works at once. */
const SHOWS_AFTER = 600;
/** How long to hold it, how near an angry enemy hides it, and how high the sign floats over each see-through thing. */
const HOLD_MS = 550, ANGRY = 5, OVER = { gem_seed: 1.55, workbench: 1.25 } as const;
/** With something in hand E puts it down, unless a thing to use is even closer than this, in tiles. */
const FIRST = 0.6;
/** How often to look again while you stand still, because others move and build too. */
const AGAIN_MS = 250;

export const placing: StartScreen = app => {
  const { game } = app, fight = fightOf(game), sign = document.createElement('button'), remove = document.createElement('button');
  sign.id = 'place-sign'; remove.id = 'remove-sign';
  // Under everything else on the screen.
  for (const b of [sign, remove]) { b.type = 'button'; b.hidden = true; document.getElementById('hud')!.prepend(b); }

  // ---- putting down ----
  /** What the last ghost was worked out from. */
  let key = '', looked = 0;
  const place = () => { const { ghost } = hand; if (ghost) app.useItem(ghost.item, ghost); };
  sign.addEventListener('click', () => { sign.blur(); place(); });
  function aim(now: number) {
    const item = app.aimed, { x, z, facing } = game.position, { pointer } = app;
    if (!item || fight.isDown) { hand.ghost = null; key = ''; return; }
    const from = [item, x.toFixed(2), z.toFixed(2), ...(pointer ? [pointer.x.toFixed(2), pointer.z.toFixed(2)] : [facing.toFixed(1)])].join();
    if (from === key && now - looked < AGAIN_MS) return;
    key = from; looked = now;
    hand.ghost = pointer ? ghostAt(game, item, pointer) : ghostAhead(game, item);
    const { use, name } = itemInfo(item);
    if (sign.dataset.item === item) return;
    sign.dataset.item = item;
    sign.innerHTML = `<kbd aria-hidden="true">E</kbd>${use}`;
    sign.setAttribute('aria-label', `${use}: ${name}`); sign.setAttribute('aria-keyshortcuts', 'E');
  }

  // ---- taking back ----
  let near: Thing | null = null, came = 0, since: number | null = null;
  const stop = () => { since = null; };
  function nearest(): Thing | null {
    const { x, z } = game.position;
    if (app.aimed || wand.out || fight.isDown || fight.nearest(x, z, ANGRY, true)) return null;
    let best: Thing | null = null, reach = USE_REACH;
    for (const thing of game.land.things.values()) {
      const far = Math.hypot(thing.x - x, thing.z - z);
      if (far < reach && removeWord(thing)) { best = thing; reach = far; }
    }
    return best;
  }
  function takeBack(now: number) {
    const thing = nearest();
    if (thing?.id !== near?.id) {
      near = thing; came = now; stop();
      if (thing) { remove.innerHTML = `<kbd aria-hidden="true">Q</kbd>Hold: ${removeWord(thing)}`; remove.setAttribute('aria-keyshortcuts', 'Q'); }
    }
    app.pin(remove, near && (since !== null || now - came > SHOWS_AFTER) ? { x: near.x, y: 0, z: near.z } : null);
    const full = since === null ? 0 : Math.min(1, (now - since) / HOLD_MS);
    remove.style.setProperty('--full', full.toFixed(2));
    if (full < 1 || !near) return;
    stop();
    app.ask('placing', { remove: near.id });
    app.say(near.kind === 'workbench' ? 'You packed up the workbench.' : 'You dug up the plant and kept its seed.');
  }
  const start = () => { if (near) since = performance.now(); };
  remove.addEventListener('pointerdown', e => { e.preventDefault(); remove.setPointerCapture(e.pointerId); start(); });
  for (const name of ['pointerup', 'pointercancel'] as const) remove.addEventListener(name, stop);
  remove.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keyup', e => { if (e.code === 'KeyQ') stop(); });
  window.addEventListener('blur', stop);

  return {
    welcome() { hand.ghost = null; key = ''; near = null; stop(); },
    changed() { key = ''; },
    frame(now) {
      aim(now); takeBack(now);
      const { ghost } = hand;
      app.pin(sign, ghost?.allowed ? { x: ghost.x, y: OVER[ghost.item as keyof typeof OVER] ?? 1, z: ghost.z } : null);
    },
    offer() {
      const { ghost } = hand, { x, z } = game.position;
      return ghost?.allowed ? { text: `${itemInfo(ghost.item).use}: ${ITEMS[ghost.item].name}`, far: Math.min(FIRST, Math.hypot(ghost.x - x, ghost.z - z)), use: place, sign } : null;
    },
    key(code) {
      if (code !== 'KeyQ' || !near) return false;
      start();
      return true;
    },
  };
};
