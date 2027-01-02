// The panel at the right of the patchwork, in two cards, with Bonuses first, right below Damage and how much you can take. Gear: what each piece does right now, and all that patches do to this very piece. Bonuses: only what is for everything (gains.ts):
// numbers without a piece, what patches change about elements, the elements with their steps, and what the fight sets off. Each thing stands in one of the two. An element without a bonus yet stands last.
// They get the board as it is and as it would be, so while a patch is moved, everything that changes is marked and numbers show what they were.
// data-from and data-to are places in board.pieces: patchwork.ts lights up those when someone points at a line.
import { TOUCH } from '../../../rules/patch-touch';
import { momentsAt } from '../touch-text';
import { GEAR_LOOK, momentsOn, type Moment, type Said } from '../gear-moments';
import './gear-moments.css';
import { spotsIn } from '../../../rules/patch-spots';
import { ITEMS, type ItemId, type WearSlot } from '../../../rules/items';
import { rightOf } from '../../../rules/clicks';
import { SPIRIT } from '../../../rules/spirit';
import type { Board, Core, Working } from '../../../rules/patchwork';
import { tagsShown } from '../../tags-shown';
import { abilityOf, type Fact } from '../board-text';
import { inOne, lower, plainOf, pricesOf, STATS, WHENS, type Price } from '../effect';
import { stepsList, type Chain } from '../chain-text';
import { TANK } from '../../../rules/tank-trial';
import { colorOfChain } from './patchwork-order';
import type { Added, Gains, Part, Stat } from '../gains';
import { rightPriceOf, shiftOf, withPiece } from '../item-effects';
import { SLOT_COLORS } from '../kinds';
import { picture } from '../pictures';
import { rightKnown } from '../right-known';
import { TAG_COLORS } from '../tags';
import { underlined } from '../words';

