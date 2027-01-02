// The numbers of an item, in worlds with gear: a small table for the tooltip, the bag's recipes and the workbench, and how it compares to what you wear.
// What you wear shows what it really does, with everything that is attached to it (numbers.ts). Every number comes from the rules, so nothing here gets old. What a number can't say is in item-effects.ts.
import type { Game } from '../game';
import { cropFrom, cropInfo } from '../../rules/crops';
import { ringOf } from '../../rules/features/boots';
import type { Build, SlotBuild } from '../../rules/features/build';
import { WEAPONS, isWeapon, type Weapon } from '../../rules/features/combat';
import { LIFE, LIGHTNING, THROW } from '../../rules/features/elements';
import { GLOW } from '../../rules/features/glow';
import { BALM, livens, staffOf } from '../../rules/features/healing';
import { HEART_KINDS } from '../../rules/features/health';
import { KNIVES } from '../../rules/features/offhands';
import { givesOf, lessBy } from '../../rules/features/shield';
import { ENERGIES, holdsOf, SPIRIT } from '../../rules/spirit';
import { nextThread } from '../threads';
import { threadLevel } from '../../rules/golden-thread';
import { energyIn, isPast, isQuiver, isRecipeOnTrial, isShield, itemInfo, ITEMS, listItems, RECIPE_IDS, RECIPES, type ItemId, type RecipeId } from '../../rules/items';
import { roomIn } from '../../rules/patchwork';
import { spotsIn } from '../../rules/patch-spots';
import { isRose } from '../rose';
import { numbersOf, plain } from './numbers';
import { aboutRight, rightKnown } from './right-known';
import { RATE } from './rate';
import { rangesOf } from './item-effects';
import { comboStrip, lessOf, STATS } from './effect';
import { days } from './days';
import { WHAT_NOW } from './what-now';

/** One line of the table. much: for comparing. less: the smaller one is better. */
export interface Stat { name: string; value: string; much?: number; less?: true }
const round = (n: number) => (n < 10 ? Math.round(n * 10) / 10 : Math.round(n));
export const seconds = (ms: number) => `${round(ms / 1000)} s`;
export const percent = (part: number) => `${Math.round(part * 100)}%`;
const tiles = (n: number) => `${round(n)} tiles`;
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);

const DAMAGE = 'Damage', HEALING = 'Healing', HEALTH = 'Your health', REACH = 'Range', GLOWS = 'Friend’s damage', COOLDOWN = 'Cooldown', JUMPS = 'Lightning jumps';
const glow: Stat = { name: GLOWS, value: `+${percent(GLOW.stronger - 1)} for ${seconds(GLOW.lasts)}` };
/** A value that patches or a pendant changed is green, or red if it got worse. */
const mark = (text: string, now: number, was: number | undefined, less = false) => { const by = Math.round((now - (was ?? 0)) * 100); return by ? `<b class="${by > 0 !== less ? 'better' : 'worse'}">${text}</b>` : text; };
const list = (all: readonly number[], was: readonly number[] = []) => all.map((n, i) => mark(String(n), n, was[i])).join(', ');
const health = (much: number): Stat => ({ name: HEALTH, value: `+${much}`, much });
/** What a shield gives as long as it is worn. */
const worn = ({ item, grudge }: SlotBuild): Stat[] => { const gives = givesOf(item), by = grudge - 1; return [health(gives.health), { name: STATS.armor, value: `−${lessOf(gives.armor)} damage`, much: Math.round(lessBy(gives.armor) * 100) }, { name: 'Grudge', value: mark(`${by < 0 ? '−' : '+'}${percent(Math.abs(by))}`, by, gives.grudge), much: Math.round(by * 100) }]; };

