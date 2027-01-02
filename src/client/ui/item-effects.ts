// What every item that isn't a patch does, as data for effect.ts: weapons with their combo and right click, boots, pendants, food, tools, and where materials come from.
// As in effects.ts there are no texts here. Numbers, sources and tools are read from the rules, so a changed one shows by itself.
import { THREAD, THREAD_ITEMS, threadLevel, type HigherThread } from '../../rules/golden-thread';
import { manages, secondsFor, TIERS, type Tier } from '../../rules/hardness';
import { HOOK_IN } from '../../rules/features/halberd';
import { HEALS_MORE, SONG, SONGS } from '../../rules/songs';
import { ARRIVES, CRACKS, DASHES as TO_GHOST, GHOST, MARK, PASSES } from '../../rules/features/nightglass-shield';
import { COPIES, FIGURE, SWITCHES } from '../../rules/features/daggers';
import { AXES, BETTER as WOOD_FINDS, findOf, axeFor, RARITIES, WOOD_IDS, WOODS, type AxeId } from '../../rules/chopping';
import { rightOf } from '../../rules/clicks';
import { AT_HOME, HOME_IDS, HOMES, STARLIT, TRINKETS, type HomeId, type TrinketId } from '../../rules/planters';
import { cropFrom, cropInfo, lovesShade, OLD_CROPS, CROP_IDS, PAILS, RAIN_CHAIN, type PailId, SICKLES, type SickleId, WATER, WILD_KINDS, WILD_CROPS, type WildKind } from '../../rules/crops';
import { FARM_ONLY } from '../../rules/plenty';
import { POT } from '../../rules/dishes';
import { BUFFS, CALM_HEALS, foodWith, GLOWS, isEdible, NIGHT_CRITS, type BuffId, type Buffs, type FoodId } from '../../rules/food';
import { DASH } from '../../rules/config';
import { SALT } from '../../rules/cooks';
import { FIXED, isSeason, seasonParts, type Season } from '../../rules/spices';
import { GREAT, HUGE, BOW, volleys } from '../../rules/features/bow';
import { ROOTS } from '../../rules/features/greatbow';
import { HOP } from '../../rules/features/crossbow';
import { MAGPIE } from '../../rules/features/magpie';
import { SHELL } from '../../rules/features/shell';
import { STARS } from '../../rules/features/stars';
import type { SlotBuild } from '../../rules/features/build';
import { isWeapon, moveIn, WEAPONS, type Weapon, type WeaponName } from '../../rules/features/combat';
import { BEE } from '../../rules/features/bee';
import { SOFTENS, WHIRLS } from '../../rules/features/larder';
import { isTreasure, type Treasure } from '../../rules/features/camp-grounds/treasures';
import { RARE_KINDS } from '../../rules/features/rares';
import { DROPS, INGREDIENTS_OF, RARE_DROPS, TROPHIES } from '../../rules/features/drops';
import { LIFE, LIGHTNING, THROW as CAST } from '../../rules/features/elements';
import { GLOW } from '../../rules/features/glow';
import { TOSS } from '../../rules/features/greatsword';
import { beamHeals, SICKLE, STAFF, sweepHeals, WAVES_OF_LIGHT, HARP } from '../../rules/features/healing';
import { IMP_KIND_IDS, plainOf as kindNow } from '../../rules/features/kinds';
import { GIANT_NAMES, type GiantId } from '../../rules/features/one-attack';
import { BOLTS, CHARGED, grown, SPARKS, widthOf, type BoltWay } from '../../rules/features/magic-bolt';
import { KNIVES } from '../../rules/features/offhands';
import { ARC, BURST, HOOK, LEAP, PETALS, RAIN } from '../../rules/features/right-clicks-more';
import { cutsOf, SLAM, THROW } from '../../rules/features/right-clicks';
import { isThrown, ownGrudge, throwGrudge, THROWS } from '../../rules/features/shield';
import { LUNGE, RUSH, stabsOf } from '../../rules/features/spear';
import { STORM } from '../../rules/features/storm-staff';
import { HEART_KINDS } from '../../rules/features/health';
import { FEATHER, TOLL } from '../../rules/features/tiers';
import { fullAt, turnsOf } from '../../rules/features/twirl';
import { GUARDED, HELPING, targetOf } from '../../rules/helping';
import { DEEPER, energyIn, itemInfo, powerIn, RECIPE_IDS, RECIPES, type ItemId } from '../../rules/items';
import { BETTER as ROCK_FINDS, CLOVER, FINDS as OUT_OF_ROCKS, ORES, PICKS, type Ore, type PickId } from '../../rules/mining';
import { ELEMENTS, isPatch, pieceOf, waitWith, type Element } from '../../rules/patchwork';
import { POWER_INFO } from '../../rules/powers';
import { powerSays } from '../powers';
import { RELEASES, SPIRIT } from '../../rules/spirit';
import { PENDANTS, TANK } from '../../rules/tank-trial';
import { HOMEWARD } from '../../rules/features/homeward';
import { effectLines, linesOf, plainLines, plainOf, upper, type Does, type Effect, type Price, type Shape, type Stat } from './effect';
import { patchEffects, releaseEffects, rightTriggers } from './effects';
import { numbersOf, plain, powerOf } from './numbers';

const stat = (what: Stat, by: number, flat = false): Does => ({ k: 'stat', stat: what, by, ...(flat && { flat: true as const }) });
const damage = (much: number): Does => ({ k: 'damage', much });

// ---- main hands ----

/** What each song of the Moonwood Harp does to whoever hears it: something good for friends, and the opposite for enemies. The Healing Song makes you heal more instead. */
const songs = (more: Pick<Effect, 'lasts'>): Effect[] => SONGS.flatMap(({ id, much, foes }): Effect[] => {
  if (id === 'heal') return [{ when: 'song_heal', does: stat('mended', much), to: 'group', ...more }, { when: 'plays_heal', does: stat('healing', HEALS_MORE) }];
  const when = `song_${id}` as const, does = (good: number, bad: number) => (id === 'run' ? [stat('walk', good), stat('walk', -bad)] : id === 'dance' ? [stat('attack', good), stat('attack', -bad)] : [stat('taken', -good), stat('taken', bad)]) as [Does, Does], [good, bad] = does(much, foes);
  return [{ when, does: good, to: 'group', ...more }, { when, does: bad, to: 'hit', ...more }];
});

