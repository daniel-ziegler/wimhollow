// Dangerous nights, only in worlds with gear and areas: twice as many wild enemies, who roam further and notice people sooner (dens.ts and imps.ts).
// They begin once the group can build stone walls and a lantern, because a home with both is where nobody bothers people (rules/homes.ts). Wim says so before it gets dark.
import type { Adventure } from '../adventure';
import { phaseAt, ROUND_MS } from '../daytime';
import { homesOf } from '../homes';
import type { Land } from '../land';
import type { Spot } from '../spots';
import { arrivalOn } from '../waterfall';
import type { Feature } from './feature';
import { hasReached, isIntro } from './guide-steps';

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
  /** The extra ones grow this far from the middle of a home, and go after the night once nobody is this near. */
  from: 2.5, to: 6, leave: 20,
  /** Wim's warning: how long before dusk, on how many evenings, and on the longer first trail how long after people learned to build. */
  warns: 60_000, evenings: 3, onTrail: 20_000,
} as const;
export type NightNews = { says: 'dusk' | 'home' };

const canBuild = (adventure: Adventure) => adventure.knows('stone_wall') && adventure.knows('lantern');
/** Which night it is, or null while it is none, or a mild one from before people can build. On the longer first trail it is dark when the story says so (client/story-light.ts), not by the clock. */
export function nightNow(adventure: Adventure): number | null {
  if (!adventure.gear || !adventure.land.map.places || !canBuild(adventure)) return null;
  if (isIntro(adventure)) return hasReached(adventure, 'mantis') ? 0 : null;
  return phaseAt(adventure.now).phase === 'night' ? Math.floor(adventure.now / ROUND_MS) : null;
}
/** Where no enemy goes at night, or it would wait for people who just arrived, or stand on a beach. */
export const isKept = ({ map }: Land, at: Spot) => [map.spawn, arrivalOn(map)].some(s => Math.hypot(s.x - at.x, s.z - at.z) < NIGHT.start)
  || (map.wild?.coast?.beaches.some(b => Math.hypot(b.x - at.x, b.z - at.z) < b.wide + NIGHT.beach) ?? false);

const EVENINGS = 'night:evenings', LAST = 'night:evening', TRAIL = 'night:trail', HOME = 'night:home';
/** When the group on the first trail learned to build, in each world. */
const learned = new WeakMap<Adventure, number>();
const say = (adventure: Adventure, says: NightNews['says']) => { const news: NightNews = { says }; adventure.news('night', news); };

export const night: Feature = {
  gear: true,
  step(adventure) {
    if (!adventure.land.map.places || !canBuild(adventure)) return;
    const { now } = adventure, safe = homesOf(adventure).size > 0;
    if (safe) { if (!adventure.recall(HOME)) { adventure.remember(HOME, true); say(adventure, 'home'); } return; }
    if (isIntro(adventure)) {
      if (!learned.has(adventure)) learned.set(adventure, now);
      if (adventure.recall(TRAIL) || now - learned.get(adventure)! < NIGHT.onTrail) return;
      adventure.remember(TRAIL, true); say(adventure, 'dusk');
      return;
    }
    const { phase, passed, lasts } = phaseAt(now), evening = Math.floor(now / ROUND_MS), told = Number(adventure.recall(EVENINGS) ?? 0);
    if (phase !== 'day' || lasts - passed > NIGHT.warns || told >= NIGHT.evenings || adventure.recall(LAST) === evening) return;
    adventure.remember(LAST, evening); adventure.remember(EVENINGS, told + 1);
    say(adventure, 'dusk');
  },
};
