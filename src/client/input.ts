import { keysDown, pressedAt } from './pace';
import { steering } from './steed/steering';
import { stripAt } from './ui/sideways';
import { wheelTurns } from './ui/wheel';
import { STEP_MS } from '../rules/config';
import type { Body, Move } from '../rules/land';

const KEYS: Record<string, [right: number, down: number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const HOLD_MS = 180;
/** After so many steps against something, a tap goes around it, and it gives up after so many on that way. */
const BLOCKED = 3, LONGEST = 8000 / STEP_MS;
/** A mount needs longer to start and to turn around, and finds its own way around things, so it gives up after this many steps. */
const BALKS = 2600 / STEP_MS;
/** Nobody writes in these. After a click on one the letters and Shift still play, and only the arrows and Space are its own. */
const PULLED = new Set(['range', 'checkbox', 'radio', 'color']);
/** Whether something on the screen wants the wheel for itself: a window, or anything that scrolls. */
function keepsWheel(target: EventTarget | null) {
  if (!(target instanceof Element) || target.closest('[role="dialog"], #unlocked, #map-beside') || stripAt(target)) return true;
  for (let on: Element | null = target; on; on = on.parentElement) if (on.scrollHeight > on.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(on).overflowY)) return true;
  return false;
}

interface Options {
  canvas: HTMLCanvasElement;
  /** The point on the ground under a point on the screen. */
  ground(clientX: number, clientY: number): { x: number; z: number };
  /** Which way right and down on the screen point along the ground. */
  axes(): { right: { x: number; z: number }; down: { x: number; z: number } };
  /** Whether people stay where they are for a moment, such as while they pull a plant out. */
  waits?(): boolean;
  zoom(factor: number): void;
  /** The scroll wheel turned by one notch: 1 is down. */
  turn(way: 1 | -1): void;
  /** The left mouse button went down. 'done': that was all of it. 'tap': wait for tap() on release. 'walk': as with a finger, where a tap or hold also walks. */
  press(x: number, z: number): 'done' | 'tap' | 'walk';
  /** The right mouse button went down on the ground. */
  second(x: number, z: number): void;
  /** A tap or click on the ground. Return true if a tool used it, and it won't also mean "walk here". */
  tap(x: number, z: number): boolean;
  hover(x: number, z: number): void;
  /** Where to walk first to get from one place to another near it, when something stands between them. null: there is no way. */
  around(from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number } | null;
  /** What they ride right now: where it is, how soon it can stand, in tiles. null: they walk. */
  rides?(): { x: number; z: number; stops: number } | null;
  key(code: string): void;
}

/** What people reach with Tab, where it must go on moving from one button to the next. */
const OVER = 'body.reading, body.remembering, body.picking, :is(#menu, #note, #report, #finished, #reward, #waking, #bench):not([hidden])';
/** Tab does what I does, because Tobias asked for it. Nothing on screen says so. With Shift it still goes through the buttons, and so does Tab for whoever is among them with the keyboard already. */
function opensBag(e: KeyboardEvent): boolean {
  if (e.code !== 'Tab' || e.shiftKey || e.defaultPrevented || !document.getElementById('hotbar') || document.querySelector(OVER)) return false;
  const on = document.activeElement;
  return !(on instanceof HTMLTextAreaElement) && (!on?.matches(':focus-visible') || on === document.body || on instanceof HTMLCanvasElement || on.closest('#bag, #hotbar, #satchel') !== null);
}

/** Turns keys, mouse and touch into a direction to walk in. */
export class Input {
  private readonly held = new Set<string>();
  /** Keys that were down when `rest` was called. They walk again once they are pressed anew. */
  private readonly rests = new Set<string>();
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private press: { id: number; since: number; /** The same on the clock of performance.now, which stands still behind the menu. */ began: number; pinched: boolean; walks: boolean; startX: number; startY: number } | null = null;
  private goal: { x: number; z: number; best: number; stuck: number; /** Around what is in the way. since: the steps since it looked for it, all: since the first time, still: those that got nowhere. */ way?: { x: number; z: number; since: number; all: number; still: number; lastX: number; lastZ: number } } | null = null;

