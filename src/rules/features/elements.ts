// What a pendant adds to a weapon that it touches on the board, and what the pendants throw by themselves. Only in worlds with gear.
// The server decides all of it. The browsers hear once for each blow what it set off, and draw that (client/view/features/elements.ts).
import { tileAt } from '../map';
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type Element } from './build';
import { BLOCKED, enemiesNear, harm, heal, healthOf, isDown, STRUCK, stun, SWUNG, touched, WEAPONS, weaponOf, type Foe, type Struck } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { HEALED, heal as healWith, neediest, SICKLE, staffOf } from './healing';
import type { Imp } from './imps';
import { GUARD } from './shield';
import { far, round } from '../numbers';

/** Distances in tiles, times in milliseconds. */
export const LIGHTNING = {
  /** A blow jumps to so many more enemies, each within `reach` of the one before, for this part of its damage. */
  jumps: 2, reach: 3, part: 0.35,
  /** From one enemy to the next. */
  gap: 45,
  /** The third blow calls a bolt from the sky onto the nearest enemy that it hits, and stuns all that it hits. */
  bolt: 6, stun: 1300,
} as const;
export const FIRE = {
  /** A blow burns for this part of its damage, in so many bites. */
  part: 0.3, bites: 3, every: 320,
  /** The third blow does this much more to the enemy it hits first. */
  third: 6,
  /** It also sends a stream along the ground. Whoever stands in it burns, as from a blow. Times are how long the front needs for a tile, and how long it goes on burning. */
  stream: { far: 4.5, wide: 0.4, run: 55, burn: 1700, every: 340 },
} as const;
export const LIFE = {
  /** A main hand steals life: this part of what a blow does to everyone it hits comes back as health, and never more than `most` in a second. */
  steal: { part: 0.15, most: 4 },
  /** Elsewhere it blooms, and gives back 1 health every `every`, so many times. */
  health: 4, every: 1000,
  /** How far a friend can be. */
  reach: 7,
  /** What the pendant's own spell gives at once, before it blooms. It comes when the beam gets there. */
  heals: 6, lands: 210,
} as const;
/** What every pendant throws. `near` is for the others that it gets to. */
export const THROW = { every: 4000, range: 9, radius: 0.3, damage: 14, near: 8, blast: 1.6, stagger: 10 } as const;
/** What a pendant does for a shield's clean block and a staff's last pulse is as strong as for a blow with this much damage. */
export const STRENGTH = 12;
/** Whether this is the last move of their weapon's combo, which sets off the big thing. */
const isLast = (adventure: Adventure, player: Player, move: number) => { const name = weaponOf(wornBy(adventure, player)); return move === (staffOf(name)?.pulses.length ?? WEAPONS[name].moves.length) - 1; };
/** Around whom a staff heals, enemies this near feel what its pendant does. */
const AROUND = 2;
/** The second throw of a piece that does everything twice: how much later, and how strong. */
export const TWICE = { after: 260, part: 0.5 } as const;

/** An enemy or a place: its id, or 0 for a boss or for nobody, and where it was. */
export type Mark = readonly [id: number, x: number, z: number];
export type ElementNews =
  /** What someone's weapon is made of now. */
  | { t: 'edge'; who: number; element: Element | null; /** The blade is only light. */ ethereal?: true }
  /** Lightning goes from the first to each of the others in turn. With a blow it begins when that one lands. */
  | { t: 'jump'; by: number; path: Mark[]; /** It isn't from a blow, so it begins at once. */ soon?: true }
  /** It comes down on `at`. */
  | { t: 'bolt'; by: number; at: Mark }
  /** They burn for a while. big: twice as brightly. */
  | { t: 'burn'; by: number; who: Mark[]; big: boolean }
  /** Fire runs along the ground, for `far` tiles. */
  | { t: 'stream'; by: number; x: number; z: number; dir: number; far: number }
  /** Someone's blow healed these people. */
  | { t: 'steal'; by: number; to: number[]; big: boolean }
  /** A flower of light opens at `at`, and goes over to these people. */
  | { t: 'bloom'; by: number; at: Mark; to: number[] }
  /** A pendant's spell gets to the first, and from there to the others. */
  | { t: 'throw'; by: number; dir: number; path: Mark[] }
  /** The Life Pendant's spell goes to somebody, or stays with whoever cast it. */
  | { t: 'mend'; by: number; to: number; dir: number };

