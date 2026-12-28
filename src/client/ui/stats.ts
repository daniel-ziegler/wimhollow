// The numbers of an item, in worlds with gear: a small table for the tooltip, the bag's recipes and the workbench, and how it compares to what you wear.
// What you wear shows what it really does, with everything that is attached to it (numbers.ts). Every number comes from the rules, so nothing here gets old. What a number can't say is in item-effects.ts.
import { DASH } from '../../rules/config';
import { cropFrom, cropInfo } from '../../rules/crops';
import { CLOVER, TRAIL } from '../../rules/features/boots';
import type { Build, SlotBuild } from '../../rules/features/build';
import { WEAPONS, isWeapon, type Weapon } from '../../rules/features/combat';
import { LIFE, LIGHTNING, THROW } from '../../rules/features/elements';
import { GLOW } from '../../rules/features/glow';
import { GRUDGE, TAUNT } from '../../rules/features/grudges';
import { BALM, mendsWith, staffOf } from '../../rules/features/healing';
import { HEART_KINDS } from '../../rules/features/health';
import { KNIVES } from '../../rules/features/offhands';
import { givesOf, GUARD, lessBy } from '../../rules/features/shield';
import { ENERGIES, holdsOf } from '../../rules/spirit';
import { energyIn, isPast, isQuiver, isShield, itemInfo, ITEMS, listItems, RECIPE_IDS, RECIPES, type ItemId, type Items, type RecipeId, type Worn } from '../../rules/items';
import { numbersOf, plain } from './numbers';
import { aboutRight, rightKnown } from './right-known';
import { RATE } from './rate';
import { rangesOf } from './item-effects';
import { comboStrip } from './effect';

/** One line of the table. much: for comparing. less: the smaller one is better. */
export interface Stat { name: string; value: string; much?: number; less?: true }
const round = (n: number) => (n < 10 ? Math.round(n * 10) / 10 : Math.round(n));
export const seconds = (ms: number) => `${round(ms / 1000)} s`;
export const percent = (part: number) => `${Math.round(part * 100)}%`;
const minutes = (ms: number) => { if (ms % 60_000) return `${Math.round(ms / 1000)} s`; const all = Math.round(ms / 60_000), hours = Math.floor(all / 60); return hours ? `${hours} h${all % 60 ? ` ${all % 60} min` : ''}` : `${all} min`; };
const tiles = (n: number) => `${round(n)} tiles`;
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);

const DAMAGE = 'Damage', HEALING = 'Healing', HEALTH = 'Your health', REACH = 'Range', GLOWS = 'Friend’s damage', COOLDOWN = 'Cooldown', JUMPS = 'Lightning jumps';
const glow: Stat = { name: GLOWS, value: `+${percent(GLOW.stronger - 1)} for ${seconds(GLOW.lasts)}` };
/** A value that patches or a pendant changed is green, or red if it got worse. */
const mark = (text: string, now: number, was: number | undefined, less = false) => { const by = Math.round((now - (was ?? 0)) * 100); return by ? `<b class="${by > 0 !== less ? 'better' : 'worse'}">${text}</b>` : text; };
const list = (all: readonly number[], was: readonly number[] = []) => all.map((n, i) => mark(String(n), n, was[i])).join(', ');
const health = (much: number): Stat => ({ name: HEALTH, value: `+${much}`, much });
/** What a shield gives as long as it is worn. */
const worn = (item: ItemId): Stat[] => { const gives = givesOf(item); return [health(gives.health), { name: 'Armor', value: `+${gives.armor} <small>(−${percent(lessBy(gives.armor))} damage)</small>`, much: gives.armor }]; };

