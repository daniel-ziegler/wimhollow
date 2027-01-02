// The one writer of everything that a tooltip says about the rules. An effect is data: when it happens, what it does, to whom, how much, for how long. This file turns it into a line,
// always with the same words in the same order. Nobody writes a sentence for an item: effects.ts derives the data from the rules, and tests/effects.test.ts fails if a text gets in.
// docs/guide/texts.md says how to add something. Every word that a tooltip can use is in one of the lists here.
import { SONG } from '../../rules/songs';
import { SPIRIT } from '../../rules/spirit';
import { ELEMENTALS } from '../../rules/elementals';
import { HEAT } from '../../rules/element-verbs';
import type { Target } from '../../rules/clicks';
import { ELEMENTS, type Element, type Kind, type Tag } from '../../rules/patchwork';
import { lessBy } from '../../rules/features/shield';
import { BORROW } from '../../rules/features/buckle';
import type { Rarity } from '../../rules/chopping';
import { KEY } from '../keys';
import { hands } from '../hands';
import { RARITY_WORDS } from '../../rules/rare';
import { TRINKETS } from '../../rules/planters';
import { BOUNTY, SAVES_AGAIN } from '../../rules/food';
import { ITEMS, WEAR, type ItemId, type WearSlot } from '../../rules/items';

/** What sets an effect off. nth: every so many hits of the weapon (WORDS.weapon_hit), or as often as something triggers the patch. healed: every so much health that you healed. */
export type When = keyof typeof WHENS | { readonly nth: number; readonly of?: 'trigger' } | { readonly healed: number } | { readonly stacks: number } /** Which hits of a combo, from 1. */ | { readonly hits: readonly number[]; /** The last of them is the Finisher. */ readonly last?: true } /** The button was held for so many milliseconds. */ | { readonly held: number } /** No friend is within so many tiles. */ | { readonly alone: number; /** For so many milliseconds. */ readonly ms: number };
export const WHENS = {
  hit: 'On Hit', finisher: 'Finisher', trigger: 'On Trigger', dash: 'On Dash', shift: 'On Shift', /** Phones have a round button for it. */ get right() { return hands.touch ? 'Weapon Ability' : 'Right Click'; }, kill: 'On Kill', hurt: 'When Hurt', heal: 'On Heal', fight: 'In Combat', calm: 'Out of Combat', strike_next: 'Next Strike', rush: 'On Kill during Rush', surge: 'On Surge', flit: 'On Flit', burning_kill: 'On Kill of a Burning enemy', dash_hit: 'Dash through an enemy', dash_end: 'End of the dash', use: 'On Use', harvest: 'On Harvest',
  no_red: 'Without gear', over: 'Turned over', tap: 'Tapped', was_hit: 'When hit', nobody: 'No friend aimed at', stopped: 'When it stops a hit', sung: 'After Shift', song_run: 'Running Song', song_dance: 'Dancing Song', song_guard: 'Guarding Song', song_heal: 'Healing Song', plays_heal: 'While you play the Healing Song', perfect: 'Perfect blow', combo: 'During a Combo', shift_hit: 'On Hit during Rush', passes: 'When an arrow passes a friend', low: 'Below half health', night: 'At night', again: 'Pressed again', marked: 'Next hit on a marked enemy',
} as const;
/** Which piece a patch does something to: what its yellow arrows point at, or what lies at its red or green arrow. No line says so in words, because the arrow in front of it has that color. */
export type At = 'front' | 'either' | 'back' | 'starts';
/** What lies there. */
export type What = 'gear' | 'special' | 'patch' | 'element' | 'any' | 'worn' | WearSlot | 'yellow_pendant' | 'blue_pendant' | 'white_pendant';
const WHATS: Record<What, string> = { gear: 'Gear', special: 'Ability', patch: 'Patch', element: 'Element patch', any: 'Gear or patch', worn: 'Weapon or boots', ...WEAR, yellow_pendant: 'Yellow Pendant', blue_pendant: 'Blue Pendant', white_pendant: 'White Pendant' };

/** Who gets it. */
export type Who = keyof typeof WHOS | { readonly more: number };
export const WHOS = { them: 'them', enemy: 'the enemy', hit: 'every enemy hit', all: 'all enemies', others: 'all other enemies', missed: 'all enemies the hit missed', line: 'all enemies in a line', way: 'all enemies in its way', cone: 'all enemies in a cone ahead', first: 'the first enemy in its way', random: '1 random enemy', nearest: 'the nearest enemy', you: 'you', friend: 'the friend you aim at', passed: 'that friend', crossed: 'every hurt friend in its way', friends: 'friends', beside: 'friends it flies past', same: 'the same person', group: 'you and friends', everyone: 'you, friends and enemies', weakest: 'the friend with the least health', both: 'you and the friend with the least health', needy: 'whoever has the least health, you or a friend,', tied: 'all other enemies with Shadow, split between them,' } as const;

/** Whom a click of a weapon is for, see rules/clicks.ts. The only words for that. */
export const TARGETS: Record<Target, string> = { enemies: 'Enemies', friends: 'Friends', both: 'Both' };

/** Numbers that something adds to. */
export type Stat = keyof typeof STATS;
export const STATS = {
  both: 'damage and healing', damage: 'damage', healing: 'healing', mended: 'healing you get', regen: 'health regeneration', efficacy: 'Efficacy', speed: 'Speed', attack: 'attack speed', range: 'range', grudge: 'Grudge', steal: 'Life Steal', crit: 'Critical Hit chance', health: 'health', armor: 'Toughness', taken: 'damage taken', hits: 'damage taken from hits', cooldown: 'cooldown', charge: 'dash charge', cooldowns: 'cooldown for boots, pendant and right click',
  chase: 'chase distance', knocked: 'knockback taken', dazed: 'time stopped by a hit', rest: 'time between attacks', scale: 'size', burst: 'size of its explosion', xp: 'XP',
  window: 'time for it', growth: 'growth speed', starlit: 'chance of a Starlit Fruit', giant: `chance that a harvest counts ×${TRINKETS.giant_melon.more}`, stays: 'chance that the plant stays', seed: 'chance of an extra seed', crops: 'yield per plant', imbued: 'strength of its elements',
  energy: 'Energy', holds: 'maximum Energy', flow: 'Energy per second', size: 'weapon size', walk: 'movement speed', dash: 'dash cooldown', right: 'right click cooldown', shift: 'Shift cooldown', press: 'cooldown of its dash, right click or Shift',
  burn: 'Burn damage', shadow: 'Shadow damage', glow: 'Glow damage', shines: 'Glow range', gust: 'Gust bonus to other elements', rare: 'chance of rare finds',
} as const;
/** For how much of something a number counts. */
export type Per = keyof typeof PERS | readonly (keyof typeof PERS)[] | { readonly tag: Tag } | { readonly kind: Kind } | /** So many hits at most that you took since the last time. */ { readonly taken: number };
const PERS = { stack: 'per stack', second: 'per second', pocket: 'per empty pocket beside it', touching: 'per patch that touches it', kill: 'per kill', watering: 'per watering', heart: 'per other heart', element: 'per different element there' } as const;
/** Where something is on the patchwork, seen from the patch. */
export type Place = { readonly squares: number } | 'touching' | 'line' | 'ring' | 'around';
export type If = { readonly below: number } | { readonly energy: number } | 'life' | 'hits' | { readonly taken: number };

