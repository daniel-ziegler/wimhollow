// Fighting, health and drops. The server decides every hit. How imps behave is in imps.ts.
import type { Adventure } from '../adventure';
import { PULL, STEP_MS, WALK_SPEED } from '../config';
import { placesIn } from '../hollow';
import type { Worn } from '../items';
import type { WorldMap } from '../map';
import type { Player } from '../world';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { FIRST_HEALTH, nextHealth } from './health';
import { IMP_STATES, Imps, wrap, type Imp, type ImpOrders } from './imps';
import { IMP_KIND_IDS, IMP_KINDS, kindOf, type ImpKind } from './kinds';

export interface Weapon {
  /** From the middle of the person to the end of the weapon, in tiles. */
  reach: number;
  /** How far to each side of the aim it hits, in radians. */
  arc: number;
  /** The most enemies one hit can touch. */
  most: number;
  /** How many more hearts it gives while you have it. */
  hearts: number;
  /** An attack pulls you toward an enemy whose edge is at most this far away, in tiles. */
  from: number;
  /** The combo, one after another. time: until the next can begin. contact: when it lands. stagger: how far it brings a foe with a stagger bar toward falling. Imps have none. push: about 6.5 for each tile.
   * reach: instead of the weapon's own. charges: the hit is decided when it lands and not when it begins, because so much can happen before.
   * pull: how far it pulls you toward the enemy you aim at, in tiles, or less when you are close. */
  moves: readonly { time: number; contact: number; damage: number; stagger: number; push: number; pull: number; reach?: number; charges?: boolean }[];
}
/** Every number about hitting. A foe with armor takes that much off each hit. */
export const WEAPONS = {
  fists: { reach: 1, arc: 1.35, most: 1, hearts: 0, from: 1.8, moves: [
    { time: 310, contact: 95, damage: 2, stagger: 1, push: 0.9, pull: 0.2 },
    { time: 310, contact: 95, damage: 2, stagger: 1, push: 0.9, pull: 0.2 },
    { time: 460, contact: 135, damage: 2, stagger: 1, push: 2, pull: 0.3 },
  ] },
  thorn_sword: { reach: 1.4, arc: 1.75, most: 8, hearts: 1, from: 3, moves: [
    { time: 270, contact: 160, damage: 6, stagger: 5, push: 1.6, pull: 0.6 },
    { time: 240, contact: 130, damage: 6, stagger: 5, push: 1.7, pull: 0.6 },
    { time: 870, contact: 480, damage: 12, stagger: 20, push: 5.25, pull: 1.1, reach: 1.75, charges: true },
  ] },
} as const satisfies Record<string, Weapon>;
export type WeaponName = keyof typeof WEAPONS;
/** What someone fights with. */
export const weaponOf = ({ weapon }: Worn): WeaponName => (weapon === 'thorn_sword' ? weapon : 'fists');

export const HERO = {
  health: FIRST_HEALTH,
  /** After being hurt, nothing can hurt you again for `safe`. */
  safe: 300, knock: 0.6,
  /** Out of a fight for `rest`, you get `heals` of your greatest health back every `heal`. */
  rest: 6000, heal: 1000, heals: 0.02,
  down: 2200, safeAwake: 2500,
  /** The combo goes on if the next press comes this soon after the last could end. */
  chain: 350,
} as const;
/** Enemies in the forest: when a beaten one comes back, and how far they grow from each other and from trees that would hide them. */
const BACK = 60_000, APART = 5, FROM_TREES = 3.6;
const TUFT = { chance: 0.2, certain: 5 };
/** A punch may be judged by what someone saw this long ago. More would let a changed browser hit the past. */
const LATE = 600, SLACK = 0.35;
/** The sliders in dev mode can make attacks pull this many times as far. */
export const MOST_PULL = 2;
/** A bite is decided this many steps after it touches you, so that a dodge you made in time on your screen counts. */
const MERCY = 3;
const STRIDE = WALK_SPEED * STEP_MS / 1000;
const SEE = 30, SHARE_EVERY = 2;

