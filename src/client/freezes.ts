// What was running whenever the game stood still for over a second, so that the next time somebody's game freezes we learn why. Tests never brought it back.
// Kept in this browser, as in drops.ts, and at the end of the report of F2. In shared worlds speed-watch.ts sends the words of `heldUp` along with the slow picture. Nothing about the person is in it.
import type { SlowPicture } from '../rules/speeds';
import { before } from './laps';

/** Standing still for longer than this is a freeze, in milliseconds. Past the second one the computer slept. */
export const FREEZE_MS = 1000; const SLEPT_MS = 60_000;
const KEPT = 'froze', LAST = 8;
/** The browser tells about a long picture some pictures later: after three seconds on a slow computer. */
const TOLD_AFTER_MS = 10_000;

/** What Chrome and Edge tell about each long picture ("long animation frame"). TypeScript doesn't know it yet. */
interface Script { duration: number; invoker: string; invokerType: string; sourceURL: string; sourceFunctionName: string; sourceCharPosition: number; forcedStyleAndLayoutDuration: number; pauseDuration: number }
interface LongPicture extends PerformanceEntry { renderStart: number; styleAndLayoutStart: number; scripts: readonly Script[] }
const KIND = 'long-animation-frame', tells = globalThis.PerformanceObserver?.supportedEntryTypes?.includes(KIND) === true;
const long: LongPicture[] = [];
if (tells) new PerformanceObserver(list => { for (const e of list.getEntries()) if (e.duration >= FREEZE_MS / 2) long.push(e as LongPicture); long.splice(0, long.length - LAST); }).observe({ type: KIND });

const file = (url: string) => url.split(/[?#]/)[0]!.split('/').at(-1) ?? '', whole = (ms: number) => `${Math.round(ms)} ms`;
/** In words, what the page did between two moments of `performance.now()`. The number behind a file is the place in it where the function begins, as in the build with that version. */
export function heldUp(from: number, to: number): string {
  if (!tells) return 'this browser doesn’t tell';
  const over = long.filter(e => e.startTime < to && e.startTime + e.duration > from);
  if (!over.length) return 'the page itself was free';
  return over.map(e => {
    const end = e.startTime + e.duration, scripts = [...e.scripts].sort((a, b) => b.duration - a.duration), code = scripts.reduce((sum, s) => sum + s.duration, 0);
    return [`page busy ${whole(e.duration)}, scripts ${whole(code)}`, ...(e.styleAndLayoutStart ? [`styles, layout and painting ${whole(end - e.styleAndLayoutStart)}`] : []),
      ...scripts.slice(0, 3).map(s => `${s.sourceFunctionName || s.invokerType} at ${file(s.sourceURL)}:${s.sourceCharPosition} ${whole(s.duration)}${s.forcedStyleAndLayoutDuration >= 1 ? `, of it layout ${whole(s.forcedStyleAndLayoutDuration)}` : ''}${s.pauseDuration >= 1 ? `, paused ${whole(s.pauseDuration)}` : ''}`)].join('; ');
  }).join(' | ').slice(0, 400);
}

interface Freeze { /** When, in milliseconds since 1970. */ at: number; build: string; ms: number; /** Seconds since the page opened. */ after: number; world: string; x: number; z: number; parts: SlowPicture['parts']; /** Megabytes of memory in use a moment before, and after it. A large drop: the browser cleared its memory. */ memory: [number, number] | null; what: string }
function keep(all: Freeze[]) { try { localStorage.setItem(KEPT, JSON.stringify(all.slice(-LAST))); } catch { /* private browsing */ } }
function freezes(): Freeze[] { try { const kept: unknown = JSON.parse(localStorage.getItem(KEPT) ?? '[]'); return Array.isArray(kept) ? kept as Freeze[] : []; } catch { return []; } }
const inUse = () => { const m = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory; return m ? Math.round(m.usedJSHeapSize / 1e6) : null; };

export class Freezes {
  private memory: number | null = null; private asked = 0;
  /** Whether the page was out of sight since the last picture. Then no pictures come, which isn't a freeze. */
  private away = false;
  constructor(private readonly world: string) { document.addEventListener('visibilitychange', () => { this.away = true; }); }

  /** Call once in each picture. gap: milliseconds since the one before began. */
  frame(now: number, gap: number, counts: boolean, { x, z }: { x: number; z: number }) {
    const { away } = this; this.away = false;
    if (counts && !away && gap >= FREEZE_MS && gap < SLEPT_MS) {
      const after = inUse(), froze: Freeze = { at: Date.now(), build: __BUILD__.slice(0, 7), ms: Math.round(gap), after: Math.round(now / 1000), world: this.world, x: Math.round(x), z: Math.round(z), parts: before, memory: this.memory === null || after === null ? null : [this.memory, after], what: 'the page closed before the browser told more' };
      keep([...freezes(), froze]);
      setTimeout(() => keep(freezes().map(f => (f.at === froze.at ? { ...f, what: heldUp(now - gap, now) } : f))), TOLD_AFTER_MS);
    }
    if (now - this.asked > 1000) { this.asked = now; this.memory = inUse(); }
  }
}

/** For the report. */
export function lastFreezes(): string[] {
  const all = freezes();
  return all.length ? ['Freezes of over a second, newest last:', ...all.map(f => `${new Date(f.at).toISOString()} version ${f.build}: ${f.ms} ms at ${f.x}, ${f.z} in ${f.world}, ${f.after} s after opening; ${f.what}${f.parts.length ? `; longest: ${f.parts.map(([part, ms]) => `${part} ${ms} ms`).join(', ')}` : ''}${f.memory ? `; memory ${f.memory[0]} to ${f.memory[1]} MB` : ''}`)] : [];
}
