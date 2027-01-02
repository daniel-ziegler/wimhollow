// How finely the picture is drawn. On its own the game begins with the finest, and draws fewer points as soon as pictures stay slow here, step by step until they are smooth, and then fewer plants. That is mostly a weak graphics chip, or a screen with very many points.
import { chipName } from './speed';
import { TRY } from './address';
import { kept } from './ui/pane';

/** What people pick in the menu. 'low' begins at a plainer picture, and goes on to the plainest by itself where even that is slow. */
export type Pick = 'auto' | 'low' | 'normal';
/** points: the most of the whole picture. ratio: the most for each point of the page, across and down, and land: the same for trees, plants and the ground, which are most of the work. plants: on each tile. */
export interface Level { points: number; ratio: number; land: number; plants: number; smooth: boolean }
/** The game as it is meant to look. */
export const FINEST: Level = { points: Infinity, ratio: 2, land: 1.5, plants: Infinity, smooth: true };
/** Each step has so many of the points of the one before, which is about an eighth less sharp: hard to see by itself. */
const STEP = 0.76;
/** From here on it has fewer plants too, and fewest at the plainest. Fewer points alone would look worse by then. */
const BARE = 1_000_000, PLAINEST = 420_000;

/** What 'low' begins at. */
const LOW = BARE;
/** The page with the Spirit Mount stands open beside other work, so it leaves some of the graphics chip to that. */
const SPARES = TRY.includes('show=steed') ? 2_000_000 : 0;

/** All levels for a window, from the finest to the plainest. size: the points of the page, and ratio: how many real ones each has across. Every step draws less than the one before, on any screen. */
export function levelsFor(size: number, ratio: number): Level[] {
  const sharpest = Math.min(ratio, FINEST.ratio), all = size * sharpest * sharpest, fine = Math.min(1, FINEST.land / sharpest), levels = [FINEST];
  for (let points = all * STEP; points > PLAINEST * 1.15; points *= STEP) {
    const across = Math.sqrt(points / size), bare = points < BARE;
    levels.push({ points, ratio: FINEST.ratio, land: across * (bare ? Math.min(fine, 0.6) : fine), plants: bare ? 8 : Infinity, smooth: true });
  }
  const points = Math.min(PLAINEST, all);
  return [...levels, { points, ratio: 1, land: Math.sqrt(points / size) * 0.6, plants: 4, smooth: false }];
}
/** The first of these levels with no more points than that. */
const within = (levels: readonly Level[], points: number) => { const at = levels.findIndex(l => l.points <= points); return at < 0 ? levels.length - 1 : at; };

/** A picture that usually takes longer than this, in milliseconds, is slow: below about 40 a second. */
const SLOW = 24;
/** Below this there is room for a finer picture, and this is what it hopes for when it goes down. */
const EASY = 21, HOPES = 17;
/** How long it watches before it decides, how often in a row pictures have to be slow before it begins to go down, and how long nothing counts after a change or a pause. */
const WATCH = 800, SURE = 2, SETTLES = 1200;
/** So many steps at once at most, unless pictures take as long as AWFUL. Each of them is shown after the one before, so that it never jumps. */
const AT_ONCE = 3, AWFUL = 90, GLIDE = 150;
/** So many steps down that don't make pictures at least this much shorter were not worth it: something else than drawing is slow, or the device saves power with a steady 30 pictures a second. */
const TRIES = 3, HELPS = 0.9;
/** How long it has to be easy before it goes up by one step, and a climb that is slow again so soon was too early. */
const EASY_FOR = 10_000, TOO_EARLY = 30_000;
/** How long it waits before it tries again what didn't work, at first and at most. Going up again costs little, since it is one step for two seconds. */
const AGAIN = 60_000, DOWN_MOST = 960_000, UP_MOST = 240_000;
/** Where the game's own code takes at least this share of a picture, drawing fewer points wouldn't make it faster. */
const CODE = 0.7;
const FEWEST = 6;

/** Decides which level fits, from how long pictures take. It knows no clock but what it is told. */
export class Fitting {
  private gaps: number[] = []; private codes: number[] = []; private watched = 0; private easy = 0; private slow = 0; private settling = SETTLES;
  private now = 0;
  /** Goes down no more, or up no more, before these times. */
  private downAt = 0; private upAt = 0; private readonly waits = { down: AGAIN, up: AGAIN };
  /** The way down, until it is known whether it helped: where it began, and how long pictures took there. */
  private trial: { from: number; took: number } | null = null;
  private climbed = -Infinity;
  /** finest: it never goes finer than this, and plainest: nor plainer than that. */
  constructor(public level: number, private readonly finest: number, private readonly plainest: number) { this.level = Math.max(level, finest); }

