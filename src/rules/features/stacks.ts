// Elements from patches: every hit puts a stack of each of its elements on the enemy, and what they do there is in ../elementals.ts. Nothing here asks which element it is, so any mix works.
// Only with SPIRIT.on so far. Everywhere else an element does what elements.ts says.
// Whoever hits an enemy adds to the same stacks, so friends build them up together. Only those of shadow belong to one person each (`darken`). Harm from here is never a hit of its own: it puts nothing on.
import type { Adventure, Note } from '../adventure';
import { BASES, BONFIRE, DARK, heatAfter, LIGHT, TORCH, warmth, WAYS } from '../base-elements';
import { BLAZE, isBase, TRICKS } from '../element-tricks';
import { fallsFrom, heatAt, torchOf } from './base-ways';
import { CLONES_MORE } from '../element-verbs';
import { STEP_MS } from '../config';
import { bent, ELEMENTALS, MIXES, mixed, rulesFor, type Bend, type Hold, type Rules } from '../elementals';
import { FLASH, flashWith, FULL, HEAT, heatOf, VERBS } from '../element-verbs';
import { far, round } from '../numbers';
import type { Element } from '../patchwork';
import { SPIRIT } from '../spirit';
import type { Player } from '../world';
import { afterMeeting } from './meeting';
import { buildOf, FOR_NOW, type Build, type SlotBuild } from './build';
import { enemiesNear, foesIn, harm, HURTS, impsIn, isDown, STRUCK, stun, type Foe, type Struck } from './combat';
import type { Feature } from './feature';
import { strike } from './echoes';
import { heal, isLast } from './healing';
import type { Imp } from './imps';
import { powerOf } from './kinds/ranks';
import { dealsAs } from './sources';

export type Enemy = Imp | Foe;
/** An enemy as the browser knows it: its id, or 0 for a boss, and where it was. */
export type Mark = readonly [id: number, x: number, z: number];
/** One element on one enemy. */
export type Seen = readonly [element: Element, many: number, ms: number, most: number, /** One more than the gusts that are in it, only where elements work as in element-verbs.ts. For Radiance one more than the Glow that has come on top, towards the next flash. */ level?: number, /** How long each of those gusts still lasts, in milliseconds, the first one to end first. */ gusts?: number[], /** How hot a fire has become, from 0 to 1, only where it gets hotter by itself (base-elements.ts). */ hot?: number];
export type StacksNews =
  /** All that is on enemies now, and how much. Only when something changed. */
  | { t: 'on'; on: { at: Mark; has: Seen[] }[] }
  /** All stacks of these were used up in one strike. It jumped on to the others from there. */
  | { t: 'burst'; by: number; at: { path: Mark[]; many: number }[] }
  /** A Finisher used up these stacks, and all that was left in them came at once. */
  | { t: 'flare'; by: number; at: { at: Mark; many: number; of: Element }[] }
  /** Wind went off here, and made these others stronger, which are at this level now. From: whose gust or fire it caught from, for what goes over by itself. */
  | { t: 'gust'; by: number; at: { at: Mark; reach: number; raised: [of: Element, level: number][] }[] }
  /** More Glow than fits went off in a flash around these. */
  | { t: 'flash'; by: number; at: { at: Mark; reach: number }[]; /** Who is weaker from it and for how long, and which people are stronger, only in the new form of Radiance. */ weak?: { at: Mark[]; ms: number }; strong?: { who: number[]; ms: number } }
  /** Lightning went off on the first of each path and jumped to the others, and carried these along. */
  | { t: 'bolt'; by: number; at: { path: Mark[]; of: Element[] }[] }
  /** One more stack on these, who were already full of it, did a little at once. */
  | { t: 'more'; by: number; of: Element; at: Mark[] }
  /** An element went over from one that fell, or that it was full on, to others. */
  | { t: 'over'; by: number; of: Element; from: Mark; to: Mark[] }
  /** Hits lit these up, so far around, with so many stacks. */
  | { t: 'shine'; by: number; at: { at: Mark; reach: number; many: number }[]; /** It was the last blow of a combo. */ big?: true }
  /** Only for whoever they belong to: their own stacks on each enemy, and which of these take more from them now. */
  | { t: 'marks'; of: Element; on: { at: Mark; many: number; ms: number; most: number; bonus: boolean; /** How much longer each of their clones stays that Wind brought, in milliseconds. */ gusts?: number[] }[] }
  /** Someone's clone struck this one, with this part of all the stacks there can be. */
  | { t: 'copy'; by: number; at: Mark; part: number }
  /** Health went over from the enemy to these people. */
  | { t: 'heal'; by: number; at: Mark; to: number[] };

/** by: who put on the last one. fed: until when each person's own hits keep it up, for what burns, because everyone burns it with their own fire. built: the damage of all hits since the first one. */
export interface Stack { many: number; until: number; by: Player; fed: Map<Player, number>; bite: number; built: number; /** Only on trial, see TRICKS.share: how hard the hits were that put some on, on average, and how many of them count. */ hits: Map<Player, readonly [average: number, many: number]>; /** Only for element-verbs.ts. blown: until when each gust that is in it makes it faster, the first one to end first. caught: when it last went over to others. */ blown: number[]; caught: number; /** Since when it burns. */ lit: number; /** Only for FLASH: the Glow that came on top of a full enemy, the harm of the hits that brought it, and when it last went off. */ over: number; gained: number; flashed: number }
interface World { /** When Wind last went off on somebody. */ gusts: WeakMap<Enemy, number>; on: Map<Enemy, Map<Element, Stack>>; told: string; /** Stacks that belong to one person each. */ marks: Map<Player, Marks> }
/** at: when they last hit it. */
/** more: clones that Wind brought. Each keeps its place beside the enemy, so that one that goes doesn't move the others. */
export interface Own { many: number; most: number; until: number; at: number; more: { until: number; twin: number }[] }
export interface Marks { of: Element; on: Map<Enemy, Own>; /** Those that take more now, the one with the most first. */ bonus: Set<Enemy>; told: string }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { gusts: new WeakMap(), on: new Map(), told: '', marks: new Map() }).get(adventure)!;
export const tell = (adventure: Adventure, news: StacksNews, player?: Player) => { adventure.news('stacks', news as unknown as Note, player); };
/** What one stack does in a second: as much as it says, or that part of a hit. */
const burnsFor = (rate: number, hit: number | null) => (hit === null ? rate : rate / BLAZE.rate * BLAZE.share * hit);
/** Once as many count as fit, only a harder one changes anything, so that no hit makes a fire weaker. */
const hitsWith = ([average, many]: readonly [number, number] = [0, 0], damage: number, most: number): [number, number] => { const next = Math.min(most, many + 1); return many >= most && damage <= average ? [average, many] : [average + (damage - average) / next, next]; };
/** Takes one stack off and keeps the others for a moment. False with the last one. */
const dropsOne = (s: Stack, now: number): boolean => { if (s.many <= 1) return false; const was = s.until; s.many -= 1; s.until = now + BLAZE.each; for (const [by, until] of s.fed) if (until === was) s.fed.set(by, s.until); return true; };
const tenth = (n: number) => Math.round(n * 10) / 10;
export const markOf = (who: Enemy): Mark => ['kind' in who ? who.id : 0, round(who.x), round(who.z)];
/** How often a burn bites. */
const BITE = 400;
/** Nothing walks slower than this. */
const SLOWEST = 0.35;
/** Nor winds up or rests slower than this, however many patches add to it: an attack that never comes is no fight. */
const HEAVIEST = 0.5;
/** Nobody gets back more health than this from their hits, or a crowd would heal without end: so much at once, and then so much a second. */
export const MENDS = { once: 10, each: 7 };

