// What every boss does the same way, the Wartlock too. Each has its own numbers.
import type { Adventure } from '../../adventure';
import { STEP_MS, WALK_SPEED } from '../../config';
import { ITEMS, type ItemId, type RecipeId } from '../../items';
import type { Land } from '../../land';
import { far } from '../../numbers';
import { WITH_PENDANT } from '../../teaches';
import type { Player } from '../../world';
import { easeOut } from '../kinds/roomy';
import { hadPendant } from '../patch-steps';
import { wayAround } from '../way';
import { ahead, turnTo, wayTo, type Spot } from './marks';

/** In their harder fights, which the Tollstorm and the Seamantis have so far, bosses have more armor: it `stops` this part of every blow on top of the usual. It is off while they are stunned, which lasts `stunned` seconds there, so that a stun is worth a lot more. */
export const GUARD = { stops: 0.2, stunned: 5, /** What fills a part of the bar, however long it is, does this much of it. */ sparks: 0.3 };
/** Between their big attacks, bosses in their harder fights run after whoever they are angriest at and swing at them, for about as long as those attacks take. Tobias wants fights with bosses to go that way: this half is for the tank to hold out, and the other half is for everyone to dodge.
 * Nothing on the ground shows a swing, only how the boss draws back, and it turns along until just before, so walking doesn't help. A dash at the right moment does, and armor and health make it bearable.
 * most: for how many seconds at once. speed: of its run, in tiles a second. Someone walks at 4.4. lands, locks, lasts: of one swing, in seconds, and how long before it lands it stops turning. arc: to each side. */
export const CHASE = { on: true, most: 6, speed: 6.2, lands: 0.5, locks: 0.05, lasts: 1, arc: 1.1 };
/** How far each one's swing reaches from its middle, what it does, how much of the time between two stuns it runs after people (`share`: the Wartlock's large attacks come as often as before, and the Tollstorm's a little less often), for how many seconds at least, and how much slower than CHASE says it is. The Wartlock also has its own `locks`, and `rests` for so many seconds after it ran, the moment to strike or catch one's breath: in half a second average players got out of almost none of its swings, which did two thirds of all harm, and people meet it early. The Seamantis is the first boss, so hers are weaker and slower. */
export const SWINGS = { wartlock: { reach: 4.1, hurts: 58, share: 0.35, least: 1, slower: 1.6, locks: 0.2, rests: 1.2 }, seamantis: { reach: 3.4, hurts: 16, share: 0.45, least: 1.6, slower: 1.2 }, bellwether: { reach: 4.2, hurts: 42, share: 0.42, least: 1.6, slower: 1.5, locks: 0.2 }, knightshift: { reach: 3, hurts: 26, share: 0.3, least: 1.2, slower: 1.1 }, snufferer: { reach: 4.5, hurts: 32, share: 0.3, least: 1.4, slower: 1.25 } };
/** How long it runs after someone, after an attack that took `spent` seconds. */
export const chaseAfter = (spent: number, { share, least }: { share: number; least: number }) => steps(Math.min(CHASE.most, Math.max(least, spent * share / Math.max(0.05, 1 - share))));
/** How fast it runs after someone this far away: faster the further they are, so that nobody gets away for good. */
export const chaseSpeed = (away: number, slower: number) => Math.min(9, CHASE.speed / slower + Math.max(0, away - 4) * 0.8);
export const steps = (seconds: number) => Math.round((seconds * 1000) / STEP_MS);
export const seconds = (count: number) => (count * STEP_MS) / 1000;
/** At home it looks at whoever watches the screen. */
export const HOMEWARD = Math.PI / 4;

/** What someone is told about the part that a boss dropped. The recipe of its patch comes with the first pendant (`WITH_PENDANT`) or a later step of the patches (patch-order.ts), so for some people it isn't there yet. */
export const aboutPart = (adventure: Adventure, player: Player, whose: 'Its' | 'Her', part: ItemId, patch: ItemId & RecipeId) =>
  adventure.hasLearned(player, patch) || ((WITH_PENDANT as readonly RecipeId[]).includes(patch) && hadPendant(adventure, player)) ? `${whose} ${ITEMS[part].name} makes ${ITEMS[patch].name}, a patch. You can craft it anywhere.` : `Keep ${whose.toLowerCase()} ${ITEMS[part].name}. It goes into ${ITEMS[patch].name}, a patch that you learn later.`;