/** Whom a hit of this weapon reaches. Those that shoot or cast have no arc, so they are listed. */
function shapeOf(name: WeaponName, move: number): Shape {
  const weapon: Weapon = WEAPONS[name], own = weapon.moves[move]!;
  if (own.throws || name === 'cloud_staff') return 'way';
  if (name === 'bloom_staff' || name === 'moonwood_lantern') return 'aimed';
  if (name === 'ramhorn_bow' || name === 'willow_bow') return move === weapon.moves.length - 1 ? 'way' : 'first';
  if (name === 'emberwood_crossbow') return 'first';
  if (name === 'emberwood_greatbow') return 'way';
  if (own.ahead ?? weapon.ahead) return 'circle';
  if (own.line ?? weapon.line) return 'line';
  return (own.arc ?? weapon.arc) >= Math.PI ? 'around' : 'front';
}
/** The hits of a combo by whom they reach, the usual ones first. */
export function reachesOf(name: WeaponName): { shape: Shape; hits: number[] }[] {
  const all: { shape: Shape; hits: number[] }[] = [];
  WEAPONS[name].moves.forEach((_, i) => { const shape = shapeOf(name, i), same = all.find(o => o.shape === shape); if (same) same.hits.push(i + 1); else all.push({ shape, hits: [i + 1] }); });
  return all;
}
/** How far each hit of a combo reaches, in tiles. */
export function rangesOf(name: WeaponName, bigger = 1): number[] {
  const weapon: Weapon = WEAPONS[name];
  return weapon.moves.map((move, i) => ((move.reach ?? weapon.reach) + (shapeOf(name, i) === 'circle' ? move.ahead ?? weapon.ahead ?? 0 : 0)) * bigger);
}
/** What the combo of a weapon does besides its damage. */
export function comboEffects(name: WeaponName, piece: SlotBuild = plain(name as ItemId)): Effect[] {
  const weapon: Weapon = WEAPONS[name], { bigger, efficacy } = piece, power = powerOf(piece), last = weapon.moves.length, reaches = reachesOf(name), finisher = 'finisher' as const, life = 'life' as const;
  const areas = reaches.map(({ shape, hits }): Effect => ({ ...(reaches.length > 1 && { when: hits.length === 1 && hits[0] === last ? finisher : { hits, ...(hits.at(-1) === last && { last: true as const }) } }), does: { k: 'area', shape } }));
  const glow: Effect = { with: life, when: finisher, does: stat('damage', GLOW.stronger - 1), to: name === 'cloud_staff' || name === 'moonwood_lantern' ? 'friends' : name === 'harvest_sickle' ? 'weakest' : 'friend', lasts: GLOW.lasts };
  /** What heals friends by itself says so without a word about Life. */
  const own = HELPING.bare ? {} : { with: life }, told = numbersOf(piece).heals ? { told: true as const } : {}, target: Effect = { does: { k: 'target', at: targetOf(name as ItemId, 'left', piece.elements.includes(life)) } };
  const more = ((): Effect[] => {
    switch (name) {
      case 'moonsliver': return [{ when: finisher, does: damage(weapon.moves[last - 1]!.damage * power * FEATHER.part), to: 'missed', within: FEATHER.far * bigger + FEATHER.past }];
      case 'bellringer': return [{ when: finisher, does: damage(weapon.moves[last - 1]!.damage * power * TOLL.part), to: 'missed', within: TOLL.far * bigger }, { when: finisher, does: { k: 'stun' }, to: 'all', within: TOLL.far * bigger, lasts: TOLL.stuns * efficacy }];
      case 'willow_bow': return [{ when: finisher, does: { k: 'push' }, to: 'hit' }];
      case 'emberwood_crossbow': return [{ when: finisher, does: damage(weapon.moves[last - 1]!.damage * power * HUGE.part), to: 'others', within: HUGE.wide * bigger }, { when: finisher, does: { k: 'move', far: weapon.moves[last - 1]!.kicks ?? 0, back: true } }];
      case 'emberwood_greatbow': return [{ does: { k: 'harder', by: GREAT.harder, most: GREAT.harder * GREAT.most } }, { when: finisher, does: { k: 'push' }, to: 'hit' }];
      case 'ramhorn_bow': return [{ when: { hits: [2] }, does: { k: 'arrows', many: 2 } }, { when: finisher, does: { k: 'arrows', many: BOW.three.length } }, { when: finisher, does: { k: 'fewer', part: BOW.thirds } }];
      case 'bloom_staff': return [{ ...own, ...told, does: { k: 'blows', each: STAFF.pulses.map(p => p.heals * power * beamHeals()), heals: true }, to: 'friend' }, { with: life, when: 'nobody', does: { k: 'heal', part: STAFF.self / beamHeals(), of: 'that' } }, glow];
      case 'cloud_staff': return [{ ...own, ...told, does: { k: 'blows', each: WAVES_OF_LIGHT.map(w => w.heals * power), heals: true }, to: 'friends' }, { with: life, when: 'hit', does: { k: 'blows', each: WAVES_OF_LIGHT.map(w => w.back), heals: true }, to: 'you' }, glow];
      case 'moonwood_lantern': return [{ does: { k: 'hops', many: HARP.throws[0]!.hops - 1 } }, { when: finisher, does: { k: 'hops', many: HARP.throws.at(-1)!.hops - 1 } }, { ...own, ...told, does: { k: 'blows', each: HARP.throws.map(t => t.heals * power), heals: true }, to: 'friends' }, { does: { k: 'heal', part: HARP.self, of: 'that' }, to: 'you' }, ...songs({ lasts: SONG.lasts * efficacy }), glow];
      case 'harvest_sickle': return [{ ...own, ...told, when: finisher, does: { k: 'heal', much: sweepHeals() * power }, to: 'weakest', within: SICKLE.reach, if: 'hits' }, { with: life, when: finisher, does: { k: 'heal', much: SICKLE.heals * power }, to: 'you', if: 'hits' }, glow];
      case 'nightglass_halberd': return [{ when: { hits: [2, 3, 5] }, does: { k: 'pull' }, to: 'hit' }];
      case 'nightglass_shield': return [{ when: finisher, does: damage(weapon.moves[last - 1]!.damage * power * CRACKS.part), to: 'all', within: CRACKS.wide * bigger, per: { taken: CRACKS.most } }, { when: finisher, does: { k: 'stun' }, to: 'all', within: CRACKS.wide * bigger, lasts: CRACKS.stuns * efficacy, if: { taken: CRACKS.most } }];
    }
    return [];
  })();
  // More elements than anything else takes, and stronger ones.
  const { takes, imbues } = (SPIRIT.on && pieceOf(name as ItemId)) || {}, holds: Effect[] = [...(takes && takes > ELEMENTS.each ? [{ does: { k: 'elements', many: takes } } satisfies Effect] : []), ...(imbues ? [{ does: stat('imbued', imbues) } satisfies Effect] : [])];
  return [target, ...holds, ...areas, ...(weapon.tip ? [{ does: { k: 'tip', from: weapon.tip.from, by: weapon.tip.harder - 1 } } satisfies Effect] : []), ...(weapon.moves[0]!.back ? [{ does: { k: 'behind', by: weapon.moves[0]!.back - 1 } } satisfies Effect] : []), ...more];
}