export const isGone = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp <= 0 || !impsIn(adventure).has(who.id) : !foesIn(adventure).has(who));
export const bendsOf = (adventure: Adventure, player: Player): readonly Bend[] => buildOf(adventure, player).bends;
/** How many stacks of an element an enemy has. */
export const stacksOn = (adventure: Adventure, who: Enemy, element: Element): number => worldOf(adventure).on.get(who)?.get(element)?.many ?? Math.max(0, ...[...worldOf(adventure).marks.values()].map(m => (m.of === element ? m.on.get(who)?.many ?? 0 : 0)));

/** One more than the gusts that are in it (element-verbs.ts). */
const levelOf = (s: Stack) => 1 + s.blown.length;
export const fresh = (adventure: Adventure, by: Player): Stack => ({ many: 0, until: 0, by, fed: new Map(), bite: adventure.now + BITE, built: 0, hits: new Map(), blown: [], caught: adventure.now, lit: adventure.now, over: 0, gained: 0, flashed: -Infinity });
/** Puts stacks on somebody that come from another one and not from a hit. */
export function handOn(adventure: Adventure, element: Element, from: Stack, who: Enemy, many: number, most: number) {
  const { on } = worldOf(adventure), { now } = adventure, all = on.get(who) ?? on.set(who, new Map()).get(who)!, s = all.get(element) ?? fresh(adventure, from.by);
  all.set(element, s); s.many = Math.max(s.many, Math.min(most, s.many + many)); s.until = Math.max(s.until, now + ELEMENTALS[element].lasts); s.by = from.by;
  for (const [by, until] of from.fed) if (until > now) s.fed.set(by, Math.max(s.fed.get(by) ?? 0, now + ELEMENTALS[element].lasts));
  return s;
}
/** So little that it counts as none, and is still there. */
const SPENT = 0.001;
/** Wind goes off on everyone who is full of it: it hits all around, and makes the fire there burn faster and the next flashes of light larger for a while. It adds no stacks and doesn't make them last. */
function gust(adventure: Adventure, player: Player, hits: readonly { who: Enemy }[]) {
  const { on, gusts } = worldOf(adventure), { now } = adventure, at: Extract<StacksNews, { t: 'gust' }>['at'] = [], blows: { who: Enemy; damage: number; reach: number }[] = [];
  for (const who of new Set(hits.map(h => h.who))) {
    const all = on.get(who), s = all?.get('wind'), rules = s && rulesFor('wind', bendsOf(adventure, s.by)), own = rules?.hold.gusts;
    if (!all || !s || !own || s.many < rules.most || now < (gusts.get(who) ?? -Infinity) + own.apart) continue;
    gusts.set(who, now);
    const raised = [...all].filter(([of]) => of === 'fire' || (FLASH.on && of === 'radiance')).map(([of, o]): [Element, number] => { o.blown.push(now + HEAT.stays); return [of, levelOf(o)]; });
    clones(adventure, who);
    at.push({ at: markOf(who), reach: own.reach, raised }); blows.push({ who, damage: s.built * own.blows, reach: own.reach });
    // It counts from the start again, but stays on them, so that what Wind does all the time never stops because it went off.
    s.many = Math.max(SPENT, Math.min(rules.most - 1, s.over)); s.over = 0; s.built = 0; s.until = now + ELEMENTALS.wind.lasts;
  }
  if (!at.length) return;
  tell(adventure, { t: 'gust', by: player.id, at });
  for (const { who, damage, reach } of blows) for (const o of enemiesNear(adventure, who, reach)) hurt(adventure, player, o, damage, 'wind');
}
/** Everyone with enough Shadow on this enemy gets one more clone there for a while. */
function clones(adventure: Adventure, who: Enemy) {
  const { now } = adventure;
  for (const [player, mine] of worldOf(adventure).marks) {
    const own = mine.on.get(who), rules = rulesFor(mine.of, bendsOf(adventure, player)).hold.marks;
    if (!own || !rules?.copies || own.many < rules.from) continue;
    own.more = own.more.filter(c => c.until > now);
    let twin = 1; while (own.more.some(c => c.twin === twin)) twin++;
    own.more.push({ until: now + CLONES_MORE.stays, twin });
  }
}
/** How hot a fire burns by now, as a part of what it usually does. */
const warm = (adventure: Adventure, s: Stack | undefined, who: Enemy) => (!BASES.fire || !s ? 1 : WAYS.fire === 'bonfire' ? heatAt(adventure, who) : WAYS.fire === 'torch' ? torchOf(s) : heatAfter(adventure.now - s.lit));
/** One more stack for somebody who is full of it. Returns whether it did something at once. */
function onFull(element: Element, s: Stack, extra: number): boolean { if (element === 'wind' || (FLASH.on && element === 'radiance')) { s.over += extra; return false; } return element === 'fire'; }
function flareUp(adventure: Adventure, player: Player, at: readonly { who: Enemy; many: number }[]) {
  const still = at.filter(({ who }) => !isGone(adventure, who)); if (!still.length) return;
  const { most, hold } = rulesFor('fire', bendsOf(adventure, player));
  tell(adventure, { t: 'more', by: player.id, of: 'fire', at: still.map(({ who }) => markOf(who)) });
  for (const { who, many } of still) hurt(adventure, player, who, (hold.burns?.rate ?? 0) * most * FULL.fire / 1000 * many * warm(adventure, worldOf(adventure).on.get(who)?.get('fire'), who), 'fire');
}
/** Lightning carries one stack of each element. Of Shadow, which has its own count up to 100, that is a fifth of all that fits, and never more than the first enemy has. */
const CARRIED = 0.2;
/** All stacks of every element on somebody. Shadow has its own count up to 100, so there full is as much as full elsewhere. */
function allOn(adventure: Adventure, who: Enemy): number {
  const { on, marks } = worldOf(adventure); let many = 0;
  for (const s of on.get(who)?.values() ?? []) if (s.many > SPENT) many += Math.ceil(s.many - 0.001);
  return many + Math.max(0, ...[...marks.values()].map(m => { const own = m.on.get(who); return own ? Math.round(own.many / own.most * 5) : 0; }));
}
/** Lightning goes off on everyone who is full of it. All of them are counted before any of it changes something, so it doesn't matter who was hit first. */
function bolt(adventure: Adventure, player: Player, hits: readonly { who: Enemy }[]): { who: Enemy }[] {
  const { on, marks } = worldOf(adventure), { now } = adventure, at: Extract<StacksNews, { t: 'bolt' }>['at'] = [], blows: { who: Enemy; damage: number }[] = [], full: { who: Enemy; many: number }[] = [];
  const all = [...new Set(hits.map(h => h.who))].flatMap(who => {
    const own = on.get(who), s = own?.get('lightning'), rules = s && rulesFor('lightning', bendsOf(adventure, player)), bolts = rules?.hold.bolts;
    if (!own || !s || !bolts || s.many < rules.most || isGone(adventure, who)) return [];
    return [{ who, s, bolts, many: allOn(adventure, who), to: enemiesNear(adventure, who, bolts.reach).filter(o => o !== who && !isGone(adventure, o)).slice(0, bolts.jumps), carries: [...own].filter(([of, o]) => of !== 'lightning' && o.many > SPENT), dark: [...marks].flatMap(([p, m]) => { const o = m.on.get(who); return o ? [{ m, much: Math.min(o.many, o.most * CARRIED), most: o.most, lasts: rulesFor(m.of, bendsOf(adventure, p)).lasts }] : []; }) }];
  });
  for (const { who, s, bolts, many, to, carries, dark } of all) {
    s.many = SPENT; s.built = 0; s.until = now + ELEMENTALS.lightning.lasts; blows.push({ who, damage: bolts.each * many });
    for (const o of to) {
      for (const [of, from] of carries) {
        const { most } = rulesFor(of, bendsOf(adventure, from.by)), was = on.get(o)?.get(of)?.many ?? 0, got = handOn(adventure, of, from, o, 1, most);
        if (was >= most && onFull(of, got, 1)) full.push({ who: o, many: 1 });
      }
      for (const { m, much, most, lasts } of dark) { const was = m.on.get(o); m.on.set(o, { more: was?.more ?? [], many: Math.max(was?.many ?? 0, Math.min(most, (was?.many ?? 0) + much)), most, until: now + lasts, at: now }); }
      blows.push({ who: o, damage: bolts.each * allOn(adventure, o) });
    }
    at.push({ path: [who, ...to].map(markOf), of: [...carries.map(([of]) => of), ...new Set(dark.map(d => d.m.of))] });
  }
  if (!at.length) return [];
  tell(adventure, { t: 'bolt', by: player.id, at });
  for (const { who, damage } of blows) hurt(adventure, player, who, damage, 'lightning');
  flareUp(adventure, player, full);
  return all.flatMap(({ to }) => to.map(who => ({ who })));
}
/** Until when an enemy hurts people less, and somebody does more damage, after a ring of light. */
const weakened = new WeakMap<Enemy, number>(), shining = new WeakMap<Player, number>();
HURTS.push((adventure, _, damage, foe) => {
  if (!BASES.radiance) return damage;
  // A boss has no number of its own.
  const who = foe ? [impsIn(adventure).get(foe)] : [...foesIn(adventure)];
  return who.some(o => o && (weakened.get(o) ?? 0) > adventure.now) ? Math.round(damage * (1 - LIGHT.weaker) * 10) / 10 : damage;
});
/** Builds that shine, so that each is made only once. */
const bright = new WeakMap<Build, Build>();
FOR_NOW.push((adventure, player, build) => {
  const { weapon } = build.slots;
  if (!BASES.radiance || !weapon || (shining.get(player) ?? 0) <= adventure.now) return build;
  return bright.get(build) ?? bright.set(build, { ...build, slots: { ...build.slots, weapon: { ...weapon, stronger: weapon.stronger * (1 + LIGHT.stronger) } } }).get(build)!;
});
/** One ring of light. who: the enemy that it goes off on, if it is on one. from: whose Glow it hands on. */
export interface Ring { at: Mark; who?: Enemy; damage: number; reach: number; near: Enemy[]; from: Stack }
const gaveLight = new WeakSet<Enemy>(), isFull = (adventure: Adventure, player: Player, s: Stack) => s.many >= rulesFor('radiance', buildOf(adventure, player).bends).most;
const lightOf = (s: Stack) => Math.max(LIGHT.least, s.gained * LIGHT.blows);
/** What somebody has of an element now, and whether that is all the Glow that fits. */
export const stackOn = (adventure: Adventure, who: Enemy, element: Element): Stack | undefined => worldOf(adventure).on.get(who)?.get(element);
export const glows = (adventure: Adventure, player: Player, who: Enemy): Stack | null => { const s = stackOn(adventure, who, 'radiance'); return s && isFull(adventure, player, s) ? s : null; };
/** What the light is worth that falls out of an enemy as it is beaten, or null if it wasn't full of Glow. */
export function lastLight(adventure: Adventure, player: Player, who: Enemy): number | null { const s = worldOf(adventure).on.get(who)?.get('radiance'); return s && isFull(adventure, player, s) ? lightOf(s) : null; }
/** Glow on top of a full enemy goes off in a flash, and the enemy keeps all that it has. */
function flash(adventure: Adventure, player: Player, hits: readonly { who: Enemy }[]) {
  if (BASES.radiance && WAYS.radiance === 'dawn') return;
  const { on } = worldOf(adventure), { now } = adventure, lit: Ring[] = [];
  for (const who of new Set(hits.map(h => h.who))) {
    const s = on.get(who)?.get('radiance');
    // The first light falls as soon as an enemy is full, so that weak ones bring one too.
    if (s && !isGone(adventure, who) && BASES.radiance && WAYS.radiance === 'lights' && !gaveLight.has(who) && isFull(adventure, player, s)) { gaveLight.add(who); fallsFrom(adventure, player, who, lightOf(s)); s.gained = 0; s.flashed = now; continue; }
    if (!s || isGone(adventure, who) || s.over < FLASH.every || now < s.flashed + FLASH.apart) continue;
    const { times, reach } = flashWith(s.blown.filter(until => until > now).length), damage = (BASES.radiance ? Math.max(LIGHT.least, s.gained * LIGHT.blows) : Math.max(FLASH.least, s.gained * FLASH.blows)) * times;
    if (BASES.radiance && WAYS.radiance === 'lights') fallsFrom(adventure, player, who, damage); else lit.push({ at: markOf(who), who, damage, reach, near: enemiesNear(adventure, who, reach), from: s });
    // What came while it rested still counts, but never for a whole row of them.
    s.over = Math.min(FLASH.every - 1, s.over - FLASH.every); s.gained = 0; s.flashed = now;
  }
  if (lit.length) ring(adventure, player, lit, p => p === player || lit.some(l => far(p, l.who!) <= LIGHT.near));
}
/** Rings of light go off. shines: whom they make stronger, only in the new form. */
export function ring(adventure: Adventure, player: Player, lit: readonly Ring[], shines: (p: Player) => boolean) {
  const { now } = adventure;
  const weak = BASES.radiance ? [...new Set(lit.flatMap(l => l.near))].filter(o => !isGone(adventure, o)) : [], strong = BASES.radiance ? [...adventure.players.values()].filter(p => !isDown(adventure, p) && shines(p)) : [];
  for (const o of weak) weakened.set(o, now + LIGHT.weakFor);
  for (const p of strong) shining.set(p, now + LIGHT.strongFor);
  tell(adventure, { t: 'flash', by: player.id, at: lit.map(({ at, reach }) => ({ at, reach })), ...(BASES.radiance && { weak: { at: weak.map(markOf), ms: LIGHT.weakFor }, strong: { who: strong.map(p => p.id), ms: LIGHT.strongFor } }) });
  // Rings that overlap hurt each enemy once, with one number for all of them, or a crowd would disappear behind them.
  const harms = new Map<Enemy, number>();
  for (const { who, damage, near, from } of lit) for (const o of near) {
    if (isGone(adventure, o)) continue;
    if (o !== who) handOn(adventure, 'radiance', from, o, FLASH.gives, rulesFor('radiance', bendsOf(adventure, player)).most);
    harms.set(o, (harms.get(o) ?? 0) + damage);
  }
  for (const [o, damage] of harms) if (!isGone(adventure, o)) hurt(adventure, player, o, damage, 'radiance');
}
/** Fire catches on others, and what is on somebody who falls goes over to those beside them. */
function goesOver(adventure: Adventure, who: Enemy, all: ReadonlyMap<Element, Stack>, fell: boolean) {
  const { now } = adventure, others = (within: number) => enemiesNear(adventure, who, within).filter(o => o !== who && !isGone(adventure, o));
  const fire = all.get('fire'), wind = all.get('wind'), over = (of: Element, s: Stack, to: Enemy[]) => { if (to.length) tell(adventure, { t: 'over', by: s.by.id, of, from: markOf(who), to: to.map(markOf) }); };
  if (fire && now < fire.until) {
    const { most } = rulesFor('fire', bendsOf(adventure, fire.by));
    if (fell) { const to = others(HEAT.leaps).slice(0, HEAT.to); for (const o of to) { const s = handOn(adventure, 'fire', fire, o, Math.min(fire.many, HEAT.least), most); if (fire.blown.length > s.blown.length) s.blown = [...fire.blown]; s.lit = Math.min(s.lit, fire.lit); } over('fire', fire, to); }
    else if (fire.many >= most && now >= fire.caught + HEAT.every) {
      fire.caught = now;
      const to = others(HEAT.catches).filter(o => (worldOf(adventure).on.get(o)?.get('fire')?.many ?? 0) < HEAT.least);
      for (const o of to) handOn(adventure, 'fire', fire, o, 1, HEAT.least);
      over('fire', fire, to);
    }
  }
  const blows = fell && wind && now < wind.until ? rulesFor('wind', bendsOf(adventure, wind.by)) : null;
  // It never goes off by this alone, so a falling crowd sets off no row of gusts.
  if (wind && blows?.hold.gusts) { const to = others(blows.hold.gusts.far).slice(0, 1); for (const o of to) handOn(adventure, 'wind', wind, o, wind.many, blows.most - 1).built += wind.built; over('wind', wind, to); }
}

