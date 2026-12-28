// What everything in the game does, as data for effect.ts, which turns it into lines. Nothing here is written for one item: it is read from the rules, so a new patch or a changed number has its tooltip by itself.
// There are no texts here, only ids and numbers from the rules. tests/effects.test.ts checks that, and compares the numbers with a fight.
import { ELEMENTALS, rulesFor, type Bend, type Hold } from '../../rules/elementals';
import { aidBy, aidFrom, HELPERS, helpOf, HELPING, LIVELY, weakerOf, type AidId, type HelperId } from '../../rules/helping';
import { MOMENT } from '../../rules/features/between';
import { SHELTER } from '../../rules/features/combat';
import { LIFE, LIGHTNING, THROW, TWICE } from '../../rules/features/elements';
import { FINALE } from '../../rules/features/finale';
import { BALM, SICKLE } from '../../rules/features/healing';
import { KEEN } from '../../rules/features/keen';
import { FAN, KNIVES } from '../../rules/features/offhands';
import { BORROW } from '../../rules/features/buckle';
import type { Build, SlotBuild } from '../../rules/features/build';
import { CLOVER, TRAIL } from '../../rules/features/boots';
import { AID_IDS, aidBy, aidFrom, type AidId } from '../../rules/helping';
import { energyIn, isShield, wearOf, type ItemId, type WearSlot } from '../../rules/items';
import { BONUS, CHAIN, KIND_IDS, pieceOf, PRICE, TAG_IDS, type Added, type Around, type Change, type Element, type Kind, type PieceInfo, type Tag, type Zone } from '../../rules/patchwork';
import { ENERGY_PATCHES, GIVES, RELEASES, SPIRIT, type Energy } from '../../rules/spirit';
import type { At, Does, Effect, Place, Stat, WHENS, What } from './effect';
import { lentBy, numbersOf } from './numbers';

const stat = (what: Stat, by: number, flat = false): Does => ({ k: 'stat', stat: what, by, ...(flat && { flat: true as const }) });

// ---- the bonuses for 2, 4 and 8 of a tag ----

/** much: how many times as strong, with the Efficacy of the patches that count. */
export function tagEffects(tag: Tag, step: 2 | 4 | 8, much = 1): Effect[] {
  const { fire, lightning, life, wind, shadow, radiance } = BONUS, { bursts, erupts } = fire, { bolt, storm } = lightning, { blooms, garden } = life;
  switch (`${tag} ${step}` as const) {
    case 'fire 2': return [{ does: stat('burn', (SPIRIT.on ? fire.hotter : fire.burns) * much) }];
    case 'fire 4': return [{ when: 'burning_kill', does: { k: 'damage', much: bursts.damage * much }, to: 'all', within: bursts.reach }, { when: 'burning_kill', does: { k: 'stack', state: 'fire', many: 1 }, to: 'all', within: bursts.reach }];
    case 'fire 8': return [{ when: 'hit', does: { k: 'damage', part: erupts.part * much, of: 'hit' }, to: 'all', within: erupts.reach, once: true }];
    case 'lightning 2': return [{ does: stat('speed', lightning.quicker * much) }];
    case 'lightning 4': return [{ when: { nth: bolt.hits }, does: { k: 'damage', much: bolt.damage * much }, to: 'enemy' }, { when: { nth: bolt.hits }, does: { k: 'damage', much: bolt.damage * LIGHTNING.part * much }, to: { more: LIGHTNING.jumps }, within: LIGHTNING.reach }];
    case 'lightning 8': return [{ when: 'fight', every: storm.every, does: { k: 'damage', much: storm.damage * much }, to: 'random', within: storm.reach }];
    case 'life 2': return [{ does: stat('steal', life.steals * much) }];
    case 'life 4': return [{ when: { healed: blooms.health }, does: { k: 'damage', much: blooms.damage * much }, to: 'all', within: blooms.reach }];
    case 'life 8': return [{ when: 'fight', every: garden.every, does: { k: 'heal', much: garden.heals * much }, to: 'group', within: garden.reach }, { when: 'fight', every: garden.every, does: { k: 'damage', much: garden.damage * much }, to: 'all', within: garden.reach }];
    case 'wind 2': return [{ does: stat('gust', wind.mixes * much) }];
    case 'wind 4': return [{ does: { k: 'most', state: 'wind', by: wind.stacks } }];
    case 'wind 8': return [{ does: stat('gust', wind.more * much) }];
    case 'shadow 2': return [{ does: stat('shadow', shadow.stronger * much) }];
    case 'shadow 4': return [{ does: { k: 'most', state: 'shadow', by: shadow.stacks } }];
    case 'shadow 8': return [{ does: stat('shadow', shadow.more * much) }];
    case 'radiance 2': return [{ does: stat('shines', radiance.further * much) }];
    case 'radiance 4': return [{ does: { k: 'most', state: 'radiance', by: radiance.stacks } }];
    case 'radiance 8': return [{ does: stat('glow', radiance.more * much) }];
  }
}

