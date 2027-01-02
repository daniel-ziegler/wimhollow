// The playground for how fighting feels (?test=feel): a main hand, an off-hand, a pendant and patches between them, swapped while you fight. Only for a world that runs in one page.
// People choose what sets off what, and the board that does it is found here, so nobody has to sew one first.
import type { Adventure } from '../adventure';
import { energyIn, isOnTrial, listItems, recipesOf, takesBoth, type ItemId, type Items, type WearSlot } from '../items';
import { linksOf, keyOf, pocketsIn, cellsOf, FIELD, fits, isPatch, MOST_POCKETS, pieceOf, ELEMENT_IDS, PIECES, WAYS, work, wornIn, type Board, type Cell, type Element, type Placed } from '../patchwork';
import { SPOTS, withSpots, type SpotsOn } from '../patch-spots';
import { resewn } from '../refit';
import { FROM_PARTS, WITH_NEEDLE } from '../teaches';
import type { Player } from '../world';
import { readyAgain } from './abilities';
import { bag, roomOf } from './bag';
import { calmDown } from './between';
import { boardWith, type Row } from './build';
import { IMP_KIND_IDS, type ImpKind } from './kinds';
import { rankText, readRank } from './kinds/ranks';
import { CHOICES, choicesNow } from './offhands-try';
import { attackOf, isGiant, type GiantId, type OneAttack } from './one-attack';
import { ELEMENTS } from './build';
import { SPIRIT } from '../spirit';
import { forgetLast } from './gear';
import { lay, liftPockets } from './patchwork';
import { setLinked } from './first-energy';

/** The name under which the page passes on all news to the playground's own screen. */
export const HEARD = 'feel-news';
/** From which piece to which other one a patch can lie. */
export const JOINTS = {
  finish: { from: 'weapon', to: 'offhand' },
  answer: { from: 'offhand', to: 'weapon' },
  dash: { from: 'boots', to: 'weapon' },
  away: { from: 'weapon', to: 'boots' },
  // Only with the newer kind of gear, where a pendant does its thing when Shift lets its energy go.
  cast: { from: 'pendant', to: 'weapon' },
  feed: { from: 'weapon', to: 'pendant' },
} as const satisfies Record<string, { from: WearSlot; to: WearSlot }>;
export type JointId = keyof typeof JOINTS;
export const JOINT_IDS = Object.keys(JOINTS) as JointId[];
/** Those that fit the kind of gear that is on. */
export const jointsNow = () => JOINT_IDS.filter(j => { const { from, to } = JOINTS[j], has = (slot: WearSlot) => from === slot || to === slot; return !has(SPIRIT.on ? 'offhand' : 'pendant'); });
/** An element patch that points at a piece of gear. */
export const TURNS = ELEMENT_IDS.flatMap(e => (['weapon', 'boots'] as const).map(to => `${e}.${to}` as const));
export type Turn = `${Element}.${'weapon' | 'boots'}`;
export const PATCHES = ['firefly', 'queen_bee', 'balm_leaf', 'buckle', 'twin_cherry', 'quick_feather', 'bramble_thorn'] as const satisfies readonly ItemId[];
type Patch = (typeof PATCHES)[number];
/** Patches that change how a main hand fights, see ways.ts. */
export const WAYS_TO = ['prize_pumpkin', 'hand_mirror', 'grasshopper'] as const satisfies readonly ItemId[];
export type Way = (typeof WAYS_TO)[number];
/** Without the Buckle, which the newer kind of gear doesn't have. */
export const patchesNow = () => PATCHES.filter(p => !SPIRIT.on || p !== 'buckle');
/** What gives Efficacy. It goes on beside the rest, in this order. */
export const SUNS = ['sun_button', 'sunflower'] as const satisfies readonly ItemId[];
export type Sun = (typeof SUNS)[number];
/** Those who stand still are imps, because the others think for themselves too much for that. */
export const FOES = { still: ['imp', 'imp', 'imp', 'imp'], imps: ['imp', 'imp', 'imp', 'imp', 'imp'], mixed: ['cub', 'imp', 'hive', 'imp'], many: Array<'imp'>(30).fill('imp'), apart: ['imp', 'cub', 'hive', 'totter'], wartlock: [] } as const satisfies Record<string, readonly ImpKind[]>;
export type FeelFoes = keyof typeof FOES;
/** One enemy that comes: its kind, and its step on the ladder (kinds/ranks.ts). */
export interface Comer { readonly kind: ImpKind; readonly rank: number }
/** Whom you meet. still: they stand there and never fall. apart: further from each other. */
export interface Crowd { foes: readonly Comer[]; still: boolean; apart: boolean; boss: GiantId | null; /** They do only this attack, again and again. */ only?: OneAttack | null; /** The Wartlock begins with half of its health, for what it only does then. */ half?: boolean }
export const MOST_FOES = 30, MOST_FRIENDS = 5;
export const isImpKind = (value: unknown): value is ImpKind => among(IMP_KIND_IDS, value);
/** "imp.veteran" or "imp.champion.3" and back. */
export const comerText = ({ kind, rank }: Comer) => (rank ? `${kind}.${rankText(rank)}` : kind);
export function comerOf(text: unknown): Comer | null {
  if (typeof text !== 'string') return null;
  const [kind, ...words] = text.split('.'), rank = readRank(words);
  return isImpKind(kind) && rank !== null ? { kind, rank } : null;
}
/** Reads a name from FOES, or "imp*4,cub.elite,wartlock,still", or "fleecer,only.fleecer.bites" for one attack. "none" is nobody. */
export function crowdOf(text: unknown): Crowd | null {
  if (typeof text !== 'string') return null;
  if (Object.hasOwn(FOES, text)) return { foes: FOES[text as FeelFoes].map(kind => ({ kind, rank: 0 })), still: text === 'still' || text === 'apart', apart: text === 'apart', boss: text === 'wartlock' ? text : null };
  const foes: Comer[] = [], has = new Set<string>();
  let boss: GiantId | null = null, only: OneAttack | null = null;
  for (const part of text.split(',')) {
    const [name = '', count = '1'] = part.split('*'), comer = comerOf(name);
    if (comer) for (let n = Math.min(MOST_FOES - foes.length, Math.floor(Number(count)) || 1); n > 0; n--) foes.push(comer);
    else if (isGiant(name)) boss = name;
    else if (name.startsWith('only.')) only = attackOf(name.slice(5));
    else if (name === 'none' || name === 'still' || name === 'apart' || name === 'half') has.add(name); else return null;
  }
  return { foes, still: has.has('still'), apart: has.has('apart'), boss, only, ...(has.has('half') && { half: true }) };
}
export function crowdText({ foes, still, apart, boss, only, half }: Crowd): string {
  const many = new Map<string, number>();
  for (const foe of [...foes].sort((a, b) => IMP_KIND_IDS.indexOf(a.kind) - IMP_KIND_IDS.indexOf(b.kind))) { const text = comerText(foe); many.set(text, (many.get(text) ?? 0) + 1); }
  const all = [...many].map(([text, n]) => (n > 1 ? `${text}*${n}` : text));
  return [...(all.length || boss ? all : ['none']), ...(boss ? [boss] : []), ...(only ? [`only.${only.of}.${only.attack}`] : []), ...(half && boss === 'wartlock' ? ['half'] : []), ...(still ? ['still'] : []), ...(apart ? ['apart'] : [])].join(',');
}

/** The main hands with a blade or a head, which a patch's Fireball and knives come off. */
const THROWN_BY = ['moonsliver', 'nightglass_daggers', 'nightglass_halberd', 'thorn_sword', 'harvest_sickle', 'acorn_maul', 'bellringer', 'greatsword', 'frostfang', 'edelweiss_spear', 'storm_staff', 'cloud_staff', 'moonwood_lantern'] as const satisfies readonly ItemId[];
type ThrowsId = `throws_${(typeof THROWN_BY)[number]}`;
/** The same few patches around each of them: every 4th hit throws a Fireball and three knives. Picking another one of them keeps the patches, see sewnFor(). */
const THROWS = Object.fromEntries(THROWN_BY.map(weapon => [`throws_${weapon}`, { name: 'Every 4th hit throws', pieces: [[weapon, 0, weapon === 'acorn_maul' || weapon === 'bellringer' ? 0 : 1, 0], ['blue_pendant', 2, 4, 3], ['leather_boots', 4, 0, 1], ['woodpecker', 4, 5, 3], ['domino', 4, 3, 2], ['fireball_patch', 3, 4, 0], ['knife_patch', 3, 3, 0]] }])) as unknown as { readonly [I in ThrowsId]: { readonly name: string; readonly pieces: readonly Row[] } };
export const isThrows = (id: string | null | undefined): id is ThrowsId => !!id && Object.hasOwn(THROWS, id);

