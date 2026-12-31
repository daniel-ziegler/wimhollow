// Which tiers live where, and when: Grunts close to the start of a new game, and more of the harder ones the further out a home is and the further a group has come.
// Only in worlds with gear, and never in the intro. The combat page has sliders for SPREAD and shows what comes of it (client/ui/features/spread-knobs.ts).
import type { Adventure } from '../adventure';
import { ROUND_MS } from '../daytime';
import { levelThere } from '../hard-places';
import type { Land } from '../land';
import { clamp, mix } from '../numbers';
import { hasWon, isPathOpen } from './ending';
import { isIntro } from './guide-steps';
import { isFrom, rankOf, TIER_IDS } from './kinds/ranks';
import { levelOf, MOST_LEVEL } from './levels';

/** How far out and how late are both from 0 to 1, and together they give the danger of a home, also from 0 to 1. */
export const SPREAD = {
  /** Up to `near` tiles from the start distance counts nothing, and from `far` on all of it. */
  near: 60, far: 600,
  /** The danger of the furthest homes in a new game, of the closest late in it, and what the two together add on top. */
  out: 0.5, late: 0.18, both: 0.32,
  /** Everyone but the leader of a home is above a Grunt too, but on a lower step than the leader and never above an Elite, this often, and more often by `more` where danger is highest. The rest are Grunts. */
  follows: 0.3, more: 0.55,
};
/** The Mushroom Hollow and the mountain are harder than their way there: they count as this many tiles further out. */
const HARDER = { hollow: 60, mountain: 300 } as const;
/** How much each says about how late it is: the three big bosses, the levels of who plays, and the days that somebody played, up to `days`. */
const LATER = { bosses: 0.45, levels: 0.35, played: 0.2, days: 15 } as const;
/** By danger: how often the leader of a home is a Scrapper, a Veteran, an Elite, a Master and a Champion. In between it goes over evenly, and the rest are Grunts. */
const BY_DANGER = [
  { from: 0, chances: [0, 0, 0, 0, 0] },
  { from: 0.1, chances: [0.12, 0.05, 0, 0, 0] },
  { from: 0.25, chances: [0.24, 0.19, 0.05, 0, 0] },
  { from: 0.5, chances: [0.22, 0.28, 0.17, 0.06, 0.02] },
  { from: 0.75, chances: [0.14, 0.26, 0.24, 0.14, 0.09] },
  { from: 1, chances: [0.06, 0.19, 0.27, 0.21, 0.2] },
] as const;
/** From this danger on Champions come above level 1, and where it is highest up to `most`. */
const HIGHER = { from: 0.75, most: 3 };

/** way: tiles from the start. late: from 0 to 1. */
export function dangerAt(way: number, late: number): number {
  const out = clamp((way - SPREAD.near) / Math.max(1, SPREAD.far - SPREAD.near));
  return clamp(SPREAD.out * out + SPREAD.late * late + SPREAD.both * out * late);
}
export function chancesAt(danger: number): readonly number[] {
  const next = BY_DANGER.findIndex(b => danger < b.from);
  if (next < 0) return BY_DANGER.at(-1)!.chances;
  const a = BY_DANGER[next - 1]!, b = BY_DANGER[next]!, t = (danger - a.from) / (b.from - a.from);
  return a.chances.map((chance, i) => mix(chance, b.chances[i]!, t));
}

/** The days that somebody played, and which was the last. Real days pass much faster than those, because time goes on while nobody plays. */
const DAYS = 'tiers:days';
function daysOf(adventure: Adventure): number {
  const kept = adventure.recall(DAYS), [days, last] = Array.isArray(kept) ? kept.map(Number) as [number, number] : [0, -1], today = Math.floor(adventure.now / ROUND_MS);
  if (today === last) return days;
  adventure.remember(DAYS, [days + 1, today]);
  return days + 1;
}
/** How far the group has come, from 0 for a new game to 1. */
export function lateIn(adventure: Adventure): number {
  const people = [...adventure.players.values()];
  // A boss that was beaten once has a note of when it comes back (`backAt` in bosses/boss.ts), which stays.
  const beaten = Number(isPathOpen(adventure) || people.some(p => hasWon(adventure, p))) + ['seamantis:back', 'bellwether:back'].filter(note => adventure.recall(note) !== undefined).length;
  const level = people.length ? people.reduce((sum, p) => sum + levelOf(adventure, p), 0) / people.length : 1;
  return clamp(LATER.bosses * beaten / 3 + LATER.levels * (level - 1) / (MOST_LEVEL - 1) + LATER.played * Math.min(1, (daysOf(adventure) - 1) / LATER.days));
}

/** The ranks of those who live together, the leader first. more: they only join a home for the night, so no Champion leads them. */
export function ranksAt(danger: number, many: number, random: () => number, more = false): number[] {
  let roll = random(), leads = 0;
  chancesAt(danger).forEach((chance, i) => { if (!leads && (roll -= chance) < 0) leads = i + 1; });
  if (more) leads = Math.min(leads, TIER_IDS.indexOf('elite'));
  const follows = SPREAD.follows + SPREAD.more * danger, levels = 1 + (HIGHER.most - 1) * clamp((danger - HIGHER.from) / (1 - HIGHER.from));
  return Array.from({ length: many }, (_, i) => {
    if (!i) return rankOf(TIER_IDS[leads]!, 1 + Math.floor(random() * levels));
    return leads && random() < follows ? 1 + Math.floor(random() * Math.min(3, Math.max(1, leads - 1))) : 0;
  });
}
type Home = { readonly x: number; readonly z: number; readonly inHollow: boolean; readonly onMountain?: true };
/** The danger of a home of this world. way: how far it is from the start. */
export function dangerOf(adventure: Adventure, home: Home, way: number) {
  // Where areas have levels, those count and not the distance: level 1 is as easy as the start, and level 7 as hard as it gets.
  const level = home.onMountain && adventure.land.map.mountain !== 'climb' ? null : levelThere(adventure.land, home.x, home.z);
  if (level !== null) return dangerAt(SPREAD.near + (SPREAD.far - SPREAD.near) * (level - 1) / 6, lateIn(adventure));
  return dangerAt(way + (home.onMountain ? HARDER.mountain : home.inHollow ? HARDER.hollow : 0), lateIn(adventure));
}
/** About which level people should have for an enemy: that of the area it is in, and more from an Elite on. */
export const levelOfFoe = (land: Pick<Land, 'map'>, { x, z, rank }: { readonly x: number; readonly z: number; readonly rank: number }): number =>
  Math.max(levelThere(land, x, z) ?? 1, isFrom('elite', rank) ? 2 + rank : 0);
/** The same as `ranksAt` for a home of this world. */
export function ranksFor(adventure: Adventure, home: Home, way: number, many: number, more = false): number[] {
  if (!adventure.gear || isIntro(adventure)) return Array.from({ length: many }, () => 0);
  return ranksAt(dangerOf(adventure, home, way), many, () => adventure.random(), more);
}