/** The two damages of the Silver Staff's right click: pressed, and charged all the way. */
function boltDamage(way: BoltWay | null, bigger: number, power: number): Effect[] {
  return ([[STORM.quick, 0, 'tap'], [STORM.damage[1], 1, { held: STORM.full }]] as const).map(([much, charge, when]): Effect => (way?.pours
    ? { when, does: damage(much * way.pours.part * power), to: 'first', within: grown(way.pours.far, charge) * bigger, over: way.pours.lasts }
    : { when, does: damage(much * (way?.part ?? 1) * power), to: way?.through ? 'way' : 'first', within: STORM.reach * bigger }));
}
/** What else it does with an element. all: beside those of the other elements, where the two damages are those without one. */
function boltEffects(e: Element | null, bigger: number, all = false): Effect[] {
  const way = BOLTS[e ?? 'none'], on = e ? { with: e } : {}, full = { held: STORM.full };
  if (!way) return [{ ...on, does: { k: 'jumps', many: STORM.jumps } }, { ...on, when: full, does: { k: 'stack', state: 'lightning', many: SPARKS.more + 1 }, to: 'hit' }];
  const { pours, seeks, carries, stays, bursts, waits } = way, wide = stays ? grown(stays.wide, 1) * bigger : 0, during = stays && { over: stays.lasts };
  // Alone it says what its own first hit does, so everything after that is a part of that one.
  const of = (part: number): Effect['does'] => ({ k: 'damage', part: part / (all ? 1 : way.part), of: 'hit' });
  // What spares the others says so for each of the two.
  const spared = (part: number, where: Pick<Effect, 'within' | 'over'>): Effect[] => (stays?.others ? [{ does: of(part), to: 'first', ...(where.over && { over: where.over }) }, { does: of(part * stays.others), to: 'others', ...where }] : [{ does: of(part), to: 'all', ...where }]);
  const hard = pours ?? stays;
  const does: Effect[] = [
    ...(pours && all ? [{ does: { k: 'damage', part: pours.part, of: 'hit' }, to: 'first', within: grown(pours.far, 1) * bigger, over: pours.lasts } satisfies Effect] : []),
    ...(pours && e ? [{ does: { k: 'damage', part: all ? pours.part * pours.others : pours.others, of: 'hit' }, to: 'cone' } satisfies Effect] : []),
    ...(all && e && !pours ? [{ does: of(way.part), to: way.through ? 'way' : 'first' } satisfies Effect] : []),
    ...(seeks ? [{ does: { k: 'seeks' } } satisfies Effect] : []),
    ...(carries ? [{ does: { k: 'carries' }, to: 'hit' } satisfies Effect, { does: of(carries.part), to: 'hit', every: carries.every } satisfies Effect] : []),
    ...(stays?.pulls ? [{ does: { k: 'draws' }, to: 'all', within: wide } satisfies Effect] : []),
    ...(stays?.shoots ? [{ does: { k: 'rays', many: Math.round(stays.lasts / grown(stays.every, 1)), part: stays.part / (all ? 1 : way.part) }, to: 'all', within: wide, ...during } satisfies Effect] : []),
    ...(stays && !stays.shoots ? spared(stays.part, { within: wide, ...during }) : []),
    ...(stays?.heals ? [{ does: { k: 'heal', much: grown(stays.heals, 1) * stays.lasts / grown(stays.every, 1) }, to: 'group', within: wide, ...during } satisfies Effect] : []),
    ...(e && hard?.stacks && hard.more ? [{ when: full, does: { k: 'stack', state: e, many: grown(hard.stacks, 1) }, to: 'first' } satisfies Effect, { when: full, does: { k: 'stack', state: e, many: grown(hard.more, 1) }, to: 'others' } satisfies Effect] : []),
    ...(bursts ? [...(stays ? spared(bursts.part, { within: widthOf(way, 0) * bigger }) : [{ does: of(bursts.part), to: 'others', within: widthOf(way, 0) * bigger } satisfies Effect]), { when: full, does: stat('burst', CHARGED.bursts - 1) } satisfies Effect] : []),
    ...(waits && all ? [{ does: stat('cooldown', waits - 1), bad: true } satisfies Effect] : []),
  ];
  return does.map(o => ({ ...on, ...o }));
}
const ELEMENT_IDS: readonly Element[] = ['fire', 'lightning', 'life', 'wind', 'shadow', 'radiance'];