interface Hero {
  health: number; most: number; safeUntil: number; downUntil: number; healAt: number;
  /** The combo: which move was last, when the next may start and when the last one started. */
  move: number; free: number;
  /** Which way they last punched, and where. They look there until they walk on, or with a mouse until the blow is over. */
  look: { dir: number; x: number; z: number } | null;
  /** How many dashes were seen. A new one cuts a punch short. */
  dashes: number;
  bites: { steps: number; x: number; z: number; dir: number; by: ImpKind }[];
  /** Whether the last news about imps had none in it. */
  alone: boolean;
  /** What everyone was last told this person fights with. */
  weapon: WeaponName;
  /** A blow on its way that is decided when it lands. */
  blow: { at: number; dir: number; seen: number; weapon: Weapon; move: Weapon['moves'][number] } | null;
}

/** Something that isn't an imp but can be punched, such as a boss. Its place is read again at every punch. */
export interface Foe { readonly x: number; readonly z: number; readonly radius: number; hit(player: Player, damage: number, dir: number, stagger: number, /** With something thrown. */ far?: boolean): void }

interface Blow { damage: number; stagger: number; push: number }
/** An explosion. `damage` is for what it hit first, and `near` for whatever else is within `blast` tiles. */
export interface Blast extends Blow { near: number; blast: number }
interface Target { who: Imp | Foe; x: number; z: number; radius: number; hit(dir: number, blow: Blow): void }
/** The wild ones of one kind in the forest or in the Hollow. `due`: when each missing one may come back. */
interface Band { readonly kind: ImpKind; readonly inHollow: boolean; readonly wild: number; readonly more: number; readonly fromPeople: number; readonly nearest?: number; readonly farthest?: number; readonly due: number[] }
/** Wild ones in the Hollow grow this far from the boss's ground and from the chest there. */
const FROM_BOSS = 10, FROM_CHEST = 6;
const inHollow = new WeakMap<WorldMap, { x: number; z: number }[]>();
/** The middle of every tile well inside the Mushroom Hollow, read from the land, so it doesn't matter where that is. Empty on land without one. */
export function hollowTiles(map: WorldMap): readonly { x: number; z: number }[] {
  let tiles = inHollow.get(map);
  if (!tiles) {
    inHollow.set(map, tiles = []);
    const { hollow, hollowAt } = map.wild ?? {}, { keyChest } = map, boss = hollowAt && placesIn(hollowAt).boss;
    const near = (at: { x: number; z: number } | undefined, x: number, z: number, gap: number) => at && Math.hypot(at.x - x, at.z - z) < gap;
    if (hollow) for (let z = 0.5; z < map.size; z++) for (let x = 0.5; x < map.size; x++) if (hollow(x, z) >= 1 && !near(boss, x, z, FROM_BOSS) && !near(keyChest, x, z, FROM_CHEST)) tiles.push({ x, z });
  }
  return tiles;
}

class Fight {
  readonly imps: Imps;
  readonly foes = new Set<Foe>();
  private readonly heroes = new Map<string, Hero>();
  private steps = 0;
  private readonly bands: Band[] = IMP_KIND_IDS.flatMap(kind => {
    const { forest, hollow } = kindOf({ kind });
    return [...(forest ? [{ ...forest, kind, inHollow: false, due: [] }] : []), ...(hollow ? [{ ...hollow, kind, inHollow: true, due: [] }] : [])];
  });
  /** Places are far from people only once someone is here, so the first imps wait for the first step. */
  private started = false;

  constructor(private readonly adventure: Adventure) {
    this.imps = new Imps(adventure, p => this.canFight(p), (p, imp) => { this.hero(p).bites.push({ steps: MERCY, x: p.x, z: p.z, dir: imp.dir, by: imp.kind }); },
      (p, damage, dir, push = HERO.knock) => this.hurt(p, damage, dir, push),
      p => { const { look, free } = this.hero(p); return look && (p.face === null ? Math.hypot(p.x - look.x, p.z - look.z) < 0.1 : adventure.now < free) ? look.dir : p.facing; },
      (by, imp, angle, hit) => this.hit(by, imp, angle, hit));
  }

