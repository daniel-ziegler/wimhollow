import { DASH, MAX_OBJECTS, PLAYER_RADIUS, PULL, REACH, STEP_MS, STEPS_PER_MESSAGE, RUN } from './config';
import type { Dashing } from './items';
import { Land, type Body, type Changes, type Cleared, type Move } from './land';
import { tileAt, type Scenery, type WorldMap } from './map';
import { OBJECTS, type ObjectKind, type PlacedObject } from './objects';
import { nearestOn, solidRadius } from './things';
import { freeLanding, isPerched } from './waterfall';
import { isRider } from './features/riding';

export type Refusal = 'far' | 'taken' | 'water' | 'someone' | 'full' | 'gone';

/** Whatever is saved about people goes by their name, so it can also be asked about whoever isn't here. */
export type Named = Pick<Player, 'name'>;
export interface Player extends Body {
  id: number;
  name: string;
  look: number;
  /** Steps received but not taken yet. */
  queue: Move[];
  /** Number of the last step received, and of the last one taken. */
  received: number;
  ack: number;
  /** How many steps this player may still take. Fills with real time, so a changed browser can't walk faster. */
  credit: number;
  /** What their boots let them do. Without any there is no dash. */
  boots: Dashing | null;
  /** How many times as fast they walk by what they have learned, on top of the boots. */
  quick: number;
  /** Dashes this player may still start. Fills with real time too, up to what the boots hold. */
  charge: number;
  /** Which step of a dash was taken last, or 0. */
  dash: number;
  /** Which way that dash goes. */ dashWay: Move;
  /** How many steps of a run in place of a dash they may still take, in which tick that began, and how many runs they have made. */
  run: { left: number; since: number; count: number };
  /** How many more steps nothing can hurt them, and how many dashes they have made. */
  dodge: number;
  dashes: number;
  /** Which way their mouse makes them look, whichever way they walk. Null without a mouse. In a dash they look where it goes. */
  face: number | null;
  /** How far attacks may still pull them now, in tiles. */
  pull: number;
  /** How far attacks have pulled them so far, along x and z, all added up. */
  pulled: [number, number];
  /** How far a lunge may still take them, in tiles, on top of that, and for how many more steps. later: how much of it is for after the first blow. */
  lunge: { left: number; steps: number; later: number; /** It goes through trees. */ through?: boolean };
  /** A feature lets them be there at once, as soon as their browser says that they are. until: this tick. done: hears where they were. */
  jump?: { x: number; z: number; story: number; until: number; done: (from: { x: number; z: number; story: number }) => void } | null;
  /** The longest step they may take, 1 for a whole one. Their browser slows down by itself, so this only holds back one that doesn't. */
  stride: number;
  /** What is left of a push: which way, and how many tiles in each of the next steps. */
  shoved: { dir: number; parts: number[] } | null;
}

const MAX_CREDIT = 10; // half a second of catching up after a network hiccup
const MAX_QUEUE = 20;
/** So many ticks after a feature let someone jump, their browser may still say that they did. */
const JUMP_LATE = 10;
/** A push takes so many steps, and `more` for each tile. */
const SHOVE = { steps: 3, more: 2 };
/** A dash may come this much of a charge early, because messages arrive unevenly. It is taken off the next one. */
const EARLY = 0.1;

