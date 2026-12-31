// Only an experiment, in the combat lab (/?test=blow-chains) and never in the normal game: a weapon whose combo people put together themselves, from three kinds of blows, and an element that is only on some of them.
// It rewrites the Silver Sword's own numbers in place, so whatever asks for its combo gets the one that was laid. How the blows look is in client/view/features/combat.ts (`layCuts`).
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { BLADE_WAYS, type BladeWay } from './blade-way';
import { harm, stun, STRUCK, SWUNG, WEAPONS, weaponOf, type Foe, type Weapon } from './combat';
import { wornBy } from './gear';
import type { Imp } from './imps';
import { PULL_SHAPES, type PullShape } from './swing-pull';

export const BLOW_IDS = ['slash', 'stab', 'slam'] as const;
export type BlowId = (typeof BLOW_IDS)[number];
/** lit: the weapon's element is on this one. */
export interface Slot { readonly blow: BlowId; readonly lit: boolean }
type Move = Weapon['moves'][number];
export const LAID = 'moonsliver', FEWEST = 3, MOST = 6;

/** Each kind as it is anywhere in the combo, and as the last one, which is the Finisher: the same blow, slower and larger. A slash is for many, a stab for one, further away, and a slam for a spot in front. */
export const KINDS: Record<BlowId, { usual: Move; last: Move }> = {
  slash: { usual: { time: 350, contact: 178, damage: 7.5, stagger: 5, push: 1, pull: 0.1 }, last: { time: 900, contact: 370, damage: 20, stagger: 24, push: 4.5, pull: 0.35, reach: 1.75, arc: 2.2, charges: true } },
  stab: { usual: { time: 450, contact: 190, damage: 12, stagger: 9, push: 1.6, pull: 0.3, reach: 2, line: 0.4 }, last: { time: 920, contact: 430, damage: 29, stagger: 28, push: 5, pull: 0.45, reach: 2.3, line: 0.55, charges: true } },
  slam: { usual: { time: 600, contact: 300, damage: 11, stagger: 16, push: 0.8, pull: 0.25, reach: 1.1, arc: Math.PI, ahead: 0.9, charges: true }, last: { time: 980, contact: 460, damage: 20, stagger: 34, push: 4, pull: 0.35, reach: 1.45, arc: Math.PI, ahead: 1, charges: true } },
};
/** A slam stuns whoever it hits for so long, in milliseconds, with the stars that every stun has, and the next stab does so much more to them, as a part of its damage. That is all there is to order. rests: so long after a stun the next slam can't stun them again. */
export const DAZED = { on: true, lasts: 600, rests: 600, more: 1 };

/** Whether a combo of one's own is laid now, and which. Null in the whole game. */
export const LAY: { chain: readonly Slot[] | null } = { chain: null };
/** Heard once another one is laid. The drawing, the sounds and the panel go by it. */
export const RELAID: (() => void)[] = [];

const own = { moves: [...WEAPONS[LAID].moves], blades: [...BLADE_WAYS[LAID]!], pulls: [...PULL_SHAPES[LAID]!] };
/** Every blow starts on the side where the one before ended and goes through to the other, so the first comes from their right, the second from their left, and so on. A round that ends on their left is followed by one that begins there (turned.ts). */
export const fromRight = (at: number) => at % 2 === 0;
const larger = (way: BladeWay, by: number): BladeWay => ({ ...way, stretch: by });
/** The blow of the usual combo that each one takes its sound from. */
export const asUsual = (weapon: string, move: number): number => { const slot = weapon === LAID ? LAY.chain?.[move] : undefined; return !slot ? weapon === LAID && LAY.chain && move >= LAY.chain.length ? own.moves.length : move : slot.blow === 'slash' && move < LAY.chain!.length - 1 ? (fromRight(move) ? 2 : 1) : slot.blow === 'stab' && move < LAY.chain!.length - 1 ? 0 : 4; };

