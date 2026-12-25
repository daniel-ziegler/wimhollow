// A newly built wall brings imps a minute later, until they are beaten once. Walls that stood before are left out of that. They come in three waves, for the group's plants, chests and buildings.
// They chop plants back, which grow again, and carry off what is in the chests. Beat a thief and it drops what it took.
//
// For the key (chest.ts): `adventure.recall(DEFENDED)` is `{ x, z }`, where the last imp fell, once all waves are beaten.
// It is saved, so look at it in `step` and nothing is missed over a restart.
//
// For building.ts and plants.ts: this file decides when an imp breaks something, and removes it or calls chopPlant. What
// imps come for is the list STUFF in waves-paths.ts. Damage isn't saved and is forgotten after each wave.
import type { Adventure, Note } from '../adventure';
import { STEP_MS } from '../config';
import { isItemId, ITEMS, listItems, type ItemId } from '../items';
import { solidRadius, type Thing } from '../things';
import { removeImp, spawnImp } from './combat';
import type { Feature } from './feature';
import type { Imp, ImpOrders } from './imps';
import { chopPlant } from './plants';
import { contents, drop, putIn, takeOut } from './storage';
import { hitsLeft, Paths, straight, stuffAround, type Spot } from './waves-paths';

export const DEFENDED = 'waves:defended';
/** Walls with a number up to this one bring no imps: they are from before there were raids, or from before the last defeat. */
const OLD = 'waves:old';
/** What thieves carry right now, so that a restart loses nothing. */
const STOLEN = 'waves:stolen';
/** Someone in a raid, of any kind. */
interface Body { readonly id: number; readonly x: number; readonly z: number }
/**
 * The kinds of enemies that take part. For another one, add a line here and say in WAVES how many come. It has to follow
 * ImpOrders: walk to `goal`, call `bite` when it hits that, and `died` when people beat it. Give each a different id.
 */
const RAIDERS = {
  imp: {
    one: 'imp', many: 'imps', spawn: spawnImp,
    remove: (adventure: Adventure, body: Body) => removeImp(adventure, body as Imp),
    /** It has made up its mind, so it gets no new goal. */
    busy: (body: Body) => ['wind', 'pounce'].includes((body as Imp).state),
  },
} as const satisfies Record<string, {
  one: string; many: string; spawn(adventure: Adventure, x: number, z: number, orders: ImpOrders): Body | null;
  remove(adventure: Adventure, body: Body): void; busy(body: Body): boolean;
}>;
export type RaiderKind = keyof typeof RAIDERS;
export type Count = { readonly [K in RaiderKind]?: number };
const KINDS = Object.keys(RAIDERS) as RaiderKind[];
/** Like "3 imps". */
export const countOf = (count: Count) => KINDS.flatMap(k => (count[k] ? [`${count[k]} ${RAIDERS[k][count[k] === 1 ? 'one' : 'many']}`] : [])).join(' and ');
/** Who comes in each wave for one player, and how many more imps in each for everyone else who is near. They never get tougher. */
export const WAVES: readonly Count[] = [{ imp: 3 }, { imp: 4 }, { imp: 5 }];
export const EACH_MORE = 1;
/** Who is this close to the first wall counts, in tiles. */
const NEAR = 30;
const seconds = (n: number) => Math.round((n * 1000) / STEP_MS);
/** From the first wall to the first wave, and between waves. */
const FIRST_WAIT = seconds(60), WAIT = seconds(8);
/** They appear this far from the nearest plant or building. */
const NEAREST = 7.5, FARTHEST = 11;
/** A thief that gets this far from everything is gone. */
const ESCAPE = [12, 16] as const;
/** How far from it an imp starts to pounce at something. */
const POUNCE = 1.6;

/** What the browser hears, next to what combat.ts tells about each imp. `whole`: how much of the base stands, 0 to 1. */
export type WaveNews =
  | { t: 'attack'; wave: number; waves: number; whole: number; left: Count; seconds: number }
  /** `leaf`: it was a plant. */
  | { t: 'thud'; x: number; z: number; broke: boolean; leaf: boolean }
  /** What an imp carries now. The imp's id is the one that combat.ts uses. */
  | { t: 'loot'; imp: number; item: ItemId }
  /** `off`: everything was taken down before they came. `left`: where the imps were that go away now. */
  | { t: 'over'; how: 'won' | 'lost' | 'off'; left: [x: number, z: number][] };

/** An imp of a wave. Its goal moves along the way, because combat.ts walks straight at it. */
interface Raider { kind: RaiderKind; orders: ImpOrders; breaks: Thing | null; loot: Loot | null }
/** x and z are where the chest stands. */
interface Loot { item: ItemId; count: number; chest: number; x: number; z: number }

