// Dangerous nights, only in worlds with gear and areas: three times as many wild enemies, who roam further and notice people sooner (dens.ts and imps.ts).
// They begin once the group can build stone walls and a lantern, because a home with both is where nobody bothers people (rules/homes.ts). Wim says so before it gets dark.
// For now they are off, because Becca paused them: see NIGHTS.
// The first of them is gentler: any light keeps enemies out of its shine, without walls.
import type { Adventure } from '../adventure';
import { phaseAt, ROUND_MS } from '../daytime';
import { homesOf, litOf } from '../homes';
import type { Land } from '../land';
import type { Spot } from '../spots';
import { arrivalOn } from '../waterfall';
import type { Feature } from './feature';
import { hasReached, isIntro } from './guide-steps';

/** Whether nights are dangerous. While this is off, enemies are the same by day and at night, no light or home keeps them out, and Wim says none of his words about it. Pages made for trying a night (night-try.ts) turn it on for themselves. */
export const NIGHTS = { on: false };
/** Distances are in tiles, times in milliseconds. */
export const NIGHT = {
  /** How much further people are followed from an enemy's home, and never further than `most`. */
  roam: 1.8, most: 28,
  /** How much sooner it notices people, and how much longer it keeps after them. */
  sight: 1.3, lose: 1.25,
  /** Those who bother nobody by day notice whoever comes this near. */
  wary: 3.5,
  /** How far from its home it strolls. By day it is 3. */
  strolls: 13,
  /** Nobody comes closer to where people arrive, or to the sand of a beach. */
  start: 13, beach: 3,
  /** So many times as many live in each home. The extra ones grow this far from its middle. */
  times: 3, from: 2.5, to: 8,
  /** They wander off one by one, from this long before dawn and spread over so long, and are gone once nobody is within `leave`. */
  goes: { before: 60_000, over: 150_000 }, leave: 20,
  /** Those who see someone on safe ground from `sees` away stay around there, `most` of them for each person. They stroll between `near` and `far` from that person. Once they come out, each of them takes up to `slow` to notice. */
  prowl: { sees: 12, most: 8, near: 5, far: 14, slow: 3500 },
  /** Wim's warning: how long before dusk, on how many evenings, and on the longer first trail how long after people learned to build. */
  warns: 60_000, evenings: 3, onTrail: 20_000,
} as const;
export type NightNews = { says: 'lantern' | 'walls' | 'dusk' | 'home' };

const canBuild = (adventure: Adventure) => adventure.knows('stone_wall') && adventure.knows('lantern');
const EVENINGS = 'night:evenings', LAST = 'night:evening', TRAIL = 'night:trail', HOME = 'night:home', FIRST = 'night:first', WALLS = 'night:walls';
/** The number of the first dangerous night, or null before Wim spoke of it. Groups from before there was a gentle one are past it. */
function firstOf(adventure: Adventure): number | null {
  const first = adventure.recall(FIRST);
  return first !== undefined ? Number(first) : adventure.recall(EVENINGS) || adventure.recall(HOME) ? -1 : null;
}
/** Makes the night of this round of the day the first one. */
export const beginNights = (adventure: Adventure) => adventure.remember(FIRST, Math.floor(adventure.now / ROUND_MS));
/** Which night it is, or null while it is none, or a mild one from before people can build, or were told. On the longer first trail it is dark when the story says so (client/story-light.ts), not by the clock. */
export function nightNow(adventure: Adventure): number | null {
  if (!NIGHTS.on || !adventure.gear || !adventure.land.map.places || !canBuild(adventure)) return null;
  if (isIntro(adventure)) return hasReached(adventure, 'mantis') ? 0 : null;
  return phaseAt(adventure.now).phase === 'night' && firstOf(adventure) !== null ? Math.floor(adventure.now / ROUND_MS) : null;
}
const NOWHERE: ReadonlySet<string> = new Set();
/** The ground where no wild enemy goes: safe homes, and in the first night also whatever a light shines on. The dark part of the longer first trail counts as the first night. */
export function safeGround(adventure: Adventure): ReadonlySet<string> {
  if (!NIGHTS.on) return NOWHERE;
  const { phase } = phaseAt(adventure.now), first = firstOf(adventure), evening = Math.floor(adventure.now / ROUND_MS);
  // It lasts through dawn, or whoever waited around the light would come in while they are still there.
  const gentle = isIntro(adventure) ? nightNow(adventure) !== null : first !== null && canBuild(adventure) && ((phase === 'night' && evening === first) || (phase === 'dawn' && evening === first + 1));
  return gentle ? litOf(adventure) : homesOf(adventure);
}
/** Whether the extra ones of the night begin to go, or are gone. */
export function isEnding(adventure: Adventure): boolean {
  if (nightNow(adventure) === null) return true;
  const { passed, lasts } = phaseAt(adventure.now);
  return !isIntro(adventure) && lasts - passed <= NIGHT.goes.before;
}
/** Where no enemy goes at night, or it would wait for people who just arrived, or stand on a beach. */
export const isKept = ({ map }: Land, at: Spot) => [map.spawn, arrivalOn(map)].some(s => Math.hypot(s.x - at.x, s.z - at.z) < NIGHT.start)
  || (map.wild?.coast?.beaches.some(b => Math.hypot(b.x - at.x, b.z - at.z) < b.wide + NIGHT.beach) ?? false);

/** When the group on the first trail learned to build, in each world. */
const learned = new WeakMap<Adventure, number>();
const say = (adventure: Adventure, says: NightNews['says']) => { const news: NightNews = { says }; adventure.news('night', news); };

export const night: Feature = {
  gear: true,
  step(adventure) {
    if (!NIGHTS.on || !adventure.land.map.places || !canBuild(adventure)) return;
    const { now } = adventure, safe = homesOf(adventure).size > 0, first = firstOf(adventure);
    if (safe && !adventure.recall(HOME)) { if (first === null) beginNights(adventure); adventure.remember(HOME, true); say(adventure, 'home'); return; }
    if (safe) return;
    if (isIntro(adventure)) {
      if (!learned.has(adventure)) learned.set(adventure, now);
      if (adventure.recall(TRAIL) || now - learned.get(adventure)! < NIGHT.onTrail) return;
      adventure.remember(TRAIL, true); beginNights(adventure); say(adventure, 'lantern');
      return;
    }
    const { phase, passed, lasts } = phaseAt(now), evening = Math.floor(now / ROUND_MS), told = Number(adventure.recall(EVENINGS) ?? 0);
    if (first === null) {
      if (phase !== 'dusk' && !(phase === 'day' && lasts - passed <= NIGHT.warns)) return;
      beginNights(adventure); say(adventure, 'lantern');
      return;
    }
    if (evening === first || phase === 'dawn') return;
    // The morning after, because from now on a light alone isn't enough.
    if (first >= 0 && !adventure.recall(WALLS)) { adventure.remember(WALLS, true); say(adventure, 'walls'); return; }
    if (phase !== 'day' || lasts - passed > NIGHT.warns || told >= NIGHT.evenings || adventure.recall(LAST) === evening) return;
    adventure.remember(LAST, evening); adventure.remember(EVENINGS, told + 1);
    say(adventure, 'dusk');
  },
};