/** The table of one piece as `piece` has it. */
function gear(piece: SlotBuild): Stat[] {
  const { item } = piece, n = numbersOf(piece), was = numbersOf(plain(item)), { bigger } = n, long = (far: number) => mark(tiles(far * bigger), bigger, 1);
  const cooldown = (name = COOLDOWN): Stat => ({ name, value: mark(seconds(n.wait!), n.wait!, was.wait, true), much: n.wait! / 1000, less: true });
  const damage = (more = ''): Stat[] => (n.deals ? [{ name: DAMAGE, value: `${list(n.deals, was.deals)}${more}`, much: sum(n.deals) }] : []);
  const healing = (more = ''): Stat[] => (n.heals ? [{ name: HEALING, value: `${list(n.heals, was.heals)}${more}`, much: sum(n.heals) }] : []);
  const jumps: Stat[] = n.jumps ? [{ name: JUMPS, value: `<b class="better">${n.jumps.join(', ')}</b> to ${LIGHTNING.jumps} more` }] : [];
  /** The Balm Leaf works in its own moments, so it has a line of its own. */
  const balm = (when: string): Stat[] => (n.balm ? [{ name: n.heals ? '' : HEALING, value: `<b class="better">${n.balm}</b> ${when}` }] : []);
  if (isWeapon(item)) {
    const { hearts }: Weapon = WEAPONS[item], heals = n.heals ?? [], a = (much: number, ms = n.time!) => much / ms * 1000;
    // What comes bit by bit doesn't add up from one combo to the next, and stolen life has its limit.
    const healed = a(sum(heals) - (n.grows ?? 0) - (n.stolen ?? 0)) + (n.grows ? Math.min(a(n.grows), 1000 / LIFE.every) : 0) + (n.stolen ? Math.min(a(n.stolen), LIFE.steal.most * piece.efficacy) : 0);
    // How far each hit goes, with the Finisher by itself where it goes further or less far than all the others.
    const far = rangesOf(item, bigger).map(round), others = far.length > 1 ? far.slice(0, -1) : far, end = far.at(-1)!, tiles = (much: number) => mark(String(much), bigger, 1), least = Math.min(...others), most = Math.max(...others);
    return [
      { name: DAMAGE, value: `${mark(String(Math.round(a(sum(n.deals!)))), a(sum(n.deals!)), a(sum(was.deals!), was.time))} per second`, much: Math.round(a(sum(n.deals!))) }, ...jumps,
      ...(n.heals ? [{ name: HEALING, value: `${mark(String(Math.round(healed)), healed, a(sum(was.heals ?? []), was.time))} per second`, much: Math.round(healed) }] : []), ...balm(`every ${seconds(BALM.wait)}`),
      { name: REACH, value: `${least === most ? tiles(most) : `${tiles(least)} to ${tiles(most)}`}${others.includes(end) ? '' : `, Finisher ${tiles(end)}`} tiles` }, ...(piece.quicker === 1 ? [] : [{ name: 'Speed', value: mark(`${piece.quicker > 1 ? '+' : '−'}${percent(Math.abs(piece.quicker - 1))}`, piece.quicker, 1) }]),
      ...(livens(piece) ? [glow] : []), ...(hearts ? [health(hearts * HEART_KINDS[0].adds)] : []),
      ...(isShield(item) ? worn(piece) : []),
    ];
  }
  const { pace = 1 } = itemInfo(item).dash ?? {};
  const dash = (): Stat[] => [...(n.charges! > 1 ? [{ name: 'Dashes in a row', value: mark(`${n.charges}`, n.charges!, was.charges!) }] : []), cooldown(), ...(pace > 1 ? [{ name: 'Movement speed', value: `+${percent(pace - 1)}`, much: pace }] : [])];
  const energy = energyIn(item);
  if (energy && SPIRIT.free) return [];
  if (energy) { const { fights, calm } = ENERGIES[energy], most = holdsOf(energy, piece.holds), flow = (much: number) => `${mark(`${round(much * piece.quicker)}`, piece.quicker, 1)} per second`; return [{ name: 'Energy', value: `${most}`, much: most }, { name: 'In Combat', value: `+${flow(fights)}`, much: fights * piece.quicker }, { name: 'Out of Combat', value: `+${flow(calm)}`, much: calm * piece.quicker }]; }
  switch (item as ItemId) {
    case 'acorn_shield': return worn(piece);
    case 'silver_knives': return [...damage(' each'), ...jumps, { name: 'Knives', value: String(KNIVES.most) }, { name: REACH, value: long(KNIVES.reach) }, cooldown('Between throws')];
    case 'leather_boots': case 'clover_boots': case 'ember_clogs': return [...damage(), ...jumps, ...healing(' each, if it hits'), ...balm('around you'), ...(n.deals ? [{ name: REACH, value: `${long(ringOf(item))} around you` }] : []), ...dash()];
    default: return [...damage(), ...healing(n.grows ? ` <small>(${n.grows} of it over ${seconds(n.grows * LIFE.every)})</small>` : ''), ...balm('around you'), { name: REACH, value: long(THROW.range) }, cooldown()];
  }
}
function seed(item: ItemId): Stat[] {
  const id = cropFrom(item);
  if (!id) return [];
  const { fruit, grows, again, gives: [few, many] } = cropInfo(id);
  return [{ name: 'Gives', value: `${few === many ? few : `${few} to ${many}`} ${ITEMS[fruit].name.toLowerCase()}` }, { name: 'Ready after', value: days(grows) }, { name: 'Then again', value: again ? `every ${days(again)}` : 'no, but you get the seed back' }];
}
/** piece: with what is attached to it. Without one, the item by itself. */
export const statsOf = (item: ItemId, piece: SlotBuild = plain(item)): Stat[] => (isQuiver(item) ? [] : itemInfo(item).wear ? gear(piece) : seed(item));