/** What an element's stacks do on this enemy right now, with the patches of whoever put them on, and with what the other elements there add. */
function holdOn(adventure: Adventure, who: Enemy, all: ReadonlyMap<Element, Stack>, element: Element, rules: Rules): Hold {
  let { hold } = rules;
  if (VERBS.on) { const s = all.get(element)!; return hold.burns ? { ...hold, burns: { rate: hold.burns.rate * heatOf(levelOf(s)) * warm(adventure, s, who) } } : hold; }
  for (const mix of MIXES) {
    const other = mix.on === element ? all.get(mix.by) : undefined;
    if (other) hold = bent(hold, mix.more, mix.plus, mixed(all.get(element)!.many, other.many) * Math.max(rules.mixes, rulesFor(mix.by, bendsOf(adventure, other.by)).mixes));
  }
  return hold;
}
const doesOn = (adventure: Adventure, who: Enemy): { element: Element; s: Stack; most: number; hold: Hold }[] => {
  const all = worldOf(adventure).on.get(who);
  return all ? [...all].map(([element, s]) => { const rules = rulesFor(element, bendsOf(adventure, s.by)); return { element, s, most: rules.most, hold: holdOn(adventure, who, all, element, rules) }; }) : [];
};
/** Fire doesn't grow with the weapon, so a ring of light makes it stronger here. The rest already has it from the blow. */
const lit = (adventure: Adventure, by: Player) => (BASES.radiance && (shining.get(by) ?? 0) > adventure.now ? 1 + LIGHT.stronger : 1);
export function hurt(adventure: Adventure, player: Player, who: Enemy, damage: number, by: Element) { if (damage >= 0.05 && !isGone(adventure, who)) dealsAs(by, () => { harm(adventure, player, who, tenth(damage)); }); }

