// The panel at the right of the patchwork, in two cards. Gear: what each piece does right now and how many patches it holds. Bonuses: everything that the patches add, each thing once (gains.ts):
// numbers, what single patches do, the elements with their steps, and what sets off what. An element without a bonus yet stands last.
// They get the board as it is and as it would be, so while a patch is moved, everything that changes is marked and numbers show what they were.
// data-from and data-to are places in board.pieces: patchwork.ts lights up those when someone points at a line.
import { ITEMS, type ItemId, type WearSlot } from '../../../rules/items';
import { rightOf } from '../../../rules/clicks';
import { SPIRIT } from '../../../rules/spirit';
import { pieceOf, type Board, type Working } from '../../../rules/patchwork';
import { abilityOf, type Fact } from '../board-text';
import { lower, pricesOf, STATS, WHENS, type Price } from '../effect';
import { stepsList, type Chain } from '../chain-text';
import type { Gains, Stat } from '../gains';
import { shiftOf } from '../item-effects';
import { SLOT_COLORS, SLOT_ICONS } from '../kinds';
import { picture } from '../pictures';
import { rightKnown } from '../right-known';
import { TAG_COLORS } from '../tags';
import { underlined } from '../words';

/** What a piece does, which its line says. All else that a patchwork gives it is a bonus. */
const RESULTS = ['energy', 'gains', 'damage', 'jumps', 'healing', 'wait'];
/** What a few of these are called among the bonuses. */
const SAME: Readonly<Record<string, string>> = { speed: 'quicker', range: 'bigger' };
/** All numbers in a text, added up: "7, 7, 14" is 28. */
const total = (text: string) => (text.replace(/−/g, '-').match(/-?\d+(\.\d+)?/g) ?? []).reduce((n, one) => n + Number(one), 0);
const signed = (part: number) => `${part < 0 ? '−' : '+'}${Math.round(Math.abs(part) * 100)}%`;
/** From one value to another. A combo has too many numbers to say them all twice, so it says how much more it comes to. */
function step(was: string | undefined, now: string, less = false): string {
  if (!was || was === now) return '';
  const by = total(now) - total(was), tone = !by ? '' : by > 0 !== less ? 'better' : 'worse', part = total(was) ? by / total(was) : 0;
  return !now.includes(',') && !was.includes(',') ? `<small>${was} →</small>` : Math.round(part * 100) ? `<small class="${tone}">${signed(part)}</small>` : '';
}
function factText(f: Fact, was: Fact | undefined, moving: boolean): string {
  // At rest it is only green or red, because why it is so stands among the bonuses. While something is moved it is compared to how it is now.
  const moves = moving && was?.value !== f.value, by = step(moves ? was?.value : undefined, f.value, f.sort === 'wait'), tone = moves && was ? total(f.value) > total(was.value) !== (f.sort === 'wait') ? 'more' : 'less' : f.changed ? f.worse ? 'less' : 'more' : '';
  return `<span class="${tone} ${moves ? 'moves' : ''}">${by.includes('→') ? `${by} ` : ''}<b>${f.value}</b> ${underlined(f.word)}${by && !by.includes('→') ? ` ${by}` : ''}</span>`;
}
/** Whether a patch only changes numbers, or only costs something. Both stand among the numbers. */
const isNumber = (does: Working, to: number, from: number) => { const added = Object.values(does.cores).find(c => c.placed === to)?.added.filter(a => a.from === from) ?? []; return added.length > 0 && added.every(a => a.pays || a.change && !a.change.twice && !a.change.mends && !a.setBy && !a.element); };
/** A second line for what costs Energy: its button, the cost and how long the cooldown is. */
const buttonText = (name: string, price: Price) => `<p class="right"><span>${name}</span>${pricesOf(price).map(p => `<span>${p}</span>`).join('')}</p>`;
/** The right click of a main hand, with the newer kind of gear. */
const rightText = (item: ItemId) => { const right = SPIRIT.on && rightKnown() ? rightOf(item) : null; return right ? buttonText(matchMedia('(pointer: coarse)').matches ? 'Special' : WHENS.right, { energy: right.costs, wait: right.wait, ...(!right.wait && { each: 'block' as const }) }) : ''; };
const slotSign = (slot: WearSlot) => `<svg class="for" viewBox="0 0 48 48" style="background:${SLOT_COLORS[slot]}" role="img" aria-label="${slot}"><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${SLOT_ICONS[slot]}</g></svg>`;
const fromOf = (all: Iterable<number | null>) => [...new Set(all)].filter(n => n !== null).join(' ');
/** Pointing at its start lights up the whole chain, and at a step what does that. */
const chainText = (c: Chain) => `<div class="chain" data-from="${fromOf([...c.from, ...c.steps.flatMap(s => s.from)])}"><b>${c.starts}:</b>${stepsList(c, s => `data-from="${s.from.join(' ')}"`)}</div>`;

