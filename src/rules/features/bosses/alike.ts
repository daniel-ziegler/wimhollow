// What every boss does the same way, the Wartlock too. Each has its own numbers.
import type { Adventure } from '../../adventure';
import { STEP_MS, WALK_SPEED } from '../../config';
import { ITEMS, type ItemId, type RecipeId } from '../../items';
import type { Land } from '../../land';
import { far } from '../../numbers';
import type { Player } from '../../world';
import { easeOut } from '../kinds/roomy';
import { wayAround } from '../way';
import { ahead, turnTo, wayTo, type Spot } from './marks';

export const steps = (seconds: number) => Math.round((seconds * 1000) / STEP_MS);
export const seconds = (count: number) => (count * STEP_MS) / 1000;
/** At home it looks at whoever watches the screen. */
export const HOMEWARD = Math.PI / 4;

/** What someone is told about the part that a boss dropped. The recipe of its patch comes with a later step of the patches (patch-order.ts), so for most people it isn't there yet. */
export const aboutPart = (adventure: Adventure, player: Player, whose: 'Its' | 'Her', part: ItemId, patch: ItemId & RecipeId) =>
  adventure.hasLearned(player, patch) ? `${whose} ${ITEMS[part].name} makes ${ITEMS[patch].name}, a patch, at a workbench.` : `Keep ${whose.toLowerCase()} ${ITEMS[part].name}. It goes into ${ITEMS[patch].name}, a patch that you learn later.`;

/** How many players are near a point, also those who are knocked out. */
export const crowdAt = (players: Iterable<Player>, at: Spot, within: number) => [...players].filter(p => far(p, at) < within).length;
/** Whoever meets the Wartlock at home for the first time finds it with only this part of its `health` (`meets` in toad.ts), as the Seamantis is gentle with GENTLE.
 * on: every fight with it or the Bellwether counts as the first. Only the combat lab has a switch for that. The game doesn't ask yet who has met the Bellwether. */
export const FIRST = { on: false, health: 0.6 };
export const gently = (health: number) => (FIRST.on ? Math.round(health * FIRST.health) : health);
/** Its health for so many people. */
export const healthFor = (alone: number, crowd: number, more: number) => Math.round(alone * (1 + more * (crowd - 1)));
/** For how many people it is made now, and for how many steps there have been fewer. It grows as soon as someone comes near, and shrinks once they have been away for `gone` seconds. */
export function crowdNow({ crowd, fewer }: { crowd: number; fewer: number }, near: number, around: number, gone: number): { crowd: number; fewer: number } {
  const less = around < crowd ? fewer + 1 : 0, now = near > crowd ? near : less >= steps(gone) ? around : crowd;
  return { crowd: now, fewer: now === crowd ? less : 0 };
}

/** One of these, each as likely as its number. There has to be one. */
export function pickOne<T>(all: readonly (readonly [T, number])[], random: () => number): T {
  let roll = random() * all.reduce((sum, [, n]) => sum + n, 0);
  return (all.find(([, n]) => (roll -= n) < 0) ?? all[0]!)[0];
}
/** How many steps it pauses after an attack that took `spent` seconds. A slower `pace` only makes the pause longer. */
export function pauseAfter(spent: number, { from, to, hurries, most }: { from: number; to: number; hurries: number; most: number }, weak: boolean, pace: number, random: () => number): number {
  const short = (from + (to - from) * random()) * (weak ? hurries : 1), long = Math.min(spent, most);
  return steps((long + short) / pace - long);
}

export const turned = (facing: number, way: number, most: number) => facing + Math.min(most, Math.max(-most, turnTo(facing, way)));
/** Where it walks to get around something, and until which step. */
export type Via = Spot & { until: number };
/** The way around whatever is between. It looks again a few times a second. */
export const viaTo = (land: Land, at: Spot, to: Spot, via: Via | null, step: number): Via => !via || step >= via.until || far(at, via) < 0.2 ? { ...wayAround(land, at, to), until: step + 6 } : via;
/** Moves it for one step, around trees. It keeps looking the same way, and never gets further than `reach` from its home. person: see `Land.walk`. */
export function goOn(land: Land, body: Spot & { facing: number }, way: number, speed: number, bulk: number, home: Spot | null, reach: number, person = false) {
  const { facing } = body, parts = Math.ceil(speed / WALK_SPEED), long = speed / WALK_SPEED / parts;
  for (let i = 0; i < parts; i++) land.walk(body, { dx: Math.sin(way) * long, dz: Math.cos(way) * long }, person);
  easeOut(land, body, bulk, speed * STEP_MS / 1000);
  body.facing = facing;
  if (home && far(body, home) > reach) { const back = ahead(home, wayTo(home, body), reach); body.x = back.x; body.z = back.z; }
}
