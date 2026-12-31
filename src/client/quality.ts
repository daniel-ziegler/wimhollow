// How finely the picture is drawn. On its own the game begins with the finest, and draws fewer points and plants as soon as pictures stay slow here, which is mostly a weak graphics chip or none.
import { chipKind, chipName } from './speed';
import { TRY } from './address';
import { kept } from './ui/pane';

/** What people pick in the menu. 'low' begins at a plainer picture, and goes on to the plainest by itself where even that is slow. */
export type Pick = 'auto' | 'low' | 'normal';
/** points: the most of the whole picture. ratio: the most for each point of the page, across and down, and land: the same for trees, plants and the ground, which are most of the work. plants: on each tile. */
export interface Level { points: number; ratio: number; land: number; plants: number; smooth: boolean }
/** From the finest to the plainest. The first is the game as it is meant to look. */
export const LEVELS: readonly Level[] = [
  { points: Infinity, ratio: 2, land: 1.5, plants: Infinity, smooth: true },
  { points: 2_000_000, ratio: 1.5, land: 1, plants: Infinity, smooth: true },
  { points: 1_000_000, ratio: 1.25, land: 0.75, plants: 8, smooth: true },
  { points: 420_000, ratio: 1, land: 0.6, plants: 4, smooth: false },
];
/** The page with the Spirit Mount stands open beside other work, so it leaves some of the graphics chip to that. */
const FINEST = TRY.includes('show=steed') ? 1 : 0;
const LOW = 2, PLAINEST = LEVELS.length - 1;

/** A picture that usually takes longer than this, in milliseconds, is slow. A steady 33 is often a device that saves power, and a plainer picture wouldn't change it. */
const SLOW = 38, AWFUL = 90;
/** Below this there is room for a finer picture. */
const EASY = 19;
/** How long it watches before it goes down, and up, and how long nothing counts after a change or a pause. */
const WATCH = 2000, EASY_FOR = 30_000, SETTLES = 1200;
/** A change that doesn't make pictures at least this much shorter was not worth it: something else than drawing is slow. */
const HELPS = 0.9;
/** How long it waits before it tries again what didn't work, at first and at most. */
const AGAIN = 60_000, AGAIN_MOST = 960_000;
const FEWEST = 6;

/** Decides which level fits, from how long pictures take. It knows no clock but what it is told. */
export class Fitting {
  private gaps: number[] = []; private watched = 0; private easy = 0; private settling = SETTLES;
  private now = 0;
  /** Goes down no more, or up no more, before these times. */
  private downAt = 0; private upAt = 0; private readonly waits = { down: AGAIN, up: AGAIN };
  /** The last step down, until it is known whether it helped: where it began, and how long pictures took there. */
  private trial: { from: number; took: number } | null = null;
  private climbed = -Infinity;
  /** finest: it never goes finer than this. */
  constructor(public level: number, private readonly finest = 0) { this.level = Math.max(level, finest); }

  /** A picture came this many milliseconds after the one before. Says whether the level changed. */
  picture(gap: number): boolean {
    this.now += gap;
    if (this.settling > 0) { this.settling -= gap; return false; }
    this.gaps.push(gap); this.watched += gap;
    if (this.watched < WATCH || this.gaps.length < FEWEST) return false;
    // The middle one, so that single stutters, which other work causes, don't count.
    const usual = this.gaps.sort((a, b) => a - b)[this.gaps.length >> 1]!, seconds = this.watched, { trial, level } = this;
    this.gaps = []; this.watched = 0; this.trial = null;
    if (trial && usual > trial.took * HELPS) {
      this.downAt = this.now + this.waits.down; this.waits.down = Math.min(AGAIN_MOST, this.waits.down * 2);
      return this.to(trial.from);
    }
    this.easy = usual < EASY ? this.easy + seconds : 0;
    if (usual > SLOW && level < PLAINEST && this.now >= this.downAt) {
      if (this.now - this.climbed < EASY_FOR) { this.upAt = this.now + this.waits.up; this.waits.up = Math.min(AGAIN_MOST, this.waits.up * 2); }
      this.trial = { from: level, took: usual };
      return this.to(usual > AWFUL ? PLAINEST : level + 1);
    }
    if (this.easy >= EASY_FOR && level > this.finest && this.now >= this.upAt) { this.climbed = this.now; return this.to(level - 1); }
    return false;
  }
  /** The world wasn't shown for a while, so the next pictures say nothing. */
  pause() { this.gaps = []; this.watched = 0; this.settling = SETTLES; }
  private to(level: number) { this.pause(); this.easy = 0; const changed = level !== this.level; this.level = level; return changed; }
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

const PICKED = 'quality', FITS = 'quality-fits', TOLD = 'no-chip-told';
const NO_CHIP = 'This browser draws without your graphics chip, so the game is slow. Look for “graphics acceleration” in the browser’s settings, turn it on, and restart the browser.';
const isPick = (v: unknown): v is Pick => v === 'auto' || v === 'low' || v === 'normal';

export class Quality {
  private fitting: Fitting | null = null;
  /** How long people have to play before they hear that there is no graphics chip, or null if they needn't. */
  private tells: number | null;
  /** show: draws like this from now on. say: tells people something for a moment. */
  constructor(gl: WebGL2RenderingContext, private readonly show: (level: Level) => void, private readonly say: (text: string) => void) {
    this.tells = chipKind(chipName(gl)) === 'software' && !navigator.webdriver && !kept.read(TOLD) ? 8000 : null;
    this.begin();
  }
  /** How plain the picture is right now: 0 is the finest. */
  get level(): number { return this.fitting?.level ?? 0; }
  get pick(): Pick { const picked = kept.read<unknown>(PICKED); return isPick(picked) ? picked : 'auto'; }
  set pick(to: Pick) { kept.write(PICKED, to); if (to === 'auto') kept.write(FITS, 0); this.begin(); }

  /** Pictures that a program takes are always the finest: it draws without a graphics chip, and nobody waits for it. */
  private begin() {
    const { pick } = this, fits = kept.read<number>(FITS), last = Number.isInteger(fits) ? Math.min(PLAINEST, Math.max(FINEST, fits!)) : FINEST;
    this.fitting = pick === 'normal' || (pick === 'auto' && navigator.webdriver) ? null : new Fitting(pick === 'low' ? LOW : last, pick === 'low' ? LOW : FINEST);
    this.show(LEVELS[this.fitting?.level ?? 0]!);
  }
  /** Call for every picture. counts: whether it showed the world to someone playing. */
  frame(gap: number, counts: boolean) {
    const { fitting } = this;
    if (this.tells !== null && counts && (this.tells -= gap) <= 0) { this.tells = null; kept.write(TOLD, true); this.say(NO_CHIP); }
    if (!fitting) return;
    if (!counts || gap > 3000 || document.hidden) { fitting.pause(); return; }
    if (!fitting.picture(gap)) return;
    if (this.pick === 'auto') kept.write(FITS, fitting.level);
    this.show(LEVELS[fitting.level]!);
  }
}