/** What a piece does comes first on its card, and each says which bonuses are in it already (`sort` in gains.ts). Those don't stand there a second time. */
const RESULTS: Readonly<Record<string, readonly string[]>> = { energy: ['holds'], gains: ['energy'], damage: ['stronger'], jumps: ['stronger'], healing: ['stronger'], wait: ['wait'] };
/** All numbers in a text, added up: "7, 7, 14" is 28. */
const total = (text: string) => (text.replace(/−/g, '-').match(/-?\d+(\.\d+)?/g) ?? []).reduce((n, one) => n + Number(one), 0);
const signed = (part: number) => `${part < 0 ? '−' : '+'}${Math.round(Math.abs(part) * 100)}%`;
/** From one value to another. A combo has too many numbers to say them all twice, so it says how much more it comes to. */
function step(was: string | undefined, now: string, less = false): string {
  if (!was || was === now) return '';
  const by = total(now) - total(was), tone = !by ? '' : by > 0 !== less ? 'better' : 'worse', part = total(was) ? by / total(was) : 0;
  return !now.includes(',') && !was.includes(',') ? `<small>${was} →</small>` : Math.round(part * 100) ? `<small class="${tone}">${signed(part)}</small>` : '';
}
/** Where something comes from, for whoever points at it (patchwork.ts). */
const partsOf = (all: readonly Part[], to: number | null) => `data-from="${fromOf(all.flatMap((p): readonly (number | null)[] => p.by ?? [p.from]))}" ${to === null ? '' : `data-to="${to}"`} ${all.length ? `data-parts="${[...new Set(all.map(p => `${p.name}${p.value ? ` ${p.value}` : ''}`))].map(said => { const n = all.filter(p => !p.value && p.name === said).length; return n > 1 ? `${n} × ${said}` : said; }).join(all.some(p => p.by) ? '; ' : ', ')}"` : ''}`;
function factText(f: Fact, was: Fact | undefined, moving: boolean, about: string): string {
  // At rest it is only green or red, and pointing at it says why. While something is moved it is compared to how it is now.
  const moves = moving && was?.value !== f.value, by = step(moves ? was?.value : undefined, f.value, f.sort === 'wait'), tone = moves && was ? total(f.value) > total(was.value) !== (f.sort === 'wait') ? 'more' : 'less' : f.changed ? f.worse ? 'less' : 'more' : '';
  return `<span class="${tone} ${moves ? 'moves' : ''}" ${about}>${by.includes('→') ? `${by} ` : ''}<b>${f.value}</b> ${underlined(f.word)}${by && !by.includes('→') ? ` ${by}` : ''}</span>`;
}
/** A second line for what costs Energy: its button, the cost and how long the cooldown is. */
function buttonText(name: string, price: Price, was: Price | null, about: string): string {
  const waits = price.wait ? pricesOf({ wait: price.wait, tone: price.tone }) : [], moves = !!waits.length && !!was?.wait && Math.round(was.wait) !== Math.round(price.wait!);
  // While something is moved, its color says whether that makes it better than it is now.
  const now = moves ? pricesOf({ wait: price.wait, tone: price.wait! < was.wait! ? 'better' : 'worse' }) : waits;
  return `<p class="right"><span>${name}</span>${pricesOf({ ...price, wait: 0 }).map(p => `<span>${p}</span>`).join('')}${now.map(p => `<span class="${moves ? 'moves' : ''}" ${about}>${moves ? `<small>${plainOf(pricesOf({ wait: was.wait })[0]!).replace(` ${STATS.cooldown}`, '')} →</small> ` : ''}${p}</span>`).join('')}</p>`;
}
/** What the right click of a main hand costs, with the newer kind of gear. */
const rightPrice = (item: ItemId, core: Core | undefined): Price | null => (SPIRIT.on && rightKnown() && rightOf(item) ? withPiece(rightPriceOf(item, core?.elements[0]), core, rightPriceOf(item).wait) : null);
const fromOf = (all: Iterable<number | null>) => [...new Set(all)].filter(n => n !== null).join(' ');
/** Pointing at its start lights up the whole chain, and at a step what does that. */
/** On the pages for the tank each step has the picture of its patch in place of a number. */
const stepMark = (board: Board, from: readonly number[]) => (TANK.on ? `<i class="step">${picture(board.pieces[from[0]!]!.item, false, true)}</i>` : '');
const chainText = (board: Board) => (c: Chain) => `<div class="chain${TANK.on ? ' pictured' : ''}" style="--chain:${colorOfChain(c)}" data-from="${fromOf([...c.from, ...c.steps.flatMap(s => s.from)])}"><b>${c.starts}:</b> ${stepsList(c, s => `data-from="${s.from.join(' ')}"`, s => stepMark(board, s.from))}</div>`;

type Tag = Gains['tags'][number];
/** A row for each of these steps, with how many more it takes. */
const stepRows = (t: Tag, steps: Tag['steps'], look: (s: Tag['steps'][number]) => string = () => '') => `<ol>${steps.map(s => `<li class="${s.on ? 'on' : ''} ${look(s)}"><b>${s.at}</b><span>${s.on ? '' : `<span class="lacks">Needs ${s.at - t.count} more.</span> `}${s.lines.map(l => `<span class="line">${underlined(l)}</span>`).join('')}</span></li>`).join('')}</ol>`;
/** Every step of an element, for the tooltip of its block. */
export const stepsTip = (t: Tag | undefined) => (t ? `<div class="tip-text"><h2>${t.count} ${t.name}</h2><div class="element" style="--tag:${TAG_COLORS[t.tag]}">${stepRows(t, t.steps)}</div></div>` : '');
/** One element: how many there are, as pictures of what counts, and a row for each step that is reached and the one after it. The steps after that are only numbers, and pointing at the block says all of them. */
function elementText(t: Tag, was: Tag | undefined, board: Board, moving: boolean, brief: boolean): string {
  const had = (at: number) => !!was?.steps.find(s => s.at === at)?.on;
  // What counts, and an empty place for each that is missing for the next step.
  const who = [...t.from.map(id => `<i data-from="${id}">${picture(board.pieces[id]!.item, false, true)}</i>`), ...Array.from({ length: Math.max(0, (t.next ?? t.count) - t.count) }, () => '<i class="none"></i>')].join('');
  const count = moving && (was?.count ?? 0) !== t.count ? `moves ${t.count > (was?.count ?? 0) ? 'better' : 'worse'}` : '';
  const seen = t.steps.filter((s, i) => s.on || !brief && (!i || t.steps[i - 1]!.on)), later = t.steps.filter(s => !seen.includes(s));
  return `<div class="element ${t.steps[0]!.on ? '' : 'waits'}" data-tip="steps-${t.tag}" data-at="steps-${t.tag}" style="--tag:${TAG_COLORS[t.tag]}" data-from="${fromOf(t.from)}"><h4><span class="${count}">${t.count} ${t.name}</span><span class="who">${who}</span>${later.length ? `<span class="next">${later.map(s => `<b>${s.at}</b>`).join('')}</span>` : ''}</h4>${seen.length ? stepRows(t, seen, s => (moving && had(s.at) !== s.on ? `moves ${s.on ? 'better' : 'worse'}` : '')) : ''}</div>`;
}

