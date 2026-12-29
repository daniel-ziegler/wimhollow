// Walking to something you clicked or pointed at with E, and gathering it there. Any other key, click or touch ends it.
import { PLAYER_RADIUS, STEP_MS, USE_REACH } from '../rules/config';
import type { Move } from '../rules/land';
import { farFrom, solidRadius, useWord, type Thing } from '../rules/things';
import { wayAround } from '../rules/features/way';
import type { Game } from './game';

/** In tiles: how close it walks before it gathers, how close to something that people pick up by walking over it, and how far around it looks for a way. */
const CLOSE = 0.9, OVER = 0.3, AROUND = 26;
/** It looks for the way again after so many steps, and gives up after so many that got nowhere, or after this long in all. */
const AGAIN = 10, STUCK = 10, LONGEST = 15_000 / STEP_MS;

/** Whether it is something to gather or pick up right now, or a hiding place to look into, and not to open or craft at. */
export function gathers(thing: Thing): boolean {
  if (thing.kind === 'loot') return true;
  const word = useWord(thing);
  return word === 'Take' || word === 'Pick' || word === 'Look inside';
}

export class Errand {
  private to: number | null = null;
  private way: { x: number; z: number } | null = null;
  private last = { x: 0, z: 0 };
  private steps = 0; private stuck = 0; private planned = 0;

  constructor(private readonly game: Game, private readonly use: (thing: Thing) => void, private readonly say: (text: string) => void) {
    // First of all listeners, so that whatever was pressed can begin a new one. Control and C only explain words, see ui/words.ts.
    window.addEventListener('keydown', e => { if (!e.repeat && e.key !== 'Control' && e.code !== 'KeyC') this.stop(); }, true);
    window.addEventListener('pointerdown', () => this.stop(), true);
    window.addEventListener('blur', () => this.stop());
  }

  get active() { return this.to !== null; }
  stop() { this.to = null; this.way = null; }

  /** Gathers it at once if it is in reach, and otherwise goes there first. */
  begin(thing: Thing) {
    this.stop();
    if (this.far(thing) <= USE_REACH && useWord(thing)) { this.use(thing); return; }
    this.to = thing.id; this.steps = this.stuck = 0; this.last = { ...this.game.position };
  }

  /** The next step there, or null when there is nothing to walk to. */
  step(): Move | null {
    const thing = this.to === null ? undefined : this.game.land.things.get(this.to), from = this.game.position;
    // Someone else may have been quicker.
    if (!thing || !gathers(thing)) { this.stop(); return null; }
    const far = this.far(thing), word = useWord(thing);
    if (far <= (word ? Math.max(CLOSE, this.edge(thing) + 0.15) : OVER)) return this.arrive(thing);
    this.stuck = Math.hypot(from.x - this.last.x, from.z - this.last.z) < 0.02 ? this.stuck + 1 : 0;
    this.last = { x: from.x, z: from.z };
    if (this.stuck > STUCK || ++this.steps > LONGEST) {
      if (far <= USE_REACH && word) return this.arrive(thing);
      this.stop(); this.say('You can’t get there from here.');
      return null;
    }
    if (!this.way || Math.hypot(this.way.x - from.x, this.way.z - from.z) < 0.25 || this.steps - this.planned > AGAIN) { this.way = wayAround(this.game.land, from, this.beside(thing), AROUND); this.planned = this.steps; }
    const dx = this.way.x - from.x, dz = this.way.z - from.z, long = Math.hypot(dx, dz);
    // Rounded, so the server gets exactly the numbers used here.
    return long < 0.01 ? null : { dx: Math.round(dx / long * 1000) / 1000, dz: Math.round(dz / long * 1000) / 1000 };
  }

  private arrive(thing: Thing) { this.stop(); if (useWord(thing)) this.use(thing); return null; }
  private far(thing: Thing) { return farFrom(thing, this.game.position); }
  /** How close to its middle people can come. */
  private edge(thing: Thing) { return solidRadius(thing) + PLAYER_RADIUS; }
  /** Nobody can stand in a planter, so the way there ends beside it. */
  private beside(thing: Thing) {
    const far = this.far(thing), { position } = this.game;
    if (!solidRadius(thing) || far < 0.01) return thing;
    const out = Math.max(0.8, this.edge(thing) + 0.05);
    return { x: thing.x + (position.x - thing.x) / far * out, z: thing.z + (position.z - thing.z) / far * out };
  }
}