/** What the right click does. piece: with what is attached to it. elements: also what each element would do that isn't on it. */
export function rightEffects(item: ItemId, piece: SlotBuild = plain(item), elements: 'all' | 'own' = 'own'): Effect[] {
  const all = rightDoes(item, piece, elements);
  return all.length ? [{ does: { k: 'target', at: targetOf(item, 'right', item === 'storm_staff' ? piece.element === 'life' : piece.elements.includes('life')) } }, ...all] : all;
}
/** A shield that flies past friends protects them. */
const passing = ({ efficacy }: SlotBuild): Effect => ({ does: stat('taken', -GUARDED.much), to: 'beside', lasts: GUARDED.lasts * efficacy });
function rightDoes(item: ItemId, piece: SlotBuild, elements: 'all' | 'own'): Effect[] {
  if (!isWeapon(item)) return [];
  const { special }: Weapon = WEAPONS[item], { bigger, efficacy, quicker } = piece, power = powerOf(piece), hit = damage((special?.damage ?? 0) * power), reach = (special?.reach ?? 0) * bigger;
  if (isThrown(item)) {
    const own = THROWS[item];
    return [{ does: hit, to: 'way', within: own.far * bigger }, { does: { k: 'back', part: own.back } }, ...(own.pulls ? [{ does: { k: 'fetches' }, to: 'hit' } satisfies Effect] : []), passing(piece), { does: { k: 'grudge', much: throwGrudge(item, piece.grudge), per: 'times' } }, { does: { k: 'away' }, bad: true }];
  }
  switch (item) {
    case 'thorn_sword': return [{ does: { k: 'move', far: LEAP.far } }, { does: hit, to: 'line' }];
    case 'moonsliver': return [{ does: hit, to: 'way', within: reach + ARC.past }];
    case 'nightglass_daggers': return [{ does: { k: 'figure', part: COPIES.part }, lasts: FIGURE.stays }, { when: 'again', does: { k: 'switches' }, times: SWITCHES }];
    case 'greatsword': return [{ does: hit, to: 'cone', within: reach }, { does: { k: 'stun' }, to: 'hit', lasts: TOSS.dizzy * efficacy }, { does: { k: 'toss', much: special!.damage * TOSS.part * power }, to: 'hit' }, { does: damage(special!.damage * TOSS.splash * power), to: 'others', within: TOSS.near * bigger }];
    case 'nightglass_halberd': return [{ does: { k: 'hooks' }, to: 'first', within: HOOK_IN.reach * bigger }, { does: { k: 'blows', each: [HOOK_IN.catches, HOOK_IN.lands].map(part => special!.damage * part * power) }, to: 'first' }, { does: { k: 'stun' }, to: 'first', lasts: HOOK_IN.dizzy * efficacy }, { does: hit, to: 'others', within: reach }, { does: { k: 'pull' }, to: 'others' }];
    case 'frostfang': { const { many, each } = turnsOf(quicker); return [{ does: { k: 'spins' }, lasts: fullAt(many, many) - special!.contact }, { does: damage(special!.damage * each * power), to: 'all', within: reach, times: many }]; }
    case 'harvest_sickle': return [{ does: hit, to: 'way', within: THROW.far * bigger, times: cutsOf(quicker) }, { does: { k: 'back', part: 1 }, times: cutsOf(quicker) }];
    case 'acorn_maul': return [{ does: { k: 'pull' }, to: 'all', within: HOOK.wide * bigger }, { does: hit, to: 'hit' }];
    case 'bellringer': return [{ does: { k: 'move', far: SLAM.far } }, { does: hit, to: 'all', within: SLAM.wide * bigger }, { does: damage(special!.damage * SLAM.part * power), to: 'others', within: SLAM.ring * bigger }, { does: { k: 'stun' }, to: 'all', within: SLAM.ring * bigger, lasts: SLAM.stuns * efficacy }, { when: { held: SLAM.full }, does: stat('damage', SLAM.more.damage - 1) }, { when: { held: SLAM.full }, does: stat('range', SLAM.more.ring - 1) }];
    case 'nightglass_shield': return [{ does: hit, to: 'way', within: GHOST.far * bigger }, passing(piece), { does: { k: 'mark' }, to: 'hit', lasts: MARK.lasts }, { when: 'again', does: { k: 'move', far: GHOST.far, after: true } }, { when: 'again', does: damage(moveIn(item, TO_GHOST).damage * power), to: 'way' }, { when: 'again', does: damage(ARRIVES.damage * power), to: 'all', within: ARRIVES.wide * bigger }, { when: 'again', does: { k: 'grudge', much: ARRIVES.grudge + piece.grudge - ownGrudge(item), per: 'times' } }, { when: 'marked', does: damage(MARK.damage * power) }, { when: 'marked', does: { k: 'taunt' }, to: 'them', lasts: MARK.taunts * efficacy }, { does: { k: 'grudge', much: PASSES.grudge + piece.grudge - ownGrudge(item), per: 'times' } }];
    case 'willow_bow': return [{ does: { k: 'arrows', many: BOW.fan.length }, times: volleys().length }, { does: hit, to: 'first', within: WEAPONS[item].reach * bigger }, { does: { k: 'fewer', part: BOW.again } }];
    case 'emberwood_crossbow': return [{ does: { k: 'move', far: HOP.far, back: true } }, { does: { k: 'arrows', many: HOP.fan.length } }, { does: hit, to: 'first', within: reach }, { does: { k: 'fewer', part: HOP.again } }];
    case 'emberwood_greatbow': return [{ does: hit, to: 'way', within: WEAPONS[item].reach * bigger }, { does: { k: 'lines_up', far: ROOTS.wide * bigger }, lasts: ROOTS.holds }, { does: { k: 'harder', by: GREAT.harder, most: GREAT.harder * GREAT.most } }];
    case 'ramhorn_bow': return [{ does: hit, to: 'all', within: RAIN.wide * bigger, times: RAIN.hits, over: RAIN.hits * RAIN.every }];
    case 'bloom_staff': return [{ does: hit, to: 'all', within: reach }, { does: { k: 'push' }, to: 'hit' }, { does: { k: 'negates' }, to: 'group', within: PETALS.near * bigger, lasts: PETALS.lasts * efficacy }, { when: 'stopped', does: hit, to: 'all', within: reach }];
    case 'cloud_staff': return [{ does: hit, to: 'all', within: reach }, { does: { k: 'push' }, to: 'hit' }, { ...(!HELPING.bare && { with: 'life' as const }), does: { k: 'heal', much: BURST.heals * power }, to: 'friends', within: reach }, { with: 'life', does: { k: 'heal', much: BURST.self * power }, to: 'you' }];
    case 'moonwood_lantern': return [{ does: { k: 'songs' } }, { when: 'sung', does: { k: 'heal', much: SONG.chorus.heals * power }, to: 'group', within: SONG.chorus.reach * bigger }, { when: 'sung', does: { k: 'louder' }, to: 'everyone', within: SONG.chorus.reach * bigger, lasts: SONG.chorus.lasts * efficacy }];
    case 'edelweiss_spear': return [1, 2, 3].flatMap((many): Effect[] => {
      const when = many === 1 ? 'tap' as const : { held: RUSH.held[many - 2]! }, far = [LUNGE.one, LUNGE.two, LUNGE.three][many - 1]!;
      return [{ when, does: { k: 'move', far } }, { when, does: { k: 'blows', each: stabsOf(many).map(m => moveIn('edelweiss_spear', m).damage * power) }, to: 'line' }];
    });
    case 'storm_staff': return [...boltDamage(BOLTS[(elements === 'own' && piece.element) || 'none'], bigger, power), ...(elements === 'all' ? ELEMENT_IDS.flatMap(e => boltEffects(e, bigger, true)) : piece.element ? boltEffects(piece.element, bigger) : [...boltEffects(null, bigger), use('bolt')]), ...(rightTriggers(item) ? [] : [{ does: { k: 'no_special' }, bad: true } satisfies Effect])];
  }
  return [];
}
/** A price with what the board does to its cooldown. alone: how long that is with nothing attached. */
export function withPiece(price: Price, piece: { quicker: number; cools?: number } | null | undefined, alone = price.wait): Price {
  if (!price.wait || !alone || !piece) return price;
  const wait = waitWith(price.wait, piece), by = Math.round(wait - alone);
  return { ...price, wait, ...(by && { tone: by < 0 ? 'better' as const : 'worse' as const }) };
}
/** What a right click costs and how long it waits. */
export function rightPriceOf(item: ItemId, element: Element | null = null): Price { const right = rightOf(item); return !right ? {} : { energy: right.costs, wait: right.wait * ((item === 'storm_staff' && BOLTS[element ?? 'none']?.waits) || 1) }; }

