// New wild plants for those that were picked, on land with areas: each sprouts somewhere else in the same area, never where the last one was. Numbers in rules/plenty.ts.
import type { Adventure } from '../adventure';
import { CLIMB_FREE, climbSpots } from '../climb';
import { WILD_KINDS, wildCrop, type WildKind } from '../crops';
import type { ItemId } from '../items';
import { far } from '../numbers';
import { FEW_NEAR_START, GLOWCAPS, GLOWCAPS_ROUND, hasPlenty, SPROUTS_APART, sproutsAfter } from '../plenty';
import type { Thing } from '../things';
import { placeOf, share } from './area-mix';
import { BUILT } from './dens';
import type { Feature } from './feature';
import { behindGrand, closedWithGear, hidden, hides } from './gathering';
import { isOut, purple } from './gathering-wide';
import { inHollow, open, spread, vineCovers, type Spot } from './gathering-spots';

/** What sprouts: a kind of wild crop, or one of these to pick up. */
type Sprout = WildKind | 'glowcap' | 'edelweiss';
const LYING = ['glowcap', 'edelweiss'] as const satisfies readonly ItemId[];
const isLying = (what: Sprout): what is (typeof LYING)[number] => (LYING as readonly string[]).includes(what);
const whatIs = (thing: Thing): Sprout | null => (wildCrop(thing) ? (thing.kind as WildKind) : thing.kind === 'pickup' && LYING.includes(thing.state.item as never) ? (thing.state.item as Sprout) : null);
/** Saved with a world: what is still to sprout, when, and where the last one was. And the places of glowcaps, with their area. */
type Due = [what: Sprout, at: number, x: number, z: number];
const DUE = 'sprouts:due', PLACES = 'sprouts:glowcaps', ROUND = 'sprouts:round';
const dueIn = (adventure: Adventure) => (adventure.recall(DUE) as Due[] | undefined) ?? [];
type Place = [area: string, x: number, z: number];
/** In tiles: how far from the last one, how far around it one looks, how far from people and from what they built. */
const AWAY = 12, AROUND = 90, UNSEEN = 14, BUILDINGS = 10;
/** How often one comes up beside another of its kind. All others stay this far from every one of them. */
const BESIDE = 0.15, ALONE = 8;
/** How many spots are tried in one step, and how often. */
const TRIES = 14, EVERY = 1000;
const round = (v: number) => Math.round(v * 100) / 100;
const about = ({ x, z }: Spot, from: number, to: number, random: () => number): Spot => { const turn = random() * Math.PI * 2, out = from + (to - from) * random(); return { x: round(x + Math.sin(turn) * out), z: round(z + Math.cos(turn) * out) }; };

/** Somebody picked this for good. */
export function picked(adventure: Adventure, thing: Thing) {
  const what = whatIs(thing);
  if (!what || !adventure.gear || !hasPlenty(adventure.land.map)) return;
  const all = dueIn(adventure), at = Math.max(adventure.now + sproutsAfter(isLying(what) ? what : null), ...all.filter(d => d[0] === what).map(d => d[1] + SPROUTS_APART));
  adventure.remember(DUE, [...all, [what, at, round(thing.x), round(thing.z)]]);
}
const same = (adventure: Adventure, what: Sprout) => (isLying(what) ? adventure.thingsOf('pickup').filter(t => t.state.item === what) : [...adventure.thingsOf(what)]);
/** Spots worth a look, a few in each step until one is right. */
function spotsFor(adventure: Adventure, what: Sprout, from: Spot): Spot[] {
  const { land } = adventure, random = () => adventure.random(), area = placeOf(land, from), all = same(adventure, what), tries = Array.from({ length: TRIES });
  if (what === 'glowcap') {
    // To the emptiest place of the area, but not back to the one where it was picked.
    const places = ((adventure.recall(PLACES) as Place[] | undefined) ?? []).filter(([of, x, z]) => of === area && far({ x, z }, from) > AWAY / 2).map(([, x, z]) => ({ x, z, has: all.filter(t => far(t, { x, z }) < 4).length })).filter(p => p.has < 4).sort((a, b) => a.has - b.has);
    return places.flatMap(p => Array.from({ length: 5 }, () => about(p, 0, 2.6, random)));
  }
  if (what === 'edelweiss' || what === 'wild_cloudberry') {
    const free = [...climbSpots(what === 'edelweiss' ? what : 'cloudberry'), ...[...CLIMB_FREE.values()].flat()].filter(s => far(s, from) < AROUND);
    return free.length ? tries.map(() => free[Math.floor(random() * free.length)]!) : [];
  }
  // Mostly on new ground, and now and then beside another of its kind.
  const beside = random() < BESIDE, patches = all.filter(t => far(t, from) > AWAY && far(t, from) < AROUND * 2 && all.filter(o => far(o, t) < 4).length < 2);
  return beside && patches.length ? tries.map(() => about(patches[Math.floor(random() * patches.length)]!, 1.3, 2.1, random)) : tries.map(() => about(from, AWAY, AROUND, random)).filter(s => all.every(t => far(t, s) > ALONE));
}
/** One more try for what is due. Says whether it sprouted. */
function sprout(adventure: Adventure, [what, , x, z]: Due): boolean {
  const { land } = adventure, { wild } = land.map, from = { x, z }, area = placeOf(land, from), mountain = what === 'edelweiss' || what === 'wild_cloudberry', purpleGround = inHollow(land, from) > 0.5;
  // Not near the start where there are enough already.
  const few = FEW_NEAR_START[what], isFull = few && same(adventure, what).filter(t => far(t, land.map.spawn) < few.within).length >= few.most;
  const spots = spotsFor(adventure, what, from).filter(s => !(isFull && far(s, land.map.spawn) < few.within) && far(s, from) >= (what === 'glowcap' ? AWAY / 2 : AWAY) && (mountain || (placeOf(land, s) === area && isOut(land, s) && !land.beyond(s.x, s.z) && (inHollow(land, s) > 0.5) === purpleGround && wild!.path(s.x, s.z) > 1.2 && wild!.shore(s.x, s.z) > 1 && (what === 'glowcap' || wild!.path(s.x, s.z) < 9))) && land.isFree(s.x, s.z, 0.5) && !hidden(land, s.x, s.z));
  if (!spots.length) return false;
  const closed = closedWithGear(adventure), behind = behindGrand(land), covered = vineCovers(land), people = [...adventure.players.values()], built = [...adventure.things.values()].filter(t => BUILT.includes(t.kind));
  const spot = spots.find(s => !closed.some(g => far(g, s) < g.radius + 0.5) && !behind(s) && !covered(s) && people.every(p => far(p, s) > UNSEEN) && built.every(t => far(t, s) > BUILDINGS));
  if (!spot) return false;
  adventure.clearGround(spot.x, spot.z);
  if (isLying(what)) adventure.add('pickup', spot.x, spot.z, { item: what }); else adventure.add(what, spot.x, spot.z);
  return true;
}
const looked = new WeakMap<Adventure, number>();
/** These are laid anew, so nothing is due any more for those that were picked. */
export const forgetDue = (adventure: Adventure, which: (what: string) => boolean) => { const due = dueIn(adventure), left = due.filter(([what]) => !which(what)); if (left.length < due.length) adventure.remember(DUE, left); };
/** Whether a world has its glowcaps in the newest groups already. */
export const hasGroups = (adventure: Adventure) => Array.isArray(adventure.recall(PLACES)) && adventure.recall(ROUND) === GLOWCAPS_ROUND;
export const forgetGroups = (adventure: Adventure) => { if (hasGroups(adventure)) adventure.remember(PLACES, false); };