interface Attack {
  /** Where the first wall was built. */
  home: Spot;
  raiders: Map<Body, Raider>;
  wave: number;
  /** How many players the next wave is made for. */
  players: number;
  /** Steps until the wave comes. 0 while it is here. */
  wait: number;
  damage: Map<number, number>;
  /** The hits that the base could take when the wave came. */
  full: number;
  stuff: Thing[];
  paths: Paths;
  /** Where thieves run to, and their way there once one needs it. */
  exits: Spot[];
  away: Paths | null;
  /** The ways to people that imps are after, by the tile where they stand. Only the last few. */
  chases: Map<string, Paths>;
  /** What the paths were made for. */
  seen: string;
  step: number;
}
/** Kept only while it runs. After a restart the minute starts again if a wall still stands. */
const attacks = new WeakMap<Adventure, Attack>();

/** The number of players to pretend there are, for trying it out alone. See features/testing.ts. */
const pretend = new WeakMap<Adventure, number>();
export const countAs = (adventure: Adventure, players: number) => { pretend.set(adventure, players); };
const crowd = (adventure: Adventure, home: Spot) =>
  Math.max(1, pretend.get(adventure) ?? [...adventure.players.values()].filter(p => Math.hypot(p.x - home.x, p.z - home.z) < NEAR).length);
const comes = ({ wave, players }: Attack): Count => ({ ...WAVES[wave]!, imp: (WAVES[wave]!.imp ?? 0) + EACH_MORE * (players - 1) });
const here = ({ raiders }: Attack): Count => { const count: { [K in RaiderKind]?: number } = {}; for (const { kind } of raiders.values()) count[kind] = (count[kind] ?? 0) + 1; return count; };

const tell = (adventure: Adventure, news: WaveNews, to?: Parameters<Adventure['news']>[2]) => adventure.news('waves', news as unknown as Note, to);
const round = (n: number) => Math.round(n * 100) / 100;
const strength = ({ stuff, damage }: Attack) => stuff.reduce((sum, t) => sum + hitsLeft(t) - (damage.get(t.id) ?? 0), 0);
const progress = (attack: Attack): WaveNews => {
  const { wave, wait, full } = attack;
  return { t: 'attack', wave: wave + 1, waves: WAVES.length, whole: wait ? 1 : round(Math.min(1, strength(attack) / full)), left: wait ? comes(attack) : here(attack), seconds: Math.ceil((wait * STEP_MS) / 1000) };
};
/** Changes when someone builds, opens a door or fells a tree, and when a plant or chest has something to lose again. */
const sight = (adventure: Adventure) => [...adventure.things.values()].filter(t => hitsLeft(t) > 0 || solidRadius(t) > 0).map(t => `${t.id}${solidRadius(t) > 0 ? 's' : ''}${hitsLeft(t) > 0 ? 'h' : ''}`).join() + `/${adventure.land.felled.size}`;

function begin(adventure: Adventure, { x, z }: Thing, wait = FIRST_WAIT) {
  const home = { x, z }, stuff = stuffAround(adventure.land, home);
  const attack: Attack = { home, raiders: new Map(), wave: 0, players: crowd(adventure, home), wait, damage: new Map(), full: 1, stuff, paths: new Paths(adventure.land, home, stuff), exits: [], away: null, chases: new Map(), seen: sight(adventure), step: 0 };
  attacks.set(adventure, attack);
  tell(adventure, progress(attack));
}

/** Starts the raid again around this wall, also when it was beaten before. Only for trying it out: see raid-try.ts. */
export function restart(adventure: Adventure, wall: Thing, inSeconds: number) {
  for (const [body, { kind }] of attacks.get(adventure)?.raiders ?? []) RAIDERS[kind].remove(adventure, body);
  adventure.remember(DEFENDED, null); adventure.remember(STOLEN, []);
  begin(adventure, wall, seconds(inSeconds));
}

