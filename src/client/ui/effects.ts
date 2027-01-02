// What everything in the game does, as data for effect.ts, which turns it into lines. Nothing here is written for one item: it is read from the rules, so a new patch or a changed number has its tooltip by itself.
// There are no texts here, only ids and numbers from the rules. tests/effects.test.ts checks that, and compares the numbers with a fight.
import { isBase } from '../../rules/element-tricks';
import { BASE_SAYS } from './trick-words';
import { WISP } from '../../rules/patch-touch';
import { ELEMENTALS, rulesFor, STRENGTHENED, type Bend, type Hold } from '../../rules/elementals';
import { RUN, STEP_MS } from '../../rules/config';
import { SIMMER } from '../../rules/features/simmer';
import { lentHits, MOMENT } from '../../rules/features/between';
import { SHELTER } from '../../rules/features/combat';
import { PLAIN } from '../../rules/features/casts';
import { CALLS, LIFE, LIGHTNING, THROW } from '../../rules/features/elements';
import { TWICE } from '../../rules/features/way-numbers';
import { FINALE } from '../../rules/features/finale';
import { TOUGH } from '../../rules/features/tough';
import { BALM } from '../../rules/features/healing';
import { KEEN } from '../../rules/features/keen';
import { FAN, KNIVES } from '../../rules/features/offhands';
import { BORROW } from '../../rules/features/buckle';
import type { Build, SlotBuild } from '../../rules/features/build';
import { RING, ringOf } from '../../rules/features/boots';
import { PLACES } from '../../rules/patch-places';
import { energyIn, wearOf, type ItemId, type WearSlot } from '../../rules/items';
import { BONUS, CHAIN, DAISY, ELEMENT_IDS, elementOf, KIND_IDS, kindles, pieceOf, PRICE, isElemental, type TAG_STEPS, TAG_IDS, TICK, type Added, type Around, type Change, type Element, type Kind, type Link, type PieceInfo, type Tag, type Zone } from '../../rules/patchwork';
import { ENERGY_PATCHES, GIVES, RELEASES, rushWith, SPIRIT, type Energy } from '../../rules/spirit';
import type { At, Does, Effect, Place, Stat, WHENS, What } from './effect';
import { lentBy, numbersOf } from './numbers';
import { round } from '../../rules/numbers';

const stat = (what: Stat, by: number, flat = false): Does => ({ k: 'stat', stat: what, by, ...(flat && { flat: true as const }) });

// ---- the bonuses for 4 and 8 of an element ----

/** much: how many times as strong, with the Efficacy of the patches that count. */
export function tagEffects(tag: Tag, step: (typeof TAG_STEPS)[number], much = 1): Effect[] {
  if (step === 4) return [{ does: { k: 'most', state: tag, by: BONUS.stacks } }, { does: tag === 'lightning' ? stat('speed', BONUS.lightning.quicker * much) : tag === 'life' ? stat('steal', BONUS.life.steals * much) : stat(tag === 'fire' ? 'burn' : tag === 'wind' ? 'gust' : tag === 'radiance' ? 'glow' : 'shadow', BONUS.first * much) }];
  const { fire: { bursts, erupts }, lightning: { storm }, life: { garden }, wind, shadow, radiance } = BONUS;
  switch (tag) {
    case 'fire': return [{ when: 'hit', does: { k: 'damage', part: erupts.part * much, of: 'hit' }, to: 'all', within: erupts.reach, once: true }, { when: 'burning_kill', does: { k: 'damage', much: bursts.damage * much }, to: 'all', within: bursts.reach }, { when: 'burning_kill', does: { k: 'stack', state: 'fire', many: 1 }, to: 'all', within: bursts.reach }];
    case 'lightning': return [{ when: 'fight', every: storm.every, does: { k: 'damage', much: storm.damage * much }, to: 'random', within: storm.reach }];
    case 'life': return [{ when: 'fight', every: garden.every, does: { k: 'heal', much: garden.heals * much }, to: 'group', within: garden.reach }, { when: 'fight', every: garden.every, does: { k: 'damage', much: garden.damage * much }, to: 'all', within: garden.reach }];
    case 'wind': return [{ does: stat('gust', wind.more * much) }];
    case 'shadow': return [{ does: stat('shadow', shadow.more * much) }];
    case 'radiance': return [{ does: stat('glow', radiance.more * much) }];
  }
}

