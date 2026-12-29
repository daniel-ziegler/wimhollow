// Elements from patches: every hit puts a stack of each of its elements on the enemy, and what they do there is in ../elementals.ts. Nothing here asks which element it is, so any mix works.
// Only with SPIRIT.on so far. Everywhere else an element does what elements.ts says.
// Whoever hits an enemy adds to the same stacks, so friends build them up together. Harm from here is never a hit of its own: it puts nothing on.
import type { Adventure, Note } from '../adventure';
import { bent, MIXES, mixed, rulesFor, type Bend, type Hold, type Rules } from '../elementals';
import { far, round } from '../numbers';
import type { Element } from '../patchwork';
import { SPIRIT } from '../spirit';
import type { Player } from '../world';
import { buildOf } from './build';
import { enemiesNear, foesIn, harm, impsIn, isDown, STRUCK, stun, type Foe, type Struck } from './combat';
import type { Feature } from './feature';
import { heal, isLast } from './healing';
import type { Imp } from './imps';
import { powerOf } from './kinds/ranks';

type Enemy = Imp | Foe;
/** An enemy as the browser knows it: its id, or 0 for a boss, and where it was. */
export type Mark = readonly [id: number, x: number, z: number];
/** One element on one enemy. */
export type Seen = readonly [element: Element, many: number, ms: number, most: number];
export type StacksNews =
  /** All that is on enemies now, and which of them are tied together and how strongly, from 0 to 1. Only when something changed. */
  | { t: 'on'; on: { at: Mark; has: Seen[] }[]; ties: [a: number, b: number, strong: number][] }
  /** All stacks of these were used up in one strike. It jumped on to the others from there. */
  | { t: 'burst'; by: number; at: { path: Mark[]; many: number }[] }
  /** A Finisher used up these stacks, and all that was left in them came at once. */
  | { t: 'flare'; by: number; at: { at: Mark; many: number; of: Element }[] }
  /** Hits lit these up, so far around, with so many stacks. */
  | { t: 'shine'; by: number; at: { at: Mark; reach: number; many: number }[] }
  /** A hit on the first went along the threads to the others. */
  | { t: 'share'; by: number; at: Mark; to: Mark[] }
  /** Hits in a row on it, as a part of the most there is. of: the element that makes them stronger. */
  | { t: 'deep'; by: number; at: Mark; part: number; of: Element }
  /** Health went over from the enemy to these people. */
  | { t: 'heal'; by: number; at: Mark; to: number[] };

/** by: who put on the last one. fed: until when each person's own hits keep it up, for what burns, because everyone burns it with their own fire. built: the damage of all hits since the first one. row: hits in a row. tied: for how many seconds it has been tied. */
interface Stack { many: number; until: number; by: Player; fed: Map<Player, number>; bite: number; built: number; row: number; tied: number }
interface World { on: Map<Enemy, Map<Element, Stack>>; told: string }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { on: new Map(), told: '' }).get(adventure)!;
const tell = (adventure: Adventure, news: StacksNews, player?: Player) => { adventure.news('stacks', news as unknown as Note, player); };
const tenth = (n: number) => Math.round(n * 10) / 10;
const markOf = (who: Enemy): Mark => ['kind' in who ? who.id : 0, round(who.x), round(who.z)];
/** How often a burn bites. */
const BITE = 400;
/** Nothing gets slower than this. */
const SLOWEST = 0.35;
/** Nobody gets back more health than this from their hits, or a crowd would heal without end: so much at once, and then so much a second. */
export const MENDS = { once: 10, each: 7 };

const isGone = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp <= 0 || !impsIn(adventure).has(who.id) : !foesIn(adventure).has(who));
const bendsOf = (adventure: Adventure, player: Player): readonly Bend[] => buildOf(adventure, player).bends;
/** How many stacks of an element an enemy has. */
export const stacksOn = (adventure: Adventure, who: Enemy, element: Element): number => worldOf(adventure).on.get(who)?.get(element)?.many ?? 0;

/** What an element's stacks do on this enemy right now, with the patches of whoever put them on, and with what the other elements there add. */
function holdOn(adventure: Adventure, all: ReadonlyMap<Element, Stack>, element: Element, rules: Rules): Hold {
  let { hold } = rules;
  for (const mix of MIXES) {
    const other = mix.on === element ? all.get(mix.by) : undefined;
    if (other) hold = bent(hold, mix.more, mix.plus, mixed(all.get(element)!.many, other.many) * Math.max(rules.mixes, rulesFor(mix.by, bendsOf(adventure, other.by)).mixes));
  }
  return hold;
}
const doesOn = (adventure: Adventure, who: Enemy): { element: Element; s: Stack; most: number; hold: Hold }[] => {
  const all = worldOf(adventure).on.get(who);
  return all ? [...all].map(([element, s]) => { const rules = rulesFor(element, bendsOf(adventure, s.by)); return { element, s, most: rules.most, hold: holdOn(adventure, all, element, rules) }; }) : [];
};
function hurt(adventure: Adventure, player: Player, who: Enemy, damage: number) { if (damage >= 0.05 && !isGone(adventure, who)) harm(adventure, player, who, tenth(damage)); }

