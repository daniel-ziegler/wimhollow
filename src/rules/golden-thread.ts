// The numbers of the Golden Threads. There is one for every level, without an end that anybody could reach: each makes its owner a little stronger for good, always by the same amount, and the next level costs half as much again. What using one does is in features/golden-thread.ts.
/** on: the switch for all of it. Off, nobody can craft or use one, and those that people used do nothing, but they stay saved. each: so much more health, damage and healing for every level, as a part of what they are without any. first: how much golden silk level 1 costs. more: how many times as much each next level costs. takes: how long it takes to use one, in milliseconds. */
export const THREAD = { on: true, each: 0.02, first: 4, more: 1.5, takes: 3000 } as const;

/** Every level after the first. Nobody gets to the last: it would take more than 600,000 golden silk. */
const HIGHER = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30] as const;
export const TOP_THREAD = 30;
export type HigherThread = `golden_thread_${(typeof HIGHER)[number]}`;
/** Level 1 is `golden_thread`, because saves have held that since before there were levels. */
export type ThreadId = 'golden_thread' | HigherThread;
/** The thread of a level, from 1 on. */
export const threadOf = (level: number): ThreadId => (level <= 1 ? 'golden_thread' : `golden_thread_${Math.min(TOP_THREAD, level)}` as HigherThread);
/** Which level an item or its recipe is, or 0 if it is no thread. */
export const threadLevel = (id: string): number => (id === 'golden_thread' ? 1 : id.startsWith('golden_thread_') ? Number(id.slice(14)) || 0 : 0);
export const isHigherThread = (id: string): boolean => threadLevel(id) > 1;

/** What each level costs, always rounded up from the one before. */
const COSTS = HIGHER.reduce<number[]>(all => [...all, Math.ceil(all.at(-1)! * THREAD.more)], [THREAD.first]);
export const threadCost = (level: number): number => COSTS[level - 1] ?? Infinity;

const each = <T>(make: (level: number) => T) => Object.fromEntries(HIGHER.map(level => [threadOf(level), make(level)])) as { readonly [I in HigherThread]: T };
export const THREAD_ITEMS = each(level => ({ name: `Level ${level} Golden Thread`, group: 'materials' as const }));
export const THREAD_RECIPES = each(level => ({ makes: threadOf(level), needs: { golden_silk: threadCost(level) } }));

/** Which level somebody has, out of what is saved for them. The first six were once all there were, and count as the first six levels. */
export const savedThreads = (note: unknown): number => (typeof note === 'number' && Number.isInteger(note) ? Math.max(0, Math.min(TOP_THREAD, note)) : 0);
export const threadNote = (key: string) => `thread:${key}`;