type Enemy = Imp | Foe;
interface Stream { by: Player; x: number; z: number; dir: number; far: number; at: number; next: number; damage: number; /** Those that the blow itself hit, which burn already. */ but: ReadonlySet<Enemy> }
interface World {
  /** The blows since the last step, by who struck them. */
  blows: Map<Player, Struck[]>;
  later: { at: number; run: () => void }[];
  edges: Map<number, { element: Element | null; ethereal: boolean }>;
  streams: Stream[];
  /** Who gets health back bit by bit, how often still, and when next. */
  growing: Map<Player, { left: number; next: number }>;
  /** How much life each person could steal at that moment. It fills up again within a second. */
  stolen: Map<Player, { room: number; at: number }>;
}
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { blows: new Map(), later: [], edges: new Map(), streams: [], growing: new Map(), stolen: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: ElementNews, player?: Player) => { adventure.news('elements', news as unknown as Note, player); };
const tenth = (n: number) => Math.round(n * 10) / 10;
const markOf = (who: Enemy): Mark => ['kind' in who ? who.id : 0, round(who.x), round(who.z)];
/** The Efficacy of someone's main hand. */
const efficacyOf = (adventure: Adventure, player: Player) => buildOf(adventure, player).slots.weapon?.efficacy ?? 1;
const elementOf = (adventure: Adventure, player: Player) => buildOf(adventure, player).slots.weapon?.element ?? null;

/** The enemies that lightning gets to from this one, one after the other. It doesn't go through walls or trees. */
function chain(adventure: Adventure, from: Enemy, but: ReadonlySet<Enemy>): Enemy[] {
  const found: Enemy[] = [];
  let last = from;
  while (found.length < LIGHTNING.jumps) {
    const next = enemiesNear(adventure, last, LIGHTNING.reach).find(o => o !== from && !but.has(o) && !found.includes(o) && adventure.land.canShoot(last, o, 0.05));
    if (!next) break;
    found.push(last = next);
  }
  return found;
}
function jump(adventure: Adventure, player: Player, path: readonly Enemy[], damage: number, wait: number) {
  path.forEach((who, i) => worldOf(adventure).later.push({ at: adventure.now + wait + (i + 1) * LIGHTNING.gap, run: () => harm(adventure, player, who, tenth(damage)) }));
}

/** A burn goes on for a moment after a blow. */
function burn(adventure: Adventure, player: Player, who: Enemy, damage: number) {
  for (let i = 1; i <= FIRE.bites; i++) worldOf(adventure).later.push({ at: adventure.now + i * FIRE.every, run: () => harm(adventure, player, who, tenth(damage / FIRE.bites)) });
}
/** How far something gets along the ground until a wall or a tree stops it. */
function open(adventure: Adventure, from: { x: number; z: number }, dir: number, most: number): number {
  for (let far = 0.2; far < most; far += 0.2) {
    const x = from.x + Math.sin(dir) * far, z = from.z + Math.cos(dir) * far;
    if (adventure.land.stopsShot(x, z, 0.05) || tileAt(adventure.land.map, x, z) === 'water') return far - 0.2;
  }
  return most;
}
/** The stream bites whoever stands in it. Returns whether it goes on. */
function flow(adventure: Adventure, s: Stream): boolean {
  const { now } = adventure, { run, burn: lasts, wide, every } = FIRE.stream;
  if (now < s.next) return true;
  s.next += every;
  for (const who of enemiesNear(adventure, s, s.far + 1)) {
    const x = who.x - s.x, z = who.z - s.z, along = x * Math.sin(s.dir) + z * Math.cos(s.dir), off = Math.abs(x * Math.cos(s.dir) - z * Math.sin(s.dir)), wider = 'kind' in who ? 0 : who.radius;
    if (s.but.has(who) || along < 0 || along > s.far + wider || off > wide + wider || now - s.at < along * run) continue;
    harm(adventure, s.by, who, s.damage);
    tell(adventure, { t: 'burn', by: s.by.id, who: [markOf(who)], big: false });
  }
  return now - s.at < s.far * run + lasts;
}
/** The friend who is the closest to somebody. */
const friendOf = (adventure: Adventure, player: Player): Player | null => {
  const gap = (o: Player) => Math.hypot(o.x - player.x, o.z - player.z);
  return [...adventure.players.values()].filter(o => o !== player && !isDown(adventure, o) && gap(o) < LIFE.reach).sort((a, b) => gap(a) - gap(b))[0] ?? null;
};
/** How much health comes back bit by bit, with this Efficacy. */
export const grows = (efficacy: number) => Math.round(LIFE.health * efficacy);
/** Health that comes back bit by bit. More of it only makes it last longer, so it never adds up. */
function grow(adventure: Adventure, who: Player, efficacy: number) {
  const { growing } = worldOf(adventure), now = growing.get(who);
  growing.set(who, { left: Math.max(now?.left ?? 0, grows(efficacy)), next: now?.next ?? adventure.now + LIFE.every });
}