/** The name of a number in the middle of a line. Defined words keep their capital. */
const inLine = (name: string) => ((Object.values(STATS) as string[]).includes(name) ? name : lower(name));
/** Without what the elements add, which their own blocks say. */
const alone = (all: readonly Stat[]) => all.flatMap(s => (s.own ? [{ ...s, ...s.own }] : []));
/** One number that adds up, with its value as it was if that changes. lost: it is about to be gone. */
function chip(s: Stat, was: Stat | undefined, moving: boolean, lost: boolean, to: number | null): string {
  const moves = moving && (lost || was?.value !== s.value), better = lost ? s.much > 0 === !!s.less : (s.much - (was?.much ?? 0) > 0) !== !!s.less, good = s.much > 0 !== !!s.less;
  const value = lost ? `<small>${s.value} →</small> <b>none</b>` : `${moves && was ? `<small>${was.value} →</small> ` : ''}<b>${s.value}</b>`;
  return `<span class="${s.to ? '' : 'gain'} ${(moves ? better : good) ? 'more' : 'less'} ${moves ? 'moves' : ''}" ${lost ? '' : partsOf(s.parts.filter(p => !p.tag || !tagsShown()), to)}>${value} ${underlined(s.to ? s.word : inLine(s.name))}</span>`;
}

/** What single patches do that is no number. Two of the same say it once. */
function addsText(lines: readonly Added[], to: number | null): string {
  const said = new Map<string, { patch: ItemId; text: string; from: number[]; bad?: true | undefined }>();
  for (const l of lines) { const id = `${l.patch} ${l.text}`, line = said.get(id) ?? { patch: l.patch, text: l.text, from: [], bad: l.bad }; line.from.push(l.from); said.set(id, line); }
  const all = [...said.values()].map(l => `<li class="${l.bad ? 'less' : ''}" data-from="${fromOf(l.from)}" ${to === null ? '' : `data-to="${to}"`}><i>${picture(l.patch, false, true)}</i><span>${l.from.length > 1 ? `<b>×${l.from.length}</b> ` : ''}${underlined(l.text)}</span></li>`).join('');
  return all && `<ul class="adds">${all}</ul>`;
}

