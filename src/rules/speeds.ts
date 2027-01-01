// How smoothly the game runs for everyone who plays: what browsers send, what the server accepts, and the words for whoever reads it.
// Browsers measure in client/speed-watch.ts, server/speed-save.ts keeps it. The game itself never reads any of it.
import { cleanName } from './protocol';

/** Where the server takes these and hands them out, to whoever has the family code or a key. With ?all it hands out every report, otherwise the words of `Speeds`. ?after and ?before pick a time, see `readPeriod`. */
export const SPEEDS_PATH = '/api/speed';
/** Fingerprints (SHA-256) of keys that read frame rates and nothing else, one for each person whose Claude reads them (docs/speeds.md). `READER` in notes.ts reads them too. The keys themselves are never in the repository. */
export const SPEED_READERS: readonly string[] = [
  '16e88d8e98dff30ca84760d2a7e3d5360557aef93000c3f34da91b57fa9d2cb5',
  'c59d7ae4ef846909a18d08b1358b5cb37e40d85d36bbdde715ff70915bab9450',
];
/** From when to when reports came, in milliseconds: the first moment counts, the last one doesn't. */
export interface Period { from: number; to: number }
/** Both are times such as 2026-12-28T06:11Z and can be left out. Null if one is no time. */
export function readPeriod(after: string | null, before: string | null): Period | null {
  const from = after === null ? 0 : Date.parse(after), to = before === null ? Number.MAX_SAFE_INTEGER : Date.parse(before);
  return Number.isNaN(from) || Number.isNaN(to) ? null : { from, to };
}
/** The most letters in one report. */
export const MOST_IN_REPORT = 12_000;
/** A picture that takes longer than this is a stutter that people see. */
export const STUTTER_MS = 50;
/** Places are counted in squares of this many tiles. */
export const SQUARE = 16;
const WORST = 8;

/** How many pictures took how long: [milliseconds, rounded down, how many]. From 50 on in steps, see `STEPS`. */
export type Counts = [ms: number, count: number][];
const STEPS = [50, 60, 80, 100, 150, 200, 300, 500, 1000, 2000, 5000];
export const stepOf = (ms: number) => (ms < STEPS[0]! ? Math.max(0, Math.floor(ms)) : STEPS.findLast(step => step <= ms)!);

/** What a browser tells about itself without asking anyone. */
export interface SpeedDevice {
  chip: string; browser: string;
  /** The phone's model, where the browser says. */
  model: string;
  /** Width and height of the screen, in points as pages count them, and how many real points each has across. */
  screen: [number, number]; ratio: number;
  touch: boolean; cores: number | null; memory: number | null;
}
/** One picture that took long, and what was going on. */
export interface SlowPicture {
  ms: number; x: number; z: number;
  /** What the game's own code took of it. */
  code: number;
  /** Seconds since this person could first see the world. */
  after: number;
  people: number; creatures: number; draws: number; triangles: number;
  /** What was made new for it: programs for the graphics chip, shapes and pictures. */
  shaders: number; shapes: number; textures: number;
  /** Programs that were drawn with for the first time, which can make the chip's driver build them again, and things left out because theirs weren't ready (client/view/shaders.ts). */
  firsts: number; late: number;
  /** How long the page was busy in pieces of 50 ms or more, with the game's code or anything else, such as the browser's own work. Null where the browser doesn't tell, and in older reports. */
  busy: number | null;
  /** Missing in reports from before 27 December 2026. What the time went into, the longest first, in milliseconds: parts of the game's code (client/laps.ts), and messages that came in before the next picture. */
  parts: [part: string, ms: number][];
  /** The longest that the page's own timer didn't run after the code was done. As long as the picture: the whole browser or computer stood still. Short: only the graphics did. Null in older reports. */
  stood: number | null;
  /** Whether another window was in front. */
  away: boolean;
  /** For pictures of over a second: what the page was running, in words (client/freezes.ts). Empty for others, in the alpha and in older reports. */
  what: string;
}
/** About a minute of play. Only pictures of the world count, not loading, a hidden page, or an open bag. */
export interface SpeedPart {
  seconds: number; pictures: number; gaps: Counts;
  /** The middle one of the game's own code, and of the graphics chip where the browser tells it, in milliseconds. */
  code: number; chip: number | null;
  /** How many points were drawn, and how many tiles of height were in view. */
  points: [number, number]; tall: number;
  /** In each square: its corner, the time spent there, pictures and stutters. */
  places: [x: number, z: number, seconds: number, pictures: number, stutters: number][];
  worst: SlowPicture[];
}
/** run: one page, from when it opened until it closed. part: counts up from 0. */
export interface SpeedReport { run: string; part: number; name: string; world: string; build: string; device: SpeedDevice; speed: SpeedPart; /** Only in the first one of a page: how long each part of opening it took, in words (`openedIn` in client/ui/loading.ts). */ opened?: string }