/** Whole boards to try with one click, for patches that work in ways the four places between gear can't show. The gear is part of them. */
const SEWN = {
  ...THROWS,
  /** One and the same tank's board with other elements in it (/?test=element-verbs). */
  verbs_both: { name: 'Your tank with both', pieces: [['acorn_shield', 3, 2, 3], ['leather_boots', 5, 3, 3], ['blue_pendant', 4, 1, 0], ['grasshopper', 2, 2, 0], ['turtle', 3, 4, 3], ['firecracker', 4, 2, 0], ['echo_shell', 5, 2, 3], ['wind_patch', 4, 3, 0], ['fire_patch', 2, 3, 0], ['bluebell', 0, 0, 0], ['cloth_heart', 1, 0, 0]] },
  verbs_fire: { name: 'Only Fire', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_fire', 4, 2, 0]] },
  verbs_wind: { name: 'Only Wind', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_wind', 1, 2, 0]] },
  verbs_sword: { name: 'A sword with both', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_wind', 1, 2, 0], ['greater_fire', 4, 2, 0]] },
  bolts_sword: { name: 'A sword with both', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_lightning', 1, 2, 0], ['greater_fire', 4, 2, 0]] },
  clones_sword: { name: 'A sword with both', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_wind', 1, 2, 0], ['greater_shadow', 4, 2, 0]] },
  clones_alone: { name: 'Only Shadow', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_shadow', 4, 2, 0]] },
  rings_sword: { name: 'A sword with both', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_wind', 1, 2, 0], ['greater_radiance', 4, 2, 0]] },
  rings_alone: { name: 'Only Radiance', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_radiance', 4, 2, 0]] },
  /** The three elements that do something by themselves, each in its new form (../base-elements.ts). */
  base_fire: { name: 'Fire', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_fire', 4, 2, 0]] },
  heavy_fire: { name: 'Fire', pieces: [['bellringer', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_fire', 1, 2, 0]] },
  base_shadow: { name: 'Shadow', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_shadow', 4, 2, 0]] },
  heavy_shadow: { name: 'Shadow', pieces: [['bellringer', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_shadow', 1, 2, 0]] },
  base_radiance: { name: 'Radiance', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_radiance', 4, 2, 0]] },
  heavy_radiance: { name: 'Radiance', pieces: [['bellringer', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_radiance', 1, 2, 0]] },
  bolts_rings: { name: 'A sword with both', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_lightning', 1, 2, 0], ['greater_radiance', 4, 2, 0]] },
  bolts_clones: { name: 'A sword with both', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_lightning', 1, 2, 0], ['greater_shadow', 4, 2, 0]] },
  bolts_alone: { name: 'Only Lightning', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_lightning', 1, 2, 0]] },
  suns: { name: 'Suns on patches', pieces: [['moonsliver', 4, 4, 2], ['yellow_pendant', 4, 3, 0], ['leather_boots', 2, 0, 2], ['fire_patch', 5, 6, 2], ['ladybird', 5, 5, 2], ['sun_button', 5, 4, 1], ['mosquito', 3, 4, 0], ['sun_button', 5, 3, 1], ['sunflower', 6, 5, 1]] },
  /** For the places on weapons where patches connect (/?test=spots): two patches are on the sword, and its third place waits for one. */
  loops: { name: 'Places for patches', pieces: [['moonsliver', 3, 2, 0], ['yellow_pendant', 0, 0, 0], ['leather_boots', 5, 0, 0], ['ladybird', 2, 4, 0], ['mosquito', 4, 4, 2], ['fire_patch', 4, 2, 0]], room: [[2, 2], [2, 3], [4, 3], [3, 5], [3, 1]] },
  /** For where patches lie (/?test=likes): what people have early, not laid well yet, then Cloth Hearts alone, and boards for each role. */
  likes_first: { name: 'The first patches', pieces: [['thorn_sword', 2, 3, 0], ['leather_boots', 5, 4, 0], ['yellow_pendant', 1, 0, 0], ['ladybird', 2, 2, 1], ['bluebell', 6, 2, 0], ['cloth_heart', 4, 1, 0], ['cloth_heart', 6, 0, 0], ['cloth_heart', 0, 5, 0]], room: [[3, 2], [4, 2], [5, 1], [5, 2], [4, 3]] },
  likes_hearts: { name: 'Six Cloth Hearts', pieces: [['silver_shield', 4, 0, 0], ['leather_boots', 5, 4, 2], ['blue_pendant', 6, 6, 1], ['cloth_heart', 0, 0, 0], ['cloth_heart', 1, 0, 0], ['cloth_heart', 2, 0, 0], ['cloth_heart', 0, 1, 0], ['cloth_heart', 1, 1, 0], ['cloth_heart', 2, 1, 0], ['mosquito', 3, 1, 0], ['bluebell', 4, 2, 2], ['ladybird', 5, 2, 3]] },
  likes_fights: { name: 'Early: damage', pieces: [['thorn_sword', 4, 3, 0], ['leather_boots', 4, 1, 2], ['quick_feather', 4, 2, 1], ['ladybird', 3, 3, 0], ['lightning_patch', 5, 3, 3], ['bluebell', 3, 2, 0]] },
  likes_helps: { name: 'Early: healer', pieces: [['bloom_staff', 5, 3, 0], ['leather_boots', 3, 3, 3], ['quick_feather', 4, 3, 0], ['ladybird', 6, 3, 0], ['life_patch', 4, 4, 3], ['bluebell', 6, 2, 2]] },
  likes_damage: { name: 'Later: damage', pieces: [['moonsliver', 4, 1, 0], ['leather_boots', 3, 5, 2], ['blue_pendant', 6, 2, 2], ['ladybird', 5, 1, 2], ['quick_feather', 4, 4, 3], ['lucky_penny', 4, 0, 1], ['cloth_heart', 2, 0, 1], ['lightning_patch', 5, 3, 3], ['cloth_heart', 1, 0, 1], ['quilted_heart', 0, 6, 3], ['glass_bead', 5, 6, 3], ['bluebell', 5, 0, 0], ['firecracker', 6, 3, 1], ['cloth_heart', 3, 0, 1]] },
  likes_tank: { name: 'Later: tank', pieces: [['silver_shield', 2, 2, 3], ['leather_boots', 6, 2, 3], ['blue_pendant', 6, 1, 0], ['stag_beetle', 3, 4, 3], ['bead_string', 5, 1, 1], ['cloth_heart', 2, 4, 0], ['cloth_heart', 1, 6, 2], ['lightning_patch', 4, 3, 3], ['quilted_heart', 0, 1, 3], ['cloth_heart', 2, 5, 3], ['cloth_heart', 2, 6, 1], ['ladybird', 3, 1, 3], ['cloth_heart', 1, 4, 2], ['bluebell', 3, 0, 0]] },
  roomy: { name: 'Room for more patches', pieces: [['moonsliver', 3, 2, 0], ['yellow_pendant', 2, 0, 0], ['leather_boots', 5, 3, 0], ['mosquito', 2, 2, 0]], room: [[2, 3], [2, 4], [3, 1], [4, 1], [4, 2], [4, 3], [4, 4], [3, 5], [5, 2], [6, 2], [5, 4], [6, 4]] },
  keen: { name: 'Simple ones', pieces: [['moonsliver', 3, 2, 0], ['yellow_pendant', 2, 0, 0], ['leather_boots', 5, 3, 0], ['fire_patch', 3, 5, 3], ['mosquito', 2, 2, 0], ['lucky_penny', 2, 3, 0]] },
  dash: { name: 'Dash chain', pieces: [['moonsliver', 3, 0, 3], ['blue_pendant', 1, 3, 0], ['leather_boots', 0, 1, 3], ['fireball_patch', 1, 1, 0], ['firecracker', 2, 1, 0], ['slingshot', 3, 1, 3], ['fire_patch', 6, 0, 2], ['bead_string', 1, 2, 0]] },
  hits: { name: 'Every 4th hit', pieces: [['moonsliver', 0, 2, 3], ['yellow_pendant', 5, 2, 2], ['leather_boots', 2, 5, 2], ['woodpecker', 3, 0, 1], ['domino', 3, 1, 1], ['firefly', 3, 2, 2], ['knife_patch', 4, 2, 1], ['fireball_patch', 5, 1, 0], ['firecracker', 6, 1, 3], ['fire_patch', 1, 1, 1], ['glass_bead', 6, 2, 2]] },
  kills: { name: 'Defeated enemies', pieces: [['moonsliver', 0, 0, 3], ['yellow_pendant', 3, 5, 3], ['leather_boots', 2, 1, 3], ['crow_feather', 0, 4, 0], ['snowball', 1, 4, 0], ['firecracker', 2, 4, 1], ['bolt_patch', 2, 5, 0], ['lightning_patch', 3, 0, 2]] },
  jar: { name: 'Jam Jar and echo', pieces: [['moonsliver', 1, 4, 3], ['yellow_pendant', 4, 2, 3], ['leather_boots', 2, 0, 1], ['woodpecker', 4, 4, 3], ['echo_shell', 4, 3, 0], ['jam_jar', 5, 3, 3], ['fireball_patch', 5, 2, 2], ['fire_patch', 3, 3, 1]] },
  hurt: { name: 'Hedgehog', pieces: [['acorn_maul', 5, 2, 3], ['yellow_pendant', 2, 2, 3], ['leather_boots', 3, 2, 3], ['hedgehog', 1, 3, 3], ['domino', 2, 4, 0], ['balm_leaf', 4, 3, 0], ['firecracker', 1, 2, 1], ['healing_patch', 2, 3, 1], ['life_patch', 5, 1, 1]] },
  echoes: { name: 'Many ghosts', pieces: [['moonsliver', 4, 4, 1], ['yellow_pendant', 1, 4, 1], ['leather_boots', 6, 0, 3], ['woodpecker', 4, 3, 2], ['domino', 2, 3, 1], ['echo_shell', 2, 4, 1], ['echo_shell', 1, 3, 2], ['slingshot', 3, 4, 0], ['fire_patch', 5, 5, 3]] },
  // Fire and Lightning on the weapon, Life on the boots, and Lightning on a Firecracker.
  turned: { name: 'Element patches', pieces: [['moonsliver', 6, 3, 2], ['leather_boots', 5, 1, 2], ['fire_patch', 6, 6, 3], ['life_patch', 6, 2, 3], ['firecracker', 2, 6, 0], ['woodpecker', 3, 6, 2], ['lightning_patch', 2, 5, 1]] },
  // For the newer kind of gear: yellow energy for small things again and again, blue for big ones with two elements at once, and one that heals.
  quick: { name: 'Yellow: knives and bolts', pieces: [['moonsliver', 0, 6, 3], ['yellow_pendant', 0, 2, 0], ['leather_boots', 2, 1, 1], ['fire_patch', 0, 5, 1], ['knife_patch', 0, 1, 1], ['woodpecker', 0, 0, 1], ['lightning_patch', 1, 1, 2], ['bolt_patch', 1, 2, 2]] },
  deep: { name: 'Blue: Fire on the sword', pieces: [['greatsword', 3, 5, 1], ['blue_pendant', 1, 0, 3], ['clover_boots', 1, 4, 3], ['fire_patch', 6, 6, 3], ['life_patch', 1, 6, 3], ['fireball_patch', 0, 5, 2], ['firefly', 2, 5, 0]] },
  linked: { name: 'Blue: four patches on one pendant', pieces: [['moonsliver', 0, 1, 0], ['blue_pendant', 2, 4, 3], ['leather_boots', 4, 0, 1], ['woodpecker', 4, 5, 3], ['domino', 4, 3, 2], ['fireball_patch', 3, 4, 0], ['knife_patch', 3, 3, 0], ['firecracker', 4, 2, 3], ['bolt_patch', 3, 1, 2], ['bead_string', 1, 2, 0], ['glass_bead', 2, 3, 1]] },
  mender: { name: 'Blue: heals when you get hurt', pieces: [['bellringer', 0, 3, 0], ['blue_pendant', 4, 4, 0], ['leather_boots', 5, 0, 0], ['life_patch', 1, 2, 1], ['healing_patch', 3, 4, 2], ['hedgehog', 3, 3, 1], ['firecracker', 2, 4, 0], ['fire_patch', 2, 3, 1], ['bead_string', 2, 5, 0]] },
  // Patches that change what energy does (features/energy.ts), one on each.
  // As it is after the Wartlock: nothing beside the pendant needs its energy yet, and the patchwork shows how to connect the first patch.
  first_energy: { name: 'First patch with energy', pieces: [['thorn_sword', 2, 1, 0], ['blue_pendant', 3, 1, 0], ['leather_boots', 5, 2, 0], ['ladybird', 3, 2, 2], ['cloth_heart', 4, 2, 0]], room: [[3, 3]], open: true },
  battery: { name: 'Battery: three patches give energy', pieces: [['moonsliver', 0, 4, 0], ['blue_pendant', 3, 3, 0], ['leather_boots', 5, 0, 0], ['rain_barrel', 1, 3, 0], ['quick_feather', 3, 4, 3], ['blood_thistle', 3, 2, 1], ['fireball_patch', 4, 3, 0]] },
  barrel: { name: 'Rain Barrel: more energy, slower', pieces: [['moonsliver', 1, 4, 0], ['blue_pendant', 2, 2, 3], ['leather_boots', 0, 4, 1], ['woodpecker', 4, 1, 3], ['domino', 3, 0, 1], ['fireball_patch', 2, 0, 0], ['knife_patch', 3, 2, 0], ['firecracker', 3, 1, 2], ['rain_barrel', 0, 2, 0], ['glass_bead', 2, 1, 1]] },
  earned: { name: 'Tank: toughness for what you do', pieces: [['silver_shield', 4, 2, 0], ['leather_boots', 3, 2, 3], ['blue_pendant', 0, 2, 3], ['turtle', 5, 1, 1], ['burdock', 4, 1, 2], ['red_kerchief', 2, 2, 0], ['quilted_heart', 4, 4, 3], ['cloth_heart', 6, 5, 0]] },
  swallow: { name: 'Swallow: dash for energy', pieces: [['harvest_sickle', 4, 0, 1], ['yellow_pendant', 5, 3, 2], ['leather_boots', 2, 1, 1], ['swallow', 3, 2, 2], ['bolt_patch', 5, 2, 1], ['woodpecker', 6, 2, 1], ['knife_patch', 6, 3, 2], ['wind_patch', 6, 1, 2]] },
  moon: { name: 'Full Moon: strong while energy is full', pieces: [['greatsword', 1, 3, 1], ['blue_pendant', 6, 3, 3], ['leather_boots', 3, 6, 0], ['full_moon', 3, 4, 3], ['fire_patch', 4, 4, 3], ['bolt_patch', 5, 3, 0]] },
  thistle: { name: 'Blood Thistle: health for energy', pieces: [['moonsliver', 2, 1, 0], ['yellow_pendant', 5, 3, 2], ['leather_boots', 5, 5, 0], ['blood_thistle', 6, 3, 2], ['mosquito', 3, 2, 2], ['woodpecker', 5, 0, 1], ['domino', 4, 1, 1], ['fireball_patch', 5, 4, 3], ['knife_patch', 4, 2, 2], ['firecracker', 5, 2, 3], ['glass_bead', 4, 3, 1]] },
  flit: { name: 'White: more dashes', pieces: [['moonsliver', 3, 0, 3], ['white_pendant', 1, 3, 0], ['leather_boots', 0, 1, 3]] },
  drum: { name: 'Kettle Drum: a louder Shift', pieces: [['bellringer', 4, 4, 2], ['blue_pendant', 2, 4, 1], ['leather_boots', 1, 2, 1], ['kettle_drum', 2, 2, 1], ['fire_patch', 4, 3, 1], ['firefly', 3, 4, 0], ['bolt_patch', 1, 4, 2]] },
  drum_rush: { name: 'Kettle Drum: a Rush that lasts', pieces: [['bellringer', 4, 4, 2], ['yellow_pendant', 2, 4, 1], ['leather_boots', 1, 2, 1], ['kettle_drum', 2, 2, 1], ['fire_patch', 4, 3, 1], ['firefly', 3, 4, 0], ['bolt_patch', 1, 4, 2]] },
  // For the panel beside the patchwork, from nearly nothing to more than anybody has.
  panel1: { name: '1 patch', pieces: [['thorn_sword', 2, 1, 0], ['leather_boots', 5, 2, 0], ['ladybird', 3, 2, 0]] },
  panel5: { name: '5 patches', pieces: [['moonsliver', 4, 4, 2], ['yellow_pendant', 3, 0, 0], ['leather_boots', 1, 1, 1], ['quick_feather', 0, 1, 0], ['firecracker', 2, 0, 2], ['fire_patch', 4, 3, 1], ['ladybird', 3, 5, 0], ['woodpecker', 1, 0, 0]] },
  panel20: { name: '20 patches', pieces: [['acorn_maul', 4, 3, 3], ['yellow_pendant', 4, 6, 1], ['leather_boots', 3, 0, 2], ['fire_patch', 3, 1, 3], ['candle', 4, 1, 3], ['fireball_patch', 4, 5, 1], ['firecracker', 5, 6, 0], ['stag_beetle', 6, 3, 2], ['woodpecker', 5, 5, 1], ['bluebell', 2, 6, 3], ['cloth_heart', 1, 4, 0], ['pinwheel', 1, 0, 0], ['sunflower', 2, 1, 1], ['ladybird', 3, 3, 2], ['quick_feather', 3, 4, 0], ['seedling', 1, 2, 0], ['echo_shell', 3, 6, 2], ['quilted_heart', 2, 3, 2], ['lucky_penny', 5, 2, 1], ['sun_button', 0, 4, 0], ['fairy_ring', 2, 5, 2], ['crow_feather', 3, 5, 0]] },
  // One or more of every type of patch, and all six elements, to see how each looks (client/ui/patch-shapes.ts).
  types: { name: 'Every type of patch', pieces: [['moonsliver', 2, 1, 1], ['yellow_pendant', 3, 3, 1], ['leather_boots', 1, 5, 1], ['fire_patch', 1, 4, 1], ['life_patch', 4, 2, 3], ['radiance_patch', 0, 2, 0], ['woodpecker', 1, 1, 1], ['firecracker', 4, 3, 0], ['fireball_patch', 3, 2, 3], ['knife_patch', 1, 2, 1], ['firecracker', 1, 3, 3], ['glass_bead', 2, 3, 3], ['cloth_heart', 2, 4, 0], ['ladybird', 0, 5, 0]] },
  // One chain has energy through its middle patch. The other waits for a Glass Bead on the purple field below the pendant.
  lines: { name: 'Lines of energy', open: true, pieces: [['moonsliver', 2, 1, 1], ['yellow_pendant', 4, 3, 1], ['leather_boots', 5, 5, 1], ['woodpecker', 1, 1, 1], ['knife_patch', 1, 2, 1], ['firecracker', 1, 3, 1], ['firecracker', 4, 5, 2], ['fireball_patch', 3, 5, 2], ['fire_patch', 3, 0, 1], ['bead_corner', 2, 2, 0]] },
  // For the tags: 4 and 8 of each, and 4 of two at once.
  fire4: { name: '4 Fire', pieces: [['moonsliver', 3, 0, 3], ['yellow_pendant', 6, 1, 3], ['leather_boots', 6, 3, 1], ['fire_patch', 4, 1, 3], ['candle', 3, 1, 3], ['firecracker', 5, 1, 2]] },
  fire8: { name: '8 Fire', pieces: [['moonsliver', 3, 5, 1], ['yellow_pendant', 1, 6, 3], ['leather_boots', 4, 3, 2], ['candle', 4, 4, 1], ['firecracker', 2, 6, 0], ['fire_patch', 2, 5, 1], ['fire_patch', 3, 4, 1], ['fire_patch', 4, 2, 1], ['hot_coal', 1, 3, 0]] },
  lightning4: { name: '4 Lightning', pieces: [['moonsliver', 0, 3, 1], ['yellow_pendant', 4, 3, 1], ['leather_boots', 1, 0, 0], ['lightning_patch', 1, 2, 1], ['storm_kite', 2, 1, 1], ['quick_feather', 3, 3, 2]] },
  lightning8: { name: '8 Lightning', pieces: [['moonsliver', 6, 1, 2], ['yellow_pendant', 4, 3, 0], ['leather_boots', 4, 5, 3], ['lightning_patch', 6, 4, 3], ['storm_kite', 5, 5, 2], ['quick_feather', 3, 3, 0], ['quick_feather', 5, 6, 2], ['woodpecker', 4, 2, 0], ['slingshot', 5, 3, 0], ['firefly', 5, 2, 0]] },
  life4: { name: '4 Life', pieces: [['harvest_sickle', 4, 1, 3], ['yellow_pendant', 1, 4, 3], ['leather_boots', 6, 3, 3], ['life_patch', 5, 3, 3], ['mosquito', 4, 3, 3], ['seedling', 3, 3, 0]] },
  life8: { name: '8 Life', pieces: [['harvest_sickle', 5, 0, 3], ['yellow_pendant', 3, 1, 0], ['leather_boots', 3, 3, 0], ['life_patch', 4, 0, 3], ['mosquito', 4, 1, 0], ['balm_leaf', 3, 2, 3], ['seedling', 2, 2, 0], ['cloth_heart', 4, 5, 3], ['sunflower', 2, 0, 0], ['bluebell', 4, 2, 1]] },
  whirlwind: { name: 'Every 4th hit: Whirlwind', pieces: [['moonsliver', 0, 6, 3], ['yellow_pendant', 0, 2, 0], ['leather_boots', 2, 1, 1], ['wind_patch', 0, 5, 1], ['whirlwind_patch', 0, 1, 1], ['woodpecker', 0, 0, 1]] },
  claw: { name: 'Every 4th hit: Shadow Claw', pieces: [['moonsliver', 0, 6, 3], ['yellow_pendant', 0, 2, 0], ['leather_boots', 2, 1, 1], ['shadow_patch', 0, 5, 1], ['claw_patch', 0, 1, 1], ['woodpecker', 0, 0, 1]] },
  sunbeam: { name: 'Every 4th hit: Sunbeam', pieces: [['moonsliver', 0, 6, 3], ['yellow_pendant', 0, 2, 0], ['leather_boots', 2, 1, 1], ['radiance_patch', 0, 5, 1], ['sunbeam_patch', 0, 1, 1], ['woodpecker', 0, 0, 1]] },
  wind4: { name: '4 Wind', pieces: [['moonsliver', 1, 4, 1], ['leather_boots', 3, 1, 2], ['yellow_pendant', 0, 2, 0], ['wind_patch', 2, 3, 1], ['wind_chime', 3, 3, 1], ['swallow', 5, 1, 2], ['pinwheel', 1, 5, 3]] },
  shadow4: { name: '4 Shadow', pieces: [['moonsliver', 4, 3, 0], ['leather_boots', 3, 4, 3], ['yellow_pendant', 2, 6, 0], ['shadow_patch', 3, 3, 0], ['black_cat', 5, 5, 2], ['night_owl', 0, 3, 3], ['full_moon', 4, 6, 3]] },
  radiance4: { name: '4 Radiance', pieces: [['moonsliver', 4, 2, 1], ['leather_boots', 1, 2, 1], ['yellow_pendant', 1, 4, 0], ['radiance_patch', 4, 1, 0], ['star_lantern', 3, 2, 0], ['sunflower', 5, 1, 0], ['fairy_ring', 4, 3, 0]] },
  mixed: { name: '4 Fire and 4 Lightning', pieces: [['frostfang', 2, 3, 1], ['yellow_pendant', 2, 0, 1], ['clover_boots', 1, 1, 0], ['lightning_patch', 1, 3, 0], ['fire_patch', 1, 0, 1], ['firefly', 2, 2, 3], ['candle', 3, 2, 1]] },
  // The six elements by themselves, Wind with each of the others, and patches that change what they do.
  only_fire: { name: 'Fire', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_fire', 1, 2, 0]] },
  only_lightning: { name: 'Lightning', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_lightning', 1, 2, 0]] },
  only_life: { name: 'Life', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_life', 1, 2, 0]] },
  only_wind: { name: 'Wind', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_wind', 1, 2, 0]] },
  daggers_shadow: { name: 'Nightglass Daggers with Shadow', pieces: [['nightglass_daggers', 3, 2, 0], ['leather_boots', 0, 6, 0], ['shadow_patch', 2, 2, 0]] },
  // Many quick hits, shadow that bites, and critical ones: what makes the most damage numbers.
  daggers_quick: { name: 'Nightglass Daggers with Shadow and critical hits', pieces: [['nightglass_daggers', 3, 2, 0], ['yellow_pendant', 2, 0, 0], ['leather_boots', 5, 3, 0], ['shadow_patch', 2, 2, 0], ['lucky_penny', 2, 3, 0]] },
  // A shield whose patches set each other off, with shadow: blows, ticks and patches all at once, to see whether every damage number gets noticed.
  shield_chain: { name: 'Nightglass Shield with Shadow and a chain', pieces: [['nightglass_shield', 0, 2, 0], ['leather_boots', 6, 0, 3], ['yellow_pendant', 0, 5, 2], ['woodpecker', 3, 6, 3], ['firecracker', 4, 5, 3], ['echo_shell', 3, 5, 0], ['spirit_bolt', 4, 4, 1], ['shadow_patch', 0, 4, 1], ['bluebell', 3, 2, 0], ['ladybird', 2, 2, 2]] },
  rose_four: { name: 'Four patches on a rose quartz sword', pieces: [['moonsliver', 2, 3, 0], ['yellow_pendant', 6, 0, 0], ['leather_boots', 5, 6, 0], ['lightning_patch', 1, 3, 0], ['ladybird', 3, 3, 0], ['stag_beetle', 1, 4, 0], ['spinning_top', 3, 4, 2]] },
  only_shadow: { name: 'Shadow', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_shadow', 1, 2, 0]] },
  only_radiance: { name: 'Radiance', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_radiance', 1, 2, 0]] },
  wind_fire: { name: 'Fire, and a Wind dash', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_fire', 1, 2, 0], ['wind_patch', 2, 6, 2]] },
  wind_lightning: { name: 'Lightning, and a Wind dash', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_lightning', 1, 2, 0], ['wind_patch', 2, 6, 2]] },
  wind_life: { name: 'Life, and a Wind dash', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_life', 1, 2, 0], ['wind_patch', 2, 6, 2]] },
  wind_shadow: { name: 'Shadow, and a Wind dash', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_shadow', 1, 2, 0], ['wind_patch', 2, 6, 2]] },
  wind_radiance: { name: 'Radiance, and a Wind dash', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['greater_radiance', 1, 2, 0], ['wind_patch', 2, 6, 2]] },
  three_mixed: { name: 'A staff with two elements, and a Lightning dash', pieces: [['storm_staff', 3, 2, 0], ['leather_boots', 0, 6, 0], ['fire_patch', 2, 2, 0], ['wind_patch', 2, 3, 0], ['lightning_patch', 2, 6, 2]] },
  // Each on the boots.
  dash_fire: { name: 'Fire', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['yellow_pendant', 5, 5, 0], ['fire_patch', 2, 6, 2]] },
  dash_lightning: { name: 'Lightning', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['yellow_pendant', 5, 5, 0], ['lightning_patch', 2, 6, 2]] },
  dash_life: { name: 'Life', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['yellow_pendant', 5, 5, 0], ['life_patch', 2, 6, 2]] },
  dash_wind: { name: 'Wind', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['yellow_pendant', 5, 5, 0], ['wind_patch', 2, 6, 2]] },
  dash_shadow: { name: 'Shadow', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['yellow_pendant', 5, 5, 0], ['shadow_patch', 2, 6, 2]] },
  dash_radiance: { name: 'Radiance', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['yellow_pendant', 5, 5, 0], ['radiance_patch', 2, 6, 2]] },
  // Two Daisy Chains: critical hits bring the dash back sooner, and a Firecracker Shift. And the same without them.
  daisies: { name: 'Two Daisy Chains', pieces: [['moonsliver', 3, 2, 0], ['lucky_penny', 2, 3, 0], ['leather_boots', 1, 5, 0], ['yellow_pendant', 5, 5, 0], ['firecracker', 5, 3, 3], ['woodpecker', 6, 3, 2], ['daisy_chain', 2, 4, 1], ['daisy_chain', 5, 4, 1]] },
  daisies_none: { name: 'Without them', pieces: [['moonsliver', 3, 2, 0], ['lucky_penny', 2, 3, 0], ['leather_boots', 1, 5, 0], ['yellow_pendant', 5, 5, 0], ['firecracker', 5, 3, 3], ['woodpecker', 6, 3, 2]] },
  // The Simmering Pot on each kind of gear that it changes, and the same gear without it.
  pot_none: { name: 'Without it', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['yellow_pendant', 5, 5, 0]] },
  pot_sword: { name: 'On the sword', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['yellow_pendant', 5, 5, 0], ['simmering_pot', 2, 2, 0]] },
  pot_staff: { name: 'On the staff', pieces: [['bloom_staff', 3, 2, 0], ['leather_boots', 0, 6, 0], ['yellow_pendant', 5, 5, 0], ['simmering_pot', 2, 2, 0]] },
  pot_boots: { name: 'On the boots', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['yellow_pendant', 5, 5, 0], ['simmering_pot', 2, 6, 2]] },
  // Two Forked Twigs between the sword and the boots: one brings the Fire Patch to both, the other the Grumpy Stone.
  twig: { name: 'Forked Twig: two patches on two at once', pieces: [['moonsliver', 2, 1, 0], ['leather_boots', 4, 2, 1], ['yellow_pendant', 6, 5, 0], ['forked_twig', 3, 2, 2], ['fire_patch', 3, 1, 1], ['forked_twig', 3, 3, 0], ['grumpy_stone', 3, 4, 1]] },
  bend_owl: { name: 'Shadow with the Night Owl', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['shadow_patch', 2, 2, 0], ['night_owl', 0, 0, 0]] },
  bend_tinder: { name: 'Fire that a Finisher sets off', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['fire_patch', 2, 2, 0], ['tinderbox', 0, 0, 0]] },
  bend_honey: { name: 'Life for friends too', pieces: [['moonsliver', 3, 2, 0], ['leather_boots', 0, 6, 0], ['life_patch', 2, 2, 0], ['honey_drop', 0, 0, 0]] },
  // Patches whose area has another shape, one by one and all together.
  calmer: { name: 'Hourglass', pieces: [['moonsliver', 5, 0, 0], ['yellow_pendant', 3, 3, 0], ['leather_boots', 0, 6, 0], ['hourglass', 2, 3, 0]] },
  clocks: { name: 'Shorter cooldowns', pieces: [['frostfang', 3, 2, 0], ['leather_boots', 0, 1, 0], ['yellow_pendant', 5, 5, 0], ['hourglass', 0, 0, 1], ['hourglass', 3, 1, 1], ['cuckoo_clock', 1, 2, 0]] },
  washing: { name: 'Room for more patches on gear', pieces: [['moonsliver', 2, 0, 0], ['yellow_pendant', 6, 0, 0], ['leather_boots', 3, 5, 0], ['clothespin', 1, 0, 0], ['fire_patch', 1, 1, 0], ['ladybird', 1, 2, 0], ['lucky_penny', 3, 0, 2], ['mosquito', 3, 1, 2], ['clothespin', 2, 5, 0], ['hourglass', 3, 4, 1], ['hourglass', 4, 4, 1], ['swallow', 5, 5, 2], ['fire_patch', 4, 6, 3]] },
  hot_fire: { name: 'Fire, with Thorns on it', pieces: [['moonsliver', 3, 2, 0], ['yellow_pendant', 5, 5, 0], ['leather_boots', 1, 5, 0], ['fire_patch', 2, 3, 0], ['bramble_thorn', 1, 3, 0], ['bramble_thorn', 2, 4, 3], ['bramble_thorn', 4, 3, 2]] },
  thorns: { name: 'Three Bramble Thorns', pieces: [['moonsliver', 3, 2, 0], ['yellow_pendant', 5, 5, 0], ['leather_boots', 1, 5, 0], ['bramble_thorn', 2, 2, 0], ['bramble_thorn', 2, 3, 0], ['bramble_thorn', 4, 3, 2]] },
  area_all: { name: 'All five shapes', pieces: [['moonsliver', 3, 3, 0], ['yellow_pendant', 6, 4, 1], ['leather_boots', 5, 6, 2], ['frog', 2, 3, 0], ['mosquito', 4, 3, 2], ['quick_feather', 6, 3, 1], ['pinwheel', 5, 1, 1], ['fairy_ring', 1, 4, 1], ['garden_gnome', 3, 1, 0], ['bramble_thorn', 3, 2, 1], ['sunflower', 1, 6, 0], ['bird_bath', 6, 5, 1], ['fire_patch', 3, 6, 0]] },
  area_frog: { name: 'Line: Frog', pieces: [['moonsliver', 2, 1, 0], ['yellow_pendant', 6, 4, 1], ['leather_boots', 4, 3, 1], ['frog', 1, 2, 0], ['mosquito', 3, 2, 2], ['stag_beetle', 2, 0, 1]] },
  area_pinwheel: { name: 'Line: Pinwheel', pieces: [['moonsliver', 3, 2, 3], ['yellow_pendant', 4, 1, 1], ['leather_boots', 3, 3, 2], ['pinwheel', 4, 4, 3], ['fire_patch', 3, 1, 1], ['mosquito', 2, 2, 0]] },
  area_ring: { name: 'Outline: Fairy Ring', pieces: [['moonsliver', 3, 2, 2], ['yellow_pendant', 4, 0, 0], ['leather_boots', 1, 3, 0], ['fairy_ring', 2, 2, 2], ['lucky_penny', 2, 4, 0], ['mosquito', 3, 1, 1], ['bramble_thorn', 4, 2, 2]] },
  area_gnome: { name: 'Circle: Garden Gnome', pieces: [['moonsliver', 3, 3, 0], ['yellow_pendant', 5, 3, 1], ['leather_boots', 1, 4, 3], ['garden_gnome', 3, 2, 1], ['puffcap', 1, 3, 0], ['bramble_thorn', 4, 3, 2], ['bluebell', 4, 0, 0], ['seedling', 4, 2, 2], ['bluebell', 4, 1, 0]] },
  area_birds: { name: 'Diamond: Bird Bath', pieces: [['moonsliver', 3, 2, 1], ['yellow_pendant', 2, 1, 2], ['leather_boots', 5, 3, 1], ['bird_bath', 3, 1, 1], ['woodpecker', 2, 2, 2], ['crow_feather', 1, 1, 1], ['quick_feather', 3, 3, 3], ['firecracker', 1, 2, 1]] },
  // Builds that did well in simulated fights with what people can have by then (scripts/balance/builds.ts), as different from each other as they come.
  wood_bold: { name: 'Level 4: big swings that heal', pieces: [['greatsword', 2, 2, 1], ['leather_boots', 2, 4, 2], ['blue_pendant', 0, 3, 2], ['bramble_thorn', 4, 3, 3], ['bramble_thorn', 6, 2, 2], ['life_patch', 2, 3, 3], ['quick_feather', 4, 1, 1], ['quilted_heart', 4, 5, 1]] },
  calm_moon: { name: 'Level 6: never use your energy', pieces: [['moonsliver', 2, 4, 2], ['leather_boots', 3, 3, 0], ['blue_pendant', 5, 1, 3], ['full_moon', 1, 5, 0], ['lightning_patch', 4, 4, 3], ['mosquito', 3, 5, 2], ['bramble_thorn', 2, 3, 1], ['quilted_heart', 5, 4, 0], ['bluebell', 5, 3, 2]] },
  giant_hammer: { name: 'Level 6: a giant hammer', pieces: [['bellringer', 2, 2, 1], ['leather_boots', 5, 2, 2], ['blue_pendant', 1, 1, 3], ['quick_feather', 4, 2, 2], ['prize_pumpkin', 2, 0, 1], ['gem_heart', 4, 0, 2]] },
  ghost_archer: { name: 'Level 6: two archers', pieces: [['ramhorn_bow', 2, 3, 0], ['leather_boots', 0, 0, 3], ['blue_pendant', 4, 3, 0], ['firecracker', 5, 3, 0], ['hand_mirror', 0, 5, 0], ['fire_patch', 1, 4, 0], ['radiance_patch', 0, 2, 3], ['full_moon', 2, 6, 3]] },
  ghost_healer: { name: 'Level 6: two healers', pieces: [['cloud_staff', 3, 1, 1], ['leather_boots', 2, 6, 0], ['blue_pendant', 3, 4, 1], ['life_patch', 6, 1, 2], ['hand_mirror', 5, 2, 3], ['spinning_top', 4, 2, 3], ['cloth_heart', 2, 2, 1]] },
  steady_spear: { name: 'Level 6: a spear that lasts', pieces: [['edelweiss_spear', 4, 1, 2], ['leather_boots', 4, 0, 0], ['blue_pendant', 1, 3, 1], ['lightning_patch', 6, 2, 2], ['grumpy_stone', 2, 2, 2], ['gem_heart', 3, 0, 1], ['bluebell', 3, 4, 2], ['firefly', 4, 1, 1]] },
  // For fights of a group with allies that the computer plays (client/allies/): a tank and a healer, and an archer beside them. Whoever fights with a sword has the simple one from above.
  party_tank: { name: 'Group: tank', pieces: [['silver_shield', 0, 3, 3], ['yellow_pendant', 0, 2, 3], ['leather_boots', 4, 4, 2], ['acorn_rattle', 2, 3, 2], ['mosquito', 1, 2, 1], ['ladybird', 0, 5, 3], ['bluebell', 6, 0, 0], ['quilted_heart', 1, 0, 2], ['quilted_heart', 2, 5, 1]] },
  party_healer: { name: 'Group: healer', pieces: [['bloom_staff', 4, 4, 1], ['blue_pendant', 0, 4, 0], ['leather_boots', 3, 2, 0], ['life_patch', 5, 5, 3], ['quick_feather', 4, 3, 1], ['bluebell', 6, 0, 2], ['quilted_heart', 6, 5, 2]] },
  party_archer: { name: 'Group: archer', pieces: [['ramhorn_bow', 6, 1, 0], ['yellow_pendant', 4, 5, 3], ['leather_boots', 4, 2, 0], ['lightning_patch', 5, 1, 0], ['lucky_penny', 6, 0, 1], ['mosquito', 6, 4, 3], ['quilted_heart', 4, 6, 2]] },
  // The best that people have at level 10, for the bosses after the Tollstorm. The strongest group of the league's boards against the Snufferer, the boss before the Pandragon (scripts/balance/roster-boards.json): with this tank a boss nearly never turns to anybody else.
  best_tank: { name: 'Level 10: tank', pieces: [['silver_shield', 3, 4, 1], ['leather_boots', 2, 2, 3], ['yellow_pendant', 2, 6, 3], ['bramble_thorn', 3, 6, 3], ['acorn_rattle', 4, 3, 1], ['greater_lightning', 5, 4, 2], ['quick_feather', 1, 2, 0], ['bluebell', 0, 6, 2], ['fairy_ring', 1, 5, 3], ['life_patch', 3, 3, 2], ['quick_feather', 2, 5, 1], ['full_moon', 5, 5, 2]] },
  best_healer: { name: 'Level 10: healer with Life', pieces: [['bloom_staff', 1, 4, 2], ['leather_boots', 5, 4, 1], ['yellow_pendant', 0, 5, 0], ['life_patch', 2, 5, 0], ['quick_feather', 0, 6, 0], ['turtle', 2, 6, 2], ['greater_life', 0, 3, 3], ['honey_drop', 6, 5, 1], ['greater_lightning', 3, 5, 2], ['gem_heart', 4, 4, 0], ['stag_beetle', 1, 3, 1], ['fairy_ring', 3, 4, 3]] },
  best_sword: { name: 'Level 10: sword that casts Fireballs', pieces: [['moonsliver', 1, 2, 0], ['leather_boots', 4, 2, 2], ['yellow_pendant', 5, 5, 1], ['woodpecker', 5, 3, 1], ['fireball_patch', 5, 4, 1], ['greater_fire', 2, 4, 2], ['life_patch', 4, 3, 3], ['lucky_penny', 2, 2, 2], ['bramble_thorn', 2, 3, 1], ['quilted_heart', 4, 4, 1], ['seedling', 5, 0, 1], ['candle', 0, 2, 0], ['pinwheel', 1, 6, 3]] },
  best_archer: { name: 'Level 10: archer with a ghost', pieces: [['ramhorn_bow', 1, 1, 2], ['leather_boots', 0, 4, 3], ['blue_pendant', 2, 6, 1], ['hand_mirror', 1, 4, 3], ['greater_lightning', 2, 1, 1], ['pinwheel', 2, 3, 2], ['fairy_ring', 3, 3, 0], ['quilted_heart', 3, 1, 0], ['puffcap', 1, 0, 0], ['quilted_heart', 3, 5, 0], ['gem_heart', 0, 6, 3], ['bluebell', 0, 1, 2]] },
  best_hammer: { name: 'Level 10: giant hammer', pieces: [['bellringer', 2, 4, 0], ['leather_boots', 5, 0, 0], ['blue_pendant', 5, 6, 3], ['prize_pumpkin', 2, 2, 1], ['lucky_penny', 1, 4, 0], ['quick_feather', 4, 4, 2], ['gem_heart', 6, 2, 3], ['greater_shadow', 3, 6, 2], ['gem_heart', 5, 4, 2]] },
  // How far an element goes: from a greater patch, with another one before the boots, from a lesser patch, and none.
  runs_all: { name: 'My whole build is fire', open: true, pieces: [['moonsliver', 1, 2, 3], ['blue_pendant', 0, 3, 0], ['leather_boots', 1, 4, 0], ['greater_fire', 1, 3, 0], ['woodpecker', 3, 3, 0], ['spirit_bolt', 4, 3, 0], ['firecracker', 5, 3, 0]] },
  runs_two: { name: 'All fire, but a wind dash', open: true, pieces: [['moonsliver', 1, 2, 3], ['blue_pendant', 0, 3, 0], ['leather_boots', 2, 5, 0], ['greater_fire', 1, 3, 0], ['wind_patch', 2, 4, 0], ['woodpecker', 3, 3, 0], ['spirit_bolt', 4, 3, 0], ['firecracker', 5, 3, 0]] },
  runs_little: { name: 'A little fire everywhere', open: true, pieces: [['moonsliver', 1, 2, 3], ['blue_pendant', 0, 3, 0], ['leather_boots', 0, 4, 0], ['fire_patch', 1, 3, 0], ['woodpecker', 2, 3, 0], ['spirit_bolt', 3, 3, 0], ['firecracker', 4, 3, 0]] },
  runs_rush: { name: 'Fire only in your Rush', open: true, pieces: [['moonsliver', 1, 1, 3], ['yellow_pendant', 2, 4, 0], ['leather_boots', 0, 6, 0], ['greater_fire', 3, 4, 0]] },
  runs_none: { name: 'No element', open: true, pieces: [['moonsliver', 1, 2, 3], ['blue_pendant', 0, 3, 0], ['leather_boots', 0, 4, 0], ['glass_bead', 1, 3, 0], ['woodpecker', 2, 3, 0], ['spirit_bolt', 3, 3, 0], ['firecracker', 4, 3, 0]] },
  // Patches that go by what lies around them: one element close together, a Sunflower with two lesser patches, and four elements on a Fairy Ring.
  near_candle: { name: 'Fire around a Candle', pieces: [['moonsliver', 3, 1, 0], ['blue_pendant', 5, 5, 0], ['leather_boots', 0, 5, 0], ['candle', 2, 2, 0], ['fire_patch', 2, 1, 0], ['tinderbox', 1, 2, 0], ['greater_fire', 2, 3, 1]] },
  near_sun: { name: 'Fire and Wind beside a Sunflower', pieces: [['moonsliver', 3, 1, 0], ['blue_pendant', 0, 5, 0], ['leather_boots', 5, 5, 0], ['fire_patch', 4, 2, 0], ['wind_patch', 5, 4, 0], ['sunflower', 5, 2, 1]] },
  near_ring: { name: 'Four elements on a Fairy Ring', pieces: [['moonsliver', 4, 1, 0], ['blue_pendant', 6, 5, 0], ['leather_boots', 2, 5, 0], ['fairy_ring', 2, 2, 0], ['fire_patch', 3, 1, 0], ['sun_button', 3, 3, 0], ['shadow_patch', 2, 4, 0], ['bluebell', 1, 1, 0]] },
  // As many pockets as anybody can have, 11, and 6 of them are empty.
  neighbors: { name: 'Gaps for patches that help their neighbors', pieces: [['moonsliver', 2, 3, 1], ['blue_pendant', 3, 1, 0], ['leather_boots', 3, 5, 0], ['fire_patch', 1, 3, 0], ['mosquito', 5, 3, 2], ['ladybird', 3, 4, 1], ['swallow', 5, 5, 2], ['hourglass', 2, 1, 0]], room: [[1, 2], [2, 2], [3, 2], [4, 2], [4, 1], [2, 4]] },
} as const satisfies Record<string, { name: string; pieces: readonly Row[]; /** Empty pockets beside them. */ room?: readonly Cell[]; open?: true }>;
/** Those for the elements, in lines. */
export const ELEMENT_BOARDS = [['only_fire', 'only_lightning', 'only_life', 'only_wind', 'only_shadow', 'only_radiance'], ['wind_fire', 'wind_lightning', 'wind_life', 'wind_shadow', 'wind_radiance', 'three_mixed'], ['bend_tinder', 'bend_honey', 'bend_owl'], ['dash_fire', 'dash_lightning', 'dash_life', 'dash_wind', 'dash_shadow', 'dash_radiance']] as const satisfies readonly (readonly (keyof typeof SEWN)[])[];
/** Those for patches that go by what lies near them. */
export const NEAR_BOARDS = ['near_candle', 'near_sun', 'near_ring'] as const satisfies readonly (keyof typeof SEWN)[];
/** Those for the Simmering Pot. */
export const POT_BOARDS = ['pot_sword', 'pot_staff', 'pot_boots', 'pot_none'] as const satisfies readonly (keyof typeof SEWN)[];
/** Those for elements that run along. */
export const RUN_BOARDS = ['runs_all', 'runs_two', 'runs_little', 'runs_rush', 'runs_none'] as const satisfies readonly (keyof typeof SEWN)[];
/** What only these boards bring, since no other page has patches on trial. */
const RUN_PATCHES: Items = { fire_patch: 2, greater_fire: 1, wind_patch: 2, greater_wind: 1, spirit_bolt: 2, firecracker: 2 };
/** Those for elements that work on each other. */
export const BASE_BOARDS = ['base_fire', 'base_shadow', 'base_radiance'] as const satisfies readonly (keyof typeof SEWN)[], HEAVY_BOARDS = ['heavy_fire', 'heavy_shadow', 'heavy_radiance'] as const satisfies readonly (keyof typeof SEWN)[];
export const RING_BOARDS = ['rings_sword', 'rings_alone', 'verbs_sword'] as const satisfies readonly (keyof typeof SEWN)[];
export const CLONE_BOARDS = ['clones_sword', 'clones_alone', 'verbs_sword'] as const satisfies readonly (keyof typeof SEWN)[];
export const BOLT_RING_BOARDS = ['bolts_rings', 'rings_alone', 'bolts_sword'] as const satisfies readonly (keyof typeof SEWN)[];
export const BOLT_CLONE_BOARDS = ['bolts_clones', 'clones_alone', 'bolts_sword'] as const satisfies readonly (keyof typeof SEWN)[];
export const BOLT_BOARDS = ['bolts_sword', 'bolts_alone', 'verbs_fire'] as const satisfies readonly (keyof typeof SEWN)[];
export const VERB_BOARDS = ['verbs_sword', 'verbs_fire', 'verbs_wind', 'verbs_both'] as const satisfies readonly (keyof typeof SEWN)[];
/** Those for where patches lie. */
export const PLACE_BOARDS = ['likes_first', 'likes_hearts', 'likes_fights', 'likes_helps', 'likes_damage', 'likes_tank'] as const satisfies readonly (keyof typeof SEWN)[];
/** Those for the Daisy Chain. */
export const DAISY_BOARDS = ['daisies', 'daisies_none'] as const satisfies readonly (keyof typeof SEWN)[];
/** Those for areas. */
export const AREA_BOARDS = ['area_all', 'area_frog', 'area_pinwheel', 'area_ring', 'area_gnome', 'area_birds'] as const satisfies readonly (keyof typeof SEWN)[];
/** Those for the tags, by how many. */
export const TAG_BOARDS = ['fire4', 'fire8', 'lightning4', 'lightning8', 'life4', 'life8', 'wind4', 'shadow4', 'radiance4', 'mixed'] as const satisfies readonly (keyof typeof SEWN)[];
/** Those for the panel beside the patchwork, by how many patches. */
export const PANEL_BOARDS = ['panel1', 'panel5', 'panel20'] as const satisfies readonly (keyof typeof SEWN)[];
export type SewnId = keyof typeof SEWN;
export const SEWN_IDS = Object.keys(SEWN) as SewnId[];
/** The ones made for a pendant full of energy come first. */
const FIRST = ['linked', 'quick', 'deep', 'mender'] as const satisfies readonly SewnId[];
export const sewnNow = () => [...FIRST, ...SEWN_IDS.filter(id => !(FIRST as readonly SewnId[]).includes(id))];
/** A whole board as it lies. An open one is for people to connect by themselves. */
export function sewnBoard(id: SewnId): Board {
  const old = laid.get(id), sewn: { pieces: readonly Row[]; room?: readonly Cell[]; open?: true } = SEWN[id], bare = boardWith(rowsNow(sewn.pieces)), made = old ?? withRoom(sewn.open ? bare : connected(bare), sewn.room ?? []);
  if (!old) laid.set(id, made);
  return made;
}
const withRoom = (board: Board, room: readonly Cell[]): Board => { const has = pocketsIn(board); return { ...board, spaces: [...board.spaces, ...room.filter(c => !has.has(keyOf(...c)))] }; };
const laid = new Map<SewnId, Board>();
/** Those without a pendant get the yellow one, where there is room. */
function rowsNow(rows: readonly Row[]): readonly Row[] {
  if (rows.some(([item]) => PIECES[item]!.free && energyIn(item))) return rows;
  const taken = new Set(rows.flatMap(([item, x, y, turn]) => cellsOf({ item, x, y, turn })).map(String));
  for (let i = 0; i < FIELD * FIELD; i++) { const x = i % FIELD, y = Math.floor(i / FIELD); if (!taken.has(String([x, y]))) return [...rows, ['yellow_pendant', x, y, 0]]; }
  return rows;
}
export const sewnName = (id: SewnId): string => SEWN[id].name;
/** What lies on it, for the balance scripts. */
export const sewnRows = (id: SewnId): readonly Row[] => rowsNow(SEWN[id].pieces);
/** The gear of such a board, with nothing else chosen. */
export function sewnFeel(id: SewnId): Feel {
  const of = (slot: WearSlot) => rowsNow(SEWN[id].pieces).find(([item]) => wornIn(item) === slot)?.[0] ?? null;
  return feelOf({ weapon: of('weapon'), offhand: of('offhand'), pendant: of('pendant'), boots: of('boots'), joints: {}, board: id })!;
}
/** Another main hand with the same patches around it, where there is a board for that. */
export function sewnFor(feel: Feel): Feel {
  const id = `throws_${feel.weapon}`;
  return isThrows(feel.board) && isThrows(id) ? unsewn({ ...feel, board: id }) : feel;
}
/** The same without its board, if somebody chose other gear or patches since. */
export function unsewn(feel: Feel): Feel {
  if (!feel.board) return feel;
  const its = sewnFeel(feel.board), same = its.weapon === feel.weapon && its.offhand === feel.offhand && its.pendant === feel.pendant && its.boots === feel.boots && !Object.keys(feel.joints).length && !feel.suns?.length && !feel.turns?.length && !feel.tops && !feel.ways?.length;
  const { board: _, ...rest } = feel;
  return same ? feel : rest;
}

export interface Feel {
  weapon: (typeof CHOICES.weapon)[number]; offhand: (typeof CHOICES.offhand)[number]; pendant: (typeof CHOICES.pendant)[number];
  boots: 'leather_boots' | 'clover_boots' | 'ember_clogs';
  joints: { readonly [J in JointId]?: Patch };
  suns?: readonly Sun[];
  /** Element patches on gear. */
  turns?: readonly Turn[];
  /** So many Spinning Tops point at the main hand. */
  tops?: number;
  /** Patches on the main hand that change how people fight. */
  ways?: readonly Way[];
  board?: SewnId;
}
const BOOTS = ['leather_boots', 'clover_boots', 'ember_clogs'] as const;
const among = <T>(all: readonly T[], value: unknown): value is T => (all as readonly unknown[]).includes(value);
export function feelOf(value: unknown): Feel | null {
  if (typeof value !== 'object' || value === null) return null;
  let { weapon, offhand, pendant, boots, joints, suns = [], turns = [], tops = 0, ways = [], board } = value as Record<string, unknown>;
  if (!Array.isArray(turns) || !turns.every(t => among(TURNS, t))) return null;
  // What was made for the kind of gear from before: its pendant's element goes on the weapon.
  if (SPIRIT.on) {
    const e = among(CHOICES.pendant, pendant) && pendant ? ELEMENTS[pendant] : undefined;
    // A whole board has its elements on it already, and its own gear.
    if ((e || offhand) && among(SEWN_IDS, board)) return sewnFeel(board);
    if (e) { turns = [...turns as Turn[], `${e}.weapon`]; pendant = 'yellow_pendant'; }
    offhand = null;
    if (typeof joints === 'object' && joints !== null) joints = Object.fromEntries(Object.entries(joints).filter(([j, p]) => p !== 'buckle' && (!Object.hasOwn(JOINTS, j) || jointsNow().includes(j as JointId))));
  }
  if (!among(CHOICES.weapon, weapon) || !among(CHOICES.offhand, offhand) || !among(CHOICES.pendant, pendant) || !among(BOOTS, boots) || typeof joints !== 'object' || joints === null || !Array.isArray(suns) || !suns.every(s => among(SUNS, s)) || !among([0, 1, 2], tops) || !Array.isArray(ways) || !ways.every(w => among(WAYS_TO, w)) || (board !== undefined && !among(SEWN_IDS, board))) return null;
  const all = Object.entries(joints).filter(([, patch]) => patch !== undefined);
  return all.every(([joint, patch]) => Object.hasOwn(JOINTS, joint) && among(PATCHES, patch)) ? { weapon, offhand, pendant, boots, joints: Object.fromEntries(all), suns: SUNS.filter(s => (suns as unknown[]).includes(s)), ...((turns as unknown[]).length && { turns: [...new Set(turns as Turn[])] }), ...(tops && { tops }), ...((ways as unknown[]).length && { ways: WAYS_TO.filter(w => (ways as unknown[]).includes(w)) }), ...(board !== undefined && { board }) } : null;
}

interface Want { patch: Patch; from: WearSlot; to: WearSlot }
/** The squares beside a piece. */
const beside = (placed: Placed) => cellsOf(placed).flatMap(([x, y]) => WAYS.map(([dx, dy]) => [x + dx, y + dy] as const));
/** Every way to lay an item so that one of its squares is on one of these. */
function* onto(item: ItemId, spots: readonly (readonly [number, number])[]): Generator<Placed> {
  const seen = new Set<string>();
  for (const [x, y] of spots) for (let turn = 0; turn < 4; turn++) for (const [cx, cy] of cellsOf({ item, x: 0, y: 0, turn })) {
    const placed = { item, x: x - cx, y: y - cy, turn }, key = `${placed.x},${placed.y},${turn}`;
    if (!seen.has(key)) { seen.add(key); yield placed; }
  }
}
const rowOf = ({ item, x, y, turn }: Placed) => [item, x, y, turn] as const;
/** The same board with every patch that uses energy connected to the pendant: it finds the spot for the pendant that takes the fewest Glass Beads, and lays those. Nothing else moves or changes. */
function connected(board: Board): Board {
  const dry = (b: Board) => { const { off } = work(b); return [...off].flatMap(([id, by]) => (id === by ? [id] : [])); };
  if (!SPIRIT.on || !dry(board).length) return board;
  const at = board.pieces.findIndex(p => wornIn(p.item) === 'pendant'), last = board.pieces.length, was = doing(board, last, true);
  let best = board, least = Infinity;
  for (const pendant of at < 0 ? [] : [board.pieces[at]!, ...onto(board.pieces[at]!.item, Array.from({ length: FIELD * FIELD }, (_, i) => [i % FIELD, Math.floor(i / FIELD)] as const))]) {
    if (!cellsOf(pendant).every(c => c[0] >= 0 && c[1] >= 0 && c[0] < FIELD && c[1] < FIELD && !board.pieces.some((p, i) => i !== at && cellsOf(p).some(o => String(o) === String(c))))) continue;
    let pieces = board.pieces.map((p, i) => (i === at ? pendant : p)), left = dry(boardWith(pieces.map(rowOf)));
    while (left.length && pieces.length - last < Math.min(least, 6)) {
      const beads = way(pieces, left);
      if (!beads) break;
      pieces = [...pieces, ...beads]; left = dry(boardWith(pieces.map(rowOf)));
    }
    const beads = pieces.length - last;
    if (left.length || beads >= least) continue;
    const next = boardWith(pieces.map(rowOf));
    if (doing(next, last, false) !== was) continue;
    best = next; least = beads;
    if (!beads) break;
  }
  return best;
}
/** The fewest Glass Beads from what has energy to one of these, or null if there is no way. */
function way(pieces: readonly Placed[], to: readonly number[]): Placed[] | null {
  const taken = new Map(pieces.flatMap((p, id) => cellsOf(p).map(c => [String(c), id] as const))), { flows } = work(boardWith(pieces.map(rowOf))), source = pieces.findIndex(p => energyIn(p.item) !== null), from = new Map<string, readonly [number, number] | null>();
  const next = [...new Set([source, ...flows.map(f => f.to)])].flatMap(id => cellsOf(pieces[id]!)).map(c => { from.set(String(c), null); return c as readonly [number, number]; });
  for (const c of next) for (const [dx, dy] of WAYS) {
    const n = [c[0] + dx, c[1] + dy] as const, key = String(n), there = taken.get(key);
    if (n[0] < 0 || n[1] < 0 || n[0] >= FIELD || n[1] >= FIELD || from.has(key)) continue;
    if (there !== undefined) {
      if (!to.includes(there)) continue;
      const beads: Placed[] = [];
      for (let b: readonly [number, number] | null | undefined = c; b && from.get(String(b)); b = from.get(String(b))) beads.push({ item: 'glass_bead', x: b[0], y: b[1], turn: 0 });
      return beads.length ? beads : null;
    }
    from.set(key, c); next.push(n);
  }
  return null;
}
/** Whether everything on it does what was asked, and nothing more. */
function does(pieces: readonly Placed[], wants: readonly Want[], pendant: boolean): boolean {
  const { cores } = work(boardWith(pieces.map(rowOf)), true), patches = pieces.length - wants.length;
  if (pendant && !cores.weapon?.element) return false;
  return wants.every(({ from, to }, i) => {
    const id = patches + i, on = Object.entries(cores).filter(([, core]) => core.added.some(a => a.from === id)).map(([slot]) => slot);
    if (on.length !== 2 || !on.includes(from) || !on.includes(to)) return false;
    // The one in front gains, and the one behind pays or sets it off.
    const back = cores[from]!.added.find(a => a.from === id)!;
    return back.pays !== undefined || back.sets !== undefined || back.joins !== undefined;
  });
}
/** Whether a patch can do anything there at all, known at once: nothing makes a combo ready sooner, and Woven Boots have no strength of their own. */
const helps = ({ patch, to }: Want, boots: ItemId) => !(patch === 'queen_bee' && to === 'weapon' && !SPIRIT.on) && !(to === 'boots' && boots === 'leather_boots' && (patch === 'firefly' || patch === 'bramble_thorn'))
  // A pendant has no strength of its own: it can only be filled.
  && !(to === 'pendant' && patch !== 'queen_bee' && patch !== 'quick_feather');
/** Boards to look at before it gives up. Most are found within a hundred. */
const MOST = 6000;
const found = new Map<string, Board | null>();
/** A board where all of this works, or null if there is none: a Queen Bee does nothing for a main hand, for example. */
export function boardOfFeel(feel: Feel): Board | null {
  const board = withSpots('off', () => plainBoard(feel));
  if (!board || SPOTS.on === 'off') return board;
  // All of these boards were laid for gear without spots.
  const known = respotted.get(board);
  if (known?.on === SPOTS.on) return known.board;
  const now = resewn(board, 'off');
  respotted.set(board, { on: SPOTS.on, board: now });
  return now;
}
const respotted = new WeakMap<Board, { on: SpotsOn; board: Board }>();
function plainBoard(feel: Feel): Board | null {
  const { board: whole } = unsewn(feel);
  if (whole) return sewnBoard(whole);
  const key = JSON.stringify([feel.weapon, feel.offhand, feel.pendant, feel.boots, ...JOINT_IDS.map(j => feel.joints[j] ?? null), feel.suns ?? [], feel.turns ?? [], feel.tops ?? 0, feel.ways ?? []]), old = found.get(key);
  if (old !== undefined) return old;
  const made = (feel.turns ?? []).reduce<Board | null>((b, turn) => b && turned(b, turn), search(feel)), topped = Array.from({ length: feel.tops ?? 0 }).reduce<Board | null>(b => b && shine(b, 'spinning_top'), made), grown = WAYS_TO.filter(w => feel.ways?.includes(w)).reduce<Board | null>((b, way) => b && shine(b, way), topped);
  const sunny = SUNS.filter(s => feel.suns?.includes(s)).reduce<Board | null>((b, sun) => b && shine(b, sun), grown), board = sunny && connected(sunny);
  found.set(key, board);
  return board;
}
/** What everything on a board does for something else, but for what comes from `last` on. It goes by how the board is once it is connected. */
const doing = (board: Board, last: number, wired = true) => { const { cores, off } = work(board, wired); return JSON.stringify([Object.entries(cores).map(([slot, c]) => [slot, c.added.filter(a => a.from < last && !a.element).map(a => `${a.from} ${a.does} ${a.pays ?? a.sets ?? a.setBy ?? a.joins ?? ''}`).sort()]).sort(), off.size]); };
const has = (board: Board, to: WearSlot, e: Element) => { const core = work(board, true).cores[to]; return !!core && (core.elements.includes(e) || !!core.embers?.includes(e)); };
/** The same board with an element patch beside this piece, that changes nothing else. The greater one if it fits, since a lesser one on a weapon only works on its Finisher, and these pages are there to show what an element does. */
function turned(board: Board, turn: Turn): Board | null {
  const [e, to] = turn.split('.') as [Element, 'weapon' | 'boots'], last = board.pieces.length, was = doing(board, last), at = board.pieces.find(p => wornIn(p.item) === to);
  if (at) for (const patch of [...onto(`greater_${e}`, beside(at)), ...onto(`${e}_patch`, beside(at))]) {
    if (cellsOf(patch).some(([x, y]) => x < 0 || y < 0 || x >= FIELD || y >= FIELD || board.pieces.some(p => cellsOf(p).some(c => c[0] === x && c[1] === y)))) continue;
    const next = boardWith([...board.pieces, patch].map(rowOf));
    if (has(next, to, e) && doing(next, last) === was) return next;
  }
  return null;
}
/** The same board with one of these where it helps the most and stops nothing: a Sun Button at the main hand if that has room, and a Sunflower beside as much as it can. */
function shine(board: Board, sun: Sun | Way | 'spinning_top'): Board | null {
  const last = board.pieces.length, was = doing(board, last);
  let best: Board | null = null, most = 0;
  for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) for (let turn = 0; turn < 4; turn++) {
    const laid = { item: sun, x, y, turn }, under = cellsOf(laid);
    if (under.some(([a, b]) => a < 0 || b < 0 || a >= FIELD || b >= FIELD || board.pieces.some(p => cellsOf(p).some(c => c[0] === a && c[1] === b)))) continue;
    const next = boardWith([...board.pieces, laid].map(rowOf)), { cores, areas } = work(next, true);
    const good = sun === 'sunflower' ? areas.find(a => a.from === last)?.feels.length ?? 0 : cores.weapon?.added.some(a => a.from === last) ? 3 : cores.offhand?.added.some(a => a.from === last) ? 2 : cores.pendant?.added.some(a => a.from === last) ? 1 : 0;
    if (good > most && doing(next, last) === was) { best = next; most = good; }
  }
  return best;
}
function search(feel: Feel): Board | null {
  const { weapon, offhand, pendant, boots, joints } = feel;
  const wants: Want[] = JOINT_IDS.flatMap(j => (joints[j] ? [{ patch: joints[j], ...JOINTS[j] }] : []));
  if (wants.some(w => !helps(w, boots)) || wants.filter(w => w.patch === 'buckle').length > 1 || (takesBoth(weapon) && offhand) || (!offhand && wants.some(w => w.from === 'offhand' || w.to === 'offhand')) || (!pendant && wants.some(w => w.from === 'pendant' || w.to === 'pendant'))) return null;
  const gear: ItemId[] = [weapon, ...(offhand ? [offhand] : []), boots, ...(pendant ? [pendant] : [])];
  // Each piece takes only so many arrows. The one behind a patch gives one only to a Buckle.
  const arrows = (item: ItemId) => wants.filter(w => w.to === wornIn(item) || (w.patch === 'buckle' && w.from === wornIn(item))).length + (pendant && item === weapon && !SPIRIT.on ? 1 : 0) + (feel.turns ?? []).filter(t => t.endsWith(`.${wornIn(item)}`)).length;
  if (gear.some(item => arrows(item) > linksOf(item))) return null;
  let steps = 0;
  /** What still has to be laid comes one after another: each patch beside the main hand, whoever is at its other end beside it, then the rest. */
  const place = (laid: ReadonlyMap<string, Placed>, at: number): Placed[] | null => {
    if (steps > MOST) return null;
    const pieces = [...laid.values()], free = (placed: Placed) => {
      // A pocket goes under every patch, and pieces that people wear lie on the field itself.
      const taken = new Set(pieces.flatMap(cellsOf).map(String));
      return cellsOf(placed).every(c => c[0] >= 0 && c[1] >= 0 && c[0] < 7 && c[1] < 7 && !taken.has(String(c)));
    };
    const want = wants[at];
    if (want) {
      const other = want.from === 'weapon' ? want.to : want.from, item = gear.find(g => wornIn(g) === other)!, there = laid.get(item);
      for (const patch of onto(want.patch, beside(laid.get(weapon)!))) {
        if (!free(patch)) continue;
        const next = new Map(laid).set(`patch${at}`, patch);
        if (there) { if (joins(next, at)) { const all = place(next, at + 1); if (all) return all; } continue; }
        for (const placed of onto(item, beside(patch))) {
          if (!free(placed) || cellsOf(placed).some(c => cellsOf(patch).some(p => String(p) === String(c)))) continue;
          const more = new Map(next).set(item, placed);
          if (!joins(more, at)) continue;
          const all = place(more, at + 1);
          if (all) return all;
        }
      }
      return null;
    }
    const left = gear.find(g => !laid.has(g));
    if (left) {
      const spots = left === pendant && !SPIRIT.on ? beside(laid.get(weapon)!) : Array.from({ length: 49 }, (_, i) => [i % 7, Math.floor(i / 7)] as const);
      for (const placed of onto(left, spots)) {
        if (!free(placed)) continue;
        const all = place(new Map(laid).set(left, placed), at);
        if (all) return all;
      }
      return null;
    }
    steps++;
    const all = order(laid), board = boardWith(all.map(rowOf));
    return does(all, wants, !!pendant && !SPIRIT.on) && all.every(p => fits({ ...board, pieces: board.pieces.filter(o => o.item !== p.item || o.x !== p.x || o.y !== p.y) }, p)) ? all : null;
  };
  const order = (laid: ReadonlyMap<string, Placed>) => [...gear.flatMap(g => laid.get(g) ?? []), ...wants.flatMap((_, i) => laid.get(`patch${i}`) ?? [])];
  /** Whether this one patch does its thing already, with what lies there so far. */
  const joins = (laid: ReadonlyMap<string, Placed>, at: number) => ++steps < MOST && does(order(laid), wants.slice(0, at + 1), false);
  for (const turn of [0, 1, 2, 3]) for (const [x, y] of [[2, 2], [3, 2], [2, 1], [3, 3]] as const) {
    const at: Placed = { item: weapon, x, y, turn };
    if (cellsOf(at).some(c => c[0] > 6 || c[1] > 6)) continue;
    const all = place(new Map([[weapon, at]]), 0);
    if (all) return boardWith(all.map(rowOf));
    if (steps > MOST) return null;
  }
  return null;
}

const prepared = new WeakSet<Player>();
/** Everything to choose from is in the bag before anybody looks. */
export function prepareFeel(adventure: Adventure, player: Player) {
  for (const recipe of WITH_NEEDLE) adventure.learn(recipe);
  const has = [...new Set<ItemId | null>(['needle', ...BOOTS, ...choicesNow('weapon'), ...choicesNow('offhand'), ...choicesNow('pendant')])].filter(item => item !== null);
  // What these would teach by themselves, such as whetstones for a sickle, is known already, so that no scroll covers the fight.
  for (const recipe of has.flatMap(item => FROM_PARTS[item] ?? [])) adventure.learn(recipe);
  // The largest backpack comes first, because all of the gear fills a bag without one: food for a fight then lay on the ground.
  if (!adventure.bag(player).golden_backpack) adventure.give(player, { golden_backpack: 1 });
  const all = Object.fromEntries([...has.map(item => [item, 1]), ...(Object.keys(PIECES) as ItemId[]).filter(item => isPatch(item) && !isOnTrial(item) && !(SPIRIT.on && item === 'buckle')).map(item => [item, pieceOf(item)!.most ?? 6])]) as Items, bagNow = adventure.bag(player), again = prepared.has(player);
  prepared.add(player);
  // Whoever is dressed again, as with other friends beside them, only gets what they miss and have room for. All of it once more would lie on the ground.
  adventure.give(player, Object.fromEntries(listItems(all).map(([item, many]) => [item, many - (bagNow[item] ?? 0)] as const).filter(([item, many]) => many > 0 && (!again || roomOf(adventure, player, item) >= many))));
  liftPockets(adventure, player, 11);
  // Looked at already, so that the bag opens at the patchwork.
  bag.ask!(adventure, player, { old: [...recipesOf(true)] });
}
/** Puts all of it on, but for the slots that someone emptied. Nothing that was still waiting from before goes on. */
const begun = new WeakSet<Player>();
export function wearFeel(adventure: Adventure, player: Player, feel: Feel, bare: readonly WearSlot[] = []) {
  const board = boardOfFeel(feel);
  if (!board) return;
  if ((RUN_BOARDS as readonly (string | null | undefined)[]).includes(feel.board)) { const has = adventure.bag(player); adventure.give(player, Object.fromEntries(listItems(RUN_PATCHES).flatMap(([item, many]) => (many > (has[item] ?? 0) ? [[item, many - (has[item] ?? 0)]] : [])))); }
  // One of them is larger than any that people can have.
  // The first patch with energy is tried with as many pockets as people have when their first pendant comes, because all of them lie there by themselves.
  liftPockets(adventure, player, feel.board === 'first_energy' ? board.spaces.length : Math.max(MOST_POCKETS, board.spaces.length));
  setLinked(adventure, player, feel.board !== 'first_energy');
  lay(adventure, player, { ...board, pieces: board.pieces.filter(p => !bare.some(slot => slot === wornIn(p.item))) });
  // The first setup takes the place of gear that nobody chose.
  if (!begun.has(player)) { begun.add(player); forgetLast(adventure, player); }
  calmDown(player);
  for (const slot of ['offhand', 'pendant'] as const) readyAgain(adventure, player, slot);
}
