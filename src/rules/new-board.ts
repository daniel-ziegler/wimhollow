// On trial in the lab (/?test=rest&item=new-board, `&newboard`): a patchwork with few rules. This file says what each patch is, and reads a board. What happens in a fight is in features/new-board.ts, and what it tells people in client/ui/new-board-words.ts.
// 1. A patch helps whatever its open sides touch, gear and patches alike. Which sides are open is in open-sides.ts.
// 2. Some patches go off: with the Finisher and the right click if they touch the weapon, with Shift if they touch the pendant, and with the dash if they touch the boots. Each one that goes off sets off those that it touches, a bit weaker with each step away from the gear (STEP).
// 3. A patch is a bug, a bird or a plant, or none of them, and it can have an element. An element patch gives its element to all that it touches, and that isn't passed on.
//    So does everything else that a patch gives: how strong a piece is counts for its hits, for what it sets off if it has none of its own, and for the health of a heart.
// 4. With two elements, a piece has both and they take turns: one hit or one time that it goes off is the first, the next is the second. So each comes half as often, and nothing else has to be known about it.
import type { Bend } from './elementals';
import { powerIn, type ItemId, type WearSlot } from './items';
import { isSidedId, sideOf, squaresOf, touches, type Lying, type SidedId } from './open-sides';
import { wornIn, type Element, type Placed } from './patchwork';
import { POWERS } from './powers';
import { SPIRIT } from './spirit';
import { useTricks } from './element-tricks';

/** more: the page has every patch there is, and shows the hearts, those with a price or those that look for a type first. */
export const MORE = ['hearts', 'prices', 'seekers'] as const;
export type More = (typeof MORE)[number];
export const NEW: { on: boolean; more: More | null } = { on: false, more: null };
/** Call it once, before the world starts. */
export function useNewBoard(more: More | null = null) { NEW.on = true; NEW.more = more; SPIRIT.free = true; useTricks(); }

export type Kind = 'bug' | 'bird' | 'plant';
/** What a patch does when it goes off. */
export type Does = 'bursts' | 'heals' | 'plates' | 'dives';
/** What it does for what it touches, as a part. */
export type Much = 'stronger' | 'quicker' | 'crits' | 'steals' | 'wider';
export type Into = 'stronger' | 'quicker' | 'twice';
export interface PatchInfo {
  readonly kind?: Kind;
  /** It gives this to all that it touches. */ readonly gives?: Element;
  /** It has this itself from the start. */ readonly own?: Element;
  readonly does?: Does;
  /** It is so strong by itself, and more for each patch of this kind or element that it touches or that lies in its area. */ readonly grows?: { readonly plain: number; readonly each: number; readonly of: Kind | Element; readonly area?: number };
  readonly helps?: { readonly what: Much; /** Without anything else. */ readonly plain: number; /** For each patch of this kind that it touches, or of this element in its area. */ readonly each: number; readonly of: Kind | Element; /** How many squares its area reaches. Without it, only what it touches counts. */ readonly area?: number };
  /** Fire can have so many more stacks for each Fire patch that it touches. */ readonly holds?: number;
  /** It weakens what lies at its taking side, by PRICE.takes, and its giving side gets PRICE.gives times what that was worth: as strength, as speed, or by going off once more every few times. */ readonly price?: Into;
  /** It repeats what is at its open side, and so strong. */ readonly repeats?: number;
  /** A heart: so much more health, and what else it does. */ readonly health?: number;
  /** So much health comes back each second, and to friends this near too. */ readonly mends?: number; readonly near?: number;
  /** Whoever hits you gets so many stacks of its element. */ readonly stings?: number;
  /** Everything that touches it is weaker by this part. */ readonly weighs?: number;
  /** All your damage is higher by the first part, and all that you take by the second. */ readonly rages?: readonly [deals: number, takes: number];
  /** All your damage is higher by this part when you have no health left, and by less the more you have. */ readonly grim?: number;
}
/** Everything that is no gear. A new patch is one line here, its sides in open-sides.ts, and words if it does something new. */
export const PATCHES = {
  ladybird: { kind: 'bug', helps: { what: 'stronger', plain: 0.12, each: 0.08, of: 'plant' } },
  queen_bee: { kind: 'bug', helps: { what: 'quicker', plain: 0.1, each: 0.1, of: 'bug' } },
  mosquito: { kind: 'bug', helps: { what: 'steals', plain: 0.1, each: 0, of: 'bug' } },
  black_cat: { helps: { what: 'crits', plain: 0, each: 0.1, of: 'shadow', area: 2 } },
  candle: { holds: 3 },
  firecracker: { kind: 'plant', does: 'bursts' },
  healing_patch: { does: 'heals' },
  turtle: { does: 'plates' },
  crow_feather: { kind: 'bird', own: 'shadow', does: 'dives' },
  beehive: { does: 'heals', grows: { plain: 0.5, each: 0.35, of: 'plant', area: 2 } },
  frog: { does: 'dives', grows: { plain: 0.5, each: 0.35, of: 'bug' } },
  magpie_nest: { kind: 'bird', does: 'plates', grows: { plain: 0.5, each: 0.35, of: 'bird' } },
  hot_coal: { own: 'fire', does: 'bursts', grows: { plain: 0.5, each: 0.25, of: 'fire', area: 2 } },
  night_owl: { kind: 'bird', own: 'shadow', does: 'dives', grows: { plain: 0.5, each: 0.25, of: 'shadow' } },
  sunflower: { kind: 'plant', own: 'radiance', does: 'heals', grows: { plain: 0.5, each: 0.25, of: 'radiance' } },
  echo_shell: { repeats: 0.5 },
  bird_bath: { helps: { what: 'stronger', plain: 0, each: 0.1, of: 'bird', area: 2 } },
  star_lantern: { helps: { what: 'wider', plain: 0, each: 0.2, of: 'radiance', area: 2 } },
  siphon: { price: 'stronger' },
  quick_feather: { kind: 'bird', price: 'quicker' },
  twin_cherry: { kind: 'plant', price: 'twice' },
  cloth_heart: { health: 40 },
  clover_heart: { kind: 'plant', health: 20, mends: 1 },
  firefly_heart: { kind: 'bug', own: 'fire', health: 25, stings: 3 },
  dove_heart: { kind: 'bird', own: 'radiance', health: 25, mends: 0.8, near: 6 },
  heavy_heart: { kind: 'bug', own: 'shadow', health: 65, weighs: 0.3 },
  thorn_heart: { kind: 'plant', own: 'fire', health: 55, rages: [0.12, 0.15] },
  raven_heart: { kind: 'bird', own: 'shadow', health: 20, grim: 0.35 },
  fire_patch: { gives: 'fire' }, shadow_patch: { gives: 'shadow' }, radiance_patch: { gives: 'radiance' },
} as const satisfies { readonly [I in SidedId]?: PatchInfo };
export type PatchId = keyof typeof PATCHES;
export const patchOf = (id: ItemId): PatchInfo | null => (Object.hasOwn(PATCHES, id) ? PATCHES[id as PatchId] : null);
/** What each does for an action with `part` 1 that touches it. bursts and dives: damage. heals, plates: health. */
export const POWER: Record<Does, number> = { bursts: 12, dives: 18, heals: 16, plates: 16 };
/** So much of it is left for the next patch that one sets off. */
export const STEP = 0.7;