  /** By name, so that leaving and coming back doesn't heal you. */
  hero(player: Player): Hero {
    const key = this.adventure.key(player);
    let hero = this.heroes.get(key);
    if (!hero) this.heroes.set(key, hero = { health: this.most(player), most: this.most(player), safeUntil: 0, downUntil: 0, healAt: 0, move: -1, free: 0, dashes: player.dashes, bites: [], alone: false, weapon: 'fists', blow: null, look: null });
    return hero;
  }
  /** The most health someone has of their own. It is saved. */
  private own(player: Player): number { return Number(this.adventure.recall(`combat:health:${this.adventure.key(player)}`) ?? HERO.health); }
  /** With what their weapon adds. */
  private most(player: Player): number {
    return nextHealth(this.own(player), WEAPONS[weaponOf(wornBy(this.adventure, player))].hearts);
  }
  /** Sees whether their greatest health has changed. A new heart is full, and one that goes takes only what no longer fits. */
  private measure(player: Player) {
    const hero = this.hero(player), most = this.most(player);
    if (most === hero.most) return;
    if (!hero.downUntil) hero.health = Math.min(most, hero.health + Math.max(0, most - hero.most));
    hero.most = most;
    this.tell(player);
  }
  /** That many more hearts, or better ones, which are full. Fewer than 0 takes them away. */
  grow(player: Player, hearts: number) {
    const { adventure } = this;
    adventure.remember(`combat:health:${adventure.key(player)}`, nextHealth(this.own(player), hearts));
    this.measure(player);
  }
  /** Shows someone their own health. */
  private tell(player: Player) { const hero = this.hero(player); this.adventure.news('combat', { health: hero.health, most: hero.most, down: hero.downUntil > 0 }, player); }
  canFight(p: Player) { const h = this.hero(p); return !h.downUntil && h.safeUntil <= this.adventure.now + HERO.safe; }

  joined(player: Player) {
    const hero = this.hero(player);
    hero.alone = false; hero.bites = []; hero.weapon = 'fists'; hero.blow = null;
    for (const other of this.adventure.players.values()) if (other !== player && this.hero(other).weapon !== 'fists') this.adventure.news('combat', { armed: other.id, weapon: this.hero(other).weapon }, player);
    this.tell(player);
  }

  step() {
    const { adventure } = this;
    this.steps++;
    this.imps.look();
    for (const band of this.bands) this.fill(band);
    this.started = true;
    this.imps.step();
    for (const player of adventure.players.values()) this.look(player);
    if (this.steps % SHARE_EVERY === 0) this.share();
  }

  private look(player: Player) {
    const { adventure } = this, { now } = adventure, hero = this.hero(player), weapon = weaponOf(wornBy(adventure, player));
    if (weapon !== hero.weapon) { hero.weapon = weapon; adventure.news('combat', { armed: player.id, weapon }); }
    this.measure(player);
    if (hero.look && now < hero.free) { hero.look.x = player.x; hero.look.z = player.z; }
    if (hero.downUntil) {
      hero.blow = null;
      if (now < hero.downUntil) return;
      const { spawn } = adventure.land.map;
      hero.downUntil = 0; hero.health = hero.most; hero.safeUntil = now + HERO.safeAwake; hero.bites = [];
      adventure.moveTo(player, spawn.x, spawn.z);
      adventure.news('combat', { woke: player.id, health: hero.health });
      return;
    }
    if (player.dodge) hero.bites = [];
    if (player.dashes !== hero.dashes) { hero.dashes = player.dashes; hero.move = -1; hero.free = Math.min(hero.free, now); hero.blow = null; }
    const { blow } = hero;
    if (blow && now >= blow.at) { hero.blow = null; this.strike(player, blow.dir, blow.seen + now - blow.at, blow.weapon, blow.move); }
    for (const bite of hero.bites) if (--bite.steps <= 0) this.bite(player, hero, bite);
    hero.bites = hero.bites.filter(b => b.steps > 0);
    if (now >= hero.healAt && hero.health < hero.most) {
      hero.health = Math.min(hero.most, hero.health + Math.ceil(hero.most * HERO.heals)); hero.healAt = now + HERO.heal;
      this.tell(player);
    }
  }