// ---- what the server accepts ----
// A browser can send anything, so this builds a new report from what it recognizes.
type Any = Record<string, unknown>;
const object = (v: unknown): Any => (typeof v === 'object' && v !== null ? v as Any : {});
const list = (v: unknown, most: number): unknown[] => (Array.isArray(v) ? v.slice(0, most) : []);
const text = (v: unknown, most: number) => (typeof v === 'string' ? v.replace(/[^\x20-\x7e\u00a0-\uffff]/g, ' ').slice(0, most) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e10 ? Math.round(v * 100) / 100 : 0);
const some = (v: unknown) => (typeof v === 'number' ? num(v) : null);
const nums = (v: unknown, count: number) => { const l = list(v, count); return Array.from({ length: count }, (_, i) => num(l[i])); };

export function readReport(body: string): SpeedReport | null {
  if (body.length > MOST_IN_REPORT) return null;
  let sent: Any;
  try { sent = object(JSON.parse(body)); } catch { return null; }
  const run = text(sent.run, 40), part = num(sent.part), name = cleanName(sent.name), d = object(sent.device), s = object(sent.speed);
  const seconds = num(s.seconds), pictures = num(s.pictures);
  if (!/^[\w-]{8,40}$/.test(run) || !Number.isInteger(part) || part < 0 || !name || seconds <= 0 || pictures <= 0) return null;
  const opened = text(sent.opened, 1500);
  return {
    run, part, name, world: text(sent.world, 20), build: text(sent.build, 40), ...(opened && { opened }),
    device: { chip: text(d.chip, 200), browser: text(d.browser, 300), model: text(d.model, 60), screen: nums(d.screen, 2) as [number, number], ratio: num(d.ratio), touch: d.touch === true, cores: some(d.cores), memory: some(d.memory) },
    speed: {
      seconds, pictures, gaps: list(s.gaps, 80).map(g => nums(g, 2) as Counts[number]), code: num(s.code), chip: some(s.chip), points: nums(s.points, 2) as [number, number], tall: num(s.tall),
      places: list(s.places, 60).map(p => nums(p, 5) as SpeedPart['places'][number]),
      worst: list(s.worst, WORST).map(object).map(w => ({ ms: num(w.ms), x: num(w.x), z: num(w.z), code: num(w.code), after: num(w.after), people: num(w.people), creatures: num(w.creatures), draws: num(w.draws), triangles: num(w.triangles), shaders: num(w.shaders), shapes: num(w.shapes), textures: num(w.textures), firsts: num(w.firsts), late: num(w.late), busy: some(w.busy), parts: list(w.parts, 4).map(p => { const [part, ms] = list(p, 2); return [text(part, 30), num(ms)] as SlowPicture['parts'][number]; }), stood: some(w.stood), away: w.away === true, what: text(w.what, 400) })),
    },
  };
}

