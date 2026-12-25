// The Wartlock, the strong enemy of the Mushroom Hollow: a hermit crab wizard toad that leans on its staff.
// It smashes and sweeps with its claw, and throws fireballs. The server decides every hit.
//
// Hearts, being knocked out and swinging belong to combat.ts. Until that is in, STAND-IN marks simple versions to try the fight with.
import type { Adventure, Note } from '../adventure';
import { STEP_MS, WALK_SPEED } from '../config';
import type { Body } from '../land';
import type { Player } from '../world';
import type { Feature } from './feature';

const steps = (seconds: number) => Math.round((seconds * 1000) / STEP_MS);
/** Everything to tune about the fight, in seconds, tiles and hearts. Its poses in toad-figure.ts follow the same times. */
export const TOAD = {
  health: 60, speed: 1.7, sees: 9, forgets: 15,
  /** The claw comes down on one spot. You have until `lands` to leave the circle, and it stops following you at `aims`. */
  smash: { aims: 0.6, lands: 1.0, lasts: 1.95, ahead: 1.75, radius: 1.3, hearts: 2 },
  /** A wide sweep in front of it, for whoever stays close. `arc` is to each side. */
  slash: { aims: 0.4, lands: 0.7, lasts: 1.45, radius: 2.7, arc: 1.25, hearts: 1 },
  /** One ball at first, and three when it is down to half its health. It explodes where you stood, or on whoever it hits first.
   * `hearts` is for a direct hit, and `blast` is how far the explosion reaches, for 1 heart. */
  fire: { aims: 0.7, lands: 1.0, lasts: 1.85, speed: 6.8, radius: 0.65, range: 12, spread: 0.36, hearts: 2, blast: 1.4 },
  /** The ground a fireball leaves burning. Standing in it costs a heart, again and again. */
  burn: { lasts: 4, radius: 1.2, hearts: 1 },
  /** After each third of its health the staff slips and it drops on its face. Everything hurts it twice as much then. */
  dizzy: 3, rest: [0.7, 1.3], beaten: 2.6,
} as const;
/** STAND-IN. How close a swing must be to its middle, and what it does. */
export const SWING = { reach: 2.35, arc: 1.2, rest: 0.4, fists: 1, sword: 3 } as const;
const HEARTS = 5, SAFE = 0.8, HEAL_AFTER = 5;

export type ToadAct = 'wait' | 'walk' | 'smash' | 'slash' | 'fire' | 'dizzy' | 'beaten';
const ACTS: readonly ToadAct[] = ['wait', 'walk', 'smash', 'slash', 'fire', 'dizzy', 'beaten'];
/** What the browser hears. `toad` comes ten times a second. aim is where the claw will land. */
export type ToadNews =
  | { t: 'toad'; x: number; z: number; facing: number; act: number; age: number; health: number; full: number; aim: [x: number, z: number] }
  | { t: 'gone' }
  /** `to` is where it will explode if it hits nobody on the way. */
  | { t: 'ball'; id: number; x: number; z: number; way: number; to: [x: number, z: number] }
  /** `hit` is the player it hit, or 0. */
  | { t: 'burst'; id: number; x: number; z: number; hit: number }
  | { t: 'burn'; id: number; x: number; z: number; left: number }
  | { t: 'out' }
  | { t: 'land'; act: number; x: number; z: number }
  | { t: 'hit'; x: number; z: number; big: boolean }
  | { t: 'beaten'; x: number; z: number }
  | { t: 'swing'; player: number; way: number }
  | { t: 'hearts'; hearts: number; full: number; ouch: boolean };
export const actName = (act: number): ToadAct => ACTS[act] ?? 'wait';

interface Ball { id: number; x: number; z: number; way: number; left: number }
/** Burning ground. `left` is in steps. */
interface Burn { id: number; x: number; z: number; left: number }
interface Boss extends Body {
  health: number; act: ToadAct; age: number; rest: number; aim: { x: number; z: number }; target: number;
  slips: number; last: ToadAct; bored: number; hitBy: Set<number>; step: number;
}
interface Fighter { hearts: number; safe: number; heal: number; rest: number }
interface Fight { boss: Boss | null; balls: Ball[]; burns: Burn[]; nextBall: number; fighters: Map<number, Fighter> }
const fights = new WeakMap<Adventure, Fight>();
const fightOf = (adventure: Adventure) => {
  let f = fights.get(adventure);
  if (!f) fights.set(adventure, f = { boss: null, balls: [], burns: [], nextBall: 1, fighters: new Map() });
  return f;
};
const fighterOf = (fight: Fight, player: Player) => {
  let f = fight.fighters.get(player.id);
  if (!f) fight.fighters.set(player.id, f = { hearts: HEARTS, safe: 0, heal: 0, rest: 0 });
  return f;
};
const tell = (adventure: Adventure, news: ToadNews, to?: Player) => adventure.news('toad', news as unknown as Note, to);
const round = (n: number) => Math.round(n * 100) / 100;
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const wayTo = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z);
const gap = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** The most open ground near a point, because the fight needs room to run. */
function arena(adventure: Adventure, near: { x: number; z: number }) {
  const { land } = adventure;
  let best = land.nearestFree(near.x, near.z + 4), most = -1;
  for (let dz = -14; dz <= 14; dz++) for (let dx = -14; dx <= 14; dx++) {
    const away = Math.hypot(dx, dz), x = near.x + dx, z = near.z + dz;
    if (away < 6 || away > 14 || !land.isFree(x, z, 1.2)) continue;
    let open = -away * 0.8;
    for (let a = 0; a < 16; a++) for (const r of [2, 3.5, 5]) if (land.isFree(x + Math.sin(a * 0.393) * r, z + Math.cos(a * 0.393) * r)) open++;
    if (open > most) { most = open; best = { x, z }; }
  }
  return best;
}

