// The numbers of an item, in worlds with gear: a small table for the tooltip, the bag's recipes and the workbench, and how it compares to what you wear.
// Every number comes from the rules, so nothing here gets old. What a number can't say is in tips.ts.
import { LEAP, PINS, VINE } from '../../rules/features/offhand-ideas';
import { DASH } from '../../rules/config';
import { cropFrom, cropInfo } from '../../rules/crops';
import { CLOVER } from '../../rules/features/boots';
import { WEAPONS, isWeapon, type Weapon } from '../../rules/features/combat';
import { LIFE, THROW } from '../../rules/features/elements';
import { GLOW } from '../../rules/features/glow';
import { GRUDGE, TAUNT } from '../../rules/features/grudges';
import { LANTERN, SICKLE, STAFF } from '../../rules/features/healing';
import { HEART_KINDS } from '../../rules/features/health';
import { GUARD } from '../../rules/features/shield';
import { itemInfo, ITEMS, listItems, RECIPE_IDS, RECIPES, type ItemId, type Items, type RecipeId, type Worn } from '../../rules/items';

/** One line of the table. much: for comparing. less: the smaller one is better. */
export interface Stat { name: string; value: string; much?: number; less?: true }
const round = (n: number) => (n < 10 ? Math.round(n * 10) / 10 : Math.round(n));
export const seconds = (ms: number) => `${round(ms / 1000)} s`;
export const percent = (part: number) => `${Math.round(part * 100)}%`;
const minutes = (ms: number) => { if (ms % 60_000) return `${Math.round(ms / 1000)} s`; const all = Math.round(ms / 60_000), hours = Math.floor(all / 60); return hours ? `${hours} h${all % 60 ? ` ${all % 60} min` : ''}` : `${all} min`; };
const tiles = (n: number) => `${round(n)} tiles`;
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);

const DAMAGE = 'Damage', HEALING = 'Healing', HEALTH = 'Your health', REACH = 'Range', GLOWS = 'Friend’s damage', COOLDOWN = 'Cooldown';
const glow = (when: string): Stat => ({ name: GLOWS, value: `+${percent(GLOW.stronger - 1)} for ${seconds(GLOW.lasts)}${when}` });
const cooldown = (ms: number): Stat => ({ name: COOLDOWN, value: seconds(ms), much: ms / 1000, less: true });
/** The hits of a combo, and what they come to in a second, which is what is compared. */
const combo = (name: string, all: readonly number[], ms: number, to = ''): Stat => { const each = Math.round(sum(all) / ms * 1000); return { name, value: `${all.join(', ')}${to} <small>(${each} a second)</small>`, much: each }; };
const health = (much: number): Stat => ({ name: HEALTH, value: `+${much}`, much });
const thrown = (heals?: number): Stat[] => [
  { name: DAMAGE, value: `${THROW.damage}, and ${THROW.near} close by`, much: THROW.damage },
  ...(heals ? [{ name: HEALING, value: `${heals} for a friend`, much: heals }] : []),
  { name: REACH, value: tiles(THROW.range) }, cooldown(THROW.every),
];

function weapon(item: keyof typeof WEAPONS): Stat[] {
  const { moves, reach, arc, ahead, hearts }: Weapon = WEAPONS[item], time = sum(moves.map(m => m.time)), staff = item === 'bloom_staff', sickle = item === 'harvest_sickle';
  const deals = staff ? STAFF.pulses.map(() => STAFF.damage) : moves.map(m => m.damage), last = moves.at(-1)!;
  const reaches = staff ? `one friend, ${tiles(reach)} away` : ahead ? `all in a circle ${tiles(reach * 2)} wide` : (last.arc ?? arc) >= Math.PI ? `${tiles(reach)}, then all around` : `${tiles(reach)} in front of you`;
  return [
    combo(DAMAGE, deals, time), ...(staff ? [combo(HEALING, STAFF.pulses.map(p => p.heals), time)] : []), ...(sickle ? [combo(HEALING, [SICKLE.heals], time, ' each')] : []),
    { name: REACH, value: reaches }, ...(staff || sickle ? [glow('')] : []), ...(hearts ? [health(hearts * HEART_KINDS[0].adds)] : []),
  ];
}
const dash = (item: ItemId): Stat[] => [{ name: 'Dash', value: tiles(sum(DASH.steps)) }, cooldown(itemInfo(item).dash!.recharge)];