// ---- reading it ----
/** The time that this share of the pictures stayed under, from 0 to 1. */
export function shareOf(counts: Iterable<readonly [number, number]>, share: number): number {
  const sorted = [...counts].sort((a, b) => a[0] - b[0]), all = sorted.reduce((sum, [, n]) => sum + n, 0);
  let seen = 0;
  for (const [ms, n] of sorted) if ((seen += n) > all * share) return ms;
  return sorted.at(-1)?.[0] ?? 0;
}

const ARRIVING = 10; // seconds, in which much is made for the first time
const LONG_ENOUGH = 10; // seconds in a square before its rate says anything

/** Several reports taken together. */
class Sum {
  seconds = 0; pictures = 0; stutters = 0; last = 0;
  readonly gaps = new Map<number, number>();
  readonly code: [number, number][] = [];
  readonly chip: [number, number][] = [];
  add(p: SpeedPart, came: number) {
    this.seconds += p.seconds; this.pictures += p.pictures; this.last = Math.max(this.last, came);
    for (const [ms, n] of p.gaps) { this.gaps.set(ms, (this.gaps.get(ms) ?? 0) + n); if (ms >= STUTTER_MS) this.stutters += n; }
    this.code.push([p.code, p.pictures]);
    if (p.chip !== null) this.chip.push([p.chip, p.pictures]);
  }
  get words() {
    const { seconds, pictures, gaps } = this, slow = shareOf(gaps, 0.95);
    return `${(pictures / seconds).toFixed(1)} fps over ${long(seconds)}, usual ${shareOf(gaps, 0.5)} ms, 1 in 20 at ${slow}${slow >= STUTTER_MS ? '+' : ''} ms or more, ${(this.stutters / seconds * 60).toFixed(1)} stutters a minute, code ${tenth(shareOf(this.code, 0.5))} ms, chip ${this.chip.length ? `${tenth(shareOf(this.chip, 0.5))} ms` : 'not told'}`;
  }
}
interface Square { world: string; x: number; z: number; seconds: number; pictures: number; stutters: number }
interface Slow extends SlowPicture { world: string; build: string; came: number }
interface Machine { name: string; device: SpeedDevice; points: string; all: Sum; builds: Map<string, Sum>; squares: Map<string, Square>; slow: Slow[]; arriving: Slow[] }