/** The first two blows are decided when someone presses, and land a little later. */
function landsIn(adventure: Adventure, player: Player, move: number): number {
  const blow = WEAPONS[weaponOf(wornBy(adventure, player))].moves[move];
  return blow && !('charges' in blow) ? blow.contact : 0;
}
/** What one blow sets off, once all that it hit is known. The first is the nearest. */
const BLOWS: { readonly [E in Element]?: (adventure: Adventure, player: Player, hit: readonly Struck[]) => void } = {
  lightning(adventure, player, hit) {
    const { who, damage, move } = hit[0]!, third = isLast(adventure, player, move), next = chain(adventure, who, new Set(hit.map(o => o.who)));
    const wait = landsIn(adventure, player, move);
    if (third) { harm(adventure, player, who, tenth(LIGHTNING.bolt * efficacyOf(adventure, player))); tell(adventure, { t: 'bolt', by: player.id, at: markOf(who) }); }
    if (next.length) { jump(adventure, player, next, damage * LIGHTNING.part, wait); tell(adventure, { t: 'jump', by: player.id, path: [who, ...next].map(markOf) }); }
  },
  fire(adventure, player, hit) {
    const { who: first, dir, move, damage } = hit[0]!, third = isLast(adventure, player, move);
    for (const { who, damage: much } of hit) burn(adventure, player, who, much * FIRE.part);
    tell(adventure, { t: 'burn', by: player.id, who: hit.map(o => markOf(o.who)), big: third });
    if (!third) return;
    harm(adventure, player, first, tenth(FIRE.third * efficacyOf(adventure, player)));
    stream(adventure, player, dir, damage, new Set(hit.map(o => o.who)));
  },
  life(adventure, player, hit) {
    // An ethereal blade gives and doesn't take.
    if (buildOf(adventure, player).slots.weapon?.ethereal) return;
    const { move } = hit[0]!, { stolen, later } = worldOf(adventure), { part } = LIFE.steal, most = LIFE.steal.most * efficacyOf(adventure, player), had = stolen.get(player), room = had ? Math.min(most, had.room + (adventure.now - had.at) / 1000 * most) : most;
    const much = Math.min(room, hit.reduce((sum, o) => sum + o.damage, 0) * part), big = isLast(adventure, player, move);
    if (much < 0.05) return;
    stolen.set(player, { room: room - much, at: adventure.now });
    // It comes when the blow lands.
    later.push({ at: adventure.now + landsIn(adventure, player, move), run: () => {
      const piece = buildOf(adventure, player).slots.weapon;
      if (!adventure.players.has(player.id) || isDown(adventure, player)) return;
      // The sickle is for healing friends too, so it shares.
      const friend = piece?.item === 'harvest_sickle' ? neediest(adventure, player, SICKLE.reach, [player]) : null;
      const to = [player, friend].filter(o => !!o).filter(o => healWith(adventure, player, o, much, 'steal', piece) > 0);
      if (to.length) tell(adventure, { t: 'steal', by: player.id, to: to.map(o => o.id), big });
    } });
  },
};
function stream(adventure: Adventure, by: Player, dir: number, damage: number, but: ReadonlySet<Enemy>) {
  const { every, burn: lasts } = FIRE.stream, x = by.x + Math.sin(dir) * 0.8, z = by.z + Math.cos(dir) * 0.8, far = open(adventure, { x, z }, dir, FIRE.stream.far);
  if (far < 0.5) return; // Against a rock or a wall, or at the water.
  worldOf(adventure).streams.push({ by, x, z, dir, far, at: adventure.now, next: adventure.now + every / 2, damage: Math.max(0.1, tenth(damage * FIRE.part / (lasts / every))), but });
  tell(adventure, { t: 'stream', by: by.id, x: round(x), z: round(z), dir: round(dir), far: round(far) });
}
/** Fire on the ground from here, for whoever stands in it afterwards. */
export function burnAlong(adventure: Adventure, by: Player, { x, z }: { x: number; z: number }, dir: number, far: number, damage: number) {
  const { every, burn: lasts } = FIRE.stream;
  worldOf(adventure).streams.push({ by, x, z, dir, far, at: adventure.now, next: adventure.now + every / 2, damage: Math.max(0.1, tenth(damage * FIRE.part / (lasts / every))), but: new Set() });
  tell(adventure, { t: 'stream', by: by.id, x: round(x), z: round(z), dir: round(dir), far: round(far) });
}
/** The small thing that an element does, for hits that aren't a weapon's own: a move that the Buckle lends, or the burst of the Clover Boots. The first is the nearest. */
export function add(adventure: Adventure, player: Player, element: Element, hit: readonly Enemy[], damage: number, efficacy = 1) {
  const first = hit[0]!;
  if (element === 'fire') { for (const who of hit) burn(adventure, player, who, damage * FIRE.part); tell(adventure, { t: 'burn', by: player.id, who: hit.map(markOf), big: false }); }
  else if (element === 'lightning') { const next = chain(adventure, first, new Set(hit)); if (next.length) { jump(adventure, player, next, damage * LIGHTNING.part, 0); tell(adventure, { t: 'jump', by: player.id, path: [first, ...next].map(markOf), soon: true }); } }
  else { const to = [player, friendOf(adventure, player)].filter(o => o !== null); for (const o of to) grow(adventure, o, efficacy); tell(adventure, { t: 'bloom', by: player.id, at: markOf(first), to: to.map(o => o.id) }); }
}
/** What a dash leaves behind it. Only a picture: boots.ts has what it does. */
export function showTrail(adventure: Adventure, player: Player, element: Element, from: { x: number; z: number }, dir: number, far: number) {
  const x = round(from.x), z = round(from.z), end: Mark = [0, round(from.x + Math.sin(dir) * far), round(from.z + Math.cos(dir) * far)];
  if (element === 'fire') tell(adventure, { t: 'stream', by: player.id, x, z, dir: round(dir), far: round(far) });
  else if (element === 'lightning') tell(adventure, { t: 'jump', by: player.id, path: [[0, x, z], end], soon: true });
  else tell(adventure, { t: 'bloom', by: player.id, at: end, to: [] });
}
STRUCK.push((adventure, struck) => {
  const element = elementOf(adventure, struck.player);
  if (!element) return;
  // At once, before the blow throws it back.
  if (element === 'lightning' && isLast(adventure, struck.player, struck.move)) stun(adventure, struck.who, LIGHTNING.stun * efficacyOf(adventure, struck.player));
  const { blows } = worldOf(adventure), mine = blows.get(struck.player);
  if (mine) mine.push(struck); else blows.set(struck.player, [struck]);
});
// Fire's third swing sends its stream also when it hits nobody.
SWUNG.push((adventure, { player, dir, damage, move }) => {
  if (isLast(adventure, player, move) && elementOf(adventure, player) === 'fire' && !worldOf(adventure).blows.has(player)) stream(adventure, player, dir, damage, new Set());
});