// ---- what stacks do on an enemy ----

function holdEffects({ burns, slows, bursts, heals, shines, marks, flares, bares, gusts, bolts }: Hold, most: number): Effect[] {
  return [
    ...(burns ? [{ does: { k: 'damage', much: burns.rate }, per: ['second', 'stack'] } satisfies Effect] : []),
    ...(flares ? [{ when: 'finisher', does: { k: 'flares', state: 'fire', part: flares.part } } satisfies Effect] : []),
    ...(slows ? [{ does: { k: 'slow', part: slows.part }, to: 'enemy', per: 'stack' } satisfies Effect, { does: { k: 'mixes' } } satisfies Effect] : []),
    ...(bares ? [{ does: { k: 'bared', part: bares.part } } satisfies Effect] : []),
    ...(gusts ? [{ when: { stacks: most }, does: { k: 'raises' } }, { when: { stacks: most }, does: { k: 'damage', part: gusts.blows, of: 'stacked' }, to: 'all', within: gusts.reach }, { when: { stacks: most }, does: { k: 'uses_up' } }] satisfies Effect[] : []),
    ...(bolts ? [{ when: { stacks: most }, does: { k: 'bolts', each: bolts.each, jumps: bolts.jumps } }, { when: { stacks: most }, does: { k: 'uses_up' } }] satisfies Effect[] : []),
    ...(bursts ? [{ when: { stacks: most }, does: { k: 'damage', part: bursts.part * most, of: 'stacked' } }, { when: { stacks: most }, does: { k: 'stun' }, to: 'enemy', lasts: bursts.stuns }, { when: { stacks: most }, does: { k: 'uses_up' } }] satisfies Effect[] : []),
    ...(heals ? [{ when: 'hit', does: { k: 'heal', part: heals.part }, per: 'stack' } satisfies Effect, ...(heals.friends ? [{ when: 'hit', does: { k: 'heal', part: heals.part * heals.friends }, to: 'friends', within: heals.reach, per: 'stack' } satisfies Effect] : [])] : []),
    ...(shines ? [{ when: 'hit', does: { k: 'damage', part: shines.part, of: 'hit' }, to: 'all', within: shines.reach, per: 'stack' } satisfies Effect] : []),
    ...(marks ? [{ when: 'hit', does: { k: 'marked', state: 'shadow', part: marks.part }, per: 'stack' }, { does: { k: 'fades', by: marks.fades } }, { does: { k: 'highest' } }, ...(marks.copies ? [{ when: { stacks: marks.from }, does: { k: 'clone', part: marks.copies } } satisfies Effect] : [])] satisfies Effect[] : []),
  ];
}
/** The same with that many stacks. */
const times = (does: Does, many: number): Does => (does.k === 'slow' || does.k === 'marked' ? { ...does, part: does.part * many } : does.k === 'damage' || does.k === 'heal' ? { ...does, ...(does.much !== undefined && { much: does.much * many }), ...(does.part !== undefined && { part: does.part * many }) } : does);
/** All that an element does, in the order in which it happens: how a stack gets there, what each does, how many there can be and for how long, and what they come to together. */
export function stateEffects(e: Element, bends: readonly Bend[] = []): Effect[] {
  const { most, lasts, hold } = rulesFor(e, bends);
  if (isBase() && BASE_SAYS[e]) return BASE_SAYS[e]!().map((text): Effect => ({ does: { k: 'says', text } }));
  const all = holdEffects(hold, most), nth = all.findIndex(a => a.per === 'stack' || Array.isArray(a.per) && a.per.includes('stack')), each = all[nth];
  if (each) {
    // What goes on all the time reads as "7% for 6 s, up to 5 stacks". What a hit does needs to say that it counts for each stack.
    const second = Array.isArray(each.per);
    all[nth] = { ...each, stacks: { most, ms: lasts }, per: each.when ? each.per : second ? 'second' : undefined };
    all.splice(nth + 1, 0, { does: { k: 'max', does: times(each.does, most) }, ...(second && { per: 'second' as const }) });
  } else all.push({ does: { k: 'stays', state: e, ms: lasts } });
  return [{ when: 'hit', does: { k: 'stack', state: e, many: Math.round(hold.marks?.each ?? 1) } }, ...all, { does: { k: 'refresh', state: e } }];
}

