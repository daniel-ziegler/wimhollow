// Which patch leads to which: what someone wears and their weapon decide the next patch they learn, instead of chance.
// Nothing here names a patch. It all follows from what PIECES, TAGS and KINDS say each one does, so a patch that is added, changed or taken out finds its place by itself.
import { rightOf, CLICKS } from './clicks';
import { WEAPONS, isWeapon } from './features/combat';
import { isOnTrial, type ItemId } from './items';
import { ACTS, isPatch, KIND_IDS, KINDS, PIECES, TAG_IDS, TAGS, type Change, type Kind, type Tag } from './patchwork';

/** The worlds where a patch leads to the next one and enemies teach their own tricks (patch-tricks.ts). On trial, so only pages of the lab are in here. every: a patch for so many enemies there, so that people see several. */
export const LEADS = new WeakMap<object, { readonly every?: number }>();

/** What a patch is about, in words that others can want. */
export type Trait = Tag | Kind | 'damage' | 'speed' | 'range' | 'healing' | 'health' | 'guard' | 'grudge' | 'crits' | 'finisher' | 'dash' | 'energy' | 'wait' | 'starts' | 'answers' | 'acts' | 'efficacy' | 'hits' | 'kills' | 'hurt' | 'room';
export interface Lead { readonly id: ItemId; /** What it follows from: a patch on the board, the weapon, or null if nothing led here. */ readonly from: ItemId | null; /** What links the two. */ readonly by: Trait | null; readonly much: number }

/** What a change to gear is about. */
const ABOUT: { readonly [K in keyof Change]?: readonly Trait[] } = {
  stronger: ['damage'], quicker: ['speed'], bigger: ['range'], grudge: ['grudge'], twice: ['damage', 'dash'], mends: ['healing'], steals: ['healing'], crits: ['crits'], finishes: ['damage', 'kills'], finales: ['finisher'], opens: ['dash', 'finisher'],
  mirrors: ['hits', 'damage'], giant: ['damage', 'range'], holds: ['energy'], drums: ['energy'], drinks: ['dash', 'energy'], brims: ['energy', 'damage'], bleeds: ['energy', 'hurt'], hastens: ['wait'], ticks: ['finisher', 'wait'],
  plates: ['guard', 'finisher'], dares: ['guard', 'dash'], simmers: ['damage'], pricks: ['hurt'], efficacy: ['efficacy'],
};
/** What each trait also calls for, besides more of itself. */
const CALLS: { readonly [T in Trait]?: readonly Trait[] } = { starts: ['answers'], answers: ['starts', 'answers'], hurt: ['guard', 'healing', 'health'], guard: ['hurt', 'grudge'], grudge: ['guard', 'health'], speed: ['hits'], wait: ['acts', 'energy'], energy: ['wait'], health: ['guard', 'healing'], healing: ['health'] };