/** The table of one piece as `piece` has it. */
function gear(piece: SlotBuild): Stat[] {
  const { item } = piece, n = numbersOf(piece), was = numbersOf(plain(item)), { bigger } = n, long = (far: number) => mark(tiles(far * bigger), bigger, 1);
  const cooldown = (name = COOLDOWN): Stat => ({ name, value: mark(seconds(n.wait!), n.wait!, was.wait, true), much: n.wait! / 1000, less: true });
  const damage = (more = ''): Stat[] => (n.deals ? [{ name: DAMAGE, value: `${list(n.deals, was.deals)}${n.near ? `, and ${list(n.near, was.near)} close by` : ''}${more}`, much: sum(n.deals) }] : []);
  const healing = (more = ''): Stat[] => (n.heals ? [{ name: HEALING, value: `${list(n.heals, was.heals)}${more}`, much: sum(n.heals) }] : []);
  const jumps: Stat[] = n.jumps ? [{ name: JUMPS, value: `<b class="better">${n.jumps.join(', ')}</b> to ${LIGHTNING.jumps} more` }] : [];
  /** The Balm Leaf works in its own moments, so it has a line of its own. */
  const balm = (when: string): Stat[] => (n.balm ? [{ name: n.heals ? '' : HEALING, value: `<b class="better">${n.balm}</b> ${when}` }] : []);
  if (isWeapon(item)) {
    const { hearts }: Weapon = WEAPONS[item], heals = n.heals ?? [], a = (much: number, ms = n.time!) => much / ms * 1000;
    /** A combo's hits, and what they come to in a second, which is what is compared. */
    const combo = (name: string, value: string, much: number, before: number): Stat => ({ name, value: `${value} <small>(${mark(`${Math.round(much)} per second`, much, before)})</small>`, much: Math.round(much) });
    // What comes bit by bit doesn't add up from one combo to the next, and stolen life has its limit.
    const healed = a(sum(heals) - (n.grows ?? 0) - (n.stolen ?? 0)) + (n.grows ? Math.min(a(n.grows), 1000 / LIFE.every) : 0) + (n.stolen ? Math.min(a(n.stolen), LIFE.steal.most * piece.efficacy) : 0), once = heals.slice(0, -1).every(h => !h);
    // How far each hit goes, with the Finisher by itself where it goes further or less far than all the others.
    const far = rangesOf(item, bigger).map(round), others = far.length > 1 ? far.slice(0, -1) : far, end = far.at(-1)!, tiles = (much: number) => mark(String(much), bigger, 1), least = Math.min(...others), most = Math.max(...others);
    return [
      { name: DAMAGE, value: `${mark(String(Math.round(a(sum(n.deals!)))), a(sum(n.deals!)), a(sum(was.deals!), was.time))} per second`, much: Math.round(a(sum(n.deals!))) }, ...jumps,
      ...(n.heals ? [combo(HEALING, once ? `${list(heals.slice(-1), was.heals?.slice(-1))} on the Finisher` : list(heals, was.heals), healed, a(sum(was.heals ?? []), was.time))] : []), ...balm(`every ${seconds(BALM.wait)}`),
      { name: REACH, value: `${least === most ? tiles(most) : `${tiles(least)} to ${tiles(most)}`}${others.includes(end) ? '' : `, Finisher ${tiles(end)}`} tiles` }, ...(piece.quicker === 1 ? [] : [{ name: 'Speed', value: mark(`${piece.quicker > 1 ? '+' : '−'}${percent(Math.abs(piece.quicker - 1))}`, piece.quicker, 1) }]),
      ...(mendsWith(piece) ? [glow] : []), ...(hearts ? [health(hearts * HEART_KINDS[0].adds)] : []),
      ...(isShield(item) ? [...worn(item), { name: 'Perfect Block’s cooldown', value: seconds(GUARD.wait / piece.quicker) }] : []),
    ];
  }
  const { pace = 1 } = itemInfo(item).dash ?? {};
  const dash = (): Stat[] => [{ name: 'Dash', value: `${tiles(sum(DASH.steps))}${n.charges! > was.charges! ? `, <b class="better">${n.charges} in a row</b>` : ''}` }, cooldown(), ...(pace > 1 ? [{ name: 'Movement speed', value: `+${percent(pace - 1)}`, much: pace }] : [])];
  const energy = energyIn(item);
  if (energy) { const { fights, calm } = ENERGIES[energy], most = holdsOf(energy, piece.holds), flow = (much: number) => `${mark(`${round(much * piece.quicker)}`, piece.quicker, 1)} per second`; return [{ name: 'Energy', value: `${most}`, much: most }, { name: 'In Combat', value: `+${flow(fights)}`, much: fights * piece.quicker }, { name: 'Out of Combat', value: `+${flow(calm)}`, much: calm * piece.quicker }]; }
  switch (item as ItemId) {
    case 'acorn_shield': return [...worn(item), { name: 'Blocks', value: `${percent(1 - GUARD.half)} of the damage` }, cooldown('Perfect Block’s cooldown'),
      { name: 'Perfect Block hits', value: `${list(n.deals!, was.deals)}, within ${long(GUARD.reach)}` }, ...jumps, ...healing(' each, on a Perfect Block'), ...balm(`${n.heals ? 'around you' : 'around you, on a Perfect Block'}`),
      { name: 'Taunts', value: `${tiles(TAUNT.reach)} around, for ${seconds(TAUNT.lasts * piece.efficacy)}` }, { name: 'Taunt’s cooldown', value: seconds(TAUNT.wait) }, { name: 'Grudge', value: `+${percent(GRUDGE.shielded - 1)} from your attacks` }];
    case 'silver_knives': return [...damage(' each'), ...jumps, { name: 'Knives', value: String(KNIVES.most) }, { name: 'Main hand', value: `+${percent(KNIVES.each * piece.efficacy)} damage for each knife in the enemy` }, { name: REACH, value: long(KNIVES.reach) }, cooldown('Between throws')];
    case 'leather_boots': return [...damage(), ...(n.deals ? [{ name: REACH, value: `${long(TRAIL.wide * 2)} wide` }] : []), ...balm('around you'), ...dash()];
    case 'clover_boots': return [...damage(), ...jumps, ...healing(' each, if it hits'), ...balm('around you'), ...(n.deals ? [{ name: REACH, value: `${long(CLOVER.reach)} around you` }] : []), ...dash()];
    default: return [...damage(), ...healing(n.grows ? ` <small>(${n.grows} of it over ${seconds(n.grows * LIFE.every)})</small>` : ''), ...balm('around you'), { name: REACH, value: long(THROW.range) }, cooldown()];
  }
}
function seed(item: ItemId): Stat[] {
  const id = cropFrom(item);
  if (!id) return [];
  const { fruit, grows, again, gives: [few, many] } = cropInfo(id);
  return [{ name: 'Gives', value: `${few === many ? few : `${few} to ${many}`} ${ITEMS[fruit].name.toLowerCase()}` }, { name: 'Ready after', value: minutes(grows) }, { name: 'Then again', value: again ? `every ${minutes(again)}` : 'no, but you get the seed back' }];
}
/** piece: with what is attached to it. Without one, the item by itself. */
export const statsOf = (item: ItemId, piece: SlotBuild = plain(item)): Stat[] => (isQuiver(item) ? [] : itemInfo(item).wear ? gear(piece) : seed(item));