/** What Shift does with a pendant's energy. */
export function releaseEffects(energy: Energy, efficacy = 1): Effect[] {
  const { yellow, blue, white } = RELEASES, rush = rushWith(efficacy);
  if (energy === 'white') return [{ does: stat('charge', white.dashes, true), lasts: white.lasts }, { does: stat('dash', -white.sooner), lasts: white.lasts }];
  return energy === 'yellow' ? [{ does: stat('attack', rush.quicker), lasts: yellow.lasts }, { when: 'hit', does: { k: 'gain', much: rush.gives }, once: true }] : [{ when: 'strike_next', does: stat('both', blue.stronger - 1), waits: blue.lasts }];
}

// ---- patches ----

const ALL_TAGS = Object.fromEntries(TAG_IDS.map(tag => [tag, 0])) as Record<Tag, number>;
export const isKind = (of: Tag | Kind): of is Kind => (KIND_IDS as readonly string[]).includes(of);
export const placeIn = ({ shape, size }: Zone): Place => (shape === 'line' ? 'line' : shape === 'circle' ? 'around' : shape === 'outline' ? 'ring' : { squares: size });
/** Which gear a change is only for. Null for any. */
const ONLY: { readonly [K in keyof Change]?: WearSlot } = { steals: 'weapon', crits: 'weapon', finishes: 'weapon', finales: 'weapon', opens: 'weapon', mirrors: 'weapon', giant: 'weapon', brims: 'weapon', ticks: 'weapon', plates: 'weapon', dares: 'boots', drinks: 'boots', holds: 'pendant', drums: 'pendant', bleeds: 'pendant' };
/** Which cooldown the Hourglass shortens. */
export const HASTENED = { weapon: 'right', offhand: 'cooldown', boots: 'dash', pendant: 'shift' } as const satisfies Record<WearSlot, string>;
const onlyFor = (change: Change): WearSlot | null => (Object.keys(change) as (keyof Change)[]).map(key => ONLY[key]).find(slot => !!slot) ?? null;

/** What a patch would add with so much around it, without a board. */
const probed = (change: NonNullable<PieceInfo['change']>, more: Partial<Around> = {}) => change({ empty: 0, charms: 0, seen: 0, tags: ALL_TAGS, ...more });
/** What a patch wants at its arrow. */
export function wants(item: ItemId): WearSlot | 'gear' | 'any' { const { change } = pieceOf(item) ?? {}, always = change && probed(change); return !always ? 'gear' : onlyFor(always) ?? (always.efficacy ? 'any' : 'gear'); }