// The last pulse of a staff on somebody. Life gives them more health, and the others go to the enemies around them.
HEALED.push((adventure, { player, friend, pulse }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  const staff = staffOf(piece?.item);
  if (!staff || !piece?.element || pulse !== staff.pulses.length - 1) return;
  if (piece.element === 'life') { grow(adventure, friend, piece.efficacy); tell(adventure, { t: 'bloom', by: player.id, at: [0, round(friend.x), round(friend.z)], to: [friend.id] }); return; }
  const found = enemiesNear(adventure, friend, AROUND * piece.bigger);
  if (!found.length) return;
  if (piece.element !== 'lightning') { add(adventure, player, piece.element, found, STRENGTH * piece.stronger); return; }
  // The pulse itself hurts nobody, so lightning goes from the friend to the nearest enemy, and on from there.
  const path = [found[0]!, ...chain(adventure, found[0]!, new Set())].slice(0, LIGHTNING.jumps);
  jump(adventure, player, path, STRENGTH * piece.stronger * LIGHTNING.part, 0);
  tell(adventure, { t: 'jump', by: player.id, path: [[0, round(friend.x), round(friend.z)], ...path.map(markOf)], soon: true });
});
BLOCKED.push((adventure, player) => {
  const piece = buildOf(adventure, player).slots.offhand, found = piece?.element ? enemiesNear(adventure, player, GUARD.reach * piece.bigger) : [];
  if (piece?.element && found.length) add(adventure, player, piece.element, found, STRENGTH * piece.stronger * (piece.twice ? 1.5 : 1), piece.efficacy);
});