  /** A picture came this many milliseconds after the one before, and the game's own code took so many of them. Says whether the level changed. */
  picture(gap: number, code = 0): boolean {
    this.now += gap;
    if (this.settling > 0) { this.settling -= gap; return false; }
    this.gaps.push(gap); this.codes.push(code); this.watched += gap;
    if (this.watched < WATCH || this.gaps.length < FEWEST) return false;
    // The middle one, so that single stutters, which other work causes, don't count.
    const middle = (all: number[]) => all.sort((a, b) => a - b)[all.length >> 1]!, usual = middle(this.gaps), busy = middle(this.codes) > usual * CODE, seconds = this.watched, { level } = this;
    this.clear();
    this.easy = usual < EASY ? this.easy + seconds : 0;
    this.slow = usual > SLOW ? this.slow + 1 : 0;
    if (this.trial && (!this.slow || usual <= this.trial.took * HELPS)) this.trial = null;
    const { trial } = this;
    if (trial && (level - trial.from >= TRIES || level === this.plainest)) {
      this.trial = null; this.downAt = this.now + this.waits.down; this.waits.down = Math.min(DOWN_MOST, this.waits.down * 4);
      return this.to(trial.from);
    }
    if (this.slow && (trial || (this.slow >= SURE && !busy)) && level < this.plainest && this.now >= this.downAt) {
      if (this.now - this.climbed < TOO_EARLY) {
        this.climbed = -Infinity; this.upAt = this.now + this.waits.up; this.waits.up = Math.min(UP_MOST, this.waits.up * 2);
        return this.to(level + 1);
      }
      this.trial ??= { from: level, took: usual };
      const steps = Math.ceil(Math.log(HOPES / usual) / Math.log(STEP));
      return this.to(Math.min(this.plainest, level + Math.max(1, usual > AWFUL ? steps : Math.min(AT_ONCE, steps))));
    }
    if (this.easy >= EASY_FOR && level > this.finest && this.now >= this.upAt) { this.climbed = this.now; return this.to(level - 1); }
    return false;
  }
  /** The world wasn't shown for a while, so the next pictures say nothing. */
  pause() { this.clear(); this.slow = 0; this.settling = Math.max(this.settling, SETTLES); }
  private clear() { this.gaps = []; this.codes = []; this.watched = 0; }
  private to(level: number) {
    const steps = Math.abs(level - this.level);
    this.clear(); this.easy = 0; this.slow = this.trial ? SURE : 0; this.settling = 250 + GLIDE * steps; this.level = level;
    return steps > 0;
  }
}

/** How sharp the world is behind an open window, of what it is without: as it is, and two steps for where both at once are too slow. */
const SOFT = [1, 0.8, 0.65] as const;
/** Behind a window a picture that usually takes longer than this, in milliseconds, is too slow. It looks for so long before it changes something, and not right after a window opened. */
const KEEPS_UP = 21, LOOKS = 350, OPENS = 250;
/** So long after the window closed the world is sharp again, so that closing itself is quick. */
const SHARP_AFTER = 400;

/** The world behind an open bag or workbench: it always moves as smoothly as it can, and rather gets a little less sharp. What fits here is kept until the page closes. */
export class Behind {
  private step = 0; private most: number = SOFT.length - 1; private now = 0;
  private gaps: number[] = []; private watched = 0; private settling = 0; private closed = Infinity;
  private trial = 0;
  /** soften: draws so sharp from now on, where 1 is as usual. */
  constructor(private readonly soften: (share: number) => void) {}
  /** Call for every picture. open: whether a window lies over the world, and the world shows around it. */
  frame(gap: number, open: boolean) {
    if (!open) { this.closed = this.closed === Infinity ? 0 : this.closed + gap; if (this.now && this.closed >= SHARP_AFTER) this.show(0); return; }
    if (this.closed > 0) { this.closed = 0; this.settle(OPENS); this.show(this.step); return; }
    if (this.settling > 0) { this.settling -= gap; return; }
    if (gap > 1000) return;
    this.gaps.push(gap); this.watched += gap;
    if (this.watched < LOOKS || this.gaps.length < FEWEST) return;
    const usual = this.gaps.sort((a, b) => a - b)[this.gaps.length >> 1]!, { trial } = this;
    this.settle(0); this.trial = 0;
    // Where fewer points don't help, something else is slow, and then it stays sharp.
    if (trial && usual > trial * HELPS) { this.most = --this.step; this.show(this.step); this.settle(OPENS); return; }
    if (usual > KEEPS_UP && this.step < this.most) { this.trial = usual; this.show(++this.step); this.settle(OPENS); }
  }
  private settle(ms: number) { this.gaps = []; this.watched = 0; this.settling = ms; }
  private show(step: number) { if (step !== this.now) { this.now = step; this.soften(SOFT[step]!); } }
}