/** Whether something may be placed on a tile. The browser uses it for the preview, the server to decide. */
export function whyNotPlace(land: Land, from: Body, kind: ObjectKind, tx: number, tz: number, people: Iterable<Body>): Refusal | null {
  const x = tx + 0.5, z = tz + 0.5, radius = OBJECTS[kind].radius;
  const tile = tileAt(land.map, x, z);
  if (tile === undefined || tile === 'water') return 'water';
  if (Math.hypot(from.x - x, from.z - z) > REACH) return 'far';
  if (land.objectAt(tx, tz)) return 'taken';
  for (let z0 = tz - 1; z0 <= tz + 1; z0++) for (let x0 = tx - 1; x0 <= tx + 1; x0++)
    if (land.standing(x0, z0).some(s => Math.hypot(s.x - x, s.z - z) < s.radius + radius)) return 'taken';
  for (const thing of land.things.values()) {
    const solid = solidRadius(thing);
    if (solid <= 0) continue;
    const at = nearestOn(thing, { x, z });
    if (Math.hypot(at.x - x, at.z - z) < solid + radius) return 'taken';
  }
  for (const body of people) if (Math.hypot(body.x - x, body.z - z) < radius + PLAYER_RADIUS) return 'someone';
  if (land.objects.size >= MAX_OBJECTS) return 'full';
  return null;
}

/** The whole running game: people, things and time. No drawing, network or saving in here. */
export class World {
  readonly land: Land;
  readonly players = new Map<number, Player>();
  /** Empty where the land isn't wild. */
  private readonly choppable = new Map<number, Scenery>();
  /** Those to tell everyone about, though they took no step. */
  private readonly jumped = new Set<Player>();
  tick = 0;
  private nextPlayer = 1;

  constructor(map: WorldMap, objects: Iterable<PlacedObject> = [], private nextObject = 1, changes?: Changes) {
    this.land = new Land(map, objects, changes);
    if (map.wild) for (const item of map.scenery) if (item.kind === 'oak' || item.kind === 'hollowtree' || item.kind === 'bush') this.choppable.set(item.id, item);
  }

  join(name: string, look: number, at: { x: number; z: number; facing: number } = { ...freeLanding(this.land.map, this.players.values()), facing: 0 }): Player {
    // Whoever left in a pool is still in it when they come back.
    const spot = isPerched(this.land.map, at.x, at.z) || this.land.bathes(at) ? { x: at.x, z: at.z } : this.land.nearestFree(at.x, at.z);
    const player: Player = { id: this.nextPlayer++, name, look, ...spot, facing: at.facing, story: 0, queue: [], received: 0, ack: 0, credit: MAX_CREDIT, boots: null, quick: 1, charge: Infinity, dash: 0, dashWay: { dx: 0, dz: 0 }, run: { left: 0, since: 0, count: 0 }, dodge: 0, dashes: 0, face: null, pull: PULL.most, pulled: [0, 0], lunge: { left: 0, steps: 0, later: 0 }, stride: 1, shoved: null };
    this.players.set(player.id, player);
    return player;
  }

  leave(id: number) { this.players.delete(id); }

  /** Puts someone somewhere else at once, or as near as there is room. */
  moveTo(player: Player, x: number, z: number) {
    Object.assign(player, this.land.nearestFree(x, z, player), { story: 0 });
    // Forget steps meant for the old place.
    player.queue.length = 0;
    player.dash = 0; player.shoved = null;
    player.ack = player.received;
    this.jumped.add(player);
  }

  /** Something big that moves shoves someone out of its way, to where there is room. Unlike `moveTo` they keep the steps they have taken meanwhile, their dash and a push: without those their browser, which took them long ago, would see them jump back. */
  shove(player: Player, x: number, z: number) { player.x = x; player.z = z; this.jumped.add(player); }

  /** Pushes someone this many tiles, over the next steps: fast at first, then slower. In one step it would look like a jump, to them and to friends. They can still walk and dash meanwhile, and walls and water stop them. */
  push(player: Player, dir: number, tiles: number) {
    const steps = Math.round(SHOVE.steps + SHOVE.more * tiles), all = steps * (steps + 1) / 2;
    player.shoved = tiles > 0 ? { dir, parts: Array.from({ length: steps }, (_, i) => tiles * (steps - i) / all) } : null;
  }

  /** Puts someone exactly there, also over water. */
  carry(player: Player, x: number, z: number, facing: number) {
    Object.assign(player, { x, z, facing, story: 0 });
    player.queue.length = 0;
    player.dash = 0; player.shoved = null;
    player.ack = player.received;
    this.jumped.add(player);
  }

