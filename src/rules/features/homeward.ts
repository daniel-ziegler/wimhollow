// The Homeward Button, which people get from Ondalo: whoever stands still for a while goes home. Not in a fight, and a hit or a step stops it. Tobias asked for that.
// Everyone chooses on the map where their own home is, once and for nothing. To change it later they pay Ondalo, so that nobody travels wherever they like with it. Becca asked for that. Where people wake up after a defeat is another thing, see revive.ts.
import type { Adventure } from '../adventure';
import type { Items } from '../items';
import type { Land } from '../land';
import { far } from '../numbers';
import { FLOW } from '../spirit';
import type { Player } from '../world';
import { isRiding } from './canoe';
import { areDensPlanned, densOf, HURT, isDown, keepSafe, STRUCK } from './combat';
import type { Feature } from './feature';
import { gardenAt, gardensIn } from './imps';
import { hasSeen } from './map';
import { isMistCleared } from './mist';
import { homeAt } from './revive';
import { besideTrader } from './trader';

/** goes: how long it takes. fight: how long after the last hit, given or taken, a fight is over. stands: how long people have to come to a stop, because their last steps arrive late. All in milliseconds. still: whoever moves farther than this many tiles after that has walked away. */
export const HOMEWARD = { goes: 6000, fight: FLOW.fight, stands: 400, still: 0.25 } as const;
/** Why it didn't go, or no longer goes. */
export type Stopped = 'fight' | 'walk' | 'ride' | 'end';
/** The first three are about someone, and everyone hears them, to see it. goes: it began. stopped: it ended early, or, only to them, it didn't begin. home: they are there. fight: whether you are in one. */
export interface HomewardNews { who?: number; goes?: true; stopped?: Stopped; home?: true; fight?: boolean;
  /** Where your home is, or null before you have chosen it. new: you have just chosen it. */ place?: Spot | null; new?: true;
  /** What came of a place that you tried on the map: the nearest one that is good, or why there is none. */ tried?: Spot | Unfit }

type Spot = { x: number; z: number };
/** Why a home can't be somewhere. */
export type Unfit = 'unseen' | 'solid' | 'closed' | 'boss' | 'enemies' | 'puzzle';
/** What Ondalo wants for another home: things that people can always get more of. */
export const MOVES = { glow_gem: 5, branch: 10 } as const satisfies Items;
/** In tiles: how far from the place that they chose people may arrive, because a map is small and people build. How far a home is from a boss, and from where enemies live. */
const NEARBY = 9, BOSS = 24, DEN = 7;
/** Ground with fewer tiles than this that can be walked to from each other is a ledge or an islet that nobody gets off. */
const POCKET = 3000;
/** Nothing hurts people for so long after they arrive, in milliseconds. */
const ARRIVES = 2500;

/** Where a home can't be, as circles. The map shows them too. */
export function noHomes({ map }: Pick<Land, 'map'>): (Spot & { radius: number; why: Unfit })[] {
  return [...[map.mantis, map.ram, map.boss].flatMap(at => (at ? [{ x: at.x, z: at.z, radius: BOSS, why: 'boss' as const }] : [])), ...(map.places?.regions ?? []).map(({ x, z, radius }) => ({ x, z, radius, why: 'enemies' as const }))];
}
/** Whether this is in the ruined market before its door is open, or on the mountain before its mist is gone. */
export function isShutOff(land: Land, { x, z }: Spot, cleared: boolean): boolean {
  if (!land.beyond(x, z)) return false;
  return land.inMarket(x, z) ? ![...land.ofKind('moon_door')].some(door => door.state.open === true) : !cleared;
}
/** Whether nobody could walk away from here. What people built doesn't count, because they can take it down, and from Ondalo there is always a way: the gate of the beach opens from inside. known: tiles of such places that were found before, which gets more. */
function isPocket(land: Land, from: Spot, known: Set<string>): boolean {
  const free = (x: number, z: number) => land.isFree(x, z, undefined, false), name = (at: Spot) => `${at.x},${at.z}`, seen = new Set([name(from)]), todo = [from], traders = [...land.ofKind('trader')];
  if (known.has(name(from))) return true;
  for (const { x, z } of todo) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const at = { x: x + dx, z: z + dz };
    if (seen.has(name(at)) || !free(at.x, at.z) || !free(x + dx / 2, z + dz / 2)) continue;
    seen.add(name(at)); todo.push(at);
    if (seen.size >= POCKET || traders.some(t => far(t, at) < 3)) return false;
  }
  for (const tile of seen) known.add(tile);
  return true;
}
/** The nearest spot to stand on from which people get away, or null. */
function groundNear(land: Land, { x, z }: Spot, fits: (at: Spot) => boolean = () => true): Spot | null {
  const spots: (Spot & { far: number })[] = [{ x, z, far: 0 }], pockets = new Set<string>();
  for (let tz = Math.floor(z - NEARBY); tz <= z + NEARBY; tz++) for (let tx = Math.floor(x - NEARBY); tx <= x + NEARBY; tx++) { const at = { x: tx + 0.5, z: tz + 0.5 }, away = far(at, { x, z }); if (away <= NEARBY) spots.push({ ...at, far: away }); }
  const found = spots.sort((a, b) => a.far - b.far).find(at => land.isFree(at.x, at.z) && fits(at) && !isPocket(land, at, pockets));
  return found ? { x: found.x, z: found.z } : null;
}
/** The nearest place to this one where someone's home can be, or why there is none. all: also where they haven't been. */
export function homeNear(adventure: Adventure, player: Player, at: Spot, all = false): Spot | Unfit {
  const { land } = adventure, off = noHomes(land), gardens = gardensIn(adventure.things.values()), dens = areDensPlanned(adventure) ? densOf(adventure).all : [], cleared = isMistCleared(adventure);
  let why: Unfit | null = null;
  const unfit = (spot: Spot): Unfit | null => (!all && !hasSeen(player, spot) ? 'unseen' : isShutOff(land, spot, cleared) ? 'closed' : off.find(o => far(o, spot) < o.radius)?.why ?? (gardenAt(gardens, spot) === 'in' ? 'puzzle' : dens.some(den => far(den, spot) < DEN) ? 'enemies' : null));
  // What is wrong with the very place says more than what is wrong around it.
  why = unfit(at);
  if (why === 'unseen' || why === 'closed') return why;
  return groundNear(land, at, spot => { const no = unfit(spot); why ??= no; return no === null; }) ?? why ?? 'solid';
}

