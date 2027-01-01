// What this browser knows to be answered of the list of things to try, as marks such as "daggers 5". It comes from here, from what was answered before there was one list (given.ts), from the prototype's address when that sends somebody on (old-link.ts), and from the person's other devices (syncMarks).
import { isMark, MARKS_PATH, type Marks } from '../rules/marks';
import { GIVEN } from './given';

const DONE = 'wimhollow-tests-answered', GAVE = 'wimhollow-tests-given', UNSENT = 'wimhollow-tests-unsent', REMEMBERS = 1500, BRINGS = 'did', AS = 'as', NAME = 'wimhollow-name';
const read = <T>(name: string, none: T): T => { try { return JSON.parse(localStorage.getItem(name) ?? 'null') as T | null ?? none; } catch { return none; } };
const write = (name: string, value: unknown) => { try { localStorage.setItem(name, JSON.stringify(value)); } catch { /* only until the page closes then */ } };
const asMark = (id: string, round: number) => `${id} ${round}`;

export const marks = () => read<string[]>(DONE, []);
/** What the server hasn't heard yet. Whatever was there before the server kept any goes along the first time. */
const unsent = () => read<Marks | null>(UNSENT, null) ?? { did: marks().filter(m => isMark(m) && !GIVEN.some(([id, round]) => m === asMark(id, round))), undid: [] };
function change(mark: string, did: boolean) {
  const { did: more, undid: gone } = unsent(), others = (all: string[]) => all.filter(m => m !== mark);
  write(UNSENT, { did: did ? [...others(more), mark] : others(more), undid: did ? others(gone) : [...others(gone), mark] } satisfies Marks);
  write(DONE, [...marks().filter(m => m !== mark), ...(did ? [mark] : [])].slice(-REMEMBERS));
}
export const addMark = (mark: string) => change(mark, true), dropMark = (mark: string) => change(mark, false);

/** The end of an address that takes this browser's answers, and the name that somebody plays under, along to another address of the game. The part after the # never reaches a server. */
export function bringsMarks(): string { const own = unsent().did, as = localStorage.getItem(NAME) ?? '', brings = new URLSearchParams([...(own.length ? [[BRINGS, own.map(m => m.replace(' ', '.')).join('~')]] : []), ...(as ? [[AS, as]] : [])]); return brings.size ? `#${brings}` : ''; }
/** Before the page chooses what to open: takes in what the address brings, and what was answered before there was one list. Whatever somebody took back since stays taken back. */
export function takeMarksIn() {
  const brings = new URLSearchParams(location.hash.slice(1)), did = brings.get(BRINGS), as = brings.get(AS);
  if (did !== null || as !== null) {
    const had = marks();
    if (as && as.length <= 40 && !localStorage.getItem(NAME)) try { localStorage.setItem(NAME, as); } catch { /* without a name then */ }
    for (const mark of (did ?? '').split('~').map(m => m.replace('.', ' '))) if (isMark(mark) && !had.includes(mark)) addMark(mark);
    history.replaceState(null, '', `${location.pathname}${location.search}`);
  }
  const gave = read<string[]>(GAVE, []), all = GIVEN.map(([id, round]) => asMark(id, round)), fresh = all.filter(m => !gave.includes(m));
  if (!fresh.length) return;
  write(UNSENT, unsent());
  write(DONE, [...new Set([...marks(), ...fresh])].slice(-REMEMBERS)); write(GAVE, all);
}
/** Nobody has a name of their own on a page for trying, unless they played under it at this address. Nearly everything there is for Tobias, so whoever has none counts as them. */
const NOBODY = ['', 'Someone'], HOST = 'Tobias';
let busy = false;
/** Says what is new here and hears what was answered on other devices. True if that changed anything. Only the one list's own address keeps them, and anywhere else nothing happens. */
export async function syncMarks(name: string): Promise<boolean> {
  if (busy) return false;
  busy = true;
  try {
    const sent = unsent(), said = await fetch(MARKS_PATH, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ who: NOBODY.includes(name) ? HOST : name, ...sent }), cache: 'no-store' });
    if (!said.ok) return false;
    const there = await said.json() as Marks, now = unsent(), had = marks();
    // Something may have been answered while this was on its way.
    const left: Marks = { did: now.did.filter(m => !sent.did.includes(m)), undid: now.undid.filter(m => !sent.undid.includes(m)) };
    const next = [...new Set([...had, ...there.did.filter(isMark)])].filter(m => left.did.includes(m) || (!there.undid.includes(m) && !left.undid.includes(m)));
    write(UNSENT, left); write(DONE, next.slice(-REMEMBERS));
    return next.length !== had.length || next.some((m, i) => m !== had[i]);
  } catch { return false; } finally { busy = false; }
}