/** A main hand's combo with what each hit deals. With a Spinning Top it has several Finishers. */
export function stripOf(piece: SlotBuild): string {
  const { deals } = numbersOf(piece);
  return isWeapon(piece.item) && deals ? comboStrip(deals, (staffOf(piece.item)?.pulses ?? WEAPONS[piece.item].moves).length - 1) : '';
}

// ---- what this person has ----
let who: () => { worn: Worn; recipes: ReadonlySet<RecipeId>; bag: Readonly<Items>; intro?: boolean } | null = () => null;
export const statsFor = (person: typeof who) => { who = person; };
let made: () => Build | null = () => null;
/** What the board makes of what this person wears. */
export const statsWith = (build: typeof made) => { made = build; };
RATE.bends = () => made()?.bends ?? [];
RATE.of = () => {
  const weapon = who()?.worn.weapon;
  if (!weapon) return null;
  const { deals, time } = numbersOf(pieceNow(weapon) ?? plain(weapon));
  return deals && time ? sum(deals) / time * 1000 : null;
};
/** What they wear in this item's place, with everything attached to it. */
export const pieceNow = (item: ItemId): SlotBuild | null => { const { wear } = itemInfo(item), piece = wear ? made()?.slots[wear] : null; return piece?.item === item ? piece : null; };
const changed = (piece: SlotBuild | null) => !!piece && JSON.stringify(numbersOf(piece)) !== JSON.stringify(numbersOf(plain(piece.item)));
/** Whether you have a needle. Without one, nothing says a word about the board. */
export const sews = () => (who()?.bag.needle ?? 0) > 0;

const ORDER = [DAMAGE, JUMPS, HEALING, '', REACH, 'Speed', GLOWS, HEALTH];
/** The table as HTML. Beside a number: how much more or less than what is worn in the same place. */
export function statTable(item: ItemId): string {
  const { wear } = itemInfo(item), worn = wear ? who()?.worn[wear] ?? null : null, told = (stats: Stat[]) => (rightKnown() ? stats : stats.filter(s => !aboutRight(s.name))), stats = told(statsOf(item, (worn === item && pieceNow(item)) || undefined));
  if (!stats.length) return '';
  // Compared as they are by themselves, because the patches would work on either.
  const theirs = worn && worn !== item ? told(statsOf(worn)) : null;
  // What you would lose shows too.
  const lost = (theirs ?? []).filter(o => o.much !== undefined && !o.less && !stats.some(s => s.name === o.name)).map((o): Stat => ({ name: o.name, value: 'none', much: 0 }));
  const place = ({ name }: Stat) => { const at = ORDER.indexOf(name); return at < 0 ? ORDER.length : at; }, all = [...stats, ...lost].sort((a, b) => place(a) - place(b));
  const than = ({ name, much, less }: Stat) => {
    const other = theirs?.find(o => o.name === name)?.much;
    // Something without a cooldown isn't quicker.
    if (!theirs || much === undefined || (less && other === undefined)) return '';
    const by = round(much - (other ?? 0));
    if (!by) return '';
    const better = by > 0 !== !!less;
    return `<i class="${better ? 'better' : 'worse'}" aria-label="${better ? 'better' : 'worse'} by ${Math.abs(by)}">${by > 0 ? '▲' : '▼'}${Math.abs(by)}</i>`;
  };
  const rows = all.map(s => `<div><dt>${s.name}</dt><dd>${s.value}${than(s)}</dd></div>`).join('');
  return `<dl class="stats">${rows}</dl>${theirs && worn ? `<p class="than"><i class="better">▲</i> better, <i class="worse">▼</i> worse than your ${ITEMS[worn].name}${changed(pieceNow(worn)) ? ' without its patches' : ''}</p>` : ''}`;
}
/** What people make from it: the recipes they know by name, and how many more there are. */
export function usesOf(item: ItemId): string {
  const uses = RECIPE_IDS.filter(id => !isPast(id) && listItems(RECIPES[id].needs).some(([need]) => need === item)), known = uses.filter(id => who()?.recipes.has(id)), more = uses.length - known.length;
  if (!uses.length) return '';
  const names = known.map(id => ITEMS[RECIPES[id].makes].name);
  return `Makes ${[...names, ...(more ? [`${more} ${names.length ? 'more ' : ''}${more === 1 ? 'thing' : 'things'} you have no recipe for yet`] : [])].join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
}
