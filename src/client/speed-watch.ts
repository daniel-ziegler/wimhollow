// Measures how smoothly the game runs while someone plays, and sends it to the server about once a minute (rules/speeds.ts).
// It must never be noticed: it only counts, and after any error it stops for good.
import { shareOf, SPEEDS_PATH, SQUARE, stepOf, STUTTER_MS, type SlowPicture, type SpeedDevice, type SpeedPart, type SpeedReport } from '../rules/speeds';
import { AS_ALPHA } from './address';
import { FREEZE_MS, heldUp } from './freezes';
import type { Game } from './game';
import { before } from './laps';
import { chipName, type Meter, type Picture } from './speed';
import { openedIn } from './ui/loading';
import type { View } from './view/view';

const SEND_MS = 60_000;
const LEAST_MS = 3000; // of play, before it is worth sending
/** The computer slept or the browser stopped the page. That is not a slow picture. */
const PAUSE_MS = 10_000;
const WORST = 6, SLOW_MS = 25;
/** The graphics chip is timed for the first second of every fifteen only, because timing it costs a little too. */
const CHIP_EVERY = 15_000, CHIP_FOR = 1000;
/** How often the page's own timer runs, to tell whether only the graphics stood still or everything. */
const BEAT_MS = 20;
const MOST_WAITING = 10, MOST_TASKS = 300;

interface Place { x: number; z: number; ms: number; pictures: number; stutters: number }
const tenth = (n: number) => Math.round(n * 10) / 10;

export class SpeedWatch {
  private gaps = new Map<number, number>();
  private codes = new Map<number, number>();
  private places = new Map<number, Place>();
  private worst: SlowPicture[] = [];
  private chips: Picture[] = [];
  private ms = 0;
  private pictures = 0;
  /** Time in the world since the page opened. */
  private played = 0;
  /** What the last picture was like. How long it took is only known once the next one begins. */
  private readonly last = { counts: false, x: 0, z: 0, code: 0, people: 0, creatures: 0, draws: 0, triangles: 0, shaders: 0, shapes: 0, textures: 0, newShaders: 0, newShapes: 0, newTextures: 0, firsts: 0, newFirsts: 0, late: 0 };
  /** When each of the slowest began, and what kept the page busy for long, whoever did it: [from, to]. Null where the browser doesn't tell. */
  private readonly began = new WeakMap<SlowPicture, number>();
  private tasks: [number, number][] | null = null;
  /** When the timer last ran, and the longest that it was late since the last picture's code was done. */
  private beat = 0; private stood = 0;
  private readonly run = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  private part = 0;
  private waiting: string[] = [];
  private sending = false;
  private stopped = false;
  private readonly device: SpeedDevice;