const room = new WeakMap<Player, { left: number; at: number }>();
function mend(adventure: Adventure, from: Player, to: Player, much: number): boolean {
  const { now } = adventure, was = room.get(to), left = Math.min(MENDS.once, (was?.left ?? MENDS.once) + (now - (was?.at ?? now)) / 1000 * MENDS.each), got = Math.min(left, much);
  if (got < 0.05) return false;
  const given = heal(adventure, from, to, got, 'steal', null);
  room.set(to, { left: left - given, at: now });
  return given > 0;
}

/** Who takes more from this person: only the one with the most stacks, or everyone who is full. Whoever leads keeps the lead, with the clone, until another one is a whole hit ahead, or it would jump to and fro between two that are hit in turn. */
/** On trial (tricks.ts, which fills these in): Shadow for one target, without a maximum. puts: they hit with Shadow. swings: they swung their weapon. */
export const GLOOMS: { puts?: (adventure: Adventure, player: Player, mine: Marks, hits: readonly { who: Enemy; damage: number }[], copies: number) => void; swings?: (adventure: Adventure, player: Player, mine: Marks, hits: readonly Struck[], copies: number) => void;
  /** Radiance on trial: they hit with it. */ glares?: (adventure: Adventure, player: Player, hits: readonly { who: Enemy; damage: number }[]) => void } = {};
