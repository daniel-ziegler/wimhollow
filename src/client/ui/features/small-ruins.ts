// Reading the stone in a small ruin, just like the tablet in the first one (ruin.ts): a button over it, E or a click moves the view in until its words can be read. Another click, any key or Back moves it out again.
import { smallRuinsOn, type SmallRuin } from '../../../rules/small-ruins';
import { fightOf } from '../../fight';
import { readsFarther, readsWithin } from '../../steed/ride';
import { carved } from '../../view/features/small-ruins';
import { heightAt } from '../../view/mountain/ground';
import { DRAWINGS } from '../../view/small-ruins/ruin';
import { plainWords } from '../plain-words';
import { label, overButton } from '../use';
import './ruin.css';
import type { StartScreen } from './screen';

const BESIDE = 2.4, SIGN = BESIDE, FETCH = 12; // tiles: how close E works, from where the button shows, and from where its words are fetched
const ANGRY = 5; // with an angry enemy this close, a click fights
/** Something this much higher looks like one tile farther up the ground. */
const UP = 0.8391;
/** Down the screen, along the ground. */
const DOWN = { x: 0.6691, z: 0.7431 };
const WALK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);

/** Where its stone is, with heights above the ground there, as `pin` and `look` want them. */
const stoneOf = ({ id, x, z }: SmallRuin) => { const { middle, high } = DRAWINGS[id]!; return { x: x + middle[0]! / 100, y: middle[1]! / 100, z: z + middle[2]! / 100, top: high / 100 }; };

export const smallRuins: StartScreen = app => {
  const fight = fightOf(app.game), back = document.createElement('button'), sign = overButton(() => { if (closest) open(closest); }), canvas = document.getElementById('view') as HTMLCanvasElement, plain = plainWords();
  let reading: { x: number; z: number } | null = null, closest: SmallRuin | null = null;
  const away = (ruin: SmallRuin) => { const at = stoneOf(ruin), me = app.game.position; return Math.hypot(at.x - me.x, at.z - me.z); };
  const isBusy = () => { const me = app.game.position; return fight.isDown || fight.nearest(me.x, me.z, ANGRY, true) !== null; };

  function close() {
    if (!reading) return;
    reading = null; carved.read = null; back.hidden = true; plain.hide();
    document.body.classList.remove('reading');
    app.look(null);
  }
  function open(ruin: SmallRuin) {
    const { x, z } = app.game.position, at = stoneOf(ruin), { close: [left, low, right, high] } = DRAWINGS[ruin.id]!, up = at.y;
    reading = { x, z }; carved.near = carved.read = ruin.id; back.hidden = false; plain.show(ruin.text);
    back.setAttribute('aria-label', `The stone says: ${ruin.text} Back`);
    document.body.classList.add('reading');
    app.look({ x: at.x - DOWN.x * up / UP, z: at.z - DOWN.z * up / UP, wide: (right! - left!) * 1.12, deep: (high! - low!) * 1.5, alone: true });
  }
  const click = (x: number, z: number) => {
    if (!closest || reading || away(closest) > SIGN + readsFarther() || isBusy()) return false;
    const { close: [left, low, right, high] } = DRAWINGS[closest.id]!, from = heightAt(app.game.position.x, app.game.position.z) - heightAt(closest.x, closest.z), dx = x - closest.x, dz = z - closest.z;
    // As the picture is measured: across the screen and up it.
    const across = dx * DOWN.z - dz * DOWN.x, high0 = from * 0.766 - (dx * DOWN.x + dz * DOWN.z) * 0.6428;
    if (across < left! || across > right! || high0 < low! || high0 > high!) return false;
    open(closest);
    return true;
  };

  back.id = 'stone-back'; back.type = 'button'; back.hidden = true;
  back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 7.5 12l7 7"/></svg>Back';
  back.addEventListener('click', () => { back.blur(); close(); });
  document.getElementById('hud')!.append(back, plain.button, plain.card);
  window.addEventListener('pointerdown', e => { if (reading && e.target === canvas) { e.stopImmediatePropagation(); e.preventDefault(); close(); } }, true);
  window.addEventListener('keydown', e => {
    if (!reading || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Shift' || e.key === 'Tab' || ((e.target === back || e.target === plain.button) && (e.key === 'Enter' || e.key === ' '))) return;
    if (!WALK.has(e.code)) { e.stopImmediatePropagation(); e.preventDefault(); }
    close();
  }, true);

  return {
    welcome: close,
    frame() {
      const { x, z } = app.game.position;
      if (!reading) {
        closest = null;
        for (const r of smallRuinsOn(app.game.land.map)) if (Math.abs(r.x - x) < FETCH + 3 && Math.abs(r.z - z) < FETCH + 3 && DRAWINGS[r.id]) closest = r;
        carved.near = closest && away(closest) < FETCH ? closest.id : null;
        if (closest) label(sign, { word: 'Read', name: closest.name });
      }
      const other = app.using !== null && !sign.classList.contains('now'), at = closest && !reading && !other && away(closest) < SIGN + readsFarther() && !isBusy() ? stoneOf(closest) : null;
      app.pin(sign, at && { x: at.x, z: at.z, y: at.top + 0.25 });
      // Something pushed or beat you.
      if (reading && (Math.hypot(x - reading.x, z - reading.z) > readsWithin() || fight.isDown)) close();
    },
    offer() {
      if (!closest || reading) return null;
      const far = away(closest), ruin = closest, at = stoneOf(ruin);
      return far < BESIDE + readsFarther() ? { word: 'Read', name: ruin.name, far, at: { x: at.x, y: at.top + 0.25, z: at.z }, use: () => open(ruin), sign } : null;
    },
    still: () => reading !== null,
    press: click,
    tap: click,
  };
};
