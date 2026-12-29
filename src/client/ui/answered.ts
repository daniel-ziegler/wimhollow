// For pages with a list of new things of their own, such as ?test=feel: which of them this browser has answered, and the panel that asks about the open one (to-test.ts).
import { kept } from './pane';

const DONE = 'tests-answered', REMEMBERS = 200;
/** An entry that changes after an answer needs a new id, so that it shows again. */
export interface Entry { id: string; says: string }

const hearing = new Set<() => void>();
/** The panel remembers what it asked as "id changed". Entries of a page never change, so theirs is 0. */
export const doneTests = () => kept.read<string[]>(DONE) ?? [];
export const answered = (id: string) => doneTests().includes(`${id} 0`);
/** Calls this whenever something was answered. */
export const onAnswered = (changed: () => void) => { hearing.add(changed); };
export function keepAnswered(mark: string) { kept.write(DONE, [...doneTests(), mark].slice(-REMEMBERS)); for (const changed of hearing) changed(); }
export function takeBack(mark: string) { kept.write(DONE, doneTests().filter(d => d !== mark)); for (const changed of hearing) changed(); }

let open: Entry | null = null, opened = () => {};
export const openEntry = () => open;
/** Say which entry is open, or null for none. The panel then asks how it feels, unless it was answered before. */
export function askAbout(entry: Entry | null) { open = entry; opened(); }
/** A page that has several entries at once, such as the camps: which ones it can open without loading, and how. */
export const without = { loads: null as { has(id: string): boolean; go(id: string): void } | null };
/** For the panel itself. */
export const onOpened = (changed: () => void) => { opened = changed; };