// ---- where materials come from ----

type Source = Omit<Extract<Does, { k: 'source' }>, 'k'>;
/** Where each crop grows wild. As in SPOTS in rules/features/wild-crops.ts. */
const WILD_IN: Record<WildKind, 'forest' | 'hollow' | 'mountain'> = {
  wild_dewberry: 'forest', wild_bellsquash: 'forest', wild_starberry: 'forest', wild_elderberry: 'forest', wild_lantern_gourd: 'forest', wild_acorn_squash: 'forest', wild_unicorn_carrot: 'forest',
  wild_moonmorel: 'hollow', wild_bilberry: 'hollow', wild_buckwheat: 'hollow', wild_button_squash: 'hollow', wild_heartbeet: 'hollow', wild_moon_truffle: 'hollow', wild_cloudberry: 'mountain',
};
/** What lies on the ground, as in LYING in rules/features/gathering.ts, and what only comes once. */
const LIES: { readonly [I in ItemId]?: Source } = {
  gem_seed: { from: 'forest' }, branch: { from: 'forest' }, stone: { from: 'water' }, glowcap: { from: 'hollow' }, golden_acorn: { from: 'forest', rarity: 'rare' }, reed: { from: 'water' }, brook_flax: { from: 'brook' }, moon_moss: { from: 'hollow' }, edelweiss: { from: 'mountain' }, cloud_wool: { from: 'mountain' },
  starlit_fruit: { from: 'planters', rarity: 'rare' }, heirloom_seed: { from: 'planters', rarity: 'epic' }, recipe_book: { from: 'cook' }, homeward_button: { from: 'stump' }, spirit_whistle: { from: 'trader' }, deeper_backpack: { from: 'trader' }, flax_backpack: { from: 'trader' }, amber_backpack: { from: 'trader', rarity: 'rare' }, golden_backpack: { from: 'trader', rarity: 'epic' }, moon_piece: { from: 'trader' },
};
type Boss = GiantId;
const bossName = (boss: Boss) => GIANT_NAMES[boss].replace(/^The /, 'the ');
const FIRST: { readonly [I in ItemId]?: Boss } = { ember: 'wartlock', living_thread: 'seamantis', storm_pearl: 'bellwether', spark: 'wartlock' }, OPENS: { readonly [I in ItemId]?: Boss } = { waking_coal: 'wartlock', golden_thimble: 'seamantis', sky_bell: 'bellwether' };
const bare = (name: string) => name.replace(/^the /, '');
/** Several of them. Some are called by what they hold, such as Rose quartz, and that has no plural. */
const rock = (ore: Ore) => ({ name: `${ORES[ore].name.toLowerCase().replace(/ ?rock$/, '')} rocks`.trim() });

/** Whether this world has camps, which then give the treasures that strong enemies drop elsewhere (camp-grounds/treasures.ts). Set by ui/features/rally.ts. */
export const CAMPS_HERE = { on: false };
const CAMPS_WITH: Readonly<Record<Treasure, Source['from']>> = { golden_mane: 'valleycamps', whirl_eye: 'hollowcamps', mountain_heart: 'mountaincamps' };

