// What somebody said about each sound: approved, a comment, and where the sliders stand. On the artifact it lies in its database, where Claude reads it, and everywhere else in this browser.
import type { Tune } from '../../makings/tunes';

export interface Said { key: string; status: 'ok' | 'comment' | 'open'; comment: string; tune: Tune; /** Which round of this sound it is about (ROUNDS in list.ts). */ round: number; at: number; /** What was approved last, also if somebody changed it since. */ approved?: Tune; /** What was said about it in earlier rounds. */ past?: readonly Pick<Said, 'status' | 'comment' | 'tune' | 'round'>[] }
interface Snap { id: string; exists: boolean; data(): Record<string, unknown> | undefined }
interface Db { doc(path: string): { set(data: object): Promise<void> }; collection(path: string): { onSnapshot(next: (s: { docs: Snap[] }) => void, error?: (e: unknown) => void): () => void } }
interface Comments { canSendToClaude(): Promise<string>; anchorFor(e: Element): Promise<object>; sendToClaude(to: { anchor: object; text: string }): Promise<unknown> }
type Claude = { use(name: string): Promise<unknown> };

const KEPT = 'wimhollow-sound-lab', DRAFTS = 'wimhollow-sound-drafts', claude = () => (window as unknown as { claude?: Claude }).claude;
/** `saved`: Claude can read it. `here`: only this browser has it. */
export type State = 'waits' | 'saved' | 'saving' | 'here' | 'failed';

export class Store {
  readonly said = new Map<string, Said>();
  state: State = 'waits';
  private db: Db | null = null;
  private readonly waits = new Set<string>();
  private busy = false; private timer = 0;
  constructor(private readonly changed: () => void) {
    try { for (const one of JSON.parse(localStorage.getItem(KEPT) ?? '[]') as Said[]) this.said.set(one.key, one); } catch { /* private browsing */ }
    void this.connect();
  }
  private async connect() {
    const db = await claude()?.use('db').catch(() => null) as Db | null | undefined;
    if (!db) { this.state = 'here'; this.changed(); return; }
    this.db = db; let first = true;
    db.collection('sounds').onSnapshot(({ docs }) => {
      const there = new Set<string>();
      for (const d of docs) { const one = d.data() as unknown as Said | undefined; if (!one?.key) continue; there.add(one.key); if (!this.waits.has(one.key) && (this.said.get(one.key)?.at ?? 0) <= one.at) this.said.set(one.key, one); else if (first) this.waits.add(one.key); }
      if (first) { first = false; for (const key of this.said.keys()) if (!there.has(key)) this.waits.add(key); if (this.waits.size) this.later(0); }
      if (!this.waits.size && !this.busy) this.state = 'saved';
      this.changed();
    }, () => { this.state = 'failed'; this.changed(); });
  }
  /** Kept at once here, and sent on after a short pause. */
  put(one: Omit<Said, 'at'>, soon = false) {
    this.said.set(one.key, { ...one, at: Date.now() });
    try { localStorage.setItem(KEPT, JSON.stringify([...this.said.values()])); } catch { /* private browsing */ }
    this.waits.add(one.key); this.later(soon ? 0 : 600); this.changed();
  }
  private later(ms: number) { if (!this.db) return; this.state = 'saving'; clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.send(), ms); }
  private async send() {
    if (this.busy || !this.db) return;
    this.busy = true;
    try {
      while (this.waits.size) { const key = [...this.waits][0]!, one = this.said.get(key)!; await this.db.doc(`sounds/${key}`).set(one); if (this.said.get(key) === one) this.waits.delete(key); }
      this.state = 'saved';
    } catch { this.state = 'failed'; this.timer = window.setTimeout(() => void this.send(), 5000); }
    this.busy = false; this.changed();
  }
  /** Words that nobody has sent off yet, so that closing the page doesn't lose them. */
  draft(key: string, text?: string): string {
    try {
      const all = JSON.parse(localStorage.getItem(DRAFTS) ?? '{}') as Record<string, string>;
      if (text !== undefined) { if (text.trim()) all[key] = text; else delete all[key]; localStorage.setItem(DRAFTS, JSON.stringify(all)); }
      return all[key] ?? '';
    } catch { return ''; }
  }
  /** Tells Claude that there is something to do. false: it can't be reached from here. */
  async tell(text: string, from: Element): Promise<boolean> {
    const comments = await claude()?.use('comments').catch(() => null) as Comments | null | undefined;
    if (!comments) return false;
    try { if (await comments.canSendToClaude() !== 'available') return false; await comments.sendToClaude({ anchor: await comments.anchorFor(from), text }); return true; } catch { return false; }
  }
}