/** Brings it to open ground near a point. hollow.ts can call this with its own spot. */
export function wakeToad(adventure: Adventure, near: { x: number; z: number }, exactly = false) {
  const fight = fightOf(adventure);
  if (fight.boss) return;
  const at = exactly ? near : arena(adventure, near);
  // Tall grass would hide where the claw is about to land.
  for (let dz = -4; dz <= 4; dz += 2) for (let dx = -4; dx <= 4; dx += 2) if (Math.hypot(dx, dz) < 5) adventure.clearGround(at.x + dx, at.z + dz);
  fight.boss = { ...at, facing: wayTo(at, near), health: TOAD.health, act: 'wait', age: 0, rest: steps(1.4), aim: { ...at }, target: 0, slips: 0, last: 'wait', bored: 0, hitBy: new Set(), step: 0 };
  share(adventure, fight.boss);
}
export const toadOf = (adventure: Adventure): Readonly<Boss> | null => fightOf(adventure).boss;

const share = (adventure: Adventure, b: Boss, to?: Player) => tell(adventure, { t: 'toad', x: round(b.x), z: round(b.z), facing: round(b.facing), act: ACTS.indexOf(b.act), age: round((b.age * STEP_MS) / 1000), health: b.health, full: TOAD.health, aim: [round(b.aim.x), round(b.aim.z)] }, to);
const begin = (b: Boss, act: ToadAct) => { b.act = act; b.age = 0; };
const face = (b: Boss, way: number, most: number) => { const off = Math.atan2(Math.sin(way - b.facing), Math.cos(way - b.facing)); b.facing += Math.min(most, Math.max(-most, off)); };

function hurt(adventure: Adventure, fight: Fight, player: Player, hearts: number, from: { x: number; z: number }, push: number) {
  const f = fighterOf(fight, player);
  if (f.safe > 0) return;
  f.hearts = Math.max(0, f.hearts - hearts); f.safe = steps(SAFE); f.heal = steps(HEAL_AFTER);
  tell(adventure, { t: 'hearts', hearts: f.hearts, full: HEARTS, ouch: true }, player);
  const way = wayTo(from, player);
  if (f.hearts > 0) {
    // As far as there is room, so nobody lands behind a tree.
    let to = { x: player.x, z: player.z };
    for (let d = 0.2; d <= push; d += 0.2) { const next = { x: player.x + Math.sin(way) * d, z: player.z + Math.cos(way) * d }; if (!adventure.land.isFree(next.x, next.z)) break; to = next; }
    adventure.moveTo(player, to.x, to.z);
    return;
  }
  // STAND-IN for being knocked out.
  const boss = fight.boss ?? from;
  adventure.moveTo(player, boss.x + Math.sin(way) * 8, boss.z + Math.cos(way) * 8);
  f.hearts = HEARTS; f.safe = steps(2.5);
  adventure.say(player, 'You were knocked out. Catch your breath and try again.');
  tell(adventure, { t: 'hearts', hearts: f.hearts, full: HEARTS, ouch: false }, player);
}

/** How far in front of it a fireball begins. */
const START = 1.3;

function choose(adventure: Adventure, b: Boss, target: Player) {
  const away = far(b, target), roll = adventure.random();
  // Close by it uses the claw, far off fire. It rarely does the same thing twice in a row.
  const act: ToadAct = away < 1.6 ? (b.last === 'slash' ? 'smash' : 'slash') : away < 3.2 ? (roll < (b.last === 'smash' ? 0.2 : 0.6) ? 'smash' : b.last === 'fire' || away < 2.2 ? 'slash' : 'fire') : b.last === 'fire' && roll < 0.6 ? 'walk' : 'fire';
  if (act !== 'walk') b.last = act;
  begin(b, act);
  b.target = target.id;
  b.aim = { x: b.x, z: b.z };
}