/** What a change does, to whatever `on` says: the gear at an arrow, or in an area. slot: the piece it is on, once that is known. */
export function changeEffects(change: Change, on: Partial<Effect>, slot: WearSlot | null = onlyFor(change)): Effect[] {
  const { efficacy, stronger, quicker, bigger, grudge, twice, mends, steals, crits, finishes, finales, grander = finales, opens, mirrors, holds, drums, drinks, brims, bleeds, pricks, hastens, ticks, plates, dares, simmers } = change, all: Effect[] = [];
  const add = (does: Does, more: Partial<Effect> = {}) => { all.push({ ...on, does, ...(does.k === 'stat' && does.by < 0 && !['grudge', 'cooldown', 'taken', 'dash', 'right', 'shift', 'press'].includes(does.stat) && { bad: true as const }), ...more }); };
  if (efficacy) add(stat('efficacy', efficacy));
  if (stronger) add(stat('both', stronger));
  if (pricks) all.push(pricksEffect(pricks));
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
  if (plates) add({ k: 'plate', part: Math.min(TOUGH.plates.least, plates), most: TOUGH.plates.most }, { when: 'finisher' });
  if (dares) { add({ k: 'taunt' }, { when: 'dash_hit', to: 'enemy', lasts: TOUGH.dares.taunts }); add({ k: 'grudge', much: TOUGH.dares.grudge }, { when: 'dash_hit' }); add(stat('armor', dares, true), { when: 'dash_hit', lasts: TOUGH.dares.lasts }); }
  if (bleeds) add({ k: 'pays', health: ENERGY_PATCHES.health, least: ENERGY_PATCHES.spares });
  if (hastens) add(stat(slot ? HASTENED[slot] : 'press', -hastens));
  if (ticks) add({ k: 'sooner', ms: TICK.sooner * ticks, of: 'both' }, { when: 'finisher' });
  if (twice) { if (slot) add(slot === 'boots' ? stat('charge', 1, true) : stat('both', TWICE.part)); else add({ k: 'by', of: [['weapon', stat('both', TWICE.part)], ['boots', stat('charge', 1, true)]] }); }
  if (simmers) { const slow: Does = { k: 'simmers', part: simmers, ms: (SIMMER.parts - 1) * SIMMER.beat }, runs: Does = { k: 'runs', part: simmers, ms: RUN.steps * STEP_MS }; add(slot ? (slot === 'boots' ? runs : slow) : { k: 'by', of: [['weapon', slow], ['boots', runs]] }); }
  if (mends) add({ k: 'heal', much: BALM.heals }, { to: 'group', within: BALM.reach });
  if (drums) {
    const { ring, longer, longest } = ENERGY_PATCHES;
    add({ k: 'longer', ms: longer * drums, most: longest }, { what: 'yellow_pendant', when: 'rush' });
    add(stat('charge', ENERGY_PATCHES.dashes * drums, true), { what: 'white_pendant', when: 'flit' });
    add({ k: 'damage', much: ring.damage * drums }, { what: 'blue_pendant', when: 'surge', to: 'all', within: ring.reach }); add({ k: 'push' }, { what: 'blue_pendant', when: 'surge', to: 'all', within: ring.reach });
  }
  return all;
}
/** Whether it is about a cooldown. Gear shows only how long that really is, and the patch says by how much. */
export const isWait = ({ does, when, next }: Effect) => does.k === 'stat' && !when && !next && ['cooldown', 'dash', 'right', 'shift', 'press'].includes(does.stat);
/** What gear pays that lies where a patch has its red arrow. */
export const priceEffect = (slot: WearSlot): Does => (slot === 'weapon' ? stat('both', PRICE.stronger) : slot === 'pendant' && SPIRIT.on ? stat('flow', 1 / PRICE.wait - 1) : stat('cooldown', PRICE.wait - 1));
const PAYS: Effect = { at: 'back', does: { k: 'by', of: [['weapon', priceEffect('weapon')], ['boots', priceEffect('boots')], ['pendant', { k: 'stat', stat: 'flow', by: 1 / PRICE.wait - 1 }]] } };
/** On the patch itself the gear at its green arrow stands in front, by its Ability, instead of "On Trigger". */
const bySpecial = (e: Effect): Effect => (e.does.k === 'sooner' && e.what === 'any' ? e : e.when === 'trigger' || typeof e.when === 'object' && 'nth' in e.when && e.when.of ? { ...e, special: true } : e);