/** Everything of one element that is on enemies. */
export const allWith = (adventure: Adventure, element: Element): [Enemy, Stack][] => [...worldOf(adventure).on].flatMap(([who, all]) => { const s = all.get(element); return s && !isGone(adventure, who) ? [[who, s] as [Enemy, Stack]] : []; });
/** Puts it there, or returns what is there already. */
export function putOn(adventure: Adventure, by: Player, who: Enemy, element: Element): Stack {
  const { on } = worldOf(adventure), all = on.get(who) ?? on.set(who, new Map()).get(who)!, s = all.get(element) ?? fresh(adventure, by);
  all.set(element, s); s.by = by; s.until = adventure.now + 20000; return s;
}
export const marksOf = (adventure: Adventure, player: Player): Marks | undefined => worldOf(adventure).marks.get(player);
function choose(adventure: Adventure, player: Player, { of, on, bonus }: Marks) {
  if (isBase()) { bonus.clear(); return; }
  const [led] = bonus, ahead = rulesFor(of, bendsOf(adventure, player)).hold.marks?.each ?? 1, all = [...on].filter(([who]) => !isGone(adventure, who)), full = all.filter(([, o]) => o.many >= o.most);
  const much = ([who, o]: (typeof all)[number]) => o.many + (who === led ? ahead - 0.01 : 0), [first] = [...(full.length ? full : all)].sort((a, b) => much(b) - much(a) || b[1].at - a[1].at);
  bonus.clear();
  if (first) for (const [who] of [first, ...full]) bonus.add(who);
}
/** How much more this enemy takes from someone's hits with the element of their stacks, 0 for no more. */
function deeper(adventure: Adventure, player: Player, mine: Marks, who: Enemy): number {
  const own = mine.on.get(who); if (!own || !mine.bonus.has(who)) return 0;
  const rules = rulesFor(mine.of, bendsOf(adventure, player)), all = worldOf(adventure).on.get(who); let { hold } = rules;
  for (const mix of MIXES) { const other = mix.on === mine.of ? all?.get(mix.by) : undefined; if (other) hold = bent(hold, mix.more, mix.plus, mixed(own.many / ELEMENTALS[mine.of].most * ELEMENTALS[mix.by].most, other.many) * Math.max(rules.mixes, rulesFor(mix.by, bendsOf(adventure, other.by)).mixes)); }
  return (hold.marks?.part ?? 0) * own.many;
}
/** Puts their own stacks on everyone they hit, and does what those are worth to whoever takes more. It is the same hit, only stronger, so nothing else gets more from it. */
function darken(adventure: Adventure, player: Player, element: Element, hits: readonly { who: Enemy; damage: number }[], might: (who: Enemy) => number) {
  const { marks } = worldOf(adventure), { now } = adventure, { most, lasts, hold } = rulesFor(element, bendsOf(adventure, player));
  const mine = marks.get(player) ?? marks.set(player, { of: element, on: new Map(), bonus: new Set(), told: '' }).get(player)!;
  if (isBase()) { GLOOMS.puts?.(adventure, player, mine, hits, hold.marks!.copies); return; }
  for (const { who, damage } of hits) if (!isGone(adventure, who)) { const old = mine.on.get(who), was = old?.many ?? 0; mine.on.set(who, { more: old?.more ?? [], many: Math.max(was, Math.min(most, was + (BASES.shadow ? damage / DARK.per : hold.marks!.each) * might(who))), most, until: now + lasts, at: now }); }
  choose(adventure, player, mine);
  for (const { who, damage } of hits) hurt(adventure, player, who, damage * deeper(adventure, player, mine, who), element);
}
/** Their clone does the same swing, on whoever has the most of their stacks. For a swing that hit several, it goes by the hardest hit. */
export function clone(adventure: Adventure, player: Player, hits: readonly Struck[], /** For a single hit that has it to itself: from which side it strikes, and then it is whoever was hit, however many stacks they have. */ way?: number, /** How much of the hit it does, if not as much as usual. */ part?: number) {
  const mine = worldOf(adventure).marks.get(player), item = buildOf(adventure, player).slots.weapon?.item, rules = mine && rulesFor(mine.of, bendsOf(adventure, player)).hold.marks;
  if (!mine || !item || !rules?.copies) return;
  if (isBase()) { GLOOMS.swings?.(adventure, player, mine, hits, rules.copies); return; }
  choose(adventure, player, mine);
  const [first] = mine.bonus, who = way === undefined ? first : hits[0]!.who, own = who && mine.on.get(who); if (!own || (way === undefined && own.many < rules.from)) return;
  const damage = Math.max(...hits.map(h => h.damage)) * (part ?? rules.copies), { dir, move } = hits[0]!;
  // One that comes for a single hit stays one.
  const twins = way === undefined ? own.more.filter(c => c.until > adventure.now) : [];
  for (const more of [undefined, ...twins]) strike(adventure, player, { item, slot: 'weapon', move, element: 'shadow', dir, to: who, dark: Math.min(1, own.many / own.most), ...(way !== undefined && { way }), ...(more && { twin: more.twin, goes: more.until - adventure.now }) }, () => {
    if (isGone(adventure, who)) return;
    tell(adventure, { t: 'copy', by: player.id, at: markOf(who), part: round(own.many / own.most) }); hurt(adventure, player, who, damage * (1 + deeper(adventure, player, mine, who)), 'shadow');
  });
}
function fade(adventure: Adventure, player: Player, mine: Marks) {
  const { now } = adventure, away = rulesFor(mine.of, bendsOf(adventure, player)).hold.marks?.fades || 1000;
  for (const [who, o] of mine.on) { if (o.more.length) o.more = o.more.filter(c => c.until > now); if (now >= o.until) o.many -= away * STEP_MS / 1000; if (o.many <= 0 || isGone(adventure, who)) mine.on.delete(who); }
  choose(adventure, player, mine);
  const on = [...mine.on].map(([who, o]) => ({ at: markOf(who), many: Math.ceil(o.many), ms: Math.round(Math.max(0, o.until - now) + o.many / away * 1000), most: o.most, bonus: mine.bonus.has(who), ...(o.more.length && { gusts: o.more.map(c => Math.round(c.until - now)) }) })), told = JSON.stringify([...mine.on.values()].map((o, i) => [on[i]!.at[0], now < o.until ? o.many : Math.round(o.many / o.most * 20), o.at, o.most, on[i]!.bonus, o.more.length]));
  if (told !== mine.told) { mine.told = told; tell(adventure, { t: 'marks', of: mine.of, on }, player); }
}