const room = new WeakMap<Player, { left: number; at: number }>();
function mend(adventure: Adventure, from: Player, to: Player, much: number): boolean {
  const { now } = adventure, was = room.get(to), left = Math.min(MENDS.once, (was?.left ?? MENDS.once) + (now - (was?.at ?? now)) / 1000 * MENDS.each), got = Math.min(left, much);
  if (got < 0.05) return false;
  const given = heal(adventure, from, to, got, 'steal', null);
  room.set(to, { left: left - given, at: now });
  return given > 0;
}

/** Those who are tied to this one. */
const tiedTo = (adventure: Adventure, who: Enemy, reach: number): Enemy[] => [...worldOf(adventure).on].filter(([o]) => o !== who && !isGone(adventure, o) && far(o, who) <= reach).filter(([, all]) => [...all].some(([e, s]) => rulesFor(e, bendsOf(adventure, s.by)).hold.ties)).map(([o]) => o);

/** Who burns someone with these stacks, until when, and how much each stack does in a second. */
const burnOf = (adventure: Adventure, all: Map<Element, Stack>, element: Element, s: Stack): { by: Player; until: number; rate: number }[] =>
  [...s.fed].flatMap(([by, until]) => { const rate = adventure.now < until && holdOn(adventure, all, element, rulesFor(element, bendsOf(adventure, by))).burns?.rate; return rate ? [{ by, until, rate }] : []; });

/** What a hit with these elements does to everyone it hit. For a weapon this happens by itself. Anything else that hits, such as a dash, a burst or a throw, calls it. finisher: whether it was the last blow of a combo. */
export function soak(adventure: Adventure, player: Player, elements: readonly Element[], hits: readonly { who: Enemy; damage: number }[], finisher = false) {
  if (!elements.length) return;
  const { on } = worldOf(adventure), { now } = adventure, bends = bendsOf(adventure, player), lit: { at: Mark; reach: number; many: number }[] = [], strikes: { path: Enemy[]; many: number; damage: number; burst: NonNullable<Hold['bursts']> }[] = [], struck = new Set(hits.map(h => h.who)), flared: { at: Mark; many: number; of: Element }[] = [];
  // Whoever they turn away from isn't hit in a row any more. Only for these elements, so that a Fireball doesn't end a hunt.
  for (const [who, all] of on) if (!struck.has(who)) for (const element of elements) { const s = all.get(element); if (s?.by === player) s.row = 0; }
  for (const { who, damage } of hits) {
    if (isGone(adventure, who)) continue;
    const all = on.get(who) ?? on.set(who, new Map()).get(who)!;
    for (const element of elements) {
      const { most, lasts } = rulesFor(element, bends), s = all.get(element) ?? { many: 0, until: 0, by: player, fed: new Map(), bite: now + BITE, built: 0, row: 0, tied: 0 };
      all.set(element, s);
      s.many = Math.max(s.many, Math.min(most, s.many + 1)); s.until = now + lasts; s.by = player; s.fed.set(player, s.until); s.row++; s.built += damage;
    }
  }
  // Only once everyone has their stacks, so that it doesn't matter who was hit first.
  for (const { who, damage } of hits) for (const { element, s, most, hold } of doesOn(adventure, who)) {
    const { burns, bursts, heals, shines, ties, deepens, flares } = hold;
    if (bursts && s.many >= most && elements.includes(element)) {
      on.get(who)!.delete(element);
      const path: Enemy[] = [who];
      while (path.length <= Math.floor(bursts.jumps + 0.01)) { const next = enemiesNear(adventure, path.at(-1)!, bursts.reach).find(o => !path.includes(o)); if (!next) break; path.push(next); }
      strikes.push({ path, many: s.many, damage: s.built * bursts.part * s.many, burst: bursts });
    }
    // Everyone's burn comes at once, each with their own fire. Only what this weapon burns with.
    if (finisher && flares && burns && elements.includes(element)) {
      const left = burnOf(adventure, on.get(who)!, element, s).map(b => ({ ...b, damage: b.rate * s.many * (b.until - now) / 1000 * flares.part }));
      on.get(who)!.delete(element); flared.push({ at: markOf(who), many: s.many, of: element });
      for (const { by, damage } of left) hurt(adventure, by, who, damage);
    }
    if (heals) {
      const much = damage * heals.part * s.many, to = [...adventure.players.values()].filter(p => !isDown(adventure, p) && (p === player || (heals.friends > 0 && far(p, player) <= heals.reach))).filter(p => mend(adventure, player, p, p === player ? much : much * heals.friends));
      if (to.length) tell(adventure, { t: 'heal', by: player.id, at: markOf(who), to: to.map(p => p.id) });
    }
    if (shines) { lit.push({ at: markOf(who), reach: tenth(shines.reach), many: s.many }); for (const o of enemiesNear(adventure, who, shines.reach)) hurt(adventure, player, o, damage * shines.part * s.many); }
    if (ties) {
      const others = tiedTo(adventure, who, ties.reach), much = damage * ties.part * s.many * (1 + Math.min(ties.most, s.tied * ties.grows));
      if (others.length) { tell(adventure, { t: 'share', by: player.id, at: markOf(who), to: others.map(markOf) }); for (const o of others) hurt(adventure, player, o, much / others.length); }
    }
    if (deepens) { const part = Math.min(1, s.row / Math.max(1, deepens.hits)); tell(adventure, { t: 'deep', by: player.id, at: markOf(who), part: Math.round(part * 100) / 100, of: element }); hurt(adventure, player, who, damage * deepens.part * s.many * part); }
  }
  // After everything else that these hits do, so that each of them still counts all stacks that were there.
  if (strikes.length) tell(adventure, { t: 'burst', by: player.id, at: strikes.map(({ path, many }) => ({ path: path.map(markOf), many })) });
  for (const { path, damage, burst } of strikes) path.forEach((who, i) => {
    if (isGone(adventure, who)) return;
    if (!('kind' in who)) who.mind?.shake(burst.staggers); else if (burst.stuns) stun(adventure, who, burst.stuns * powerOf(who.kind, who.rank).dazed, burst.rests);
    hurt(adventure, player, who, damage * (i ? burst.jumped : 1));
  });
  if (flared.length) tell(adventure, { t: 'flare', by: player.id, at: flared });
  if (lit.length) tell(adventure, { t: 'shine', by: player.id, at: lit });
}