/** Turned around its first square there, and laid out from its upper left corner in patchwork.ts. */
export function lyingOf({ item, x, y, turn }: Placed): Lying | null {
  if (!isSidedId(item)) return null;
  const at = { id: item, x: 0, y: 0, turn }, cells = squaresOf(at);
  return { ...at, x: x - Math.min(...cells.map(c => c[0])), y: y - Math.min(...cells.map(c => c[1])) };
}
export function placedOf(p: Lying): Placed {
  const cells = squaresOf(p);
  return { item: p.id, x: Math.min(...cells.map(c => c[0])), y: Math.min(...cells.map(c => c[1])), turn: p.turn };
}
const slotOf = (id: ItemId): WearSlot | null => wornIn(id) ?? null;

/** How much damage a weapon does each second by its hits alone. features/new-board.ts says so, because weapons are there. */
export const HITS: { of: (weapon: ItemId) => number } = { of: () => 0 };
/** What a piece is worth is counted in whole actions: 1 is a patch that goes off with one of the four, right beside the gear. So much damage a second is worth the same for a weapon: one Crow Feather, which also hits one enemy. ring: what a dash or Shift does by itself with an element. finish: the part of a weapon's damage that its Finisher and right click do, which is what goes off twice. dash, ability: what a dash or a pendant's ability is good for besides the patches it sets off, for whatever makes it faster or go off twice. */
export const WORTH = { second: POWER.dives / 4, heart: 1, ring: 0.5, finish: 0.4, dash: 1, ability: 2 };
/** The one rule of all patches with a price: one side loses this part of what it does, and the other side gets so many times that. What something does is measured the same way for everything (WORTH), so feeding it an idle patch gives nothing. */
export const PRICE = { takes: 0.3, gives: 3 };