/** The first wave comes from one side, the second from two and the third from three, so a group has to spread out. */
function arrive(adventure: Adventure, attack: Attack) {
  const { home, raiders, paths, wave } = attack;
  const all = paths.spots(NEAREST, FARTHEST), clear = all.filter(s => [...adventure.players.values()].every(p => Math.hypot(p.x - s.x, p.z - s.z) > 4));
  // Hemmed in by water or trees, they come from as far as there is a way.
  const far = (s: Spot) => Math.hypot(s.x - home.x, s.z - home.z) || 1;
  const spots = clear.length ? clear : all.length ? all : paths.spots(1, NEAREST).sort((a, b) => far(b) - far(a)).slice(0, 12);
  if (!spots.length) { attack.wait = WAIT; return; }
  const outside = paths.spots(...ESCAPE);
  attack.exits = outside.length ? outside : [...spots]; attack.away = null;
  const start = adventure.random() * Math.PI * 2, sides = wave + 1, count = comes(attack);
  for (const [i, kind] of KINDS.flatMap(k => Array<RaiderKind>(count[k] ?? 0).fill(k)).entries()) {
    const way = start + ((i % sides) / sides) * Math.PI * 2;
    const off = (s: Spot) => -((s.x - home.x) * Math.sin(way) + (s.z - home.z) * Math.cos(way)) / far(s);
    spots.sort((a, b) => off(a) - off(b));
    const spot = spots.length > 1 ? spots.splice(Math.floor(adventure.random() * Math.min(8, spots.length)), 1)[0]! : spots[0]!;
    const raider: Raider = { kind, orders: { goal: spot, reach: 0, bite: imp => bitten(adventure, attack, imp), around: (imp, who) => around(adventure, attack, imp, who), died: imp => gone(adventure, attack, imp, true) }, breaks: null, loot: null };
    const body = RAIDERS[kind].spawn(adventure, spot.x, spot.z, raider.orders);
    if (body) raiders.set(body, raider);
  }
  if (!raiders.size) { attack.wait = WAIT; return; }
  attack.damage.clear();
  attack.full = strength(attack);
}

const forgive = (adventure: Adventure) => adventure.remember(OLD, Math.max(0, ...adventure.things.keys()));

function finish(adventure: Adventure, attack: Attack, how: 'won' | 'lost' | 'off') {
  forgive(adventure);
  attacks.delete(adventure);
  for (const [imp, { loot }] of attack.raiders) if (loot) drop(adventure, imp.x, imp.z, loot.item, loot.count);
  if ([...attack.raiders.values()].some(r => r.loot)) adventure.remember(STOLEN, []);
  const left = [...attack.raiders.keys()].map((i): [number, number] => [round(i.x), round(i.z)]);
  for (const [body, { kind }] of attack.raiders) RAIDERS[kind].remove(adventure, body);
  tell(adventure, { t: 'over', how, left });
}

/** Shows each imp the next bit of its way. */
function lead(adventure: Adventure, attack: Attack) {
  for (const [imp, raider] of [...attack.raiders]) {
    if (RAIDERS[raider.kind].busy(imp)) continue;
    const paths = raider.loot ? attack.away ??= new Paths(adventure.land, attack.home, attack.exits) : attack.paths;
    if (raider.loot && paths.there(imp)) {
      for (const player of adventure.players.values()) adventure.say(player, `An ${RAIDERS[raider.kind].one} got away with ${name(raider.loot)}.`);
      RAIDERS[raider.kind].remove(adventure, imp);
      gone(adventure, attack, imp, false);
      if (attacks.get(adventure) !== attack || attack.wait) return;
      continue;
    }
    const { x, z, breaks } = paths.next(imp);
    raider.breaks = breaks;
    raider.orders.goal = { x, z };
    raider.orders.reach = breaks ? POUNCE : 0;
  }
}

/** The way to someone behind a wall: around it, or through it if that is much shorter. */
function around({ land }: Adventure, { home, raiders, chases }: Attack, imp: Body, who: Spot) {
  if (straight(land, imp, who)) return null;
  const spot = { x: Math.floor(who.x) + 0.5, z: Math.floor(who.z) + 0.5 }, key = `${spot.x},${spot.z}`;
  let paths = chases.get(key);
  if (!paths) {
    if (chases.size >= 8) chases.delete(chases.keys().next().value!);
    chases.set(key, paths = new Paths(land, home, [spot]));
  }
  // Too far from the base, or as near as the tiles can say.
  if (!paths.leads(imp) || paths.there(imp)) return null;
  const { x, z, breaks } = paths.next(imp), raider = raiders.get(imp);
  if (raider) raider.breaks = breaks;
  return { x, z, reach: breaks ? POUNCE : 0 };
}

/** An imp's pounce landed on a plant or building. */
function bitten(adventure: Adventure, attack: Attack, imp: Body) {
  const raider = attack.raiders.get(imp), breaks = raider?.breaks;
  // Someone may have removed it a moment ago.
  if (attacks.get(adventure) !== attack || !raider || !breaks || !adventure.things.has(breaks.id)) return;
  const leaf = breaks.kind === 'gem_plant', most = hitsLeft(breaks);
  // Another imp was quicker, or someone emptied the chest.
  if (!most) { look(adventure, attack); return; }
  let broke = false;
  if (leaf) chopPlant(adventure, breaks);
  else if (breaks.kind === 'storage_chest') steal(adventure, attack, imp, raider, breaks);
  else {
    const hits = (attack.damage.get(breaks.id) ?? 0) + 1;
    broke = hits >= most;
    attack.damage.set(breaks.id, hits);
    if (broke) { adventure.remove(breaks); attack.damage.delete(breaks.id); }
  }
  tell(adventure, { t: 'thud', x: breaks.x, z: breaks.z, broke, leaf });
  look(adventure, attack);
  if (attacks.get(adventure) === attack) tell(adventure, progress(attack));
}

