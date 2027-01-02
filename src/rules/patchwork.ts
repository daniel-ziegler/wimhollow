// The patchwork board: how its pieces look, where they may lie, and what they do for each other. It is a page of the bag in worlds with gear.
// Nothing here changes anything, so the browser and the server always agree. features/patchwork.ts keeps everyone's board, and features/build.ts
// turns what lies on it into numbers for the fight.
import { IDEAS, cherryOn, mirrorOn, mirrored, pinwheelOn } from './patch-ideas';
import { ringsBy, RINGS } from './ringing';
import { STRONG, strongIn } from './strong-edge';
import { VERBS } from './element-verbs';
import { imbued as imbuedBy, STRENGTHENED, type Bend } from './elementals';
import { COSTS, SPIRIT } from './spirit';
import { rightWait } from './clicks';
import { CLOTH, LIKED, LIKES, PLACES, type Like, type PlacesOn } from './patch-places';
import { SPOTS, spotsIn, type SpotsOn } from './patch-spots';
import { TOUCH, WISP, type Gifts } from './patch-touch';
import { energyIn, isItemId, itemInfo, takesBoth, wearOf, WEAR_SLOTS, type ItemId, type Items, type WearSlot, type Worn } from './items';

/** The field is this many squares wide and tall. */
export const FIELD = 7;
/** Ways, clockwise: right, down, left, up. */
export const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
export type Cell = readonly [x: number, y: number];
/** An arrow: from which of the piece's squares, and which way, before the piece is turned. */
export type Arrow = readonly [cell: number, way: number];
/** What a charm changes. 0.2 is 20% more. */
export interface Change { /** Multiplies everything good that the piece does, see EFFICACY in features/build.ts. */ efficacy?: number; stronger?: number; quicker?: number; bigger?: number; grudge?: number; twice?: true; mends?: true;
  /** Only for a main hand, see features/keen.ts: the part of its damage that it steals as life, its chance of a critical hit, and how much more it does to enemies who are almost beaten. */ steals?: number; crits?: number; finishes?: number;
  /** Also only for a main hand, see features/finale.ts: so many more blows at the end of its combo. grander: 1 for each of them, and more with Efficacy. */ finales?: number; grander?: number;
  /** The same, see features/ways.ts. opens: the first hit out of a dash is the last one of the combo. mirrors: a ghost beside them does this part of each blow again. giant: how much bigger the weapon itself is. */ opens?: true; mirrors?: number; giant?: number;
  /** What a patch does with spirit energy, see features/energy.ts. For a pendant, holds: how much more it holds, and drums: Shift does more, 1 is as usual. For boots, drinks: energy for a dash through an enemy. bleeds: patches take health for the energy that is missing. For a main hand, brims: how much stronger it is while there is plenty. */ holds?: number; drums?: number; drinks?: number; brims?: number; bleeds?: true;
  /** See features/tough.ts. For a main hand, plates: each Finisher that hits brings a plate, which takes this part off one hit. For boots, dares: armor for a while after a dash through enemies, who then go for whoever it was. */ plates?: number; dares?: number; /** On trial, for a main hand: what a Candle and a Star Lantern counted, see features/area-patches.ts. */ flames?: number; halos?: number;
  /** hastens: this part less cooldown for the gear itself, which is the dash, the right click or Shift, and never a left click. ticks: each Finisher takes TICK.sooner off the dash and the right click, 1 is as usual. */ hastens?: number; ticks?: number;
  /** The Simmering Pot, see features/simmer.ts: what the gear does comes bit by bit over 2 seconds, and is this much more in total. */ simmers?: number;
  /** How much harder enemies hit whoever wears it. It is a price, so Efficacy leaves it as it is. */ pricks?: number }
/** What a charm sees around it. empty: free pockets beside it. charms: how many others touch it. */
export interface Around { empty: number; charms: number; /** How many of each tag are active, see TAGS. */ tags?: Readonly<Record<Tag, number>>; /** How many of what it counts are in its area, see `counts`. */ seen?: number; /** It is turned over. */ over?: boolean }
/** Every element. What a thing has of them is in one place only: `elements` of its Core or Link here, and of its SlotBuild in features/build.ts. */
export const ELEMENT_IDS = ['fire', 'lightning', 'life', 'wind', 'shadow', 'radiance'] as const;
export type Element = (typeof ELEMENT_IDS)[number];
/** A weapon, a pair of boots or a patch takes `each` elements. The Silver Staff takes more, see `takes`. What it has by itself counts too. Of too many, the strongest stays, and of equal ones the one that was laid first.
 * An element has a level on each thing: 1 for its own, 1 for each lesser patch and 2 for a greater one, up to `most`. For patches and boots the level is how many stacks each hit puts on, and patches do `stronger` more damage for each level after the first.
 * weapon: the same for a main hand. At level 1 only its Finisher has the element, and puts on two, because it comes once in a combo. From level 2 on every hit does. hotter: how much stronger the element itself gets on a main hand for each level after the first, or a greater Fire Patch would bring little: a few hits fill an enemy with Burn either way. */
export const ELEMENTS = { each: 1, most: 3, stronger: 0.25, weapon: [2, 1, 2], hotter: 0.5 } as const;
/** How much stronger what a patch does is with an element of this level. */
export const levelPower = (level = 1): number => 1 + ELEMENTS.stronger * (level - 1);
/** How many elements this takes. */
export const takesOf = (item: ItemId): number => PIECES[item]?.takes ?? ELEMENTS.each;
/** What a piece belongs to. For now these are the elements, and any other word can join them. */
export const TAG_IDS = ELEMENT_IDS;
export type Tag = (typeof TAG_IDS)[number];
/** What a patch is, besides its elements. This brings nothing by itself: other patches count these, or help them. KINDS says which patch is what. */
export const KIND_IDS = ['bug', 'plant', 'bird'] as const;
export type Kind = (typeof KIND_IDS)[number];
/** Which squares a patch reaches. diamond: up to `size` steps, not diagonally. outline: only those exactly `size` steps away. circle: all within `size` as the crow flies, so 1.5 is the 8 around it.
 * line: straight on from its last square to the edge of the field. way: for a line, before the patch is turned. */
export interface Zone { shape: 'diamond' | 'outline' | 'circle' | 'line'; size: number; way?: number }
/** With so many of one tag, everyone gets its bonuses, see BONUS. They add to each other. */
export const TAG_STEPS = [4, 8] as const;
/** How the bonuses are in numbers. 4 bring so much more room for the element's stacks, as a part of what there can be anyway, and one plain thing: Speed for Lightning, Life Steal for Life, and stronger stacks (`first`) for the others. 8 bring one big thing for each, in features/tags.ts or as a Bend in elementals.ts. Distances in tiles, times in milliseconds. */
export const BONUS = {
  stacks: 0.6, first: 0.25,
  fire: { bursts: { damage: 8, reach: 2.2 }, erupts: { part: 0.25, reach: 2 } },
  lightning: { quicker: 0.1, storm: { every: 900, damage: 9, reach: 6 } },
  /** What these change about their element's stacks. */
  wind: { more: 1 }, shadow: { more: 0.75 }, radiance: { more: 0.75 },
  life: { steals: 0.05, garden: { every: 1000, heals: 2, damage: 6, reach: 3.5 } },
} as const;
/** How many of one tag a board has. from: the pieces that count, by their places in board.pieces. much: how many times as strong its bonuses are, from the Efficacy of the patches that count: the average of all that count. */
export interface Tagged { count: number; from: readonly number[]; much: number }

/** What a patch adds to everything that the weapon or a patch of a chain heals or hits, see features/healed-more.ts and features/jumps.ts. jumps: this part of it goes on to the nearest other. candle: how much less damage whoever is healed takes for a while. plates: what part of one hit a plate takes off for them. */
export interface Tends { readonly jumps?: number; readonly candle?: number; readonly plates?: number }
/** Patches of a chain that heal or hit by themselves, and what `Gifts` and `tends` call them. */
export const TENDED = { healing_patch: 'wisp', firecracker: 'pod', spirit_bolt: 'bolt' } as const satisfies { readonly [I in ItemId]?: string };
export type Tended = 'weapon' | (typeof TENDED)[keyof typeof TENDED];
export interface PieceInfo {
  /** Its squares, before it is turned. */
  cells: readonly Cell[];
  arrows: readonly Arrow[];
  /** Lies on the field itself and never in a pocket. */
  free?: true;
  /** For what people wear: how many arrows can work on it. */
  links?: number;
  /** What it does for whatever its arrow touches. */
  change?: (around: Around) => Change;
  /** More health while it is on the board. */
  health?: number;
  /** So much more health for each active one of this tag, or without a tag for each that it counts. */
  grows?: { health: number };
  /** It gets something from each of these in its area. `change` finds how many there are in `seen`. */
  counts?: { zone: Zone; of: Tag | Kind };
  /** Does nothing while it touches another of the same. For patches that would be too strong side by side. */
  loner?: true;
  /** The Burdock: so much armor for each enemy close by, see features/tough.ts. */
  clings?: number;
  /** On trial: it points at one piece of gear, which its `gifts` make stronger. Everything that touches its other sides gets weaker, and each of those makes it so much faster in front. gear: what a piece of gear loses. patch: how much is left of a patch. */
  points?: { quicker: number; each: number; gear: number; patch: number };
  /** On trial: what it does for each kind of gear that it touches, see patch-touch.ts. */
  gifts?: Gifts;
  /** On trial: patches that touch it stop working. */
  chokes?: true;
  /** The Bluebell: whoever wears it takes this part less damage. */
  guards?: number;
  
  /** What it can't do without, and it stops working otherwise. light: nothing lies directly above any of its squares, however it is turned. wind: no patch lies in the line of its area. */
  needs?: 'light' | 'wind';
  /** The Sunflower: a lesser element patch that touches it does as much as a greater one. */
  raises?: true;
  /** The Fairy Ring: what its area gives counts once for each different element there. */
  mixes?: true;
  /** So much less Efficacy for whatever lies at its back, gear or a patch. */
  shades?: number;
  /** Can be turned over, and then does the opposite: less grudge instead of more, or a smaller pool that fills faster. */
  over?: true;
  /** Connectors for spirit energy: it goes on through them, as through the patches of a chain. They do nothing else. */
  conducts?: true;
  charm?: true;
  copies?: true;
  /** The element that it is for. An element patch has no arrow: everything it touches gets the element, or more of it, also through beads. `greater` counts twice, and goes on through connected patches, where it counts once. On an older pendant: whatever its arrows point at gets it. */
  turns?: Element; greater?: true;
  /** For something special: how many elements it takes by itself, where that isn't ELEMENTS.each. */
  takes?: number;
  /** What the elements on it do is this part stronger. */
  imbues?: number;
  /** So many more patches can work on the weapon or boots at its arrow. It uses up none of that room itself. A pendant has only four sides, so one of these beside it would take away the place that it makes room for. */
  rooms?: number;
  /** Changes what the elements of whoever has it on their board do, wherever it lies. */
  bends?: Bend;
  /** Passes on whatever points at it. way: only what comes this way, seen as it lies unturned. */
  passes?: { way: number };
  /** The Buckle. */
  joins?: true;
  /** How many of it one board takes, where that isn't the usual number. 1 is what players know as Unique. */
  most?: number;
  /** For patches that lie between two pieces, or do something for everything near them. */
  sewn?: Sewn;
  /** For patches that set each other off, see features/chains.ts. */
  chain?: ChainPart;
}
/** pull: the piece in front gains `change`, and the piece behind pays. free: what the front gains with nothing behind. Null for nothing.
 * moment: whenever the piece behind does its thing, the one in front gets something once.
 * hurries: the Daisy Chain. Whenever the patch behind does something, whatever is in front is ready sooner, see Daisy.
 * push: the piece in front gains it, and whatever lies on its left, seen along its arrow, is hurt: gear pays, and a patch stops working.
 * spread: health, less `near` for each other heart within reach.
 * area: what it does for everything there that `to` names. Only Efficacy does something for patches. once: another of the same adds nothing where this one reaches. smothers: patches that touch it stop working. */
export type Sewn = { pull: Change; free: Change | null } | { hurries: true } | { moment: 'stronger' | 'sooner' | 'mends' } | { push: Change } | { spread: number; near: number; least: number } | { area: Zone; to: 'gear' | 'patch' | 'all' | Kind; change: Change; once?: true; smothers?: true };
/** starts: what in a fight begins a chain with it, which is every CHAIN.hits hits of a main hand, an enemy defeated, or getting hurt.
 * does: what it does once something sets it off, which is another patch that points at it, or gear at its back when it is used. Then it sets off whatever its own arrows point at.
 * uses: the gear in front, for free. Then whatever has that gear at its back goes on. passes: only passes it on. grows: and makes the rest stronger. stores: only every CHAIN.jar times, but much stronger. bursts, echoes: harm of its own. casts: a spell. */