  /** Lets someone be at this spot in the very moment that their browser says so. Their steps before that are taken first, so that both sides agree on where they were. */
  mayJump(player: Player, to: { x: number; z: number; story: number }, done: NonNullable<Player['jump']>['done']) { player.jump = { ...to, until: this.tick + JUMP_LATE, done }; }
  private jumps(player: Player) {
    const { jump } = player;
    if (!jump || !player.queue.some(move => move.to)) return;
    player.jump = null;
    if (this.tick > jump.until) return;
    for (let move = player.queue.shift(); move; move = player.queue.shift()) {
      if (move.to) { const { x, z, story } = player; this.land.stride(player, { dx: 0, dz: 0, to: [jump.x, jump.z, jump.story] }); jump.done({ x, z, story: story ?? 0 }); break; }
      this.land.stride(player, this.allowed(player, move), (player.boots?.pace ?? 1) * player.quick);
      player.credit = Math.max(0, player.credit - 1);
    }
    player.shoved = null; player.ack = player.received - player.queue.length;
    this.jumped.add(player);
  }

  /** Queues steps from a player's browser. Steps already seen are skipped. */
  receive(player: Player, seq: number, moves: Move[], face: number | null = null) {
    player.face = face;
    if (seq <= player.received) return;
    player.queue.push(...moves.slice(-Math.min(moves.length, seq - player.received)));
    player.received = seq;
    if (player.queue.length > MAX_QUEUE) player.queue.splice(0, player.queue.length - MAX_QUEUE);
    this.jumps(player);
  }

  /** Turns someone to where their mouse is. */
  look(player: Player, face: number) {
    player.face = face;
    if (player.queue.length) return;
    player.facing = face;
    this.jumped.add(player);
  }

  private canDash(player: Player): boolean { return !isRider(player) && player.boots !== null && player.charge >= 1 - EARLY; }

  /** Whether they have begun a dash whose steps are here but not taken yet. */
  dashComes(player: Player): boolean { return this.canDash(player) && player.queue.some(move => move.dash === 1); }

  /** Where someone will be once their dash is over, or where they are without one. */
  dashEnds(player: Player): { x: number; z: number } {
    const at = { x: player.x, z: player.z, facing: 0, story: player.story }, comes = this.dashComes(player);
    let done = comes ? 0 : player.dash, way = comes ? player.queue.find(move => move.dash === 1)! : player.dashWay;
    if (!comes && !done) return at;
    const { cavesOf } = this.land, walls = cavesOf.get(player);
    if (walls) cavesOf.set(at, walls);
    while (done < DASH.steps.length) this.land.walk(at, way = { dx: way.dx, dz: way.dz, dash: ++done }, true, this.land.leaps.get(player));
    cavesOf.delete(at);
    return at;
  }

  /** Whether this step is one of a run. The first takes a dash. */
  private mayRun(player: Player, run: Move['run']): boolean {
    const { run: now, boots } = player;
    if (run === 1 && boots?.runs && this.canDash(player)) { player.charge--; now.left = RUN.steps; now.since = this.tick; now.count++; }
    if (!run || now.left <= 0 || this.tick - now.since > RUN.steps + RUN.late) return false;
    now.left--;
    return true;
  }

  /** The step itself, or a plain one where it asks for a dash that isn't ready. */
  private allowed(player: Player, asked: Move): Move {
    if (asked.to) return { dx: 0, dz: 0 };
    const { pull, run, through, ...move } = asked, { dash = 0, dx, dz } = move, starts = dash === 1 && !player.boots?.runs && this.canDash(player);
    if (starts) { player.charge--; player.dodge = DASH.dodge; player.dashes++; }
    if (starts || (dash > 1 && dash === player.dash + 1)) { player.dash = dash; player.dashWay = move; return move; }
    player.dash = 0;
    const long = Math.hypot(dx, dz), runs = this.mayRun(player, run) && { run: 2 as const };
    if (player.stride < 1 && long > player.stride) return { dx: dx / long * player.stride, dz: dz / long * player.stride, ...runs, ...(pull && { pull }) };
    const far = pull ? Math.hypot(...pull) : 0;
    if (!pull || dash || far > player.pull + player.lunge.left) return { dx, dz, ...runs };
    const lent = Math.min(far, player.lunge.left);
    player.lunge.left -= lent; player.pull -= far - lent;
    player.pulled = [player.pulled[0] + pull[0], player.pulled[1] + pull[1]];
    return { dx, dz, ...runs, pull, ...(through && lent > 0 && player.lunge.through && { through }) };
  }