  constructor(private readonly o: Options) {
    const { canvas } = o;
    window.addEventListener('keydown', e => {
      if (e.target instanceof HTMLInputElement && (!PULLED.has(e.target.type) || !/^(Key|Shift)/.test(e.code)) || e.ctrlKey || e.metaKey || e.altKey) return;
      const tab = opensBag(e);
      if (tab) e.preventDefault();
      if (KEYS[e.code]) { if (!e.repeat) this.rests.delete(e.code); if (!this.rests.has(e.code)) this.held.add(e.code); this.goal = null; e.preventDefault(); } else if (!e.repeat) o.key(tab ? 'KeyI' : e.code);
    });
    window.addEventListener('keyup', e => { this.held.delete(e.code); this.rests.delete(e.code); });
    window.addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => this.release());

    /** The pointer that is the mouse. */
    let mouse = 1;
    const down = (e: MouseEvent, id: number, isMouse: boolean) => {
      this.pointers.set(id, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) {
        this.press = null;
        const at = o.ground(e.clientX, e.clientY), means = isMouse ? o.press(at.x, at.z) : 'walk';
        if (means === 'done') return;
        // When it really happened: a slow picture can bring both ends of a tap late, and it must still count as one.
        this.press = { id, since: e.timeStamp, began: pressedAt(), pinched: false, walks: means === 'walk', startX: e.clientX, startY: e.clientY };
        this.goal = null;
      } else if (this.press) this.press.pinched = true;
    };
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') mouse = e.pointerId;
      if (e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      down(e, e.pointerId, e.pointerType === 'mouse');
    });
    // Unlike pointerdown, this also comes while another button is down. For the left one alone, pointerdown came already.
    canvas.addEventListener('mousedown', e => {
      if (e.button === 2) { const at = o.ground(e.clientX, e.clientY); o.second(at.x, at.z); }
      else if (e.button === 0 && e.buttons !== 1) down(e, mouse, true);
    });
    canvas.addEventListener('pointermove', e => {
      const at = o.ground(e.clientX, e.clientY);
      o.hover(at.x, at.z);
      const pointer = this.pointers.get(e.pointerId);
      if (!pointer) return;
      if (this.pointers.size === 2) {
        const other = [...this.pointers].find(([id]) => id !== e.pointerId)![1];
        const was = Math.hypot(pointer.x - other.x, pointer.y - other.y), is = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (was > 10 && is > 10) o.zoom(was / is);
      }
      pointer.x = e.clientX; pointer.y = e.clientY;
    });
    const up = (e: MouseEvent, id: number) => {
      this.pointers.delete(id);
      if (this.press?.id !== id) return;
      const { since, pinched, walks, startX, startY } = this.press;
      this.press = null;
      const moved = Math.hypot(e.clientX - startX, e.clientY - startY);
      if (e.type === 'pointercancel' || pinched || moved > 14 || e.timeStamp - since > HOLD_MS * 1.6) return;
      const at = o.ground(e.clientX, e.clientY);
      if (!o.tap(at.x, at.z) && walks) this.goal = { ...at, best: Infinity, stuck: 0 };
    };
    canvas.addEventListener('pointerup', e => up(e, e.pointerId));
    canvas.addEventListener('pointercancel', e => up(e, e.pointerId));
    // The same the other way round: no pointerup comes while another button is still down.
    window.addEventListener('mouseup', e => { if (e.button === 0 && e.buttons) up(e, mouse); });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    // Two fingers on a trackpad arrive as a wheel with Control. They zoom, as on a phone.
    const turnsOf = wheelTurns();
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) { o.zoom(Math.exp(e.deltaY * 0.0012)); return; }
      const way = turnsOf(e);
      if (way) o.turn(way);
    };
    canvas.addEventListener('wheel', wheel, { passive: false });
    // Buttons and signs hang over the world, and over them the wheel does the same. Windows and lists keep it.
    document.getElementById('hud')!.addEventListener('wheel', e => { if (!e.defaultPrevented && !keepsWheel(e.target)) wheel(e); }, { passive: false });
  }

  /** Whatever kept keys from the world closed. Someone who pressed one to walk a moment before that and still holds it walks at once, and not only when the key repeats. */
  again() { this.rests.clear(); for (const code of keysDown) if (KEYS[code]) { this.held.add(code); this.goal = null; } }
  /** Stops whoever is walking, until they press a key or touch the ground again. */
  rest() { for (const code of this.held) this.rests.add(code); this.held.clear(); this.press = null; this.goal = null; }
  release() { this.held.clear(); this.rests.clear(); this.pointers.clear(); this.press = null; this.goal = null; }

  /** The direction for the next step, or null to stand still. */
  direction(body: Body): Move | null {
    const mount = this.o.rides?.() ?? null, from = mount ?? body;
    steering.by = null; steering.at = performance.now();
    let right = 0, down = 0;
    for (const code of this.held) { right += KEYS[code]![0]; down += KEYS[code]![1]; }
    if (right || down) {
      steering.by = { keys: `${right},${down}` };
      // The camera looks at the land corner-on, so "up" on the screen is diagonal in the world.
      const on = this.o.axes();
      return unit(on.right.x * right + on.down.x * down, on.right.z * right + on.down.z * down);
    }
    if (this.press?.walks && !this.press.pinched && performance.now() - this.press.began > HOLD_MS) {
      const pointer = this.pointers.get(this.press.id);
      if (!pointer) return null;
      steering.by = { x: pointer.x, y: pointer.y };
      const at = this.o.ground(pointer.x, pointer.y);
      return Math.hypot(at.x - from.x, at.z - from.z) > 0.35 ? unit(at.x - from.x, at.z - from.z) : null;
    }
    if (this.goal) {
      // It waits for people who can't walk right now, and isn't given up meanwhile.
      if (this.o.waits?.()) return null;
      const goal = this.goal, dx = goal.x - from.x, dz = goal.z - from.z, distance = Math.hypot(dx, dz);
      if (goal.way && !mount) return this.detour(goal, goal.way, from, distance);
      // Something put you elsewhere, far from where you were going.
      if (distance > goal.best + (mount ? 8 : 3)) { this.goal = null; return null; }
      if (distance < goal.best - 0.02) { goal.best = distance; goal.stuck = 0; } else goal.stuck++;
      if (distance < (mount ? Math.max(0.4, mount.stops) : 0.15)) { this.goal = null; return null; }
      if (mount) { if (goal.stuck > BALKS) { this.goal = null; return null; } return unit(dx, dz); }
      // Something is in the way: it goes around that, or gives up where there is no way.
      if (goal.stuck > BLOCKED) {
        const at = this.o.around(from, goal);
        if (!at) { this.goal = null; return null; }
        goal.way = { ...at, since: 0, all: 0, still: 0, lastX: from.x, lastZ: from.z };
      }
      return unit(dx, dz);
    }
    return null;
  }

  private detour(goal: { x: number; z: number }, way: NonNullable<NonNullable<Input['goal']>['way']>, from: { x: number; z: number }, distance: number): Move | null {
    way.still = Math.hypot(from.x - way.lastX, from.z - way.lastZ) < 0.02 ? way.still + 1 : 0;
    way.lastX = from.x; way.lastZ = from.z;
    if (distance < 0.15 || way.still > 10 || ++way.all > LONGEST) { this.goal = null; return null; }
    if (Math.hypot(way.x - from.x, way.z - from.z) < 0.25 || ++way.since > 10) {
      const at = this.o.around(from, goal);
      if (!at || Math.hypot(at.x - from.x, at.z - from.z) < 0.1) { this.goal = null; return null; }
      way.x = at.x; way.z = at.z; way.since = 0;
    }
    return unit(way.x - from.x, way.z - from.z);
  }
}

// Rounded, so the server gets exactly the numbers used here.
const unit = (dx: number, dz: number): Move => {
  const length = Math.hypot(dx, dz);
  return { dx: Math.round((dx / length) * 1000) / 1000, dz: Math.round((dz / length) * 1000) / 1000 };
};
