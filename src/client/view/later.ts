// Has shapes made beside the game by a worker (crop-worker.ts), so that they hold up no picture.
import type { Wanted } from './crop-worker';
import { unpack } from './handed';

/** A worker's answer. made: shapes, or lists and objects with shapes in them, all of them packed. Undefined if they couldn't be made there. */
export interface Made { id: number; made?: unknown }

/** One worker that makes what it is asked for, one thing after the other. */
export class Maker<Wants> {
  /** Who waits, by number. */
  private readonly waiting = new Map<number, (made: unknown) => void>();
  /** Undefined until something is asked for, and null where there can't be one, as on the page of `npm run try`. */
  private worker: Worker | null | undefined;
  private asked = 0;
  constructor(private readonly start: () => Worker) {}
  /** Whether nothing is made beside the page. */
  get alone() { return !this.worker; }
  private begin(): Worker | null {
    if (__TRY__ || typeof Worker === 'undefined') return null;
    try {
      const one = this.start();
      one.onmessage = ({ data: { id, made } }: MessageEvent<Made>) => { const done = this.waiting.get(id); this.waiting.delete(id); done?.(unpack(made)); };
      one.onerror = event => { event.preventDefault(); this.end(); };
      return one;
    } catch { return null; }
  }
  /** Has it made. done: gets it, or undefined if there is no worker that could make it. */
  make<T>(wanted: Wants, done: (made: T | undefined) => void) {
    if (this.worker === undefined) this.worker = this.begin();
    if (!this.worker) { done(undefined); return; }
    this.waiting.set(++this.asked, made => done(made as T | undefined)); this.worker.postMessage({ id: this.asked, wanted });
  }
  /** Nothing more is made there, and its memory is free again. */
  end() { this.worker?.terminate(); this.worker = null; const all = [...this.waiting.values()]; this.waiting.clear(); for (const done of all) done(undefined); }
}

const maker = new Maker<Wanted>(() => new Worker(new URL('../helper.ts', import.meta.url), { type: 'module', name: 'crops' }));
export const later = <T>(wanted: Wanted, done: (made: T | undefined) => void) => maker.make(wanted, done);
/** Whether nothing is made beside the page, because there is no worker. */
export const isAlone = () => maker.alone;

/** What nobody waits for. Only a few of these are with the worker at a time, so that a puzzle that somebody walks up to isn't made after hundreds of them. */
const spare: (() => void)[] = [], MOST = 8;
let out = 0, timer: ReturnType<typeof setTimeout> | undefined;
/** Has something made that looks the same until it is there, once the loading screen is gone, whose own work goes first. */
export function spared<T>(wanted: () => Wanted, done: (made: T | undefined) => void) {
  spare.push(() => { out++; later<T>(wanted(), made => { out--; try { done(made); } finally { more(); } }); });
  if (!timer) timer = setTimeout(more, 0);
}
function more() {
  timer = document.getElementById('loading') ? setTimeout(more, 100) : undefined;
  while (!timer && out < MOST && spare.length) spare.shift()!();
}
