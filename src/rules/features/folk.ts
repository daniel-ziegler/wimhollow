// The moth and the heron, who live by the water and have a story to tell. Each strolls around its own place. Nothing is sent or
// saved for that: where they mean to go follows the time of day, so everyone sees the same. What they say and know is in rules/folk/.
import type { Adventure } from '../adventure';
import { phaseAt, ROUND_MS } from '../daytime';
import { choose, keep, keptOf, meet, say, tellState } from '../folk/talks';
import type { Land } from '../land';
import type { WorldMap } from '../map';
import type { Player } from '../world';
import type { Feature } from './feature';
import { gainXp, XP } from './levels';
import { isPatchTime } from './patch-steps';

/** Off for now: Becca took the moth, the heron and all of their story out of the game. This one switch brings everything back: the two, the sister, the posts with their lanterns, their marks on the map and the talks. How far each person had come stays saved meanwhile. */
export const FOLK = { on: false };

export interface Place { x: number; z: number }
export type FolkName = 'moth' | 'heron';
type Post = Place & { empty?: boolean };
/** Where the story plays on a land. */
export interface FolkPlaces {
  /** Where each is at home, and where the sister got stuck. */ homes: Record<FolkName | 'sister', Place>;
  /** The middle of the heron's pond. */ pond: Place;
  /** The heron's posts, bent around his pond at uneven gaps. One has no lantern any more. The far bank stays dark. */ posts: readonly Post[];
  /** Where the heron stands to look after each post, on the side away from the water. From each of these he can walk straight to the next. */ stands: readonly Place[];
}
const around = (homes: FolkPlaces['homes'], pond: Place, posts: readonly Post[]): FolkPlaces => ({ homes, pond, posts, stands: posts.map(({ x, z }) => { const far = Math.hypot(x - pond.x, z - pond.z); return { x: x + (x - pond.x) / far * 0.75, z: z + (z - pond.z) / far * 0.75 }; }) });
/** The empty post is the third on every land. The heron's home is beside it. */
const EMPTY = 2;
const AT_WATERFALL = around({ moth: { x: 74.4, z: 90 }, heron: { x: 56.8, z: 72.33 }, sister: { x: 44.7, z: 80.3 } }, { x: 50.3, z: 76 }, [{ x: 52.1, z: 69.5 }, { x: 55.2, z: 70.3 }, { x: 56.15, z: 72.7, empty: true }, { x: 56.2, z: 75.4 }, { x: 54.3, z: 78.9 }, { x: 52.7, z: 81.3 }]);
/** On the wide land, by the big pond far to the south of the ruin, because Becca wants their story well away from where people begin. No treetop hides any of it there. */
const FAR_SOUTH = around({ moth: { x: 109.8, z: 143.7 }, heron: { x: 79.27, z: 139.17 }, sister: { x: 101, z: 129.9 } }, { x: 90.5, z: 138.5 }, [{ x: 79.46, z: 134.48 }, { x: 79.38, z: 136.78 }, { x: 80.37, z: 139.11, empty: true }, { x: 81.46, z: 140.88 }, { x: 82.44, z: 142.83 }, { x: 82.58, z: 145.47 }]);
export const folkPlaces = ({ places }: Pick<WorldMap, 'places'>): FolkPlaces => (places ? FAR_SOUTH : AT_WATERFALL);
/** The posts that have a lantern, in their order. */
const LAMPS = AT_WATERFALL.posts.flatMap((p, i) => (p.empty ? [] : [i]));
/** The heron takes this long for each lantern at dusk and at dawn, and begins this long after the change. In milliseconds. */
const EACH = 21_000, FIRST = 6_000;
/** How long it stays with one thing by day and by night. */
const STAY = 13_000;

/** Whether this post's lantern burns. The heron lights them one after the other at dusk, and puts them out at dawn. */
export function burns(post: number, now: number): boolean {
  const lamp = LAMPS.indexOf(post), { phase, passed } = phaseAt(now), done = passed > FIRST + EACH * (lamp + 0.6);
  return lamp >= 0 && (phase === 'night' || (phase === 'dusk' && done) || (phase === 'dawn' && !done));
}
/** Dark enough for a light to lead someone, and for moths to be up and about. */
export function isDark(now: number): boolean {
  const { phase, passed, lasts } = phaseAt(now);
  return phase === 'night' || (phase === 'dusk' && passed > lasts * 0.6) || (phase === 'dawn' && passed < lasts * 0.25);
}