export interface ChainPart { starts?: 'hits' | 'kills' | 'hurt' | /** A Turtle's plate breaks, on trial (tank-trial.ts). */ 'breaks' | /** A critical hit, on trial there too. */ 'crits'; does?: 'uses' | 'bursts' | 'passes' | 'grows' | 'stores' | 'echoes' | 'casts'; /** The spell of whatever casts one, see features/casts.ts. */ spell?: Spell }
/** What patches throw or heal by themselves. */
export type Spell = 'spirit' | 'fireball' | 'bolt' | 'heals' | 'knives' | 'whirlwind' | 'claw' | 'sunbeam';
/** One patch of a chain on a board. next: which patches it sets off, by their places in board.pieces. fronts: the gear that it uses. */
export interface Link extends ChainPart { /** On trial: it goes off two times, see patch-ideas.ts. */ twice?: true; from: number; item: ItemId; much: number; back: WearSlot | null; fronts: readonly WearSlot[]; next: readonly number[]; /** From element patches. */ elements: readonly Element[]; /** The level of its element, where that isn't 1, see ELEMENTS. */ might?: number }
/** Milliseconds and tiles. step: from one patch to the next. What a chain costs is all that limits it, see COSTS in spirit.ts. grows, stored: the Efficacy that the rest of a chain gets from a Snowball and a full Jam Jar, and `most` is all it can pick up on its way. */
export const CHAIN = {
  step: 130, sees: 9, hits: 4 as number, /** After every so many hits it waits at least this long, in milliseconds, before it counts again. 0: not at all. */ apart: 0 as number, jar: 3, grows: 1, stored: 2, most: 3,
  burst: { damage: 16, reach: 2.6 }, echo: { part: 0.25, lasts: 3000 },
};
/** How many steps most areas reach. */
export const REACH = 2;
/** All that touches a patch. */
const TOUCHING: Zone = { shape: 'diamond', size: 1 };
/** Bonuses of one kind add up, and what goes over +100% counts half. Nothing gets more than twice as fast. What shortens a cooldown multiplies instead, so each takes its part off what the others left, and Speed is one of them. Together they never leave less than `shortest` of it, nor less than `dash` milliseconds for a dash, or people would never stop dashing. */
export const SOFT = { from: 1, part: 0.5, quickest: 2, least: 0.25, shortest: 0.25, dash: 1000 } as const;
/** The shortest that a cooldown gets, whatever shortens it. alone: what it is without a board. */
export const shortestOf = (alone: number, slot: WearSlot) => Math.max(alone * SOFT.shortest, slot === 'boots' ? SOFT.dash : 0);
/** The cooldown of a right click or of Shift, with a board. */
export const waitWith = (alone: number, { quicker, cools = 0 }: { quicker: number; cools?: number }) => Math.max(alone * SOFT.shortest, (alone / quicker) * (1 - cools));
/** The Cuckoo Clock: so many milliseconds sooner for each Finisher that hits. Nothing that makes a cooldown shorter at a moment rests or stops at a least, because Tobias wants it to do what it says every time. So if a build goes on forever, these numbers get smaller. */
export const TICK = { sooner: 1000 } as const;
/** The Daisy Chain: so many milliseconds sooner each time. */
export const DAISY = { sooner: 1000 } as const;
/** Charms that do something at one moment and not all the time, so that a Daisy Chain can hear them. Whoever does it calls acted() in features/build.ts. Every patch of a chain and every patch between two pieces of gear counts too. */
export const ACTS: ReadonlySet<ItemId> = new Set<ItemId>(['lucky_penny', 'stag_beetle', 'spinning_top', 'grasshopper', 'cuckoo_clock', 'swallow', 'turtle', 'red_kerchief', 'kettle_drum']);
const soft = (n: number) => (n > 1 + SOFT.from ? 1 + SOFT.from + (n - 1 - SOFT.from) * SOFT.part : n), tidy = (n: number) => Math.round(n * 1000) / 1000;
/** What a patch with this much Efficacy changes. Its penalties stay as they are. */
export function scaled(change: Change, much: number): Change {
  if (much === 1) return change;
  const more = (n: number | undefined) => (n && n > 0 ? tidy(n * much) : n), { efficacy, stronger, quicker, bigger, grudge, steals, crits, finishes, grander, mirrors, holds, drums, drinks, brims, hastens, ticks, plates, dares, simmers } = change;
  return { ...change, ...(efficacy && { efficacy: more(efficacy)! }), ...(stronger && { stronger: more(stronger)! }), ...(quicker && { quicker: more(quicker)! }), ...(bigger && { bigger: more(bigger)! }), ...(grudge && { grudge: tidy(grudge * much) }), ...(steals && { steals: tidy(steals * much) }), ...(crits && { crits: tidy(crits * much) }), ...(finishes && { finishes: tidy(finishes * much) }), ...(mirrors && { mirrors: tidy(mirrors * much) }), ...(holds && { holds: more(holds)! }), ...(drums && { drums: tidy(drums * much) }), ...(drinks && { drinks: tidy(drinks * much) }), ...(plates && { plates: tidy(plates * much) }), ...(dares && { dares: tidy(dares * much) }), ...(brims && { brims: tidy(brims * much) }), ...(grander && { grander: tidy(grander * much) }), ...(hastens && { hastens: tidy(hastens * much) }), ...(ticks && { ticks: tidy(ticks * much) }), ...(simmers && { simmers: tidy(simmers * much) }) };
}
const R = 0, D = 1, L = 2, U = 3;
const one: readonly Cell[] = [[0, 0]], two: readonly Cell[] = [[0, 0], [1, 0]], three: readonly Cell[] = [[0, 0], [0, 1], [0, 2]], four: readonly Cell[] = [[0, 0], [1, 0], [0, 1], [1, 1]], both: readonly Cell[] = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 2]];
const wear = (cells: readonly Cell[], links: number, arrows: readonly Arrow[] = []): PieceInfo => ({ cells, arrows, links, free: true });
const charm = (cells: readonly Cell[], arrows: readonly Arrow[], change: PieceInfo['change'], more: Partial<PieceInfo> = {}): PieceInfo => ({ cells, arrows, change: change!, charm: true, ...more });
/** Hearts close together give less, by a quarter for each other one in reach. */
const heart = (health: number): PieceInfo => ({ cells: one, arrows: [], health, sewn: { spread: health, near: health / 4, least: 5 } });
/** One that only gives health. */
const plain = (health: number): PieceInfo => ({ cells: one, arrows: [], health });
/** One small patch for each element. */
/** A connector for spirit energy, in any shape. */
/** Connectors for spirit energy lie on the field like gear, so they take no pocket. */
const beads = (cells: readonly Cell[]): PieceInfo => ({ cells, arrows: [], conducts: true, free: true });
/** The element that a spell has by itself. */
const SPELL_OF: { readonly [S in Spell]?: Element } = { fireball: 'fire', bolt: 'lightning', whirlwind: 'wind', claw: 'shadow', sunbeam: 'radiance' };
const elemental = (turns: Element): PieceInfo => ({ cells: one, arrows: [], charm: true, turns });
const greater = (turns: Element): PieceInfo => ({ cells: two, arrows: [], charm: true, turns, greater: true, most: 1 });
/** Changes what elements do. It has no arrow. */
const bending = (bends: Bend, more: Partial<PieceInfo> = {}): PieceInfo => ({ cells: one, arrows: [], charm: true, bends, ...more });
/** A patch between two pieces of gear: its back lies at the left of its first square, and its front at the right of its last one. */
const between = (cells: readonly Cell[], sewn: Sewn, more: Partial<PieceInfo> = {}): PieceInfo => ({ cells, arrows: [[cells.length - 1, R]], charm: true, sewn, ...more });
const starter = (starts: ChainPart['starts']): PieceInfo => ({ cells: one, arrows: [[0, R]], charm: true, chain: { starts: starts! } });
const answer = (does: ChainPart['does'], cells: readonly Cell[] = one, arrows: readonly Arrow[] = [[cells.length - 1, R]]): PieceInfo => ({ cells, arrows, charm: true, chain: { does: does! } });
const caster = (spell: Spell): PieceInfo => ({ ...answer('casts'), chain: { does: 'casts', spell } });
const corner: readonly Cell[] = [[0, 0], [1, 0], [0, 1]], near: Zone = { shape: 'diamond', size: REACH };
/** Does something for whatever is in its area, without an arrow. */
const area = (cells: readonly Cell[], zone: Zone, to: 'gear' | 'patch' | 'all' | Kind, change: Change, { once, smothers, ...more }: { once?: true; smothers?: true } & Partial<PieceInfo> = {}): PieceInfo => ({ cells, arrows: [], charm: true, sewn: { area: zone, to, change, ...(once && { once }), ...(smothers && { smothers }) }, ...more });

/** Everything that can lie on the board. When a number changes here, change it in client/ui/tips.ts too. */
/** pricks: how much harder enemies hit whoever has a Bramble Thorn on, each one. */
export const THORN = { pricks: 0.07 };
export const PIECES: { readonly [I in ItemId]?: PieceInfo } = {
  // It takes as many squares as a main hand and an off-hand together, and as many arrows.
  greatsword: wear(both, 6), frostfang: wear(both, 6), nightglass_halberd: wear(both, 6), storm_staff: { ...wear(both, 6), takes: 2, imbues: 0.1 }, edelweiss_spear: wear(both, 6),
  thorn_sword: wear(three, 3), moonsliver: wear(three, 3), ramhorn_bow: wear(three, 3), emberwood_crossbow: wear(three, 4), emberwood_greatbow: wear(three, 4), cloud_staff: wear(three, 3), moonwood_lantern: wear(three, 4), bloom_staff: wear(three, 3), harvest_sickle: wear([[0, 0], [1, 0], [0, 1]], 3), acorn_maul: wear(four, 4), bellringer: wear(four, 4),
  nightglass_daggers: wear(three, 4),
  acorn_shield: wear(two, 3), silver_shield: wear(four, 4), nightglass_shield: wear(four, 4), silver_knives: wear(two, 3), willow_bow: wear(three, 3),
  // No patch works on a quiver, and none takes it for a piece behind that could pay, because it does nothing by itself.
  wooden_quiver: wear(two, 0),
  leather_boots: wear(two, 2), clover_boots: wear(two, 2), ember_clogs: wear(two, 2),
  fire_pendant: { ...wear(one, 3, [[0, R]]), turns: 'fire' }, lightning_pendant: { ...wear(one, 3, [[0, R], [0, L]]), turns: 'lightning' }, life_pendant: { ...wear(one, 3, [[0, R], [0, U]]), turns: 'life' },
  yellow_pendant: { ...wear(one, 3), takes: 1 }, blue_pendant: { ...wear(one, 3), takes: 1 }, white_pendant: { ...wear(one, 3), takes: 1 },
  fire_patch: elemental('fire'), lightning_patch: elemental('lightning'), life_patch: elemental('life'), wind_patch: elemental('wind'), shadow_patch: elemental('shadow'), radiance_patch: elemental('radiance'),
  greater_fire: greater('fire'), greater_lightning: greater('lightning'), greater_life: greater('life'), greater_wind: greater('wind'), greater_shadow: greater('shadow'), greater_radiance: greater('radiance'),
  clothespin: { cells: one, arrows: [[0, R]], charm: true, rooms: 1 },
  honey_drop: bending({ on: 'life', plus: { 'heals.friends': 1 } }), night_owl: bending({ on: 'shadow', more: { 'marks.each': 0.5 } }), tinderbox: bending({ on: 'fire', adds: { flares: { part: 0.5 } } }),

  buckle: { cells: one, arrows: [[0, L], [0, R]], joins: true, free: true, most: 1 },
  // One square, so that a patch and the Twig together take no more room than two of that patch would. It once took four, for the worth of one.
  forked_twig: { cells: one, arrows: [[0, L], [0, R]], passes: { way: U } },
  raindrop: { cells: one, arrows: [[0, R]], copies: true },

  bramble_thorn: charm(one, [[0, R]], () => ({ stronger: 0.35, pricks: THORN.pricks })),
  quick_feather: between(one, { pull: { quicker: 0.35 }, free: { quicker: 0.12 } }),
  puffcap: charm(two, [[0, D], [1, R]], () => ({ bigger: 0.45 })),
  twin_cherry: between(two, { pull: { twice: true }, free: null }),
  grumpy_stone: charm(two, [[0, L]], () => ({ stronger: 0.7, quicker: -0.2 })),
  magpie_nest: charm([[0, 0], [1, 0], [0, 1], [1, 1]], [[3, R]], ({ charms }) => ({ stronger: 0.07 * charms, bigger: 0.07 * charms })),
  ladybird: charm(one, [[0, R], [0, L]], () => ({ stronger: 0.15 })),
  shy_snail: charm(one, [[0, R]], ({ empty }) => ({ stronger: 0.1 * empty })),
  queen_bee: between(one, { moment: 'sooner' }),
  firefly: between(one, { moment: 'stronger' }),
  balm_leaf: between(one, { moment: 'mends' }),
  daisy_chain: between(one, { hurries: true }),
  beehive: area(corner, near, 'bug', { efficacy: 1 }, { once: true }),
  mosquito: charm(one, [[0, R]], () => ({ steals: 0.1 })),
  stag_beetle: charm(one, [[0, R]], () => ({ finishes: 0.4 })),
  lucky_penny: charm(one, [[0, R]], () => ({ crits: 0.15 })),
  spinning_top: charm(two, [[1, R]], () => ({ finales: 1, grander: 1 })),
  hourglass: charm(one, [[0, R]], () => ({ hastens: 0.25 })),
  cuckoo_clock: charm(two, [[1, R]], () => ({ ticks: 1 }), { most: 1 }),
  grasshopper: charm(one, [[0, R]], () => ({ opens: true })),
  hand_mirror: charm(two, [[1, R]], () => ({ mirrors: 0.35 })),
  simmering_pot: charm(one, [[0, R]], () => ({ simmers: 0.25 }), { most: 1 }),
  prize_pumpkin: charm(four, [[1, R]], () => ({ giant: 0.45, bigger: 0.5, stronger: 0.8, quicker: -0.35 })),
  woodpecker: starter('hits'), crow_feather: starter('kills'), hedgehog: starter('hurt'),
  slingshot: answer('uses'), firecracker: answer('bursts'), snowball: answer('grows'), echo_shell: answer('echoes'), jam_jar: answer('stores', two),
  spirit_bolt: caster('spirit'), fireball_patch: caster('fireball'), bolt_patch: caster('bolt'), healing_patch: caster('heals'), knife_patch: caster('knives'),
  whirlwind_patch: caster('whirlwind'), claw_patch: caster('claw'), sunbeam_patch: caster('sunbeam'),
  // Tall, with an arrow at its top, at its bottom and at both squares of its front.
  domino: answer('passes', [[0, 0], [0, 1]], [[0, U], [0, R], [1, R], [1, D]]),
  hot_coal: area(corner, near, 'gear', { stronger: 0.3 }, { smothers: true }),
  sun_button: charm(one, [[0, R]], () => ({ efficacy: 0.25 }), { shades: 0.25 }),
  // Four pockets with two lesser patches, as much as two greater ones, of which only one of each element fits.
  sunflower: { cells: two, arrows: [], charm: true, raises: true, needs: 'light' },
  // Each of these has an area of another shape. The Frog looks past the gear it helps, so a bug on the other side can help that too.
  frog: charm(one, [[0, R]], ({ seen = 0 }) => ({ stronger: 0.15 * seen }), { counts: { zone: { shape: 'line', size: FIELD, way: R }, of: 'bug' } }),
  pinwheel: area(one, { shape: 'line', size: FIELD, way: R }, 'gear', { quicker: 0.15 }, { needs: 'wind', loner: true }),
  fairy_ring: { ...area(one, { shape: 'outline', size: REACH }, 'all', { efficacy: 0.08 }, { most: 1 }), mixes: true },
  garden_gnome: charm(one, [], undefined, { grows: { health: 10 }, counts: { zone: { shape: 'circle', size: 1.5 }, of: 'plant' } }),
  bird_bath: charm(one, [[0, R]], ({ seen = 0 }) => ({ quicker: 0.1 * seen }), { counts: { zone: near, of: 'bird' } }),
  acorn_rattle: charm(one, [[0, R]], () => ({ grudge: 0.4 }), { over: true }),
  // What to do with spirit energy, see features/energy.ts. The barrel has two sides, and each gives something up.
  rain_barrel: charm(two, [[1, R]], ({ over }) => (over ? { holds: -0.35, quicker: 0.6 } : { holds: 1, quicker: -0.1 }), { over: true }),
  swallow: charm(one, [[0, R]], () => ({ drinks: 25 })),
  full_moon: charm(one, [[0, R]], () => ({ brims: 0.4 })),
  blood_thistle: charm(one, [[0, R]], () => ({ bleeds: true })),
  kettle_drum: charm(two, [[1, R]], () => ({ drums: 1 }), { most: 1 }),
  bluebell: charm(one, [], undefined, { guards: 0.1 }),
  // One for each element. All count what is near them, as the Frog and the Bird Bath do, so that it matters where the patches of an element lie.
  candle: charm(one, [[0, R]], ({ seen = 0 }) => ({ stronger: 0.12 * seen }), { most: 1, counts: { zone: near, of: 'fire' } }),
  storm_kite: charm(two, [[1, R]], ({ seen = 0 }) => ({ quicker: 0.1 * seen }), { most: 1, counts: { zone: near, of: 'lightning' } }),
  wind_chime: charm(one, [[0, R]], ({ seen = 0 }) => ({ bigger: 0.12 * seen }), { most: 1, counts: { zone: near, of: 'wind' } }),
  black_cat: charm(one, [[0, R]], ({ seen = 0 }) => ({ crits: 0.1 * seen }), { most: 1, counts: { zone: near, of: 'shadow' } }),
  // Only for gear. For a patch it would have to count tags before anybody knows which patches work.
  star_lantern: charm(one, [[0, R]], ({ seen = 0 }) => ({ efficacy: 0.1 * seen }), { most: 1, counts: { zone: near, of: 'radiance' } }),
  seedling: charm(one, [], undefined, { grows: { health: 8 }, counts: { zone: near, of: 'life' }, most: 1 }),
  glass_bead: beads(one), bead_string: beads([[0, 0], [1, 0], [2, 0]]), bead_corner: beads([[0, 0], [1, 0], [1, 1]]),
  // Three ways to be a tank by what one does, see features/tough.ts. Each is worth about as much as a heart in the same pocket, and only one of each fits on a board, so that nobody becomes unbeatable with them.
  turtle: charm(one, [[0, R]], () => ({ plates: 0.35 }), { most: 1 }),
  burdock: charm(one, [], undefined, { clings: 8, most: 1 }),
  red_kerchief: charm(one, [[0, R]], () => ({ dares: 40 }), { most: 1 }),
  cloth_heart: heart(28), quilted_heart: heart(44), gem_heart: heart(64),
  // On trial (LAB_ONLY in items.ts). What they really do is in new-board.ts.
  clover_heart: plain(20), firefly_heart: plain(25), dove_heart: plain(25), heavy_heart: plain(65), thorn_heart: plain(55), raven_heart: plain(20), siphon: plain(0),
};
/** Which tags a piece has. Weapons and boots have none by themselves: they get those of the pendant and the element patches that are attached to them. */
export const TAGS: { readonly [I in ItemId]?: readonly Tag[] } = {
  fire_pendant: ['fire'], lightning_pendant: ['lightning'], life_pendant: ['life'],
  fire_patch: ['fire'], lightning_patch: ['lightning'], life_patch: ['life'], wind_patch: ['wind'], shadow_patch: ['shadow'], radiance_patch: ['radiance'],
  greater_fire: ['fire'], greater_lightning: ['lightning'], greater_life: ['life'], greater_wind: ['wind'], greater_shadow: ['shadow'], greater_radiance: ['radiance'],
  fireball_patch: ['fire'], bolt_patch: ['lightning'], healing_patch: ['life'], whirlwind_patch: ['wind'], claw_patch: ['shadow'], sunbeam_patch: ['radiance'],
  candle: ['fire'], hot_coal: ['fire'], sun_button: ['radiance'], bramble_thorn: ['life'], firefly: ['lightning'],
  storm_kite: ['lightning'], quick_feather: ['lightning'], woodpecker: ['lightning'], slingshot: ['lightning'],
  seedling: ['life'], balm_leaf: ['life'], mosquito: ['life'], queen_bee: ['life'], bluebell: ['life'], sunflower: ['life', 'radiance'], cloth_heart: ['life'], quilted_heart: ['life'], gem_heart: ['life'],
  pinwheel: ['wind'], bird_bath: ['wind'], fairy_ring: ['radiance'], garden_gnome: ['life'],
  wind_chime: ['wind'], swallow: ['wind'], black_cat: ['shadow'], night_owl: ['shadow'], crow_feather: ['shadow'], full_moon: ['shadow'], star_lantern: ['radiance'], honey_drop: ['life'], tinderbox: ['fire'],
};
/** What each patch is, at most one of these. */
export const KINDS: { readonly [I in ItemId]?: Kind } = {
  ladybird: 'bug', shy_snail: 'bug', queen_bee: 'bug', firefly: 'bug', mosquito: 'bug', stag_beetle: 'bug', grasshopper: 'bug',
  bramble_thorn: 'plant', puffcap: 'plant', twin_cherry: 'plant', balm_leaf: 'plant', daisy_chain: 'plant', bluebell: 'plant', burdock: 'plant', seedling: 'plant', sunflower: 'plant', forked_twig: 'plant', prize_pumpkin: 'plant', blood_thistle: 'plant',
  quick_feather: 'bird', magpie_nest: 'bird', woodpecker: 'bird', crow_feather: 'bird', night_owl: 'bird', swallow: 'bird', cuckoo_clock: 'bird',
};
/** The bonuses that this many bring: 0, 4 or 8. */
export const stepOf = (count: number): 0 | (typeof TAG_STEPS)[number] => TAG_STEPS.findLast(s => count >= s) ?? 0;
/** How many arrows can work on something that people wear. The largest weapons took as many as a main hand and an off-hand together. The newer gear has no off-hand, so there they take as many as the other big ones. */
/** The endgame weapon for both hands has as much room as the silver ones have once they are of rose quartz. */
const most = (item: ItemId) => (item === 'nightglass_halberd' ? 5 : 4);
export const linksOf = (item: ItemId): number => { const spots = spotsIn(item); if (spots) return spots.length; const links = PIECES[item]?.links ?? 0; return SPIRIT.on ? Math.min(links, most(item)) : links; };
/** How many patches can work on it by itself, without what makes room for more on the board. */
export const roomIn = (item: ItemId, rose: boolean): number => { const spots = spotsIn(item, rose); if (spots) return spots.length; const links = linksOf(item); return rose ? Math.max(links, Math.min(links + ROSE.rooms, ROSE.most)) : links; };
/** A weapon of rose quartz: so many more patches work on it, and this many at most, also with what makes room for more. */
export const ROSE = { rooms: 1, most: 5 };
export const pieceOf = (item: ItemId): PieceInfo | null => PIECES[item] ?? null;
/** As many as people have. Only one Buckle works, though. */
export const mostOf = (item: ItemId) => PIECES[item]?.most ?? (item === 'cloth_heart' && PLACES.on === 'likes' ? CLOTH.most : Infinity);
/** What the piece behind a patch pays: a main hand this much of its strength, and anything else waits this many times as long. */
export const PRICE = { stronger: -0.25, wait: 1.5 } as const;
/** How many pockets it takes. */
export const roomOf = (item: ItemId) => { const piece = PIECES[item]; return !piece || piece.free ? 0 : piece.cells.length; };
export const wornIn = (item: ItemId): WearSlot | null => wearOf(item) ?? null;