/** The first enemy on a straight line, or where the line ends. */
function along(adventure: Adventure, from: { x: number; z: number }, dir: number, range: number, radius: number): { who: Enemy | null; x: number; z: number } {
  const at = { x: from.x, z: from.z }, piece = 0.2;
  for (let far = 0; far < range; far += piece) {
    const x = at.x + Math.sin(dir) * piece, z = at.z + Math.cos(dir) * piece;
    if (adventure.land.stopsShot(x, z, 0.05)) break;
    at.x = x; at.z = z;
    const who = touched(adventure, at, radius);
    if (who) return { who, x: who.x, z: who.z };
  }
  return { who: null, ...at };
}

/** Harm from a spell. It throws nobody back. A boss feels the first hit as it feels a fireball. */
function strike(adventure: Adventure, player: Player, who: Enemy, damage: number, dir: number, stagger = 0) {
  if ('kind' in who) harm(adventure, player, who, tenth(damage)); else who.hit(player, tenth(damage), dir, stagger, true);
}
/** One throw of the Lightning Pendant, for this part of its damage. */
function cast(adventure: Adventure, player: Player, dir: number, part: number, bigger: number) {
  part *= glowOf(adventure, player);
  const first = along(adventure, player, dir, THROW.range * bigger, THROW.radius * bigger), { who } = first, others = who ? chain(adventure, who, new Set()) : [];
  if (who) strike(adventure, player, who, THROW.damage * part, dir, THROW.stagger * part);
  jump(adventure, player, others, THROW.near * part, 0);
  tell(adventure, { t: 'throw', by: player.id, dir: round(dir), path: [who ? markOf(who) : [0, round(first.x), round(first.z)], ...others.map(markOf)] });
}
const isHurt = (adventure: Adventure, who: Player) => { const { health, most } = healthOf(adventure, who); return !isDown(adventure, who) && most - health >= 0.1; };
/** Whom the Life Pendant heals: whoever they point at, or else the one with the least of their health left, themselves included. Null if nobody in reach is hurt. */
function patient(adventure: Adventure, player: Player, who: Player | null, reach: number): Player | null {
  if (who && isHurt(adventure, who) && far(who, player) <= reach) return who;
  const most = neediest(adventure, player, reach, []);
  return most && isHurt(adventure, most) ? most : null;
}
/** The Life Pendant only heals. part: how much of its health it gives, 1 for all. */
function mend(adventure: Adventure, player: Player, to: Player, part: number) {
  tell(adventure, { t: 'mend', by: player.id, to: to.id, dir: round(to === player ? player.facing : Math.atan2(to.x - player.x, to.z - player.z)) });
  worldOf(adventure).later.push({ at: adventure.now + LIFE.lands, run: () => {
    if (!adventure.players.has(to.id) || isDown(adventure, to)) return;
    healWith(adventure, player, to, LIFE.heals * part, 'pendant', buildOf(adventure, player).slots.pendant);
    grow(adventure, to, buildOf(adventure, player).slots.pendant?.efficacy ?? 1);
  } });
}
/** What the Fire Pendant's ball does where it bursts, in worlds with gear. It burns, and throws nobody back. first: what it hit. */
export function scorch(adventure: Adventure, player: Player, at: { x: number; z: number }, dir: number, first: Enemy | null, part = 1) {
  const { stronger = 1, bigger = 1 } = buildOf(adventure, player).slots.pendant ?? {}, others = enemiesNear(adventure, at, THROW.blast * bigger).filter(o => o !== first);
  const much = part * stronger * glowOf(adventure, player);
  if (first) strike(adventure, player, first, THROW.damage * much, dir, THROW.stagger * part);
  for (const who of others) strike(adventure, player, who, THROW.near * much, dir);
  const all = first ? [first, ...others] : others;
  if (all.length) tell(adventure, { t: 'burn', by: player.id, who: all.map(markOf), big: false });
}
/** The second time of a piece that does everything twice. */
const again = (adventure: Adventure, player: Player, run: () => void) => { worldOf(adventure).later.push({ at: adventure.now + TWICE.after, run: () => { if (adventure.players.has(player.id) && !isDown(adventure, player)) run(); } }); };
const lightningPendant: Ability = {
  wait: THROW.every,
  use(adventure, player, { dir }, { stronger, bigger, twice }) {
    cast(adventure, player, dir, stronger, bigger);
    if (twice) again(adventure, player, () => { cast(adventure, player, dir, stronger * TWICE.part, bigger); });
    return true;
  },
};
const lifePendant: Ability = {
  wait: THROW.every,
  use(adventure, player, { who }, { stronger, bigger, twice }) {
    const reach = THROW.range * bigger, to = patient(adventure, player, who, reach);
    // It stays ready for when somebody needs it.
    if (!to) { adventure.say(player, 'Nobody near you is hurt.'); return false; }
    mend(adventure, player, to, stronger);
    if (twice) again(adventure, player, () => { mend(adventure, player, patient(adventure, player, to, reach) ?? to, stronger * TWICE.part); });
    return true;
  },
};
Object.assign(ABILITIES, { lightning_pendant: lightningPendant, life_pendant: lifePendant });