/** Whom somebody's clone stands beside, if they have one. */
export function cloneBeside(adventure: Adventure, player: Player): Enemy | null {
  const mine = worldOf(adventure).marks.get(player), rules = mine && rulesFor(mine.of, bendsOf(adventure, player)).hold.marks, [who] = mine?.bonus ?? [];
  return mine && who && rules?.copies && mine.on.get(who)!.many >= rules.from && !isGone(adventure, who) ? who : null;
}

/** Who burns someone with these stacks, until when, and how much each stack does in a second. */
const burnOf = (adventure: Adventure, who: Enemy, all: Map<Element, Stack>, element: Element, s: Stack): { by: Player; until: number; rate: number }[] =>
  [...s.fed].flatMap(([by, until]) => { const rate = adventure.now < until && holdOn(adventure, who, all, element, rulesFor(element, bendsOf(adventure, by))).burns?.rate; return rate ? [{ by, until, rate }] : []; });

/** What a hit with these elements does to everyone it hit. For a weapon this happens by itself. Anything else that hits, such as a dash, a burst or a throw, calls it. finisher: whether it was the last blow of a combo. */
export function soak(adventure: Adventure, player: Player, elements: readonly Element[], hits: readonly { who: Enemy; damage: number }[], finisher = false, /** So many stacks for each hit. */ might = 1, /** What comes on top from a pendant, see release.ts. */ lent?: SlotBuild['lent'], /** Elements of which these hits put nothing on, but they use the stacks that are there: the earlier blows of a weapon whose element is only on its Finisher. */ uses: readonly Element[] = []) {
  if (lent && !elements.includes(lent.element)) elements = [...elements, lent.element];
  if (!elements.length && !uses.length) return;
  if (isBase() && GLOOMS.glares && elements.includes('radiance')) {
    GLOOMS.glares(adventure, player, hits);
    elements = elements.filter(e => e !== 'radiance'); if (!elements.length) return;
  }
  const { on } = worldOf(adventure), { now } = adventure, bends = bendsOf(adventure, player), lit: { at: Mark; reach: number; many: number }[] = [], strikes: { path: Enemy[]; many: number; damage: number; burst: NonNullable<Hold['bursts']> }[] = [], flared: { at: Mark; many: number; of: Element }[] = [], marked: Element[] = [], fuller: { who: Enemy; many: number }[] = [], spills: { who: Enemy; damage: number }[] = [];
  // Worked out once for everyone, because a Surge gives it to each only once.
  const more = new Map(lent ? hits.map(({ who }) => who).filter((who, i, all) => all.indexOf(who) === i && !lent.once?.has(who)).map(who => [who, lent.many] as const) : []);
  for (const who of more.keys()) lent!.once?.add(who);
  // Every hit fills them by one in element-verbs.ts, however large the patch is, so that people can count along. Shadow, with its 100, stays as it is.
  const muchOf = (element: Element, who: Enemy) => (lent?.only && element === lent.element ? 0 : VERBS.on && !ELEMENTALS[element].hold.marks ? Math.min(1, might) : might) + (element === lent?.element ? more.get(who) ?? 0 : 0);
  for (const { who, damage } of hits) {
    if (isGone(adventure, who)) continue;
    const all = on.get(who) ?? on.set(who, new Map()).get(who)!;
    for (const element of elements) {
      const { most, lasts, hold } = rulesFor(element, bends), much = muchOf(element, who);
      if (!much) continue;
      if (hold.marks) { if (!marked.includes(element)) marked.push(element); continue; }
      const s = all.get(element) ?? fresh(adventure, player);
      all.set(element, s);
      const extra = s.many + much - Math.max(most, s.many);
      if (FLASH.on && element === 'radiance' && extra > 0) s.gained += damage;
      if ((VERBS.on || FLASH.on) && extra > 0.001 && onFull(element, s, extra) && VERBS.on) fuller.push({ who, many: extra });
      // On trial: what doesn't fit burns at once, for less than one more stack would.
      if (extra > 0 && element === 'fire' && isBase() && hold.burns) spills.push({ who, damage: burnsFor(hold.burns.rate, TRICKS.share ? damage : null) * lasts / 1000 * Math.min(1, extra) * BLAZE.spills });
      s.many = Math.max(s.many, Math.min(most, s.many + much)); s.until = now + lasts; s.by = player; s.fed.set(player, s.until); s.built += damage; if (TRICKS.on) s.hits.set(player, hitsWith(s.hits.get(player), damage, most));
    }
    for (const element of uses) { const s = elements.includes(element) ? undefined : all.get(element); if (s) s.built += damage; }
  }
  const carried = VERBS.on && elements.includes('lightning') ? bolt(adventure, player, hits) : [];
  if (spills.length) { for (const { who, damage } of spills) hurt(adventure, player, who, damage, 'fire'); tell(adventure, { t: 'more', by: player.id, of: 'fire', at: spills.map(({ who }) => markOf(who)) }); }
  if (fuller.length) flareUp(adventure, player, fuller);
  if (VERBS.on && elements.includes('wind')) gust(adventure, player, hits);
  // Glow that Lightning carried counts as well, so several enemies can flash.
  if (FLASH.on && (elements.includes('radiance') || carried.length)) flash(adventure, player, [...hits, ...carried]);
  // Only once everyone has their stacks, so that it doesn't matter who was hit first.
  for (const { who, damage } of hits) for (const { element, s, most, hold } of doesOn(adventure, who)) {
    const { burns, bursts, heals, shines, flares } = hold;
    if (bursts && s.many >= most && elements.includes(element)) {
      on.get(who)!.delete(element);
      const path: Enemy[] = [who];
      while (path.length <= Math.floor(bursts.jumps + 0.01)) { const next = enemiesNear(adventure, path.at(-1)!, bursts.reach).find(o => !path.includes(o)); if (!next) break; path.push(next); }
      strikes.push({ path, many: s.many, damage: s.built * bursts.part * s.many, burst: bursts });
    }
    // Everyone's burn comes at once, each with their own fire. Only what this weapon burns with.
    if (finisher && flares && burns && elements.includes(element)) {
      const left = burnOf(adventure, who, on.get(who)!, element, s).map(b => ({ ...b, damage: b.rate * s.many * (b.until - now) / 1000 * flares.part }));
      on.get(who)!.delete(element); flared.push({ at: markOf(who), many: s.many, of: element });
      for (const { by, damage } of left) hurt(adventure, by, who, damage, element);
    }
    if (heals) {
      const much = damage * heals.part * s.many, to = [...adventure.players.values()].filter(p => !isDown(adventure, p) && (p === player || (heals.friends > 0 && far(p, player) <= heals.reach))).filter(p => mend(adventure, player, p, p === player ? much : much * heals.friends));
      if (to.length) tell(adventure, { t: 'heal', by: player.id, at: markOf(who), to: to.map(p => p.id) });
    }
    if (shines) { lit.push({ at: markOf(who), reach: tenth(shines.reach), many: s.many }); for (const o of enemiesNear(adventure, who, shines.reach)) hurt(adventure, player, o, damage * shines.part * s.many, element); }
  }
  // After everything else that these hits do, so that each of them still counts all stacks that were there.
  if (strikes.length) tell(adventure, { t: 'burst', by: player.id, at: strikes.map(({ path, many }) => ({ path: path.map(markOf), many })) });
  for (const { path, damage, burst } of strikes) path.forEach((who, i) => {
    if (isGone(adventure, who)) return;
    if (!('kind' in who)) who.mind?.shake(burst.staggers); else if (burst.stuns) stun(adventure, who, burst.stuns * powerOf(who.kind, who.rank).dazed, burst.rests);
    hurt(adventure, player, who, damage * (i ? burst.jumped : 1), 'lightning');
  });
  for (const element of marked) darken(adventure, player, element, hits.filter(({ who }) => muchOf(element, who)), who => muchOf(element, who));
  const dark = worldOf(adventure).marks.get(player);
  if (dark && uses.includes(dark.of) && !marked.includes(dark.of)) for (const { who, damage } of hits) hurt(adventure, player, who, damage * deeper(adventure, player, dark, who), dark.of);
  if (flared.length) tell(adventure, { t: 'flare', by: player.id, at: flared });
  if (lit.length) tell(adventure, { t: 'shine', by: player.id, at: lit, ...(finisher && { big: true as const }) });
}