export interface Spot { x: number; y: number; /** Quarter turns, clockwise. */ turn: number }
export interface Placed extends Spot { item: ItemId; /** Turned over. */ over?: true; /** A weapon of rose quartz, which has room for one more patch. The server decides it (features/rose.ts). */ rose?: true }
/** spaces: the pockets, all of which always lie on the board (withAllPockets). All are single ones, also the first two, which are only there from the start. */
export interface Board { spaces: Cell[]; pieces: Placed[] }
/** Two from the start, and one for each level after the first. */
export const MOST_POCKETS = 17;
/** Everyone's first two pockets lie there from the start. They touch the main hand, the off-hand and the boots in their HOMES, so the first patch in one works at once. With spirit energy a pendant takes the place of the off-hand, because patches have to touch it. */
export const NEW_BOARD: Board = { spaces: [[3, 2], [4, 2]], pieces: [] };
/** Where something goes when it is put on by itself. */
const HOMES: Record<WearSlot, Spot> = { weapon: { x: 2, y: 1, turn: 0 }, offhand: { x: 3, y: 1, turn: 0 }, pendant: { x: 1, y: 2, turn: 0 }, boots: { x: 5, y: 2, turn: 0 } };

export const keyOf = (x: number, y: number) => y * FIELD + x;
export const inField = ([x, y]: Cell) => x >= 0 && y >= 0 && x < FIELD && y < FIELD;
function turned(cells: readonly Cell[], turn: number): readonly Cell[] {
  let ways = shapes.get(cells);
  if (!ways) shapes.set(cells, ways = []);
  return ways[turn] ??= turnedOnce(cells, turn);
}
/** Every shape in each turn, because dragging a patch asks for them thousands of times. */
const shapes = new WeakMap<readonly Cell[], (readonly Cell[])[]>();
function turnedOnce(cells: readonly Cell[], turn: number): Cell[] {
  let now = [...cells];
  for (let i = 0; i < turn; i++) now = now.map(([x, y]) => [-y, x] as const);
  const left = Math.min(...now.map(c => c[0])), top = Math.min(...now.map(c => c[1]));
  return now.map(([x, y]) => [x - left, y - top] as const);
}
/** The squares that these cover, in the order of `cells`. */
export const coveredBy = (cells: readonly Cell[], { x, y, turn }: Spot): Cell[] => turned(cells, turn).map(c => [c[0] + x, c[1] + y] as const);
export const cellsOf = (placed: Placed): Cell[] => coveredBy(PIECES[placed.item]!.cells, placed);
/** A way into a piece, from the square beside it. */
export const edgeOf = (x: number, y: number, way: number) => keyOf(x, y) * 4 + way;
/** A spot of a piece on the board: which square of it, which way out, and the edge that an arrow has to cross there. */
export interface SpotAt { x: number; y: number; way: number; edge: number }
/** The spots of a piece where it lies, or null if it has none and patches connect anywhere, see patch-spots.ts. Those at the edge of the field are there too, with -1. */
export function spotsAt(placed: Placed): SpotAt[] | null {
  const spots = spotsIn(placed.item, !!placed.rose), cells = spots && cellsOf(placed);
  return spots && spots.map(([cell, out]) => { const [x, y] = cells![cell]!, way = (out + placed.turn) % 4, [dx, dy] = WAYS[way]!; return { x, y, way, edge: inField([x + dx, y + dy]) ? edgeOf(x + dx, y + dy, (way + 2) % 4) : -1 }; });
}
/** The strong place of a piece of gear where it lies, on trial, see strong-edge.ts. */
export function strongAt(placed: Placed): SpotAt | null {
  const spot = strongIn(placed.item);
  if (!spot) return null;
  const [x, y] = cellsOf(placed)[spot[0]]!, way = (spot[1] + placed.turn) % 4, [dx, dy] = WAYS[way]!;
  return { x, y, way, edge: inField([x + dx, y + dy]) ? edgeOf(x + dx, y + dy, (way + 2) % 4) : -1 };
}
/** The squares that a patch reaches from where it lies, without its own. */
export function squaresOf(placed: Placed, { shape, size, way = 0 }: Zone): Cell[] {
  const own = cellsOf(placed), out: Cell[] = [];
  if (shape === 'line') {
    const [x, y] = own.at(-1)!, [dx, dy] = WAYS[(way + placed.turn) % 4]!;
    for (let i = 1; i <= size; i++) { const c: Cell = [x + dx * i, y + dy * i]; if (inField(c)) out.push(c); }
    return out;
  }
  for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) {
    const far = Math.min(...own.map(c => (shape === 'circle' ? Math.hypot(c[0] - x, c[1] - y) : Math.abs(c[0] - x) + Math.abs(c[1] - y))));
    if (shape === 'outline' ? far === size : far > 0 && far <= size) out.push([x, y]);
  }
  return out;
}
/** The squares around a piece within so many steps, which is a diamond around a single square. */
export const within = (placed: Placed, steps: number = REACH): Cell[] => squaresOf(placed, { shape: 'diamond', size: steps });
/** The area of a patch, whether it gives something there or counts what is in it. */
export const zoneOf = (item: ItemId): Zone | null => { const { counts, sewn, raises } = PIECES[item] ?? {}; return counts?.zone ?? (raises ? TOUCHING : null) ?? (sewn && 'area' in sewn ? sewn.area : null); };
/** The squares above a piece that have to stay empty, if it needs light. */
export const lightOf = (placed: Placed): Cell[] => { const own = cellsOf(placed), has = new Set(own.map(c => keyOf(...c))); return PIECES[placed.item]?.needs === 'light' ? own.map(([x, y]): Cell => [x, y - 1]).filter(c => inField(c) && !has.has(keyOf(...c))) : []; };
/** Every pocket on the field. */
export const pocketsIn = (board: Board): Set<number> => new Set(board.spaces.map(c => keyOf(...c)));

/** What the pockets and pieces of a board cover. Remembered, because looking for room asks this for every square and turn. Whoever still puts a board together only adds to it, so counting is enough to notice. */
function lieOf(board: Board): { pockets: ReadonlySet<number>; taken: ReadonlySet<number> } {
  const known = lies.get(board);
  if (known && known.pieces === board.pieces.length && known.spaces === board.spaces.length) return known;
  const now = { pieces: board.pieces.length, spaces: board.spaces.length, pockets: pocketsIn(board), taken: new Set(board.pieces.flatMap(cellsOf).map(c => keyOf(...c))) };
  lies.set(board, now);
  return now;
}
const lies = new WeakMap<Board, { pieces: number; spaces: number; pockets: ReadonlySet<number>; taken: ReadonlySet<number> }>();
/** Whether a piece may lie there. The board must not have it anywhere else. */
export function fits(board: Board, placed: Placed): boolean {
  const cells = cellsOf(placed), { pockets, taken } = lieOf(board), { free } = PIECES[placed.item]!;
  return cells.every(c => inField(c) && !taken.has(keyOf(...c)) && pockets.has(keyOf(...c)) !== !!free);
}
/** Whether pockets may lie on these squares: not on others, and not under what people wear. */
export function pocketsFit(board: Board, cells: readonly Cell[], others: ReadonlySet<number>): boolean {
  const under = new Set(board.pieces.filter(p => PIECES[p.item]!.free).flatMap(cellsOf).map(c => keyOf(...c)));
  return cells.every(c => inField(c) && !others.has(keyOf(...c)) && !under.has(keyOf(...c)));
}
/** The free spot closest to this one, in any turn, but as it is if that works. */
export function nearest(board: Board, placed: Placed): Placed | null {
  let best: Placed | null = null, least = Infinity;
  for (let turn = 0; turn < 4; turn++) for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) {
    const far = Math.hypot(x - placed.x, y - placed.y) + (turn === placed.turn ? 0 : 0.5), there = { ...placed, x, y, turn };
    if (far < least && fits(board, there)) { best = there; least = far; }
  }
  return best;
}