/** The buttons between the looks on trial (gear-moments.ts). */
const looksRow = () => `<span class="looks">${([['words', 'In words'], ['pictures', 'In pictures'], ['today', 'Today']] as const).map(([look, name]) => `<button type="button" data-look="${look}" aria-pressed="${GEAR_LOOK.look === look}">${name}</button>`).join('')}</span>`;
/** What gear does, moment by moment. had: the same as the board is now, while something is moved, so that what changes is marked. */
function momentCards(all: readonly Moment[], had: readonly Moment[] | null, old: Board | null, board: Board, prices: ReadonlyMap<string, string>): string {
  const pic = (id: number) => `<i data-from="${id}">${picture(board.pieces[id]!.item, false, true)}</i>`, pics = (s: Said) => s.from.map(pic).join(s.again && !s.after ? '<b class="then">→</b>' : '');
  /** Patches that did something then and won't any more. */
  const lostAt = (m: Moment) => { const now = new Set(all.find(a => a.key === m.key)?.said.flatMap(s => s.from).map(id => board.pieces[id]!.item)); return [...new Set(had?.find(h => h.key === m.key)?.said.flatMap(s => s.from).map(id => old!.pieces[id]!.item))].filter(item => !now.has(item)).map(item => `<i>${picture(item, false, true)}</i>`).join(''); };
  const gone = (had ?? []).filter(h => !all.some(m => m.key === h.key)).map((m): Moment => ({ ...m, gear: null, facts: [], said: [] }));
  return [...all, ...gone].map(m => {
    const was = had?.find(h => h.key === m.key), key = (s: Said) => `${s.text} ${s.again ? s.from.length : ''}`, isNew = (s: Said) => !!had && !was?.said.some(h => key(h) === key(s));
    const facts = m.facts.map(f => factText(f, was?.facts.find(b => b.sort === f.sort), !!had && !!was, partsOf([], m.gear))).join(''), price = prices.get(m.key) ?? '', lost = lostAt(m);
    const lines = m.said.map(s => `<li class="${s.costs ? 'less' : ''} ${s.after ? 'after' : ''} ${s.again ? 'again' : ''} ${isNew(s) ? 'moves' : ''}" data-from="${s.from.join(' ')}"><span class="who">${pics(s)}</span>${s.again ? s.after ? '' : `<span>${`Sets off ${s.from.length > 1 ? 'these' : 'this'}${m.said.length > 1 ? ' too' : ''}`}</span>` : `<span>${underlined(s.text)}</span>`}</li>`).join('') + (lost && `<li class="gone"><span class="who">${lost}</span><span>No longer</span></li>`);
    const head = `${m.gear === null ? '' : `<i class="with" data-from="${m.gear}">${picture(board.pieces[m.gear]!.item, false, true)}</i>`}<h4>${m.name}</h4>`, tag = `style="--slot:${m.slot ? SLOT_COLORS[m.slot] : '#e9d8b4'}"`;
    if (GEAR_LOOK.look === 'words') return `<div class="moment" ${tag}><div class="top">${head}<p>${facts}${price}</p></div>${lines ? `<ul>${lines}</ul>` : ''}</div>`;
    const row = m.said.map(s => `<span class="${s.after ? 'after' : ''} ${s.costs ? 'less' : ''} ${isNew(s) ? 'moves' : ''}">${pics(s)}</span>`).join('') + (lost && `<span class="gone">${lost}</span>`);
    return `<details class="moment short" ${tag}><summary class="top">${head}<span class="who">${row}</span></summary><p>${facts}${price}</p>${lines ? `<ul>${lines}</ul>` : ''}</details>`;
  }).join('');
}