/** The hits of one swing are heard one by one, and count together at the end of the step. */
const swings = new WeakMap<Adventure, Map<Player, Struck[]>>();
STRUCK.push((adventure, struck) => {
  const { elements, embers } = buildOf(adventure, struck.player).slots.weapon ?? {};
  if (!SPIRIT.on || !(elements?.length || embers || worldOf(adventure).marks.get(struck.player)?.on.size)) return;
  const all = swings.get(adventure) ?? swings.set(adventure, new Map()).get(adventure)!, mine = all.get(struck.player);
  if (mine) mine.push(struck); else all.set(struck.player, [struck]);
});

/** Whoever has Wind on them takes more from every hit, at the end of the step, because the swing is still going on. */
const bared = new WeakMap<Adventure, Struck[]>();
STRUCK.push((adventure, struck) => { if (VERBS.on) (bared.get(adventure) ?? bared.set(adventure, []).get(adventure)!).push(struck); });
const bares = (adventure: Adventure) => { for (const { player, who, damage } of bared.get(adventure)?.splice(0) ?? []) {
  const s = worldOf(adventure).on.get(who)?.get('wind'), more = s && adventure.now < s.until && rulesFor('wind', bendsOf(adventure, s.by)).hold.bares?.part;
  if (more) hurt(adventure, player, who, damage * more, 'wind');
} };