/** What a patch with a price does right now. from, to: what lies at its two sides. moved: what the first one lost, in whole actions. gain: what the second one got of it, as a part. */
export interface Price { readonly at: number; readonly from: number; readonly to: number; readonly part: number; readonly moved: number; readonly gain: number }
/** One that goes off. step: how far from the gear. */
export interface Goes { readonly at: number; readonly step: number }
/** What a board comes to. Everything goes by the number of a piece in `pieces`. */
export interface Read {
  readonly pieces: readonly Lying[];
  /** What each is sewn to. */ readonly sewn: readonly (readonly number[])[];
  /** What each has, at most one of its own. With several they take turns. */ readonly elements: readonly (readonly Element[])[];
  /** What patches do for each. */ readonly helped: readonly Readonly<Record<Much, number>>[];
  /** How strong each is, 1 without any help. What makes it stronger adds up, and each thing that makes it weaker takes its part of the rest, so nothing ever gets to zero. */ readonly strength: readonly number[];
  /** How much of that came from a Siphon. */ readonly gained: readonly number[];
  /** How much faster gear is through a Quick Feather. It isn't in `helped`, because a banner hands that on. */ readonly faster: readonly number[];
  /** What each really does in a fight, before any price, in whole actions (WORTH). Nothing for one that lies idle. */ readonly worth: readonly number[];
  /** Those with a price that have something at both sides. */ readonly prices: readonly Price[];
  /** So often each goes off once more, for each time that it does. */ readonly twice: readonly number[];
  /** What each patch of `helps` comes to right now. */ readonly much: readonly number[];
  /** All that goes off with each piece of gear, the nearest first. */ readonly sets: Readonly<Partial<Record<WearSlot, readonly Goes[]>>>;
  /** Where each piece of gear lies. */ readonly gear: Readonly<Partial<Record<WearSlot, number>>>;
  /** So many more stacks of Fire. */ readonly holds: number;
  /** What all hearts together bring. */ readonly health: number;
  /** Echo Shells, and what each repeats. */ readonly shells: readonly { readonly at: number; readonly of: number }[];
}
/** How many squares lie between two pieces, as steps. */
const apart = (a: Lying, b: Lying) => Math.min(...squaresOf(a).flatMap(([x, y]) => squaresOf(b).map(([u, v]) => Math.abs(x - u) + Math.abs(y - v))));
/** How many of these a patch counts. One with two elements is half of each. */
export function countOf(read: Pick<Read, 'pieces' | 'sewn' | 'elements'>, at: number, of: Kind | Element, area?: number): number {
  const { pieces, sewn, elements } = read, me = pieces[at]!, all = area ? pieces.flatMap((p, i) => (i !== at && patchOf(p.id) && apart(me, p) <= area ? [i] : [])) : sewn[at]!.filter(i => patchOf(pieces[i]!.id));
  return all.reduce((sum, i) => { const own = patchOf(pieces[i]!.id)!; return sum + (own.kind === of ? 1 : elements[i]!.includes(of as Element) ? 1 / elements[i]!.length : 0); }, 0);
}
export function readBoard(pieces: readonly Lying[]): Read {
  const sets: Partial<Record<WearSlot, Goes[]>> = {}, gear: Partial<Record<WearSlot, number>> = {}, near = pieces.map(() => new Set<number>());
  for (const t of touches(pieces)) if (t.sewn) { near[t.from]!.add(t.to); near[t.to]!.add(t.from); }
  const sewn = near.map(s => [...s]), infos = pieces.map(p => patchOf(p.id));
  const elements = pieces.map((_, i) => { const own = infos[i]?.gives ?? infos[i]?.own; return [...new Set([...(own ? [own] : []), ...(infos[i]?.gives ? [] : sewn[i]!.flatMap(j => infos[j]?.gives ?? []))])]; });
  const read = { pieces, sewn, elements }, helped = pieces.map(() => ({ stronger: 0, quicker: 0, crits: 0, steals: 0, wider: 0 })), light = sewn.map(near => near.reduce((n, j) => n * (1 - (infos[j]?.weighs ?? 0)), 1));
  const much = infos.map((info, i) => { const h = info?.helps; return h ? (h.plain + (h.each && h.each * countOf(read, i, h.of, h.area))) * light[i]! : 0; });
  infos.forEach((info, i) => { if (info?.helps) for (const j of sewn[i]!) helped[j]![info.helps.what] += much[i]!; });
  pieces.forEach((p, i) => {
    const slot = infos[i] ? null : slotOf(p.id); if (!slot) return;
    gear[slot] = i;
    const met = new Set<number>(), list: Goes[] = []; let edge = [i];
    for (let step = 0; edge.length; step++) { edge = edge.flatMap(from => sewn[from]!.filter(j => { if (!infos[j]?.does || met.has(j)) return false; met.add(j); list.push({ at: j, step }); return true; })); }
    sets[slot] = list;
  });
  const holds = infos.reduce((sum, info, i) => sum + (info?.holds ? info.holds * countOf(read, i, 'fire') * light[i]! : 0), 0);
  const shells = infos.flatMap((info, i) => (info?.repeats ? sewn[i]!.filter(j => !infos[j] || infos[j]!.does).map(of => ({ at: i, of })) : []));
  const plain = helped.map((h, i) => { const g = infos[i]?.grows; return (g ? g.plain + g.each * countOf(read, i, g.of, g.area) : 1) * (1 + h.stronger) * light[i]!; }), paid = pay(pieces, infos, { elements, sets, gear, helped }, plain, light), health = Math.round(infos.reduce((sum, info, i) => sum + (info?.health ?? 0) * paid.strength[i]!, 0));
  return { pieces, sewn, elements, helped, ...paid, much, sets, gear, holds: Math.round(holds), health, shells };
}
/** What the patches with a price come to. All of them count what things are worth without any price, and what one gives is nothing that the next one could take or make larger. So however many there are, a board gains PRICE.gives times what it lost, and a row of them never grows by itself. */
function pay(pieces: readonly Lying[], infos: readonly (PatchInfo | null)[], { elements, sets, gear, helped }: Pick<Read, 'elements' | 'sets' | 'gear' | 'helped'>, plain: readonly number[], light: readonly number[]): Pick<Read, 'strength' | 'gained' | 'faster' | 'worth' | 'prices' | 'twice'> {
  const slots = Object.keys(gear) as WearSlot[], acts = (slot: WearSlot) => (slot === 'weapon' ? 2 : 1), by = (slot: WearSlot) => (slot === 'weapon' ? 1 : plain[gear[slot]!]!), slotAt = (i: number) => slots.find(s => gear[s] === i), none = () => pieces.map(() => 0), gained = none(), faster = none(), twice = none();
  /** How much more often this gear is used through a Quick Feather. */
  const often = (slot: WearSlot) => { const i = gear[slot]!; return 1 + faster[i]! / (1 + helped[i]!.quicker); };
  const setsOff = (slot: WearSlot) => sets[slot]!.reduce((sum, g) => sum + acts(slot) * STEP ** g.step * plain[g.at]!, 0);
  /** For a strength of 1, with the strength that everything else has, and as often as it goes off by now. */
  const ones = () => pieces.map((p, i) => {
    if (infos[i]?.health) return WORTH.heart;
    if (infos[i]) return slots.reduce((sum, slot) => { const g = sets[slot]?.find(s => s.at === i); return sum + (g ? acts(slot) * STEP ** g.step * by(slot) * often(slot) : 0); }, 0);
    const slot = slotAt(i); if (!slot) return 0;
    return often(slot) * (slot === 'weapon' ? HITS.of(p.id) / WORTH.second : setsOff(slot) + (elements[i]!.length ? WORTH.ring : 0));
  });
  const worth = ones().map((w, i) => w * plain[i]!), ends = new Map<number, { from?: number; to?: number }>();
  /** How much all of it would be worth once more: twice as strong, twice as fast, or twice each time. 0: that means nothing for this one. */
  const whole = (to: number, into: Into, one: readonly number[] = ones()) => {
    const slot = slotAt(to), all = one[to]! * plain[to]!, besides = slot === 'boots' ? WORTH.dash : slot === 'pendant' && POWERS.on && powerIn(pieces[to]!.id) ? WORTH.ability : 0;
    if (into === 'stronger') return one[to]!;
    if (slot === 'weapon') return into === 'twice' ? all * WORTH.finish : all + setsOff(slot);
    return slot ? all + besides * often(slot) : into === 'twice' && !infos[to]?.health ? all : 0;
  };
  for (const t of touches(pieces)) if (t.sewn) for (const [at, other, way] of [[t.from, t.to, t.way], [t.to, t.from, (t.way + 2) % 4]] as const) if (infos[at]?.price) { const end = ends.get(at) ?? ends.set(at, {}).get(at)!; if (sideOf(pieces[at]!, way) === 'takes') end.from = other; else end.to = other; }
  const pays = [...ends].flatMap(([at, { from, to }]) => {
    if (from === undefined || to === undefined || from === to || !worth[from]) return [];
    const into = infos[at]!.price!;
    return whole(to, into) ? [{ at, from, to, into, part: PRICE.takes * light[at]! }] : [];
  });
  // Several at the same piece each take their part of what the others left, and share what that comes to.
  const keeps = pieces.map((_, i) => pays.reduce((n, p) => (p.from === i ? n * (1 - p.part) : n), 1)), asked = pieces.map((_, i) => pays.reduce((n, p) => (p.from === i ? n + p.part : n), 0));
  const paid = (only: (into: Into) => boolean) => {
    const one = ones();
    return pays.filter(p => only(p.into)).map(({ at, from, to, into, part }): Price & { into: Into } => { const moved = worth[from]! * (1 - keeps[from]!) * part / asked[from]!; return { at, from, to, into, part, moved, gain: moved * PRICE.gives / whole(to, into, one) }; });
  };
  // Speed comes first, because what is used more often gets more out of the other two: so they give less of it, and the same in all.
  const quick = paid(into => into === 'quicker'); for (const { to, gain } of quick) faster[to]! += gain;
  const prices = [...quick, ...paid(into => into !== 'quicker')]; for (const { into, to, gain } of prices) if (into !== 'quicker') (into === 'stronger' ? gained : twice)[to]! += gain;
  return { strength: plain.map((s, i) => s * keeps[i]! + gained[i]!), gained, faster, worth, prices, twice };
}
/** How strong the boots or the pendant make a patch that they set off, besides its own strength. What Siphons gave to both adds up and isn't multiplied, and nothing that goes off once more has any of it. */
export function pushOf({ gear, strength, gained }: Read, slot: WearSlot, at: number, again = false): number {
  const g = gear[slot], [all, more] = slot === 'weapon' || g === undefined ? [1, 0] : [strength[g]!, gained[g]!];
  return again ? (all - more) * (1 - gained[at]! / strength[at]!) : all - more * gained[at]! / strength[at]!;
}
/** The same object for the same board, as it is asked for with every hit. */
const known = new WeakMap<readonly Placed[], Read>();
export function readPlaced(placed: readonly Placed[]): Read {
  let read = known.get(placed);
  if (!read) known.set(placed, read = readBoard(placed.flatMap(p => lyingOf(p) ?? [])));
  return read;
}
/** How much more Fire can hold, as elementals.ts asks for it. */
export const bendsOf = ({ holds }: Read, most: number): Bend[] => (holds ? [{ on: 'fire', most: holds / most }] : []);

