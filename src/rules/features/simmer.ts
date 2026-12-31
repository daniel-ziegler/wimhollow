// The Simmering Pot, only in worlds with gear: whatever it is sewn to does its work over 2 seconds instead of at once, and a quarter more of it in total.
// A weapon that simmers does the first part of its damage as it hits. The rest goes into a pot on that enemy, and comes out on a beat, twice a second. So each beat is one number, however many hits are in it.
// Only the damage waits. A push, a stun, a taunt, stacks and whatever else a hit sets off happen once, with the hit, and as strong as ever. What is still in the pot when the enemy is beaten is lost. That is its price.
// Healing by a weapon goes the same way. On boots it makes a run out of a dash: Dashing.runs in items.ts, and the steps in World and Land.
import type { Adventure, Note } from '../adventure';
import { round } from '../numbers';
import type { Player } from '../world';
import { buildOf, type SlotBuild } from './build';
import { foesIn, harm, impsIn, isDown, type Foe } from './combat';
import type { Feature } from './feature';
import type { Imp } from './imps';
import { dealsAs } from './sources';

type Enemy = Imp | Foe;
/** parts: into how many everything goes, of which the first comes at once. beat: from one to the next, in milliseconds. */
export const SIMMER = { parts: 5, beat: 500 } as const;
/** How much of a blow each part is. */
export const partOf = (simmers: number): number => (1 + simmers) / SIMMER.parts;

/** What waits: how much comes with the next beat, the one after it, and so on. */
interface Pot { next: number; waits: number[] }
/** gives: how a part reaches the friend, as the heal that it belongs to. */
interface Mending extends Pot { gives: (much: number) => void }
interface State { harms: Map<Player, Map<Enemy, Pot>>; mends: Map<Player, Map<Player, Mending>>; told: string }
export type SimmerNews =
  /** Everyone who has something in a pot. left: how much of it is still to come. who: an enemy's id, or 0 for a boss. */
  | { t: 'pots'; on: [who: number, x: number, z: number, left: number][]; mends: [player: number, left: number][] }
  /** A beat of someone's pot. */
  | { t: 'beat'; who: number; x: number; z: number; much: number; /** It healed this person instead. */ mends?: true };
const worlds = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => worlds.get(adventure) ?? worlds.set(adventure, { harms: new Map(), mends: new Map(), told: '' }).get(adventure)!;
const tell = (adventure: Adventure, news: SimmerNews) => { adventure.news('simmer', news as unknown as Note); };
const tenth = (n: number) => Math.round(n * 10) / 10;
const isGone = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp <= 0 || !impsIn(adventure).has(who.id) : !foesIn(adventure).has(who));

function pour(adventure: Adventure, pot: Pot | undefined, each: number): Pot {
  const at = pot?.waits.length ? pot : { ...pot, next: adventure.now + SIMMER.beat, waits: [] };
  for (let i = 0; i < SIMMER.parts - 1; i++) at.waits[i] = (at.waits[i] ?? 0) + each;
  return at;
}
const potsOf = <K, P>(all: Map<Player, Map<K, P>>, player: Player): Map<K, P> => all.get(player) ?? all.set(player, new Map()).get(player)!;

/** Every blow of a weapon goes through this. hits: does this much damage to them now, with all else that the blow does. Only what got through goes into the pot, so a shell or a shield counts for all of it. */
export function slowly(adventure: Adventure, player: Player, who: Enemy, damage: number, hits: (damage: number) => void) {
  const simmers = adventure.gear && !('aside' in who && who.aside) ? buildOf(adventure, player).slots.weapon?.simmers : 0;
  if (!simmers || !damage) { hits(damage); return; }
  const healthOf = () => ('kind' in who ? who.hp : who.left ?? 0), had = healthOf(), first = damage * partOf(simmers);
  hits(round(first));
  const did = had - healthOf();
  if (did <= 0 || isGone(adventure, who)) return;
  const pots = potsOf(stateOf(adventure).harms, player);
  pots.set(who, pour(adventure, pots.get(who), 'kind' in who ? did : first));
}
/** The same for a heal. gives: heals this much now, and returns how much was missing. Returns how much the whole heal would have been worth at once, for whatever counts that. */
export function gently(adventure: Adventure, healer: Player, to: Player, piece: SlotBuild | null, much: number, gives: (much: number) => number): number {
  if (!piece?.simmers || much <= 0) return gives(much);
  const each = much * partOf(piece.simmers), got = gives(each), pots = potsOf(stateOf(adventure).mends, healer);
  if (!isDown(adventure, to)) pots.set(to, { ...pour(adventure, pots.get(to), each), gives });
  return got / partOf(piece.simmers);
}

export const simmer: Feature = {
  gear: true,
  joined(adventure) { stateOf(adventure).told = ''; },
  left(adventure, player) { const { harms, mends } = stateOf(adventure); harms.delete(player); mends.delete(player); for (const pots of mends.values()) pots.delete(player); },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure, on = new Map<Enemy, number>(), mended = new Map<number, number>();
    const left = ({ waits }: Pot) => waits.reduce((a, b) => a + b, 0);
    for (const [player, pots] of state.harms) for (const [who, pot] of pots) {
      if (isGone(adventure, who)) { pots.delete(who); continue; }
      if (now >= pot.next) {
        const much = tenth(pot.waits.shift() ?? 0); pot.next += SIMMER.beat;
        tell(adventure, { t: 'beat', who: 'kind' in who ? who.id : 0, x: round(who.x), z: round(who.z), much });
        dealsAs('simmer', () => { harm(adventure, player, who, much, buildOf(adventure, player).slots.weapon); });
        if (!pot.waits.length || isGone(adventure, who)) { pots.delete(who); continue; }
      }
      on.set(who, (on.get(who) ?? 0) + left(pot));
    }
    for (const pots of state.mends.values()) for (const [to, pot] of pots) {
      if (isDown(adventure, to)) { pots.delete(to); continue; }
      if (now >= pot.next) {
        const much = pot.waits.shift() ?? 0; pot.next += SIMMER.beat;
        tell(adventure, { t: 'beat', who: to.id, x: round(to.x), z: round(to.z), much: tenth(much), mends: true });
        pot.gives(much);
        if (!pot.waits.length) { pots.delete(to); continue; }
      }
      mended.set(to.id, (mended.get(to.id) ?? 0) + left(pot));
    }
    const told = JSON.stringify([[...on].map(([who, n]) => ['kind' in who ? who.id : 0, tenth(n)]), [...mended].map(([id, n]) => [id, tenth(n)])]);
    if (told === state.told || (!state.told && !on.size && !mended.size)) return;
    state.told = told;
    tell(adventure, { t: 'pots', on: [...on].map(([who, n]) => ['kind' in who ? who.id : 0, round(who.x), round(who.z), tenth(n)]), mends: [...mended].map(([id, n]) => [id, tenth(n)]) });
  },
};
