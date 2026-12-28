// No comment gets lost: each is kept in this browser until the server has given it a number, also over a reload, and tries again by itself.
import type { Note } from '../../rules/notes';

const KEPT = 'wimhollow-out-', AGAIN_MS = [2000, 5000, 15_000, 30_000, 60_000];
/** later: no connection, too many at once or a restart. pass: somebody has to do something first. refused: it would never be taken. */
export type Posted = { is: 'sent'; id: number } | { is: 'later' } | { is: 'pass' } | { is: 'refused' };
/** quick: a button's answer, which nobody follows. link: opens the same spot and setup again. */
export interface Waiting { note: Note & { once: string }; link: string; quick: boolean; since: number }

/** Whether a comment still waits in this browser, at this address. */
export function hasWaiting(): boolean { try { return Object.keys(localStorage).some(key => key.startsWith(KEPT)); } catch { return false; } }

export class Outbox {
  private readonly all = new Map<string, Waiting>();
  /** Those whose sender still looks at the box, and hears it there. */
  private readonly watched = new Set<string>();
  private busy: Promise<void> | null = null;
  private timer = 0; private tries = 0;
  /** What stands in the way, for the button that shows how many wait. */
  held: 'later' | 'pass' = 'later';

  constructor(private readonly o: { /** Whether one that needs a pass waits here. Otherwise its sender gets it back. */ readonly waitsForPass: boolean; post(note: Note): Promise<Posted>; /** One that had waited has arrived. */ arrived(what: Waiting, id: number): void; changed(): void }) {
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith(KEPT)) { const one = JSON.parse(localStorage.getItem(key)!) as Waiting; this.all.set(one.note.once, one); }
    } catch { /* private browsing */ }
    window.addEventListener('online', () => this.again());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.again(); });
    if (this.all.size) this.timer = window.setTimeout(() => this.again(), AGAIN_MS[0]);
  }
  /** Without those that are just going out for the first time. */
  get waiting() { return this.all.size - this.watched.size; }

  /** Puts it in and tries at once. Resolves with what happened, or "later" if that takes longer than somebody wants to look at a box. */
  async send(note: Note, link: string, quick: boolean, patience: number): Promise<Posted> {
    const once = [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join(''), one: Waiting = { note: { ...note, once }, link, quick, since: Date.now() };
    this.all.set(once, one); this.watched.add(once); this.keep(one);
    const said = await Promise.race([this.first(once), new Promise<Posted>(done => setTimeout(() => done({ is: 'later' }), patience))]);
    this.watched.delete(once); this.o.changed();
    return said;
  }
  /** Takes out all that wait, to be sent in another way. */
  empty(): Waiting[] { const all = [...this.all.values()]; this.all.clear(); for (const { note } of all) try { localStorage.removeItem(KEPT + note.once); } catch { /* private browsing */ } this.o.changed(); return all; }
  /** Tries now, such as after a click or once there is a pass. */
  again() { this.tries = 0; void this.flush(); }

  private readonly results = new Map<string, (said: Posted) => void>();
  private first(once: string) { return new Promise<Posted>(done => { this.results.set(once, done); this.again(); }); }
  private keep(one: Waiting) {
    // The words matter more than the picture, if the browser has no room for both.
    for (const picture of [one.note.picture, '']) try { localStorage.setItem(KEPT + one.note.once, JSON.stringify({ ...one, note: { ...one.note, picture } })); return; } catch { /* the next one is smaller */ }
  }
  private flush() { return this.busy ??= this.run().finally(() => { this.busy = null; this.o.changed(); }); }
  private async run() {
    clearTimeout(this.timer);
    let blocked = false;
    // One that comes in meanwhile is in the map too, so this loop reaches it.
    for (const [once, one] of this.all) {
      const said = await this.o.post(one.note).catch((): Posted => ({ is: 'later' })), hear = this.results.get(once);
      this.results.delete(once);
      if (said.is === 'sent' || said.is === 'refused' || (said.is === 'pass' && !this.o.waitsForPass && this.watched.has(once))) {
        this.all.delete(once); try { localStorage.removeItem(KEPT + once); } catch { /* private browsing */ }
        if (said.is === 'sent' && !this.watched.has(once)) this.o.arrived(one, said.id);
      } else { this.held = said.is; blocked = true; }
      hear?.(said);
    }
    if (!blocked) { this.tries = 0; return; }
    this.timer = window.setTimeout(() => void this.flush(), AGAIN_MS[Math.min(this.tries++, AGAIN_MS.length - 1)]);
  }
}
