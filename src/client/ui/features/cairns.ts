// The hand that moves the cairn puzzle's stones. Come close and the view moves in, unless you are in a fight. Then drag, or tap a stone and tap a slab. There is no text.
import { isUp, risesOn } from '../../../rules/cave';
import { beside, CAIRNS, cairnsIn, COME, fromMiddle, GO, slabAcross } from '../../../rules/features/cairns';
import { liftable } from '../../../rules/features/cairn-stones';
import { CAIRN_PLACE_IDS, puzzleOfStep } from '../../../rules/features/puzzle-places';
import { fightOf } from '../../fight';
import { goTo, stacking, STACKINGS, type Lifted } from '../../stacking';
import { heights, touched } from '../../view/features/cairns';
import { heightAt } from '../../view/mountain/ground';
import { soundFiles } from '../../sound-files';
import './cairns.css';
import type { StartScreen } from './screen';

const DRAG = 7; // points of the screen before a press becomes a drag
const CARD_WAIT_MS = 1200, CARD_MS = 4000; // when a recipe's card may come between two puzzles at the same stones: once the win was seen, and how long it may take
const LINGER_MS = 3400; // how long the view stays once it's solved: until the stones have hopped. Then the recipe's card comes
const UP = 0.8391; // a point this much higher looks like one tile farther up the ground
const ICONS = { undo: 'M12 7 5 14l7 7M5 14h13a7 7 0 0 1 0 13h-4', again: 'M26 16a10 10 0 1 1-3.5-7.6M24 3v6h-6' };