  private bite(player: Player, hero: Hero, bite: Hero['bites'][number]) {
    const own = IMP_KINDS[bite.by];
    if (hero.safeUntil <= this.adventure.now && Math.hypot(player.x - bite.x, player.z - bite.z) <= own.bite) this.hurt(player, own.damage, bite.dir, HERO.knock);
  }

  /** Returns whether it hurt: not while knocked out, in a dash, or just after being hurt. */
  hurt(player: Player, damage: number, dir: number, push: number): boolean {
    const { adventure } = this, { now } = adventure, hero = this.hero(player);
    if (hero.downUntil || player.dodge || now < hero.safeUntil) return false;
    hero.health = Math.max(0, hero.health - damage); hero.safeUntil = now + HERO.safe; hero.healAt = now + HERO.rest;
    if (!hero.health) hero.downUntil = now + HERO.down;
    else {
      const body = { x: player.x, z: player.z, facing: 0 }, parts = Math.ceil(push / STRIDE);
      for (let i = 0; i < parts; i++) adventure.land.walk(body, { dx: Math.sin(dir) * push / parts / STRIDE, dz: Math.cos(dir) * push / parts / STRIDE });
      adventure.moveTo(player, body.x, body.z);
    }
    adventure.news('combat', { bit: player.id, health: hero.health, dir: tidy(dir) });
    return true;
  }

  /** Takes health without a blow, like poison: it pushes nobody, stops no swing, and being hurt a moment ago is no help. */
  drain(player: Player, damage: number) {
    const { adventure } = this, { now } = adventure, hero = this.hero(player);
    if (hero.downUntil) return;
    hero.health = Math.max(0, hero.health - damage); hero.healAt = now + HERO.rest;
    if (!hero.health) hero.downUntil = now + HERO.down;
    adventure.news('combat', { drained: player.id, health: hero.health });
  }

  /** Nothing hurts them for so many milliseconds, and enemies leave them alone. */
  keepSafe(player: Player, ms: number) { const hero = this.hero(player); hero.safeUntil = Math.max(hero.safeUntil, this.adventure.now + ms); }
  /** They can't hit anyone until they are up again, and nothing can hurt them until `calm` later. */
  layDown(player: Player, sleep: number, calm: number) {
    const { now } = this.adventure, hero = this.hero(player);
    hero.free = now + sleep; hero.safeUntil = now + sleep + calm; hero.move = -1; hero.blow = null; hero.bites = [];
  }

  /** pull: how far their browser pulls them with it, along x and z. Those steps are still on their way. */
  punch(player: Player, dir: number, seen: number, pull: readonly [number, number] = [0, 0]) {
    const { adventure } = this, { now } = adventure, hero = this.hero(player), name = weaponOf(wornBy(adventure, player)), weapon: Weapon = WEAPONS[name];
    // Presses can arrive unevenly, so one may come a little early.
    if (hero.downUntil || now < hero.free - 120) return;
    hero.move = now <= hero.free + HERO.chain ? (hero.move + 1) % weapon.moves.length : 0;
    const move = weapon.moves[hero.move]!;
    hero.free = Math.max(now, hero.free) + move.time;
    hero.look = { dir, x: player.x, z: player.z };
    hero.healAt = Math.max(hero.healAt, now + HERO.rest);
    adventure.news('combat', { swing: player.id, dir: tidy(dir), move: hero.move, weapon: name });
    if (move.charges) hero.blow = { at: now + move.contact, dir, seen: seen + move.contact, weapon, move };
    else {
      const from = { x: player.x, z: player.z, facing: 0 };
      if (Math.hypot(...pull) <= Math.min(PULL.step * 3, move.pull * MOST_PULL)) adventure.land.walk(from, { dx: 0, dz: 0, pull });
      this.strike(player, dir, seen, weapon, move, from);
    }
  }