/** What a triggered patch gives the piece in front of it. much: with its Efficacy. */
export function momentDoes(gives: 'stronger' | 'sooner' | 'mends', slot: WearSlot, much = 1, item: ItemId = 'thorn_sword'): Pick<Effect, 'does' | 'to' | 'within' | 'next'> {
  if (gives === 'mends') return { does: { k: 'heal', much: BALM.heals * much }, to: 'group', within: BALM.reach, next: slot === 'weapon' ? 'hit' : 'use' };
  if (gives === 'stronger') return { does: stat('both', (MOMENT.stronger - 1) * much), next: slot === 'weapon' ? lentHits(item) : 'use' };
  return { does: slot === 'pendant' && SPIRIT.on ? { k: 'gain', much: GIVES.bee * much } : { k: 'sooner', ms: MOMENT.sooner * much, ...(slot === 'boots' && { of: 'dash' as const }) } };
}
const casts = (item: ItemId, much: number, power: number, many?: number): Effect => ({ does: { k: 'spell', item, ...(many && { many }), does: { k: 'damage', much: much * power } }, to: 'nearest' });
/** What a patch in a chain does once something sets it off. */
export function chainEffects({ does, spell, elements = [], might }: NonNullable<PieceInfo['chain']> & Partial<Pick<Link, 'elements' | 'might'>>, power = 1): Effect[] {
  const when = 'trigger' as const, damage = (much: number, more: Partial<Effect>): Effect => ({ when, does: { k: 'damage', much: much * power }, ...more }), stacks = elements.map((e): Effect => ({ does: { k: 'stack', state: e, many: round(might ?? 1) } }));
  switch (does) {
    case 'uses': return [{ when, at: 'front', does: { k: 'by', of: [['weapon', { k: 'swing' }], ['boots', stat('charge', 1, true)]] } }, { when, does: { k: 'uses' } }];
    case 'bursts': return [damage(CHAIN.burst.damage, { to: 'all', within: CHAIN.burst.reach }), ...stacks.map(s => ({ when, ...s }))];
    case 'echoes': return [{ when, does: { k: 'repeat', part: CHAIN.echo.part * power } }];
    case 'grows': return [{ when, does: { k: 'chain', by: CHAIN.grows * power } }];
    case 'stores': return [{ when: { nth: CHAIN.jar, of: 'trigger' }, does: { k: 'chain', by: CHAIN.stored * power } }];
    // One sentence for what it is, and whatever else it does in short. All of them go to the nearest enemy, see aim() in features/chains.ts.
    case 'casts': switch (spell) {
      case 'spirit': return [casts('spirit_bolt', THROW.damage * (elements.length ? 1 : PLAIN), power), ...stacks];
      case 'fireball': return [casts('fireball_patch', THROW.damage, power), { does: { k: 'splash', much: THROW.near * power, within: THROW.blast, state: 'fire', many: round(might ?? 1) } }];
      case 'bolt': return [casts('bolt_patch', THROW.damage, power), { does: { k: 'splash', much: THROW.near * power, more: LIGHTNING.jumps, within: LIGHTNING.reach } }];
      case 'heals': if (WISP.on) return [{ does: { k: 'heal', much: round(WISP.heals * WISP.times * power) }, to: 'needy', over: WISP.times * WISP.every }]; return [{ does: { k: 'spell', item: 'healing_patch', does: { k: 'heal', much: LIFE.heals * power } }, to: 'needy' }, { does: { k: 'heal', much: LIFE.health }, to: 'same', over: LIFE.health * LIFE.every }];
      case 'whirlwind': case 'sunbeam': { const { damage, near, reach, element } = CALLS[spell]; return [casts(`${spell}_patch`, damage, power), { does: { k: 'splash', much: near * power, within: reach, state: element, many: round(might ?? 1) } }]; }
      case 'claw': return [casts('claw_patch', CALLS.claw.damage, power), { does: { k: 'stack', state: 'shadow', many: round((ELEMENTALS.shadow.hold.marks?.each ?? 1) * (might ?? 1)) } }];
      case 'knives': return [casts('knife_patch', KNIVES.damage, power, FAN.many), ...stacks];
    }
  }
  return [];
}