export const cairns: StartScreen = app => {
  /** Stones that lie in the ground come up only once somebody wakes them. */
  const shows = (place = stacking.place) => { const thing = thingAt(place); return thing && isUp(thing.state) ? thing : undefined; };
  const thingAt = (place = stacking.place) => cairnsIn(app.game.land.ofKind('cairns'), place), thing = () => thingAt();
  const sync = () => { for (const place of CAIRN_PLACE_IDS) STACKINGS[place].sync(thingAt(place)?.state); };
  const canvas = document.getElementById('view') as HTMLCanvasElement, bar = document.createElement('div');
  let finger: { id: number; x: number; y: number; got: Lifted | null; was: Lifted | null; moved: boolean; from: { across: number; up: number } } | null = null;
  let leaveAt = 0, wasSolved = true, lastStep = Infinity, cardFrom = Infinity;
  const slabs = () => stacking.board.spots.length;

  /** Where on the piles a finger is: tiles across, and tiles up from the slabs. */
  const on = (e: { clientX: number; clientY: number }) => { const middle = thing() ?? { x: 0, z: 0 }, { x, z } = app.ground(e.clientX, e.clientY, heightAt(middle.x, middle.z)), { across, down } = fromMiddle(middle, x, z); return { across, up: -down * UP }; };
  const slabAt = (across: number) => Math.max(0, Math.min(slabs() - 1, Math.round(across / CAIRNS.apart + 1.5)));
  const within = ({ across, up }: { across: number; up: number }) => across > slabAcross(0) - 0.8 && across < slabAcross(slabs() - 1) + 0.8 && up > -0.7 && up < Math.max(3.4, ...stacking.stones.spots.map(pile => (heights(pile).at(-1) ?? 0) + 1.2));
  /** What a touch lifts: from that stone up, or as much of that as holds together. */
  function under(at: { across: number; up: number }): Lifted | null {
    const from = slabAt(at.across), pile = stacking.stones.spots[from]!, ys = heights(pile);
    if (!within(at) || !pile.length || from === stacking.stones.crow || Math.abs(at.across - slabAcross(from)) > 0.68 || at.up > ys.at(-1)! + 0.95) return null;
    const low = touched(pile, at.up);
    return { from, count: Math.min(pile.length - low, liftable(pile)) };
  }
  function go(from: Lifted, to: number) {
    const move = [from.from, from.count, to] as const, said = { place: stacking.place, step: stacking.step, at: stacking.count, move };
    app.ask('cairns', stacking.go(move) ? said : { ...said, no: true });
  }

  const buttons = Object.entries(ICONS).map(([name, path]) => {
    const button = document.createElement('button');
    button.type = 'button'; button.setAttribute('aria-label', name === 'undo' ? 'Undo' : 'Start again');
    button.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${path}"/></svg>`;
    button.addEventListener('click', () => { button.blur(); if (!stacking.ready || !stacking.count) return;
      // Here first, because a world in this page answers at once.
      const said = { place: stacking.place, step: stacking.step, at: stacking.count, [name]: true };
      stacking.back(name === 'again'); app.ask('cairns', said);
    });
    return button;
  });
  bar.id = 'cairn-buttons'; bar.append(...buttons);
  document.getElementById('hud')!.append(bar);

  // Before the game's own input hears of it, because pressing a stone must not also mean "walk here".
  window.addEventListener('pointerdown', e => {
    if (finger) { e.stopImmediatePropagation(); return; }
    if (e.target !== canvas || e.button !== 0 || !stacking.ready) return;
    const at = on(e);
    // A near miss between the piles does nothing. It must not walk you in front of the stones. A mouse has no other use here.
    if (within(at) || stacking.held || e.pointerType === 'mouse') { e.stopImmediatePropagation(); e.preventDefault(); }
    if (stacking.demo) { if (within(at)) stacking.endDemo(); return; }
    const got = under(at), was = stacking.held;
    if (!was && within(at) && slabAt(at.across) === stacking.stones.crow) stacking.keep();
    if (!got && !was) return;
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY, got, was, moved: false, from: at };
    canvas.setPointerCapture(e.pointerId);
    if (!was) stacking.lift(got);
  }, true);
  window.addEventListener('pointermove', e => {
    if (!finger) {
      if (e.pointerType !== 'mouse' || !stacking.ready || stacking.demo) return;
      stacking.hover = !stacking.held && e.target === canvas ? under(on(e)) : null;
      canvas.style.cursor = stacking.hover || stacking.held ? 'var(--cursor-grab, grab)' : '';
      return;
    }
    if (e.pointerId !== finger.id) return;
    e.stopImmediatePropagation();
    if (!finger.moved) {
      const far = Math.hypot(e.clientX - finger.x, e.clientY - finger.y);
      if (!finger.got || far < DRAG) return;
      // Dragging begins from here, not from where the finger went down, so that the stones don't jump.
      finger.from = on({ clientX: finger.x + (e.clientX - finger.x) * DRAG / far, clientY: finger.y + (e.clientY - finger.y) * DRAG / far });
      finger.moved = true; stacking.lift(finger.got);
    }
    // Someone else's move can take the stones out of your hand.
    if (!stacking.held) return;
    const at = on(e);
    stacking.drag = { across: at.across - finger.from.across, up: at.up - finger.from.up };
    canvas.style.cursor = 'var(--cursor-grabbing, grabbing)';
  }, true);
  const drop = (e: PointerEvent) => {
    if (!finger || e.pointerId !== finger.id) return;
    e.stopImmediatePropagation();
    const { got, was, moved } = finger, at = on(e), { held } = stacking, to = slabAt(at.across), over = within(at);
    finger = null; canvas.style.cursor = '';
    if (e.type === 'pointercancel' || !held) { stacking.lift(null); return; }
    if (moved) { if (over && to !== held.from) go(held, to); else stacking.lift(null); }
    else if (was) { if (over && to !== was.from) go(was, to); else stacking.lift(got && got.count !== was.count ? got : null); }
  };
  window.addEventListener('pointerup', drop, true);
  window.addEventListener('pointercancel', drop, true);
  window.addEventListener('blur', () => { if (finger) { finger = null; stacking.lift(null); } });

  return {
    welcome() { finger = null; for (const place of CAIRN_PLACE_IDS) STACKINGS[place].forget(); sync(); wasSolved = stacking.solved; leaveAt = 0; lastStep = Infinity; cardFrom = Infinity; },
    changed() { sync(); },
    key(code) {
      if (!stacking.ready) return false;
      const slab = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code);
      if (code === 'KeyZ') { buttons[0]!.click(); return true; }
      if (slab < 0 || slab >= slabs()) return false;
      if (stacking.endDemo()) return true;
      const { held } = stacking, count = liftable(stacking.stones.spots[slab]!);
      if (held) { if (held.from === slab) stacking.lift(null); else go(held, slab); } else if (slab === stacking.stones.crow) stacking.keep(); else if (count) stacking.lift({ from: slab, count });
      return true;
    },
    frame(now) {
      const { x, z } = app.game.position, farTo = (at?: { x: number; z: number }) => (at ? Math.hypot(x - at.x, z - at.z) : Infinity);
      // Another one takes over only once the view has left this one.
      if (!stacking.near && !finger) {
        const next = CAIRN_PLACE_IDS.find(place => farTo(shows(place)) < COME);
        if (next && next !== stacking.place) { goTo(next); wasSolved = stacking.solved; leaveAt = 0; lastStep = Infinity; }
      }
      const cairns = thing(), far = farTo(shows());
      if (stacking.solved && !wasSolved) { leaveAt = now + LINGER_MS; if (stacking.near) { app.restMouse(); soundFiles.play('puzzle'); } }
      wasSolved = stacking.solved;
      // Where each step teaches something, its recipe's card comes before the next stones, and not only once people leave.
      if (cairns && Number(cairns.state.step) !== lastStep) {
        if (Number(cairns.state.step) > lastStep && stacking.near && app.game.gear && !risesOn(app.game.land.map) && puzzleOfStep(stacking.place, lastStep)) cardFrom = now + CARD_WAIT_MS;
        lastStep = Number(cairns.state.step);
      }
      document.body.classList.toggle('between-stones', now > cardFrom && now < cardFrom + CARD_MS);
      const was = stacking.near, fighting = fightOf(app.game).inCombat;
      if (fighting && was) { finger = null; canvas.style.cursor = ''; if (stacking.held) stacking.lift(null); }
      stacking.near = app.game.me !== undefined && !fighting && far < (was ? GO : COME) && (!stacking.solved || now < leaveAt);
      for (const place of CAIRN_PLACE_IDS) STACKINGS[place].frame(now);
      if (stacking.near !== was) for (const name of ['at-garden', 'at-cairns']) document.body.classList.toggle(name, stacking.near);
      if (stacking.near && cairns) {
        const n = slabs(), middle = beside(cairns, (slabAcross(0) + slabAcross(n - 1)) / 2, -0.85);
        app.look({ ...middle, wide: n * CAIRNS.apart + 0.5, deep: stacking.steps.length === stacking.step + 1 ? 7.8 : 7.4 });
      } else if (was) app.look(null);
      buttons.forEach(b => { b.disabled = !stacking.ready || !stacking.count; });
      buttons[0]!.classList.toggle('look', stacking.stuck);
    },
  };
};