// ---- what stacks do on an enemy ----

/** rate: how much damage a second whoever reads this does, if that is known. */
function holdEffects({ burns, slows, bursts, heals, shines, ties, deepens }: Hold, most: number, rate: number | null): Effect[] {
  return [
    ...(burns ? [rate ? { does: { k: 'damage', much: rate * burns.part }, per: ['second', 'stack'], from: { part: burns.part, of: 'second' } } satisfies Effect : { does: { k: 'damage', part: burns.part, of: 'second' }, per: 'stack' } satisfies Effect] : []),
    ...(slows ? [{ does: { k: 'slow', part: slows.part }, to: 'enemy', per: 'stack' } satisfies Effect, { does: { k: 'mixes' } } satisfies Effect] : []),
    ...(bursts ? [{ when: { stacks: most }, does: { k: 'damage', part: bursts.part * most, of: 'stacked' }, to: 'enemy' }, { when: { stacks: most }, does: { k: 'stun' }, to: 'enemy', lasts: bursts.stuns }, { when: { stacks: most }, does: { k: 'uses_up' } }] satisfies Effect[] : []),
    ...(heals ? [{ when: 'hit', does: { k: 'heal', part: heals.part }, per: 'stack' } satisfies Effect, ...(heals.friends ? [{ when: 'hit', does: { k: 'heal', part: heals.part * heals.friends }, to: 'friends', within: heals.reach, per: 'stack' } satisfies Effect] : [])] : []),
    ...(shines ? [{ when: 'hit', does: { k: 'damage', part: shines.part, of: 'hit' }, to: 'all', within: shines.reach, per: 'stack' } satisfies Effect] : []),
    ...(ties ? [{ when: 'hit', does: { k: 'damage', part: ties.part, of: 'hit' }, to: 'tied', within: ties.reach, per: 'stack' }, { does: { k: 'ramp', by: ties.grows, most: ties.most } }] satisfies Effect[] : []),
    ...(deepens ? [{ when: 'hit', does: { k: 'damage', part: deepens.part, of: 'hit' }, to: 'enemy', per: 'stack' } satisfies Effect, ...(deepens.hits > 1 ? [{ does: { k: 'after', hits: deepens.hits } } satisfies Effect] : [])] : []),
  ];
}
/** All that an element does, in the order in which it happens: how a stack gets there, what it does, how many there can be and for how long. */
export function stateEffects(e: Element, bends: readonly Bend[] = [], rate: number | null = null): Effect[] {
  const { most, lasts, hold } = rulesFor(e, bends);
  return [{ when: 'hit', does: { k: 'stack', state: e, many: 1 } }, ...holdEffects(hold, most, rate), { does: { k: 'upto', state: e, most, ms: lasts } }, { does: { k: 'refresh', state: e } }];
}