function act(adventure: Adventure, fight: Fight, b: Boss) {
  const people = [...adventure.players.values()], near = people.filter(p => far(p, b) < (b.hitBy.size ? TOAD.forgets : TOAD.sees)).sort((p, q) => far(p, b) - far(q, b));
  const target = near.find(p => p.id === b.target) ?? near[0], now = (b.age * STEP_MS) / 1000;
  if (b.act === 'wait' || b.act === 'walk') {
    if (!target) {
      b.act = 'wait';
      // Everyone left, so it gets its strength back.
      if (b.health < TOAD.health && ++b.bored > steps(5)) { b.health = TOAD.health; b.slips = 0; b.hitBy.clear(); }
      return;
    }
    b.bored = 0;
    const closest = near[0]!, away = far(b, closest), way = wayTo(b, closest);
    if (b.rest > 0) b.rest--;
    if (b.rest === 0 && (b.act === 'wait' || away < 2.4 || (b.last !== 'fire' && away > 3.2) || b.age > steps(2.2))) { choose(adventure, b, closest); return; }
    if (away > 1.9) {
      if (b.act !== 'walk') begin(b, 'walk');
      const { facing } = b;
      adventure.land.walk(b, { dx: (Math.sin(way) * TOAD.speed) / WALK_SPEED, dz: (Math.cos(way) * TOAD.speed) / WALK_SPEED });
      b.facing = facing;
    } else if (b.act !== 'wait') begin(b, 'wait');
    face(b, way, 0.13);
    return;
  }
  const done = () => { b.rest = steps(TOAD.rest[0] + (TOAD.rest[1] - TOAD.rest[0]) * adventure.random()) * (b.health * 2 < TOAD.health ? 0.6 : 1) | 0; begin(b, 'wait'); };
  if (b.act === 'beaten') {
    if (now < TOAD.beaten) return;
    fight.boss = null;
    tell(adventure, { t: 'gone' });
    return;
  }
  if (b.act === 'dizzy') { if (now >= TOAD.dizzy) done(); return; }

  const move = TOAD[b.act];
  if (now <= move.aims && target) {
    face(b, wayTo(b, target), 0.2);
    if (b.act === 'smash') { const d = Math.min(Math.max(far(b, target), 1.25), TOAD.smash.ahead + 0.5); b.aim = { x: b.x + Math.sin(b.facing) * d, z: b.z + Math.cos(b.facing) * d }; }
  }
  if (b.age === steps(move.lands)) {
    if (b.act === 'fire') {
      const three = b.health * 2 <= TOAD.health, away = Math.min(TOAD.fire.range, Math.max(3, target ? far(b, target) + 0.2 : 7));
      for (const side of three ? [-1, 0, 1] : [0]) {
        const way = b.facing + side * TOAD.fire.spread, on = (d: number) => ({ x: b.x + Math.sin(way) * d, z: b.z + Math.cos(way) * d });
        // Trees, rocks, walls and water stop it.
        let end: number = START;
        while (end < away && adventure.land.isFree(on(end + 0.2).x, on(end + 0.2).z, 0.12)) end += 0.2;
        const ball = { id: fight.nextBall++, ...on(START), way, left: end - START }, to = on(end);
        fight.balls.push(ball);
        tell(adventure, { t: 'ball', id: ball.id, x: round(ball.x), z: round(ball.z), way: round(way), to: [round(to.x), round(to.z)] });
      }
    } else {
      const smash = b.act === 'smash', from = smash ? b.aim : b;
      tell(adventure, { t: 'land', act: ACTS.indexOf(b.act), x: round(from.x), z: round(from.z) });
      for (const p of people) if (smash ? far(p, b.aim) < TOAD.smash.radius : far(p, b) < TOAD.slash.radius && gap(wayTo(b, p), b.facing) < TOAD.slash.arc) hurt(adventure, fight, p, move.hearts, b, 1.4);
    }
  }
  if (now >= move.lasts) done();
}

function fly(adventure: Adventure, fight: Fight) {
  const most = (TOAD.fire.speed * STEP_MS) / 1000, people = [...adventure.players.values()];
  fight.balls = fight.balls.filter(ball => {
    const long = Math.min(most, ball.left);
    ball.x += Math.sin(ball.way) * long; ball.z += Math.cos(ball.way) * long; ball.left -= long;
    const hit = people.filter(p => far(p, ball) < TOAD.fire.radius).sort((p, q) => far(p, ball) - far(q, ball))[0];
    if (!hit && ball.left > 0.001) return true;
    tell(adventure, { t: 'burst', id: ball.id, x: round(ball.x), z: round(ball.z), hit: hit?.id ?? 0 });
    fight.burns.push({ id: ball.id, x: ball.x, z: ball.z, left: steps(TOAD.burn.lasts) });
    // A direct hit throws you clear of the fire it leaves.
    if (hit) hurt(adventure, fight, hit, TOAD.fire.hearts, { x: ball.x - Math.sin(ball.way), z: ball.z - Math.cos(ball.way) }, 1.6);
    for (const p of people) if (p !== hit && far(p, ball) < TOAD.fire.blast) hurt(adventure, fight, p, 1, ball, 0.8);
    return false;
  });
}