/** So close to where a boss lives, in tiles, it waits for people to step aside before it comes back, and for so many seconds. Then its body moves them aside, or it would never come while a friend waits for it right there. */
const ASIDE = { near: 3, waits: 8 } as const;
/** From how near its place, in tiles, someone hears when it is back, and how far they have to go to hear it again. */
const HEARS = { near: 11, again: 30 } as const;
/** Since when it waits for someone to step aside, by its name, and who heard already when it is back. */
const waits = new WeakMap<Adventure, Map<string, number>>(), told = new WeakMap<Player, Set<string>>();
/** Until when each boss is away, as last seen here, by its name. Whoever has beaten it and stands there as it goes saw it, so they aren't told. */
const falls = new WeakMap<Adventure, Map<string, number>>();
/** Whether someone has what wakes a boss, for the first time or because they want to beat it again. */
export type Wakes = 'first' | 'again' | null;
/** Whether a boss that was beaten can come back to its place now. Whoever comes there meanwhile and could wake it is told how long that takes, also if they have beaten it before. */
export function comesBack(adventure: Adventure, name: string, home: Spot, back: number, wakes: (player: Player) => Wakes): boolean {
  const { now } = adventure, players = [...adventure.players.values()], since = waits.get(adventure) ?? waits.set(adventure, new Map()).get(adventure)!;
  if (now < back) {
    since.delete(name);
    const seen = falls.get(adventure) ?? falls.set(adventure, new Map()).get(adventure)!, isNew = seen.get(name) !== back;
    seen.set(name, back);
    for (const p of players) {
      const heard = told.get(p) ?? told.set(p, new Set()).get(p)!, away = far(p, home);
      if (away > HEARS.again) heard.delete(name);
      const how = wakes(p);
      if (isNew && how === 'again' && away <= HEARS.again) heard.add(name);
      if (away > HEARS.near || heard.has(name) || !how) continue;
      heard.add(name);
      const minutes = Math.ceil((back - now) / 60_000);
      adventure.say(p, `The boss here was beaten a short while ago. It comes back in ${minutes > 1 ? `${minutes} minutes` : 'a minute'}.`);
    }
    return false;
  }
  if (players.some(p => far(p, home) < ASIDE.near)) {
    if (!since.has(name)) since.set(name, now);
    if (now - since.get(name)! < ASIDE.waits * 1000) return false;
  }
  since.delete(name);
  return true;
}

/** So much of their usual harm the harder Wartlock and Tollstorm do to one (only the Tollstorm, as the Wartlock has a fight of its own for one), two, three, and four or more people: with neither somebody who has a shield nor somebody who has a weapon that heals friends, with one of the two, and with both. Without it well played groups of two or three never won, whoever was in them, and four only with both, and somebody alone in a world for friends was down within seconds. Two and three are easier at the Tollstorm than it takes for good players, because strangers come with few patches and careless layouts (`npm run balance:story`). With it three or four win about half to three quarters of their fights (`FIERCE=1 LOSE=1 GEAR=first WHO=goodfighters3,threet,threeh,three ONLY=toad npm run balance:allies`). */
export type Lacks = { readonly [crowd: number]: readonly [neither: number, one: number, both: number] };
export const LACKS: Lacks = { 1: [0.15, 0.12, 0.12], 2: [0.13, 0.17, 0.22], 3: [0.19, 0.27, 0.36], 4: [0.24, 0.36, 0.5] };
/** See LACKS. helpers: as `Helpers` counts them, or -1 before anybody looked. */
export const lacking = (crowd: number, helpers: number, lacks = LACKS): number => (helpers < 0 ? 1 : lacks[Math.min(4, crowd)]?.[helpers] ?? 1);

/** How many players are near a point, also those who are knocked out. */
export const crowdAt = (players: Iterable<Player>, at: Spot, within: number) => [...players].filter(p => far(p, at) < within).length;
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
