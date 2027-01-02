// Reading the tablet in the ruin. A button over it says so when you come near. A click on it, or E next to it, moves the view in until you can read the stone itself. Another click, any key or the Back button moves it out again.
import { AT_TABLET, fromRuin, ruinOf, TABLET, toRuin } from '../../../rules/features/ruin';
import { fightOf } from '../../fight';
import { readsFarther, readsWithin } from '../../steed/ride';
import { tablet } from '../../view/features/ruin';
import { FRONT } from '../../view/ruin/ruin';
import { plainWords } from '../plain-words';
import { label, overButton } from '../use';
import './ruin.css';
import type { StartScreen } from './screen';

const BESIDE = 3.2, SIGN = BESIDE, SEEN = 14; // tiles: how close E works, from where the button over it shows, which is only where E works, or people press E too far away, and how far away a click on it works
const ANGRY = 5; // with an angry enemy this close, a click fights
/** Something this much higher looks like one tile farther up the ground. */
const UP = 0.8391;
/** Down the screen, along the ground. */
const DOWN = { x: 0.6691, z: 0.7431 };
const WALK = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
const READ = { word: 'Read', name: 'Tablet' };
/** The middle of the words. */
const MIDDLE = FRONT.y + 0.98;

export const ruin: StartScreen = app => {
  const fight = fightOf(app.game), back = document.createElement('button'), sign = overButton(open), canvas = document.getElementById('view') as HTMLCanvasElement, plain = plainWords();
  let reading: { x: number; z: number } | null = null;
  const thing = () => ruinOf(app.game.land.ofKind('ruin'));
  const spot = () => { const there = thing(); return there ? fromRuin(there, AT_TABLET.x, AT_TABLET.z) : null; };
  const over = () => { const there = thing(); return there ? { ...fromRuin(there, AT_TABLET.x, AT_TABLET.z - 0.35), y: FRONT.y + FRONT.tall + 0.25 } : null; };
  const away = () => { const at = spot(), me = app.game.position; return at ? Math.hypot(at.x - me.x, at.z - me.z) : Infinity; };

  function close() {
    if (!reading) return;
    reading = null; tablet.read = false; back.hidden = true; plain.hide();
    document.body.classList.remove('reading');
    app.look(null);
  }
  function open() {
    const at = spot();
    if (!at) return;
    const { x, z } = app.game.position;
    reading = { x, z }; tablet.read = true; back.hidden = false; plain.show(TABLET.join(' '));
    document.body.classList.add('reading');
    app.ask('goals', { read: true });
    app.look({ x: at.x - DOWN.x * MIDDLE / UP, z: at.z - DOWN.z * MIDDLE / UP, wide: 2.05, deep: 2.5, alone: true });
  }
  /** Whether a point on the screen, given the ground under it, shows the tablet. */
  function isOnTablet(x: number, z: number) {
    const there = thing();
    if (!there) return false;
    const from = toRuin(there, { x, z }), way = toRuin({ x: 0, z: 0 }, DOWN), far = (AT_TABLET.z - from.z) / way.z;
    return far * UP > 0.15 && far * UP < FRONT.y + 2.05 && Math.abs(from.x + way.x * far - AT_TABLET.x) < 1;
  }
  const isBusy = (me: { x: number; z: number }) => fight.isDown || fight.nearest(me.x, me.z, ANGRY, true) !== null;
  const click = (x: number, z: number) => {
    const me = app.game.position;
    if (!isOnTablet(x, z) || away() > SEEN || isBusy(me)) return false;
    open();
    return true;
  };

  back.id = 'tablet-back'; back.type = 'button'; back.hidden = true;
  back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 7.5 12l7 7"/></svg>Back';
  back.setAttribute('aria-label', `The tablet says: ${TABLET.join(' ')} Back`);
  back.addEventListener('click', () => { back.blur(); close(); });
  label(sign, READ);
  document.getElementById('hud')!.append(back, plain.button, plain.card);
  // Before the game's own input hears of it. A key that walks closes it and walks.
  window.addEventListener('pointerdown', e => { if (reading && e.target === canvas) { e.stopImmediatePropagation(); e.preventDefault(); close(); } }, true);
  window.addEventListener('keydown', e => {
    if (!reading || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Shift' || e.key === 'Tab' || ((e.target === back || e.target === plain.button) && (e.key === 'Enter' || e.key === ' '))) return;
    if (!WALK.has(e.code)) { e.stopImmediatePropagation(); e.preventDefault(); }
    close();
  }, true);

  return {
    welcome: close,
    frame() {
      // From farther away it only says what the tablet is for. It makes room when E would do something else.
      const other = app.using !== null && !sign.classList.contains('now');
      app.pin(sign, !reading && !other && away() < SIGN + readsFarther() && !isBusy(app.game.position) ? over() : null);
      if (!reading) return;
      const { x, z } = app.game.position;
      // Something pushed or beat you.
      if (Math.hypot(x - reading.x, z - reading.z) > readsWithin() || fight.isDown) close();
    },
    offer() { const far = away(), at = over(); return at && far < BESIDE + readsFarther() && !reading ? { ...READ, /** The stone is wide, and a workbench beside it would take E otherwise. */ far: Math.max(0, far - 1.2), at, figure: tablet.figure, use: open, sign } : null; },
    still: () => reading !== null,
    press: click,
    tap: click,
  };
};
