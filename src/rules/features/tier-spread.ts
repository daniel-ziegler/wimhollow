// Which tiers live where: Grunts close to the start, and harder ones the further out a home is. Only in worlds with gear.
import type { Adventure } from '../adventure';
import { mix } from '../numbers';
import { isIntro } from './guide-steps';
import { anyRank, TIER_IDS } from './kinds/ranks';

/** By tiles from the start: how often the leader of a home is a Veteran, an Elite and a Champion. In between it goes over evenly, and the rest are Grunts. */
const BY_WAY = [
  { from: 60, chances: [0, 0, 0] },
  { from: 120, chances: [0.06, 0, 0] },
  { from: 200, chances: [0.24, 0.04, 0] },
  { from: 320, chances: [0.34, 0.12, 0.015] },
  { from: 500, chances: [0.4, 0.22, 0.05] },
  { from: 700, chances: [0.42, 0.3, 0.1] },
] as const;
/** The Mushroom Hollow and the mountain are harder than their way there: they count as this much further out. */
const HARDER = { hollow: 60, mountain: 120 } as const;
/** Everyone else in a home is at least one tier below its leader, and that only this often. */
const FOLLOWS = 0.35;

export function chancesAt(way: number): readonly number[] {
  const next = BY_WAY.findIndex(b => way < b.from);
  if (next === 0) return BY_WAY[0].chances;
  if (next < 0) return BY_WAY.at(-1)!.chances;
  const a = BY_WAY[next - 1]!, b = BY_WAY[next]!, t = (way - a.from) / (b.from - a.from);
  return a.chances.map((chance, i) => mix(chance, b.chances[i]!, t));
}
/** The ranks of those who grow in a home, the leader first. way: how far it is from the start. */
export function ranksFor(adventure: Adventure, home: { inHollow: boolean; onMountain?: true }, way: number, many: number): number[] {
  const random = () => adventure.random();
  if (!adventure.gear || isIntro(adventure)) return Array.from({ length: many }, () => 0);
  const chances = chancesAt(way + (home.onMountain ? HARDER.mountain : home.inHollow ? HARDER.hollow : 0));
  let roll = random(), leads = 0;
  chances.forEach((chance, i) => { if (!leads && (roll -= chance) < 0) leads = i + 1; });
  return Array.from({ length: many }, (_, i) => { const tier = i ? leads > 1 && random() < FOLLOWS ? leads - 1 : 0 : leads; return anyRank(TIER_IDS[tier]!, random); });
}
