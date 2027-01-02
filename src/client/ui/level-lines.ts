// What the levels of a profession bring and what each pick does, written the same way wherever people read it: the Professions page, the window of a profession, and the tooltip of a level. The rules' own numbers are in rules/professions.ts.
import { FROM, gainedAt, KNACK_IDS, KNACKS, levelAt, newAt, pickAt, type Craft, type KnackId } from '../../rules/professions';
import { hasKnack, learned } from '../skills';
import './level-lines.css';

const NUMBER = /[+−]?\d+(?:\.\d+)?%?/g;
/** "What it needs: what happens then", with the first half set apart and the numbers in color, as effect.ts does it for items. */
export function pickText(id: KnackId): string {
  const { text } = KNACKS[id], [, when, does] = /^([^:]+): (.*)$/.exec(text)!;
  return `<span class="when">${when}:</span> ${does!.replace(NUMBER, n => `<span class="num">${n}</span>`)}`;
}
/** What you have now, and beside it what the next level makes of it. Whatever stays as it is has only the first. only: without the next level. */
export function levelTable(craft: Craft, only?: 'now'): string {
  const level = levelAt(craft, learned[craft]), now = gainedAt(craft, level), then = FROM[craft][level] && !only ? newAt(craft, level + 1) : [];
  const names = [...new Set([...now, ...then].map(line => line.name))], value = (lines: typeof now, name: string) => lines.find(line => line.name === name)?.value;
  return names.length ? `<dl class="stats levels">${names.map(name => { const mine = value(now, name), next = value(then, name); return `<div><dt>${name}</dt><dd>${mine ?? ''}${next ? `${mine ? ' <small>→</small> ' : ''}<b class="better">${next}</b>` : ''}</dd></div>`; }).join('')}</dl>` : '';
}
/** What comes next, in words: how far it is, and whether there is something to pick. */
export function nextLine(craft: Craft): string {
  const level = levelAt(craft, learned[craft]), next = FROM[craft][level], at = level + 1;
  if (!next) return 'What your levels give you';
  const pick = pickAt(craft, at);
  return `Level ${at} in ${Math.ceil(next - learned[craft])} points${pick ? `: ${pick}` : ''}`;
}
/** What you picked, by name. */
export const pickedLines = (craft: Craft): string => KNACK_IDS.filter(id => KNACKS[id].craft === craft && hasKnack(id)).map(id => `<p class="fx"><i class="dot"></i><span>${pickText(id)}</span></p>`).join('');