/** A single picture that takes so long, in milliseconds, may be a graphics chip that is about to give up. Where the game's own code was busy for most of it, it takes longer to be sure. Past the last the computer slept. */
const HANGS = 1500, HANGS_ANYHOW = 4000, SLEPT = 60_000;
/** Twice within this time, and it stays plainer until the page closes. Only a picture that was really lost makes it plainer for good (`drawSimpler`). */
const TWICE = 600_000;
/** How long after the first picture, and after the picture came back, long ones are only the chip being handed everything. */
const HANDED = 10_000;
/** A slow computer is still at it when a long one comes in that time, so it gets longer, up to this. */
const HANDED_MOST = 60_000;
/** How long after somebody came back to the page long pictures say nothing. */
const BACK = 3000;
/** How often it asks whether the chip's memory is full, and only if something new went there, because asking holds up the page a little. */
const ASKS = 5000;
const CAREFUL = 'quality-careful', TELLS = 'quality-careful-tells';
/** 1 once the browser lost the picture here, and 2 after another time. It stays so in this browser until people pick another picture in the menu. */
const careful = () => Number(kept.read<number>(CAREFUL)) || 0;
/** Whether the graphics gave up here before, so that the game makes less ahead. */
export const drawsSimply = () => careful() > 0;
/** The graphics gave up, or are about to: from now on, and after loading again, the picture is plainer. Every page has its `Quality` go by that with `again`. */
export function drawSimpler() { kept.write(CAREFUL, Math.min(2, careful() + 1)); kept.write(PICKED, 'low'); kept.write(TELLS, true); }
const PLAINER = 'Your graphics stopped for a moment, so the picture is simpler now. You can change that in the menu, under Picture.';

const PICKED = 'quality', FITS = 'quality-points', CHIP = 'quality-chip';
/** What fitted the weak chip, or made it give up, says nothing about the strong one. So whoever changed over begins anew. Call it before anything asks how to draw. */
export function onChip(gl: WebGL2RenderingContext) {
  const chip = chipName(gl), had = kept.read<string>(CHIP);
  if (had === chip) return;
  kept.write(CHIP, chip);
  if (had === null) return;
  // 'low' is the person's own pick, unless the game chose it after a loss.
  if (careful()) { kept.write(PICKED, 'auto'); kept.write(CAREFUL, 0); kept.write(TELLS, false); }
  kept.write(FITS, 0);
}
const isPick = (v: unknown): v is Pick => v === 'auto' || v === 'low' || v === 'normal';

/** The window: its points as pages count them, and how many real ones each has across. */
export interface Size { points: number; ratio: number }

export class Quality {
  private fitting: Fitting | null = null;
  private levels: Level[] = [FINEST]; private size: Size = { points: 0, ratio: 0 };
  /** The level that is shown, on its way to the one that fits, and how long it has been. */
  private shown = 0; private since = 0;
  /** show: draws like this from now on. say: tells people something for a moment. */
  constructor(private readonly gl: WebGL2RenderingContext, private readonly window: () => Size, private readonly show: (level: Level) => void, private readonly say: (text: string) => void, /** How many pictures and shapes the chip has. */ private readonly holds: () => number = () => 0) {
    this.begin();
    // No picture comes while the page is out of sight, so the first one after it seems to have taken all that time.
    const back = () => { this.back = performance.now(); };
    document.addEventListener('visibilitychange', back); addEventListener('focus', back); addEventListener('blur', back);
  }
  /** How sharp the picture is right now, of 100, across and down. */
  get sharp(): number { const { points, ratio } = this.size, all = points * Math.min(ratio, FINEST.ratio) ** 2; return Math.round(100 * Math.sqrt(Math.min(1, this.levels[this.shown]!.points / all))); }
  /** Whether it draws less than the finest here, because that was too slow or the person wanted it. */
  get lowered(): boolean { return this.shown > 0; }
  get pick(): Pick { const picked = kept.read<unknown>(PICKED); return isPick(picked) ? picked : 'auto'; }
  set pick(to: Pick) { kept.write(PICKED, to); kept.write(CAREFUL, 0); kept.write(TELLS, false); if (to === 'auto') kept.write(FITS, 0); this.strained = 0; this.begin(); }

