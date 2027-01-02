// Everything that a patchwork gives right now, for whoever shows it: each piece of gear with its numbers, what adds up, the chains and the tags.
// Every `from` is a place in board.pieces, so that a page can light up where something comes from.
import { TOUCH } from '../../rules/patch-touch';
import { tagsShown } from '../tags-shown';
import { buildFrom } from '../../rules/features/build';
import { TWICE } from '../../rules/features/way-numbers';
import { KEEN } from '../../rules/features/keen';
import { SHELTER } from '../../rules/features/combat';
import { TOUGH } from '../../rules/features/tough';
import { givenBy, ownGrudge } from '../../rules/features/shield';
import { energyIn, ITEMS, shieldSlot, WEAR_SLOTS, type ItemId, type WearSlot } from '../../rules/items';
import { BONUS, ELEMENTS, pieceOf, PRICE, stepOf, TAG_IDS, TAG_STEPS, work, wornOn, type Board, type Change, type Core, type Tag } from '../../rules/patchwork';
import { CLOTH } from '../../rules/patch-places';
import { attachedOn, onceEach, NAMES, PLENTY, signed, sumOf, type Fact } from './board-text';
import { chainsOn, type Chain } from './chain-text';
import { inOne, lessOf, STATS, toneOf, upper, type Effect } from './effect';
import { bothOf, isWait, patchEffects } from './effects';
import { percent } from './stats';
import { bonusLines, bonusText, TAG_NAMES } from './tags';

/** from: which patch, or null for the bonus of a tag. That one has `by`, all the patches that count for it, and names them. */
export interface Part { from: number | null; name: string; value: string; tag?: Tag; by?: readonly number[] }
/** One thing that adds up. to: the piece it is for, or null for you. much: the same as value as a number, to compare. less: smaller is better. */
export interface Stat { sort: string; name: string; /** Its words behind the value: "+15% damage below 35% health". */ word: string; value: string; much: number; less?: true; to: WearSlot | null; parts: Part[]; /** The same without what tags add, because a page that shows their bonuses says that there. Null if nothing else adds to it. */ own: { value: string; much: number } | null }
/** What one patch does that is no number among the stats. bad: a price or a penalty. */
export interface Added { from: number; patch: ItemId; text: string; bad?: true }
export interface Gains {
  /** lines: what patches do to this piece that is no number among the stats, such as an element or something that happens On Trigger. */
  gear: { slot: WearSlot; item: ItemId; /** Null if it isn't on the board. */ from: number | null; facts: Fact[]; /** What the board makes of it. */ core: Core | undefined; /** What changes the cooldown of its right click or of Shift. */ waits: Part[]; lines: Added[] }[];
  /** What patches change about elements, whichever gear has them. */
  everywhere: Added[];
  /** What draws spirit energy from the pendant, and how much each time. */
  draws: { from: number; name: string; costs: number }[];
  stats: Stat[];
  /** Each by what starts it. Those with `by` belong on that gear's card, the others are for you. */
  chains: Chain[];
  /** Only tags of which there is at least one, and none before their time (tags-shown.ts). next: how many it takes for the next bonus, or null after the last. */
  tags: { tag: Tag; name: string; count: number; next: number | null; from: number[]; steps: { at: (typeof TAG_STEPS)[number]; on: boolean; /** Plain words. */ text: string; /** HTML, one line for each thing that it does. */ lines: string[] }[] }[];
}

/** What a few stats are called among the facts of a piece (board-text.ts). */
const FACTS: Readonly<Record<string, string>> = { quicker: 'speed', bigger: 'range' };
const said = inOne;
/** What a patch does, with whatever is bad about it in a line of its own. */
const addedBy = (from: number, patch: ItemId, effects: readonly Effect[]): Added[] => { const bad = effects.filter(e => toneOf(e) === 'pays'), good = effects.filter(e => !bad.includes(e)); return [...(good.length ? [{ from, patch, text: said(good) }] : []), ...(bad.length ? [{ from, patch, text: said(bad), bad: true as const }] : [])]; };
const tidy = (n: number) => Math.round(n * 1000) / 1000;