const LIVING: readonly Trait[] = ['healing', 'health', 'guard', 'grudge', 'hurt'];
interface Facts { readonly is: ReadonlySet<Trait>; /** What it counts or helps, and does little without. */ readonly wants: ReadonlySet<Trait>; /** It does nothing until something sets it off. */ readonly waits: boolean }
const facts = new Map<ItemId, Facts>();
/** Whether what it does grows with the tags of this kind. Asked of the patch itself, so nobody has to write it down twice. */
const countsTag = (change: (around: { empty: number; charms: number; tags: Record<Tag, number> }) => Change, tag: Tag) => { const none = Object.fromEntries(TAG_IDS.map(t => [t, 0])) as Record<Tag, number>, at = { empty: 0, charms: 0 }; return JSON.stringify(change({ ...at, tags: none })) !== JSON.stringify(change({ ...at, tags: { ...none, [tag]: 4 } })); };
export function factsOf(item: ItemId): Facts {
  const had = facts.get(item);
  if (had) return had;
  const piece = PIECES[item], is = new Set<Trait>(), wants = new Set<Trait>(), many = TAGS[item] ?? [], sewn = piece?.sewn;
  // Whatever has every tag suits everyone, which would make it the next one for all.
  if (many.length < TAG_IDS.length) for (const tag of many) is.add(tag);
  if (KINDS[item]) is.add(KINDS[item]);
  if (ACTS.has(item)) is.add('acts');
  const about = (change: Change) => { for (const [key, value] of Object.entries(change) as [keyof Change, unknown][]) if (value && !(typeof value === 'number' && value < 0)) for (const t of ABOUT[key] ?? []) is.add(t); };
  if (piece?.change) { about(piece.change({ empty: 1, charms: 1, seen: 1, tags: Object.fromEntries(TAG_IDS.map(t => [t, 1])) as Record<Tag, number> })); for (const tag of TAG_IDS) if (countsTag(piece.change, tag)) wants.add(tag); }
  if (piece?.health) is.add('health');
  if (piece?.grows) is.add('health');
  if (piece?.raises || piece?.mixes) for (const tag of TAG_IDS) wants.add(tag);
  if (piece?.counts) wants.add(piece.counts.of);
  if (piece?.bends) { if (piece.bends.on) wants.add(piece.bends.on); else for (const tag of TAG_IDS) wants.add(tag); }
  if (piece?.clings || piece?.guards) is.add('guard');
  if (piece?.rooms) is.add('room');
  if (piece?.conducts) { is.add('energy'); wants.add('answers'); }
  if (piece?.passes || piece?.copies) { is.add('efficacy'); wants.add('damage'); }
  if (sewn) {
    if ('change' in sewn) { about(sewn.change); if ((KIND_IDS as readonly string[]).includes(sewn.to)) wants.add(sewn.to as Kind); }
    if ('pull' in sewn) about(sewn.pull);
    if ('moment' in sewn) { is.add('answers'); is.add(sewn.moment === 'stronger' ? 'damage' : sewn.moment === 'sooner' ? 'wait' : 'healing'); }
    if ('hurries' in sewn) { is.add('wait'); wants.add('acts'); wants.add('answers'); }
  }
  if (piece?.chain?.starts && piece.chain.starts !== 'breaks' && piece.chain.starts !== 'crits') { is.add('starts'); is.add(piece.chain.starts); }
  if (piece?.chain?.does) { is.add('answers'); if (piece.chain.spell === 'heals') is.add('healing'); }
  const waits = !!piece?.chain?.does || !!(sewn && 'moment' in sewn);
  const made = { is, wants, waits };
  facts.set(item, made);
  return made;
}

/** Whether it does something with what people have by now: what sets it off, a second patch of the element that it counts, or an element for whatever strengthens those. */
export function isOfUse(item: ItemId, known: ReadonlySet<ItemId>): boolean {
  const { counts, raises, mixes } = PIECES[item] ?? {}, all = [...known];
  if (factsOf(item).waits && !all.some(id => factsOf(id).is.has('starts'))) return false;
  if (counts && isTag(counts.of as Trait) && all.filter(id => id !== item && TAGS[id]?.includes(counts.of as Tag)).length < 2) return false;
  const elements = all.filter(id => PIECES[id]?.turns && !PIECES[id]?.greater).length;
  return !(raises && elements < 1) && !(mixes && elements < 3);
}

/** What a weapon calls for, from its own numbers. */
export function leansOf(weapon: ItemId): readonly Trait[] {
  // The Acorn Shield is no weapon of its own.
  if (/shield/.test(weapon)) return ['guard', 'grudge', 'health', 'hurt'];
  if (!isWeapon(weapon)) return [];
  const { moves, reach } = WEAPONS[weapon] as (typeof WEAPONS)['thorn_sword'], time = moves.reduce((a, m) => a + m.time, 0) / moves.length, damage = moves.reduce((a, m) => a + m.damage, 0) / moves.length;
  const helps = CLICKS[weapon]?.left === 'both' || rightOf(weapon)?.at === 'friends';
  if (helps) return ['healing', 'health', 'energy', 'life'];
  if (reach > 4) return ['crits', 'range', 'energy', 'damage'];
  if (damage >= 14 || time >= 700) return ['damage', 'finisher', 'range', 'kills'];
  if (time <= 400) return ['hits', 'speed', 'healing', 'crits'];
  return ['dash', 'finisher', 'damage', 'kills'];
}