/** Always the same number from 0 to 1 for these two. */
const own = (n: number, k: number) => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Open spots around a home that can all be reached from each other in a straight line. */
export function strolls(land: Land, home: Place, far: number): Place[] {
  const free = (a: Place, b: Place) => { const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.25); for (let i = 0; i <= n; i++) if (!land.isFree(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, 0.28)) return false; return true; };
  const out: Place[] = [home];
  for (let i = 0; i < 400 && out.length < 9; i++) {
    const a = own(i, 1) * Math.PI * 2, r = (0.3 + 0.7 * own(i, 2)) * far, spot = { x: home.x + Math.sin(a) * r, z: home.z + Math.cos(a) * r };
    if (out.every(o => Math.hypot(o.x - spot.x, o.z - spot.z) > 1 && free(o, spot))) out.push(spot);
  }
  return out;
}
/** Where the heron means to be: at the lantern whose turn it is, or somewhere near his home. `post` is the one he looks after, or null. `clock` always runs, also where the time of day is held. */
export function heronGoal({ homes, stands }: FolkPlaces, spots: readonly Place[], now: number, clock = now): { to: Place; post: number | null } {
  const { phase, passed } = phaseAt(now), lamp = Math.floor((passed - FIRST) / EACH);
  if ((phase === 'dusk' || phase === 'dawn') && LAMPS[lamp] !== undefined) { const post = LAMPS[lamp]; return { to: stands[post]!, post }; }
  const n = Math.floor(clock / STAY);
  // In between it also looks after the posts close by, and most often after the empty one.
  if (own(n, 5) < 0.35) { const post = own(n, 6) < 0.5 ? EMPTY : EMPTY - 1 + Math.floor(own(n, 7) * 3); return { to: stands[post]!, post }; }
  return { to: spots[Math.floor(own(n, 8) * spots.length)] ?? homes.heron, post: null };
}
/** How the heron gets around the pond without wading through it or the bushes: from stand to stand. `at` is the last one he came by, and `off` says that he left it for a stroll. */
export class Rounds {
  private at = EMPTY; private off = false;
  /** Where to walk next on the way to this goal. */
  next(stands: readonly Place[], from: Place, to: Place, post: number | null): Place {
    const aim = post ?? EMPTY, here = () => { const s = stands[this.at]!; return Math.hypot(s.x - from.x, s.z - from.z) < 0.2; };
    if (this.at === aim) { this.off = post === null; return to; }
    if (this.off) { if (!here()) return stands[this.at]!; this.off = false; }
    const way = this.at + Math.sign(aim - this.at), s = stands[way]!;
    if (Math.hypot(s.x - from.x, s.z - from.z) < 0.2) { this.at = way; return this.next(stands, from, to, post); }
    return s;
  }
}
/** Where the moth means to be: round and round, and now and then a little way out towards the water and back. */
export function mothGoal(now: number, home: Place): Place {
  const t = (now % (ROUND_MS * 4)) / 1000, out = Math.max(0, Math.sin(t * 0.17)) ** 6 * 4;
  return { x: home.x + Math.sin(t * 0.41) * 1.7 + Math.sin(t * 0.93) * 0.35 - out, z: home.z + Math.cos(t * 0.33) * 1.6 + Math.sin(t * 1.1) * 0.3 };
}

/** What you win for bringing the two together, once: a patch, or something else for whoever isn't at its step yet (rules/patch-order.ts). They learn to make that patch once they are. */
export const PRIZE = 'forked_twig', EARLY_PRIZE = 'golden_acorn';
/** From how far away the rules still believe that someone is with the moth, the heron (around his pond) and the sister. In tiles, with room for how far they stroll. */
const NEAR = { moth: 11, heron: 13, sister: 7 } as const;
const isNear = ({ land }: Adventure, player: Player, who: keyof typeof NEAR) => { const { homes, pond } = folkPlaces(land.map), at = who === 'heron' ? pond : homes[who]; return Math.hypot(player.x - at.x, player.z - at.z) < NEAR[who]; };
/** A message can come a moment after the light has changed. In milliseconds. */
const LATE = 15_000;
const isDarkIn = ({ moment }: Adventure) => isDark(moment) || isDark(moment - LATE);

export const folk: Feature = {
  gear: true,
  joined(adventure, player) { if (FOLK.on) tellState(adventure, adventure.key(player)); },
  step(adventure) {
    if (!FOLK.on) return;
    for (const player of adventure.players.values()) {
      if (!isNear(adventure, player, 'sister') || !isDarkIn(adventure)) continue;
      const key = adventure.key(player), kept = keptOf(adventure, key);
      if (kept.stage === 'lent' && !kept.found) keep(adventure, key, { ...kept, found: true });
    }
  },
  ask(adventure, player, { meets, to, says, picks, reunited }) {
    if (!FOLK.on) return;
    const isFolk = (who: unknown): who is FolkName => who === 'moth' || who === 'heron';
    if (isFolk(meets) && isNear(adventure, player, meets)) meet(adventure, player, meets, isDarkIn(adventure));
    else if (isFolk(to) && typeof says === 'string' && isNear(adventure, player, to)) say(adventure, player, to, says, () => isDarkIn(adventure));
    else if (isFolk(to) && typeof picks === 'string' && isNear(adventure, player, to)) choose(adventure, player, to, picks, () => isDarkIn(adventure));
    else if (reunited === true) {
      // The browser draws how the sister follows, so it says when they are there. The way there and back is checked here.
      const key = adventure.key(player), kept = keptOf(adventure, key);
      if (kept.stage !== 'lent' || !kept.found || !isNear(adventure, player, 'moth') || !isDarkIn(adventure)) return;
      keep(adventure, key, { ...kept, stage: 'home' });
      const prize = isPatchTime(adventure, player, PRIZE) ? PRIZE : EARLY_PRIZE;
      adventure.give(player, { [prize]: 1 });
      gainXp(adventure, player, XP.solved, 'puzzle');
      tellState(adventure, key, prize);
    } else tellState(adventure, adventure.key(player));
  },
};