/** Everything there is to lay, besides gear. */
export const SUPPLY: readonly PatchId[] = ['fire_patch', 'fire_patch', 'shadow_patch', 'shadow_patch', 'radiance_patch', 'firecracker', 'firecracker', 'healing_patch', 'crow_feather', 'turtle', 'echo_shell', 'black_cat', 'candle', 'ladybird', 'queen_bee', 'mosquito'];
/** And for the page with the hearts, which are first, so that they lie side by side on the table. */
export const ALL_HEARTS: readonly PatchId[] = ['cloth_heart', 'clover_heart', 'firefly_heart', 'dove_heart', 'heavy_heart', 'thorn_heart', 'raven_heart'];
export const supply = (): readonly PatchId[] => (NEW.more ? [...ALL_HEARTS, 'siphon', 'siphon', 'quick_feather', 'quick_feather', 'twin_cherry', 'twin_cherry', 'bird_bath', 'star_lantern', 'magpie_nest', 'beehive', 'hot_coal', 'sunflower', 'frog', 'night_owl', 'crow_feather', ...SUPPLY] : SUPPLY);
export type Arm = 'moonsliver' | 'cloud_staff' | 'silver_shield';
export type Role = 'damage' | 'tank' | 'support';
type Rows = readonly (readonly [ItemId, number, number, number])[];
export const NEW_POCKETS = 24;
/** What the page begins with for each weapon: good, and not the best there is (`npm run balance -- --new-board make` looks for them). */
const LAYOUTS: Record<Role, Record<Arm, Rows>> = {
  damage: {
    moonsliver: [['moonsliver', 2, 3, 3], ['leather_boots', 5, 4, 3], ['blue_pendant', 3, 2, 3], ['fire_patch', 2, 4, 0], ['shadow_patch', 4, 5, 1], ['shadow_patch', 3, 0, 1], ['firecracker', 4, 2, 1], ['firecracker', 3, 1, 1], ['crow_feather', 5, 3, 0], ['echo_shell', 3, 4, 3], ['black_cat', 2, 2, 2], ['ladybird', 1, 3, 1], ['queen_bee', 4, 4, 1], ['mosquito', 4, 1, 0]],
    cloud_staff: [['cloud_staff', 3, 2, 0], ['leather_boots', 4, 2, 1], ['blue_pendant', 2, 3, 1], ['fire_patch', 2, 2, 2], ['shadow_patch', 2, 5, 0], ['shadow_patch', 5, 2, 3], ['firecracker', 3, 1, 3], ['firecracker', 5, 3, 0], ['crow_feather', 2, 4, 3], ['echo_shell', 1, 2, 1], ['black_cat', 3, 5, 3], ['ladybird', 4, 4, 1], ['queen_bee', 1, 3, 0], ['mosquito', 1, 4, 3]],
    silver_shield: [['silver_shield', 3, 3, 1], ['leather_boots', 2, 2, 0], ['blue_pendant', 5, 2, 2], ['fire_patch', 4, 2, 1], ['shadow_patch', 2, 4, 2], ['shadow_patch', 2, 1, 0], ['firecracker', 2, 3, 0], ['firecracker', 3, 1, 3], ['crow_feather', 5, 3, 3], ['echo_shell', 5, 4, 3], ['black_cat', 1, 3, 3], ['ladybird', 4, 5, 0], ['queen_bee', 3, 5, 2], ['mosquito', 2, 5, 0]],
  },
  tank: {
    moonsliver: [['moonsliver', 2, 3, 3], ['leather_boots', 2, 2, 0], ['blue_pendant', 3, 4, 1], ['turtle', 2, 4, 1], ['radiance_patch', 4, 4, 2], ['firecracker', 3, 1, 3], ['firecracker', 1, 4, 2], ['healing_patch', 2, 5, 0], ['echo_shell', 1, 2, 0], ['ladybird', 3, 0, 0], ['queen_bee', 3, 5, 3], ['mosquito', 1, 3, 3], ['fire_patch', 5, 3, 2], ['candle', 5, 4, 0]],
    cloud_staff: [['cloud_staff', 3, 2, 2], ['leather_boots', 3, 0, 2], ['blue_pendant', 4, 3, 1], ['turtle', 4, 2, 1], ['radiance_patch', 2, 4, 0], ['firecracker', 2, 2, 2], ['firecracker', 2, 0, 2], ['healing_patch', 4, 4, 1], ['echo_shell', 3, 1, 1], ['ladybird', 5, 4, 2], ['queen_bee', 5, 3, 0], ['mosquito', 1, 2, 0], ['fire_patch', 3, 5, 2], ['candle', 4, 5, 1]],
    silver_shield: [['silver_shield', 3, 2, 2], ['leather_boots', 2, 3, 3], ['blue_pendant', 3, 5, 3], ['turtle', 2, 2, 2], ['radiance_patch', 4, 4, 1], ['firecracker', 4, 5, 2], ['firecracker', 3, 4, 3], ['healing_patch', 3, 6, 3], ['echo_shell', 3, 1, 1], ['ladybird', 5, 3, 1], ['queen_bee', 5, 2, 2], ['mosquito', 4, 1, 3], ['fire_patch', 2, 1, 1], ['candle', 1, 2, 3]],
  },
  support: {
    moonsliver: [['moonsliver', 2, 3, 1], ['leather_boots', 3, 2, 0], ['blue_pendant', 3, 4, 1], ['healing_patch', 4, 4, 2], ['radiance_patch', 5, 3, 2], ['echo_shell', 1, 2, 0], ['ladybird', 5, 4, 2], ['queen_bee', 3, 5, 1], ['firecracker', 4, 5, 3], ['firecracker', 5, 2, 2], ['turtle', 2, 2, 2], ['fire_patch', 3, 1, 3], ['fire_patch', 1, 3, 3], ['candle', 1, 4, 3]],
    cloud_staff: [['cloud_staff', 3, 2, 2], ['leather_boots', 1, 3, 0], ['blue_pendant', 4, 3, 0], ['healing_patch', 4, 4, 2], ['radiance_patch', 2, 2, 1], ['echo_shell', 1, 4, 3], ['ladybird', 3, 1, 1], ['queen_bee', 5, 3, 0], ['firecracker', 5, 4, 0], ['firecracker', 3, 5, 3], ['turtle', 2, 4, 3], ['fire_patch', 6, 2, 3], ['fire_patch', 4, 1, 3], ['candle', 5, 2, 2]],
    silver_shield: [['silver_shield', 3, 3, 2], ['leather_boots', 2, 3, 1], ['blue_pendant', 1, 4, 3], ['healing_patch', 1, 3, 3], ['radiance_patch', 6, 3, 3], ['echo_shell', 3, 2, 1], ['ladybird', 3, 5, 3], ['queen_bee', 5, 4, 3], ['firecracker', 4, 2, 3], ['firecracker', 5, 3, 0], ['turtle', 2, 2, 2], ['fire_patch', 4, 5, 1], ['fire_patch', 1, 2, 1], ['candle', 2, 5, 2]],
  },
};
/** For the page where they have a price: the same with one of those at work (`trades` in scripts/balance/new-board.ts looks for them). */
const TRADES: typeof LAYOUTS = {
  damage: {
    moonsliver: [['moonsliver', 2, 3, 0], ['leather_boots', 0, 4, 3], ['blue_pendant', 5, 3, 0], ['fire_patch', 1, 4, 3], ['shadow_patch', 5, 4, 2], ['shadow_patch', 4, 5, 3], ['firecracker', 3, 5, 0], ['firecracker', 1, 5, 0], ['crow_feather', 4, 3, 2], ['echo_shell', 6, 3, 2], ['black_cat', 4, 4, 1], ['ladybird', 1, 3, 2], ['queen_bee', 5, 2, 0], ['mosquito', 4, 2, 0], ['siphon', 3, 3, 0]],
    cloud_staff: [['cloud_staff', 2, 1, 1], ['leather_boots', 5, 2, 0], ['blue_pendant', 2, 3, 1], ['fire_patch', 2, 5, 3], ['shadow_patch', 1, 1, 2], ['shadow_patch', 4, 4, 3], ['firecracker', 2, 4, 1], ['firecracker', 4, 3, 3], ['crow_feather', 4, 2, 0], ['echo_shell', 3, 3, 2], ['black_cat', 3, 2, 3], ['ladybird', 4, 0, 3], ['queen_bee', 3, 0, 2], ['mosquito', 2, 0, 2], ['siphon', 2, 2, 1]],
    silver_shield: [['silver_shield', 4, 0, 0], ['leather_boots', 1, 0, 2], ['blue_pendant', 2, 2, 1], ['fire_patch', 5, 2, 3], ['shadow_patch', 3, 2, 0], ['shadow_patch', 2, 3, 1], ['firecracker', 6, 0, 2], ['firecracker', 4, 2, 1], ['crow_feather', 1, 1, 0], ['echo_shell', 2, 1, 2], ['black_cat', 1, 2, 3], ['ladybird', 3, 1, 3], ['queen_bee', 0, 0, 1], ['mosquito', 0, 1, 2], ['siphon', 3, 0, 2]],
  },
  tank: {
    moonsliver: [['moonsliver', 3, 3, 3], ['leather_boots', 3, 5, 2], ['blue_pendant', 0, 3, 0], ['turtle', 5, 4, 0], ['radiance_patch', 5, 5, 3], ['firecracker', 0, 2, 3], ['firecracker', 6, 3, 0], ['healing_patch', 4, 4, 1], ['echo_shell', 6, 4, 2], ['ladybird', 3, 2, 2], ['queen_bee', 4, 2, 3], ['mosquito', 5, 2, 2], ['fire_patch', 3, 4, 3], ['candle', 2, 4, 1], ['twin_cherry', 1, 3, 0]],
    cloud_staff: [['cloud_staff', 4, 3, 2], ['leather_boots', 1, 4, 3], ['blue_pendant', 3, 6, 0], ['turtle', 4, 6, 3], ['radiance_patch', 3, 3, 3], ['firecracker', 5, 3, 0], ['firecracker', 2, 4, 2], ['healing_patch', 3, 4, 2], ['echo_shell', 5, 6, 2], ['ladybird', 5, 5, 0], ['queen_bee', 5, 4, 2], ['mosquito', 4, 2, 3], ['fire_patch', 6, 3, 3], ['candle', 6, 2, 0], ['twin_cherry', 2, 5, 0]],
    silver_shield: [['silver_shield', 4, 3, 1], ['leather_boots', 1, 2, 3], ['blue_pendant', 4, 1, 3], ['turtle', 5, 2, 3], ['radiance_patch', 3, 4, 3], ['firecracker', 2, 2, 0], ['firecracker', 3, 2, 2], ['healing_patch', 4, 2, 0], ['echo_shell', 3, 1, 0], ['ladybird', 6, 2, 3], ['queen_bee', 6, 3, 3], ['mosquito', 6, 4, 2], ['fire_patch', 1, 1, 1], ['candle', 0, 1, 0], ['twin_cherry', 2, 3, 0]],
  },
  support: {
    moonsliver: [['moonsliver', 6, 1, 0], ['leather_boots', 3, 3, 2], ['blue_pendant', 3, 1, 0], ['healing_patch', 3, 2, 2], ['radiance_patch', 6, 5, 0], ['echo_shell', 3, 0, 1], ['ladybird', 6, 0, 0], ['queen_bee', 4, 4, 3], ['firecracker', 6, 4, 3], ['firecracker', 4, 2, 2], ['turtle', 5, 2, 1], ['fire_patch', 5, 3, 2], ['fire_patch', 2, 2, 0], ['candle', 2, 1, 3], ['quick_feather', 4, 1, 2]],
    cloud_staff: [['cloud_staff', 6, 2, 2], ['leather_boots', 3, 3, 1], ['blue_pendant', 5, 6, 2], ['healing_patch', 5, 5, 0], ['radiance_patch', 6, 5, 1], ['echo_shell', 4, 5, 0], ['ladybird', 2, 3, 2], ['queen_bee', 5, 2, 1], ['firecracker', 4, 4, 0], ['firecracker', 6, 1, 1], ['turtle', 5, 4, 2], ['fire_patch', 6, 0, 0], ['fire_patch', 2, 4, 1], ['candle', 1, 4, 1], ['quick_feather', 4, 3, 0]],
    silver_shield: [['silver_shield', 3, 5, 1], ['leather_boots', 4, 2, 0], ['blue_pendant', 6, 5, 3], ['healing_patch', 5, 4, 1], ['radiance_patch', 6, 4, 1], ['echo_shell', 3, 4, 1], ['ladybird', 2, 6, 0], ['queen_bee', 2, 5, 3], ['firecracker', 5, 3, 3], ['firecracker', 4, 1, 3], ['turtle', 5, 5, 2], ['fire_patch', 5, 6, 2], ['fire_patch', 3, 2, 0], ['candle', 2, 2, 2], ['quick_feather', 4, 3, 1]],
  },
};
/** And for the page with those that look for a type (`seekers` there). */
const SEEKERS: typeof LAYOUTS = {
  damage: {
    moonsliver: [['moonsliver', 4, 1, 1], ['leather_boots', 2, 3, 0], ['blue_pendant', 1, 2, 3], ['fire_patch', 0, 1, 0], ['shadow_patch', 5, 3, 2], ['shadow_patch', 6, 2, 2], ['firecracker', 1, 1, 2], ['firecracker', 5, 2, 1], ['crow_feather', 3, 2, 2], ['echo_shell', 2, 0, 1], ['black_cat', 4, 2, 0], ['ladybird', 6, 0, 1], ['queen_bee', 5, 0, 0], ['mosquito', 4, 0, 3], ['hot_coal', 2, 1, 0]],
    cloud_staff: [['cloud_staff', 2, 4, 3], ['leather_boots', 2, 1, 2], ['blue_pendant', 1, 2, 1], ['fire_patch', 4, 1, 2], ['shadow_patch', 2, 5, 2], ['shadow_patch', 1, 3, 2], ['firecracker', 5, 3, 0], ['firecracker', 4, 2, 3], ['crow_feather', 2, 2, 0], ['echo_shell', 0, 2, 0], ['black_cat', 2, 3, 1], ['ladybird', 4, 5, 2], ['queen_bee', 3, 5, 1], ['mosquito', 1, 4, 3], ['hot_coal', 3, 2, 3]],
    silver_shield: [['silver_shield', 1, 0, 1], ['leather_boots', 0, 3, 1], ['blue_pendant', 1, 4, 0], ['fire_patch', 4, 2, 0], ['shadow_patch', 0, 2, 3], ['shadow_patch', 3, 0, 2], ['firecracker', 3, 2, 0], ['firecracker', 3, 1, 0], ['crow_feather', 3, 3, 2], ['echo_shell', 2, 4, 3], ['black_cat', 1, 2, 1], ['ladybird', 0, 1, 0], ['queen_bee', 0, 0, 2], ['mosquito', 4, 3, 0], ['hot_coal', 1, 2, 2]],
  },
  tank: {
    moonsliver: [['moonsliver', 2, 3, 2], ['leather_boots', 4, 1, 2], ['blue_pendant', 2, 1, 2], ['turtle', 3, 4, 2], ['radiance_patch', 3, 1, 1], ['firecracker', 1, 2, 2], ['firecracker', 2, 6, 1], ['healing_patch', 2, 2, 0], ['echo_shell', 4, 4, 3], ['ladybird', 1, 5, 2], ['queen_bee', 1, 4, 0], ['mosquito', 1, 3, 2], ['fire_patch', 3, 5, 0], ['candle', 3, 6, 2], ['magpie_nest', 3, 2, 2], ['crow_feather', 5, 2, 0], ['night_owl', 5, 3, 0]],
    cloud_staff: [['cloud_staff', 2, 5, 3], ['leather_boots', 1, 1, 3], ['blue_pendant', 3, 3, 2], ['turtle', 0, 5, 3], ['radiance_patch', 4, 4, 2], ['firecracker', 1, 6, 1], ['firecracker', 0, 4, 0], ['healing_patch', 3, 4, 1], ['echo_shell', 4, 3, 2], ['ladybird', 2, 6, 1], ['queen_bee', 3, 6, 1], ['mosquito', 4, 6, 0], ['fire_patch', 2, 2, 2], ['candle', 3, 2, 0], ['magpie_nest', 1, 3, 3], ['crow_feather', 1, 5, 2], ['night_owl', 0, 3, 1]],
    silver_shield: [['silver_shield', 4, 0, 0], ['leather_boots', 3, 4, 2], ['blue_pendant', 2, 1, 0], ['turtle', 2, 4, 1], ['radiance_patch', 3, 0, 1], ['firecracker', 1, 3, 2], ['firecracker', 1, 2, 2], ['healing_patch', 3, 1, 3], ['echo_shell', 1, 1, 0], ['ladybird', 5, 2, 0], ['queen_bee', 6, 1, 0], ['mosquito', 6, 0, 1], ['fire_patch', 2, 5, 3], ['candle', 2, 6, 2], ['magpie_nest', 2, 2, 3], ['crow_feather', 4, 2, 0], ['night_owl', 4, 3, 2]],
  },
  support: {
    moonsliver: [['moonsliver', 0, 5, 3], ['leather_boots', 2, 2, 0], ['blue_pendant', 3, 6, 1], ['healing_patch', 2, 4, 3], ['radiance_patch', 1, 3, 2], ['echo_shell', 5, 5, 2], ['ladybird', 1, 6, 2], ['queen_bee', 2, 6, 0], ['firecracker', 4, 4, 3], ['firecracker', 3, 3, 3], ['turtle', 2, 3, 3], ['fire_patch', 4, 6, 2], ['fire_patch', 1, 4, 0], ['candle', 5, 6, 0], ['beehive', 3, 4, 3]],
    cloud_staff: [['cloud_staff', 2, 3, 1], ['leather_boots', 5, 1, 3], ['blue_pendant', 1, 1, 0], ['healing_patch', 5, 3, 2], ['radiance_patch', 2, 2, 3], ['echo_shell', 3, 0, 1], ['ladybird', 2, 4, 2], ['queen_bee', 3, 4, 0], ['firecracker', 4, 2, 3], ['firecracker', 4, 0, 3], ['turtle', 2, 1, 1], ['fire_patch', 5, 4, 2], ['fire_patch', 1, 2, 1], ['candle', 6, 4, 2], ['beehive', 3, 1, 0]],
    silver_shield: [['silver_shield', 4, 2, 0], ['leather_boots', 6, 4, 1], ['blue_pendant', 4, 6, 3], ['healing_patch', 5, 4, 1], ['radiance_patch', 1, 4, 2], ['echo_shell', 3, 5, 0], ['ladybird', 6, 2, 3], ['queen_bee', 6, 3, 1], ['firecracker', 2, 4, 2], ['firecracker', 3, 3, 1], ['turtle', 3, 2, 1], ['fire_patch', 5, 5, 0], ['fire_patch', 4, 1, 0], ['candle', 3, 1, 3], ['beehive', 3, 4, 1]],
  },
};
export const layoutFor = (role: Role, arm: Arm): Rows => (NEW.more === 'prices' ? TRADES : NEW.more === 'seekers' ? SEEKERS : LAYOUTS)[role][arm];
/** Whether a patch does anything where it lies. */
export function worksAt(read: Read, at: number): boolean {
  const info = patchOf(read.pieces[at]!.id), near = read.sewn[at]!; if (!info) return true;
  const goes = (i: number) => Object.values(read.sets).some(list => list.some(g => g.at === i)), isGear = (i: number, ...slots: WearSlot[]) => slots.some(slot => read.gear[slot] === i);
  if (info.does) return goes(at);
  if (info.gives) return near.some(i => isGear(i, 'weapon', 'pendant', 'boots') || goes(i) || read.pieces[i]!.id === 'candle');
  if (info.health) return true;
  if (info.price) return read.prices.some(p => p.at === at);
  if (info.holds) return countOf(read, at, 'fire') > 0;
  if (info.repeats) return read.shells.some(s => s.at === at && (isGear(s.of, 'weapon', 'boots') || isGear(s.of, 'pendant') && !!read.sets.pendant?.length || goes(s.of)));
  const { what } = info.helps!;
  return read.much[at]! > 0 && near.some(i => helpsAt(read, what, i));
}
/** Whether one of two that are sewn together does anything for the other, so that the page laces only those. */
export const helpEachOther = (read: Read, a: number, b: number): boolean => doesFor(read, a, b) || doesFor(read, b, a);
function doesFor(read: Read, at: number, to: number): boolean {
  const info = patchOf(read.pieces[at]!.id), other = patchOf(read.pieces[to]!.id), goes = (i: number) => Object.values(read.sets).some(list => list.some(g => g.at === i));
  if (!info) return !!other?.does;
  if (info.weighs || info.grows && !info.grows.area && (other?.kind === info.grows.of || read.elements[to]!.includes(info.grows.of as Element))) return true;
  if (info.does) return !!other?.does && goes(at);
  if (info.gives) return !other || goes(to) || !!other.holds;
  if (info.price) return read.prices.some(p => p.at === at);
  if (info.holds) return read.elements[to]!.includes('fire');
  if (info.repeats) return worksAt(read, at) && read.shells.some(s => s.at === at && s.of === to);
  return !!info.helps && (helpsAt(read, info.helps.what, to) || !info.helps.area && !!info.helps.each && other?.kind === info.helps.of);
}
/** Whether their pendant hands on what touches it to everyone around its banner (features/powers.ts), so that all kinds of help have a use there. */
export const isBanner = (read: Read) => read.gear.pendant !== undefined && POWERS.on && powerIn(read.pieces[read.gear.pendant]!.id) === 'banner';
/** Whether this piece can use that kind of help. Boots and pendants have no hits of their own, so what they set off gets stronger. With an element they also make a ring. */
export function helpsAt(read: Read, what: Much, at: number): boolean {
  const info = patchOf(read.pieces[at]!.id), does = info?.does, slot = (Object.keys(read.gear) as WearSlot[]).find(s => read.gear[s] === at), colored = !!read.elements[at]!.length;
  if (what === 'quicker') return !!slot;
  if (slot === 'pendant' && what !== 'wider' && isBanner(read)) return true;
  if (slot === 'weapon') return true;
  if (slot) return what === 'stronger' && (colored || !!read.sets[slot]?.length) || what === 'wider' && colored;
  if (info?.health) return what === 'stronger' || what === 'wider' && !!info.near;
  return !!does && (what !== 'steals' || does === 'bursts' || does === 'dives') && (what !== 'wider' || does === 'bursts' || does === 'heals' && colored) && Object.values(read.sets).some(list => list.some(g => g.at === at));
}