/** before: as the board is now. after: as it would be, or the same. board and does: the one it would be. moving: they are to be compared. brief: the next step of an element is only its number, and pointing at it says the rest. */
export function sumCards(before: Gains, after: Gains, board: Board, does: Working, moving: boolean, brief: boolean, old: { board: Board; does: Working } | null = null): string {
  const now = alone(after.stats), then = moving ? alone(before.stats) : [];
  /** What adds up for one piece, or for everything (null). */
  const statsFor = (to: WearSlot | null, at: number | null) => {
    const mine = now.filter(s => s.to === to), had = then.filter(s => s.to === to), html = (s: Stat, lost: boolean) => ({ stat: s, html: chip(s, had.find(b => b.sort === s.sort), moving, lost, at) });
    return [...mine.map(s => html(s, false)), ...had.filter(b => !mine.some(s => s.sort === b.sort)).map(s => html(s, true))];
  };
  const gear = after.gear.map(({ slot, item, from, facts, lines, waits }) => {
    // The numbers of a pendant with Energy are its own, and Shift has a line below with what it costs.
    const shift = slot === 'pendant' ? shiftOf(item) : null, core = does.cores[slot], was = before.gear.find(g => g.slot === slot && g.item === item), results = facts.filter(f => RESULTS[f.sort]), inThem = new Set(results.flatMap(f => RESULTS[f.sort]!));
    const priceOf = (on: Core | undefined) => (shift ? withPiece(shift.price, on) : slot === 'weapon' ? rightPrice(item, on) : null), price = priceOf(core);
    const shown = results.map(f => factText(f, was?.facts.find(b => b.sort === f.sort), moving && !!was, partsOf(after.stats.filter(s => s.to === slot && RESULTS[f.sort]!.includes(s.sort)).flatMap(s => s.parts), from)));
    const more = statsFor(slot, from).filter(({ stat }) => !inThem.has(stat.sort)).map(s => s.html);
    const draws = slot === 'pendant' && after.draws.length ? `<p class="draws"><span>${STATS.energy} per use</span>${after.draws.map(d => `<span class="gain" data-from="${d.from}"><i>${picture(board.pieces[d.from]!.item, false, true)}</i><b>${d.costs}</b></span>`).join('')}</p>` : '';
    return `<div class="worn" style="--slot:${SLOT_COLORS[slot]}" data-to="${from}" data-from="${fromOf(core?.added.map(a => a.from) ?? [])}"><i>${picture(item, false, true)}</i><div><h3>${ITEMS[item].name}${core && !spotsIn(item) && !TOUCH.on ? `<small>${core.used}/${core.links} patches</small>` : ''}</h3>
      <p>${shift ? '' : `<span>${abilityOf(item)}</span>`}${shown.join('')}${more.join('')}</p>${price ? buttonText(shift ? abilityOf(item) : WHENS.right, price, moving && was ? priceOf(was.core) : null, partsOf(waits, from)) : ''}${draws}${from === null ? '' : momentsAt(board, from, does)}${addsText(lines, from)}${after.chains.filter(c => c.by === slot).map(chainText(board)).join('')}</div></div>`;
  }).join('');

  const byMoment = () => {
    const prices = new Map<string, string>();
    for (const { slot, item } of after.gear) { const shift = slot === 'pendant' ? shiftOf(item) : null, price = shift ? withPiece(shift.price, does.cores[slot]) : slot === 'weapon' ? rightPrice(item, does.cores[slot]) : null; if (price) prices.set(shift ? 'shift' : 'right', pricesOf(price).map(p => `<span>${p}</span>`).join('')); if (shift) prices.set('shift', `<span class="does">${plainOf(shift.effects.map(e => inOne([e])).join(', '))}</span>${prices.get('shift')}`); }
    return momentCards(momentsOn(board, does, after), moving && old ? momentsOn(old.board, old.does, before) : null, old?.board ?? null, board, prices);
  };

  // For everything: what is no piece's own, the elements, and what the fight sets off.
  const stats = statsFor(null, null).map(({ html }) => `<li>${html}</li>`).join(''), all = `${stats ? `<ul class="stats-of-all">${stats}</ul>` : ''}${addsText(after.everywhere, null)}`;
  // What is about to be gone altogether stays until it is.
  const lostTags = moving ? before.tags.filter(b => !after.tags.some(t => t.tag === b.tag)).map((t): Tag => ({ ...t, count: 0, next: t.steps[0]!.at, from: [], steps: t.steps.map(s => ({ ...s, on: false })) })) : [];
  const elements = [...after.tags, ...lostTags].sort((a, b) => b.count - a.count).map(t => ({ on: t.steps[0]!.on, html: elementText(t, before.tags.find(b => b.tag === t.tag), board, moving, brief) })), part = (on: boolean) => elements.filter(e => e.on === on).map(e => e.html).join('');
  const bonuses = `${all ? `<div class="all">${all}</div>` : ''}${part(true)}${after.chains.filter(c => !c.by && !(GEAR_LOOK.on && GEAR_LOOK.look !== 'today')).map(chainText(board)).join('')}${part(false)}`;
  return `${bonuses ? `<section class="bonuses"><div><h3>Bonuses</h3>${bonuses}</div></section>` : ''}<section class="wears ${GEAR_LOOK.on ? 'by-moment' : ''}"><div><h3>${GEAR_LOOK.on ? 'In a fight' : 'Gear'}${GEAR_LOOK.on ? looksRow() : ''}</h3>${GEAR_LOOK.on && GEAR_LOOK.look !== 'today' ? byMoment() : gear}</div></section>`;
}