/** What Shift does with a pendant's energy. */
export function releaseEffects(energy: Energy): Effect[] {
  const { yellow, blue } = RELEASES;
  return energy === 'yellow' ? [{ does: stat('attack', yellow.quicker), lasts: yellow.lasts }, { when: 'hit', does: { k: 'gain', much: yellow.gives }, once: true }] : [{ when: 'right_next', does: stat('both', blue.stronger - 1) }, { when: 'block_next', does: { k: 'damage', part: blue.stronger, of: 'taken' }, to: 'enemy' }];
}

// ---- patches ----

const ALL_TAGS = Object.fromEntries(TAG_IDS.map(tag => [tag, 0])) as Record<Tag, number>;
const isKind = (of: Tag | Kind): of is Kind => (KIND_IDS as readonly string[]).includes(of);
export const placeIn = ({ shape, size }: Zone): Place => (shape === 'line' ? 'line' : shape === 'circle' ? 'around' : shape === 'outline' ? 'ring' : { squares: size });
/** A weapon for each way of helping, to say how much it usually is. */
const AID_OF: Record<AidId, ItemId> = { guard: 'thorn_sword', strong: 'acorn_maul', quick: 'willow_bow' };
/** Which gear a change is only for. Null for any. */
const ONLY: { readonly [K in keyof Change]?: WearSlot } = { steals: 'weapon', crits: 'weapon', finishes: 'weapon', finales: 'weapon', opens: 'weapon', mirrors: 'weapon', giant: 'weapon', brims: 'weapon', friends: 'weapon', drinks: 'boots', holds: 'pendant', drums: 'pendant', bleeds: 'pendant', friends: 'weapon' };
const onlyFor = (change: Change): WearSlot | null => (Object.keys(change) as (keyof Change)[]).map(key => ONLY[key]).find(slot => !!slot) ?? null;