/** Whom a hit reaches. */
export type Shape = keyof typeof SHAPES;
export const SHAPES = { front: 'all enemies in front of you', around: 'all enemies around you', line: 'all enemies in a line', way: 'all enemies in its way', circle: 'all enemies in a circle ahead', first: 'the first enemy in its way', aimed: 'the enemy you aim at' } as const;
/** What something is for that isn't about fighting. n: `many`, and item or names: what it is about. */
const USES = {
  crafts: () => 'place it, then craft your recipes there', stores: () => 'place it in a room with a floor, walls and a door, then store any number of items', shared: () => 'shared by all players', builds: (_: string, what: string) => `builds ${what}`, opens: (_: string, what: string) => `opens ${what}`, wakes: (_: string, what: string) => `starts the fight against ${what}`, kept: () => 'not used up',
  sews: () => `sews patches onto your patchwork${hands.touch ? '' : ` (key ${KEY.patchwork})`}`, sewable: () => 'needs a Needle to sew it on', bolt: () => 'its first element changes the bolt', marks: () => 'your map shows the place once you have found it', hint: () => 'a crow trades a hint for it', ring: () => 'let go when the ring reaches the gold', light: () => 'press when the light is on the gold',
  binds: () => 'taken in hand, upgrades the weapon you wear: one more patch works on it', bindable: () => 'works once on each silver weapon, the Birch Bow and the Wooden Sickle',
  threads: () => 'taken in hand, sewn into you for good in 3 seconds', after_thread: (n: string) => `you need level ${n} first`,
  bench: () => 'crafted at a workbench', both: () => 'needs both hands', empty: () => 'nothing in this slot', pendant: () => 'needs a pendant', levels: () => 'level up at a shrine when the ring is full', pocket: (n: string) => `+${n} pocket per level`, shrines: () => 'there is no higher level', quiver: () => 'your bow needs a quiver in this slot', home: (n: string) => `teleports you to the waterfall after you stand still for ${n} s, not while In Combat`, reads: () => `${hands.touch ? 'tap' : 'click'} it to open the Cooking page`, spaces: (n: string) => `+${n} inventory slots`, fits: () => 'fits into something bigger', calls: () => 'calls your Spirit Mount, not while In Combat', river: () => 'place it on the big river in the west, then ride it to the sea', holds: (n: string) => `place it, then grow ${n} ${n.includes('>1<') ? 'plant' : 'plants'} in it`, safe: () => 'enemies ignore it', shades: () => 'place it over a planter, then mushrooms and truffles grow there day and night', framed: () => 'put it on a planter, or two of them on a garden plot', loves: (n: string, what: string) => `${what} grow ${n} faster in it`, corners: (n: string) => `holds ${n} ${n.includes('>1<') ? 'trinket' : 'trinkets'}`, atop: (_: string, what: string) => `goes on top of a ${what}, and a garden plot takes two`,
  woven: () => 'trinkets hang from it', honeyed: (n: string) => `spice: the dish lasts ${n} longer`, bold: (n: string) => `spice: the dish is ${n} stronger`, salts: (n: string) => `add up to ${n} to a dish: it’s more likely to come out tasty or delicious`, salty: () => 'made from spirits you beat. They’re still salty about it', hangs: () => 'hang it on a planter or garden plot with a frame', butterfly: () => 'each harvest also brings fruit from another kind of plant beside it', scares: () => 'raiders leave the plants there alone', golden: () => 'plant it beside a growing plant, which then stays forever', ripens: () => 'put it on a growing plant, which is then ripe at once', only: (_: string, what: string) => `grows only in a planter with a ${what}`, catches: () => 'place it over a garden plot, then rain fills it', mornings: (n: string) => `waters the plot on each of the next ${n} mornings`, sunless: () => 'nothing else grows under it', dark: (_: string, what: string) => `grows only at night without a ${what}`, waters: (n: string) => `waters ${n} times per fill`, fills: () => 'fills at any water', shines: () => 'place it for light at night', wards: () => 'enemies do not spawn where its light falls', sharpens: (_: string, what: string) => `sharpens ${what}`,
  dish: (n: string, what: string) => `cook it with ${n} ${what}`,
  cooks: (n: string) => `place it, then cook ${n} crops into a dish`, breaks: (_: string, what: string, less?: string) => `breaks ${allOf(what, less)}`, cuts: (_: string, what: string, less?: string) => `cuts ${allOf(what, less)}`, breaks_in: (n: string, what: string) => `breaks ${what} in about ${n} seconds`, cuts_in: (n: string, what: string) => `cuts ${what} in about ${n} seconds`, grows: () => `grows in a planter or garden plot`, nothing: () => 'no effect', arrows: () => 'needed to shoot a bow', all_tags: () => 'counts as every Tag',
} satisfies Record<string, (n: string, what: string) => string>;
const SOURCES = { forest: 'forest', hollow: 'Mushroom Hollow', mountain: 'mountain', water: 'water’s edge in the forest', brook: 'Boulder Brook (behind Ondalo’s beach)', planters: 'what you grow in planters', trader: 'Ondalo', stump: 'Burlwick', cook: 'the mushroom cook', foes: 'Grunts (now and then)', veterans: 'Veterans', elites: 'Elites and stronger', bosses: 'later bosses', champions: 'camps led by a Champion', chests: 'chests of the hardest camps', valleycamps: 'big enemy camps in the valley', hollowcamps: 'big enemy camps in the Mushroom Hollow', mountaincamps: 'big enemy camps on the mountain', swaps: 'Ondalo, who swaps treasures', bench: 'workbench', silks: 'other silk (Crafting tab)' } as const;