type Tag = Gains['tags'][number];
/** One element: how many there are, as pictures of what counts, and a row for each step that is reached and the one after it. */
function elementText(t: Tag, was: Tag | undefined, board: Board, moving: boolean): string {
  const steps = t.steps.filter((s, i) => s.on || !i || t.steps[i - 1]!.on), had = (at: number) => !!was?.steps.find(s => s.at === at)?.on;
  // What counts, and an empty place for each that is missing for the next step.
  const who = [...t.from.map(id => `<i data-from="${id}">${picture(board.pieces[id]!.item, false, true)}</i>`), ...Array.from({ length: Math.max(0, (t.next ?? t.count) - t.count) }, () => '<i class="none"></i>')].join('');
  const count = moving && (was?.count ?? 0) !== t.count ? `moves ${t.count > (was?.count ?? 0) ? 'better' : 'worse'}` : '';
  const hides = (s: Tag['steps'][number]) => LOOK.brief && !s.on && steps[0]!.on;
  return `<div class="element ${steps[0]!.on ? '' : 'waits'}" style="--tag:${TAG_COLORS[t.tag]}" data-from="${fromOf(t.from)}"><h4><span class="${count}">${t.count} ${t.name}</span><span class="who">${who}</span>${steps.filter(hides).map(s => `<span class="next" data-from="${fromOf(t.from)}" data-says="${`Needs ${s.at - t.count} more. ${s.text}`.replace(/"/g, '&quot;')}"><b>${s.at}</b></span>`).join('')}</h4><ol>${steps.filter(s => !hides(s)).map(s => `<li class="${s.on ? 'on' : ''} ${moving && had(s.at) !== s.on ? `moves ${s.on ? 'better' : 'worse'}` : ''}"><b>${s.at}</b><span>${s.on ? '' : `<span class="lacks">Needs ${s.at - t.count} more.</span> `}${s.lines.map(l => `<span class="line">${underlined(l)}</span>`).join('')}</span></li>`).join('')}</ol></div>`;
}

/** brief: the next step of an element that has a bonus is only a number, and pointing at it says the rest. Which of the two is better is still being tried (/?test=patch-panel). */
export const LOOK = { brief: false };

