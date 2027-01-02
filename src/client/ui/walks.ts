// Walking while a window is open. The bag, the patchwork, a workbench, a chest and the cooking station let people walk on, and those that belong to a place close by themselves a few steps away from it (LEAVE_REACH in rules/config.ts).
import { LEAVE_REACH } from '../../rules/config';
import { keysDown } from '../pace';
import './walks.css';

/** What an open window does to your feet. true: you stand still. 'roams': you walk as ever. 'near': you can walk too, but whoever was walking as it opened stops once, or they would run right past the place that they opened. */
export type Still = boolean | 'roams' | 'near';

const STEPS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
const plain = (e: KeyboardEvent) => !e.ctrlKey && !e.metaKey && !e.altKey;
/** A key that walks, also while a window is open. The arrows stay with the window, for its lists and sliders. Ask only once it is clear that nobody is typing. */
export const isStep = (e: KeyboardEvent) => STEPS.includes(e.code) && plain(e);
/** Space while you walk: you want to get away, so the window closes and the same press dashes. Standing still, Space presses buttons as ever. */
export const runsOff = (e: KeyboardEvent) => e.code === 'Space' && !e.repeat && plain(e) && STEPS.some(code => keysDown.has(code));

/** What can lie over you while you walk. */
const OVER = '#bag:not([hidden]) > .pane:not([hidden]), #bench:not([hidden]), #cook:not([hidden]), #cookbook:not([hidden]), #grow:not([hidden])';
/** How solid a window is that lies over you while you walk, from 0 to 1. Right at its place, and where it closes: in between it fades with every step. Tobias found .28 everywhere far too little. */
const AT_PLACE = 0.95, AT_EDGE = 0.72, FADES_FROM = 1;
/** The same for what comes along, such as the bag. */
const ALONG = 0.88;
/** far: how many tiles you are from the place of the window, or null if it has none. */
export const solidAt = (far: number | null) => (far === null ? ALONG : AT_PLACE - (AT_PLACE - AT_EDGE) * Math.min(1, Math.max(0, (far - FADES_FROM) / (LEAVE_REACH - FADES_FROM))));
/** In milliseconds: how long you walk before a window gets see-through, how long it stays so after your last step, and how often it looks where the windows are. In pixels: how much of the way around you has to be free. */
const AFTER = 120, STAYS = 160, LOOKS = 250, ROOM = 130;
/** A window that lies over you gets a little see-through while you walk, so that you see where you go. */
export class SeeThrough {
  private since: number | null = null; private last = -Infinity; private looked = -Infinity;
  /** The windows that are see-through now, and how solid they are. */
  private over: HTMLElement[] = []; private solid = '';
  private pressed = false;
  constructor(private readonly hud: HTMLElement) {
    addEventListener('pointerdown', () => { this.pressed = true; }, true);
    for (const type of ['pointerup', 'pointercancel', 'blur'] as const) addEventListener(type, () => { this.pressed = false; }, true);
  }
  /** walks: whether you walk with a window open right now. me: where you are on the screen. far: see solidAt. */
  frame(now: number, walks: boolean, far: () => number | null, me: () => { x: number; y: number }) {
    if (walks) { this.since ??= now; this.last = now; } else if (now - this.last > STAYS) this.since = null;
    // Whoever drags something has to see where it goes.
    if (this.since === null || this.pressed) { this.set([]); this.looked = -Infinity; return; }
    if (now - this.since < AFTER) return;
    if (now - this.looked >= LOOKS) {
      this.looked = now;
      const { x, y } = me(), all = [...document.querySelectorAll<HTMLElement>(OVER)];
      this.set(all.some(e => { const r = e.getBoundingClientRect(); return x > r.left - ROOM && x < r.right + ROOM && y > r.top - ROOM && y < r.bottom + ROOM; }) ? all : []);
    }
    const solid = this.over.length ? solidAt(far()).toFixed(2) : '';
    if (solid !== this.solid) { this.solid = solid; for (const e of this.over) e.style.opacity = solid; }
  }
  private set(over: HTMLElement[]) {
    if (over.length === this.over.length && over.every((e, i) => e === this.over[i])) return;
    for (const e of this.over) if (!over.includes(e)) e.style.opacity = '';
    this.over = over; this.solid = '';
    this.hud.classList.toggle('sees-through', over.length > 0);
  }
}