export function gainsOf(board: Board): Gains {
  const does = work(board), { cores, tags } = does, { slots } = buildFrom(board, wornOn(board)), attached = attachedOn(board, does), sum = sumOf(board), stats: Stat[] = [];
  const nameOf = (from: number) => ITEMS[board.pieces[from]!.item].name;
  /** What 4 of an element bring, as one more part of a sum. */
  const bonus = (tag: Tag, much: number): Part[] => (stepOf(tags[tag].count) ? [{ from: null, tag, by: [...tags[tag].from], name: `${tags[tag].count} ${TAG_NAMES[tag]}`, value: signed(much * tags[tag].much) }] : []);
  const add = (sort: string, name: string, much: number, value: string, to: WearSlot | null, parts: Part[], less = false, own: number | null = null, say: (n: number) => string = signed) => {
    if (Math.abs(much) < 0.001) return;
    // Before tags are shown, nothing else on the page says what they add.
    const tagged = tagsShown() && parts.some(p => p.from === null && p.tag), alone = own ?? much;
    stats.push({ sort, name, word: sum.slots.find(s => s.slot === to)?.facts.find(f => f.sort === (FACTS[sort] ?? sort))?.word ?? name, value, much: tidy(much), ...(less && { less }), to, parts, own: !tagged ? { value, much: tidy(much) } : Math.abs(alone) < 0.001 ? null : { value: say(alone), much: tidy(alone) } });
  };
  const on = board.pieces.flatMap((p, id) => (does.off.has(id) ? [] : [{ id, info: pieceOf(p.item)!, much: does.much.get(id) ?? 1 }]));
  // A cooldown says only how long it is, and which patches that comes from.
  const waits: { [S in WearSlot]?: Part[] } = {};

  for (const slot of WEAR_SLOTS) {
    const core = cores[slot], piece = slots[slot];
    if (!core || !piece) continue;
    const of = (key: keyof Change): Part[] => core.added.flatMap(({ from, change }) => { const n = change?.[key]; return typeof n === 'number' && n ? [{ from, name: nameOf(from), value: signed(n) }] : []; });
    const faster = core.added.flatMap(({ from, change }): Part[] => (change?.hastens ? [{ from, name: nameOf(from), value: '' }] : []));
    const pays = core.added.filter(a => a.pays), both = STATS[bothOf(piece)];
    const strong = core.stronger * (core.twice && slot !== 'boots' ? 1 + TWICE.part : 1) - 1;
    add('stronger', upper(both), strong, signed(strong), slot, [...of('stronger'), ...(slot === 'boots' ? [] : core.added.flatMap(({ from, change }): Part[] => (change?.twice ? [{ from, name: nameOf(from), value: signed(TWICE.part) }] : []))), ...(slot === 'weapon' ? pays.map(a => ({ from: a.from, name: nameOf(a.from), value: signed(PRICE.stronger) })) : [])]);
    add('efficacy', NAMES.efficacy, core.efficacy - 1, signed(core.efficacy - 1), slot, of('efficacy'));
    if (slot === 'weapon') add('quicker', NAMES.speed, core.quicker - 1, signed(core.quicker - 1), slot, [...of('quicker'), ...bonus('lightning', BONUS.lightning.quicker)]);
    // A pendant with energy fills faster.
    else if (energyIn(core.item)) { add('holds', NAMES.energy, core.holds, signed(core.holds), slot, of('holds')); add('energy', NAMES.gains, core.quicker - 1, signed(core.quicker - 1), slot, [...of('quicker'), ...bonus('lightning', BONUS.lightning.quicker), ...pays.map((a): Part => ({ from: a.from, name: nameOf(a.from), value: signed(PRICE.wait - 1) }))]); }
    // Everything else waits, so more Speed is a shorter cooldown.
    else add('wait', NAMES.wait, 1 / core.quicker - 1, signed(1 / core.quicker - 1), slot, [...of('quicker'), ...bonus('lightning', BONUS.lightning.quicker), ...pays.map((a): Part => ({ from: a.from, name: nameOf(a.from), value: '' })), ...faster].map((p): Part => ({ ...p, value: '' })), true);
    waits[slot] = [...of('quicker'), ...bonus('lightning', BONUS.lightning.quicker), ...(slot === 'weapon' ? [] : pays.map((a): Part => ({ from: a.from, name: nameOf(a.from), value: '' }))), ...faster].map((p): Part => ({ ...p, value: '' }));
    add('bigger', NAMES.range, core.bigger - 1, signed(core.bigger - 1), slot, of('bigger'));
    add('steals', NAMES.steals, core.steals, `+${percent(core.steals)}`, slot, [...of('steals'), ...bonus('life', BONUS.life.steals)]);
    add('crits', NAMES.crits, core.crits, percent(Math.min(KEEN.most, core.crits)), slot, of('crits'));
    add('brims', `${upper(both)} ${PLENTY}`, core.brims, signed(core.brims), slot, of('brims'));
    const flat = (key: 'dares') => core.added.flatMap(({ from, change }): Part[] => (change?.[key] ? [{ from, name: nameOf(from), value: `−${lessOf(change[key])}` }] : []));
    add('plates', NAMES.plates, core.plates, percent(Math.min(TOUGH.plates.least, core.plates)), slot, of('plates'));
    add('dares', NAMES.dares, core.dares, `−${lessOf(core.dares)}`, slot, flat('dares'));
    add('finishes', NAMES.finishes, core.finishes, `+${percent(core.finishes)}`, slot, of('finishes'));
    const own = ownGrudge(core.item) - 1, grudge = core.grudge - 1 + own;
    add('grudge', NAMES.grudge, grudge, signed(grudge), slot, [...(own ? [{ from: core.placed, name: nameOf(core.placed), value: signed(own) }] : []), ...of('grudge')]);
  }
  const worn = wornOn(board), shield = shieldSlot(worn), gives = givenBy(worn), health = does.health + gives.health;
  /** The shield itself, for what it gives. */
  const from = (much: number, value = `+${much}`): Part[] => (shield && much ? [{ from: cores[shield]?.placed ?? null, name: ITEMS[worn[shield]!].name, value }] : []);
  add('health', NAMES.health, health, `+${health}`, null, [...from(gives.health), ...[...does.healths].map(([from, n]) => ({ from, name: nameOf(from), value: `+${n}` }))]);
  add('knits', NAMES.knits, does.knits, `+${Math.round(does.knits * 10) / 10}`, null, [...does.likes].flatMap(([from, { all }]) => ((all?.length ?? 0) >= CLOTH.from ? [{ from, name: nameOf(from), value: `+${CLOTH.heals}` }] : [])));
  add('armor', NAMES.armor, gives.armor, `−${lessOf(gives.armor)}`, null, from(gives.armor, `−${lessOf(gives.armor)}`));
  add('pricks', NAMES.pricks, does.pricks, signed(does.pricks), null, [...Object.values(cores).flatMap(core => core.added.map(({ from, change }) => ({ from, pricks: change?.pricks }))), ...[...does.kindles].map(([from, { pricks }]) => ({ from, pricks }))].flatMap(({ from, pricks }) => (pricks ? [{ from, name: nameOf(from), value: signed(pricks) }] : [])), true);
  const first = stepOf(tags.fire.count) ? BONUS.first * tags.fire.much : 0, hotter = does.bends.reduce((n, { more }) => n * (1 + (more?.['burns.rate'] ?? 0)), 1 + first) - 1, raised = Math.max(0, (cores.weapon?.elements.includes('fire') ? cores.weapon.level ?? 1 : 1) - 1) * ELEMENTS.hotter;
  // Without Fire on the board there is nothing to burn hotter. Only the trials leave it out so far.
  if (hotter && (tags.fire.count || !TOUCH.on)) add('burn', NAMES.burn, hotter, signed(hotter), null, [...[...does.kindles].map(([from, { by }]): Part => ({ from, name: nameOf(from), value: signed(by) })), ...Object.values(cores).flatMap((core): Part[] => { const by = core.elements.includes('fire') && pieceOf(core.item)?.imbues; return by ? [{ from: core.placed, name: ITEMS[core.item].name, value: signed(by) }] : []; }), ...(raised ? cores.weapon!.added.filter(a => a.element && pieceOf(board.pieces[a.from]!.item)?.greater).map((a): Part => ({ from: a.from, name: nameOf(a.from), value: signed(raised) })) : []), ...bonus('fire', BONUS.first)]);
  const armor = (n: number) => `−${lessOf(n * TOUGH.burrs.most)}`;
  add('clings', NAMES.clings, does.clings, armor(does.clings), null, on.flatMap(({ id, info, much }) => (info.clings ? [{ from: id, name: nameOf(id), value: armor(info.clings * much) }] : [])));
  const guards = Math.min(SHELTER.most, does.guards);
  add('guards', NAMES.taken, -guards, signed(-guards), null, on.flatMap(({ id, info, much }) => (info.guards ? [{ from: id, name: nameOf(id), value: signed(-info.guards * much) }] : [])), true);
  add('pricks', NAMES.pricks, does.pricks, signed(does.pricks), null, [...Object.values(cores).flatMap(core => core.added.map(({ from, change }) => ({ from, pricks: change?.pricks }))), ...[...does.kindles].map(([from, { pricks }]) => ({ from, pricks }))].flatMap(({ from, pricks }) => (pricks ? [{ from, name: nameOf(from), value: signed(pricks) }] : [])), true);

  /** Whether this is a number that stands among the stats of that piece already. */
  const counted = (slot: WearSlot, from: number, { does, when, next }: Effect) => does.k === 'stat' && !when && !next && stats.some(s => s.to === slot && s.own && s.parts.some(p => p.from === from));
  return {
    gear: sum.slots.map(({ slot, item, facts }) => { const from = cores[slot]?.item === item ? cores[slot].placed : null; return { slot, item, from, facts, core: cores[slot], waits: waits[slot] ?? [], lines: onceEach(attached.filter(a => a.to === from && !a.quiet && a.tone !== 'sets')).flatMap(a => addedBy(a.from, a.patch, a.effects.filter(e => !isWait(e) && !counted(slot, a.from, e)))) }; }),
    everywhere: on.flatMap(({ id, info }) => (info.bends ? addedBy(id, board.pieces[id]!.item, patchEffects(board.pieces[id]!.item)) : [])),
    draws: does.flows.flatMap(f => (f.draws ? [{ from: f.to, name: nameOf(f.to), costs: f.draws }] : [])),
    stats,
    chains: chainsOn(board, does),
    tags: TAG_IDS.filter(tag => !TOUCH.on && tagsShown() && tags[tag].count).map(tag => { const { count, from, much } = tags[tag]; return { tag, name: TAG_NAMES[tag], count, next: TAG_STEPS.find(s => s > count) ?? null, from: [...from], steps: TAG_STEPS.map(at => ({ at, on: count >= at, text: bonusText(tag, at, much), lines: bonusLines(tag, at, much) })) }; }),
  };
}