/** before: as the board is now. after: as it would be, or the same. board and does: the one it would be. moving: they are to be compared. */
export function sumCards(before: Gains, after: Gains, board: Board, does: Working, moving: boolean): string {
  const gear = after.gear.map(({ slot, item, from, facts }) => {
    // The numbers of a pendant with Energy are its own, and Shift has a line below with what it costs.
    const shift = slot === 'pendant' ? shiftOf(item) : null, core = does.cores[slot], was = before.gear.find(g => g.slot === slot && g.item === item);
    const shown = facts.filter(f => RESULTS.includes(f.sort) || !after.stats.some(s => s.sort === (SAME[f.sort] ?? f.sort) && s.to === slot));
    return `<div class="worn" data-to="${from}" data-from="${fromOf(core?.added.map(a => a.from) ?? [])}"><i style="background:${SLOT_COLORS[slot]}">${picture(item, false, true)}</i><div><h3>${ITEMS[item].name}${core ? `<small>${core.used}/${core.links} patches</small>` : ''}</h3>
      <p>${shift ? '' : `<span>${abilityOf(item)}</span>`}${shown.map(f => factText(f, was?.facts.find(b => b.sort === f.sort), moving && !!was)).join('')}</p>${shift ? buttonText(abilityOf(item), shift.price) : rightText(item)}</div></div>`;
  }).join('');

  const alone = (all: readonly Stat[]) => all.flatMap(s => (s.own ? [{ ...s, ...s.own }] : [])), now = alone(after.stats), then = alone(before.stats);
  const key = (s: Stat) => `${s.name} ${s.to}`, gone = moving ? then.filter(b => !now.some(a => key(a) === key(b))) : [], names = [...new Set([...now, ...gone].map(s => s.name))];
  const placeOf = (slot: WearSlot | null) => after.gear.find(g => g.slot === slot)?.from ?? null;
  const chip = (s: Stat, lost: boolean) => {
    const was = moving ? then.find(b => key(b) === key(s)) : undefined, moves = moving && (lost || was?.value !== s.value), better = lost ? s.much > 0 === !!s.less : (s.much - (was?.much ?? 0) > 0) !== !!s.less, good = s.much > 0 !== !!s.less;
    return `<span class="gain ${(moves ? better : good) ? 'more' : 'less'} ${moves ? 'moves' : ''}" ${lost ? '' : `data-from="${fromOf(s.parts.map(p => p.from))}" ${s.to ? `data-to="${placeOf(s.to)}"` : ''} data-parts="${s.parts.filter(p => !p.tag).map(p => `${p.name}${p.value ? ` ${p.value}` : ''}`).join(', ')}"`}>${s.to ? slotSign(s.to) : ''}${lost ? `<small>${s.value} →</small> <b>none</b>` : `${moves && was ? `<small>${was.value} →</small> ` : ''}<b>${s.value}</b>`}</span>`;
  };
  const stats = names.map(name => `<div><dt>${underlined(name)}</dt><dd>${[...now.filter(s => s.name === name).map(s => chip(s, false)), ...gone.filter(s => s.name === name).map(s => chip(s, true))].join('')}</dd></div>`).join('');
  // What each patch takes from the pendant.
  const draws = after.draws.length ? `<div><dt>${STATS.energy} per use</dt><dd>${after.draws.map(d => `<span class="gain" data-from="${d.from}"><i>${picture(board.pieces[d.from]!.item, false, true)}</i><b>${d.costs}</b></span>`).join('')}</dd></div>` : '';

  // What single patches do. The same on two pieces of gear is one line.
  const lines = new Map<string, { patch: ItemId; text: string; from: number[]; slots: WearSlot[]; to: number[] }>();
  for (const { slot, from, lines: all } of after.gear) for (const l of all) {
    if (from === null || l.tone === 'sets' || l.tone === 'pays' || isNumber(does, from, l.from)) continue;
    const id = `${l.patch} ${l.text}`, line = lines.get(id) ?? { patch: l.patch, text: l.text, from: [], slots: [], to: [] };
    line.from.push(l.from); line.to.push(from); if (!line.slots.includes(slot)) line.slots.push(slot);
    lines.set(id, line);
  }
  const said = [...lines.values()].map(l => { const { sewn } = pieceOf(l.patch)!, triggers = !!sewn && 'moment' in sewn && !l.text.includes(WHENS.trigger); return `<li data-from="${fromOf([...l.from, ...l.to])}"><i>${picture(l.patch, false, true)}</i>${l.slots.map(slotSign).join('')}<span>${triggers ? `${underlined(WHENS.trigger)}: ${underlined(lower(l.text))}` : underlined(l.text)}</span></li>`; }).join('');

  // What is about to be gone altogether stays until it is.
  const lostTags = moving ? before.tags.filter(b => !after.tags.some(t => t.tag === b.tag)).map((t): Tag => ({ ...t, count: 0, next: t.steps[0]!.at, from: [], steps: t.steps.map(s => ({ ...s, on: false })) })) : [];
  const elements = [...after.tags, ...lostTags].sort((a, b) => b.count - a.count).map(t => ({ on: t.steps[0]!.on, html: elementText(t, before.tags.find(b => b.tag === t.tag), board, moving) })), part = (on: boolean) => elements.filter(e => e.on === on).map(e => e.html).join('');
  const bonuses = `${stats || draws ? `<dl>${stats}${draws}</dl>` : ''}${said ? `<ul>${said}</ul>` : ''}${part(true)}${after.chains.map(chainText).join('')}${part(false)}`;
  return `<section class="wears"><div>${gear}</div></section>${bonuses ? `<section class="bonuses"><div><h3>Bonuses</h3>${bonuses}</div></section>` : ''}`;
}
