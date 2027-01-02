// Which tiers live where, and when: Grunts close to the start of a new game, and more of the harder ones the further out a home is and the further a group has come.
// Only in worlds with gear, and never in the intro. The combat page has sliders for SPREAD and shows what comes of it (client/ui/features/spread-knobs.ts).
import type { Adventure } from '../adventure';
import { ROUND_MS } from '../daytime';
import { campAt } from '../camps-land';
import { climbAt, type ClimbId } from '../climb';
import { heartAt } from '../countries';
import { levelAtStep, levelThere, stepOf } from '../hard-places';
import type { Land } from '../land';
import { clamp, far, mix } from '../numbers';
import { hasWon, isPathOpen } from './ending';
import { isIntro } from './guide-steps';
import { isFrom, rankOf, TIER_IDS } from './kinds/ranks';
import { lateOpen } from './late';
import { levelOf } from './levels';
import { hasStorm } from './tower';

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
/** How much each says about how late it is: the three big bosses, the levels of who plays, and the days that somebody played, up to `days`. Levels count up to level 10, the highest when this was tuned. */
const LATER = { bosses: 0.45, levels: 0.35, played: 0.2, days: 15, grown: 9 } as const;
/** By danger: how often the leader of a home is a Scrapper and a Veteran. In between it goes over evenly, and the rest are Grunts. Nobody stronger leads one, because Tobias wants Elites and above only in camps and strongholds: alone, people beat hardly any home with an Elite. Only the high mountain after the Tollstorm has them, see STORMY. */
const BY_DANGER = [
  { from: 0, chances: [0, 0] },
  { from: 0.1, chances: [0.12, 0.05] },
  { from: 0.25, chances: [0.24, 0.24] },
  { from: 0.5, chances: [0.22, 0.53] },
  { from: 0.75, chances: [0.14, 0.73] },
  { from: 1, chances: [0.06, 0.87] },
] as const;
/** From this danger on Champions come above level 1, and where it is highest up to `most`. */
const HIGHER = { from: 0.75, most: 3 };

type Spot = { readonly x: number; readonly z: number };
/** Once the Tollstorm is beaten, the high mountain is for these levels, so that people have somewhere to grow strong enough for the bosses after it. Everything further down stays as it was. */
const AFTER_STORM: { readonly [area in ClimbId]?: number } = { firs: 11, lake: 11, crystal: 13, peaks: 15 };
/** The levels that there are after it, from the easiest on. */
const STORM_LEVELS = [11, 13, 15];
/** How often the leader is a Scrapper, a Veteran, an Elite, a Master and a Champion there, for levels 11, 13 and 15. Nobody leads as a Grunt there, and each level puts Champions one level higher. */
const STORMY = [
  [0.1, 0.25, 0.3, 0.2, 0.15],
  [0, 0.2, 0.3, 0.27, 0.23],
  [0, 0.1, 0.27, 0.3, 0.33],
] as const;
/** Somebody this near who hasn't beaten the Tollstorm keeps a home as it was, in tiles, because the way to it goes over the mountain. */
const SPARES = 46;
/** 0 for a home that is as hard as ever, and 1, 2 or 3 for one of level 11, 13 or 15. A camp with ground of its own stays 0: it has its own strength and its own XP. */
export function stormAt(adventure: Adventure, home: Spot): number {
  if (!adventure.gear || isIntro(adventure)) return 0;
  const area = climbAt(adventure.land.map, home.x, home.z), level = area && AFTER_STORM[area];
  if (!level || !lateOpen(adventure) || campAt(adventure.land.map, home.x, home.z)) return 0;
  return [...adventure.players.values()].some(p => far(p, home) < SPARES && !hasStorm(adventure, p)) ? 0 : STORM_LEVELS.indexOf(level) + 1;
}