const tenth = (n: number) => n.toFixed(1);
const long = (seconds: number) => (seconds < 90 ? `${Math.round(seconds)} s` : `${Math.round(seconds / 60)} min`);
const short = (build: string) => build.slice(0, 7) || 'unknown';
const when = (ms: number) => `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
const keepWorst = (all: Slow[], one: Slow) => { all.push(one); all.sort((a, b) => b.ms - a.ms); if (all.length > WORST) all.pop(); };
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const middle = (corner: number) => corner + SQUARE / 2;
const slowLine = (s: Slow) => {
  const fresh = [s.shaders && plural(s.shaders, 'shader'), s.shapes && plural(s.shapes, 'shape'), s.textures && plural(s.textures, 'texture')].filter(Boolean).join(', ');
  const more = `${s.busy == null ? '' : `, page busy ${Math.round(s.busy)} ms`}${fresh ? `, newly made: ${fresh}` : ''}${s.firsts ? `, first drawn: ${plural(s.firsts, 'shader')}` : ''}${s.late ? `, waiting: ${plural(s.late, 'thing')}` : ''}${s.parts.length ? `, longest: ${s.parts.map(([part, ms]) => `${part} ${Math.round(ms)} ms`).join(', ')}` : ''}${s.stood == null ? '' : `, timer stood still ${Math.round(s.stood)} ms`}${s.away ? ', another window in front' : ''}${s.what ? `, running: ${s.what}` : ''}`;
  return `    ${Math.round(s.ms)} ms at ${s.x.toFixed(0)}, ${s.z.toFixed(0)} in ${s.world}: code ${Math.round(s.code)} ms, ${Math.round(s.after)} s after arriving, ${plural(s.people, 'player')}, ${plural(s.creatures, 'creature')}, ${s.draws} draws, ${Math.round(s.triangles / 1000)}k triangles${more} (${short(s.build)}, ${when(s.came)})`;
};

/** Takes the reports one by one, and says in words what is in them. */
export class Speeds {
  private readonly machines = new Map<string, Machine>();

  add({ name, world, build, device, speed }: SpeedReport, came: number) {
    // The same person on the same device, also after their browser was updated.
    const key = [name.toLowerCase(), device.chip, device.model, device.browser.replace(/[\d._]+/g, '')].join('|');
    let m = this.machines.get(key);
    if (!m) this.machines.set(key, m = { name, device, points: '', all: new Sum(), builds: new Map(), squares: new Map(), slow: [], arriving: [] });
    if (came >= m.all.last) { m.device = device; m.points = `${speed.points.join(' x ')} points`; }
    m.all.add(speed, came);
    if (!m.builds.has(build)) m.builds.set(build, new Sum());
    m.builds.get(build)!.add(speed, came);
    for (const [x, z, seconds, pictures, stutters] of speed.places) {
      const at = `${world}|${x}|${z}`, square = m.squares.get(at) ?? { world, x, z, seconds: 0, pictures: 0, stutters: 0 };
      square.seconds += seconds; square.pictures += pictures; square.stutters += stutters;
      m.squares.set(at, square);
    }
    for (const w of speed.worst) keepWorst(w.after < ARRIVING ? m.arriving : m.slow, { ...w, parts: w.parts ?? [], world, build, came });
  }

  words(now: number): string {
    const machines = [...this.machines.values()].sort((a, b) => a.all.pictures / a.all.seconds - b.all.pictures / b.all.seconds);
    if (!machines.length) return 'Wimhollow frame rates: nobody has sent any yet.';
    const lines = [`Wimhollow frame rates, ${when(now)}`, `${plural(machines.length, 'device')}, the slowest first. Only pictures of the world count, not loading, a hidden page or an open bag.`,
      `usual: the middle picture's time. stutter: a picture over ${STUTTER_MS} ms. code: the game's own code. chip: the graphics chip, which not every browser tells. A steady 33 ms can be a device saving power.`];
    for (const m of machines) {
      const { device: d, all } = m;
      lines.push('', `${m.name}, last played ${when(all.last)}`, `  ${all.words}`,
        `  Graphics: ${d.chip || 'unknown'}`, `  Drawn: ${m.points}. Screen ${d.screen.join(' x ')} at ratio ${d.ratio}${d.touch ? ', touch' : ''}${d.cores ? `, ${d.cores} cores` : ''}${d.memory ? `, ${d.memory} GB or more` : ''}`,
        `  Browser: ${d.browser}${d.model ? ` (${d.model})` : ''}`);
      const builds = [...m.builds].sort((a, b) => b[1].last - a[1].last);
      if (builds.length > 1) lines.push('  By version, the newest first:', ...builds.slice(0, 8).map(([build, sum]) => `    ${short(build)}: ${sum.words}`));
      const squares = [...m.squares.values()].filter(s => s.seconds >= LONG_ENOUGH).sort((a, b) => a.pictures / a.seconds - b.pictures / b.seconds);
      if (squares.length > 1) lines.push(`  Slowest places, each ${SQUARE} tiles wide:`, ...squares.slice(0, 5).map(s => `    around ${middle(s.x)}, ${middle(s.z)} in ${s.world}: ${(s.pictures / s.seconds).toFixed(1)} fps over ${long(s.seconds)}, ${plural(s.stutters, 'stutter')}`));
      if (m.slow.length) lines.push('  Slowest pictures:', ...m.slow.map(slowLine));
      if (m.arriving.length) lines.push(`  Slowest in the first ${ARRIVING} seconds:`, ...m.arriving.slice(0, 3).map(slowLine));
    }
    return lines.join('\n');
  }
}