/** What a blow puts on. The element of a lesser patch is only for the Finisher, also while the blade shows it already (embers.ts). */
const lastOnly = (weapon: SlotBuild | null, last: boolean): readonly Element[] => { const { elements = [], embers = [] } = weapon ?? {}; return isBase() ? [...new Set([...elements, ...embers])] : embers.length ? [...elements.filter(e => !embers.includes(e)), ...(last ? embers : [])] : elements; };

export const stacks: Feature = {
  gear: true,
  joined(adventure, player) { tell(adventure, seen(adventure), player); },
  left(adventure, player) { swings.get(adventure)?.delete(player); for (const all of worldOf(adventure).on.values()) for (const s of all.values()) s.fed.delete(player); worldOf(adventure).marks.delete(player); },
  step(adventure) {
    const world = worldOf(adventure), { now } = adventure, mine = swings.get(adventure), hitters = mine && [...mine.keys()];
    bares(adventure);
    if (mine?.size) { const all = [...mine]; mine.clear(); for (const [player, hit] of all) afterMeeting(adventure, player, () => { const weapon = buildOf(adventure, player).slots.weapon, last = hit.some(h => isLast(adventure, player, h.move)); soak(adventure, player, lastOnly(weapon, last), hit, last, isBase() && weapon?.embers ? 1 : weapon?.might, weapon?.lent, weapon?.embers); const one = hit.filter(h => !h.apart); if (one.length) clone(adventure, player, one); for (const h of hit) if (h.apart) clone(adventure, player, [h], adventure.random() * Math.PI * 2); }); }
    for (const [player, own] of world.marks) fade(adventure, player, own);
    for (const [who, all] of world.on) {
      for (const [element, s] of all) if (now >= s.until && !(element === 'fire' && isBase() && TRICKS.drops && dropsOne(s, now))) all.delete(element);
      let slow = 1;
      for (const { element, s, hold: { burns, slows } } of doesOn(adventure, who)) {
        if (slows) slow -= slows.part * s.many;
        // A faster fire bites more often, each time as hard as before.
        const every = VERBS.on ? BITE / heatOf(levelOf(s)) : BITE;
        if (burns && now >= s.bite) {
          // From when it was due and not from now, or the steps of the world would make a fast one slower than it says.
          const bites = VERBS.on ? 1 + Math.floor(Math.min(now - s.bite, STEP_MS) / every) : 1;
          s.bite = VERBS.on ? Math.max(s.bite + bites * every, now - STEP_MS) : now + every;
          for (const { by, rate } of burnOf(adventure, who, all, element, s)) hurt(adventure, by, who, (element === 'fire' && isBase() ? burnsFor(rate, TRICKS.share ? s.hits.get(by)?.[0] ?? 0 : null) : rate) * s.many * bites * every / 1000 * (element === 'fire' ? lit(adventure, by) : 1), element);
        }
      }
      // Stacks of whoever fell stay until here, so that what a defeat sets off can still ask for them.
      const gone = isGone(adventure, who);
      const free = gone || !all.size, heavy = (feels: number) => (free ? 1 : Math.max(HEAVIEST, 1 - (1 - slow) * feels));
      // A strong one minds it less, as with a stun.
      if ('kind' in who) { who.slowed = free ? 1 : Math.max(SLOWEST, slow); who.heavy = heavy(powerOf(who.kind, who.rank).dazed); } else if (who.mind) who.mind.slowed = heavy(1);
      if (VERBS.on) {
        for (const s of all.values()) if (s.blown.length) s.blown = s.blown.filter(until => until > now);
        if (all.size) goesOver(adventure, who, all, gone);
      }
      if (gone || !all.size) world.on.delete(who);
    }
    const news = seen(adventure), told = JSON.stringify([news.on.map(o => [o.at[0], o.has.map(([e, n, ms, , level, , hot]) => [e, n, level ?? 0, hot ?? 0, Math.round((now + ms) / 500)])])]);
    if (told !== world.told) { world.told = told; const who = hitters?.length === 1 ? hitters[0] : undefined; if (who) afterMeeting(adventure, who, () => tell(adventure, news)); else tell(adventure, news); }
  },
};
/** How hot a fire looks, from 0 to 1. */
const hotOf = (adventure: Adventure, s: Stack, who: Enemy) => Math.round((WAYS.fire === 'bonfire' ? Math.min(1, heatAt(adventure, who) / BONFIRE.hottest) : WAYS.fire === 'torch' ? Math.min(1, torchOf(s) / TORCH.hottest) : warmth(adventure.now - s.lit)) * 20) / 20;
const levelled = (adventure: Adventure, who: Enemy, s: Stack, of: Element, now: number): [level?: number, gusts?: number[], hot?: number] => (FLASH.on && of === 'radiance' ? [1 + Math.min(FLASH.every - 1, Math.floor(s.over + 0.001)), s.blown.length ? s.blown.map(until => Math.round(until - now)) : undefined] : VERBS.on ? s.blown.length ? [levelOf(s), s.blown.map(until => Math.round(until - now)), BASES.fire && of === 'fire' ? hotOf(adventure, s, who) : undefined] : isBase() && of === 'fire' ? [1, [], Math.round(Math.min(1, s.many / rulesFor('fire', bendsOf(adventure, s.by)).most) * 20) / 20] : BASES.fire && of === 'fire' ? [1, [], hotOf(adventure, s, who)] : [1] : []);
function seen(adventure: Adventure): Extract<StacksNews, { t: 'on' }> {
  const { now } = adventure, all = [...worldOf(adventure).on].filter(([who]) => !isGone(adventure, who));
  return { t: 'on', on: all.map(([who, own]) => ({ at: markOf(who), has: [...own].filter(([, s]) => s.many > SPENT).map(([e, s]): Seen => [e, Math.ceil(s.many - 0.001), Math.round(s.until - now), rulesFor(e, bendsOf(adventure, s.by)).most, ...levelled(adventure, who, s, e, now)]) })) };
}