/** What a change does, to whatever `on` says: the gear at an arrow, or in an area. slot: the piece it is on, once that is known. */
export function changeEffects(change: Change, on: Partial<Effect>, slot: WearSlot | null = onlyFor(change)): Effect[] {
  const { efficacy, stronger, quicker, bigger, grudge, twice, mends, steals, crits, finishes, finales, grander = finales, opens, mirrors, holds, drums, drinks, brims, bleeds, friends, pricks, pricks, friends } = change, all: Effect[] = [];
  const add = (does: Does, more: Partial<Effect> = {}) => { all.push({ ...on, does, ...(does.k === 'stat' && does.by < 0 && !['grudge', 'cooldown', 'taken'].includes(does.stat) && { bad: true as const }), ...more }); };
  if (efficacy) add(stat('efficacy', efficacy));
  // What a weapon that helps friends pays is only its damage.
  // What a Helping Hand costs is only damage.
  if (stronger) add(stat(friends ? 'damage' : 'both', stronger));
  if (pricks) all.push({ does: stat('taken', pricks), to: 'you', bad: true });
  if (bigger) add(stat('range', bigger));
  if (holds) add(stat('holds', holds));
  if (quicker) add(stat(slot === 'pendant' ? 'flow' : 'speed', quicker));
  if (grudge) add(stat('grudge', grudge));
  if (steals) add(stat('steal', steals));
  if (crits) add(stat('crit', crits));
  if (finishes) add(stat('damage', finishes), { if: { below: KEEN.low } });
  if (finales) { add({ k: 'extra', many: finales, by: FINALE.power * (grander ?? finales) / finales }); }
  if (opens) add({ k: 'first' });
  if (mirrors) add({ k: 'ghost', part: mirrors });
  if (brims) add(stat('both', brims), { if: { energy: ENERGY_PATCHES.plenty } });
  if (drinks) add({ k: 'gain', much: drinks }, { when: 'dash_hit' });
  if (bleeds) add({ k: 'pays', health: ENERGY_PATCHES.health, least: ENERGY_PATCHES.spares });
  if (twice) { if (slot) add(slot === 'boots' ? stat('charge', 1, true) : stat('both', TWICE.part)); else add({ k: 'by', of: [['weapon', stat('both', TWICE.part)], ['boots', stat('charge', 1, true)]] }); }
  // It is about you and not about the gear.
  if (pricks) all.push({ does: stat('taken', pricks), to: 'you', bad: true });
  if (mends) add({ k: 'heal', much: BALM.heals }, { to: 'group', within: BALM.reach });
  if (drums) {
    const { ring, longer, longest } = ENERGY_PATCHES;
    add({ k: 'longer', ms: longer * drums, most: longest }, { what: 'yellow_pendant', when: 'rush' });
    add({ k: 'damage', much: ring.damage * drums }, { what: 'blue_pendant', when: 'surge', to: 'all', within: ring.reach }); add({ k: 'push' }, { what: 'blue_pendant', when: 'surge', to: 'all', within: ring.reach });
  }
  return all;
}
/** What a weapon gives friends for a while, longer with its Efficacy. */
function aidEffect(item: ItemId, gives: AidId, efficacy = 1): Effect {
  const { much, lasts, tiles } = aidBy(item, gives), passes = HELPERS.bow.items.some(bow => bow === item), does = stat(({ guard: 'taken', strong: 'both', quick: 'speed' } as const)[gives], gives === 'guard' ? -much : much);
  return { when: passes ? 'passes' : 'finisher', does, lasts: lasts * efficacy, ...(passes ? { to: 'passed' } : { to: 'friends', within: tiles }) };
}
/** With no friend near, whoever holds it has no price to pay, or a little help for themselves. */
const aloneEffect = (): Effect => ({ when: { alone: HELPING.near }, does: HELPING.lifts ? { k: 'nothing', free: true } : { k: 'share', part: HELPING.alone } });
/** The kinds of weapons that `of` answers the same for, together. */
function alike<T>(of: (item: ItemId) => T): { what: HelperId[]; same: T }[] {
  const groups = new Map<string, { what: HelperId[]; same: T }>();
  for (const what of Object.keys(HELPERS) as HelperId[]) {
    const item = HELPERS[what].items.find(id => wearOf(id) === 'weapon');
    if (!item) continue;
    const same = of(item), key = JSON.stringify(same), group = groups.get(key);
    if (group) group.what.push(what); else groups.set(key, { what: [what], same });
  }
  return [...groups.values()];
}
/** What the Helping Hand does for friends and what it costs, a line for all kinds of weapons that do the same. */
function helpEffects(at: At): Effect[] {
  return [...alike((item): Effect => { const aid = aidFrom(item); return aid ? aidEffect(item, aid) : { does: { k: 'mends' }, to: 'friends' }; }).map(({ what, same }): Effect => ({ at, what, ...same })),
    { at, items: LIVELY, with: 'life', does: stat('healing', HELPING.life - 1), to: 'friends' },
    ...alike(weakerOf).map(({ what, same }): Effect => ({ at, what, does: stat('damage', -same), bad: true })), aloneEffect()];
}
/** The same for one weapon, with its numbers. */
function helpsWith(piece: SlotBuild): Effect[] {
  const { item, efficacy } = piece, aid = aidFrom(item), { heals = [] } = numbersOf(piece), last = heals.at(-1) ?? 0;
  if (!helpOf(item)) return [];
  if (aid) return [aidEffect(item, aid, efficacy)];
  return [item === 'harvest_sickle' ? { when: 'finisher', does: { k: 'heal', much: last }, to: 'weakest', within: SICKLE.reach } : item === 'storm_staff' ? { when: 'finisher', does: { k: 'heal', much: last }, to: 'friends' } : { does: { k: 'blows', each: heals, heals: true }, to: item === 'bloom_staff' ? 'friend' : 'friends' }];
}
/** What gear pays that lies where a patch has its red arrow. */
export const priceEffect = (slot: WearSlot): Does => (slot === 'weapon' ? stat('both', PRICE.stronger) : slot === 'pendant' && SPIRIT.on ? stat('flow', 1 / PRICE.wait - 1) : stat('cooldown', PRICE.wait - 1));
const PAYS: Effect = { at: 'back', does: { k: 'by', of: [['weapon', priceEffect('weapon')], ['boots', priceEffect('boots')], ['pendant', { k: 'stat', stat: 'flow', by: 1 / PRICE.wait - 1 }]] } };
/** What sets a patch off, and how often at most. */
const SETS: Effect = { at: 'starts', does: { k: 'sets' } };