const name = ({ item, count }: Loot) => `${count} × ${ITEMS[item].name}`;
/** It takes all there is of one kind and runs. */
function steal(adventure: Adventure, attack: Attack, imp: Body, raider: Raider, chest: Thing) {
  const inside = listItems(contents(chest)), [item] = inside[Math.floor(adventure.random() * inside.length)]!;
  raider.loot = { item, count: takeOut(adventure, chest, item), chest: chest.id, x: chest.x, z: chest.z };
  raider.breaks = null;
  note(adventure, attack);
  tell(adventure, { t: 'loot', imp: imp.id, item });
  for (const player of adventure.players.values()) adventure.say(player, `An ${RAIDERS[raider.kind].one} stole ${name(raider.loot)}! Catch it!`);
}
const note = (adventure: Adventure, { raiders }: Attack) =>
  adventure.remember(STOLEN, [...raiders.values()].flatMap(({ loot }) => (loot ? [{ ...loot }] : [])));

/** People beat an imp, or it got away with something. */
function gone(adventure: Adventure, attack: Attack, imp: Body, beaten: boolean) {
  const loot = attack.raiders.get(imp)?.loot;
  if (!attack.raiders.delete(imp) || attacks.get(adventure) !== attack) return;
  if (loot) {
    if (beaten) drop(adventure, imp.x, imp.z, loot.item, loot.count);
    note(adventure, attack);
  }
  if (!attack.raiders.size) {
    if (attack.wave === WAVES.length - 1) {
      const { x, z } = beaten ? imp : attack.home;
      adventure.remember(DEFENDED, { x: round(x), z: round(z) });
      finish(adventure, attack, 'won');
      return;
    }
    attack.wave++;
    attack.wait = WAIT;
  }
  // The last thief may have left with the last thing.
  if (loot) look(adventure, attack);
  if (attacks.get(adventure) === attack) tell(adventure, progress(attack));
}

/** Finds the ways again if something changed. With nothing left to attack or carry off, the imps leave. */
function look(adventure: Adventure, attack: Attack) {
  const seen = sight(adventure), running = [...attack.raiders.values()].some(r => r.loot);
  if (seen === attack.seen && (attack.stuff.length || running)) return;
  attack.seen = seen;
  attack.stuff = stuffAround(adventure.land, attack.home);
  if (!attack.stuff.length && !running) { finish(adventure, attack, attack.wave || !attack.wait ? 'lost' : 'off'); return; }
  attack.paths = new Paths(adventure.land, attack.home, attack.stuff);
  attack.away = null;
  attack.chases.clear();
}

export const waves: Feature = {
  /** Leaves bases from before the raids alone, and puts back what thieves had when the world stopped. */
  open(adventure) {
    if (adventure.recall(OLD) === undefined) forgive(adventure);
    const stolen = adventure.recall(STOLEN);
    if (!Array.isArray(stolen) || !stolen.length) return;
    for (const { item, count, chest, x, z } of stolen as unknown as Loot[]) {
      const from = adventure.things.get(chest);
      if (!isItemId(item)) continue;
      if (from?.kind === 'storage_chest') putIn(adventure, from, item, count); else drop(adventure, x, z, item, count);
    }
    adventure.remember(STOLEN, []);
  },

  joined(adventure, player) {
    const attack = attacks.get(adventure);
    if (!attack) return;
    tell(adventure, progress(attack), player);
    for (const [imp, { loot }] of attack.raiders) if (loot) tell(adventure, { t: 'loot', imp: imp.id, item: loot.item }, player);
  },

  step(adventure) {
    const attack = attacks.get(adventure);
    if (!attack) {
      // Once beaten, they stay away. After a defeat, the next wall brings them back.
      if (adventure.recall(DEFENDED)) return;
      const old = Number(adventure.recall(OLD));
      for (const thing of adventure.things.values()) if (thing.kind === 'wall' && thing.id > old) { begin(adventure, thing); break; }
      return;
    }
    if (++attack.step % 10 === 0) look(adventure, attack);
    if (attacks.get(adventure) !== attack) return;
    if (attack.wait) {
      const players = crowd(adventure, attack.home);
      if (players !== attack.players) { attack.players = players; tell(adventure, progress(attack)); }
      attack.wait--;
      if (!attack.wait) {
        look(adventure, attack);
        if (attacks.get(adventure) !== attack) return;
        arrive(adventure, attack);
        tell(adventure, progress(attack));
      }
      return;
    }
    lead(adventure, attack);
  },
};
