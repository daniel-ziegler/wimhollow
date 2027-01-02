// Walking to something you clicked or pointed at with E, and gathering it there, or to a workbench. Any other key, click or touch ends it.
import { PLAYER_RADIUS, STEP_MS, USE_REACH } from '../rules/config';
import type { Move } from '../rules/land';
import { farFrom, solidRadius, useWord, type Thing } from '../rules/things';
import { wayAround } from '../rules/features/way';
import { fightOf } from './fight';
import type { Game } from './game';
import { atBench, type ToBench, type WayToBench } from './to-bench';

/** In tiles: how close it walks before it gathers, how close to something that people pick up by walking over it, and how far around it looks for a way. */
const CLOSE = 0.9, OVER = 0.3, AROUND = 26;
/** It looks for the way again after so many steps, and gives up after so many that got nowhere, or after this long in all. */
const AGAIN = 10, STUCK = 10, LONGEST = 15_000 / STEP_MS;
/** On the way to a workbench: how close it comes to each step before it goes on to the next, in tiles, how often it looks for a new way when something stands there now, and when it gives up. */
const PASSES = 0.4, TURNS = 3, LONGEST_WAY = 45_000 / STEP_MS;

/** Whether it is something to gather or pick up right now, or a hiding place to look into, and not to open or craft at. */
export function gathers(thing: Thing): boolean {
  if (thing.kind === 'loot') return true;
  const word = useWord(thing);
  return word === 'Take' || word === 'Pick' || word === 'Look inside';
}

/** Rounded, so the server gets exactly the numbers used here. */
function stepTo(from: { x: number; z: number }, to: { x: number; z: number }): Move | null {
  const dx = to.x - from.x, dz = to.z - from.z, long = Math.hypot(dx, dz);
  return long < 0.01 ? null : { dx: Math.round(dx / long * 1000) / 1000, dz: Math.round(dz / long * 1000) / 1000 };
}

export class Errand {
  private to: number | null = null;
  /** Places to walk to one after the other, with nothing to do there. */
  private spots: readonly { x: number; z: number }[] = [];
  private way: { x: number; z: number } | null = null;
  private last = { x: 0, z: 0 };
  private steps = 0; private stuck = 0; private planned = 0;
  /** The way to a workbench, how far along it is, and your health when it was last looked at. */
  private along: { way: WayToBench; next: number; best: number; turns: number; health: number; finds: ToBench; then: (bench: Thing) => void } | null = null;

  constructor(private readonly game: Game, private readonly use: (thing: Thing) => void, private readonly say: (text: string) => void) {
    // First of all listeners, so that whatever was pressed can begin a new one. Control only shows more of a tooltip, see ui/words.ts.
    window.addEventListener('keydown', e => { if (!e.repeat && e.key !== 'Control') this.stop(); }, true);
    window.addEventListener('pointerdown', () => this.stop(), true);
    window.addEventListener('blur', () => this.stop());
  }

  get active() { return this.to !== null || this.along !== null || this.spots.length > 0; }
  stop() { this.to = null; this.way = null; this.along = null; this.spots = []; }

  /** Gathers it at once if it is in reach, and otherwise goes there first. */
  begin(thing: Thing) {
    this.stop();
    if (this.far(thing) <= USE_REACH && this.open(thing) && useWord(thing)) { this.use(thing); return; }
    this.to = thing.id; this.steps = this.stuck = 0; this.last = { ...this.game.position };
  }

  /** Walks to places close by, one after the other. */
  go(...spots: { x: number; z: number }[]) { this.stop(); this.spots = spots; this.steps = this.stuck = 0; this.last = { ...this.game.position }; }
  private toSpot(spot: { x: number; z: number }): Move | null {
    const from = this.game.position;
    this.stuck = Math.hypot(from.x - this.last.x, from.z - this.last.z) < 0.02 ? this.stuck + 1 : 0;
    this.last = { x: from.x, z: from.z };
    if (Math.hypot(spot.x - from.x, spot.z - from.z) < 0.2) { this.spots = this.spots.slice(1); return null; }
    if (this.stuck > STUCK || ++this.steps > LONGEST) { this.stop(); return null; }
    return stepTo(from, wayAround(this.game.land, from, spot, AROUND));
  }