  /** Goes by what is kept, after `drawSimpler`. */
  again() { this.settled = 0; this.hung = -Infinity; this.begin(); }
  /** How often the chip seemed about to give up since this page opened. */
  private strained = 0;

  /** What fits is kept as its number of points, which means the same in a window of any size. Pictures that a program takes are always the finest: it draws without a graphics chip, and nobody waits for it. */
  private begin() {
    const { pick } = this, fits = kept.read<number>(FITS), levels = this.levels = levelsFor((this.size = this.window()).points, this.size.ratio);
    const simpler = Math.max(careful(), this.strained), finest = pick === 'low' || this.strained ? simpler > 1 ? levels.length - 1 : within(levels, LOW) : SPARES ? within(levels, SPARES) : 0, last = typeof fits === 'number' && fits > 0 ? within(levels, fits * 1.1) : 0;
    this.fitting = pick === 'normal' || (pick === 'auto' && navigator.webdriver) ? null : new Fitting(pick === 'low' ? finest : Math.max(finest, last), finest, levels.length - 1);
    this.turn(this.fitting?.level ?? 0);
  }
  private back = -Infinity; private settled = 0; private began = 0; private busy = 0; private hung = -Infinity; private held = 0; private asked = 0; private away = false;
  /** Notices a chip that is about to give up, and steps down before it does. */
  private strains(gap: number, counts: boolean, code: number) {
    const now = performance.now(), { busy, away } = this, hidden = document.hidden || !document.hasFocus();
    this.busy = code; this.away = hidden || !counts;
    if (hidden || !counts) return;
    if (kept.read(TELLS) === true) { kept.write(TELLS, false); this.say(PLAINER); }
    let full = false;
    if (now - this.asked > ASKS) {
      this.asked = now;
      const held = this.holds();
      if (held !== this.held) { this.held = held; for (let i = 0; i < 4 && !full; i++) { const error = this.gl.getError(); if (error === this.gl.NO_ERROR) break; full = error === this.gl.OUT_OF_MEMORY; } }
    }
    if (!this.settled) { this.began = now; this.settled = now + HANDED; }
    const hangs = !away && now - gap > this.back + BACK && gap < SLEPT && (gap >= HANGS_ANYHOW || (gap >= HANGS && busy < gap * CODE));
    if (hangs && !full && now <= this.settled) { this.settled = Math.min(this.began + HANDED_MOST, now + HANDED); return; }
    if (!full && !hangs) return;
    const twice = now - this.hung < TWICE; this.hung = now;
    if (full || twice) { if (this.strained < 2 && this.pick !== 'normal' && !navigator.webdriver) { this.strained++; this.begin(); } return; }
    // Once may have been something else. So it goes down for now, and up again by itself once pictures are quick.
    if (this.fitting) { const { levels } = this, level = Math.max(this.fitting.level, within(levels, LOW)); this.fitting = new Fitting(level, this.pick === 'low' ? level : 0, levels.length - 1); this.turn(level); }
  }
  private turn(to: number) { this.shown = to; this.since = 0; this.show(this.levels[to]!); }
  /** Call for every picture. counts: whether it showed the world to someone playing. code: how long the game's own code took for it. */
  frame(gap: number, counts: boolean, code: number) {
    const size = this.window();
    if (size.points !== this.size.points || size.ratio !== this.size.ratio) this.begin();
    this.strains(gap, counts, code);
    const { fitting, shown } = this;
    if (!fitting) return;
    if (shown !== fitting.level && (this.since += gap) >= GLIDE) this.turn(shown + Math.sign(fitting.level - shown));
    // While another window is in front, browsers draw slowly on purpose.
    if (!counts || gap > 3000 || document.hidden || !document.hasFocus()) { fitting.pause(); return; }
    if (fitting.picture(gap, code) && this.pick === 'auto' && !this.strained) kept.write(FITS, fitting.level ? Math.round(this.levels[fitting.level]!.points) : 0);
  }
}