/** One thing that happens. */
export type Does =
  | { readonly k: 'stat'; readonly stat: Stat; readonly by: number; /** Whole numbers, not a part. */ readonly flat?: true }
  | { readonly k: 'damage'; /** A number, or a part of what `of` does. */ readonly much?: number; readonly part?: number; readonly of?: 'hit' | 'stacked' | 'taken' }
  | { readonly k: 'stack'; readonly state: Element; readonly many: number }
  | /** by: a part of what there can be anyway. */ { readonly k: 'most'; readonly state: Element | 'each' | 'its'; readonly by: number }
  | { readonly k: 'heal'; readonly much?: number; readonly part?: number; /** Of what the line before says. */ readonly of?: 'that' }
  /** Whom a click is for. */ | { readonly k: 'target'; readonly at: Target }
  | { readonly k: 'stun' } | { readonly k: 'taunt' } | { readonly k: 'slow'; readonly part: number }
  | { readonly k: 'push' | 'pull' } | /** much: what the fall does to them. */ { readonly k: 'toss'; readonly much: number } | { readonly k: 'move'; readonly far: number; /** Out behind the enemy that you aim at, and nothing can hurt you on the way. */ readonly behind?: true; /** Away from where you aim. */ readonly back?: true; /** To what you sent out. */ readonly after?: true } | /** The next hit on it does more, see `marked` in WHENS. */ { readonly k: 'mark' }
  | { readonly k: 'triggers'; readonly at: 'front' | 'each' } | { readonly k: 'uses' } | { readonly k: 'again'; readonly part: number } | { readonly k: 'extra'; readonly many: number; readonly by: number }
  | { readonly k: 'simmers' | 'runs'; /** How much more it comes to. */ readonly part: number; readonly ms: number }
  | { readonly k: 'first' } | { readonly k: 'ghost'; readonly part: number } | { readonly k: 'repeat'; readonly part: number }
  | { readonly k: 'sooner'; /** Below 0: so much later. */ readonly ms: number; readonly of?: 'right' | 'dash' | 'shift' | 'both' } | { readonly k: 'gain'; readonly much: number }
  | { readonly k: 'turns'; readonly into: Element } | { readonly k: 'elements'; readonly many: number } | /** Room for more patches. */ { readonly k: 'room'; readonly many: number } | { readonly k: 'chain'; readonly by: number }
  | /** A figure of you that does so much of the damage of your attacks. */ { readonly k: 'figure'; readonly part: number } | /** With that figure. */ { readonly k: 'switches' } | { readonly k: 'stops' } | /** What a patch can't do without, see `needs` in patchwork.ts. */ { readonly k: 'only'; readonly with: 'light' | 'wind' } | { readonly k: 'passes'; readonly many: number } | { readonly k: 'copies' } | /** An element patch whose element runs along with the energy: what one line says about it. */ { readonly k: 'spreads'; readonly into: Element; readonly says: 'touch' | 'greater' | 'hotter' | 'chain' } | /** Lesser element patches count as greater ones. */ { readonly k: 'raises' } | { readonly k: 'conducts' } | { readonly k: 'uses_up' } | /** All at once, a part of what a burn would still have done. */ { readonly k: 'flares'; readonly state: Element; readonly part: number } | { readonly k: 'refresh'; readonly state: Element } | { readonly k: 'stays'; readonly state: Element; readonly ms: number } /** What the line before comes to with as many stacks as there can be. */ | { readonly k: 'max'; readonly does: Does }
  | { readonly k: 'pays'; readonly health: number; readonly least: number } | { readonly k: 'longer'; readonly ms: number; readonly most: number }
  | { readonly k: 'charge'; readonly ms: number; readonly to: number } | { readonly k: 'ends' } | { readonly k: 'least'; readonly much: number } | { readonly k: 'negates' } | /** See features/tough.ts. */ { readonly k: 'plate'; readonly part: number; readonly most: number } | { readonly k: 'crowd'; readonly armor: number; readonly within: number; readonly most: number }
  /** Gust makes the other elements stronger, see MIXES. */ | { readonly k: 'mixes' } | /** Everybody's hits do more to whoever has it, and at the most there can be it makes what else is there a level stronger, see element-verbs.ts. */ { readonly k: 'bared'; readonly part: number } | { readonly k: 'raises' } | /** A bolt by all stacks on each enemy, which carries one of each element on. */ { readonly k: 'bolts'; readonly each: number; readonly jumps: number } | /** Hits with this element do more. */ { readonly k: 'marked'; readonly state: Element; readonly part: number } | /** Only to whom the line before happens. */ { readonly k: 'highest' } | { readonly k: 'fades'; readonly by: number } | /** So many more stacks with each hit. */ { readonly k: 'puts'; readonly state: Element; readonly by: number } | /** What a clone does. */ { readonly k: 'clone'; readonly part: number }
  | { readonly k: 'joins' } | { readonly k: 'nothing'; /** Not even its price. */ readonly free?: true } /** By how much is up to the weapon. */ | { readonly k: 'mends' } /** Between a quick press and a full charge. */ | { readonly k: 'charged'; readonly least: number; readonly most: number } /** Whoever holds it gets this part of what a friend would. */ | { readonly k: 'share'; readonly part: number } | { readonly k: 'replaces'; readonly state: Element }
  /** What each kind of gear gets, where that isn't the same. */ | { readonly k: 'by'; readonly of: readonly (readonly [WearSlot, Does])[] }
  /** The gear there sets this patch off, by its Ability (WORDS in words.ts). by: what that is, once the gear is known. */ | { readonly k: 'sets'; readonly by?: keyof typeof WHENS; /** Not its right click. */ readonly alone?: true } /** The same for a Daisy Chain, which a patch sets off. */ | { readonly k: 'heard' } /** It is a right click that triggers nothing. */ | { readonly k: 'no_special' } | { readonly k: 'swing' }
  /** A patch throws or casts something, called like the patch, and does is what that does. */ | { readonly k: 'spell'; readonly item: ItemId; readonly many?: number; readonly does: Does } | /** What it does besides, to so many more enemies, or to everyone else so near. state: every enemy hit gets one of these. */ { readonly k: 'splash'; readonly much: number; readonly within: number; readonly more?: number; readonly state?: Element; readonly many?: number }
  /** Whom a hit reaches, see SHAPES. */ | { readonly k: 'area'; readonly shape: Shape; readonly far?: number }
  /** Several blows, one after another. */ | { readonly k: 'blows'; readonly each: readonly number[]; readonly heals?: true }
  | { readonly k: 'arrows'; readonly many: number } | { readonly k: 'fewer'; readonly part: number } | /** An arrow gets stronger with each enemy that it goes through. */ { readonly k: 'harder'; readonly by: number; readonly most: number } | /** What stands so near its way ends up on it. */ { readonly k: 'lines_up'; readonly far: number } | { readonly k: 'back'; readonly part: number } | { readonly k: 'away' } | { readonly k: 'fetches' } | /** On a hook. */ { readonly k: 'hooks' } | /** A note that goes from one to the next. */ { readonly k: 'hops'; readonly many: number } | /** On to the next song. */ { readonly k: 'songs' } | /** The song that is played does this much, in place of its usual. */ { readonly k: 'louder' } | { readonly k: 'notices'; readonly far: number } | { readonly k: 'slips' } | { readonly k: 'strikes'; readonly sooner: number } | { readonly k: 'behind'; readonly by: number } | { readonly k: 'tip'; readonly from: number; readonly by: number }
  | { readonly k: 'knife'; readonly much: number } | { readonly k: 'sticks'; readonly by: number } | { readonly k: 'returns'; readonly ms: number } | { readonly k: 'spins' } | { readonly k: 'jumps'; readonly many: number } | { readonly k: 'rays'; readonly many: number; readonly part: number } | { readonly k: 'seeks' | 'draws' | 'carries' }
  /** Words of their own, on trial. */ | { readonly k: 'says'; readonly text: string }
  /** What an item is for, see USES. */ | { readonly k: 'use'; readonly use: keyof typeof USES; readonly many?: number; /** In place of many: a part. */ readonly percent?: number; readonly item?: ItemId; readonly names?: readonly string[] }
  /** Where to get it. */ | { readonly k: 'source'; readonly from: keyof typeof SOURCES | { readonly name: string }; readonly rarity?: Rarity; readonly needs?: ItemId } | { readonly k: 'leap' }
  /** What only food does. */ | { readonly k: 'shows'; readonly far: number; readonly rare: boolean } | { readonly k: 'leads'; readonly many: number } | { readonly k: 'lights'; readonly far: number } | { readonly k: 'hides'; readonly longer: boolean } | { readonly k: 'saves'; readonly part: number } | { readonly k: 'stars'; readonly many: number; readonly damage: number; readonly back: number } | { readonly k: 'bee'; readonly part: number } | { readonly k: 'bounty'; readonly many: number } | { readonly k: 'dashes'; readonly many: number } | { readonly k: 'shell'; readonly back: number } | { readonly k: 'magpie'; readonly every: number } | { readonly k: 'lures' } | { readonly k: 'whirls'; readonly hits: number; readonly damage: number } | { readonly k: 'softens'; readonly hits: number; readonly part: number } | { readonly k: 'firm' } | { readonly k: 'sure' }
  /** What is the same however long the button was held, and what isn't, see levels(). */ | { readonly k: 'reaches'; readonly moves?: true } | { readonly k: 'level'; readonly far?: number; readonly each: readonly number[]; readonly within?: number }
  /** Its kinds of gear follow, a line for each. */ | { readonly k: 'helps' }
  | { readonly k: 'attacks' } | { readonly k: 'grudge'; readonly much: number; /** times: so many times what its damage makes anyway. */ readonly per?: 'damage' | 'health' | 'times' };

export interface Effect {
  /** Its amount stands in the numbers above, so the line only says what happens. */ readonly told?: true;
  readonly when?: When;
  readonly at?: At; /** Several: any of them. */ readonly what?: What | readonly What[]; /** Certain items there, by name. */ readonly items?: readonly ItemId[];
  /** The very piece, where it is known: its name stands in place of `at`. */ readonly gear?: ItemId;
  /** In place of `at`: patches or gear in its area. */ readonly place?: Place; readonly of?: Kind | 'gear' | 'patch' | 'any';
  readonly does: Does;
  /** By the Ability of the gear at the green arrow of this very patch: its line says so, in place of "On Trigger". */ readonly special?: true;
  readonly to?: Who; readonly within?: number;
  readonly per?: Per; readonly where?: Place;
  /** How often in one go, such as arrows or turns. */ readonly times?: number;
  /** Only with this element on the weapon. */ readonly with?: Element;
  readonly every?: number; readonly lasts?: number; /** It is there for the next one only so long. */ readonly waits?: number; /** Bit by bit. */ readonly over?: number;
  /** Each stack does this. How many there can be, and how long they stay. */ readonly stacks?: { readonly most: number; readonly ms: number };
  /** Hits on an enemy with stacks of this. */ readonly state?: Element;
  /** It happens at most once in this time. */ readonly rests?: number;
  /** Until the piece was used once. */ readonly next?: 'use' | 'hit' | /** So many hits of a weapon. */ number | /** Whatever the gear is. */ 'either';
  readonly if?: If;
  /** Once for each swing, however many it hits. */ readonly once?: true;
  /** Several of the same come to this part at most, such as Bluebells or waterings. */ readonly capped?: number;
  /** It is a price, and not a gain. */ readonly bad?: true;
}
/** What stands small below the effects: what it costs, and how long it waits. */
export interface Price { readonly energy?: number; readonly wait?: number; /** What the board does to that cooldown, which gives it its color. */ readonly tone?: 'better' | 'worse'; readonly each?: 'trigger' }