  constructor(private readonly view: View, private readonly game: Game, private readonly meter: Meter, private readonly world: string, /** What stands there in place of a name, on the team's own pages. */ private readonly nobody?: string) {
    const about = navigator as Navigator & { deviceMemory?: number; userAgentData?: { getHighEntropyValues(what: string[]): Promise<{ model?: string }> } };
    this.device = { chip: chipName(view.renderer.getContext() as WebGL2RenderingContext), browser: navigator.userAgent, model: '', screen: [screen.width, screen.height], ratio: devicePixelRatio,
      touch: navigator.maxTouchPoints > 0, cores: navigator.hardwareConcurrency ?? null, memory: about.deviceMemory ?? null };
    about.userAgentData?.getHighEntropyValues(['model']).then(({ model }) => { this.device.model = model ?? ''; }, () => {});
    if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')) {
      this.tasks = [];
      new PerformanceObserver(list => { for (const { startTime, duration } of list.getEntries()) this.tasks!.push([startTime, startTime + duration]); this.tasks!.splice(0, this.tasks!.length - MOST_TASKS); }).observe({ type: 'longtask' });
    }
    const beat = setInterval(() => { if (this.stopped) { clearInterval(beat); return; } const now = performance.now(); this.stood = Math.max(this.stood, now - this.beat - BEAT_MS); this.beat = now; }, BEAT_MS);
    const hidden = () => { this.last.counts = false; if (document.hidden) this.safely(() => { this.pack(); this.leave(); }); };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', () => this.safely(() => { this.pack(); this.leave(); }));
  }

  /** Call at the end of every picture. gap: milliseconds since the one before began. code: what this one's code took. counts: whether it showed the world to someone playing. */
  frame(gap: number, code: number, counts: boolean) {
    this.safely(() => {
      const { last, view, game } = this, { render, memory, programs } = view.renderer.info;
      const now = performance.now();
      this.stood = Math.max(this.stood, now - code - this.beat - BEAT_MS);
      if (last.counts && counts && gap < PAUSE_MS) this.count(gap, now - code - gap);
      this.stood = 0; this.beat = now;
      const { x, z } = game.position, shaders = programs?.reduce((most, p) => Math.max(most, p.id + 1), 0) ?? 0, { firsts, late } = view.shaders; // by their number, because some may be gone again
      last.newShaders = shaders - last.shaders; last.newShapes = memory.geometries - last.shapes; last.newTextures = memory.textures - last.textures; last.newFirsts = firsts - last.firsts;
      last.shaders = shaders; last.shapes = memory.geometries; last.textures = memory.textures; last.firsts = firsts; last.late = late;
      last.x = x; last.z = z; last.code = code; last.people = game.people.size; last.creatures = view.walkers.length;
      last.draws = render.calls; last.triangles = render.triangles; last.counts = counts;
      if (counts && this.ms % CHIP_EVERY < CHIP_FOR) this.meter.listeners.add(this.keep); else this.meter.listeners.delete(this.keep);
      if (this.ms >= SEND_MS) { this.pack(); void this.send(); }
    });
  }
  private readonly keep = (picture: Picture) => { this.chips.push(picture); };

  private count(gap: number, began: number) {
    const { last, gaps, codes, places, worst } = this, step = stepOf(gap), code = Math.min(200, Math.round(last.code * 2)) / 2;
    this.ms += gap; this.played += gap; this.pictures++;
    gaps.set(step, (gaps.get(step) ?? 0) + 1);
    codes.set(code, (codes.get(code) ?? 0) + 1);
    const x = Math.floor(last.x / SQUARE), z = Math.floor(last.z / SQUARE), key = x * 10_000 + z;
    let place = places.get(key);
    if (!place) places.set(key, place = { x: x * SQUARE, z: z * SQUARE, ms: 0, pictures: 0, stutters: 0 });
    place.ms += gap; place.pictures++; if (gap >= STUTTER_MS) place.stutters++;
    if (gap < SLOW_MS || (worst.length === WORST && gap <= worst.at(-1)!.ms)) return;
    if (worst.length === WORST) worst.pop();
    const slow: SlowPicture = { ms: tenth(gap), x: tenth(last.x), z: tenth(last.z), code: tenth(last.code), after: tenth(this.played / 1000), people: last.people, creatures: last.creatures, draws: last.draws, triangles: last.triangles,
      shaders: Math.max(0, last.newShaders), shapes: Math.max(0, last.newShapes), textures: Math.max(0, last.newTextures), firsts: last.newFirsts, late: last.late, busy: null, parts: before, stood: tenth(Math.max(0, this.stood)), away: !document.hasFocus(), what: '' };
    this.began.set(slow, began); worst.push(slow);
    worst.sort((a, b) => b.ms - a.ms);
  }

  /** Makes a report of what was counted, and starts counting again. */
  private pack() {
    const name = this.nobody ?? this.game.me?.name;
    if (this.ms < LEAST_MS || !name) return;
    for (const slow of this.worst) {
      const from = this.began.get(slow)!;
      if (slow.ms >= FREEZE_MS && !AS_ALPHA) slow.what = heldUp(from, from + slow.ms);
      slow.busy = this.tasks && tenth(this.tasks.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, from + slow.ms) - Math.max(a, from)), 0));
    }
    const { width, height } = this.view.renderer.domElement, chips = this.chips.flatMap(p => (p.chip === null ? [] : [[p.chip, 1] as const]));
    const speed: SpeedPart = {
      seconds: tenth(this.ms / 1000), pictures: this.pictures, gaps: [...this.gaps].sort((a, b) => a[0] - b[0]), code: shareOf(this.codes, 0.5), chip: chips.length ? tenth(shareOf(chips, 0.5)) : null,
      points: [width, height], tall: tenth(this.view.zoomed), places: [...this.places.values()].map(p => [p.x, p.z, tenth(p.ms / 1000), p.pictures, p.stutters]), worst: this.worst,
    };
    this.device.ratio = devicePixelRatio;
    this.waiting.push(JSON.stringify({ run: this.run, part: this.part++, name, world: this.world, build: __BUILD__, device: this.device, speed, ...(this.part === 1 && { opened: openedIn() }) } satisfies SpeedReport));
    if (this.waiting.length > MOST_WAITING) this.waiting.shift();
    this.gaps = new Map(); this.codes = new Map(); this.places = new Map(); this.worst = []; this.chips = []; this.ms = this.pictures = 0;
  }

  /** What the server can't be reached for waits until the next time. */
  private async send() {
    if (this.sending) return;
    this.sending = true;
    try {
      while (this.waiting.length) {
        const report = this.waiting[0]!, { status } = await fetch(SPEEDS_PATH, { method: 'POST', body: report, signal: AbortSignal.timeout(20_000) });
        if (status >= 500) break;
        this.waiting = this.waiting.filter(r => r !== report);
      }
    } catch { /* offline */ } finally { this.sending = false; }
  }
  /** The page may be gone in a moment, and this still arrives. The server keeps what comes twice only once. */
  private leave() { this.waiting = this.waiting.filter(report => !navigator.sendBeacon(SPEEDS_PATH, report)); }

  private safely(work: () => void) {
    if (this.stopped) return;
    try { work(); } catch (error) { this.stopped = true; this.meter.listeners.delete(this.keep); console.warn('The frame rate is no longer measured', error); }
  }
}
