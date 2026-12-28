// The cards at the right of the patchwork: what each piece of gear does right now, and below them everything that the patchwork gives, added up (gains.ts).
// They get the board as it is and as it would be, so while a patch is moved, every number that changes shows what it was.
// data-from and data-to are places in board.pieces: patchwork.ts lights up those when someone points at a line.
import { ITEMS, type ItemId, type WearSlot } from '../../../rules/items';
import { rightOf } from '../../../rules/clicks';
import { SPIRIT } from '../../../rules/spirit';
import { pieceOf, type Working } from '../../../rules/patchwork';
import { abilityOf, type Fact } from '../board-text';
import { stepsList, type Chain } from '../chain-text';
import type { Gains, Stat } from '../gains';
import { SLOT_COLORS, SLOT_ICONS } from '../kinds';
import { picture } from '../pictures';
import { rightKnown } from '../right-known';
import { underlined } from '../words';

/** What a piece does, which its card says. All else that a patchwork gives it stands below. */
const RESULTS = ['energy', 'gains', 'damage', 'jumps', 'healing', 'wait'];
/** What a few of the card's numbers are called below it. */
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
  // At rest it is compared to the piece without any patches, and while something is moved to how it is now.
  const moves = moving && was?.value !== f.value, before = moving ? moves ? was?.value : undefined : f.changed ? f.was : undefined, less = f.sort === 'wait', by = step(before, f.value, less);
  const tone = moves && was ? total(f.value) > total(was.value) !== less ? 'more' : 'less' : f.changed ? f.worse ? 'less' : 'more' : '';
  return `<span class="${tone} ${moves ? 'moves' : ''}">${by.includes('→') ? `${by} ` : ''}<b>${f.value}</b> ${underlined(f.word)}${by && !by.includes('→') ? ` ${by}` : ''}</span>`;
}
/** Whether a patch only changes numbers that stand below. Then the card of the gear doesn't repeat it. */
const isNumber = (does: Working, to: number, from: number) => { const added = Object.values(does.cores).find(c => c.placed === to)?.added.filter(a => a.from === from) ?? []; return added.length > 0 && added.every(a => a.change && !a.change.twice && !a.change.mends && !a.pays && !a.setBy && !a.element); };
/** What the right click does and how long its cooldown is, with the newer kind of gear. */
const rightText = (item: ItemId) => { const right = SPIRIT.on && rightKnown() ? rightOf(item) : null; return right ? `<p class="right"><span>${matchMedia('(pointer: coarse)').matches ? 'Special' : 'Right click'}</span><span><b>${right.costs}</b> energy${right.wait ? '' : ' each block'}</span>${right.wait ? `<span><b>${right.wait / 1000}</b> s cooldown</span>` : ''}</p>` : ''; };
/** Which patches are connected to the pendant, and what each draws from it. */
const drawText = ({ draws }: Gains) => (draws.length ? `<ul class="draws">${draws.map(d => `<li data-from="${d.from}"><b>${d.name}:</b> draws ${d.costs} energy each time</li>`).join('')}</ul>` : '');
const slotSign = (slot: WearSlot) => `<svg class="for" viewBox="0 0 48 48" style="background:${SLOT_COLORS[slot]}" role="img" aria-label="${slot}"><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${SLOT_ICONS[slot]}</g></svg>`;
const fromOf = (all: readonly (number | null)[]) => all.filter(n => n !== null).join(' ');
/** Pointing at its start lights up the whole chain, and at a step what does that. */
const chainText = (c: Chain) => `<div class="chain" data-from="${[...new Set([...c.from, ...c.steps.flatMap(s => s.from)])].join(' ')}"><b>${c.starts}:</b>${stepsList(c, s => `data-from="${s.from.join(' ')}"`)}</div>`;
const TAGS: Readonly<Record<string, string>> = { fire: '#e8702a', lightning: '#e0ac1c', life: '#4f9e4a' };