  /** Hits whatever is in reach. seen: the moment that the player saw as they did it. */
  private strike(player: Player, dir: number, seen: number, weapon: Weapon, move: Weapon['moves'][number], from: { x: number; z: number } = player) {
    const { adventure } = this, { now } = adventure, long = move.reach ?? weapon.reach;
    const when = Math.min(now, Math.max(now - LATE, seen));
    const reached = (at: { x: number; z: number }, radius: number, hit: () => void, wide = 0) => {
      const dx = at.x - from.x, dz = at.z - from.z, gap = Math.hypot(dx, dz) - radius;
      return gap <= long + SLACK && (Math.abs(wrap(Math.atan2(dx, dz) - dir)) <= weapon.arc + wide || gap < 0.14) ? [{ gap, hit }] : [];
    };
    [
      ...[...this.imps.all.values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout').flatMap(imp => reached(Imps.at(imp, when), kindOf(imp).target, () => this.hit(player, imp, dir, move))),
      ...[...this.foes].flatMap(foe => reached(foe, foe.radius, () => foe.hit(player, move.damage, dir, move.stagger), breadth(player, foe))),
    ].sort((a, b) => a.gap - b.gap).slice(0, weapon.most).forEach(o => o.hit());
  }

  /** Everything that can be hit, where it is now. */
  private targets(player: Player): Target[] {
    return [
      ...[...this.imps.all.values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout').map(imp => ({ who: imp, x: imp.x, z: imp.z, radius: kindOf(imp).target, hit: (dir: number, blow: Blow) => this.hit(player, imp, dir, blow, true) })),
      ...[...this.foes].map(foe => ({ who: foe, x: foe.x, z: foe.z, radius: foe.radius, hit: (dir: number, blow: Blow) => foe.hit(player, blow.damage, dir, blow.stagger, true) })),
    ];
  }
  /** The closest enemy that something this wide touches here. */
  touched(at: { x: number; z: number }, radius: number): Imp | Foe | null {
    const all = [...this.imps.all.values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout').map(imp => ({ who: imp as Imp | Foe, gap: Math.hypot(imp.x - at.x, imp.z - at.z) - kindOf(imp).target }));
    for (const foe of this.foes) all.push({ who: foe, gap: Math.hypot(foe.x - at.x, foe.z - at.z) - foe.radius });
    return all.filter(o => o.gap < radius).sort((a, b) => a.gap - b.gap)[0]?.who ?? null;
  }
  blast(player: Player, at: { x: number; z: number }, way: number, first: Imp | Foe | null, { damage, near, blast, stagger, push }: Blast) {
    for (const o of this.targets(player)) {
      if (o.who === first) o.hit(way, { damage, stagger, push });
      else if (Math.hypot(o.x - at.x, o.z - at.z) - o.radius < blast) o.hit(Math.atan2(o.x - at.x, o.z - at.z), { damage: near, stagger: stagger / 2, push });
    }
    this.hero(player).healAt = Math.max(this.hero(player).healAt, this.adventure.now + HERO.rest);
  }

  /** far: with something thrown and not with what they hold. */
  private hit(player: Player, imp: Imp, dir: number, move: Pick<Blow, 'damage' | 'push'>, far = false) {
    const { adventure } = this;
    imp.hitBy.add(adventure.key(player));
    imp.target = player.id;
    this.imps.strike(imp, dir, move);
    adventure.news('combat', { hit: imp.id, by: player.id, hp: imp.hp, dir: tidy(dir), ...(far && { far }) });
    if (imp.hp > 0) return;
    // One in parts is beaten with its last part.
    const band = this.bands.find(b => b === imp.troupe.band);
    if (band && !this.imps.kin(imp).length) band.due.push(adventure.now + BACK);
    for (const p of adventure.players.values()) if (imp.hitBy.has(adventure.key(p))) this.reward(p, imp);
    imp.orders?.died?.(imp);
  }

  /** Each person who hit it has their own luck, and the fifth without a tuft always has one. */
  private reward(player: Player, imp: Imp) {
    if (!kindOf(imp).tufts) return;
    const { adventure } = this, note = `combat:dry:${adventure.key(player)}`, dry = Number(adventure.recall(note) ?? 0) + 1;
    const lucky = dry >= TUFT.certain || adventure.random() < TUFT.chance;
    adventure.remember(note, lucky ? 0 : dry);
    if (!lucky) return;
    adventure.give(player, { thistle_tuft: 1 });
    adventure.news('combat', { tuft: player.id, x: tidy(imp.x), z: tidy(imp.z) });
    adventure.say(player, 'You got a thistle tuft!');
  }

  /** Any spot in its part of the land, good or not. */
  private somewhere({ inHollow, nearest = 0, farthest = 0 }: Band) {
    const { adventure } = this, { map } = adventure.land, random = () => adventure.random();
    if (inHollow) { const tiles = hollowTiles(map); return tiles[Math.floor(random() * tiles.length)]!; }
    const angle = random() * Math.PI * 2, r = nearest + random() * (farthest - nearest);
    return { x: map.spawn.x + Math.sin(angle) * r, z: map.spawn.z + Math.cos(angle) * r };
  }
  private fill(band: Band) {
    const { adventure } = this, { now, land } = adventure, { kind, due, wild, more, fromPeople } = band;
    if (band.inHollow && !hollowTiles(land.map).length) return;
    const alive = [...this.imps.all.values()].filter(imp => imp.troupe.band && imp.state !== 'dead');
    const have = new Set(alive.filter(imp => imp.troupe.band === band).map(imp => imp.troupe)).size, most = wild + Math.floor(more * Math.max(0, adventure.players.size - 1));
    if (!this.started) for (let i = 0; i < wild; i++) due.push(now);
    while (have + due.length < most) due.push(now + 5000);
    const ready = due.findIndex(at => at <= now);
    if (ready < 0) return;
    if (have >= most) { due.splice(ready, 1); return; }
    const { x, z } = this.somewhere(band);
    const near = (list: Iterable<{ x: number; z: number }>, gap: number) => [...list].some(o => Math.hypot(o.x - x, o.z - z) < gap);
    if (near(adventure.players.values(), fromPeople) || near(alive, APART) || this.imps.atGarden({ x, z })) return;
    // In a clearing. The camera looks from the south, so trees there would hide the fight.
    if (land.map.scenery.some(s => (s.kind === 'oak' || s.kind === 'hollowtree') && !land.felled.has(s.id) && Math.hypot(s.x - x, s.z - z - 1.8) < FROM_TREES)) return;
    const imp = this.imps.spawn(x, z, null, kind);
    if (imp) { imp.troupe.band = band; due.splice(ready, 1); }
  }

  /** Tells each person about the imps they could see. */
  private share() {
    const { adventure } = this, { now } = adventure;
    for (const player of adventure.players.values()) {
      const near = [...this.imps.all.values()].filter(i => Math.hypot(i.x - player.x, i.z - player.z) < SEE), hero = this.hero(player);
      if (!near.length && hero.alone) continue;
      hero.alone = !near.length;
      adventure.news('combat', { at: now, imps: near.map(i => [i.id, tidy(i.x), tidy(i.z), tidy(i.facing), IMP_STATES.indexOf(i.state), now - i.since, i.hp, i.mad || (i.kind === 'cub' && i.memory.angry) ? 1 : 0, IMP_KIND_IDS.indexOf(i.kind), i.form]) }, player);
    }
  }
}
/** A big foe is hit at its edge too, and not only when the aim is near its middle: how far to each side it reaches, in radians. */
const breadth = (from: { x: number; z: number }, foe: Foe) => Math.asin(Math.min(1, foe.radius / Math.max(0.01, Math.hypot(foe.x - from.x, foe.z - from.z))));
const tidy = (n: number) => Math.round(n * 100) / 100;

// One server can run several worlds, so each has a fight of its own.
const fights = new WeakMap<Adventure, Fight>();
function fightIn(adventure: Adventure): Fight {
  let fight = fights.get(adventure);
  if (!fight) fights.set(adventure, fight = new Fight(adventure));
  return fight;
}

/** Puts an enemy of any kind in the world, or returns null if there is no room there. With orders it goes for a goal, see ImpOrders. */
export const spawnFoe = (adventure: Adventure, kind: ImpKind, x: number, z: number, orders: ImpOrders | null = null) => fightIn(adventure).imps.spawn(x, z, orders, kind);
export const spawnImp = (adventure: Adventure, x: number, z: number, orders: ImpOrders | null = null) => spawnFoe(adventure, 'imp', x, z, orders);
/** Takes an enemy away without a drop. */
export const removeImp = (adventure: Adventure, imp: Imp) => { fightIn(adventure).imps.all.delete(imp.id); };
/** Takes health from someone and pushes them `push` tiles towards `dir`. Returns false if they are safe just now. */
export const hurtPlayer = (adventure: Adventure, player: Player, damage: number, dir: number, push: number = HERO.knock) => fightIn(adventure).hurt(player, damage, dir, push);
/** Takes health bit by bit, like poison. */
export const drainPlayer = (adventure: Adventure, player: Player, damage: number) => { fightIn(adventure).drain(player, damage); };
/** Not while someone is knocked out, or has only just woken up. */
export const canBeHurt = (adventure: Adventure, player: Player): boolean => fightIn(adventure).canFight(player) && !player.dodge;
/** Keeps someone from harm for so many milliseconds from now, such as while a screen covers the world. */
export const keepSafe = (adventure: Adventure, player: Player, ms: number) => { fightIn(adventure).keepSafe(player, ms); };
/** Gives someone more hearts, or better ones once they have ten. Fewer than 0 takes them away, down to the first five. */
export const growHealth = (adventure: Adventure, player: Player, hearts = 1) => { fightIn(adventure).grow(player, hearts); };
/** Whether someone is knocked out, so that enemies leave them alone. */
export const isDown = (adventure: Adventure, player: Player): boolean => fightIn(adventure).hero(player).downUntil > 0;
/** Someone falls asleep on the ground, and enemies leave them alone. */
export const layDown = (adventure: Adventure, player: Player, sleep: number, calm: number) => { fightIn(adventure).layDown(player, sleep, calm); };
/** Lets punches reach something else. Call removeFoe() when it is gone. */
export const addFoe = (adventure: Adventure, foe: Foe) => { fightIn(adventure).foes.add(foe); };
export const removeFoe = (adventure: Adventure, foe: Foe) => { fightIn(adventure).foes.delete(foe); };

/** The closest enemy that something this wide touches here, for whatever flies. */
export const touched = (adventure: Adventure, at: { x: number; z: number }, radius: number) => fightIn(adventure).touched(at, radius);
/** An explosion that someone made. It never hurts people. first: what it hit, from touched(). */
export const blast = (adventure: Adventure, player: Player, at: { x: number; z: number }, way: number, first: ReturnType<typeof touched>, power: Blast) => { fightIn(adventure).blast(player, at, way, first, power); };

export const combat: Feature = {
  step(adventure) { fightIn(adventure).step(); },
  joined(adventure, player) { fightIn(adventure).joined(player); },
  ask(adventure, player, { punch, seen, pull }) {
    if (typeof punch !== 'number' || !Number.isFinite(punch) || typeof seen !== 'number' || !Number.isFinite(seen)) return;
    const far = Array.isArray(pull) && pull.length === 2 && pull.every(n => typeof n === 'number' && Number.isFinite(n)) ? [pull[0] as number, pull[1] as number] as const : undefined;
    fightIn(adventure).punch(player, wrap(punch), seen, far);
  },
};