/** So many times the XP for whoever beats those enemies, for levels 11, 13 and 15. Homes are far apart up there, and without it four people got more XP a minute from the easier ground below. With it they get more up there, and as much silk as elsewhere (`STORM=1 npm run balance:xp`). The last is lower, because enemies there give so much by themselves that the last level flew by (`AREAS=1 npm run balance:climb`). */
const STORM_XP = [1, 1.8, 2.6, 1.4] as const;
/** The same for homes in areas from this level on, which are further apart and harder than the meadows and gave less than those to whoever was right for them. */
const AREA_XP = [{ from: 8, times: 2 }, { from: 6, times: 1.25 }] as const;
/** So many times the XP for the enemies of a home, by where it is. Camps with ground of their own give XP of their own. */
export function homeXp(adventure: Adventure, home: Spot): number {
  const storm = stormAt(adventure, home);
  if (storm) return STORM_XP[storm] ?? 1;
  if (!adventure.gear || isIntro(adventure) || campAt(adventure.land.map, home.x, home.z)) return 1;
  const level = levelThere(adventure.land, home.x, home.z) ?? 1;
  return AREA_XP.find(({ from }) => level >= from)?.times ?? 1;
}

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
  return clamp(LATER.bosses * beaten / 3 + LATER.levels * Math.min(1, (level - 1) / LATER.grown) + LATER.played * Math.min(1, (daysOf(adventure) - 1) / LATER.days));
}

/** The ranks of those who live together, the leader first. more: they only join a home for the night, so no Champion leads them. storm: from `stormAt`. */
export function ranksAt(danger: number, many: number, random: () => number, more = false, storm = 0): number[] {
  let roll = random(), leads = 0;
  (storm ? STORMY[storm - 1]! : chancesAt(danger)).forEach((chance, i) => { if (!leads && (roll -= chance) < 0) leads = i + 1; });
  if (more) leads = Math.min(leads, TIER_IDS.indexOf('elite'));
  const follows = SPREAD.follows + SPREAD.more * danger, levels = 1 + (HIGHER.most - 1) * clamp((danger - HIGHER.from) / (1 - HIGHER.from)) + storm;
  return Array.from({ length: many }, (_, i) => {
    if (!i) return rankOf(TIER_IDS[leads]!, 1 + Math.floor(random() * levels));
    return leads && random() < follows ? 1 + Math.floor(random() * Math.min(3, Math.max(1, leads - 1))) : 0;
  });
}
/** So many steps (`stepOf`) harder than the area around it a homeland is beside its camps. */
const HEART = 1.5;
type Home = { readonly x: number; readonly z: number; readonly inHollow: boolean; readonly onMountain?: true };
/** The danger of a home of this world. way: how far it is from the start. */
export function dangerOf(adventure: Adventure, home: Home, way: number) {
  // Where areas have levels, those count and not the distance: level 1 is as easy as the start, and level 10 as hard as it gets.
  const level = home.onMountain && adventure.land.map.mountain !== 'climb' ? null : levelThere(adventure.land, home.x, home.z);
  // In a people's homeland it gets harder toward their camps.
  if (level !== null) return dangerAt(SPREAD.near + (SPREAD.far - SPREAD.near) * (stepOf(level) - 1 + HEART * heartAt(adventure.land.map, home.x, home.z)) / 6, lateIn(adventure));
  return dangerAt(way + (home.onMountain ? HARDER.mountain : home.inHollow ? HARDER.hollow : 0), lateIn(adventure));
}
/** About which level people should have for an enemy: that of the area it is in, and more from an Elite on. */
export const levelOfFoe = (land: Pick<Land, 'map'>, { x, z, rank }: { readonly x: number; readonly z: number; readonly rank: number }): number =>
  Math.max(levelThere(land, x, z) ?? 1, isFrom('elite', rank) ? levelAtStep(2 + rank) : 0);
/** The same as `ranksAt` for a home of this world. */
export function ranksFor(adventure: Adventure, home: Home, way: number, many: number, more = false): number[] {
  if (!adventure.gear || isIntro(adventure)) return Array.from({ length: many }, () => 0);
  return ranksAt(dangerOf(adventure, home, way), many, () => adventure.random(), more, stormAt(adventure, home));
}