/** What a triggered patch gives the piece in front of it. much: with its Efficacy. */
export function momentDoes(gives: 'stronger' | 'sooner' | 'mends', slot: WearSlot, much = 1): Pick<Effect, 'does' | 'to' | 'within' | 'next'> {
  if (gives === 'mends') return { does: { k: 'heal', much: BALM.heals * much }, to: 'group', within: BALM.reach, next: slot === 'weapon' ? 'hit' : 'use' };
  if (gives === 'stronger') return { does: stat('both', (MOMENT.stronger - 1) * much), next: slot === 'weapon' ? 'combo' : 'use' };
  return { does: slot === 'pendant' && SPIRIT.on ? { k: 'gain', much: GIVES.bee * much } : { k: 'sooner', ms: MOMENT.sooner * much, ...(slot === 'boots' && { of: 'dash' as const }) } };
}
/** What a patch in a chain does once something sets it off. */
export function chainEffects({ does, spell }: NonNullable<PieceInfo['chain']>, power = 1): Effect[] {
  const when = 'trigger' as const, damage = (much: number, more: Partial<Effect>): Effect => ({ when, does: { k: 'damage', much: much * power }, ...more });
  switch (does) {
    case 'uses': return [{ when, at: 'front', does: { k: 'by', of: [['weapon', { k: 'swing' }], ['boots', stat('charge', 1, true)]] } }, { when, does: { k: 'uses' } }];
    case 'bursts': return [damage(CHAIN.burst.damage, { to: 'all', within: CHAIN.burst.reach })];
    case 'echoes': return [{ when, does: { k: 'repeat', part: CHAIN.echo.part * power } }];
    case 'grows': return [{ when, does: { k: 'chain', by: CHAIN.grows * power } }];
    case 'stores': return [{ when, does: { k: 'chain', by: CHAIN.stored * power, every: CHAIN.jar } }];
    case 'casts': switch (spell) {
      case 'fireball': return [damage(THROW.damage, { to: 'first' }), damage(THROW.near, { to: 'others', within: THROW.blast }), { when, does: { k: 'stack', state: 'fire', many: 1 }, to: 'hit' }];
      case 'bolt': return [damage(THROW.damage, { to: 'nearest' }), damage(THROW.near, { to: { more: LIGHTNING.jumps }, within: LIGHTNING.reach })];
      case 'heals': return [{ when, does: { k: 'heal', much: LIFE.heals * power }, to: 'needy' }, { when, does: { k: 'heal', much: LIFE.health }, to: 'same', over: LIFE.health * LIFE.every }];
      case 'knives': return [damage(KNIVES.damage, { to: 'first', times: FAN.many })];
    }
  }
  return [];
}