/** Everything that a patch does, wherever it lies. mine: what the patches of whoever reads it change about elements. */
export function patchEffects(item: ItemId, mine: readonly Bend[] = []): Effect[] {
  const info = pieceOf(item);
  if (!info) return [];
  const { arrows, change, turns, greater, rooms, passes, joins, copies, conducts, sewn, chain, health, grows, counts, guards, clings, bends, over, needs, shades, raises, mixes } = info, all: Effect[] = [], at: At = arrows.length > 1 ? 'either' : 'front';
  const probe = (more: Partial<Around> = {}) => probed(change!, more);
  if (turns && isElemental(item)) all.push(...(greater ? ['greater', 'hotter', 'chain'] as const : ['touch'] as const).map((says): Effect => ({ does: { k: 'spreads', into: turns, says } })), ...stateEffects(turns, mine));
  else if (turns) all.push({ at, what: 'any', does: { k: 'turns', into: turns } }, ...stateEffects(turns, mine));
  if (rooms) all.push({ at, what: 'worn', does: { k: 'room', many: rooms } });
  if (passes) all.push({ does: { k: 'passes', many: arrows.length } });
  if (copies) all.push({ at, does: { k: 'copies' } });
  if (joins) all.push({ at, does: { k: 'joins' } });
  if (conducts) all.push({ does: { k: 'conducts' } });
  if (change) {
    const always = probe(), only = onlyFor(always), what: What = wants(item), on: Partial<Effect> = { at, what };
    all.push(...changeEffects(always, on, only));
    // What grows with something around it: once with one of each, and nothing else.
    all.push(...changeEffects(probe({ charms: 1 }), on).filter(() => !Object.keys(always).some(key => always[key as keyof Change])).map((e): Effect => ({ ...e, per: 'touching' })).slice(0, hasSome(probe({ charms: 1 })) ? undefined : 0));
    if (hasSome(probe({ empty: 1 })) && !hasSome(always)) all.push(...changeEffects(probe({ empty: 1 }), on).map((e): Effect => ({ ...e, per: 'pocket' })));
    if (counts && hasSome(probe({ seen: 1 })) && !hasSome(always)) all.push(...changeEffects(probe({ seen: 1 }), on).map((e): Effect => ({ ...e, per: isKind(counts.of) ? { kind: counts.of } : { tag: counts.of }, where: placeIn(counts.zone) })));
    if (!hasSome(always)) for (const tag of TAG_IDS) { const one = probe({ tags: { ...ALL_TAGS, [tag]: 1 } }); if (hasSome(one)) all.push(...changeEffects(one, on).map((e): Effect => ({ ...e, per: { tag } }))); }
    // At the patch of an element it strengthens that instead, by as much.
    if (SPIRIT.on && [always, probe({ charms: 1 }), probe({ empty: 1 }), probe({ seen: 1 }), probe({ tags: { ...ALL_TAGS, fire: 1 } })].some(kindles)) all.push(...all.filter(e => e.does.k === 'stat' && e.does.stat === 'both').map((e): Effect => ({ ...e, items: ELEMENT_IDS.filter(id => STRENGTHENED[id]).map(id => `${id}_patch` as const), does: stat('burn', (e.does as { by: number }).by) })));
    if (over) all.push(...changeEffects(probe({ over: true }), { when: 'over' }, only));
  }
  if (shades) all.push({ at: 'back', what: 'any', does: stat('efficacy', -shades), bad: true });
  if (item === 'acorn_rattle') all.splice(1, all.length, ...changeEffects({ grudge: -(probe().grudge ?? 0) }, { when: 'over' }));
  if (raises) all.push({ place: 'touching', what: 'element', does: { k: 'raises' } });
  if (sewn) {
    if ('pull' in sewn) all.push(...changeEffects(sewn.pull, { at: 'front' }), PAYS, ...(sewn.free ? changeEffects(sewn.free, { when: 'no_red' }) : [{ when: 'no_red', does: { k: 'nothing' }, bad: true } satisfies Effect]));
    if ('push' in sewn) all.push(...changeEffects(sewn.push, { at: 'front' }), PAYS, { at: 'back', what: 'patch', does: { k: 'stops' } });
    if ('moment' in sewn) {
      const weapon = momentDoes(sewn.moment, 'weapon'), pendant = momentDoes(sewn.moment, 'pendant'), on: Partial<Effect> = { when: 'trigger', at: 'front', ...(sewn.moment !== 'sooner' && { rests: MOMENT.every }) };
      if (sewn.moment === 'sooner') all.push({ ...on, does: { k: 'by', of: [['weapon', { k: 'sooner', ms: MOMENT.sooner, of: 'right' }], ['boots', momentDoes(sewn.moment, 'boots').does], ['pendant', pendant.does]] } }); else all.push({ ...on, ...weapon, next: sewn.moment === 'mends' ? 'use' : 'either' });
    }
    if ('hurries' in sewn) all.push({ at: 'starts', what: 'patch', does: { k: 'heard' } }, { at: 'front', what: 'any', does: { k: 'sooner', ms: DAISY.sooner } });
    if ('area' in sewn) {
      const to = sewn.to === 'all' ? 'any' : sewn.to;
      all.push(...changeEffects(sewn.change, { place: placeIn(sewn.area), of: to, ...(mixes && { per: 'element' as const }) }, null), ...(sewn.smothers ? [{ place: 'touching', of: 'patch', does: { k: 'stops' } } satisfies Effect] : []));
    }
    if ('spread' in sewn && PLACES.on === 'likes' && item === 'cloth_heart') all.push({ does: stat('health', sewn.spread, true) }); else if ('spread' in sewn) all.push({ does: stat('health', sewn.spread, true) }, { does: stat('health', -sewn.near, true), per: 'heart', where: { squares: 2 }, bad: true }, { does: { k: 'least', much: sewn.least } });
  } else if (health) all.push({ does: stat('health', health, true) });
  if (needs) all.push({ does: { k: 'only', with: needs }, bad: true });
  if (grows) all.push({ does: stat('health', grows.health, true), per: isKind(counts!.of) ? { kind: counts!.of } : { tag: counts!.of }, where: placeIn(counts!.zone) });
  if (guards) all.push({ does: stat('taken', -guards), capped: SHELTER.most });
  if (clings) all.push({ does: { k: 'crowd', armor: clings, within: TOUGH.burrs.reach, most: TOUGH.burrs.most } });
  if (chain) {
    const starts = chain.starts === 'hits' ? { nth: CHAIN.hits } : chain.starts === 'kills' ? 'kill' as const : 'hurt' as const, does = chain.does, each = does === 'passes' ? 'each' as const : 'front' as const;
    if (chain.starts) all.push({ when: starts, does: { k: 'triggers', at: 'front' } });
    else {
      // Without a moment of its own a line belongs to the spell above it.
      all.push(...chainEffects(chain).map((e): Effect => ({ when: 'trigger', ...e })));
      if (does !== 'uses') all.push({ when: does === 'stores' ? { nth: CHAIN.jar, of: 'trigger' } : 'trigger', does: { k: 'triggers', at: each } });
    }
  }
  if (bends) all.push(...bendEffects(bends));
  // What it costs you comes after everything that it does.
  return [...all.filter(e => !isPrick(e)), ...all.filter(isPrick)].map(bySpecial);
}
const isPrick = ({ does }: Effect) => does.k === 'stat' && does.stat === 'hits';
const hasSome = (change: Change) => Object.values(change).some(n => !!n);
/** What a patch that strengthens an element does to it. Only fire can be so far, whose word is its burn. */
/** What a Bramble Thorn costs you, whatever it points at. */
export const pricksEffect = (by: number): Effect => ({ does: stat('hits', by), bad: true });
export const kindledEffect = (by: number): Effect => ({ does: stat('burn', by) });
/** What a patch changes about elements. */
export function bendEffects({ on, most, hold, adds, plus, more }: Bend): Effect[] {
  return [
    ...(most ? [{ does: { k: 'most', state: on ?? 'each', by: most } } satisfies Effect] : []),
    ...(on && more?.['marks.each'] ? [{ does: { k: 'puts', state: on, by: more['marks.each'] } } satisfies Effect] : []),
    ...(plus && on ? holdEffects(rulesFor(on, [{ on, plus }]).hold, ELEMENTALS[on].most).slice(1).map((e): Effect => ({ ...e, state: on })) : []),
    ...(adds && on ? holdEffects(adds, ELEMENTALS[on].most) : []),
    ...(hold && on ? [{ does: { k: 'replaces', state: on } } satisfies Effect, ...holdEffects(hold, ELEMENTALS[on].most).map((e): Effect => ({ ...e, state: on }))] : []),
  ];
}