/**
 * The board as it can be: only what the person has, everything they wear, no more pockets than they earned, and nothing on top of anything else.
 * What doesn't fit goes back in the bag.
 */
export function settle(board: Board, bag: Readonly<Items>, worn: Worn, pockets: number): Board {
  const now: Board = { spaces: [], pieces: [] };
  const wears = board.pieces.filter(p => wornIn(p.item));
  const lay = (placed: Placed) => { if (fits(now, placed)) now.pieces.push(placed); };
  // What people wear comes first. Another piece in the same slot takes the place of the one before.
  const homeless: Placed[] = [];
  for (const slot of WEAR_SLOTS) {
    const item = worn[slot];
    if (!item || !PIECES[item]) continue;
    const old = wears.find(p => wornIn(p.item) === slot), placed = { ...(old ?? (SPIRIT.on && slot === 'pendant' ? HOMES.offhand : HOMES[slot])), item };
    if (old && fits(now, placed)) now.pieces.push(placed); else homeless.push(placed);
  }
  // Connectors lay in pockets once. They stay where they are, and the pocket below them waits for a new place.
  const lines = new Set(board.pieces.filter(p => PIECES[p.item]?.conducts && bag[p.item]).flatMap(cellsOf).map(c => keyOf(...c)));
  for (const space of board.spaces) if (!lines.has(keyOf(...space)) && now.spaces.length < pockets && pocketsFit(now, [space], pocketsIn(now))) now.spaces.push(space);
  const left: Items = { ...bag };
  for (const placed of board.pieces) {
    if (wornIn(placed.item) || !left[placed.item] || !PIECES[placed.item]) continue;
    if (now.pieces.filter(p => p.item === placed.item).length >= mostOf(placed.item)) continue;
    const before = now.pieces.length;
    lay(placed);
    if (now.pieces.length > before) left[placed.item]!--;
  }
  // Something new looks for room last, so that it moves nothing that lies well.
  for (const placed of homeless) { const there = nearest(now, placed); if (there) now.pieces.push(there); }
  return now;
}

/**
 * The same board with every pocket that someone has on it. Pockets are never taken off, only moved, so those that are missing go on by themselves:
 * after a new level, and in saves from when they waited beside the board. Each goes beside what people wear and beside the other pockets, always at the end of `spaces`.
 */
export function withAllPockets(board: Board, pockets: number): Board {
  const spaces = [...board.spaces], most = Math.min(pockets, MOST_POCKETS);
  if (spaces.length >= most) return board;
  const keys = (cells: readonly Cell[]) => cells.map(c => keyOf(...c)), taken = new Set([...keys(spaces), ...keys(board.pieces.flatMap(cellsOf))]), cloth = new Set(keys(spaces)), worn = new Set(keys(board.pieces.filter(p => pieceOf(p.item)!.links).flatMap(cellsOf)));
  while (spaces.length < most) {
    let much = -Infinity, found: Cell | null = null;
    for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) {
      if (taken.has(keyOf(x, y))) continue;
      const around = WAYS.map(([dx, dy]): Cell => [x + dx, y + dy]).filter(inField), beside = (all: ReadonlySet<number>) => around.filter(c => all.has(keyOf(...c))).length;
      const now = beside(worn) * 2 + Math.min(1, beside(cloth)) * 1.5 - Math.hypot(x - 3.5, y - 2.5) * 0.1;
      if (now > much) { much = now; found = [x, y]; }
    }
    if (!found) break;
    spaces.push(found); taken.add(keyOf(...found)); cloth.add(keyOf(...found));
  }
  return { ...board, spaces };
}

// ---- what the arrows do ----

/** Whatever people sew on: a charm, a connector or a heart, and not what they wear. */
export const isPatch = (item: ItemId): boolean => !!pieceOf(item) && (!pieceOf(item)!.free || !!pieceOf(item)!.conducts);

/** on: it works. full: what it points at takes no more, or the Forked Twig carries something else already. off: it touches nothing it could help. */
export type ArrowState = 'on' | 'full' | 'off';
export interface Shown { /** Its place in board.pieces. */ from: number; x: number; y: number; way: number; state: ArrowState; /** It carries this element. */ element: Element | null; /** The worn piece that it points at in the end, by its place in board.pieces, also where it does nothing for it. For a Sun Button, it may be a patch. */ to: number | null; /** The end behind a patch, or the sharp side of a Bramble Thorn. */ back?: 'pays' | 'sets'; /** It does harm there, see `costs` in patch-touch.ts. */ hurts?: true }
/** What one patch, or the pendant, does for the piece it is attached to. does: whose work it does, which for a Raindrop is that of the charm it copies. */
export interface Added { from: number; does: ItemId; change?: Change; element?: true; /** It lets so many more patches work on this piece. */ rooms?: number; joins?: WearSlot; /** This piece pays for that slot, sets something off in it, or has it set off by it. */ pays?: WearSlot; sets?: WearSlot; setBy?: WearSlot | 'patch'; /** This piece begins a chain with it, or a chain uses it. */ starts?: true; uses?: true; /** It lies in the shadow of a Sun Button. */ shaded?: true; /** How many times as much it does, with its Efficacy. */ much?: number }
/** When the piece in `back` does its thing, the one in `front` gets `gives`. */
export interface Moment { from: number; item: ItemId; gives: 'stronger' | 'sooner' | 'mends'; /** Null if only other patches set it off. */ back: WearSlot | null; front: WearSlot; /** How many times as much. */ much: number }
/** A Daisy Chain that works. behind: the patch that it listens to, by its place in board.pieces, and `by` is what that does. Null if only a chain sets it off. at: the gear that this patch is on, for the light. slot: the gear in front, or else `to` is the patch there. */
export interface Daisy { from: number; item: ItemId; behind: number | null; by: ItemId | null; at: WearSlot | null; slot: WearSlot | null; to: number | null; much: number }
/** A patch with an area, and which pieces in it feel it. */
export interface Area { from: number; cells: Cell[]; feels: number[] }
export interface Core { placed: number; item: ItemId; links: number; used: number; /** Whether it has any. */ element: boolean; elements: Element[]; /** Elements that only its Finisher has. might: how many stacks each hit puts on. level: that of its strongest element, see ELEMENTS. */ embers?: Element[]; might?: number; level?: number; efficacy: number; stronger: number; quicker: number; bigger: number; grudge: number; twice: boolean; mends: boolean; steals: number; crits: number; finishes: number; finales: number; grander: number; opens: boolean; mirrors: number; giant: number; holds: number; drums: number; drinks: number; brims: number; plates: number; dares: number; flames: number; halos: number; bleeds: boolean; hastens: number; ticks: number; simmers: number; /** The part that is off the cooldown of a right click or of Shift. For anything else it is in `quicker`. */ cools: number; added: Added[] }
/** A heart or a Bluebell, and what goes off beside it: a patch by its number, or gear. much: how strong it is. */
export interface Ring { readonly from: number; readonly item: ItemId; readonly by: readonly (number | WearSlot)[]; readonly much: number }
export interface Working { /** On trial, see ringing.ts. */ rings: readonly Ring[]; /** On trial: which patch lies at the strong place of which gear, from the gear to the patch. */ strong: ReadonlyMap<number, number>; /** Empty with PLACES off. */ likes: ReadonlyMap<number, Liking>; /** What Cloth Hearts heal in a fight, a second. */ knits: number; /** What patches add to what the weapon and some patches heal and hit. */ tends: { readonly [T in Tended]: Tends }; /** Element patches that lost something they touch to another element, and which that has. They may still work on something else. */ crowded: ReadonlyMap<number, readonly Element[]>; /** Each such connection. */ lost: readonly Lost[]; cores: { readonly [S in WearSlot]?: Core }; arrows: Shown[]; health: number; /** How much harder enemies hit you. */ pricks: number; /** Which patches the health comes from. */ healths: ReadonlyMap<number, number>; /** See PieceInfo.guards. */ guards: number; /** See PieceInfo.clings. */ clings: number; /** What patches change about elements. */ bends: readonly Bend[]; /** Which patches strengthen an element instead of gear, because they point at its patch, and by how much. */ kindles: ReadonlyMap<number, Kindled>; buckled: readonly [WearSlot, WearSlot] | null; moments: readonly Moment[]; daisies: readonly Daisy[]; /** Only those that something can set off. */ chains: readonly Link[]; /** off: patches that something stops, and what does. */ areas: readonly Area[]; off: ReadonlyMap<number, number>; /** How many times as much each patch does, with its Efficacy. Those that aren't in it do as much as always. */ much: ReadonlyMap<number, number>; /** How many of each tag are active, and what they come from. */ tags: Readonly<Record<Tag, Tagged>>; /** Where spirit energy goes, from the pendant outwards. */ flows: readonly Flow[]; /** Where the elements of patches go, see PieceInfo.turns. */ currents: readonly Current[]; /** The level of the element on each piece that has one. */ levels: ReadonlyMap<number, number>; /** What gives a patch its Efficacy: from which piece to which patch, and how much. What gear gets is in its core. */ shines: readonly Shine[] }
/** Spirit energy goes from one piece into the one beside it. x, y: the square of `from` where it leaves, and which way. draws: what `to` uses each time, or 0 if it only passes energy on. */
export interface Flow { from: number; to: number; x: number; y: number; way: number; draws: number }
/** An element goes from one piece into the one beside it. gear: it ends there. by: the element patches that it comes from. */
export interface Current { from: number; to: number; x: number; y: number; way: number; element: Element; by: readonly number[]; gear?: true }
/** An element patch touches something that took another element instead, or that has no use for this one. from: the patch or the bead that touches it. x, y: the square of `from` there, and which way. by: the element patch. has: what it has instead. */
export interface Lost { from: number; to: number; x: number; y: number; way: number; by: number; element: Element; has: readonly Element[] }
/** A patch without a connection to the pendant is in `off` as stopped by itself. */
export const isDry = ({ off }: Pick<Working, 'off'>, id: number) => off.get(id) === id;
export interface Shine { from: number; to: number; adds: number }

interface Reach { from: number; nth: number; x: number; y: number; way: number; to: number | null; via: number[] }

/** What a patch likes, which of that touches it, and the Efficacy that it has from that. health: what a Cloth Heart has from the others that it hangs together with instead, and `all` of them with itself. */
export interface Liking { like: Like; by: readonly number[]; adds: number; health?: number; all?: readonly number[] }
export const isMet = (l: Liking | undefined): boolean => !!l && (l.adds > 0 || !!l.health);
/** Whether this is what such a patch likes. */
export const isLiked = (item: ItemId, like: Like): boolean => like === 'bug' || like === 'plant' ? KINDS[item] === like : like === 'heart' ? !!PIECES[item]!.health : like === 'element' ? isElemental(item) : like === 'cloth' ? item === 'cloth_heart' : wearOf(item) === like;
export interface Kindled { element: Element; by: number; pricks: number }
/** Whether a patch makes things stronger and has no price that only gear can pay. Such a one can point at the patch of an element as well. */
export const kindles = ({ stronger = 0, quicker = 0, giant }: Change): boolean => stronger > 0 && quicker >= 0 && !giant;