/** The groups of glowcaps, instead of those that lay all over the Hollow. */
export function layGlowcaps(adventure: Adventure) {
  const { land } = adventure, { wild } = land.map;
  adventure.remember(ROUND, GLOWCAPS_ROUND);
  if (!wild?.hollow) { adventure.remember(PLACES, []); return; }
  forgetDue(adventure, isLying as (what: string) => boolean);
  for (const thing of adventure.thingsOf('pickup')) if (thing.state.item === 'glowcap') adventure.remove(thing);
  const free = open(land, closedWithGear(adventure), hides), covered = vineCovers(land), behind = behindGrand(land), clear = (s: Spot) => free(s) && !covered(s) && !behind(s), ground = purple(land, 281), places: Place[] = [], found: Spot[] = [];
  for (const [area, of] of Object.entries(GLOWCAPS)) {
    const within = 'within' in of ? of.within : Infinity, here = ground.filter(s => placeOf(land, s) === area && far(s, land.map.spawn) < within), off = here.filter(s => wild.path(s.x, s.z) > 7);
    const middles = share(land, off.length > 40 ? off : here, { [area]: of.places }, 283, clear, 60);
    middles.forEach((middle, i) => {
      places.push([area, middle.x, middle.z]);
      const group = [middle];
      for (let k = 0; k < 40 && group.length < (of.groups[i] ?? 0); k++) { const a = k * 2.4, out = 1.2 + k * 0.04, next = { x: round(middle.x + Math.sin(a) * out), z: round(middle.z + Math.cos(a) * out) }; if (group.every(g => far(g, next) >= 1.1) && clear(next)) group.push(next); }
      if (of.groups[i]) found.push(...group);
    });
    if ('beside' in of) found.push(...spread(here.filter(s => wild.path(s.x, s.z) < 3), of.beside, 20, 285, clear));
  }
  for (const { x, z } of found) { adventure.clearGround(x, z); adventure.add('pickup', x, z, { item: 'glowcap' }); }
  adventure.remember(PLACES, places);
}

export const sprouts: Feature = {
  gear: true,
  step(adventure) {
    const { now } = adventure;
    if (now - (looked.get(adventure) ?? 0) < EVERY || !hasPlenty(adventure.land.map)) return;
    looked.set(adventure, now);
    const all = dueIn(adventure), next = all.filter(([what, at]) => at <= now && (isLying(what) || WILD_KINDS.includes(what)));
    // A different one each time, so that one without room doesn't hold up the others.
    const one = next[Math.floor(adventure.random() * next.length)];
    if (one && sprout(adventure, one)) adventure.remember(DUE, dueIn(adventure).filter(d => d !== one));
  },
};