/** Everywhere that this comes from. */
export function sourcesOf(item: ItemId): Source[] {
  const all: Source[] = [], lies = LIES[item];
  if (lies) all.push(lies);
  // A material that people can also craft, such as branches out of logs.
  if (lies && RECIPE_IDS.some(id => RECIPES[id].makes === item)) all.push({ from: 'bench' });
  for (const wood of WOOD_IDS) {
    const from = { name: bare(WOODS[wood].many) }, needs = axeFor(wood), found = RARITIES.find(r => [0, 0.99].some(chance => findOf(wood, r, chance) === item));
    if (WOODS[wood].gives[item]) all.push({ from, needs }); else if (found) all.push({ from, needs, rarity: found });
  }
  for (const ore of (Object.keys(ORES) as Ore[])) {
    if (ORES[ore].gives[item]) all.push({ from: rock(ore) });
    for (const rarity of ['rare', 'epic'] as const) if ((OUT_OF_ROCKS[ore][rarity] as ItemId) === item) all.push({ from: rock(ore), rarity });
  }
  if (item === 'pale_silk') all.push({ from: 'foes' }, { from: 'veterans' }, { from: 'silks' });
  if (item === 'blue_silk') all.push({ from: 'silks' }, { from: 'elites' });
  if (item === 'violet_silk') all.push({ from: 'silks' }, { from: 'bosses' }, { from: 'champions' }, { from: 'chests' });
  if (item === 'golden_silk') all.push({ from: 'silks' });
  for (const id of CROP_IDS) if (cropInfo(id).fruit === item) all.push(...WILD_KINDS.filter(kind => WILD_CROPS[kind] === id && !FARM_ONLY.includes(id)).map((kind): Source => ({ from: WILD_IN[kind] })), { from: 'planters' });
  const fromCamps = CAMPS_HERE.on && isTreasure(item);
  if (fromCamps) all.push({ from: CAMPS_WITH[item] }, ...RARE_KINDS.filter(kind => RARE_DROPS[kind] === item).map((kind): Source => ({ from: { name: `the rare ${kindNow(kind).one}` } })), { from: 'swaps' });
  for (const kind of IMP_KIND_IDS) { const from = { name: kindNow(kind).many }; if (DROPS[kind] === item || INGREDIENTS_OF[kind] === item || (item === 'thistle_tuft' && kind === 'imp')) all.push({ from }); if (RARE_DROPS[kind] === item && !fromCamps) all.push({ from, rarity: 'rare' }); }
  for (const boss of Object.keys(TROPHIES) as (keyof typeof TROPHIES)[]) if (TROPHIES[boss] === item || FIRST[item] === boss) all.push({ from: { name: bossName(boss) } });
  // Two wild plants with the same fruit can stand in the same place.
  return all.filter((source, i) => all.findIndex(o => JSON.stringify(o) === JSON.stringify(source)) === i);
}

// ---- everything else ----

/** The two hardest kinds that this tool manages, the hardest first, and how long each takes. Everything easier goes faster still. */
function takes(use: 'breaks_in' | 'cuts_in', level: number, namesOf: (tier: Tier) => string[]): Effect[] {
  return TIERS.filter(tier => manages(level, tier) && namesOf(tier).length).slice(-2).reverse().map(tier => ({ does: { k: 'use', use, many: secondsFor(level, tier), names: namesOf(tier) } }));
}
const pick = (id: PickId): Effect[] => [
  ...takes('breaks_in', PICKS[id].level, tier => (Object.keys(ORES) as Ore[]).filter(ore => ORES[ore].tier === tier).map(ore => rock(ore).name)),
  ...(id === 'pick_stone' ? [] : [{ does: stat('rare', ROCK_FINDS.rare.pick[id] - 1) }] satisfies Effect[]),
  { when: 'perfect', does: { k: 'use', use: 'ring' } }, ...(id === 'pick_stone' ? [] : [{ when: 'perfect', does: stat('window', PICKS[id].steady - 1) } satisfies Effect]),
];
const axe = (id: AxeId): Effect[] => [
  ...takes('cuts_in', AXES[id].level, tier => WOOD_IDS.filter(wood => WOODS[wood].tier === tier).map(wood => bare(WOODS[wood].many))),
  ...(id === 'axe_stone' ? [] : [{ does: stat('rare', WOOD_FINDS.rare.axe[id] - 1) }] satisfies Effect[]),
  { when: 'perfect', does: { k: 'use', use: 'light' } }, ...(id === 'axe_stone' ? [] : [{ when: 'perfect', does: stat('window', AXES[id].steady - 1) } satisfies Effect]),
];
/** What a sickle or a whetstone brings in the garden. Whetstones don't add up: the best one counts. */
const reaps = (id: SickleId): Effect[] => [{ when: 'harvest', does: stat('stays', SICKLES[id].stays) }, { when: 'harvest', does: stat('seed', SICKLES[id].seed) }, { when: 'harvest', does: stat('crops', SICKLES[id].more, true) }];
const use = (id: Extract<Does, { k: 'use' }>['use'], more: Partial<Extract<Does, { k: 'use' }>> = {}): Effect => ({ does: { k: 'use', use: id, ...more } });
/** What a crow gives hints for, see rules/features/crow.ts. */
const HINTED: readonly ItemId[] = ['golden_acorn'];
const night = TRINKETS.moonlight.night - 1, { slower, more } = TRINKETS.tortoise;
const HANGS: Readonly<Record<TrinketId, readonly Effect[]>> = {
  sun_catcher: [{ does: stat('growth', TRINKETS.sun_catcher.faster) }], moonlight: [{ when: 'night', does: stat('growth', night) }],
  butterfly: [use('butterfly')], falling_star: [{ does: stat('starlit', TRINKETS.falling_star.starlit - 1) }],
  tortoise: [{ does: stat('crops', more - 1) }, { does: stat('growth', 1 / slower - 1), bad: true }],
  scarecrow: [use('scares')], giant_melon: [{ does: stat('giant', TRINKETS.giant_melon.chance) }],
};
/** In the words of a list: "dewberries", or the name of the fruit for those that have no other. */
const lovedBy = (home: HomeId) => HOMES[home].loves.filter(crop => !OLD_CROPS.includes(crop)).map(crop => itemInfo(cropInfo(crop).fruit).name);
const PARTS = Object.fromEntries([
  ...HOME_IDS.flatMap(home => [[HOMES[home].frame, () => [use('framed'), use('loves', { percent: AT_HOME, names: lovedBy(home) }), use('corners', { many: 1 })]], [HOMES[home].arch, () => [use('atop', { item: HOMES[home].frame }), use('corners', { many: 2 })]]]),
  ...(Object.keys(HANGS) as TrinketId[]).map(item => [item, () => [...HANGS[item], use('hangs')]]),
]) as { readonly [I in ItemId]?: () => Effect[] };
const waters = (id: PailId): Effect[] => [use('fills'), use('waters', { many: PAILS[id] }), { does: stat('growth', WATER.quicker), lasts: WATER.lasts, per: 'watering', capped: WATER.quicker * WATER.most }];
/** What can be done with an item that is no gear, no patch, no food and no seed. */
const USES: { readonly [I in ItemId]?: () => Effect[] } = {
  needle: () => [use('sews'), use('kept')], chest_key: () => [use('opens', { item: 'chest_key', names: ['the chest in the Mushroom Hollow'] })], workbench: () => [use('crafts')], storage_chest: () => [use('stores'), use('shared')], builders_wand: () => [use('builds', { names: ['walls', 'floors', 'doors'] })], spark: () => [use('nothing')],
  pick_stone: () => pick('pick_stone'), pick_amber: () => pick('pick_amber'), pick_silver: () => pick('pick_silver'), axe_stone: () => axe('axe_stone'), axe_amber: () => axe('axe_amber'), axe_silver: () => axe('axe_silver'), pick_rose: () => pick('pick_rose'), pick_night: () => pick('pick_night'), axe_rose: () => axe('axe_rose'), axe_night: () => axe('axe_night'),
  ...Object.fromEntries(['golden_thread' as const, ...Object.keys(THREAD_ITEMS) as HigherThread[]].map(id => [id, () => [{ does: stat('health', THREAD.each) }, { does: stat('both', THREAD.each) }, use('threads'), ...(threadLevel(id) > 1 ? [use('after_thread', { many: threadLevel(id) - 1 })] : [])]])),
  rose_binding: () => [use('binds'), use('bindable')],
  whet_amber: () => [use('sharpens', { names: ['your Sickle'] }), ...reaps('whet_amber')], whet_silver: () => [use('sharpens', { names: ['your Sickle'] }), ...reaps('whet_silver')],
  planter: () => [use('holds', { many: 1 }), use('safe')], garden_plot: () => [use('holds', { many: 4 }), use('safe')], planter_row: () => [use('holds', { many: 3 }), use('safe')], long_planter: () => [use('holds', { many: 6 }), use('safe')], shade_cover: () => [use('shades'), use('sunless')], rain_chain: () => [use('catches'), use('mornings', { many: RAIN_CHAIN.mornings })], cooking_fire: () => [use('cooks', { many: POT }), use('shared')], stone_wall: () => [use('builds', { names: ['stone walls', 'gates'] })], lantern: () => [use('shines')], spirit_lamp: () => [use('wards'), use('kept')],
  ...PARTS, reed_cloth: () => [use('woven')], heirloom_seed: () => [use('golden'), { does: stat('starlit', STARLIT.golden / STARLIT.chance - 1) }],
  starlit_fruit: () => [use('ripens'), use('dish', { many: 1, names: ['sausage and a star berry'] })], pilfered_sausage: () => [use('dish', { many: 2, names: ['heartbeets or dewberries'] })],
  grumble_honey: () => [use('honeyed', { percent: FIXED.longer })], edelweiss: () => [use('bold', { percent: FIXED.stronger })],
  spirit_salt: () => [use('salts', { many: SALT.most }), use('salty')],
  recipe_book: () => [use('reads')], homeward_button: () => [use('home', { many: HOMEWARD.goes / 1000 }), use('kept')], spirit_whistle: () => [use('calls'), use('kept')], flax_backpack: () => [use('spaces', { many: DEEPER })], amber_backpack: () => [use('spaces', { many: DEEPER * 2 })], golden_backpack: () => [use('spaces', { many: DEEPER * 3 })], deeper_backpack: () => [use('spaces', { many: DEEPER })], canoe: () => [use('river')], moon_piece: () => [use('fits')], wooden_quiver: () => [use('arrows')],
  pail: () => waters('pail'), pail_lily: () => waters('pail_lily'),
};