  /** Moves time on by one step. elapsedMs is the real time since the last one. Returns who moved. */
  step(elapsedMs: number): Player[] {
    this.tick++;
    const moved: Player[] = [];
    for (const player of this.players.values()) {
      player.credit = Math.min(MAX_CREDIT, player.credit + elapsedMs / STEP_MS);
      if (player.boots) player.charge = Math.min(player.boots.charges, player.charge + elapsedMs / player.boots.recharge);
      player.pull = Math.min(PULL.most, player.pull + elapsedMs / 1000 * PULL.back);
      player.dodge = Math.max(0, player.dodge - 1);
      if (player.lunge.steps > 0 && --player.lunge.steps === 0) player.lunge.left = 0;
      // Someone who stands still afterwards sends no step that would end it.
      if (player.dash >= DASH.steps.length) player.dash = 0;
      // One step per tick looks smooth to everyone else. Take more only to catch up.
      const wanted = player.queue.length > 6 ? 3 : player.queue.length > STEPS_PER_MESSAGE ? 2 : 1;
      let took = 0;
      while (took < wanted && player.queue.length && player.credit >= 1) {
        const move = this.allowed(player, player.queue.shift()!);
        this.land.stride(player, move, (player.boots?.pace ?? 1) * player.quick);
        if (player.face !== null && !move.dash) player.facing = player.face;
        player.credit--;
        took++;
      }
      if (took) player.ack = player.received - player.queue.length;
      const { shoved } = player, part = shoved?.parts.shift();
      if (shoved && part) { this.land.walk(player, { dx: 0, dz: 0, pull: [Math.sin(shoved.dir) * part, Math.cos(shoved.dir) * part] }, true); this.land.keepOut(player); }
      if (shoved && !shoved.parts.length) player.shoved = null;
      if (took || part || this.jumped.has(player)) moved.push(player);
    }
    this.jumped.clear();
    return moved;
  }

  place(player: Player, kind: ObjectKind, x: number, z: number): PlacedObject | Refusal {
    const why = whyNotPlace(this.land, player, kind, x, z, this.players.values());
    if (why) return why;
    const object = { id: this.nextObject++, kind, x, z, by: player.name };
    this.land.add(object);
    return object;
  }

  remove(player: Player, id: number): PlacedObject | Refusal {
    const object = this.land.objects.get(id);
    if (!object) return 'gone';
    if (Math.hypot(player.x - object.x - 0.5, player.z - object.z - 0.5) > REACH) return 'far';
    this.land.delete(id);
    return object;
  }

  /** Fells a tree or bush. An experiment: one tap does it, and it leaves nothing behind to pick up. */
  fell(player: Player, id: number): Refusal | null {
    const tree = this.choppable.get(id);
    if (!tree || this.land.felled.has(id)) return 'gone';
    if (Math.hypot(player.x - tree.x, player.z - tree.z) > REACH) return 'far';
    this.land.felled.add(id);
    return null;
  }

  /** Clears brush around a tile. */
  clear(player: Player, x: number, z: number): Cleared[] | Refusal {
    if (!this.land.map.wild) return 'gone';
    if (Math.hypot(player.x - x - 0.5, player.z - z - 0.5) > REACH) return 'far';
    const changed = this.land.clear(x, z);
    return changed.length ? changed : 'gone';
  }
}