/** What friends get for a while from a weapon with a Helping Hand. A bow helps whoever its arrows pass, and all others with the last hit. */
function aidEffect(item: ItemId, aid: AidId): Effect {
  const { much, lasts, tiles } = aidBy(item, aid), bow = aid === 'quick' && item !== 'edelweiss_spear';
  return { ...(!bow && { when: 'finisher' as const, within: tiles }), does: aid === 'guard' ? stat('taken', -much) : aid === 'strong' ? stat('damage', much) : stat('speed', much), to: 'friends', lasts };
}
/** Everything that a patch does, wherever it lies. rate: as in stateEffects. */
export function patchEffects(item: ItemId, rate: number | null = null): Effect[] {
  const info = pieceOf(item);
  if (!info) return [];
  const { arrows, change, turns, braids, passes, joins, copies, conducts, sewn, chain, health, grows, counts, guards, cools, bends, over } = info, all: Effect[] = [], at: At = arrows.length > 1 ? 'either' : 'front';
  const probe = (more: Partial<Around> = {}) => change!({ empty: 0, charms: 0, seen: 0, tags: ALL_TAGS, ...more });
  if (turns) all.push({ at, what: 'any', does: { k: 'turns', into: turns } }, ...stateEffects(turns, [], rate));
  if (braids) all.push({ at, what: 'any', does: { k: 'elements', many: 2 } });
  if (passes) all.push({ does: { k: 'passes', many: arrows.length } });
  if (copies) all.push({ at, does: { k: 'copies' } });
  if (joins) all.push({ at, does: { k: 'joins' } });
  if (conducts) all.push({ does: { k: 'conducts' } });
  if (change) {
    const always = probe(), only = onlyFor(always), what: What = only ?? (always.efficacy ? 'any' : 'gear'), on: Partial<Effect> = { at, what };
    all.push(...(always.friends ? helpEffects(at) : changeEffects(always, on, only)));
    if (always.friends) all.push({ at, what: 'healer', does: { k: 'mends' } }, ...AID_IDS.map((aid): Effect => { const { when: _, ...rest } = aidEffect(AID_OF[aid], aid); return { at, what: aid, ...rest }; }));
    // What grows with something around it: once with one of each, and nothing else.
    all.push(...changeEffects(probe({ charms: 1 }), on).filter(() => !Object.keys(always).some(key => always[key as keyof Change])).map((e): Effect => ({ ...e, per: 'touching' })).slice(0, hasSome(probe({ charms: 1 })) ? undefined : 0));
    if (hasSome(probe({ empty: 1 })) && !hasSome(always)) all.push(...changeEffects(probe({ empty: 1 }), on).map((e): Effect => ({ ...e, per: 'pocket' })));
    if (counts && hasSome(probe({ seen: 1 })) && !hasSome(always)) all.push(...changeEffects(probe({ seen: 1 }), on).map((e): Effect => ({ ...e, per: isKind(counts.of) ? { kind: counts.of } : { tag: counts.of }, where: placeIn(counts.zone) })));
    if (!hasSome(always)) for (const tag of TAG_IDS) { const one = probe({ tags: { ...ALL_TAGS, [tag]: 1 } }); if (hasSome(one)) all.push(...changeEffects(one, on).map((e): Effect => ({ ...e, per: { tag } }))); }
    if (over) all.push(...changeEffects(probe({ over: true }), { when: 'over' }, only));
  }
  if (item === 'acorn_rattle') all.splice(1, all.length, ...changeEffects({ grudge: -(probe().grudge ?? 0) }, { when: 'over' }));
  if (sewn) {
    if ('pull' in sewn) all.push(...changeEffects(sewn.pull, { at: 'front' }), PAYS, ...(sewn.free ? changeEffects(sewn.free, { when: 'no_red' }) : [{ when: 'no_red', does: { k: 'nothing' }, bad: true } satisfies Effect]));
    if ('push' in sewn) all.push(...changeEffects(sewn.push, { at: 'front' }), PAYS, { at: 'back', what: 'patch', does: { k: 'stops' } });
    if ('moment' in sewn) {
      const weapon = momentDoes(sewn.moment, 'weapon'), pendant = momentDoes(sewn.moment, 'pendant'), on: Partial<Effect> = { when: 'trigger', at: 'front', rests: MOMENT.every };
      if (sewn.moment === 'sooner') all.push({ ...on, does: { k: 'by', of: [['weapon', { k: 'sooner', ms: MOMENT.sooner, of: 'right' }], ['boots', momentDoes(sewn.moment, 'boots').does], ['pendant', pendant.does]] } }); else all.push({ ...on, ...weapon, next: sewn.moment === 'mends' ? 'use' : 'either' });
      all.unshift(SETS);
    }
    if ('area' in sewn) {
      const to = sewn.to === 'all' ? 'any' : sewn.to;
      all.push(...changeEffects(sewn.change, { place: placeIn(sewn.area), of: to }, null), ...(sewn.smothers ? [{ place: 'touching', of: 'patch', does: { k: 'stops' } } satisfies Effect] : []));
    }
    if ('spread' in sewn) all.push({ does: stat('health', sewn.spread, true) }, { does: stat('health', -sewn.near, true), per: 'heart', where: { squares: 2 }, bad: true }, { does: { k: 'least', much: sewn.least } });
  } else if (health) all.push({ does: stat('health', health, true) });
  if (grows) all.push({ does: stat('health', grows.health, true), per: grows.tag ? { tag: grows.tag } : { kind: counts!.of as Kind }, ...(counts && !grows.tag && { where: placeIn(counts.zone) }) });
  if (guards) all.push({ does: stat('taken', -guards), to: 'group', within: SHELTER.reach }, { does: { k: 'cap', stat: 'taken', by: -SHELTER.most } });
  if (cools) all.push({ does: stat('cooldowns', -cools) });
  if (chain) {
    const starts = chain.starts === 'hits' ? { nth: CHAIN.hits } : chain.starts === 'kills' ? 'kill' as const : 'hurt' as const, does = chain.does, rest = does ? CHAIN.rests[does] : chain.starts === 'hurt' ? CHAIN.rests.hurt : 0, each = does === 'passes' ? 'each' as const : 'front' as const;
    if (chain.starts) all.push({ when: starts, does: { k: 'triggers', at: 'front' }, ...(rest && { rests: rest }) });
    else {
      all.push(...chainEffects(chain).map((e, i): Effect => (i || !rest ? e : { ...e, rests: rest })));
      if (does !== 'uses') all.push({ when: 'trigger', does: { k: 'triggers', at: each }, ...(does === 'stores' && { nth: CHAIN.jar }) });
      all.unshift(SETS);
    }
  }
  if (bends) all.push(...bendEffects(bends));
  if (item === 'rainbow_ribbon') all.push({ does: { k: 'tags' } });
  return all;
}
const hasSome = (change: Change) => Object.values(change).some(n => !!n);
/** What a patch changes about elements. */
function bendEffects({ on, most, hold, plus }: Bend): Effect[] {
  return [
    ...(most ? [{ does: { k: 'most', state: on ?? 'each', by: most } } satisfies Effect] : []),
    ...(plus && on ? holdEffects(rulesFor(on, [{ on, plus }]).hold, ELEMENTALS[on].most, null).slice(1).map((e): Effect => ({ ...e, state: on })) : []),
    ...(hold && on ? [{ does: { k: 'replaces', state: on } } satisfies Effect, ...holdEffects(hold, ELEMENTALS[on].most, null).map((e): Effect => ({ ...e, state: on }))] : []),
  ];
}