/** before: as the board is now. after: as it would be, or the same. moving: they are to be compared. nameOn: what a patch is called on the card of its gear. */
export function sumCards(before: Gains, after: Gains, does: Working, moving: boolean): string {
  const gear = after.gear.map(({ slot, item, from, facts, lines }) => {
    const core = does.cores[slot], was = before.gear.find(g => g.slot === slot && g.item === item), said = lines.filter(l => l.tone !== 'sets' && from !== null && !isNumber(does, from, l.from));
    const shown = facts.filter(f => RESULTS.includes(f.sort) || !after.stats.some(s => s.sort === (SAME[f.sort] ?? f.sort) && s.to === slot));
    return `<section data-to="${from}"><i style="background:${SLOT_COLORS[slot]}">${picture(item, false, true)}</i><div><h3>${ITEMS[item].name}${core ? `<small>${core.used} of ${core.links} patches</small>` : ''}</h3>
      <p><span>${abilityOf(item)}</span>${shown.map(f => factText(f, was?.facts.find(b => b.sort === f.sort), moving && !!was)).join('')}</p>${rightText(item)}${slot === 'pendant' ? drawText(after) : ''}${said.length ? `<ul>${said.map(l => `<li class="${l.tone}" data-from="${l.from}" data-to="${from}"><i>${picture(l.patch, false, true)}</i><span><b>${underlined(nameOf(l.patch, l.tone !== 'pays' && !!pieceOf(l.patch)?.sewn && 'moment' in pieceOf(l.patch)!.sewn!))}:</b> ${underlined(l.text.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()))}</span></li>`).join('')}</ul>` : ''}${after.chains.filter(c => c.by === slot).map(chainText).join('')}</div></section>`;
  }).join('');

  const key = (s: Stat) => `${s.name} ${s.to}`, gone = moving ? before.stats.filter(b => !after.stats.some(a => key(a) === key(b))) : [], names = [...new Set([...after.stats, ...gone].map(s => s.name))];
  const placeOf = (slot: WearSlot | null) => after.gear.find(g => g.slot === slot)?.from ?? null;
  const chip = (s: Stat, lost: boolean) => {
    const was = moving ? before.stats.find(b => key(b) === key(s)) : undefined, moves = moving && (lost || was?.value !== s.value), better = lost ? s.much > 0 === !!s.less : (s.much - (was?.much ?? 0) > 0) !== !!s.less, good = s.much > 0 !== !!s.less;
    return `<span class="gain ${(moves ? better : good) ? 'more' : 'less'} ${moves ? 'moves' : ''}" ${lost ? '' : `data-from="${fromOf(s.parts.map(p => p.from))}" ${s.to ? `data-to="${placeOf(s.to)}"` : ''} data-parts="${s.parts.map(p => `${p.name}${p.value ? ` ${p.value}` : ''}`).join(', ')}"`}>${s.to ? slotSign(s.to) : ''}${lost ? `<small>${s.value} →</small> <b>none</b>` : `${moves && was ? `<small>${was.value} →</small> ` : ''}<b>${s.value}</b>`}</span>`;
  };
  const stats = names.map(name => `<div><dt>${underlined(name)}</dt><dd>${[...after.stats.filter(s => s.name === name).map(s => chip(s, false)), ...gone.filter(s => s.name === name).map(s => chip(s, true))].join('')}</dd></div>`).join('');
  const chains = after.chains.filter(c => !c.by).map(chainText).join('');
  const tagOf = (t: Gains['tags'][number], tag: 'span' | 'p') => {
    const was = before.tags.find(b => b.tag === t.tag)?.count ?? 0, next = t.steps.find(s => !s.on), says = next ? `With ${next.at}: ${next.text}` : t.steps.at(-1)!.text;
    return `<${tag} class="tag" style="--tag:${TAGS[t.tag] ?? '#7a5130'}" data-from="${fromOf(t.from)}" data-says="${says.replace(/"/g, '&quot;')}"><b>${t.name}</b><i class="pips">${Array.from({ length: t.next ?? t.count }, (_, i) => `<i class="${i < t.count ? 'on' : ''}"></i>`).join('')}</i><small class="${moving && was !== t.count ? `moves ${t.count > was ? 'better' : 'worse'}` : ''}">${t.next ? `${t.count} of ${t.next}` : t.count}</small></${tag}>`;
  };
  const counts = after.tags.map(t => tagOf(t, 'span')).join('');
  // What the tags bring in words, at the end of the list. The summary below it has only numbers, so it is always short enough to show whole.
  const bonuses = after.tags.map(t => { const next = t.steps.find(s => !s.on); return `<li data-from="${fromOf(t.from)}">${tagOf(t, 'p')}${t.steps.filter(s => s.on).flatMap(s => s.lines).map(line => `<span>${underlined(line)}</span>`).join('')}${next ? `<span class="next">With ${next.at}: ${next.lines.map(line => underlined(line)).join('<br>')}</span>` : ''}</li>`; }).join('');
  return gear + (bonuses || chains ? `<section class="bonuses"><div>${bonuses ? `<h3>Tags</h3><ul>${bonuses}</ul>` : ''}${chains}</div></section>` : '')
    + (stats || counts ? `<section class="gained"><div><h3>From your Patchwork</h3>${stats ? `<dl>${stats}</dl>` : ''}${counts ? `<p>${counts}</p>` : ''}</div></section>` : '');
}
const nameOf = (patch: ItemId, triggers: boolean) => `${ITEMS[patch].name}${triggers ? ', on trigger' : ''}`;