/** Lays a combo, or null for the sword's own. */
export function layBlows(chain: readonly Slot[] | null) {
  LAY.chain = chain;
  const put = <T>(list: readonly T[], all: readonly T[]) => { (list as T[]).splice(0, list.length, ...all); }, last = (i: number) => i === chain!.length - 1;
  // Each has to be an object of its own, because a blow is found by it.
  put<Move>(WEAPONS[LAID].moves, chain ? chain.map(({ blow }, i) => ({ ...KINDS[blow][last(i) ? 'last' : 'usual'] })) : own.moves);
  put<BladeWay | null>(BLADE_WAYS[LAID]!, chain ? chain.map(({ blow }, i) => (blow === 'slash' ? larger(own.blades[fromRight(i) ? 2 : 1]!, last(i) ? 1.6 : 1) : null)) : own.blades);
  put<PullShape>(PULL_SHAPES[LAID]!, chain ? chain.map(({ blow }, i) => (last(i) ? own.pulls[4]! : blow === 'slash' ? own.pulls[fromRight(i) ? 2 : 1]! : own.pulls[0]!)) : own.pulls);
  for (const heard of RELAID) heard();
}

/** Which element a blow has costs nothing and gives nothing by itself: all of a round's stacks go on the blows that are lit. So two lit ones of four put on twice as many each. */
export const mightOf = (chain: readonly Slot[], move: number): number => { const lit = chain.filter(s => s.lit).length; return chain[move]?.lit ? chain.length / lit : 0; };
export const laysFor = (adventure: Adventure, player: Player): readonly Slot[] | null => (LAY.chain && weaponOf(wornBy(adventure, player)) === LAID ? LAY.chain : null);

const dazed = new WeakMap<Imp | Foe, number>();
export const isDazed = (adventure: Adventure, who: Imp | Foe) => (dazed.get(who) ?? 0) > adventure.now;
STRUCK.push((adventure, { player, who, damage, move }) => {
  const chain = laysFor(adventure, player), blow = chain?.[move]?.blow; if (!blow || !DAZED.on) return;
  if (blow === 'slam') { if (!('kind' in who) || stun(adventure, who, DAZED.lasts, DAZED.rests)) dazed.set(who, adventure.now + DAZED.lasts); }
  else if (blow === 'stab' && isDazed(adventure, who)) { dazed.delete(who); harm(adventure, player, who, Math.round(damage * DAZED.more * 10) / 10); }
});

/** The blade burns while the next blow is one that is lit, and until it is over, so people see it coming. */
const next = new WeakMap<Player, { move: number; until: number; since: number }>(), KEEPS = { after: 220, waits: 1300 };
SWUNG.push((adventure, { player, move }) => { if (laysFor(adventure, player)) next.set(player, { move, since: adventure.now, until: adventure.now + KEEPS.waits }); });
export function burnsNow(adventure: Adventure, player: Player, chain: readonly Slot[]): boolean {
  const was = next.get(player); if (!was || adventure.now > was.until || was.move >= chain.length) return chain[0]!.lit;
  return adventure.now < was.since + KEEPS.after ? chain[was.move]!.lit : chain[(was.move + 1) % chain.length]!.lit;
}

/** As it stands in an address: s, t and m for slash, stab and slam, and a large letter for one that is lit. */
const LETTERS: Record<BlowId, string> = { slash: 's', stab: 't', slam: 'm' };
export const writeBlows = (chain: readonly Slot[]) => chain.map(({ blow, lit }) => (lit ? LETTERS[blow].toUpperCase() : LETTERS[blow])).join('');
export function readBlows(text: string | null | undefined): readonly Slot[] | null {
  if (!text || text.length < FEWEST || text.length > MOST) return null;
  const all = [...text].map(c => { const blow = BLOW_IDS.find(b => LETTERS[b] === c.toLowerCase()); return blow ? { blow, lit: c !== c.toLowerCase() } : null; });
  return all.every(s => s !== null) ? all as Slot[] : null;
}