function burn(adventure: Adventure, fight: Fight) {
  fight.burns = fight.burns.filter(b => --b.left > 0);
  for (const p of adventure.players.values()) {
    const fire = fight.burns.find(b => far(p, b) < TOAD.burn.radius);
    if (fire) hurt(adventure, fight, p, TOAD.burn.hearts, fire, 0);
  }
}

/** For combat.ts to call when a blow lands on it. Returns false if it can't be hurt now. */
export function hitToad(adventure: Adventure, player: Player, damage: number): boolean {
  const fight = fightOf(adventure), b = fight.boss;
  if (!b || b.act === 'beaten') return false;
  b.health = Math.max(0, b.health - damage * (b.act === 'dizzy' ? 2 : 1));
  b.hitBy.add(player.id);
  tell(adventure, { t: 'hit', x: round(b.x), z: round(b.z), big: b.act === 'dizzy' });
  if (b.health === 0) {
    begin(b, 'beaten');
    fight.balls = []; fight.burns = [];
    tell(adventure, { t: 'out' });
    tell(adventure, { t: 'beaten', x: round(b.x), z: round(b.z) });
    // Everyone who hit it gets a spark of their own.
    for (const p of adventure.players.values()) if (b.hitBy.has(p.id)) { adventure.give(p, { spark: 1 }); adventure.say(p, 'You beat the Wartlock! It dropped a spark.'); }
  } else if (b.act !== 'dizzy' && b.health <= TOAD.health * (1 - (b.slips + 1) / 3)) { b.slips++; begin(b, 'dizzy'); }
  share(adventure, b);
  return true;
}

/** STAND-IN for swinging. */
function swing(adventure: Adventure, fight: Fight, player: Player, way: number) {
  const f = fighterOf(fight, player), b = fight.boss;
  if (f.rest > 0) return;
  f.rest = steps(SWING.rest);
  tell(adventure, { t: 'swing', player: player.id, way: round(way) });
  if (b && far(player, b) < SWING.reach && (far(player, b) < 0.9 || gap(wayTo(player, b), way) < SWING.arc)) hitToad(adventure, player, adventure.bag(player).thorn_sword ? SWING.sword : SWING.fists);
}

export const toad: Feature = {
  joined(adventure, player) {
    const { boss, burns } = fightOf(adventure);
    if (boss) share(adventure, boss, player);
    for (const b of burns) tell(adventure, { t: 'burn', id: b.id, x: round(b.x), z: round(b.z), left: round((b.left * STEP_MS) / 1000) }, player);
  },
  left(adventure, player) { fightOf(adventure).fighters.delete(player.id); },
  step(adventure) {
    const fight = fightOf(adventure), b = fight.boss;
    for (const [id, f] of fight.fighters) {
      if (f.safe > 0) f.safe--;
      if (f.rest > 0) f.rest--;
      if (f.hearts < HEARTS && (f.heal > 0 ? --f.heal : 0) === 0) {
        const player = adventure.players.get(id);
        f.hearts++; f.heal = steps(1.5);
        if (player) tell(adventure, { t: 'hearts', hearts: f.hearts, full: HEARTS, ouch: false }, player);
      }
    }
    if (fight.burns.length) burn(adventure, fight);
    if (fight.balls.length) fly(adventure, fight);
    if (!b) return;
    b.age++; b.step++;
    const before = b.act;
    act(adventure, fight, b);
    if (!fight.boss) return;
    // Nobody can stand inside it.
    if (b.act !== 'beaten') for (const p of adventure.players.values()) if (far(p, b) < 0.75) { const way = far(p, b) > 0.05 ? wayTo(b, p) : b.facing; adventure.moveTo(p, b.x + Math.sin(way) * 1.1, b.z + Math.cos(way) * 1.1); }
    if (b.act !== before || b.step % 2 === 0) share(adventure, b);
  },
  /** `{ swing: way }` in radians, and `{ wake: true }` to try the fight where you are. The Hollow will wake it by itself. */
  ask(adventure, player, { swing: way, wake }) {
    if (typeof way === 'number' && Number.isFinite(way)) swing(adventure, fightOf(adventure), player, way);
    if (wake === true) wakeToad(adventure, player);
  },
};