/** How much each kind of link counts. serves: the next one counts or helps what this one is. served: this one does that to the next one. */
export const LINKS = { serves: 3, served: 2.5, calls: 1.4, same: 1, tag: 0.8, kind: 0.25, weapon: 2, later: 0.35, /** Staying alive leads to more of itself without end, so with a weapon that isn't about it this counts so much. */ unlike: 0.45, /** Every so many patches one comes that nothing led to, so that nobody stays in one corner. */ apart: 5 };
const isTag = (t: Trait): t is Tag => (TAG_IDS as readonly string[]).includes(t), isKind = (t: Trait): t is Kind => (KIND_IDS as readonly string[]).includes(t);
/** What many patches have says little about any two of them, such as Life, and what only a few have says much. 1 for the rarest. */
const rare = new Map<Trait, number>();
function rarity(t: Trait): number {
  if (!rare.size) { const all = (Object.keys(PIECES) as ItemId[]).filter(id => isPatch(id) && !isOnTrial(id)).map(factsOf); for (const f of all) for (const k of f.is) rare.set(k, (rare.get(k) ?? 0) + 1); for (const [k, n] of rare) rare.set(k, Math.min(1, Math.sqrt(4 / n))); }
  return rare.get(t) ?? 1;
}
/** How strongly one patch leads to another, and by what. */
export function linkOf(from: ItemId, to: ItemId): { much: number; by: Trait | null } {
  const a = factsOf(from), b = factsOf(to);
  let much = 0, best = 0, by: Trait | null = null;
  const add = (whole: number, t: Trait) => { const n = whole * rarity(t); much += n; if (n > best) { best = n; by = t; } };
  // Something that goes with every element goes with none in particular.
  for (const t of b.wants) if (a.is.has(t)) add(LINKS.serves / (b.wants.size > 2 ? 2 : 1), t);
  for (const t of a.wants) if (b.is.has(t)) add(LINKS.served / (a.wants.size > 2 ? 2 : 1), t);
  for (const t of a.is) { if (b.is.has(t) && t !== 'acts') add(isKind(t) ? LINKS.kind : isTag(t) ? LINKS.tag : LINKS.same, t); for (const c of CALLS[t] ?? []) if (b.is.has(c)) add(LINKS.calls, c); }
  return { much, by };
}
/**
 * What comes next for someone. left: the patches that may come for them now, in the order of their steps. on: those on their board. nth: how many they have learned.
 * Whatever would do nothing yet for want of others waits (`isOfUse`). Returns undefined only if none are left.
 */
export function nextLead(left: readonly ItemId[], on: readonly ItemId[], weapon: ItemId | null, known: ReadonlySet<ItemId>, nth: number): Lead | undefined {
  const ready = left.filter(id => isOfUse(id, known)), from = ready.length ? ready : left, leans = weapon ? leansOf(weapon) : [];
  const all = from.map((id, i): Lead => {
    const lead = { id, from: null as ItemId | null, by: null as Trait | null, much: 0 }; let best = 0;
    const add = (much: number, item: ItemId, by: Trait | null) => { lead.much += much; if (much > best) { best = much; lead.from = item; lead.by = by; } };
    leans.forEach((t, k) => { if (factsOf(id).is.has(t)) add(LINKS.weapon - k * LINKS.later, weapon!, t); });
    // Averaged, so that a full board doesn't drown out the weapon.
    const links = on.map(p => ({ p, ...linkOf(p, id) })).sort((a, b) => b.much - a.much).slice(0, 2);
    for (const { p, much, by } of links) if (much) add(much * (leans.length && by && LIVING.includes(by) && !leans.includes(by) ? LINKS.unlike : 1), p, by);
    return { ...lead, much: lead.much - i * 0.001 };
  });
  if (!all.length) return undefined;
  if (nth > 0 && nth % LINKS.apart === 0) { const least = Math.min(...all.map(l => l.much)), odd = all.find(l => l.much < least + 0.5)!; return { ...odd, from: null, by: null }; }
  return all.reduce((a, b) => (b.much > a.much ? b : a));
}