/** What a buff from food does, for so long. */
export function buffEffects(id: BuffId, power: number, lasts?: number): Effect[] {
  const does = (): Effect[] => {
    switch (id) {
      case 'rests': return [{ when: 'calm', does: stat('regen', power) }];
      case 'mends': return [{ does: stat('mended', power) }];
      case 'shows': return [{ does: { k: 'shows', far: power, rare: power >= BUFFS.shows.strong } }];
      case 'armor': return [{ does: stat('armor', power, true) }];
      case 'crits': return [{ does: stat('crit', power) }, { when: 'night', does: stat('crit', NIGHT_CRITS) }];
      case 'hearts': return [{ does: stat('health', power * HEART_KINDS[0].adds, true) }];
      case 'leads': return [{ does: { k: 'leads', many: power } }];
      case 'glows': return [{ does: { k: 'lights', far: power * GLOWS } }];
      case 'luck': return [{ does: stat('rare', power) }];
      case 'flow': return [{ does: stat('flow', power) }];
      case 'hides': return [{ does: { k: 'hides', longer: power > 1 } }];
      case 'saves': return [{ does: { k: 'saves', part: power } }];
      case 'strikes': return [{ does: stat('damage', power) }];
      case 'rages': return [{ when: 'low', does: stat('damage', power) }];
      case 'quick': return [{ does: stat('attack', power) }];
      case 'dash': return [{ does: stat('dash', -power) }];
      case 'stars': return [{ does: { k: 'stars', many: power, damage: STARS.damage, back: STARS.back } }];
      case 'bounty': return [{ does: { k: 'bounty', many: power } }];
      case 'bee': return [{ does: { k: 'bee', part: BEE.ahead } }];
      case 'leaps': return [{ does: { k: 'dashes', many: power } }];
      case 'shell': return [{ does: { k: 'shell', back: SHELL.back } }];
      case 'magpie': return [{ does: { k: 'magpie', every: MAGPIE.every } }];
      case 'lures': return [{ does: { k: 'lures' } }];
      case 'whirls': return [{ does: { k: 'whirls', hits: WHIRLS.hits, damage: WHIRLS.damage } }];
      case 'softens': return [{ does: { k: 'softens', hits: SOFTENS.hits, part: 1 - SOFTENS.keeps } }];
      case 'steady': return [{ does: { k: 'firm' } }, ...(power > 1 ? [{ does: { k: 'sure' } } satisfies Effect] : [])];
    }
  };
  return does().map(e => (lasts ? { ...e, lasts } : e));
}
/** The spices on the dish of this kind that you eat next. ui/features/food.ts fills it in, so that a tooltip's numbers have them too. */
export const SERVED: { on: ((item: FoodId) => Season | undefined) | null } = { on: null };
const foodEffects = (item: FoodId, season?: Season, secret: (buff: string) => boolean = () => false): Effect[] => {
  const { heals, does = {}, lasts } = foodWith(item, season);
  const all = heals && heals.much * heals.times, over = heals && heals.each * heals.times;
  return [...(all && over ? [{ does: { k: 'heal', much: all * CALM_HEALS }, over } satisfies Effect, { when: 'fight', does: { k: 'heal', much: all }, over } satisfies Effect] : []), ...(Object.entries(does) as [BuffId, number][]).filter(([id]) => !secret(id)).flatMap(([id, power]) => buffEffects(id, power, lasts))];
};
/** All that a food or some of its buffs do, a line each, in plain words. */
/** What a trinket does, without where it goes. */
export const linesOfTrinket = (item: TrinketId): string[] => linesOf(HANGS[item]).map(line => plainOf(line.html));
/** The same lines as in its tooltip, for every card about a dish. secret: buffs that it doesn't tell yet. */
export const foodLines = (item: FoodId, season?: Season, secret?: (buff: string) => boolean): string => `<div class="tip-text food-lines">${effectLines(foodEffects(item, season, secret))}</div>`;
/** season: with these spices, but for their tricks, which spiceText says. */
export const linesOfFood = (item: FoodId, season?: Season): string[] => plainLines(foodEffects(item, season));
export const linesOfBuffs = (does: Buffs): string[] => (Object.entries(does) as [BuffId, number][]).flatMap(([id, power]) => linesOf(buffEffects(id, power)).map(line => plainOf(line.html)));