/** Whether a charm does anything for this piece. If not, it isn't attached. Boots only dash: without a pendant they have no damage, no healing and no reach. */
function helps({ item, element }: Core, { efficacy = 0, stronger = 0, quicker = 0, bigger = 0, grudge = 0, twice, mends, steals, crits, finishes, finales, opens, mirrors, giant, holds, drums, drinks, brims, bleeds, hastens, ticks, plates, dares, simmers, flames, halos }: Change): boolean {
  // A pendant with energy has nothing but that, which comes back faster with more Speed.
  // Efficacy makes a Rush (rushWith) stronger, and does nothing for a Surge or a Flit.
  if (energyIn(item)) return quicker > 0 || (efficacy > 0 && energyIn(item) === 'yellow') || !!mends || !!holds || !!drums || !!bleeds || !!hastens;
  if (simmers) return wearOf(item) === 'weapon' || wearOf(item) === 'boots';
  // The Speed of a Rain Barrel is that of the energy in it, so it does nothing for anything else.
  if (holds || drums || bleeds) return false;
  if (drinks) return SPIRIT.on && wearOf(item) === 'boots';
  if (dares) return TOUCH.on ? wearOf(item) !== null : wearOf(item) === 'boots';
  if (brims) return SPIRIT.on && wearOf(item) === 'weapon';
  if (hastens) return wearOf(item) !== 'weapon' || rightWait(item) > 0;
  if (steals || crits || finishes || finales || opens || mirrors || giant || ticks || plates || flames || halos) return wearOf(item) === 'weapon';
  return quicker > 0 || !!twice || !!mends || ((wearOf(item) !== 'boots' || element) && (efficacy > 0 || stronger > 0 || bigger > 0 || grudge !== 0));
}
/** What spirit energy goes on through: connectors, and every patch of a chain, whether it uses any itself or not. */
export const feeds = (item: ItemId): boolean => !!PIECES[item]?.conducts || !!PIECES[item]?.chain || isElemental(item);
/** What a patch draws from the pendant each time it does something, or 0. With the newer kind of gear only. */
export function drawOf(item: ItemId): number {
  const does = PIECES[item]?.chain?.does;
  return SPIRIT.on && !TOUCH.on && !(WISP.on && item === 'healing_patch') && does && does in COSTS ? COSTS[does as keyof typeof COSTS] : 0;
}
/** The element that a patch or an older pendant is for. */
export const elementOf = (item: ItemId): Element | undefined => PIECES[item]?.turns;
/** An element patch, lesser or greater. */
export const isElemental = (item: ItemId): boolean => !!PIECES[item]?.turns && !PIECES[item]!.links;
/** Whether a patch can do nothing at all without a pendant: a chain is paid for with its energy, and connectors and some charms are only about it. */
export function needsPendant(item: ItemId): boolean {
  const info = PIECES[item];
  return !!info && (!!info.chain || !!info.conducts || ABOUT_ENERGY.has(item));
}
const ABOUT_ENERGY: ReadonlySet<ItemId> = new Set<ItemId>(['rain_barrel', 'swallow', 'full_moon', 'blood_thistle', 'kettle_drum']);
/** Whether a patch does nothing where it is, although it could: it points at nothing, or nobody is in its area. */
function idles(board: Board, id: number, { arrows, areas, chains, off, currents }: Working): boolean {
  const { item } = board.pieces[id]!, info = PIECES[item]!;
  if (wearOf(item) || info.free || info.conducts) return false;
  if (off.has(id)) return true;
  if (info.gifts) return !arrows.some(a => a.from === id);
  if (info.chain) return !chains.some(l => l.from === id);
  if (isElemental(item)) return !currents.some(c => c.by.includes(id));
  if (info.sewn && 'area' in info.sewn || info.raises || info.counts && !info.arrows.length) return !areas.some(a => a.from === id && a.feels.length);
  return info.arrows.length > 0 && !arrows.some(a => a.from === id && a.state === 'on' && !(a.back && info.sewn && 'push' in info.sewn));
}
/** Whether any patch on the board does nothing where it lies. The page shows those in gray. */
export const hasIdle = (board: Board): boolean => { const does = work(board); return board.pieces.some((_, id) => idles(board, id, does)); };
/** Everything that the pieces on a board do for each other. wired: as if every patch were connected to the pendant. Only patches that do something count for their tags, and which do is known once everything is worked out. So it is done twice if some don't. */
export function work(board: Board, wired = false): Working {
  if (wired) return workOut(board, true);
  const known = worked.get(board);
  // While a board is being put together, pieces are still added to it.
  if (known && known.pieces === board.pieces.length && known.spaces === board.spaces.length && known.spots === SPOTS.on && known.places === PLACES.on && known.verbs === VERBS.on && known.strong === STRONG.on && known.rings === RINGS.on && known.ideas === IDEAS.on) return known.is;
  const is = workOut(board, false);
  worked.set(board, { pieces: board.pieces.length, spaces: board.spaces.length, spots: SPOTS.on, places: PLACES.on, verbs: VERBS.on, strong: STRONG.on, rings: RINGS.on, ideas: IDEAS.on, is });
  return is;
}
/** What was worked out already. One step of a dragged patch asks this about the same few boards a dozen times. */
const worked = new WeakMap<Board, { pieces: number; spaces: number; spots: SpotsOn; places: PlacesOn; verbs: boolean; strong: boolean; rings: boolean; ideas: boolean; is: Working }>();
function workOut(board: Board, wired: boolean): Working {
  const first = workWith(board, new Set(), wired), idle = new Set(board.pieces.flatMap((_, id) => (idles(board, id, first) ? [id] : [])));
  return idle.size ? workWith(board, idle, wired) : first;
}
function workWith(board: Board, idle: ReadonlySet<number>, wired: boolean): Working {
  const { pieces } = board, infos = pieces.map(p => PIECES[p.item]!), cells = pieces.map(cellsOf), pockets = pocketsIn(board), owner = new Map<number, number>();
  cells.forEach((all, id) => { for (const c of all) owner.set(keyOf(...c), id); });
  const pointsAt = (id: number, [cell, way]: Arrow) => {
    const w = (way + pieces[id]!.turn) % 4, [x, y] = cells[id]![cell]!, next: Cell = [x + WAYS[w]![0], y + WAYS[w]![1]];
    return { x, y, way: w, to: inField(next) ? owner.get(keyOf(...next)) ?? null : null };
  };
  const spots = new Map(pieces.flatMap((p, id): [number, Set<number>][] => { const all = spotsAt(p); return all ? [[id, new Set(all.map(s => s.edge))]] : []; }));
  const off = new Map<number, number>();
  /** Which piece's work it does: its own, or for a Raindrop that of the charm behind it. */
  const does = (id: number, seen: number[] = []): number | null => {
    if (!infos[id]!.copies) return id;
    const behind = pointsAt(id, [0, L]).to;
    if (behind === null || seen.includes(behind) || off.has(behind)) return null;
    const { charm: isCharm, copies } = infos[behind]!;
    return isCharm || copies ? does(behind, [...seen, id]) : null;
  };
  /** Follows an arrow through the Forked Twig, to everything it reaches in the end. */
  const follow = ({ x, y, way, to }: ReturnType<typeof pointsAt>, from: number, nth: number, via: number[] = [], patches = false): Reach[] => {
    // The one place where spots count: whatever crosses the outline of a piece anywhere else doesn't get to it.
    const missed = to !== null && spots.get(to)?.has(edgeOf(x, y, way)) === false;
    const end = (at: number | null): Reach[] => [{ from, nth, x, y, way, to: missed ? null : at, via }];
    const passes = to === null ? undefined : infos[to]!.passes;
    if (to === null || !passes) return end(to !== null && (infos[to]!.links || (patches && !infos[to]!.free)) ? to : null);
    if (via.includes(to) || to === from || off.has(to)) return end(null);
    if (way !== (passes.way + pieces[to]!.turn) % 4) return end(null);
    return infos[to]!.arrows.flatMap(a => follow(pointsAt(to, a), from, nth, [...via, to], patches).map(r => ({ ...r, x, y, way })));
  };
  const reaches = (ids: number[], arrows = (id: number) => infos[id]!.arrows) =>
    ids.flatMap(id => arrows(id).flatMap((a, nth) => follow(pointsAt(id, a), id, nth))).sort((a, b) => a.y - b.y || a.x - b.x || a.way - b.way);

  const cores = new Map<number, Core>(), shown = new Map<string, Shown>(), carries = new Map<number, string>();
  pieces.forEach(({ item, rose }, id) => { const links = spots.has(id) || TOUCH.on && linksOf(item) ? Infinity : linksOf(item) + (rose ? ROSE.rooms : 0); if (links) cores.set(id, { placed: id, item, links, used: 0, element: false, elements: [], efficacy: 1, stronger: 1, quicker: 1, bigger: 1, grudge: 1, twice: false, mends: false, steals: 0, crits: 0, finishes: 0, finales: 0, grander: 0, opens: false, mirrors: 0, giant: 0, holds: 0, drums: 0, drinks: 0, brims: 0, plates: 0, dares: 0, flames: 0, halos: 0, bleeds: false, hastens: 0, ticks: 0, simmers: 0, cools: 0, added: [] }); });
  /** Arrows that end at a patch: those of Sun Buttons. */
  const beams = new Set<string>();
  const show = (r: Reach, state: ArrowState, element: Element | null) => {
    const key = `${r.from}:${r.nth}`, old = shown.get(key), better = old && (old.state === 'on' || (old.state === 'full' && state === 'off'));
    if (!better) shown.set(key, { from: r.from, x: r.x, y: r.y, way: r.way, state, element, to: r.to !== null && r.to !== r.from && (cores.has(r.to) || TOUCH.on || beams.has(key)) ? r.to : null });
  };
  /** The Forked Twig on its way is taken by this arrow from now on. */
  const carry = (r: Reach, element: Element | null) => {
    for (const v of r.via) carries.set(v, `${r.from}:${r.nth}`);
    r.via.forEach((v, i) => { const next = r.via[i + 1] ?? r.to!; infos[v]!.arrows.forEach((a, nth) => { const p = pointsAt(v, a); if (p.to === next) show({ from: v, nth, x: p.x, y: p.y, way: p.way, to: next, via: [] }, 'on', element); }); });
  };
  const taken = (r: Reach) => r.via.some(v => carries.has(v) && carries.get(v) !== `${r.from}:${r.nth}`);
  /** Lets arrows work one after another. links: whether each needs one. then: returns false if it can do nothing there. */
  const run = (list: Reach[], links: boolean, element: Element | null, then: (core: Core, from: number) => boolean) => {
    for (const r of list) {
      const core = r.to === null || r.to === r.from ? undefined : cores.get(r.to);
      if (!core) { show(r, 'off', element); continue; }
      if (taken(r) || (links && core.used >= core.links)) { show(r, 'full', element); continue; }
      if (!then(core, r.from)) { show(r, 'off', element); continue; }
      if (links) core.used++;
      show(r, 'on', element);
      carry(r, element);
    }
  };

  // What stops patches comes first and goes by where they lie alone, so that nothing goes round in circles: Loners side by side, Hot Coals, then the Bramble Thorns that still work.
  const sewnOf = (id: number) => { const by = does(id); return by === null ? undefined : infos[by]!.sewn; }, sharp = (id: number) => pointsAt(id, [0, U]).to, inside = (id: number, zone: Zone = near) => [...new Set(squaresOf(pieces[id]!, zone).flatMap(c => owner.get(keyOf(...c)) ?? []))].filter(o => o !== id), touch = TOUCHING;
  infos.forEach(({ loner }, id) => { const other = loner ? inside(id, touch).find(o => pieces[o]!.item === pieces[id]!.item) : undefined; if (other !== undefined) off.set(id, other); });
  // What lacks light or wind goes by where things lie, whether they work or not.
  infos.forEach((_, id) => {
    const by = off.has(id) ? null : does(id), needs = by === null ? undefined : infos[by]!.needs;
    if (!needs) return;
    const inWay = needs === 'light' ? lightOf({ ...pieces[id]!, item: pieces[by!]!.item }).flatMap(c => owner.get(keyOf(...c)) ?? [])[0] : inside(id, zoneOf(pieces[by!]!.item)!).find(o => !infos[o]!.free);
    if (inWay !== undefined) off.set(id, inWay);
  });
  infos.forEach(({ sewn, chokes }, id) => { if (chokes || sewn && 'area' in sewn && sewn.smothers) for (const o of inside(id, touch)) if (!infos[o]!.free && pieces[o]!.item !== pieces[id]!.item) off.set(o, id); });
  const stopped = new Set(off.keys());
  infos.forEach((_, id) => { const sewn = sewnOf(id), o = sewn && 'push' in sewn && !stopped.has(id) ? sharp(id) : null; if (o !== null && !infos[o]!.free && pieces[o]!.item !== pieces[id]!.item && !off.has(o)) off.set(o, id); });
  // Then spirit energy. It goes from the pendant into whatever touches it, and on through connectors and the patches of chains, so one connected patch feeds the whole chain. This is the only place that says how patches connect.
  const flows: Flow[] = [];
  if (SPIRIT.on && !wired && !TOUCH.on) {
    const source = pieces.findIndex(p => energyIn(p.item)), wet = new Set([source]);
    const thirsty = pieces.map((_, id) => id).filter(id => !off.has(id) && drawOf(pieces[id]!.item) > 0);
    if (source >= 0) for (const from of wet) for (const [x, y] of cells[from]!) WAYS.forEach(([dx, dy], way) => {
      const to = inField([x + dx, y + dy]) ? owner.get(keyOf(x + dx, y + dy)) : undefined;
      if (to === undefined || wet.has(to) || off.has(to) || !feeds(pieces[to]!.item)) return;
      wet.add(to); flows.push({ from, to, x, y, way, draws: drawOf(pieces[to]!.item) });
    });
    for (const id of thirsty) if (!wet.has(id)) off.set(id, id);
  }
  /** Whether a piece that works is a bug, a plant or a bird. A Raindrop is what it copies. */
  const isKind = (id: number, kind: Kind) => { const by = off.has(id) ? null : does(id); return by !== null && KINDS[pieces[by]!.item] === kind; };
  /** How much Efficacy a patch gives to whatever its arrow points at: a Sun Button, or a Raindrop that copies one. */
  const raysOf = (id: number) => { const by = off.has(id) ? null : does(id); return by === null ? 0 : infos[by]!.change?.({ empty: 0, charms: 0 }).efficacy ?? 0; };
  /** Whether Efficacy does anything for a patch. Not for one that only works or doesn't. */
  const scales = (id: number) => { const by = does(id), info = by === null ? null : infos[by]!, sewn = info?.sewn; return !off.has(id) && !!info && !info.free && (!!info.change || !!info.chain || !!info.guards || !!info.clings || !!info.grows || (!!sewn && !('pull' in sewn && sewn.pull.twice))); };
  // First where all Efficacy goes. A patch that gives it gives more with Efficacy of its own, so Sun Buttons can stand in a row. In a circle nobody counts twice.
  const rays: { from: number; to: number; plain: number }[] = [];
  /** How many times what an area gives counts there: once, or for a Fairy Ring once for each element that the patches on it are for. Only those that they always have, because what an element patch adds is known later. */
  const timesOf = (id: number) => (infos[id]!.mixes ? new Set(inside(id, zoneOf(pieces[id]!.item)!).flatMap(o => { const by = off.has(o) ? null : does(o); return (by === null ? [] : TAGS[pieces[by]!.item] ?? []); })).size : 1);
  /** A patch that gives Efficacy to any patch in its area. These give each other none, or they would go round in circles. */
  const giver = (id: number) => { const sewn = infos[id]!.sewn; return !!sewn && 'area' in sewn && !!sewn.change.efficacy && (sewn.to === 'all' || sewn.to === 'patch'); };
  infos.forEach(({ sewn }, id) => {
    if (!sewn || !('area' in sewn) || !sewn.change.efficacy || off.has(id)) return;
    const { area, to, change, once } = sewn, times = timesOf(id), again = (o: number) => !!once && rays.some(g => g.to === o && pieces[g.from]!.item === pieces[id]!.item);
    if (times) for (const o of inside(id, area)) if (to !== 'gear' && scales(o) && (to === 'all' || to === 'patch' ? !giver(o) : isKind(o, to)) && !again(o)) rays.push({ from: id, to: o, plain: change.efficacy! * times });
  });
  for (const id of pieces.keys()) if (raysOf(id)) infos[id]!.arrows.forEach((a, nth) => {
    for (const ray of follow(pointsAt(id, a), id, nth, [], true)) {
      if (ray.to === null || infos[ray.to]!.free || ray.to === id) continue;
      beams.add(`${id}:${nth}`);
      if (taken(ray) || !scales(ray.to)) { show(ray, taken(ray) ? 'full' : 'off', null); continue; }
      rays.push({ from: id, to: ray.to, plain: raysOf(id) }); show(ray, 'on', null); carry(ray, null);
    }
  });
  // A Sun Button casts a shadow on whatever lies at its back.
  infos.forEach(({ shades }, id) => {
    if (!shades || off.has(id)) return;
    const { x, y, way, to } = pointsAt(id, [0, L]), core = to === null ? undefined : cores.get(to), feels = to !== null && (!!core || scales(to));
    if (core) { core.efficacy -= shades; core.added.push({ from: id, does: pieces[id]!.item, change: { efficacy: -shades }, shaded: true }); } else if (feels) rays.push({ from: id, to: to!, plain: -shades });
    shown.set(`${id}:back`, { from: id, x, y, way, state: feels ? 'on' : 'off', element: null, to: feels ? to : null, back: 'pays' });
  });
  // What a patch likes, by where things lie alone (patch-places.ts).
  const likes = new Map<number, Liking>(), knits: number[] = [];
  if (PLACES.on !== 'off') for (const id of pieces.keys()) {
    // One that does nothing doesn't do it better, and nobody likes it.
    const by = scales(id) ? does(id) : null, rests = idle.has(id), like = by === null ? undefined : LIKES[pieces[by]!.item];
    if (!like) continue;
    const beside = (one: number) => inside(one, TOUCHING).filter(o => !off.has(o) && !idle.has(o) && isLiked(pieces[o]!.item, like)), found = rests ? [] : beside(id);
    if (like !== 'cloth') { likes.set(id, { like, by: found.slice(0, 1), adds: found.length ? LIKED.adds : 0 }); continue; }
    const all = new Set([id]);
    for (const one of all) for (const o of beside(one)) all.add(o);
    likes.set(id, { like, by: found, adds: 0, health: CLOTH.each * (all.size - 1), all: [...all] });
    if (all.size >= CLOTH.from) knits.push(id);
  }
  const muchWith = (id: number, seen: readonly number[] = []): number => soft(rays.reduce((n, g) => n + (g.to === id ? g.plain * (g.plain < 0 || seen.includes(g.from) ? 1 : muchWith(g.from, [...seen, id])) : 0), 1 + (likes.get(id)?.adds ?? 0)));
  const efficacy = new Map([...new Set([...rays.map(g => g.to), ...likes.keys()])].map(id => [id, tidy(muchWith(id))]));
  const muchOf = (id: number) => efficacy.get(id) ?? 1;
  const all = pieces.map((_, id) => id), pendant = all.find(id => wornIn(pieces[id]!.item) === 'pendant') ?? null;
  const shines = rays.map(({ from, to, plain }): Shine => ({ from, to, adds: tidy(plain < 0 ? plain : plain * muchOf(from)) }));
  /** The element of a patch for one, or of the one that a Raindrop copies. */
  const turnsOf = (id: number): Element | null => { const by = off.has(id) || infos[id]!.links ? null : does(id); return by === null ? null : infos[by]!.turns ?? null; };
  const helpers = all.filter(id => !sewnOf(id) && !infos[id]!.chain && !infos[id]!.rooms && !off.has(id) && !turnsOf(id) && (infos[id]!.charm || infos[id]!.copies));
  // What makes room for more patches comes before anything that needs the room. Only the patch itself does, not a Raindrop behind it.
  for (const id of all) { const { rooms, arrows } = infos[id]!; if (rooms && !off.has(id)) run(reaches([id], () => arrows), false, null, (core, from) => { if (core.placed === pendant) return false; core.links += rooms; core.added.push({ from, does: pieces[from]!.item, rooms }); return true; }); }
  for (const core of cores.values()) if (pieces[core.placed]!.rose && !spots.has(core.placed)) core.links = Math.max(Math.min(core.links, ROSE.most), core.links - ROSE.rooms);
  // First the pendant's element, then the Buckle, and then the charms from top to bottom.
  let around = false;
  const turn = (core: Core, from: number, element: Element) => { if (core.elements.includes(element)) return false; core.added.push({ from, does: pieces[does(from)!]!.item, element: true }); core.elements.push(element); return core.element = true; };
  const own = pendant === null ? null : infos[pendant]!.turns ?? null;
  if (pendant !== null && own) {
    Object.assign(cores.get(pendant)!, { element: true, elements: [own] });
    run(reaches([pendant], id => (around ? [[0, R], [0, D], [0, L], [0, U]] : infos[id]!.arrows)), true, own, (core, from) => turn(core, from, own));
  }
  // Then the element patches. Each gives its element to everything that it touches: gear, and patches that do something by themselves. Beads and a Forked Twig carry it on. A greater one also goes on through the patches of chains, and counts once there instead of twice.
  const imbued = new Map<number, Element[]>(), crowded = new Map<number, readonly Element[]>(), lost: Lost[] = [], levels = new Map<number, number>(), currents: (Omit<Current, 'by'> & { by: number[] })[] = [], spreads = new Set<number>();
  const acts = (id: number) => { const { does } = infos[id]!.chain ?? {}; return !off.has(id) && (does === 'uses' || does === 'bursts' || does === 'echoes' || does === 'casts'); };
  type Step = Omit<Current, 'element' | 'by' | 'gear'>;
  /** What something gets from one element patch, and the way there. */
  const gets = new Map<number, { by: number; element: Element; much: number; path: Step[] }[]>();
  /** What an element goes on through. */
  const carriesOn = (id: number, chains: boolean) => !off.has(id) && (!!infos[id]!.conducts || !!infos[id]!.passes || (chains && !!infos[id]!.chain));
  // A Sunflower makes greater ones of the lesser ones that touch it.
  const sunny = new Map(all.flatMap((id): [number, number[]][] => { const by = off.has(id) ? null : does(id); return by !== null && infos[by]!.raises ? [[id, inside(id, touch).filter(o => turnsOf(o) && !infos[does(o)!]!.greater)]] : []; })), raised = new Set([...sunny.values()].flat());
  const stepsFrom = (from: number): Step[] => cells[from]!.flatMap(([x, y]) => WAYS.flatMap(([dx, dy], way) => { const to = inField([x + dx, y + dy]) ? owner.get(keyOf(x + dx, y + dy)) : undefined; return to === undefined || to === from ? [] : [{ from, to, x, y, way }]; }));
  /** Which patch lies at the strong place of which gear, on trial. */
  const strong = new Map<number, number>();
  for (const id of cores.keys()) { const s = strongAt(pieces[id]!), by = s && s.edge >= 0 ? owner.get(s.edge >> 2) : undefined; if (by !== undefined && !cores.has(by) && !off.has(by)) strong.set(id, by); }
  /** Those gear pieces whose patch there really gains by it. */
  const gains = new Set<number>(), timesAt = (from: number, to: number) => { if (strong.get(to) !== from) return 1; gains.add(to); return STRONG.times; };
  /** The patches that point, with what is in front and what gets weaker for it. */
  const points = new Map<number, { front: Step; sides: Step[] }>();
  if (TOUCH.on) for (const id of all.filter(i => infos[i]!.points && !off.has(i))) {
    const steps = stepsFrom(id), { way, to } = pointsAt(id, [0, R]), front = steps.find(s => s.way === way), met = new Set([to]);
    // Without gear in front it does nothing, and no harm either.
    if (!front || !cores.has(front.to) || !infos[id]!.gifts![wornIn(pieces[front.to]!.item)!]) continue;
    // Only what really loses something counts: no element, and nothing that lies idle.
    const sides = steps.filter(s => !met.has(s.to) && met.add(s.to) && !off.has(s.to) && !turnsOf(s.to));
    for (const s of sides) if (!cores.has(s.to)) efficacy.set(s.to, tidy(muchOf(s.to) * infos[id]!.points!.patch));
    points.set(id, { front, sides });
  }
  /** What the Twin Cherry and the Hand Mirror do on trial (patch-ideas.ts): which patches go off twice, and which squares and patches belong to each of the three. */
  const doubled = new Set<number>(), ideas: Area[] = [];
  if (TOUCH.on && IDEAS.on) for (const id of all.filter(i => !off.has(i))) {
    const { item } = pieces[id]!, does = (o: number) => !!infos[o]!.chain?.does;
    if (cherryOn(item)) {
      const ends = [pointsAt(id, [1, R]), pointsAt(id, [0, L])], at = ends.flatMap(e => (e.to !== null && does(e.to) ? [e.to] : []));
      for (const o of at) doubled.add(o);
      for (const { to } of stepsFrom(id)) if (!cores.has(to) && !at.includes(to) && !infos[to]!.health) off.set(to, id);
      ideas.push({ from: id, cells: ends.map(({ x, y, way }): Cell => [x + WAYS[way]![0], y + WAYS[way]![1]]).filter(inField), feels: at });
    } else if (mirrorOn(item)) {
      const feels = all.filter(o => o !== id && !cores.has(o) && !off.has(o) && !turnsOf(o) && (() => { const there = cells[o]!.map(c => mirrored(c, cells[id]!)).map(c => (inField(c) ? owner.get(keyOf(...c)) : undefined)), [other] = there; return other !== undefined && other !== o && pieces[other]!.item === pieces[o]!.item && !off.has(other) && there.every(t => t === other); })());
      for (const o of feels) efficacy.set(o, tidy(muchOf(o) * (1 + IDEAS.alike)));
      ideas.push({ from: id, cells: feels.flatMap(o => cells[o]!), feels });
    }
  }
  for (const by of all) {
    const element = turnsOf(by);
    if (!element) continue;
    const met = new Map<number, Step[]>([[by, []]]), greater = !!infos[does(by)!]!.greater || raised.has(by);
    const go = (chains: boolean, much: number) => {
      const wave = [...met.keys()].filter(id => id === by || carriesOn(id, chains));
      for (const from of wave) for (const step of stepsFrom(from)) {
        if (met.has(step.to) || off.has(step.to)) continue;
        const path = [...met.get(from)!, step];
        met.set(step.to, path);
        if ((step.to !== pendant || infos[pendant]!.takes) && (cores.has(step.to) || acts(step.to))) gets.set(step.to, [...(gets.get(step.to) ?? []), { by, element, much: much + (from === by && timesAt(by, step.to) > 1 ? 1 : 0), path }]);
        if (carriesOn(step.to, chains)) wave.push(step.to);
      }
    };
    go(false, greater ? 2 : 1);
    if (greater) go(true, 1);
  }
  /** What a greater patch makes of the element itself on a main hand. */
  const hotter: Bend[] = [];
  for (const [to, from] of gets) {
    const core = cores.get(to), spell = infos[to]!.chain?.spell, first = SPIRIT.on && spell ? SPELL_OF[spell] : undefined, had = core?.elements ?? (first ? [first] : []);
    // Healing has no use for anything but Life.
    const sums = [...new Set(from.map(g => g.element))].filter(e => spell !== 'heals' || e === 'life').map(element => ({ element, much: from.reduce((n, g) => n + (g.element === element ? g.much : 0), 0), own: had.includes(element) }));
    sums.sort((a, b) => Number(b.own) - Number(a.own) || b.much - a.much);
    let room = SPIRIT.on ? (infos[to]!.takes ?? (VERBS.on && core ? VERBS.each : ELEMENTS.each)) - had.length : Infinity, level = 0;
    const takes = sums.filter(({ own }) => own || room-- > 0);
    for (const { element, much, own } of takes) {
      const now = Math.min(ELEMENTS.most, much + (own ? 1 : 0)), by = from.filter(g => g.element === element);
      level = Math.max(level, now);
      if (SPIRIT.on && core && now > 1 && wornIn(core.item) === 'weapon') hotter.push({ on: element, more: imbuedBy(ELEMENTS.hotter * (now - 1)) });
      if (!core) { if (!own) imbued.set(to, [...(imbued.get(to) ?? []), element]); }
      else {
        for (const g of by) core.added.push({ from: g.by, does: pieces[does(g.by)!]!.item, element: true });
        // At level 1 only the Finisher of a main hand has it, see embers.ts.
        if (SPIRIT.on && now === 1 && wornIn(core.item) === 'weapon') core.embers = [...(core.embers ?? []), element]; else if (!own) { core.elements.push(element); core.element = true; }
      }
      for (const g of by) {
        spreads.add(g.by);
        for (const s of g.path) {
          const old = currents.find(c => c.from === s.from && c.to === s.to && c.element === element);
          if (!old) currents.push({ ...s, element, by: [g.by], ...(s.to === to && core && { gear: true as const }) }); else if (!old.by.includes(g.by)) old.by = [...old.by, g.by];
        }
      }
    }
    for (const g of from) if (!takes.some(t => t.element === g.element)) { const has = [...had, ...takes.filter(t => !t.own).map(t => t.element)]; crowded.set(g.by, has); lost.push({ ...g.path.at(-1)!, by: g.by, element: g.element, has }); }
    if (!level) continue;
    levels.set(to, level);
    if (core && SPIRIT.on) { core.level = level; core.might = wornIn(core.item) === 'weapon' ? ELEMENTS.weapon[level - 1]! : level; }
  }
  // A Raindrop that copies one has an arrow, which only says that it works.
  for (const id of all) if (infos[id]!.copies && turnsOf(id)) show({ from: id, nth: 0, ...pointsAt(id, infos[id]!.arrows[0]!), via: [] }, spreads.has(id) ? 'on' : 'off', turnsOf(id));
  // Every patch that does something counts for its tags, and whatever an element was put into counts for that too. A Raindrop has the tags of what it copies.
  const tagged = (tag: Tag): Tagged => {
    const from = all.filter(id => { const by = off.has(id) || idle.has(id) ? null : does(id); return by !== null && (TAGS[pieces[by]!.item]?.includes(tag) || cores.get(id)?.elements.includes(tag) || cores.get(id)?.embers?.includes(tag) || imbued.get(id)?.includes(tag)); });
    return { count: from.length, from, much: from.length ? tidy(from.reduce((n, id) => n + muchOf(id), 0) / from.length) : 1 };
  };
  const tags = Object.fromEntries(TAG_IDS.map(tag => [tag, tagged(tag)])) as Record<Tag, Tagged>, counts = Object.fromEntries(TAG_IDS.map(tag => [tag, TOUCH.on ? 0 : tags[tag].count])) as Record<Tag, number>;
  /** What each patch that counts something finds in its area. */
  const found = new Map(all.flatMap((id): [number, number[]][] => { const by = off.has(id) ? null : does(id), { zone, of } = (by !== null && infos[by]!.counts) || {}; return zone && of ? [[id, inside(id, zone).filter(o => ((KIND_IDS as readonly string[]).includes(of) ? isKind(o, of as Kind) : tags[of as Tag].from.includes(o) && !(TOUCH.on && cores.has(o))))]] : []; }));
  // The newer kind of gear has no Buckle: one that is there does nothing.
  let buckled: Working['buckled'] = null;
  for (const id of all.filter(i => infos[i]!.joins)) {
    const ends = infos[id]!.arrows.map(a => pointsAt(id, a)), two = ends.map(e => (e.to !== null && e.to !== pendant ? cores.get(e.to) : undefined)), [a, b] = two;
    const ok = !SPIRIT.on && !!a && !!b && a !== b, room = ok && a.used < a.links && b.used < b.links;
    if (room) { a.used++; b.used++; const slots = WEAR_SLOTS.filter(s => s === wornIn(a.item) || s === wornIn(b.item)); buckled = [slots[0]!, slots[1]!]; for (const [one, other] of [[a, b], [b, a]] as const) one.added.push({ from: id, does: 'buckle', joins: wornIn(other.item)! }); }
    ends.forEach((e, nth) => show({ from: id, nth, x: e.x, y: e.y, way: e.way, to: e.to, via: [] }, room ? 'on' : ok ? 'full' : 'off', null));
  }
  const beside = (id: number) => {
    const mine = new Set(cells[id]!.map(c => keyOf(...c))), next = new Set<number>();
    for (const [x, y] of cells[id]!) for (const [dx, dy] of WAYS) if (inField([x + dx, y + dy]) && !mine.has(keyOf(x + dx, y + dy))) next.add(keyOf(x + dx, y + dy));
    const touching = [...new Set([...next].flatMap(k => owner.get(k) ?? []))].map(o => infos[o]!);
    // Whatever takes pockets and isn't a heart is a charm or a connector.
    return { tags: counts, seen: found.get(id)?.length ?? 0, empty: [...next].filter(k => pockets.has(k) && !owner.has(k)).length, charms: touching.filter(i => i.joins || (!i.free && !i.health)).length };
  };
  const changeOf = (id: number) => { const by = does(id), once = by === null ? undefined : infos[by]!.change?.({ ...beside(id), over: !!pieces[by]!.over }); return once && scaled(once, muchOf(id)); };
  // A Bramble Thorn at a Fire Patch strengthens the burn, and at a sword the sword. That is a choice, because a burn doesn't get stronger with the sword.
  const kindled = new Map<number, Kindled>();
  if (SPIRIT.on) for (const r of helpers.flatMap(id => infos[id]!.arrows.flatMap((a, nth) => follow(pointsAt(id, a), id, nth, [], true)))) {
    const element = r.to === null || r.to === r.from || cores.has(r.to) ? null : turnsOf(r.to), change = element && STRENGTHENED[element] ? changeOf(r.from) : undefined;
    if (!element || !change || !kindles(change)) continue;
    const ok = spreads.has(r.to!);
    beams.add(`${r.from}:${r.nth}`);
    show(r, !ok ? 'off' : taken(r) ? 'full' : 'on', element);
    if (ok && !taken(r)) { kindled.set(r.from, { element, by: change.stronger! + (kindled.get(r.from)?.by ?? 0), pricks: change.pricks ?? 0 }); carry(r, element); }
  }
  const kindling = ELEMENT_IDS.flatMap((on): Bend[] => { const by = [...kindled.values()].reduce((n, k) => n + (k.element === on ? k.by : 0), 0); return by ? [{ on, more: STRENGTHENED[on]!(tidy(soft(1 + by) - 1)) }] : []; });
  run(reaches(helpers).filter(({ from, nth, to }) => to !== null || !beams.has(`${from}:${nth}`)), true, null, (core, from) => {
    const by = does(from), much = muchOf(from), change = changeOf(from);
    if (!change || !helps(core, change)) return false;
    core.efficacy += change.efficacy ?? 0; core.stronger += change.stronger ?? 0; core.quicker += change.quicker ?? 0; core.bigger += change.bigger ?? 0;
    core.grudge += (change.grudge ?? 0) * (pieces[by!]!.over ? -1 : 1);
    core.steals += change.steals ?? 0; core.crits += change.crits ?? 0; core.finishes += change.finishes ?? 0; core.finales += change.finales ?? 0; core.grander += change.grander ?? 0; core.opens ||= !!change.opens; core.mirrors += change.mirrors ?? 0; core.giant += change.giant ?? 0;
    core.holds += change.holds ?? 0; core.drums += change.drums ?? 0; core.drinks += change.drinks ?? 0; core.brims += change.brims ?? 0; core.plates += change.plates ?? 0; core.flames += change.flames ?? 0; core.halos += change.halos ?? 0; core.dares += change.dares ?? 0; core.bleeds ||= !!change.bleeds; core.hastens = 1 - (1 - core.hastens) * (1 - (change.hastens ?? 0)); core.ticks += change.ticks ?? 0; core.simmers += change.simmers ?? 0;
    core.twice ||= !!change.twice; core.mends ||= !!change.mends;
    core.added.push({ from, does: pieces[by!]!.item, change: { ...change, ...(change.grudge && { grudge: change.grudge * (pieces[by!]!.over ? -1 : 1) }) }, ...(much > 1 && { much }) });
    return true;
  });
  const moments: Moment[] = [], spread = new Map<number, number>(), areas: Area[] = [...[...sunny].map(([id, feels]): Area => ({ from: id, cells: squaresOf(pieces[id]!, touch), feels })), ...[...found].map(([id, feels]) => ({ from: id, cells: squaresOf(pieces[id]!, infos[does(id)!]!.counts!.zone), feels }))], waits = new Map<Core, number>();
  const paid = new Set<number>(), slotOf = (id: number) => wornIn(pieces[id]!.item)!;
  // Chains. A patch in one works if something can set it off: a fight, gear at its back, or a patch that works and points at it.
  const chained = TOUCH.on ? [] : all.filter(id => infos[id]!.chain && !off.has(id)), takes = (id: number) => { const { chain, sewn } = infos[id]!; return !off.has(id) && (!!chain?.does || (!!sewn && ('moment' in sewn || 'hurries' in sewn))); };
  const outs = new Map(chained.map(id => [id, infos[id]!.arrows.flatMap((a, nth) => follow(pointsAt(id, a), id, nth, [], true))])), backs = new Map(chained.filter(id => infos[id]!.chain!.does).map(id => [id, follow(pointsAt(id, [0, L]), id, 9).find(r => r.to !== null && cores.has(r.to)) ?? null]));
  const onTo = (id: number) => (infos[id]!.chain!.does === 'uses' ? [] : outs.get(id)!.filter(r => r.to !== null && r.to !== id && takes(r.to))), alive = new Set(chained.filter(id => infos[id]!.chain!.starts || backs.get(id))), fed = new Set<number>();
  for (const id of alive) for (const { to } of onTo(id)) { fed.add(to!); if (infos[to!]!.chain) alive.add(to!); }
  const chains: Link[] = [];
  for (const id of chained) {
    const chain = infos[id]!.chain!, { item } = pieces[id]!, back = backs.get(id), lives = alive.has(id), fronts: WearSlot[] = [], next = new Set<number>();
    for (const r of outs.get(id)!) {
      const front = r.to === null ? undefined : cores.get(r.to);
      if (chain.does === 'uses') {
        const ok = lives && !!front && r.to !== back?.to && !energyIn(front.item), room = ok && front.used < front.links && !taken(r);
        show(r, room ? 'on' : ok ? 'full' : 'off', null);
        if (!room) continue;
        front.used++; fronts.push(slotOf(front.placed)); front.added.push({ from: id, does: item, uses: true, much: muchOf(id) }); carry(r, null);
        continue;
      }
      const ok = r.to !== null && r.to !== id && takes(r.to);
      if (r.to !== null && !front) beams.add(`${r.from}:${r.nth}`);
      show(r, !ok || !lives ? 'off' : taken(r) ? 'full' : 'on', null);
      if (ok && lives && !taken(r)) { next.add(r.to!); carry(r, null); }
    }
    const works = lives && (fronts.length > 0 || next.size > 0 || chain.does === 'bursts' || chain.does === 'echoes' || chain.does === 'casts');
    if (works) chains.push({ ...chain, from: id, item, much: muchOf(id), back: back ? slotOf(back.to!) : null, fronts, next: [...next], elements: imbued.get(id) ?? [], ...((levels.get(id) ?? 1) > 1 && { might: levels.get(id)! }) });
    if (works && back) { cores.get(back.to!)!.added.push({ from: id, does: item, starts: true }); carry(back, null); }
    // Its green arrow stays away where another patch sets it off instead.
    const at = pointsAt(id, [0, L]);
    if (chain.does && (back || !fed.has(id))) shown.set(`${id}:back`, { from: id, x: at.x, y: at.y, way: at.way, state: works && back ? 'on' : 'off', element: null, to: back?.to ?? null, back: 'sets' });
  }
  const rings: Ring[] = [];
  const tends: Record<Tended, { -readonly [K in keyof Tends]: number }> = { weapon: {}, wisp: {}, pod: {}, bolt: {} };
  if (TOUCH.on) {
    /** Everything that a patch touches, once each. */
    const touches = (id: number) => { const met = new Set<number>(); return stepsFrom(id).filter(s => !off.has(s.to) && !met.has(s.to) && met.add(s.to)); };
    const marks = (steps: readonly Step[], hurts?: (to: number) => boolean) => steps.forEach((s, nth) => { show({ ...s, nth, via: [] }, 'on', null); if (hurts?.(s.to)) shown.get(`${s.from}:${nth}`)!.hurts = true; });
    for (const [id, { front, sides }] of points) {
      const { item } = pieces[id]!, { quicker, each, gear } = infos[id]!.points!;
      for (const { to } of [front, ...sides]) {
        const core = cores.get(to), change = { quicker: to === front.to ? tidy((quicker + each * sides.length) * muchOf(id) * timesAt(id, to)) : -gear };
        if (core) { core.quicker += change.quicker; core.added.push({ from: id, does: item, change }); core.used++; }
      }
      marks([front, ...sides], to => to !== front.to);
    }
    for (const id of all.filter(i => infos[i]!.gifts && !infos[i]!.points && !off.has(i))) {
      const { item } = pieces[id]!;
      marks(touches(id).filter(({ to }) => {
        const core = cores.get(to), tended = core ? 'weapon' : TENDED[pieces[to]!.item as keyof typeof TENDED], gift = core ? infos[id]!.gifts![slotOf(to)] : tended && infos[id]!.gifts![tended];
        if (!gift) return false;
        // What is bad about a patch doesn't get worse there.
        const much = muchOf(id) * (gift.costs ? 1 : timesAt(id, to));
        if (gift.tends) { const t = tends[tended]; for (const key of ['jumps', 'candle', 'plates'] as const) if (gift.tends[key]) t[key] = tidy((t[key] ?? 0) + gift.tends[key] * much); }
        if (!core) return true;
        const { change, moment } = gift;
        if (change) {
          const now = scaled(change, much);
          for (const key of ['stronger', 'quicker', 'bigger', 'grudge', 'steals', 'crits', 'finishes', 'finales', 'grander', 'plates', 'dares'] as const) core[key] += now[key] ?? 0;
          core.added.push({ from: id, does: item, change: now });
        }
        if (moment) {
          // Two that do the same after the same thing add up.
          const same = moments.findIndex(m => m.gives === moment.gives && m.back === slotOf(to)), had = moments[same];
          if (had) moments[same] = { ...had, much: had.much + moment.much * much }; else moments.push({ from: id, item, gives: moment.gives, back: slotOf(to), front: 'weapon', much: moment.much * much });
        }
        core.used++;
        return true;
      }), to => cores.has(to) && !!infos[id]!.gifts![slotOf(to)]?.costs);
    }
    // A patch of a chain is set off by all gear that it touches, and sets off all others of a chain that it touches. Each goes off once in one chain (features/chains.ts).
    /** The first thing that lies in each direction of a Pinwheel, over all free squares. */
    const rays4 = (id: number): Step[] => {
      const [x, y] = cells[id]![0]!, seen: Cell[] = [], found = WAYS.flatMap(([dx, dy], way): Step[] => { for (let n = 1; n < FIELD; n++) { const c: Cell = [x + dx * n, y + dy * n]; if (!inField(c)) return []; seen.push(c); const to = owner.get(keyOf(...c)); if (to !== undefined) return off.has(to) ? [] : [{ from: id, to, x, y, way }]; } return []; });
      ideas.push({ from: id, cells: seen, feels: found.filter(s => infos[s.to]!.chain?.does).map(s => s.to) });
      return found;
    };
    const linked = all.filter(i => infos[i]!.chain && !off.has(i)), next = new Map(linked.map(id => [id, (pinwheelOn(pieces[id]!.item) ? rays4(id) : touches(id)).filter(s => infos[s.to]!.chain?.does)])), gear = new Map(linked.map(id => [id, infos[id]!.chain!.does && !infos[id]!.chain!.starts ? touches(id).filter(s => cores.has(s.to)) : []]));
    // A chain starts at gear: whatever waits for a beaten enemy, a critical hit or a broken plate has to touch the weapon that does it. Only a Hedgehog still waits for you to be hit.
    const begun = new Map(linked.filter(id => infos[id]!.chain!.starts).map(id => [id, touches(id).filter(s => cores.has(s.to) && (slotOf(s.to) === 'weapon' || slotOf(s.to) === 'offhand'))])), starts = (id: number) => infos[id]!.chain!.starts === 'hurt' || begun.get(id)!.length > 0;
    const alive = new Set(linked.filter(id => infos[id]!.chain!.starts ? starts(id) && (infos[id]!.chain!.does || next.get(id)!.length) : gear.get(id)!.length));
    for (const id of alive) for (const { to } of next.get(id)!) alive.add(to);
    for (const id of alive) {
      const { item } = pieces[id]!, link = { ...infos[id]!.chain!, from: id, item, much: muchOf(id), fronts: [], next: next.get(id)!.map(s => s.to), elements: imbued.get(id) ?? [], ...((levels.get(id) ?? 1) > 1 && { might: levels.get(id)! }), ...(doubled.has(id) && { twice: true as const }) }, backs = gear.get(id)!.map(s => slotOf(s.to));
      for (const back of backs.length ? backs : [null]) chains.push({ ...link, back, much: link.much * (back ? timesAt(id, cores.get(gear.get(id)!.find(s => slotOf(s.to) === back)!.to)!.placed) : 1) });
      for (const { to } of gear.get(id)!) { const core = cores.get(to)!; core.used++; core.added.push({ from: id, does: item, starts: true }); }
      // Where two set each other off, one stitch is enough.
      marks([...gear.get(id)!, ...(begun.get(id) ?? []), ...next.get(id)!.filter(s => !(alive.has(s.to) && s.to < id && infos[id]!.chain!.does && infos[s.to]!.chain!.does))]);
    }
    for (const id of all.filter(i => !off.has(i) && ringsBy(pieces[i]!.item))) {
      const beside = touches(id).filter(({ to }) => cores.has(to) || alive.has(to));
      if (beside.length) rings.push({ from: id, item: pieces[id]!.item, by: beside.map(({ to }) => (cores.has(to) ? slotOf(to) : to)), much: muchOf(id) });
      for (const { to } of beside) if (cores.has(to)) cores.get(to)!.used++;
      marks(beside);
    }
  }
  areas.push(...ideas);
  const daisies: Daisy[] = [], hurriers: number[] = [];
  for (const id of all.filter(i => sewnOf(i) && !off.has(i)).sort((a, b) => cells[a]![0]![1] - cells[b]![0]![1] || cells[a]![0]![0] - cells[b]![0]![0])) {
    // A Raindrop does the work of the patch behind it for the piece in front of itself, and with that patch's back.
    const by = does(id)!, copy = by !== id, sewn = infos[by]!.sewn!, item = pieces[by]!.item;
    const knit = likes.get(id)?.health;
    if ('spread' in sewn && knit !== undefined) { spread.set(id, Math.round((sewn.spread + knit) * muchOf(id))); continue; }
    if ('spread' in sewn) { const near = inside(id).filter(o => { const other = infos[o]!.sewn; return !!other && 'spread' in other; }); spread.set(id, Math.round(Math.max(sewn.least, sewn.spread - sewn.near * near.length) * muchOf(id))); areas.push({ from: id, cells: within(pieces[id]!), feels: near }); continue; }
    if ('area' in sewn) {
      // Efficacy goes to patches above, and a Raindrop doesn't copy that.
      if (copy && sewn.change.efficacy) continue;
      const change = scaled(sewn.change, muchOf(id) * timesOf(id)), gear = timesOf(id) && sewn.to === 'gear' || sewn.to === 'all' ? inside(id, sewn.area).filter(o => cores.has(o) && helps(cores.get(o)!, change)) : [];
      for (const o of gear) { const c = cores.get(o)!; c.efficacy += change.efficacy ?? 0; c.stronger += change.stronger ?? 0; c.quicker += change.quicker ?? 0; c.bigger += change.bigger ?? 0; c.added.push({ from: id, does: item, change }); }
      areas.push({ from: id, cells: squaresOf(pieces[id]!, sewn.area), feels: [...gear, ...rays.filter(g => g.from === id).map(g => g.to)] });
      continue;
    }
    // Daisy Chains come after all others, because they go by what the others do.
    if ('hurries' in sewn) { hurriers.push(id); continue; }
    const reachOf = (arrow: ReturnType<typeof pointsAt>, nth: number) => follow(arrow, id, nth), coreOf = (r: Reach | undefined) => (r && r.to !== null ? cores.get(r.to) : undefined);
    const ahead = reachOf(pointsAt(id, [infos[id]!.cells.length - 1, R]), 0), behindAt = pointsAt(by, [0, L]), behind = reachOf(behindAt, 1).find(r => coreOf(r)), carried = behind && taken(behind);
    const hurt = (c: Core, front: Core | undefined) => { if (slotOf(c.placed) === 'weapon') c.stronger += PRICE.stronger; else waits.set(c, (waits.get(c) ?? 1) * PRICE.wait); c.added.push({ from: id, does: item, pays: slotOf((front ?? c).placed) }); };
    if ('push' in sewn) {
      const left = pointsAt(id, [0, U]), victim = left.to === null || ahead.some(r => r.to === left.to) ? undefined : cores.get(left.to);
      const change = scaled(sewn.push, muchOf(id));
      let first: Core | undefined;
      for (const r of ahead) {
        const front = coreOf(r), fits = !!front && helps(front, sewn.push), on = fits && front.used < front.links && !taken(r);
        show(r, on ? 'on' : fits ? 'full' : 'off', null);
        if (!on) continue;
        front.used++; front.stronger += change.stronger ?? 0; front.quicker += change.quicker ?? 0; front.added.push({ from: id, does: item, change }); carry(r, null); first ??= front;
      }
      shown.set(`${id}:1`, { from: id, x: left.x, y: left.y, way: left.way, state: victim || (left.to !== null && off.get(left.to) === id) ? 'on' : 'off', element: null, to: victim?.placed ?? null, back: 'pays' });
      if (victim) hurt(victim, first);
      continue;
    }
    const back = carried ? undefined : coreOf(behind), pulls = 'pull' in sewn, gives = pulls ? back ? sewn.pull : sewn.free : null, change = gives && scaled(gives, muchOf(id));
    // One piece pays for one patch at most. A Raindrop makes it pay again.
    const canPay = !back || !pulls || copy || !paid.has(back.placed);
    let works = false, full = false, pays = false;
    for (const r of ahead) {
      const front = coreOf(r), useful = !!front && front !== back && canPay && (pulls ? !!change && helps(front, change) : (!!back || fed.has(id)) && helps(front, sewn.moment === 'stronger' ? { stronger: 1 } : sewn.moment === 'sooner' ? (slotOf(front.placed) === 'weapon' && !rightWait(front.item) ? {} : { quicker: 1 }) : { mends: true }));
      // Two that give the same for the same piece wouldn't add up.
      const again = useful && !pulls && sewn.moment !== 'sooner' && moments.some(m => m.gives === sewn.moment && m.front === slotOf(front.placed) && m.back === (back ? slotOf(back.placed) : null));
      if (!useful || again) { show(r, 'off', null); continue; }
      if (front.used >= front.links || taken(r)) { show(r, 'full', null); full = true; continue; }
      front.used++; works = true; show(r, 'on', null); carry(r, null);
      if (!pulls) {
        moments.push({ from: id, item, gives: sewn.moment, back: back ? slotOf(back.placed) : null, front: slotOf(front.placed), much: muchOf(id) });
        front.added.push({ from: id, does: item, setBy: back ? slotOf(back.placed) : 'patch', much: muchOf(id) }); back?.added.push({ from: id, does: item, sets: slotOf(front.placed) });
        continue;
      }
      front.stronger += change!.stronger ?? 0; front.quicker += change!.quicker ?? 0; front.twice ||= !!change!.twice;
      front.added.push({ from: id, does: item, change: change! });
      if (back && !pays) { pays = true; paid.add(back.placed); hurt(back, front); }
    }
    if (!copy && (!pulls || back || !sewn.free) && (back || !fed.has(id))) shown.set(`${id}:1`, { from: id, x: behindAt.x, y: behindAt.y, way: behindAt.way, state: back ? works ? 'on' : full ? 'full' : 'off' : 'off', element: null, to: back?.placed ?? null, back: pulls ? 'pays' : 'sets' });
    if (works && !copy && behind) carry(behind, null);
  }
  /** Whether a patch that works does something at one moment. None of them is a Daisy Chain, so these never set each other off. */
  const heard = (id: number) => { const by = off.has(id) ? null : does(id); return by !== null && (chains.some(l => l.from === id) || moments.some(m => m.from === id) || (ACTS.has(pieces[by]!.item) && [...shown.values()].some(s => s.from === id && s.state === 'on' && !s.back))); };
  for (const id of hurriers) {
    const by = does(id)!, copy = by !== id, { item } = pieces[by]!, at = pointsAt(by, [0, L]), found = follow(at, id, 1, [], true).find(r => r.to !== null && r.to !== id && !cores.has(r.to)), source = found && !taken(found) && heard(found.to!) ? found.to! : null;
    let works = false, full = false;
    for (const r of follow(pointsAt(id, [infos[id]!.cells.length - 1, R]), id, 0, [], true)) {
      const front = r.to === null ? undefined : cores.get(r.to), patch = r.to !== null && !front;
      if (patch) beams.add(`${r.from}:${r.nth}`);
      const waits = front ? slotOf(front.placed) === 'boots' || slotOf(front.placed) === 'pendant' || (slotOf(front.placed) === 'weapon' && rightWait(front.item) > 0) : patch && moments.some(m => m.from === r.to && m.gives !== 'sooner');
      if (!waits || (source === null && !fed.has(id))) { show(r, 'off', null); continue; }
      if (taken(r) || (front && front.used >= front.links)) { show(r, 'full', null); full = true; continue; }
      works = true; show(r, 'on', null); carry(r, null);
      if (front) { front.used++; front.added.push({ from: id, does: item, setBy: 'patch', much: muchOf(id) }); }
      const on = source === null ? undefined : [...shown.values()].find(s => s.from === source && s.state === 'on' && !s.back && s.to !== null && cores.has(s.to))?.to ?? undefined;
      daisies.push({ from: id, item, behind: source, by: source === null ? null : pieces[does(source)!]!.item, at: on === undefined ? null : slotOf(on), slot: front ? slotOf(front.placed) : null, to: front ? null : r.to, much: muchOf(id) });
    }
    if (!copy && (source !== null || !fed.has(id))) shown.set(`${id}:1`, { from: id, x: at.x, y: at.y, way: at.way, state: source === null ? 'off' : works ? 'on' : full ? 'full' : 'off', element: null, to: found?.to ?? null, back: 'sets' });
    if (works && !copy && found && source !== null) carry(found, null);
  }
  for (const id of off.keys()) if (!infos[id]!.passes) infos[id]!.arrows.forEach((a, nth) => { const p = pointsAt(id, a); show({ from: id, nth, x: p.x, y: p.y, way: p.way, to: p.to, via: [] }, 'off', null); });
  if (SPIRIT.on && !TOUCH.on && stepOf(counts.lightning)) for (const core of cores.values()) core.quicker += BONUS.lightning.quicker * tags.lightning.much;
  if (SPIRIT.on && !TOUCH.on && stepOf(counts.life)) for (const core of cores.values()) if (slotOf(core.placed) === 'weapon') core.steals = tidy(core.steals + BONUS.life.steals * tags.life.much);
  for (const core of cores.values()) { core.efficacy = soft(core.efficacy); core.grudge = Math.max(SOFT.least, core.grudge); core.stronger = Math.max(SOFT.least, soft(core.stronger)); core.quicker = Math.min(SOFT.quickest, Math.max(SOFT.least, core.quicker) / (waits.get(core) ?? 1));
    const less = core.hastens, dash = itemInfo(core.item).dash?.recharge;
    // The Speed of a weapon is about its swings, and that of a pendant about its energy, so what shortens their cooldowns stays apart. Boots do nothing but wait.
    if (slotOf(core.placed) === 'weapon' || energyIn(core.item)) core.cools = tidy(less);
    else core.quicker = dash ? Math.min(dash / shortestOf(dash, 'boots'), core.quicker / (1 - less)) : Math.min(SOFT.quickest, core.quicker / (1 - less)); }
  for (const id of all) if (infos[id]!.passes) infos[id]!.arrows.forEach((a, nth) => { const p = pointsAt(id, a); if (!shown.has(`${id}:${nth}`)) show({ from: id, nth, x: p.x, y: p.y, way: p.way, to: null, via: [] }, 'off', null); });

  const healths = new Map<number, number>();
  // Hearts of all kinds are one family: each one that touches another gives a little more.
  if (TOUCH.on) for (const id of all) if (infos[id]!.health && !off.has(id)) spread.set(id, (spread.get(id) ?? infos[id]!.health! * muchOf(id)) + TOUCH.heart * new Set(stepsFrom(id).filter(s => infos[s.to]!.health && !off.has(s.to)).map(s => s.to)).size);
  let health = 0, guards = 0, clings = 0;
  for (const id of all) if (!off.has(id)) { const { grows } = infos[id]!, gives = spread.get(id) ?? (grows ? Math.round(grows.health * (found.get(id)?.length ?? 0) * muchOf(id)) : 0); if (gives) healths.set(id, gives); health += gives; guards += (ringsBy(pieces[id]!.item) ? 0 : infos[id]!.guards ?? 0) * muchOf(id); clings += (infos[id]!.clings ?? 0) * muchOf(id); }
  const out: { [S in WearSlot]?: Core } = {};
  for (const core of cores.values()) out[wornIn(core.item)!] = { ...core, efficacy: tidy(core.efficacy), stronger: tidy(core.stronger), quicker: tidy(core.quicker), bigger: tidy(core.bigger), grudge: tidy(core.grudge) };
  const pricks = tidy([...cores.values()].reduce((n, core) => n + core.added.reduce((m, a) => m + (a.change?.pricks ?? 0), 0), [...kindled.values()].reduce((n, k) => n + k.pricks, 0)));
  for (const id of strong.keys()) if (!gains.has(id)) strong.delete(id);
  return { rings, strong, likes, tends, knits: knits.length * CLOTH.heals, crowded, lost, cores: out, arrows: [...shown.values()], health, pricks, guards: tidy(guards), clings: tidy(clings), buckled, moments, daisies, chains, areas, off, healths, much: efficacy, tags, shines, flows, currents, levels, kindles: kindled, bends: [...hotter, ...kindling, ...[...cores.values()].flatMap(core => { const by = SPIRIT.on && infos[core.placed]!.imbues; return by ? core.elements.map(on => ({ on, more: imbuedBy(by) })) : []; }), ...all.flatMap(id => { const by = off.has(id) ? null : does(id), info = by === null ? undefined : infos[by]!, bend = info?.bends; return bend ? [bend] : []; })] };
}