const noteOf = (adventure: Adventure, player: Player) => `home:${adventure.key(player)}`;
const isSpot = (at: unknown): at is Spot => { const { x, z } = (at ?? {}) as Partial<Spot>; return typeof x === 'number' && typeof z === 'number' && Math.abs(x) < 5000 && Math.abs(z) < 5000; };
/** What someone chose, or null. */
export function chosenHome(adventure: Adventure, player: Player): Spot | null { const at = adventure.recall(noteOf(adventure, player)); return isSpot(at) ? { x: at.x, z: at.z } : null; }
/** Where the button takes them: to what they chose, or beside it if something stands there now, and otherwise to the waterfall. */
function goesTo(adventure: Adventure, player: Player): Spot { const at = chosenHome(adventure, player); return (at && groundNear(adventure.land, at)) ?? homeAt(adventure, player); }

const going = new WeakMap<Player, { until: number; x: number; z: number }>();
/** Until when each person's fight lasts. */
const fights = new WeakMap<Player, number>();
const tell = (adventure: Adventure, player: Player, news: HomewardNews) => adventure.news('homeward', { ...news }, player);
const all = (adventure: Adventure, { id: who }: Player, news: HomewardNews) => adventure.news('homeward', { who, ...news });
const has = (adventure: Adventure, player: Player) => !!adventure.bag(player).homeward_button;

function stop(adventure: Adventure, player: Player, stopped: Stopped) { if (going.delete(player)) all(adventure, player, { stopped }); }
function fighting(adventure: Adventure, player: Player) {
  const was = fights.has(player);
  fights.set(player, adventure.now + HOMEWARD.fight);
  if (!was && has(adventure, player)) tell(adventure, player, { fight: true });
  stop(adventure, player, 'fight');
}
STRUCK.push((adventure, { player }) => { fighting(adventure, player); });
HURT.push((adventure, player) => { fighting(adventure, player); });

export const homeward: Feature = {
  gear: true,
  joined(adventure, player) { going.delete(player); tell(adventure, player, { fight: fights.has(player), place: chosenHome(adventure, player) }); },
  left(_, player) { going.delete(player); fights.delete(player); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      if ((fights.get(player) ?? Infinity) <= adventure.now) { fights.delete(player); tell(adventure, player, { fight: false }); }
      const go = going.get(player);
      if (!go) continue;
      if (isDown(adventure, player)) stop(adventure, player, 'fight');
      else if (isRiding(adventure, player)) stop(adventure, player, 'ride');
      else if (go.until - adventure.now > HOMEWARD.goes - HOMEWARD.stands) { go.x = player.x; go.z = player.z; }
      else if (Math.hypot(player.x - go.x, player.z - go.z) > HOMEWARD.still) stop(adventure, player, 'walk');
      else if (adventure.now >= go.until) {
        going.delete(player);
        const { x, z } = goesTo(adventure, player);
        adventure.moveTo(player, x, z);
        keepSafe(adventure, player, ARRIVES);
        all(adventure, player, { home: true });
      }
    }
  },
  /** go: true begins, false stops. tries: { x, z } asks about a place on the map, and home: { x, z } makes it theirs. moves: they have a home and pay Ondalo for another. all: their map shows the whole land, which only the team's worlds allow. */
  ask(adventure, player, { go, tries, home, moves, all: whole }) {
    const every = whole === true && adventure.testing;
    if (isSpot(tries) && has(adventure, player)) { const found = homeNear(adventure, player, tries, every); tell(adventure, player, { tried: found }); return; }
    if (isSpot(home) && has(adventure, player)) {
      const was = chosenHome(adventure, player), found = homeNear(adventure, player, home, every);
      // Asking twice never pays twice.
      if ((was !== null) !== (moves === true) || (was && far(was, home) < 0.01)) return;
      if (typeof found === 'string') { tell(adventure, player, { tried: found }); return; }
      if (was && (!besideTrader(adventure, player) || !adventure.take(player, MOVES))) return;
      adventure.remember(noteOf(adventure, player), { ...found });
      tell(adventure, player, { place: found, new: true });
      return;
    }
    if (go === false) { stop(adventure, player, 'end'); return; }
    if (go !== true || going.has(player) || !has(adventure, player) || isDown(adventure, player)) return;
    if (fights.has(player)) { tell(adventure, player, { who: player.id, stopped: 'fight', fight: true }); return; }
    if (isRiding(adventure, player)) { tell(adventure, player, { who: player.id, stopped: 'ride' }); return; }
    going.set(player, { until: adventure.now + HOMEWARD.goes, x: player.x, z: player.z });
    all(adventure, player, { goes: true });
  },
};