/** A main hand's combo with what each hit deals. With a Spinning Top it has several Finishers. */
export function stripOf(piece: SlotBuild): string {
  const { deals, heals } = numbersOf(piece);
  return isWeapon(piece.item) && deals ? comboStrip(deals, (staffOf(piece.item)?.pulses ?? WEAPONS[piece.item].moves).length - 1, heals) : '';
}

// ---- what this person has ----
let who: () => Game | null = () => null;
export const statsFor = (person: typeof who) => { who = person; };
export const weaponNow = (): ItemId | null => who()?.worn.weapon ?? null;
let made: () => Build | null = () => null;
/** What the board makes of what this person wears. */
export const statsWith = (build: typeof made) => { made = build; };
RATE.bends = () => made()?.bends ?? [];
/** What they wear in this item's place, with everything attached to it. */
export const pieceNow = (item: ItemId): SlotBuild | null => { const { wear } = itemInfo(item), piece = wear ? made()?.slots[wear] : null; return piece?.item === item ? piece : null; };
const changed = (piece: SlotBuild | null) => !!piece && JSON.stringify(numbersOf(piece)) !== JSON.stringify(numbersOf(plain(piece.item)));
/** Whether you have a needle. Without one, nothing says a word about the board. */
export const sews = () => SEWS.always || (who()?.bag.needle ?? 0) > 0;
/** For a page about patches where nobody has a bag. */
export const SEWS = { always: false };