// ---- as a message and in the save ----

/** Short, because a message holds 1,024 characters at most: [item, x, y, turn], and at the end 1 for what is turned over, or 2 for a weapon of rose quartz. */
export type Packed = { spaces: number[][]; pieces: (string | number)[][] };
export const pack = ({ spaces, pieces }: Board): Packed => ({
  spaces: spaces.map(s => [...s]), pieces: pieces.map(p => [p.item, p.x, p.y, p.turn, ...(p.over ? [1] : p.rose ? [2] : [])]),
});
/** Reads what a browser or an older save says. In older saves the first two pockets were one strip, `patch`, and `spaces` were only the others. Null if it isn't a board. Items that this version doesn't know are left out. */
export function unpack(value: unknown): Board | null {
  const { patch, spaces, pieces } = (value ?? {}) as Record<string, unknown>;
  const near = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < FIELD, turn = (n: unknown): n is number => near(n) && n < 4;
  if (patch !== undefined && (!Array.isArray(patch) || !near(patch[0]) || !near(patch[1]) || !turn(patch[2])) || !Array.isArray(spaces) || !Array.isArray(pieces) || spaces.length + pieces.length > 2 * FIELD * FIELD) return null;
  const board: Board = { spaces: patch ? coveredBy(two, { x: patch[0], y: patch[1], turn: patch[2] }).filter(inField) : [], pieces: [] };
  for (const s of spaces as unknown[]) { if (!Array.isArray(s) || !near(s[0]) || !near(s[1])) return null; board.spaces.push([s[0], s[1]]); }
  for (const p of pieces as unknown[]) {
    if (!Array.isArray(p) || !near(p[1]) || !near(p[2]) || !turn(p[3])) return null;
    const item: unknown = p[0];
    if (isItemId(item) && PIECES[item]) board.pieces.push({ item, x: p[1], y: p[2], turn: p[3], ...(p[4] === 1 && PIECES[item].over && { over: true as const }), ...(p[4] === 2 && wornIn(item) === 'weapon' && { rose: true as const }) });
  }
  return board;
}
/** The four slots as this board fills them. */
export const wornOn = (board: Board): Worn => {
  const at = (slot: WearSlot) => board.pieces.findIndex(p => wornIn(p.item) === slot), worn = Object.fromEntries(WEAR_SLOTS.map(slot => [slot, board.pieces[at(slot)]?.item ?? null])) as Record<WearSlot, ItemId | null>;
  // Beside a weapon for both hands there is no off-hand. The one that was put there last stays.
  if (worn.offhand && takesBoth(worn.weapon)) worn[at('offhand') > at('weapon') ? 'weapon' : 'offhand'] = null;
  return worn;
};
export const sameBoard = (a: Board, b: Board) => JSON.stringify(pack(a)) === JSON.stringify(pack(b));