// ---- patches on a piece, once both are known ----

/** Whether more strength means damage, healing or both for this piece. */
export function bothOf(piece: SlotBuild): 'both' | 'damage' | 'healing' {
  const { deals, heals = [], grows = 0 } = numbersOf(piece);
  return heals.reduce((a, b) => a + b, 0) <= grows ? 'damage' : deals ? 'both' : 'healing';
}
/** What people do with this piece to set off a patch at its green arrow. */
export const usedBy = (item: ItemId): keyof typeof WHENS => (wearOf(item) === 'boots' ? 'dash' : wearOf(item) === 'weapon' ? 'finisher' : energyIn(item) ? 'shift' : 'use');
/** Whether a main hand's right click triggers patches as its Finisher does. The bolts of the Silver Staff don't, because magic-bolt.ts counts them as a move of their own. */
export const rightTriggers = (item: ItemId) => item !== 'storm_staff';
/** When the element of a pendant gets onto enemies. */
const PUTS = { yellow: 'shift_hit', blue: 'strike_next', white: 'dash_hit' } as const satisfies Record<Energy, unknown>;
/** What an element does to a piece. Boots hit nobody themselves: a ring runs out from where the dash ends. A pendant puts it on with what Shift does: on top of every hit in a Rush, once with the strike that takes a Surge, and with the dashes of a Flit. */
export function elementOn({ item, stronger, embers, might = 1 }: Pick<SlotBuild, 'item' | 'stronger' | 'embers' | 'might'>, element: Element): Effect[] {
  const energy = energyIn(item), puts: Does = { k: 'stack', state: element, many: round((ELEMENTALS[element].hold.marks?.each ?? 1) * might * (energy === 'yellow' || energy === 'blue' ? RELEASES[energy].stacks : 1)) };
  if (wearOf(item) === 'boots') return [{ when: 'dash_end', does: { k: 'damage', much: RING.damage * stronger }, to: 'all', within: ringOf(item) }, { when: 'dash_end', does: puts, to: 'hit' }];
  return [{ when: embers?.includes(element) ? 'finisher' : energy ? PUTS[energy] : 'hit', does: puts }];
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
  if (sewn && 'hurries' in sewn && slot) return { does: { k: 'sooner', ms: DAISY.sooner * much, of: slot === 'boots' ? 'dash' : slot === 'pendant' ? 'shift' : 'right' } };
  if (!sewn || !('moment' in sewn) || !slot) return null;
  if (sewn.moment === 'sooner' && slot === 'weapon') return { does: { k: 'sooner', ms: MOMENT.sooner * much, of: 'right' } };
  const gives = momentDoes(sewn.moment, slot, much, piece.item);
  return gives.does.k === 'stat' ? { ...gives, does: { ...gives.does, stat: bothOf(piece) } } : gives;
}
/** All that one patch does to one piece. */
export function attachedEffects(piece: SlotBuild, added: Added, slots: Build['slots']): Effect[] {
  const { item, elements } = piece, slot = wearOf(item)!, { change = {} } = added, both = bothOf(piece), own = (does: Does): Does => (does.k === 'stat' && does.stat === 'both' ? { ...does, stat: both } : does);
  if (added.element) return elementOn(piece, elementOf(added.does)!);
  if (added.rooms) return [{ does: { k: 'room', many: added.rooms } }];
  if (added.pays) return [{ does: own(priceEffect(slot)), bad: true }];
  if (added.uses) return [{ when: 'trigger', does: slot === 'boots' ? stat('charge', 1, true) : { k: 'swing' } }];
  if (added.sets || added.starts) return [{ does: { k: 'sets', by: usedBy(item), ...(!rightTriggers(item) && { alone: true as const }) } }];
  if (added.setBy) { const gives = givesTo(added, piece); return gives ? [{ when: 'trigger', ...gives }] : []; }
  if (added.joins) return lentEffects(slots[added.joins]!, piece);
  // Boots without an element have only their speed.
  const { efficacy, stronger, bigger, grudge, ...rest } = change, useful = slot !== 'boots' || elements.length ? change : rest;
  return changeEffects(useful, {}, slot).map((e): Effect => ({ ...e, does: own(e.does) }));
}