const OTHERS: { readonly [I in ItemId]?: () => Stat[] } = {
  acorn_shield: () => [health(GUARD.health), { name: 'Blocks', value: `everything for ${seconds(GUARD.clean)}, then ${percent(1 - GUARD.half)}` },
    { name: 'Taunts', value: `${tiles(TAUNT.reach)} around, for ${seconds(TAUNT.lasts)}` }, { name: 'Taunt’s cooldown', value: seconds(TAUNT.wait) }, { name: 'Grudge', value: `+${percent(GRUDGE.shielded - 1)} from your attacks` }],
  glow_lantern: () => [{ name: HEALING, value: String(LANTERN.heals), much: LANTERN.heals }, { name: REACH, value: tiles(LANTERN.reach) }, glow(''), { name: 'Shines', value: `for ${seconds(LANTERN.lasts)}` }, cooldown(LANTERN.wait)],
  pincushion: () => [{ name: DAMAGE, value: `${PINS.damage} for each pin, up to ${PINS.most * PINS.damage + PINS.full}`, much: PINS.most * PINS.damage + PINS.full }, { name: REACH, value: tiles(PINS.reach) }, cooldown(PINS.wait)],
  swallowtail: () => [{ name: DAMAGE, value: `${LEAP.damage}, or ${LEAP.open}`, much: LEAP.damage }, { name: REACH, value: tiles(LEAP.reach) }, cooldown(LEAP.wait)],
  fiddlehead: () => [{ name: DAMAGE, value: String(VINE.damage), much: VINE.damage }, { name: REACH, value: tiles(VINE.reach) }, cooldown(VINE.wait)],
  leather_boots: () => dash('leather_boots'),
  clover_boots: () => [{ name: HEALING, value: `${CLOVER.heals}, within ${tiles(CLOVER.reach)}`, much: CLOVER.heals }, ...dash('clover_boots')],
  fire_pendant: () => thrown(), lightning_pendant: () => thrown(), life_pendant: () => thrown(LIFE.health),
};
function seed(item: ItemId): Stat[] {
  const id = cropFrom(item);
  if (!id) return [];
  const { fruit, grows, again, gives: [few, many] } = cropInfo(id);
  return [{ name: 'Gives', value: `${few === many ? few : `${few} to ${many}`} ${ITEMS[fruit].name.toLowerCase()}` }, { name: 'Ready after', value: minutes(grows) }, { name: 'Then again', value: again ? `every ${minutes(again)}` : 'no, but you get the seed back' }];
}
export const statsOf = (item: ItemId): Stat[] => (isWeapon(item) ? weapon(item) : OTHERS[item]?.() ?? seed(item));

// ---- what this person has ----
let who: () => { worn: Worn; recipes: ReadonlySet<RecipeId>; bag: Readonly<Items> } | null = () => null;
export const statsFor = (person: typeof who) => { who = person; };
/** Whether you have a needle. Without one, nothing says a word about the board. */
export const sews = () => (who()?.bag.needle ?? 0) > 0;

const ORDER = [DAMAGE, HEALING, REACH, GLOWS, HEALTH];
/** The table as HTML. Beside a number: how much more or less than what is worn in the same place. */
export function statTable(item: ItemId): string {
  const stats = statsOf(item);
  if (!stats.length) return '';
  const { wear } = itemInfo(item), worn = wear ? who()?.worn[wear] ?? null : null, theirs = worn && worn !== item ? statsOf(worn) : null;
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
  return `<dl class="stats">${rows}</dl>${theirs && worn ? `<p class="than"><i class="better">▲</i> better, <i class="worse">▼</i> worse than your ${ITEMS[worn].name}</p>` : ''}`;
}
/** What people make from it: the recipes they know by name, and how many more there are. */
export function usesOf(item: ItemId): string {
  const uses = RECIPE_IDS.filter(id => listItems(RECIPES[id].needs).some(([need]) => need === item)), known = uses.filter(id => who()?.recipes.has(id)), more = uses.length - known.length;
  if (!uses.length) return '';
  const names = known.map(id => ITEMS[RECIPES[id].makes].name);
  return `Makes ${[...names, ...(more ? [`${more} ${names.length ? 'more ' : ''}${more === 1 ? 'thing' : 'things'} you have no recipe for yet`] : [])].join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
}