/** The hits of one swing are heard one by one, and count together at the end of the step. */
const swings = new WeakMap<Adventure, Map<Player, Struck[]>>();
STRUCK.push((adventure, struck) => {
  if (!SPIRIT.on || !buildOf(adventure, struck.player).slots.weapon?.elements.length) return;
  const all = swings.get(adventure) ?? swings.set(adventure, new Map()).get(adventure)!, mine = all.get(struck.player);
  if (mine) mine.push(struck); else all.set(struck.player, [struck]);
});

export const stacks: Feature = {
  gear: true,
  joined(adventure, player) { tell(adventure, seen(adventure), player); },
  left(adventure, player) { swings.get(adventure)?.delete(player); for (const all of worldOf(adventure).on.values()) for (const s of all.values()) s.fed.delete(player); },
  step(adventure) {
    const world = worldOf(adventure), { now } = adventure, mine = swings.get(adventure);
    if (mine?.size) { const all = [...mine]; mine.clear(); for (const [player, hit] of all) soak(adventure, player, buildOf(adventure, player).slots.weapon?.elements ?? [], hit, hit.some(h => isLast(adventure, player, h.move))); }
    for (const [who, all] of world.on) {
      for (const [element, s] of all) if (now >= s.until) all.delete(element);
      let slow = 1;
      for (const { element, s, hold: { burns, slows, ties } } of doesOn(adventure, who)) {
        if (slows) slow -= slows.part * s.many;
        if (ties) s.tied = tiedTo(adventure, who, ties.reach).length ? s.tied + 0.05 : 0;
        if (burns && now >= s.bite) { s.bite = now + BITE; for (const { by, rate } of burnOf(adventure, all, element, s)) hurt(adventure, by, who, rate * s.many * BITE / 1000); }
      }
      // Stacks of whoever fell stay until here, so that what a defeat sets off can still ask for them.
      const gone = isGone(adventure, who);
      if ('kind' in who) who.slowed = gone || !all.size ? 1 : Math.max(SLOWEST, slow);
      if (gone || !all.size) world.on.delete(who);
    }
    const news = seen(adventure), told = JSON.stringify([news.on.map(o => [o.at[0], o.has.map(([e, n, ms]) => [e, n, Math.round((now + ms) / 500)])]), news.ties]);
    if (told !== world.told) { world.told = told; tell(adventure, news); }
  },
};
function seen(adventure: Adventure): Extract<StacksNews, { t: 'on' }> {
  const { now } = adventure, all = [...worldOf(adventure).on].filter(([who]) => !isGone(adventure, who)), ties: [number, number, number][] = [];
  for (const [who] of all) for (const { s, most, hold: { ties: tie } } of doesOn(adventure, who)) if (tie) for (const o of tiedTo(adventure, who, tie.reach)) {
    const a = markOf(who)[0], b = markOf(o)[0];
    if (!ties.some(([c, d]) => (c === a && d === b) || (c === b && d === a))) ties.push([a, b, Math.round(s.many / most * (1 + Math.min(tie.most, s.tied * tie.grows)) / (1 + tie.most) * 10) / 10]);
  }
  return { t: 'on', on: all.map(([who, own]) => ({ at: markOf(who), has: [...own].map(([e, s]): Seen => [e, s.many, Math.round(s.until - now), rulesFor(e, bendsOf(adventure, s.by)).most]) })), ties };
}
