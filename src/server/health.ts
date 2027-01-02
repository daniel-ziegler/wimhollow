// How a world is doing, for whoever looks for a fault without the hosting's logs: /api/health says when it started, what went wrong and how smoothly it steps.
// Anyone may read it, so it never says who plays or what they do.

export const HEALTH_PATH = '/api/health';
/** A minute of steps, and how many such times are kept. */
const LONG = 1200, PLAYED = 8;
const KEPT = 20, LETTERS = 300, KEY = 'health';

/** How smoothly it went while people were there: until when, how many steps, the longest pauses between two, and how long saves took to be safe: in the middle, one in twenty, and the longest, in milliseconds. */
interface Went { until: number; steps: number; longestPauses: number[]; saves?: { many: number; middle: number; slow: number; longest: number } }
interface Kept { /** When it started, in milliseconds since 1970. */ starts: number[]; errors: { at: number; what: string }[]; /** The last few times that people played, because all of that is forgotten once the world sleeps. */ went?: Went[] }
/** Cloudflare's small store beside the save. Resetting the world leaves it alone. */
export interface Store { get(key: string): unknown; put(key: string, value: unknown): void }

export class Health {
  private readonly kept: Kept = { starts: [], errors: [] };
  /** Why the store itself fails, which means that the save fails too. */
  private broken = '';
  private lastStep = 0;
  /** The longest pauses between two steps since this start, in milliseconds. */
  private pauses: number[] = [];
  private steps = 0;
  /** How long saves took to be safe, at most one a second. */
  private saves: number[] = [];
  /** The land that the world stands on, and the newest one if it can't go there. */
  private land: { stands: string; newest?: string } | undefined;

  /** What this start spent its time on, in milliseconds. The world itself only counts if this page woke it. */
  private readonly start: Record<string, number> = {};

  constructor(private readonly store: Store, private readonly now: () => number) {
    try { const was = store.get(KEY) as Kept | undefined; if (was) this.kept = { starts: [...was.starts], errors: [...was.errors], went: [...was.went ?? []] }; } catch (error) { this.broken = String(error); }
  }
  standsOn(land: string, newest: string) { this.land = { stands: land, ...(land !== newest && { newest }) }; }
  started() { this.kept.starts = [...this.kept.starts, this.now()].slice(-KEPT); this.keep(); }
  took(what: string, ms: number) { this.start[what] = ms; }
  /** The same error again and again is written once. */
  failed(what: string, error: unknown) {
    const cause = error instanceof Error && error.cause ? ` (${String(error.cause)})` : '', text = `${what}: ${String(error)}${cause}`.slice(0, LETTERS);
    if (this.kept.errors.at(-1)?.what === text && this.now() - this.kept.errors.at(-1)!.at < 60_000) return;
    this.kept.errors = [...this.kept.errors, { at: this.now(), what: text }].slice(-KEPT);
    this.keep();
  }
  stepped() {
    const now = this.now();
    if (this.lastStep) { const pause = now - this.lastStep; if (this.pauses.length < 5 || pause > this.pauses.at(-1)!) this.pauses = [...this.pauses, pause].sort((a, b) => b - a).slice(0, 5); }
    this.lastStep = now; this.steps++;
  }
  saved(ms: number) { this.saves.push(ms); if (this.saves.length > 20_000) this.saves.splice(0, 10_000); }
  private went(): Went {
    const all = [...this.saves].sort((a, b) => a - b), at = (share: number) => all[Math.min(all.length - 1, Math.floor(all.length * share))]!;
    return { until: this.now(), steps: this.steps, longestPauses: this.pauses, ...(all.length && { saves: { many: all.length, middle: at(0.5), slow: at(0.95), longest: all.at(-1)! } }) };
  }
  /** Nobody is there, so the next pause means nothing. What was so far is kept, if it was more than a look inside. */
  rests() {
    if (this.lastStep && this.steps > LONG) { this.kept.went = [...this.kept.went ?? [], this.went()].slice(-PLAYED); this.steps = 0; this.pauses = []; this.saves = []; this.keep(); }
    this.lastStep = 0;
  }
  report() {
    const now = this.now(), ago = (at: number) => Math.round((now - at) / 1000);
    return { land: this.land, lastStart: this.start, startedAt: this.kept.starts.at(-1), startsSecondsAgo: this.kept.starts.map(ago), errors: this.kept.errors.map(({ at, what }) => ({ secondsAgo: ago(at), what })), steps: this.steps, longestPauses: this.pauses, saves: this.went().saves, played: this.kept.went?.map(({ until, ...went }) => ({ endedSecondsAgo: ago(until), ...went })), broken: this.broken };
  }
  private keep() { try { this.store.put(KEY, this.kept); this.broken = ''; } catch (error) { this.broken = String(error); } }
}