const DASHES: Effect = { does: { k: 'move', far: DASH.steps.reduce((a, b) => a + b, 0) } };
/** What a weapon does that is no part of a click: in the garden. */
export const besidesOf = (item: ItemId): Effect[] => (item === 'harvest_sickle' ? reaps(item) : []);
/** Everything that an item does by itself, but for a patch (effects.ts), the right click and Shift, which have a part of their own in the tooltip. */
export function itemEffects(item: ItemId, piece: SlotBuild = plain(item)): Effect[] {
  if (isWeapon(item)) return comboEffects(item, piece);
  if (isPatch(item) || item === 'buckle') return patchEffects(item);
  const seed = cropFrom(item), boss = OPENS[item], from = sourcesOf(item).map((source): Effect => ({ does: { k: 'source', ...source } })), power = powerOf(piece);
  if (seed) return [use('grows', { item: cropInfo(seed).fruit }), ...(cropInfo(seed).only ? [use('only', { item: HOMES[cropInfo(seed).only!].frame })] : []), ...(lovesShade(seed) ? [use('dark', { item: 'shade_cover' })] : []), ...from];
  if (isEdible(item)) return [...foodEffects(item, SERVED.on?.(item)), ...from];
  if (boss) return [use('wakes', { names: [bossName(boss)] }), use('marks'), use('kept')];
  switch (item) {
    case 'silver_knives': return [{ told: true, does: { k: 'knife', much: KNIVES.damage * power }, to: 'first' }, { does: { k: 'sticks', by: KNIVES.each } }, { does: { k: 'returns', ms: KNIVES.lies } }];
    case 'leather_boots': case 'ember_clogs': return [DASHES];
    case 'clover_boots': return [DASHES, { does: stat('rare', CLOVER - 1) }];
    case 'fire_pendant': return [{ told: true, when: 'shift', does: damage(CAST.damage * power), to: 'first' }, { when: 'shift', does: damage(CAST.near * power), to: 'others', within: CAST.blast }];
    case 'lightning_pendant': return [{ told: true, when: 'shift', does: damage(CAST.damage * power), to: 'nearest' }, { when: 'shift', does: damage(CAST.near * power), to: { more: LIGHTNING.jumps }, within: LIGHTNING.reach }];
    case 'life_pendant': return [{ told: true, when: 'shift', does: { k: 'heal', much: (LIFE.heals + LIFE.health) * power }, to: 'needy' }];
  }
  return [...(USES[item]?.() ?? []), ...from, ...(HINTED.includes(item) ? [use('hint')] : [])];
}
/** What Shift does with a pendant, and what that costs. Null for any other item. */
export function shiftOf(item: ItemId, piece: SlotBuild = plain(item)): { name: string; effects: Effect[]; price: Price } | null {
  const energy = energyIn(item), power = powerIn(item);
  if (power) return { name: POWER_INFO[power].name, effects: [{ does: { k: 'says', text: powerSays(power) } }], price: { energy: 0, wait: POWER_INFO[power].wait } };
  return energy ? { name: RELEASES[energy].name, effects: TANK.pendants ? [{ does: { k: 'says', text: PENDANTS[energy].says } }, { does: { k: 'says', text: 'Sets off the patches that touch this pendant' } }] : releaseEffects(energy, piece.efficacy), price: { energy: RELEASES[energy].costs, wait: RELEASES[energy].wait } } : null;
}

/** The first line of all that, in plain words, for a small card or a list. */
export const shortOf = (item: ItemId): string => { const [first] = linesOf(itemEffects(item)); return first ? plainOf(first.html) : ''; };
/** One short line on where to find a material, with the first two places of the many that some have, or how else people get it. Empty for what is neither. */
export const hintOf = (item: ItemId): string => { const from = sourcesOf(item).slice(0, 2); return from.length ? linesOf(from.map(source => ({ does: { k: 'source', ...source } }))).map(line => plainOf(line.html)).join('. ') : RECIPE_IDS.some(id => RECIPES[id].makes === item) ? 'Craft it at a workbench' : ''; };
/** The same below something that is missing, where nobody needs to read that this is its source: "Silver rocks". */
export const placesOf = (item: ItemId): string => upper(hintOf(item).replace(/^Source: /, ''));
/** What the spices on a dish added, a line for each. */
export const spiced = (season?: Season) => (isSeason(season) ? `<div class="tip-text"><h3 class="part">Spices</h3>${seasonParts(season).map(({ name, does }) => `<p class="fx gains"><i class="dot"></i><span><b class="when">${name}:</b> ${does[0]!.toLowerCase()}${does.slice(1).replace(/\.$/, '')}</span></p>`).join('')}</div>` : '');
