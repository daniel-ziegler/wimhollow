// For trying the hunting grounds (hunts.ts): brings somebody to one, with all of its homes full, and counts what falls there. A server never calls this.
import type { Adventure } from '../adventure';
import { far } from '../numbers';
import type { Player } from '../world';
import { densOf, impsIn, KILLED } from './combat';
import { DENS, type Den } from './dens';
import { wearAll, wornBy } from './gear';
import { HUNT_BACK } from './hunts';
import type { ImpKind } from './kinds';
import { TIER_IDS, tierOf } from './kinds/ranks';

/** Two in the forest, one in the Mushroom Hollow and one on the mountain. */
export const HUNT_TRIES = ['cub', 'imp', 'whirl', 'fleecer'] as const satisfies readonly ImpKind[];
export type HuntTry = (typeof HUNT_TRIES)[number];
export const isHuntTry = (value: unknown): value is HuntTry => HUNT_TRIES.some(kind => kind === value);
/** The stage of the game (stages.ts) whose gear and progress people have there. */
export const HUNT_STAGE = 'bellwether';
/** hunt: the kind that is counted. beaten: how many of it by tier, from Grunt to Champion. others: everything else that fell. next: the way to the closest home with somebody in it, in tiles, or how many seconds until one fills up. */
export interface HuntNews { readonly hunt: HuntTry; readonly beaten: readonly number[]; readonly others: number; readonly next: { readonly x: number; readonly z: number; /** A stronghold, for several people. */ readonly big: boolean } | { readonly in: number } }

const counts = new WeakMap<Adventure, { kind: HuntTry; beaten: number[]; others: number; seen: Set<number>; player: Player; /** The stronghold they were brought to: the arrow leads there until it falls. */ aim?: Den }>();
const homesOf = (adventure: Adventure, kind: HuntTry) => densOf(adventure).all.filter(d => d.hunt && d.kind === kind);
/** Somebody who stands in a home is looking for the one after it. */
const HERE = 5;
function nextFor(adventure: Adventure, kind: HuntTry, player: Player): HuntNews['next'] {
  const homes = homesOf(adventure, kind).filter(d => far(d, player) > HERE), lived = new Set([...impsIn(adventure).values()].flatMap(i => (i.state !== 'dead' ? [i.troupe.band as unknown] : [])));
  const aim = counts.get(adventure)?.aim, full = aim && (lived.has(aim) || adventure.now >= aim.due) ? aim : homes.filter(d => lived.has(d) || (adventure.now >= d.due && far(d, player) > DENS.people)).sort((a, b) => far(a, player) - far(b, player))[0];
  return full ? { x: full.x - player.x, z: full.z - player.z, big: densOf(adventure).strong(full) !== null } : { in: Math.max(0, Math.min(...homes.map(d => (d.due > adventure.now ? d.due : adventure.now + HUNT_BACK))) - adventure.now) / 1000 };
}
export function tellHunt(adventure: Adventure) {
  const c = counts.get(adventure);
  if (c) adventure.news('testing', { hunt: c.kind, beaten: [...c.beaten], others: c.others, next: nextFor(adventure, c.kind, c.player) } satisfies HuntNews);
}
// It is called once for each person who helped.
KILLED.push((adventure, _, imp) => {
  const c = counts.get(adventure);
  if (!c || c.seen.has(imp.id)) return;
  c.seen.add(imp.id);
  if (imp.kind === c.kind) c.beaten[TIER_IDS.indexOf(tierOf(imp.rank ?? 0))]!++; else c.others++;
  tellHunt(adventure);
});

/** Lets a friend join that the computer plays. They get the level and the main hand of whoever they follow, but none of their patches. */
export function readyFriend(adventure: Adventure, leader: Player, friend: Player) {
  for (const kept of ['levels:xp', 'levels:shrines']) { const has = adventure.recall(`${kept}:${adventure.key(leader)}`); if (has != null) adventure.remember(`${kept}:${adventure.key(friend)}`, has); }
  adventure.joined(friend);
  const { weapon, boots } = wornBy(adventure, leader);
  for (const item of [weapon, boots]) if (item && !adventure.bag(friend)[item]) adventure.give(friend, { [item]: 1 });
  wearAll(adventure, friend, { ...(weapon && { weapon }), ...(boots && { boots }) });
}

/** How far from the sign they arrive, in tiles: they see it, and nobody there sees them yet. */
const OUTSIDE = 19;
/** It is whole and as it is before anyone came. */
const refill = (home: Den) => { home.due = 0; home.short = false; home.used = false; };
/** As if night fell: every camp that was beaten comes back at once, where nobody is near. */
export function nightFalls(adventure: Adventure) { const dens = densOf(adventure); for (const d of dens.all) if (d.short && dens.isCamp(d)) d.due = adventure.now; tellHunt(adventure); }
/** To the edge of the closest stronghold of the kind that is hunted, and it is full again. Whoever follows comes along. */
export function toStronghold(adventure: Adventure) {
  const c = counts.get(adventure);
  if (!c) return;
  const { player } = c, home = homesOf(adventure, c.kind).filter(d => densOf(adventure).strong(d)).sort((a, b) => far(a, player) - far(b, player))[0];
  if (!home) return;
  refill(home); c.aim = home;
  const all = Array.from({ length: 24 }, (_, i) => { const turn = i / 24 * Math.PI * 2; return { x: home.x + Math.sin(turn) * OUTSIDE, z: home.z + Math.cos(turn) * OUTSIDE }; }).filter(at => adventure.land.isFree(at.x, at.z, 0.4)), { x, z } = all.sort((a, b) => far(a, player) - far(b, player))[0] ?? home;
  for (const p of adventure.players.values()) adventure.moveTo(p, x, z);
  tellHunt(adventure);
}

export function tryHunt(adventure: Adventure, player: Player, kind: HuntTry) {
  const homes = homesOf(adventure, kind);
  if (!homes.length) return;
  const middle = { x: homes.reduce((sum, d) => sum + d.x, 0) / homes.length, z: homes.reduce((sum, d) => sum + d.z, 0) / homes.length };
  for (const home of homes) refill(home);
  // At the outermost home, which stays empty while somebody stands in it.
  const { x, z } = homes.reduce((a, b) => (far(b, middle) > far(a, middle) ? b : a));
  adventure.moveTo(player, x, z);
  counts.set(adventure, { kind, beaten: TIER_IDS.map(() => 0), others: 0, seen: new Set(), player });
  tellHunt(adventure);
}
