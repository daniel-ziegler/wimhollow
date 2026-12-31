// The Golden Threads, as this browser knows them: which level you have, and who has one sew itself into them right now. The rules are in rules/features/golden-thread.ts and thread-sewing.ts.
// The button (ui/features/golden-thread.ts) and what people see of it (view/features/golden-thread.ts) both look here.
import type { ThreadNews } from '../rules/features/golden-thread';
import { THREAD, threadCost, threadLevel, threadOf, TOP_THREAD, type ThreadId } from '../rules/golden-thread';
import type { ItemId } from '../rules/items';
import type { Game } from './game';

let used = 0;
export const threadsUsed = (): number => used;
/** The thread that you can use next, or null if there is none. */
export const nextThread = (): ThreadId | null => (THREAD.on && used < TOP_THREAD ? threadOf(used + 1) : null);
/** "+4%", for a level. */
export const threadsGive = (level = used): string => `+${Math.round(THREAD.each * level * 100)}%`;
/** Why a thread that you have can't be used now, or null if it can. */
export function whyNot(item: ItemId): string | null {
  const level = threadLevel(item);
  if (!THREAD.on) return 'It does nothing right now';
  if (level <= used) return `You already have level ${level}. Next is level ${used + 1}`;
  return level === used + 1 ? null : `You need level ${used + 1} first`;
}
/** What the next level costs, in golden silk. */
export const nextCost = (): number => threadCost(used + 1);
/** Of all the recipes for them you see only the next one, as the server does. */
export function onlyNext({ recipes }: Game) {
  const known = [...recipes].filter(id => threadLevel(id)), next = nextThread();
  if (!known.length || known.length === 1 && known[0] === next) return;
  for (const id of known) recipes.delete(id);
  if (next) recipes.add(next);
}

/** since, let, done: by this page's clock. let: when they stopped before it was done. */
export interface Sewn { level: number; since: number; let?: number; done?: number }
/** How long the thread takes to fall off somebody who stopped, and how long they shine once it is done, in milliseconds. */
export const FALLS_MS = 520, SHINES_MS = 1300;
export const sewing = new Map<number, Sewn>();
/** How many times you stopped by yourself and the server hasn't answered yet. Its answer isn't about one that you have begun since. */
let asked = 0;
export function forgetThreads() { used = asked = 0; sewing.clear(); }
export const mySewing = (game: Game): Sewn | null => { const mine = sewing.get(game.you); return mine && !mine.let && !mine.done ? mine : null; };
export function beginSewing(who: number, level: number) { sewing.set(who, { level, since: performance.now() }); }
export function stopSewing(who: number, byMe = false) { const s = sewing.get(who); if (!s || s.let || s.done) return; s.let = performance.now(); if (byMe) asked++; }
/** Returns the level that you have just reached, or null. */
export function hearThreads(game: Game, news: ThreadNews): number | null {
  if ('used' in news) { used = news.used; onlyNext(game); return null; }
  const { who } = news, mine = who === game.you;
  // Your own began with the key already.
  if ('sews' in news) { if (!mine) beginSewing(who, news.sews); return null; }
  if ('stops' in news) { if (mine && asked > 0) asked--; else stopSewing(who); return null; }
  const s = sewing.get(who); if (mine) asked = 0;
  if (s) { s.done = performance.now(); delete s.let; } else sewing.set(who, { level: news.sewn, since: performance.now() - THREAD.takes, done: performance.now() });
  return mine ? news.sewn : null;
}
export function tidyThreads(now: number) { for (const [who, s] of sewing) if (s.let && now - s.let > FALLS_MS || s.done && now - s.done > SHINES_MS || now - s.since > THREAD.takes + 6000) sewing.delete(who); }
