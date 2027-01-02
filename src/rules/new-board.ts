// On trial in the lab (/?test=rest&item=new-board, `&newboard`): a patchwork with few rules. This file says what each patch is, and reads a board. What happens in a fight is in features/new-board.ts, and what it tells people in client/ui/new-board-words.ts.
// 1. A patch helps whatever its open sides touch, gear and patches alike. Which sides are open is in open-sides.ts.
// 2. Some patches go off: with the Finisher and the right click if they touch the weapon, with Shift if they touch the pendant, and with the dash if they touch the boots. Each one that goes off sets off those that it touches, a bit weaker with each step away from the gear (STEP).
// 3. A patch is a bug, a bird or a plant, or none of them, and it can have an element. An element patch gives its element to all that it touches, and that isn't passed on.
//    So does everything else that a patch gives: how strong a piece is counts for its hits, for what it sets off if it has none of its own, and for the health of a heart.
// 4. With two elements, a piece has both and they take turns: one hit or one time that it goes off is the first, the next is the second. So each comes half as often, and nothing else has to be known about it.
import type { Bend } from './elementals';
import type { ItemId, WearSlot } from './items';
import { isSidedId, squaresOf, touches, type Lying, type SidedId } from './open-sides';
import { wornIn, type Element, type Placed } from './patchwork';
import { SPIRIT } from './spirit';
import { useTricks } from './element-tricks';

/** hearts: the page has all kinds of hearts to try, and more patches that look for a type. */
export const NEW = { on: false, hearts: false };
/** Call it once, before the world starts. */
export function useNewBoard(hearts = false) { NEW.on = true; NEW.hearts = hearts; SPIRIT.free = true; useTricks(); }

export type Kind = 'bug' | 'bird' | 'plant';
/** What a patch does when it goes off. */
export type Does = 'bursts' | 'heals' | 'plates' | 'dives';
/** What it does for what it touches, as a part. */
export type Much = 'stronger' | 'quicker' | 'crits' | 'steals' | 'wider';
export interface PatchInfo {
  readonly kind?: Kind;
  /** It gives this to all that it touches. */ readonly gives?: Element;
  /** It has this itself from the start. */ readonly own?: Element;
  readonly does?: Does;
  readonly helps?: { readonly what: Much; /** Without anything else. */ readonly plain: number; /** For each patch of this kind that it touches, or of this element in its area. */ readonly each: number; readonly of: Kind | Element; /** How many squares its area reaches. Without it, only what it touches counts. */ readonly area?: number };
  /** Fire can have so many more stacks for each Fire patch that it touches. */ readonly holds?: number;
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
  echo_shell: { repeats: 0.5 },
  bird_bath: { helps: { what: 'stronger', plain: 0, each: 0.1, of: 'bird', area: 2 } },
  star_lantern: { helps: { what: 'wider', plain: 0, each: 0.2, of: 'radiance', area: 2 } },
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

/** One that goes off. step: how far from the gear. */
export interface Goes { readonly at: number; readonly step: number }
/** What a board comes to. Everything goes by the number of a piece in `pieces`. */
export interface Read {
  readonly pieces: readonly Lying[];
  /** What each is sewn to. */ readonly sewn: readonly (readonly number[])[];
  /** What each has, at most one of its own. With several they take turns. */ readonly elements: readonly (readonly Element[])[];
  /** What patches do for each. */ readonly helped: readonly Readonly<Record<Much, number>>[];
  /** How strong each is, 1 without any help. What makes it stronger adds up, and each thing that makes it weaker takes its part of the rest, so nothing ever gets to zero. */ readonly strength: readonly number[];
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
  const strength = helped.map((h, i) => (1 + h.stronger) * light[i]!), health = Math.round(infos.reduce((sum, info, i) => sum + (info?.health ?? 0) * strength[i]!, 0));
  return { pieces, sewn, elements, helped, strength, much, sets, gear, holds: Math.round(holds), health, shells };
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
export const supply = (): readonly PatchId[] => (NEW.hearts ? [...ALL_HEARTS, 'bird_bath', 'star_lantern', 'crow_feather', ...SUPPLY] : SUPPLY);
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
export const layoutFor = (role: Role, arm: Arm): Rows => LAYOUTS[role][arm];
/** Whether a patch does anything where it lies. */
export function worksAt(read: Read, at: number): boolean {
  const info = patchOf(read.pieces[at]!.id), near = read.sewn[at]!; if (!info) return true;
  const goes = (i: number) => Object.values(read.sets).some(list => list.some(g => g.at === i)), isGear = (i: number, ...slots: WearSlot[]) => slots.some(slot => read.gear[slot] === i);
  if (info.does) return goes(at);
  if (info.gives) return near.some(i => isGear(i, 'weapon', 'pendant', 'boots') || goes(i) || read.pieces[i]!.id === 'candle');
  if (info.health) return true;
  if (info.holds) return countOf(read, at, 'fire') > 0;
  if (info.repeats) return read.shells.some(s => s.at === at && (isGear(s.of, 'weapon', 'boots') || isGear(s.of, 'pendant') && !!read.sets.pendant?.length || goes(s.of)));
  const { what } = info.helps!;
  return read.much[at]! > 0 && near.some(i => helpsAt(read, what, i));
}
/** Whether this piece can use that kind of help. Boots and pendants have no hits of their own, so what they set off gets stronger. With an element they also make a ring. */
export function helpsAt(read: Read, what: Much, at: number): boolean {
  const info = patchOf(read.pieces[at]!.id), does = info?.does, slot = (Object.keys(read.gear) as WearSlot[]).find(s => read.gear[s] === at), colored = !!read.elements[at]!.length;
  if (what === 'quicker') return !!slot;
  if (slot === 'weapon') return true;
  if (slot) return what === 'stronger' && (colored || !!read.sets[slot]?.length) || what === 'wider' && colored;
  if (info?.health) return what === 'stronger' || what === 'wider' && !!info.near;
  return !!does && (what !== 'steals' || does === 'bursts' || does === 'dives') && (what !== 'wider' || does === 'bursts' || does === 'heals' && colored) && Object.values(read.sets).some(list => list.some(g => g.at === at));
}