const round = (n: number) => (Math.abs(n) < 10 ? Math.round(n * 10) / 10 : Math.round(n));
/** Every number in a line has the same color. */
const n = (text: string | number) => `<span class="num">${text}</span>`;
const tiles = (far: number) => `${n(far)} ${far === 1 ? 'tile' : 'tiles'}`;
const pct = (part: number) => n(`${Math.round(part * 1000) / 10 % 1 && part < 0.1 ? Math.round(part * 1000) / 10 : Math.round(part * 100)}%`);
export const time = (ms: number) => n(ms >= 120_000 ? `${round(ms / 60_000)} min` : `${round(ms / 1000)} s`);
const signed = (by: number, flat = false) => n(`${by < 0 ? '−' : '+'}${flat ? round(Math.abs(by)) : `${Math.round(Math.abs(by) * 100)}%`}`);
/** What armor means to whoever has it. Players never read the word armor or its number, only this: the part that it takes off each hit. */
export const lessOf = (armor: number) => `${Math.round(lessBy(armor) * 100)}%`;
const oneOf = (names: readonly string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names.at(-1)!}` : names[0] ?? '');
/** What lies at an arrow. */
const whatOf = ({ what = 'gear', items }: Pick<Effect, 'what' | 'items'>): string => (items ? oneOf(items.map(item => ITEMS[item].name)) : typeof what === 'string' ? WHATS[what] : oneOf(what.map((w, i) => (i ? WHATS[w].toLowerCase() : WHATS[w]))));
const KINDS: Record<Kind, string> = { bug: 'Bug', plant: 'Plant', bird: 'Bird' };
const placeOf = (place: Place) => (typeof place === 'object' ? (place.squares === 1 ? 'beside it' : `within ${n(place.squares)} squares`) : place === 'touching' ? 'touching it' : place === 'line' ? 'in the line it points along' : place === 'ring' ? `exactly ${n(2)} squares away` : `in the ${n(8)} squares around it`);
const perOf = (per: Per): string => (Array.isArray(per) ? (per as readonly (keyof typeof PERS)[]).map(p => PERS[p]).join(' ') : typeof per === 'object' ? 'taken' in per ? `per hit you took since the last one (up to ${n((per as { taken: number }).taken)})` : `per ${'tag' in per ? `active ${ELEMENTALS[per.tag].name} Tag` : KINDS[(per as { kind: Kind }).kind]}` : PERS[per as keyof typeof PERS]);
const ifOf = (cond: If) => (cond === 'life' ? 'if this weapon has Life' : cond === 'hits' ? 'if it hits' : 'taken' in cond ? `if you took ${n(cond.taken)} hits since the last one` : 'below' in cond ? `below ${pct(cond.below)} health` : `while you have ${cond.energy < 1 ? 'at least ' : ''}${pct(cond.energy)} of your Energy`);
const nth = (many: number) => `${many}${many === 2 ? 'nd' : many === 3 ? 'rd' : 'th'}`;

/** A share of something, such as of a hit. */
const shareOf = (does: Extract<Does, { k: 'damage' }>) => `${pct(does.part!)} ${does.of === 'stacked' ? 'of the damage of all your hits since the first stack' : does.of === 'taken' ? 'of the damage it stopped' : 'of the hit’s damage'}`;
/** How much something does, without what it does. */
const amountOf = (does: Does): string => (does.k === 'damage' ? does.much === undefined ? shareOf(does) : `${n(round(does.much))} damage` : does.k === 'heal' ? does.much === undefined ? `${pct(does.part!)} of ${does.of === 'that' ? 'that' : 'the hit’s damage'}` : `${n(round(does.much))} health` : does.k === 'slow' ? `${pct(does.part)} slower` : does.k === 'marked' ? `${pct(does.part)} higher` : '');
/** The words for one thing, with whom it is for in its place. */
/** What a tool can do, without naming again what the one before it could. */
function allOf(what: string, less?: string) { return [what, less && `everything the ${less} does`].filter(Boolean).join(' and '); }
function deed(does: Does, who: string, per = '', many = false, told = false): string {
  const to = who && ` to ${who}`;
  switch (does.k) {
    case 'stat': if (does.stat === 'armor') return `${who || 'you'} take${who ? 's' : ''} ${n(lessOf(does.by))} less damage from hits${per}`; return `${signed(does.by, does.flat)} ${STATS[does.stat]}${does.stat === 'charge' && does.by > 1 ? 's' : ''}${per}${who && ` for ${who}`}`;
    case 'damage': return told ? `hits ${who}` : `deals ${amountOf(does)}${per}${to}`;
    case 'reaches': return `${does.moves ? 'moves you ahead and ' : ''}hits ${who}`;
    case 'level': return [does.far !== undefined && `${tiles(round(does.far))} ahead`, `${does.each.length > 1 ? `${n(does.each.length)} hits for ` : ''}${does.each.map(much => n(round(much))).join('\u00a0· ')} damage`, does.within !== undefined && `${tiles(round(does.within))} far`].filter(Boolean).join(', ');
    case 'helps': return 'helps the gear it points at';
    case 'stack': return `applies ${n(does.many)} ${ELEMENTALS[does.state].stack}${to}`;
    case 'most': return `${signed(does.by)} maximum stacks of ${does.state === 'each' ? 'each element' : does.state === 'its' ? 'its element' : ELEMENTALS[does.state].stack}`;
    case 'heal': return told ? `heals ${who || 'you'}` : `heals ${who || 'you'} for ${amountOf(does)}${per}`;
    case 'target': return `<span class="target ${does.at}">${TARGETS[does.at]}</span>`;
    case 'stun': return `Stuns ${who}`;
    case 'taunt': return `Taunts ${who}`;
    case 'slow': return `slows ${who} and their attacks by ${pct(does.part)}${per}`;
    case 'push': return `pushes ${who} away`;
    case 'toss': return `throws ${who} over your head, and the fall behind you deals ${n(round(does.much))} damage to them`;
    case 'hooks': return `hooks ${who} and swings it once around you, unless it is large`;
    case 'fetches': return `pulls ${who} back to you`;
    case 'pull': return `pulls ${who} together in front of you`;
    case 'mark': return `marks ${who}`;
    case 'figure': return `sends out a figure of you that copies your attacks with ${pct(does.part)} damage`;
    case 'switches': return 'switches places with it, both with a double spin';
    case 'move': return does.after ? 'dashes to it, also while it still flies' : does.back ? `moves you ${tiles(round(does.far))} back` : does.behind ? `moves you behind the enemy you aim at, up to ${tiles(round(does.far))} away. Nothing can hurt you on the way` : `moves you up to ${tiles(round(does.far))} ahead`;
    case 'triggers': return `triggers ${does.at === 'each' ? 'each' : 'the'} patch it points at`;
    case 'uses': return 'also triggers every patch that this gear triggers';
    case 'again': return `works twice, the second time with ${pct(does.part)} strength`;
    case 'extra': return `${signed(does.many, true)} extra Finisher with ${signed(does.by)} damage and healing`;
    case 'simmers': return `${pct(1 + does.part)} of its damage and healing over ${time(does.ms)} instead of at once`;
    case 'runs': return `a run for ${time(does.ms)} instead of a dash, ${signed(does.part)} ${STATS.walk}`;
    case 'first': return 'the first hit after a dash is a Finisher';
    case 'ghost': return `a ghost repeats each hit for ${pct(does.part)} of its damage`;
    case 'repeat': return `a ghost of you repeats your last Weapon Hit for ${pct(does.part)} of its damage`;
    case 'sooner': return `${n(`${does.ms < 0 ? '+' : '−'}${round(Math.abs(does.ms) / 1000)} s`)} ${does.of === 'right' ? 'right click ' : does.of === 'dash' ? 'dash ' : does.of === 'shift' ? 'Shift ' : does.of === 'both' ? 'dash and right click ' : ''}cooldown`;
    case 'gain': return `gives you ${n(round(does.much))} Energy`;
    case 'turns': return `gains ${ELEMENTALS[does.into].name}`;
    case 'elements': return `can have ${n(does.many)} elements`;
    case 'room': return `can have ${signed(does.many, true)} ${does.many === 1 ? 'patch' : 'patches'}`;
    case 'chain': return `${signed(does.by)} strength for every patch after it`;
    case 'only': return does.with === 'light' ? 'only works while nothing lies directly above it' : 'only works while no patch lies in that line';
    case 'stops': return many ? 'stop working' : 'stops working';
    case 'passes': return `copies the patch that points at its stem to ${n(does.many)} pieces of gear, and carries elements on`;
    case 'copies': return 'copies the patch behind it, with its penalty';
    case 'spreads': { const { name } = ELEMENTALS[does.into]; return { touch: `everything it touches gains ${n('+1')} ${name} level`, greater: `everything it touches gains ${n('+2')} ${name} levels`, hotter: `on a weapon, every hit applies it, and it is ${pct(ELEMENTS.hotter)} stronger`, chain: `goes on through connected patches, which gain ${n('+1')}` }[does.says]; }
    case 'raises': return `lesser element patches count as greater ones`;
    case 'conducts': return 'connects every patch that touches it to your pendant, and carries elements on';
    case 'uses_up': return 'uses up all stacks';
    case 'flares': return `uses up all ${ELEMENTALS[does.state].stack} and deals ${pct(does.part)} of its remaining damage at once`;
    case 'refresh': return 'new stacks refresh old ones';
    case 'stays': return `${ELEMENTALS[does.state].stack} lasts ${time(does.ms)}`;
    case 'max': return `max ${amountOf(does.does)}${per}`;
    case 'pays': return `patches without enough Energy cost you ${n(does.health)} health per missing Energy, down to ${pct(does.least)} health`;
    case 'longer': return `${n(`+${round(does.ms / 1000)} s`)} duration, up to ${time(does.most)} in total`;
    case 'charge': return `hold up to ${time(does.ms)} for up to ${n(round(does.to))} damage`;
    case 'ends': return 'counts as the Finisher';
    case 'least': return `at least ${n(`+${does.much}`)} health`;
    case 'bared': return `the enemy takes ${pct(does.part)} more damage from everyone`;
    case 'bolts': return `a bolt hits this enemy and ${n(does.jumps)} others for ${n(does.each)} damage per stack of any element on them, and gives the others one stack of each element`;
    case 'raises': return `makes Fire on the enemy burn ${n(pct(HEAT.faster))} faster for ${n(HEAT.stays / 1000)} s, and brings one more of your clones, if you have one there. Several add up`;
    case 'mixes': return 'strengthens the other elements on the enemy';
    case 'marked': return `your ${ELEMENTALS[does.state].name} damage to it is ${pct(does.part)} higher${per}`;
    case 'highest': return 'only for your enemy with the most stacks, and for each one at the maximum';
    case 'fades': return `after that time, loses ${n(does.by)} stacks ${PERS.second}`;
    case 'puts': return `hits apply ${signed(does.by)} ${ELEMENTALS[does.state].stack} stacks`;
    case 'clone': return `a shadow clone copies your hits on your enemy with the most stacks, for ${pct(does.part)} of the damage, as Shadow damage`;
    case 'joins': return `using one uses the other for free, at most every ${time(BORROW)}`;
    case 'nothing': return does.free ? 'no effect and no penalty' : 'no effect';
    case 'charged': return `heals ${who} for ${n(round(does.least))} to ${n(round(does.most))} health, more the longer you hold`;
    case 'mends': return `also heals ${who}`;
    case 'share': return `gives you ${pct(does.part)} of what a friend would get`;
    case 'replaces': return `${ELEMENTALS[does.state].stack} loses its usual effect`;
    case 'by': return does.of.map(([slot, what]) => `${deed(what, who, per)} (${WHATS[slot].toLowerCase()})`).join(', ');
    case 'sets': return `${does.by === 'finisher' && !does.alone ? `${WHENS.finisher} or ${WHENS.right} ` : does.by ? `${WHENS[does.by]} ` : ''}triggers this patch`;
    case 'spell': return does.many ? `${n(does.many)} ${ITEMS[does.item].name} ${deed(does.does, '').replace(/^deals/, 'deal').trim()} each to ${who}` : `a ${ITEMS[does.item].name} ${deed(does.does, who)}`;
    case 'splash': return `${n(round(does.much))} damage to ${does.more ? `${n(does.more)} more enemies` : 'others'} within ${tiles(round(does.within))}${does.state ? `, ${n(does.many ?? 1)} ${ELEMENTALS[does.state].stack} to all` : ''}`;
    case 'says': return does.text;
    case 'heard': return 'triggers this whenever it does something';
    case 'no_special': return 'does not trigger patches';
    case 'area': return `hits ${SHAPES[does.shape]}${does.far === undefined ? '' : `, up to ${tiles(round(does.far))}`}`;
    case 'blows': return told ? `${does.heals ? 'heals' : 'hits'} ${who || 'you'}` : `${does.heals ? `heals ${who || 'you'} for` : 'deals'} ${does.each.map(much => n(round(much))).join('\u00a0· ')} ${does.heals ? 'health' : `damage${to}`}`;
    case 'arrows': return `shoots ${n(does.many)} arrows`;
    case 'fewer': return `more arrows of one shot deal ${pct(does.part)} damage to the same enemy`;
    case 'harder': return `${signed(does.by)} damage for each enemy the arrow has gone through already, up to ${signed(does.most)}`;
    case 'lines_up': return `pulls enemies within ${tiles(round(does.far))} of its path into one line and holds them there`;
    case 'back': return `hits again on its way back${does.part === 1 ? '' : ` for ${pct(does.part)} of its damage`}`;
    case 'away': return 'no attacks until it is back';
    case 'notices': return `attacks everyone within ${tiles(does.far)}`;
    case 'slips': return 'jumps to your side';
    case 'strikes': return `strikes back ${n(does.sooner)} hit sooner`;
    case 'tip': return `${signed(does.by)} damage in the outer ${pct(1 - does.from)} of its range`;
    case 'behind': return `${signed(does.by)} damage from behind`;
    case 'knife': return told ? `throws a knife at ${who}` : `throws a knife that deals ${n(round(does.much))} damage${to}`;
    case 'sticks': return `your weapon deals ${signed(does.by)} damage per knife in the enemy`;
    case 'returns': return `each knife returns after ${time(does.ms)}, or when the enemy dies`;
    case 'spins': return 'spins while you can walk';
    case 'hops': return `bounces on from enemy to friend and back, up to ${n(does.many)} more times`;
    case 'songs': return `plays the next song, whose first note keeps you on it for ${time(SONG.rests)}`;
    case 'louder': return `makes your song more than twice as strong for ${who}`;
    case 'jumps': return `jumps to up to ${n(does.many)} more enemies`;
    case 'rays': return `shoots up to ${n(does.many)} rays at ${who}, together ${pct(does.part)} of the hit’s damage`;
    case 'draws': return `pulls ${who} into its middle`;
    case 'carries': return `takes ${who} along`;
    case 'seeks': return 'follows the nearest enemy ahead';
    case 'use': return USES[does.use](does.percent !== undefined ? pct(does.percent) : does.many === undefined ? '' : n(does.many), does.names?.join(', ') ?? (does.item ? ITEMS[does.item].name : ''), does.item && ITEMS[does.item].name);
    case 'source': return `${typeof does.from === 'string' ? SOURCES[does.from] : does.from.name}${does.rarity || does.needs ? ` (${[does.rarity && RARITY_WORDS[does.rarity].toLowerCase(), does.needs && ITEMS[does.needs].name].filter(Boolean).join(', ')})` : ''}`;
    case 'swing': return 'one free attack';
    case 'attacks': return `${many ? '' : who} attack you, whatever their Grudge,`;
    case 'grudge': return does.per === 'times' ? `makes ${n(does.much)} times the Grudge` : `${signed(does.much, true)} Grudge${does.per ? ` per ${does.per === 'damage' ? 'damage dealt' : 'health healed'}` : ''}`;
    case 'leap': return 'leaps at an enemy';
    case 'shows': return `things to gather within ${tiles(does.far)} shimmer${does.rare ? ', rare ones in gold' : ''}`;
    case 'leads': return `a light leads you to ${n(does.many)} place${does.many === 1 ? '' : 's'} you haven’t found yet`;
    case 'lights': return `you glow in the dark, ${tiles(round(does.far))} far`;
    case 'hides': return `small enemies don’t notice you until you attack or touch them${does.longer ? ' twice' : ''}`;
    case 'saves': return `the next hit that would knock you out leaves you with ${pct(does.part)} health, at most once every ${SAVES_AGAIN / 60_000} minutes`;
    case 'stars': return `${n(does.many)} little stars circle you, and each deals ${n(does.damage)} damage to an enemy nearby every ${time(does.back)}`;
    case 'bounty': return `the next ${does.many === 1 ? 'wild plant, rock or tree gives' : `${n(does.many)} wild plants, rocks or trees give`} ${n(BOUNTY)} times as much`;
    case 'bee': return `what grows in each planter you pass gets ${pct(does.part)} riper, once a day, from a bee that follows you`;
    case 'dashes': return `you can dash ${does.many === 1 ? 'once' : `${n(does.many)} times`} more in a row`;
    case 'shell': return `a shell takes a whole hit for you, then grows back in ${time(does.back)}`;
    case 'magpie': return `a magpie flies along and drops a small find at your feet every ${time(does.every)}`;
    case 'lures': return 'small enemies that fight your friends nearby come for you instead';
    case 'whirls': return `every ${n(does.hits)}th Weapon Hit whirls around you and deals ${n(does.damage)} damage to all enemies close by`;
    case 'softens': return `every ${n(does.hits)}th hit you take lands in soft wool and deals ${pct(does.part)} less damage`;
    case 'firm': return 'nothing pushes you';
    case 'sure': return 'honey doesn’t slow you';
    case 'plate': return `gives you a plate that takes ${pct(does.part)} off one hit, up to ${n(does.most)} plates`;
    case 'crowd': return `you take ${n(lessOf(does.armor * does.most))} less damage from hits with ${n(does.most)} enemies within ${tiles(does.within)}, and a part of it with fewer`;
    case 'negates': return `negates the next hit on ${who}`;
  }
}
/** The few words for one thing in the short version of a tooltip (brief.ts), where whom and how far are left out. Null: it isn't said there. What has none is said as always. */
export const SHORT: { readonly [K in Does['k']]?: null | ((e: Effect) => string) } = {
  target: null, area: null, no_special: null, grudge: null, back: null, away: null, fewer: null, refresh: null, max: null, use: null, elements: null, seeks: null, carries: null,
  move: ({ does }) => (does.k === 'move' && does.after ? 'dashes to it' : does.k === 'move' && does.behind ? 'moves you behind the enemy' : does.k === 'move' && does.back ? 'moves you back' : 'moves you ahead'), stun: () => 'Stuns', push: () => 'pushes them away', pull: () => 'pulls enemies together', harder: ({ does }) => (does.k === 'harder' ? `${signed(does.by)} damage per enemy it has gone through` : ''), lines_up: () => 'pulls enemies into one line', fetches: () => 'pulls them back to you', toss: () => 'throws them behind you',
  spins: () => 'spins', heal: ({ does, to }) => `heals ${to === undefined ? 'you' : WHOS[to as keyof typeof WHOS] ?? ''}${does.k === 'heal' && does.much !== undefined ? ` for ${n(round(does.much))}` : ''}`, negates: () => 'blocks the next hit', gain: ({ does, when }) => (does.k === 'gain' ? `${n(round(does.much))} Energy${when === 'hit' ? ' per hit' : ''}` : ''),
};
/** "Hit 2 to 4", or "Hit 1, Finisher", as the strip above calls them. */
function hitsOf({ hits, last }: { readonly hits: readonly number[]; readonly last?: true }): string {
  const own = last ? hits.slice(0, -1) : hits, all = own.length > 2 && own.every((h, i) => !i || h === own[i - 1]! + 1) ? `${own[0]} to ${own.at(-1)}` : own.join(', ');
  return [all && `Hit ${all}`, last && WHENS.finisher].filter(Boolean).join(', ');
}
/** The bold word in front: what sets it off, or which piece it is about. */
export function labelOf(e: Effect): string { const own = ownLabel(e), first = e.with ? `With ${ELEMENTALS[e.with].name}` : isOnly(e) ? whatOf(e) : ''; return [first, own].filter(Boolean).join(', '); }
/** Something that happens at a moment, and only to one kind of gear: that stands in front, "Boots, Dash through an enemy". */
const isOnly = ({ when, at, what = 'gear', items, gear }: Effect) => !!when && !!at && !gear && (!!items || what !== 'gear');
function ownLabel({ does, when, at, what, items, place, of = 'gear' }: Effect): string {
  if (when) return typeof when === 'string' ? WHENS[when] : 'nth' in when ? `Every ${nth(when.nth)} ${when.of === 'trigger' ? 'Trigger' : 'Weapon Hit'}` : 'hits' in when ? hitsOf(when) : 'held' in when ? `Held ${plainOf(time(when.held))}` : 'alone' in when ? `No friend within ${when.alone} tiles for ${round(when.ms / 1000)} s` : 'stacks' in when ? `At ${when.stacks} stacks` : `Every ${when.healed} health healed`;
  if (does.k === 'source') return 'Source';
  if (does.k === 'target') return 'Target';
  if (does.k === 'heard') return 'Patch behind it';
  if (at && what === 'any' && does.k === 'sooner') return 'What it points at';
  if (at) return whatOf({ what, items });
  if (place) return `${of === 'gear' ? 'Gear' : of === 'patch' ? 'Patches' : of === 'any' ? 'Gear and patches' : `${KINDS[of]}s`} ${placeOf(place)}`;
  return '';
}
/** What happens, without the label. */
export function textOf(e: Effect): string {
  const { when, at, gear, place, does, to, within, per, where, times, every, lasts, waits, next, if: cond, once, capped, rests, over, state, stacks } = e;
  const who = to === undefined ? '' : `${typeof to === 'object' ? `${n(to.more)} more enemies` : WHOS[to]}${within === undefined || to === 'you' ? '' : ` within ${tiles(round(within))}`}`;
  // A piece of the patchwork that something sets off: "the gear gets +60% damage and healing". What says for each kind of gear what it gets needs no more.
  const there = gear ? `the ${ITEMS[gear].name}` : e.special && at === 'front' && !(does.k === 'by' && does.of.some(([, d]) => d.k === 'gain')) ? 'the gear it points at' : when && at && does.k !== 'by' && !isOnly(e) ? 'the gear' : '', use = typeof next === 'number' ? (next === 1 ? 'hit' : `${n(next)} hits`) : next === 'either' ? `few hits (${WHATS.weapon.toLowerCase()}) or use` : next, later = next && does.k === 'stat', piece = later || (there && does.k === 'by') ? there && `${there} gets ` : next ? `next ${use}${there && ` of ${there}`} ` : there && `${there}: `;
  const each = `${per ? ` ${perOf(per)}` : ''}${state && per === 'stack' ? ` of ${ELEMENTALS[state].stack}` : ''}${where ? ` ${placeOf(where)}` : ''}`, said = deed(does, who, each, !!place, e.told), left = said.includes(each) ? '' : each;
  return [piece, every && `every ${time(every)}, `, said, times && `, ${n(times)} times`, left, later && ` for ${there ? 'its' : 'the'} next ${use}`, lasts && ` for ${time(lasts)}`, waits && ` within ${time(waits)}`, stacks && (when ? `, up to ${n(stacks.most)} stacks for ${time(stacks.ms)}` : ` for ${time(stacks.ms)}, up to ${n(stacks.most)} stacks`), over && ` over ${time(over)}`,
    cond && ` ${does.k === 'stat' && typeof cond === 'object' && 'below' in cond ? `against enemies ${ifOf(cond)}` : ifOf(cond)}`, once && ', once per swing', capped && ` (capped at ${pct(capped)})`, rests && `, at most every ${time(rests)}`,
  ].filter(Boolean).join('').replace(/,$/, '');
}
export const upper = (text: string) => text.replace(/^(<[^>]*>)?([a-z])/, (_, tag: string | undefined, c: string) => `${tag ?? ''}${c.toUpperCase()}`);
/** The same for a word that stands in the middle of a line: "in Combat". */
export const lower = (text: string) => text.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase());
/** Whether it is good, a price, or what sets a patch off. */
export const toneOf = (e: Effect): 'gains' | 'pays' | 'sets' => (e.at === 'starts' || e.special || (e.does.k === 'triggers' && !!e.when) ? 'sets' : e.bad || e.at === 'back' || e.does.k === 'stops' || e.does.k === 'only' ? 'pays' : 'gains');
/** Without HTML tags around it: "<b>On Hit:</b> applies 1 Burn". */
export const lineOf = (e: Effect): string => { const said = labelOf(e), label = e.special ? said.replace(/(On )?Trigger$/, WHATS.special) : said, text = textOf(e); return label ? `<b class="when">${label}:</b> ${text}` : upper(text); };
/** same: it has the same label as the line before, so that one is enough for both. text: the line without its label. */
export interface Line { first: Effect; html: string; text: string; same: boolean }
const REACHES: readonly Does['k'][] = ['damage', 'pull', 'reaches', 'stun'], RIDES: readonly Does['k'][] = ['push', 'stun', 'fetches', 'damage'];
/** Whether the same hit heals too, whose amounts stand above: "Hits all enemies in its way and heals friends". */
const helpsToo = (a: Effect, b: Effect) => a.does.k === 'area' && !!b.told && !a.when && !b.when && !b.with && (b.to === 'friends' || b.to === 'friend');
/** Whether it happens to exactly those of the line before, so that both are one sentence: "Deals 10 damage to all enemies within 3 tiles and pushes them away". */
const rides = (a: Effect, b: Effect) => b.to === 'hit' && !!a.to && !['hit', 'first', 'enemy', 'nearest'].includes(a.to as string) && !a.times && !a.over && REACHES.includes(a.does.k) && RIDES.includes(b.does.k) && labelOf(a) === labelOf(b) && !a.at && !b.at;
/** One line for each, but numbers for the same piece stand in one: "Gear: +25% damage and healing, +50% range". */
export function linesOf(all: readonly Effect[]): Line[] {
  const lines: Line[] = [], alike = (a: Effect, b: Effect) => a.does.k === 'source' && b.does.k === 'source' || (a.when === 'tap' || typeof a.when === 'object' && ('stacks' in a.when || 'held' in a.when)) && labelOf(a) === labelOf(b) || a.does.k === 'stat' && b.does.k === 'stat' && !!labelOf(a) && toneOf(a) === toneOf(b) && [labelOf, (e: Effect) => JSON.stringify([e.per, e.where, e.if, e.next, e.to, e.what])].every(of => of(a) === of(b));
  all.forEach((e, i) => { const last = lines.at(-1); if (last && helpsToo(all[i - 1]!, e)) { const said = ` ${e.to === 'friend' ? 'or' : 'and'} ${lower(textOf(e))}`; last.html += said; last.text += said; } else if (last && rides(all[i - 1]!, e)) { const said = ` and ${lower(textOf({ ...e, to: 'them' }))}`; last.html += said; last.text += said; } else if (last && alike(all[i - 1]!, e)) {
    // Both count for the same, such as each patch that touches it: that stands once, at the end.
    const said = textOf(e), same = e.per ? said.slice(textOf({ ...e, per: undefined, where: undefined }).length) : '', join = (text: string) => (same && text.endsWith(same) ? `${text.slice(0, -same.length)} and ${said}` : `${text}, ${said}`);
    last.html = join(last.html); last.text = join(last.text);
  } else lines.push({ first: e, html: lineOf(e), text: upper(textOf(e)), same: !!last && !!labelOf(e) && labelOf(last.first) === labelOf(e) && (!!e.when || last.first.at === e.at) }); });
  return lines;
}
/** All of them in one sentence. Here too only the first of those about the same moment says which. */
export const inOne = (all: readonly Effect[]): string => linesOf(all).map(({ first, html, text, same }) => (!same ? html : textOf(first)[0] === text[0] ? text : lower(text))).join(', ');
/** What several effects in a row have in common, which then stands once above all of them: how long they last, or the element that they need. */
const sharedOf = (e: Effect): string => (e.with ? `With ${ELEMENTALS[e.with].name}` : e.lasts && !e.to && !e.at && !e.place ? `For ${plainOf(time(e.lasts))}` : '');
const without = ({ with: _, lasts, ...e }: Effect): Effect => (_ && lasts ? { ...e, lasts } : e);
interface Group { head: string; all: Effect[] }
function groupsOf(all: readonly Effect[]): Group[] {
  const groups: Group[] = [];
  for (const e of all) { const head = sharedOf(e), last = groups.at(-1); if (last && last.head === head) last.all.push(e); else groups.push({ head, all: [e] }); }
  return groups.map(g => (g.head && g.all.length > 1 ? { head: g.head, all: g.all.map(without) } : { head: '', all: g.all }));
}
/** The same as plain lines, for lists that have no dots: "For 12 min:", and then what. */
export const plainLines = (all: readonly Effect[]): string[] => groupsOf(all).flatMap(g => [...(g.head ? [`${g.head}:`] : []), ...linesOf(g.all).map(l => plainOf(l.html))]);
/** What says for each kind of gear what it gets has a line for each: "Weapon: +50% damage and healing", "Boots: +1 dash charge". */
const each = (e: Effect): Effect[] => { const { does, next: _, at, ...rest } = e; return does.k !== 'by' ? [e] : e.when ? [{ ...rest, does: { k: 'helps' } }, ...does.of.map(([slot, what]): Effect => ({ at: 'front', what: slot, does: what }))] : does.of.map(([slot, what]): Effect => ({ ...rest, ...(at && { at }), what: slot, does: what })); };
/** Lines about the same moment or piece stand below each other, and only the first says which. What several have in common stands above them. data-state: all about these stacks is told here, see withWords.
 * arrows: for a patch, with the arrow of the board in front. Everything else has a dot. combo: of how many hits the combo is, to show at which of them something happens. by: the patch that it comes from. */
export function effectLines(all: readonly Effect[], { arrows = false, combo = 0, by = '' } = {}): string {
  const line = ({ first: e, html, text, same }: Line, under: boolean) => `<p class="fx ${toneOf(e)}${same || under ? ' same' : ''}${same && under ? ' deep' : ''}"${e.does.k === 'refresh' ? ` data-state="${e.does.state}"` : ''}>${arrows && !same && !under && (e.at || e.place || e.special || e.when === 'no_red') ? `<i class="${e.when === 'no_red' ? 'pays' : toneOf(e)}"></i>` : '<i class="dot"></i>'}<span>${combo && !same && (e.when === 'hit' || e.when === 'finisher') ? pips(combo, e.when === 'finisher') : ''}${same ? text : html}${by && ` <small class="by">${by}</small>`}</span></p>`;
  return groupsOf(all).map(g => {
    if (g.head) return `<p class="fx gains"><i class="dot"></i><span><b class="when">${g.head}:</b></span></p>${linesOf(g.all).map(l => line(l, true)).join('')}`;
    // Kinds of gear below a moment stand under it.
    return g.all.map(each).reduce<{ under: boolean; all: Effect[] }[]>((runs, [first, ...kinds]) => { const last = runs.at(-1); if (last && !last.under) last.all.push(first!); else runs.push({ under: false, all: [first!] }); if (kinds.length) { if (first!.does.k === 'helps') runs.push({ under: true, all: kinds }); else runs.at(-1)!.all.push(...kinds); } return runs; }, []).map(run => linesOf(run.all).map(l => line(l, run.under)).join('')).join('');
  }).join('');
}
/** The hits of a combo as dots, with those lit that an effect happens at. */
export const pips = (combo: number, last: boolean) => `<span class="hits" aria-hidden="true">${Array.from({ length: combo }, (_, i) => `<i class="${i === combo - 1 ? 'last' : ''} ${!last || i === combo - 1 ? 'on' : ''}"></i>`).join('')}</span>`;
/** A combo, hit by hit, with the Finisher at its end: what each deals. last: the first Finisher, because a Spinning Top adds more. */
export const comboStrip = (deals: readonly number[], last = deals.length - 1, heals?: readonly number[]) => `<p class="combo">${deals.map((much, i) => `<span class="${i >= last ? 'last' : ''}"><i></i><small>${i >= last ? WHENS.finisher : i || deals.length > 6 ? i + 1 : `Hit ${i + 1}`}</small><b>${much}</b>${heals ? `<b class="heals">${heals[i] ? `+${heals[i]}` : ''}</b>` : ''}</span>`).join('')}</p>`;
/** What a button does, under a line with its name, whom it is for and what it costs. */
export function buttonPart(name: string, all: readonly Effect[], price: Price = {}, above = ''): string {
  const target = all.find(e => e.does.k === 'target');
  return `<h3 class="part"><span>${name}</span>${target ? textOf(target) : ''}</h3>${priceLine(price)}${above}${effectLines(levels(all.filter(e => e !== target)))}`;
}
/** A button that does the same however long it was held, only more of it: what is the same stands once, and then the numbers for each. */
function levels(all: readonly Effect[]): Effect[] {
  const keyOf = (e: Effect) => (e.when === 'tap' || typeof e.when === 'object' && 'held' in e.when ? JSON.stringify(e.when) : ''), count = all.findIndex(e => !keyOf(e)), held = count < 0 ? [...all] : all.slice(0, count), rest = count < 0 ? [] : all.slice(count), steps: Effect[][] = [];
  for (const e of held) { if (steps.length && keyOf(steps.at(-1)![0]!) === keyOf(e)) steps.at(-1)!.push(e); else steps.push([e]); }
  const hitOf = (step: readonly Effect[]) => step.find(e => e.does.k === 'damage' || e.does.k === 'blows'), hit = steps[0] && hitOf(steps[0]);
  if (steps.length < 2 || !hit || steps.some(s => { const own = hitOf(s); return !own || own.to !== hit.to || own.over !== hit.over || s.length > 2 || s.some(e => e !== own && e.does.k !== 'move'); })) return [...all];
  const moves = steps[0]!.some(e => e.does.k === 'move'), far = steps.every(s => hitOf(s)!.within === hit.within);
  // What happens to whoever is hit belongs to the first line.
  const theirs = rest.filter(e => e.to === 'hit' && !e.when);
  return [{ does: { k: 'reaches', ...(moves && { moves: true as const }) }, to: hit.to!, ...(far && hit.within !== undefined && { within: hit.within }), ...(hit.over && { over: hit.over }) }, ...theirs,
    ...steps.map((s): Effect => { const { does, within } = hitOf(s)!, move = s.map(e => e.does).find(d => d.k === 'move'); return { when: s[0]!.when!, does: { k: 'level', each: does.k === 'blows' ? does.each : [(does as { much: number }).much], ...(move?.k === 'move' && { far: move.far }), ...(!far && within !== undefined && { within }) } }; }), ...rest.filter(e => !theirs.includes(e))];
}
export const pricesOf = ({ energy, wait, tone, each }: Price): string[] => [...(energy && !SPIRIT.free ? [`${n(energy)} ${STATS.energy}${each === 'trigger' ? ' each time, while connected to your pendant' : ''}`] : []), ...(wait ? [`${tone ? time(wait).replace('class="num"', `class="num ${tone}"`) : time(wait)} ${STATS.cooldown}`] : [])];
export function priceLine(price: Price): string {
  const all = pricesOf(price);
  return all.length ? `<p class="price">${all.join(' · ')}</p>` : '';
}
/** One line of a definition, with the same dot in front. */
export const bullet = (html: string) => `<p class="fx"><i class="dot"></i><span>${html}</span></p>`;
/** What a patch can lack where it lies. */
const LACKS = {
  gear: 'gear', patch: 'a patch', any: 'gear or a patch', weapon: 'your weapon', offhand: 'your off-hand', boots: 'your boots', pendant: 'your pendant', pocket: 'an empty pocket', helped: 'gear or a patch that Efficacy helps', helped_patch: 'a patch that Efficacy helps', element: 'gear, a spell or another patch that can have an element', lesser: 'a lesser element patch', worn: 'your weapon, off-hand or boots', holder: 'your weapon or your boots',
  energy: 'a pendant with Energy', connected: `your pendant, a connected ${ITEMS.glass_bead.name} or a connected patch of a chain`, draws: 'a patch that uses Energy', trigger: 'gear behind it, or a patch that points at it, to trigger it', acting: 'a patch that does something at one moment, such as a critical hit or a burst,', waits: 'gear or a patch with a cooldown', triggered: `a patch to trigger, such as a ${ITEMS.firecracker.name}`, other: 'other gear than what triggers it', points: 'a patch that points at it', behind: 'a patch behind it that helps what it points at',
} as const;
export interface Lack { readonly what: keyof typeof LACKS | { readonly kind: Kind } | { readonly tag: Tag }; readonly at?: At; readonly place?: Place }
/** Why a patch does nothing where it lies. item: the piece at its arrow, or the patch that stops it. */
export type Why =
  | { readonly k: 'needs'; readonly all: readonly Lack[] } | { readonly k: 'full' | 'loop' | 'penalty' | 'useless'; readonly item: ItemId }
  | { readonly k: 'touches' | 'another' | 'pointed' | 'twice' | 'dark' | 'calm'; readonly item: ItemId } | { readonly k: 'has'; readonly item: ItemId; readonly elements: readonly Element[]; /** There is no room for another element. These patches take it, and one of them has to go. */ readonly takenBy?: readonly ItemId[] } | { readonly k: 'lacks'; readonly item: ItemId; readonly stats: readonly Stat[] };
const lackOf = ({ what, at, place }: Lack) => `${at === 'front' || at === 'either' ? 'must point at' : 'needs'} ${typeof what === 'string' ? LACKS[what] : 'kind' in what ? `a ${KINDS[what.kind]}` : `an active ${ELEMENTALS[what.tag].name} Tag`}${place ? ` ${placeOf(place)}` : at === 'back' || at === 'starts' && (what === 'gear' || what === 'acting') ? ' behind it' : ''}`;
function reason(why: Why): string {
  if (why.k === 'needs') return why.all.map(lackOf).join(', and ');
  const { name } = ITEMS[why.item];
  switch (why.k) {
    case 'full': return `no room for more patches on the ${name}`;
    case 'loop': return `the ${name} has no place for it there`;
    case 'penalty': return `already a penalty on the ${name}`;
    case 'useless': return `nothing to improve on the ${name}`;
    case 'touches': return `touches a ${name}`;
    case 'another': return `touches another ${name}`;
    case 'pointed': return `stopped by a ${name}`;
    case 'dark': return `a ${name} lies directly above it`;
    case 'calm': return `a ${name} lies in its line`;
    case 'twice': return `another ${name} already does this here`;
    case 'has': return `the ${name} already has ${[...new Set(why.elements)].map(e => ELEMENTALS[e].name).join(' and ')}${why.takenBy?.length ? `. Remove its ${why.takenBy.map(item => ITEMS[item].name).join(' or ')} to use this one` : ''}`;
    case 'lacks': return `no ${why.stats.map(s => STATS[s]).join(', ').replace(/, (?=[^,]*$)/, ' or ')} on the ${name}`;
  }
}
/** "No effect: must point at gear." Without HTML. */
export const whyText = (why: Why) => { const fix = remedy(why); return plainOf(`${upper(USES.nothing())}: ${reason(why)}.${fix ? ` ${fix}.` : ''}`); };
/** "No effect on the Woven Boots: Fire is already there." For one connection of a patch that works somewhere else. */
export const partText = (why: Why) => {
  if (why.k === 'needs') return whyText(why);
  const because = why.k === 'has' ? `${[...new Set(why.elements)].map(e => ELEMENTALS[e].name).join(' and ')} is already there` : why.k === 'full' ? 'no room for more patches' : why.k === 'lacks' ? `no ${why.stats.map(s => STATS[s]).join(', ').replace(/, (?=[^,]*$)/, ' or ')} there` : 'nothing to improve there';
  return plainOf(`${upper(USES.nothing())} on the ${ITEMS[why.item].name}: ${because}.`);
};
/** What to do so that it works. Null where the reason says that already. */
function remedy(why: Why): string | null {
  switch (why.k) {
    case 'full': return `Take a patch off the ${ITEMS[why.item].name}, or point it at other gear`;
    case 'loop': return `Point its arrow into one of the places for patches on the ${ITEMS[why.item].name}`;
    case 'penalty': case 'useless': case 'lacks': return 'Point it at other gear';
    case 'touches': case 'another': case 'pointed': case 'dark': case 'calm': case 'twice': return `Move it away from the ${why.k === 'twice' ? 'other one' : ITEMS[why.item].name}`;
    // Which element patch has to go stands in the reason itself.
    case 'has': return why.takenBy ? null : 'Put it beside something else';
    default: return null;
  }
}
/** Plain words, for a title or a label that no HTML fits in. */
export const plainOf = (html: string) => html.replace(/<[^>]*>/g, '');