export const elements: Feature = {
  gear: true,
  joined(adventure, player) { for (const [who, { element, ethereal }] of worldOf(adventure).edges) if (element) tell(adventure, { t: 'edge', who, element, ...(ethereal && { ethereal }) }, player); },
  left(adventure, player) { const world = worldOf(adventure); world.edges.delete(player.id); world.blows.delete(player); world.growing.delete(player); world.stolen.delete(player); },
  step(adventure) {
    const world = worldOf(adventure), { now } = adventure, due = world.later.filter(o => o.at <= now);
    if (due.length) { world.later = world.later.filter(o => o.at > now); for (const o of due) o.run(); }
    for (const [player, hit] of world.blows) { const element = elementOf(adventure, player); if (element) BLOWS[element]?.(adventure, player, hit); }
    world.blows.clear();
    if (world.streams.length) world.streams = world.streams.filter(o => flow(adventure, o));
    for (const [who, o] of world.growing) if (now >= o.next) { heal(adventure, who, 1); o.next += LIFE.every; if (--o.left <= 0 || isDown(adventure, who)) world.growing.delete(who); }
    for (const player of adventure.players.values()) {
      const element = elementOf(adventure, player), ethereal = !!buildOf(adventure, player).slots.weapon?.ethereal, had = world.edges.get(player.id);
      if (element === (had?.element ?? null) && ethereal === !!had?.ethereal) continue;
      world.edges.set(player.id, { element, ethereal });
      tell(adventure, { t: 'edge', who: player.id, element, ...(ethereal && { ethereal }) });
    }
  },
};