// ---- patches on a piece, once both are known ----

/** Whether more strength means damage, healing or both for this piece. */
export function bothOf(piece: SlotBuild): 'both' | 'damage' | 'healing' {
  const { deals, heals = [], grows = 0 } = numbersOf(piece);
  return heals.reduce((a, b) => a + b, 0) <= grows ? 'damage' : deals ? 'both' : 'healing';
}
/** What people do with this piece to set off a patch at its green arrow. */
export const usedBy = (item: ItemId): keyof typeof WHENS => (wearOf(item) === 'boots' ? 'dash' : wearOf(item) === 'weapon' ? 'finisher' : isShield(item) ? 'block' : energyIn(item) ? 'shift' : 'use');
/** What an element does to a piece. Boots hit nobody themselves: some leave a trail, and some burst where the dash ends. */
export function elementOn({ item, stronger }: Pick<SlotBuild, 'item' | 'stronger'>, element: Element): Effect[] {
  const puts: Does = { k: 'stack', state: element, many: 1 };
  if (item === 'leather_boots') return [{ when: 'dash', does: { k: 'damage', much: TRAIL.damage * stronger }, to: 'way', lasts: TRAIL.lasts }];
  if (item === 'clover_boots') return [{ when: 'dash_end', does: { k: 'damage', much: CLOVER.damage * stronger }, to: 'all', within: CLOVER.reach }, { when: 'dash_end', does: puts, to: 'hit' }];
  return [{ when: 'hit', does: puts }];
}
/** The small move that a Buckle adds to a piece. */
function lentEffects(other: SlotBuild, to: SlotBuild): Effect[] {
  const { deals, heals } = lentBy(other), when = usedBy(to.item), on = { when, gear: other.item } as const;
  if (wearOf(other.item) === 'boots') return [{ ...on, does: when === 'finisher' ? { k: 'leap' } : stat('charge', 1, true), rests: BORROW }];
  return [...(deals ? [{ ...on, does: { k: 'damage', much: deals[0]! }, to: 'hit', rests: BORROW } satisfies Effect] : []), ...(heals ? [{ ...on, does: { k: 'heal', much: heals[0]! }, to: 'group', rests: BORROW } satisfies Effect] : [])];
}
/** What a triggered patch gives this very piece. */
export function givesTo({ does, much = 1 }: Pick<Added, 'does' | 'much'>, piece: SlotBuild): Effect | null {
  const { sewn } = pieceOf(does)!, slot = wearOf(piece.item);
  if (!sewn || !('moment' in sewn) || !slot) return null;
  if (sewn.moment === 'sooner' && slot === 'weapon') return { does: { k: 'sooner', ms: MOMENT.sooner * much, of: 'right' } };
  const gives = momentDoes(sewn.moment, slot, much);
  return gives.does.k === 'stat' ? { ...gives, does: { ...gives.does, stat: bothOf(piece) } } : gives;
}
/** All that one patch does to one piece. */
export function attachedEffects(piece: SlotBuild, added: Added, slots: Build['slots']): Effect[] {
  const { item, elements } = piece, slot = wearOf(item)!, { change = {} } = added, both = bothOf(piece), own = (does: Does): Does => (does.k === 'stat' && does.stat === 'both' ? { ...does, stat: both } : does);
  if (added.element) return elementOn(piece, pieceOf(added.does)!.turns!);
  if (added.braids) return [{ does: { k: 'elements', many: 2 } }];
  if (added.pays) return [{ does: own(priceEffect(slot)), bad: true }];
  if (added.uses) return [{ when: 'trigger', does: slot === 'boots' ? stat('charge', 1, true) : { k: 'swing' } }];
  if (added.sets || added.starts) return [{ does: { k: 'sets', by: usedBy(item) } }];
  if (added.setBy) { const gives = givesTo(added, piece); return gives ? [{ when: 'trigger', ...gives }] : []; }
  if (added.joins) return lentEffects(slots[added.joins]!, piece);
  // Boots without an element have only their speed.
  const { efficacy, stronger, bigger, grudge, ...rest } = change, useful = slot !== 'boots' || elements.length ? change : rest;
  if (change.friends) { const aid = aidFrom(item); return [aid ? aidEffect(item, aid) : { does: { k: 'mends' } }, ...changeEffects(change, {}, slot)]; }
  return [...(change.friends ? helpsWith(piece) : []), ...changeEffects(useful, {}, slot).map((e): Effect => ({ ...e, does: own(e.does) })), ...(change.friends ? [aloneEffect()] : [])];
}
