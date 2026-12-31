// The third round of the fight sounds, each made as one whole and not mixed while the game runs. On 31 December 2026 Tobias said of the round before: the sword's hit is still not right, the imp sounds like a creaking door,
// every enemy should fall in its own way with a small thud under it, and being hurt should be a really light grunt.
// A good hit is several layers that all begin at the moment of impact: a bright crack that is over at once, a body in the middle, a low thump that falls quickly, and a little of what it hits. fight-clips/SOURCES.md says what is in each.
import type { VOICES } from './voices';
import type { ImpKind } from '../../rules/features/kinds';

/** What each enemy's fall is called. */
const FALLS: Readonly<Record<ImpKind, readonly [says: string, loud: number]>> = {
  imp: ['A small cry, a thud, and leaves settle', 2.4], cub: ['A little yelp, and it flops down', 1.9], netter: ['A cry, and its ropes drop', 1.5], mender: ['It breathes out, petals fold', 1.4], drizzlepot: ['It tips over and spills', 1.6],
  thistlurk: ['The air leaves it, dry petals crumple', 1.6], huffball: ['A huge soft body sinks down', 2.7], barkguard: ['A log cracks and falls', 2.7], prismhorn: ['A groan, stone and crystal hit the ground', 2.7], hive: ['A hollow knock, a wet splat', 1.6],
  totter: ['One cap pops off and bounces', 1.6], whirl: ['Its wind runs out, spores settle', 1.5], bellstilt: ['Its stilts give way', 1.5], fleecer: ['A deep bleat, heavy wool hits the ground', 2.3], oompaw: ['An oof, and a heavy thud', 2.3], moletain: ['A snort, and stones break apart', 2.8],
};
/** For the same keys and in the same form as voices.ts, which has the earlier versions. */
export const OWN: Readonly<Record<string, (typeof VOICES)[string][number]>> = {
  bit: ['own', 'A soft blow, and a light grunt', ['ouch', 1.2, 1]],
  'wind.imp': ['own', 'A small, breathy snarl', ['impwarn', 0.95, 1]],
  'slash.imp': ['own', 'Its claw through the air', ['impbite', 0.8, 1]],
  'crouch.imp': ['own', 'A deeper, longer snarl', ['impwarn', 1.05, 0.8], ['rustle', 0.6, 1.2, 0.4]],
  'spring.imp': ['own', 'Its claw as it leaps, and leaves', ['impbite', 0.8, 0.88], ['rustle', 0.5, 1.2, 0.3, 0.04]],
  'peek.imp': ['own', 'A curious little snuffle', ['imppeek', 0.75, 1]],
  ...Object.fromEntries((Object.entries(FALLS) as [ImpKind, readonly [string, number]][]).map(([kind, [says, loud]]) => [`beaten.${kind}`, ['own', says, [`fall${kind}`, loud, 1]]] as const)),
};
/** The enemies that cry out when they are hit: only an imp so far, and not every time. */
export const YELPS = { 'body.imp': ['impyelp', 0.42, 0.45] } as const;