/** What a weapon gives as long as it is in your hand, and not with a click. */
export const PATCHES = 'Patches';
const ALWAYS: readonly string[] = [HEALTH, STATS.armor, 'Grudge', PATCHES];
/** How many patches can go on it. Nothing says a word about patches before there is a needle. */
function room(item: ItemId): Stat[] { const many = sews() ? roomIn(item, isRose(who()?.you ?? -1, item)) : 0; return many ? [{ name: PATCHES, value: spotsIn(item) ? `${many} places` : `up to ${many}`, much: many }] : []; }
/** Whether a row belongs to no click. */
const isAlways = (item: ItemId, { name }: Stat) => isWeapon(item) && ALWAYS.includes(name);
const ORDER = [DAMAGE, JUMPS, HEALING, '', REACH, 'Speed', GLOWS, HEALTH];
/** The numbers that also stand in the short version of a tooltip. */
const BRIEF: readonly string[] = [DAMAGE, HEALING, HEALTH, STATS.armor, 'Energy', 'In Combat', COOLDOWN, 'Movement speed', 'Gives', 'Ready after'];
/** The table as HTML. Beside a number: how much more or less than what is worn in the same place. */
export function statTable(item: ItemId, which: 'all' | 'always' | 'click' | 'brief' = 'all'): string {
  const { wear } = itemInfo(item), worn = wear ? who()?.worn[wear] ?? null : null, told = (stats: Stat[]) => (rightKnown() ? stats : stats.filter(s => !aboutRight(s.name))), stats = told([...statsOf(item, (worn === item && pieceNow(item)) || undefined), ...(wear ? room(item) : [])]);
  if (!stats.length) return '';
  // Compared as they are by themselves, because the patches would work on either.
  const theirs = worn && worn !== item ? told([...statsOf(worn), ...room(worn)]) : null;
  // What you would lose shows too.
  const lost = (theirs ?? []).filter(o => o.much !== undefined && !o.less && !stats.some(s => s.name === o.name)).map((o): Stat => ({ name: o.name, value: 'none', much: 0 }));
  const place = ({ name }: Stat) => { const at = ORDER.indexOf(name); return name === PATCHES ? Infinity : at < 0 ? ORDER.length : at; }, all = [...stats, ...lost].filter(s => which === 'all' || (which === 'brief' ? BRIEF.includes(s.name) : isAlways(item, s) === (which === 'always'))).sort((a, b) => place(a) - place(b));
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
  return rows && `<dl class="stats">${rows}</dl>`;
}
/** What the arrows beside the numbers compare it with. Empty where there is nothing to compare. */
export function thanOf(item: ItemId): string {
  const { wear } = itemInfo(item), worn = wear ? who()?.worn[wear] ?? null : null;
  return worn && worn !== item && statsOf(item).length ? `<span class="than"><span><i class="better">▲</i><i class="worse">▼</i></span> vs. ${ITEMS[worn].name}${changed(pieceNow(worn)) ? ' without patches' : ''}</span>` : '';
}
/** What a find is good for first, in a few words: what to do with it, or the simplest thing that you know how to make from it. finds: also says so when nothing is known yet. */
export function firstUseOf(item: ItemId, finds = false): string {
  if (WHAT_NOW[item]) return WHAT_NOW[item];
  const uses = RECIPE_IDS.filter(id => !isPast(id) && RECIPES[id].makes !== item && id !== 'pale_silk' && listItems(RECIPES[id].needs).some(([need]) => need === item)), takes = (id: RecipeId) => listItems(RECIPES[id].needs).reduce((sum, [, many]) => sum + many, 0);
  const [first] = uses.filter(id => who()?.recipes.has(id)).sort((a, b) => takes(a) - takes(b));
  return first ? `For: ${ITEMS[RECIPES[first].makes].name}` : finds && uses.length ? 'Keep it for a later recipe' : '';
}
/** What people make from it: the recipes they know by name, and how many more there are. */
export function usesOf(item: ItemId): string {
  /** Of the Golden Threads only the one that you can craft now, or level 1. */
  const thread = nextThread() ?? 'golden_thread', uses = RECIPE_IDS.filter(id => !isPast(id) && (!threadLevel(id) || id === thread) && !isRecipeOnTrial(id) && listItems(RECIPES[id].needs).some(([need]) => need === item)), game = who(), known = uses.filter(id => game?.recipes.has(id)), more = uses.length - known.length;
  if (!uses.length) return '';
  // Stones go into nearly everything, and nobody reads thirty names.
  const names = known.map(id => ITEMS[RECIPES[id].makes].name);
  if (names.length > 6) return `<b class="when">Makes:</b> ${names.slice(0, 4).join(', ')} and ${uses.length - 4} more`;
  if (!names.length) return `<b class="when">Used for</b> ${more} ${more === 1 ? 'recipe' : 'recipes'} you don’t know yet`;
  return `<b class="when">Makes:</b> ${[...names, ...(more ? [`${more} more you don’t know yet`] : [])].join(', ').replace(/, ([^,]*)$/, ' and $1')}`;
}