  /** Walks to a workbench, all the way that was found, and then does something there. */
  walk(way: WayToBench, finds: ToBench, then: (bench: Thing) => void) {
    this.stop();
    this.along = { way, next: 0, best: Infinity, turns: 0, health: fightOf(this.game).health, finds, then };
    this.steps = this.stuck = 0;
  }
  private follow(along: NonNullable<Errand['along']>): Move | null {
    const { land, position: from } = this.game, bench = land.things.get(along.way.thing.id), { health, isDown } = fightOf(this.game);
    // Whoever is hurt has to be able to act at once.
    if (!bench || isDown || health < along.health) { this.stop(); return null; }
    along.health = health;
    const { steps } = along.way;
    while (along.next < steps.length && Math.hypot(steps[along.next]!.x - from.x, steps[along.next]!.z - from.z) < PASSES) { along.next++; along.best = Infinity; }
    const to = steps[along.next];
    if (!to && atBench(land, bench, from)) { this.stop(); along.then(bench); return null; }
    // It counts only what brings it nearer, because someone who is pushed back again and again moves too.
    const far = to ? Math.hypot(to.x - from.x, to.z - from.z) : 0;
    if (far < along.best - 0.02) { along.best = far; this.stuck = 0; } else this.stuck++;
    if (!to || this.stuck > STUCK || ++this.steps > LONGEST_WAY) {
      // Something stands there now, or pushed you off the way.
      const way = ++along.turns > TURNS || this.steps > LONGEST_WAY ? null : along.finds.now(land, from);
      if (!way) { this.stop(); this.say('You can’t get there from here.'); return null; }
      along.way = way; along.next = 0; along.best = Infinity; this.stuck = 0;
      return null;
    }
    return stepTo(from, to);
  }

  /** The next step there, or null when there is nothing to walk to. */
  step(): Move | null {
    if (this.along) return this.follow(this.along);
    if (this.spots[0]) return this.toSpot(this.spots[0]);
    const thing = this.to === null ? undefined : this.game.land.things.get(this.to), from = this.game.position;
    // Someone else may have been quicker.
    if (!thing || !gathers(thing)) { this.stop(); return null; }
    const far = this.far(thing), word = useWord(thing);
    if (far <= (word ? Math.max(CLOSE, this.edge(thing) + 0.15) : OVER) && this.open(thing)) return this.arrive(thing);
    this.stuck = Math.hypot(from.x - this.last.x, from.z - this.last.z) < 0.02 ? this.stuck + 1 : 0;
    this.last = { x: from.x, z: from.z };
    if (this.stuck > STUCK || ++this.steps > LONGEST) {
      if (far <= USE_REACH && word && this.open(thing)) return this.arrive(thing);
      this.stop(); this.say('You can’t get there from here.');
      return null;
    }
    if (!this.way || Math.hypot(this.way.x - from.x, this.way.z - from.z) < 0.25 || this.steps - this.planned > AGAIN) { this.way = wayAround(this.game.land, from, this.beside(thing), AROUND); this.planned = this.steps; }
    return stepTo(from, this.way);
  }

  private arrive(thing: Thing) { this.stop(); if (useWord(thing)) this.use(thing); return null; }
  /** Whether no wall is in between. */
  private open(thing: Thing) { return this.game.land.reaches(this.game.position, thing); }
  private far(thing: Thing) { return farFrom(thing, this.game.position); }
  /** How close to its middle people can come. */
  private edge(thing: Thing) { return solidRadius(thing) + PLAYER_RADIUS; }
  /** Nobody can stand in a planter, so the way there ends beside it. With a wall in between it ends on a tile on the right side of that. */
  private beside(thing: Thing) {
    const far = this.far(thing), { position, land } = this.game;
    if (far < 4 && !this.open(thing)) {
      let best: { x: number; z: number } | null = null, least = USE_REACH;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const at = { x: Math.floor(thing.x) + dx + 0.5, z: Math.floor(thing.z) + dz + 0.5 }, off = farFrom(thing, at);
        if (off < least && land.isFree(at.x, at.z) && land.reaches(at, thing)) { best = at; least = off; }
      }
      if (best) return best;
    }
    if (!solidRadius(thing) || far < 0.01) return thing;
    const out = Math.max(0.8, this.edge(thing) + 0.05);
    return { x: thing.x + (position.x - thing.x) / far * out, z: thing.z + (position.z - thing.z) / far * out };
  }
}
