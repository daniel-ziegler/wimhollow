// The fence puzzles in this browser: each fence as you draw it, ahead of the server, or as someone else does.
// The screen (ui/features/puzzle.ts) moves it, and the drawing (view/features/puzzle.ts) shows it.
import { hogWay, isFinished, lineBetween, nextCorners, pulledBack, raids, readFence, type Board, type Garden, type Raid, type Stride } from '../rules/features/puzzle-board';

import { ALL_GARDENS, gardensOf } from '../rules/features/puzzle-places';
import type { WorldMap } from '../rules/map';

export type Spot = [x: number, y: number];
const far = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---- furrows as smooth curves, in the board's own measure ----
function smooth(through: Spot[]): Spot[] {
  const out: Spot[] = [];
  for (let i = 0; i < through.length - 1; i++) {
    const b = through[i]!, c = through[i + 1]!, a = through[i - 1] ?? b, d = through[i + 2] ?? c;
    const at = (t: number, k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    for (let n = 0; n < 8; n++) out.push([at(n / 8, 0), at(n / 8, 1)]);
  }
  return [...out, through.at(-1)!];
}
const corner = (board: Board, c: number): Spot => [...board.at[c]!];
const CURVES = new WeakMap<Board, Spot[][]>();
function curvesOf(board: Board) {
  let curves = CURVES.get(board);
  if (!curves) CURVES.set(board, curves = board.lines.map(l => smooth([corner(board, l.a), ...l.via.map(([x, y]): Spot => [x, y]), corner(board, l.b)])));
  return curves;
}
/** The furrow from one corner to a neighbor. */
export function furrow(board: Board, from: number, to: number): Spot[] {
  const i = lineBetween(board, from, to), curve = curvesOf(board)[i]!;
  return board.lines[i]!.a === from ? curve : [...curve].reverse();
}
/** The point a share of the way along a curve. */
export function along(curve: Spot[], share: number): Spot {
  let left = curve.reduce((sum, p, i) => sum + (i ? far(p, curve[i - 1]!) : 0), 0) * share;
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1]!, b = curve[i]!, step = far(a, b);
    if (left <= step) return [a[0] + (b[0] - a[0]) * (left / step), a[1] + (b[1] - a[1]) * (left / step)];
    left -= step;
  }
  return curve.at(-1)!;
}
/** The nearest point of a curve: how far off it is, and how far along. */
function nearest(curve: Spot[], p: Spot) {
  let best = Infinity, share = 0, length = 0;
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1]!, b = curve[i]!, step = far(a, b), t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (step * step)));
    const off = far(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    if (off < best - 1e-6) { best = off; share = length + step * t; }
    length += step;
  }
  return { off: best, share: share / length };
}

/** The unfinished end: on its way to a corner, or being pulled back toward the one before. */
export interface Part { to: number; share: number; back: boolean; stuck: boolean }
const GRAB = 74; // how near you must press, in the board's measure
/** How far along a furrow the flag counts as at its corner, so that a hand can cut the corner, and from where letting go still takes it there. */
const ARRIVES = 0.8, LANDS = 0.4;
/** How far the flag stands above the ground on the start post, in tiles. */
const ON_POST = 0.3;
const PULL_MS = 900, HELD_MS = 2500;

/** The hand that shows how to drag, over and over until someone does: it comes, takes the flag, pulls it one stretch, and lets it go back. In milliseconds. */
const SHOW = { rests: 700, comes: 500, takes: 250, drags: 1300, holds: 350, back: 800 };
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/** Whether someone here has drawn a fence. From then on nobody needs to be shown. */
let knows = false;
/** How long mice wait before they run, take for half a bed, and eat. */
export const MICE_MS = { wait: 350, hop: 260, eat: 1100 };
/** From the moment the last seed is gone, the fence is pulled back. */
const eatenAfter = (found: readonly Raid[]) => MICE_MS.wait + Math.max(...found.map(r => r.way.length)) * 2 * MICE_MS.hop + 700;
/** How long the thistlehog takes for half a bed, and stands at the fence that keeps it from its little one. */
export const HOG_MS = { wait: 350, hop: 330, stands: 1500 };
const stoodAfter = (free: number) => HOG_MS.wait + (free * 2 + 1) * HOG_MS.hop + HOG_MS.stands;
/** How long the thistlehogs take to meet once the garden is solved, and to be happy about it. */
export const meetsAfter = (board: Board, fence: readonly number[]) => { const hogs = hogWay(board, fence); return hogs ? 500 + hogs.way.length * 2 * HOG_MS.hop + 1300 : 0; };
/** When the fence is pulled back. */
const backAfter = ({ raids, hog }: { raids: Raid[]; hog: { free: number } | null }) => Math.max(raids.length ? eatenAfter(raids) : 0, hog ? stoodAfter(hog.free) : 0);

export class Fencing {
  /** Not kept, because a page for trying other boards changes it. */
  private get board(): Board { return this.garden.board; }
  constructor(/** Where it lies is up to the land, see layGardens. */ public garden: Garden) { this.fence = [garden.board.start]; }
  fence: number[];
  part: Part | null = null;
  solved = false;
  /** Whether the gardens before it are solved, so that the flag is here. One that stands alone is open wherever it exists. */
  open = false;
  /** Whether it is all the way out of the ground. The drawing says so, because it plays how it comes up. Until then nothing asks for a hand, but whoever takes the flag early may. */
  stands = true;
  /** What a finished fence that doesn't hold leads to. hog: the way that the fence stops the thistlehog on, if it does. pulled: whether the fence went back already. The mice may still be on their way home. */
  raid: { began: number; raids: Raid[]; hog: { way: Stride[]; free: number } | null; pulled: boolean } | null = null;
  private drag: { was: string; at: Spot; moved: boolean } | null = null;
  /** What the hand that shows how to drag does right now: how much of it shows, whether it holds the flag, and how far along the way to the next corner. */
  shown: { to: number; share: number; hand: number; holds: boolean } | null = null;
  private showsFrom = 0;
  private saved = '';
  private savedOn: Board | null = null;
  private heldUntil = 0;

  get drawing() { return this.drag !== null; }
  /** Whether the flag waits for a hand. */
  waits(now: number) { return this.open && this.stands && !this.solved && !this.drag && now > this.heldUntil && (!this.raid || this.raid.pulled); }

  /** Call for every picture while the view is here. `to`: the corner that it shows the way to. */
  show(now: number, to: number | undefined) {
    this.shown = null;
    if (knows || to === undefined || this.fence.length > 1 || this.part || !this.waits(now)) { this.showsFrom = 0; return; }
    this.showsFrom ||= now;
    const { rests, comes, takes, drags, holds, back } = SHOW, t = (now - this.showsFrom) % (rests + comes + takes + drags + holds + back) - rests, pulled = t - comes - takes, home = pulled - drags - holds;
    this.shown = { to, share: ease(pulled / drags) * (1 - ease(home / back)), hand: t < 0 ? 0 : ease(t / comes) * (1 - ease((home - back * 0.7) / (back * 0.3))), holds: t > comes && home < 0 };
  }

  /** What the world says. */
  sync(state: { fence?: unknown; solved?: unknown } | undefined) {
    const text = String(state?.fence ?? ''), solved = state?.solved === true;
    if (this.savedOn !== this.board) { this.forget(); this.savedOn = this.board; }
    if (text === this.saved && solved === this.solved) return;
    this.saved = text; this.solved = solved;
    if (solved) this.drag = null;
    if (this.drag) return;
    const fence = readFence(this.board, text);
    // The fence is saved as it will be once it's pulled back. Until then the mice need the gap they came through.
    if (this.raid && !this.raid.pulled && fence.join() === pulledBack(this.fence).join()) return;
    this.put(fence);
  }
  /** The hand that shows how leads on from the first corner only, so it goes as soon as there is another fence. */
  private put(fence: number[]) { this.fence = fence; this.part = this.shown = null; if (!this.raid?.pulled) this.raid = null; }
  /** Call for every picture. It pulls a wrong fence back by one stretch, once the mice have eaten and the thistlehog has stood at it. */
  tick(now: number) {
    const { raid } = this;
    if (!raid || raid.pulled || this.drag) return;
    const t = (now - raid.began - backAfter(raid)) / PULL_MS;
    if (t >= 1) this.pullBack();
    else if (t > 0) this.part = { to: this.fence.at(-2)!, share: t * t * (3 - 2 * t), back: true, stuck: false };
  }
  private pullBack() { this.raid!.pulled = true; this.fence = pulledBack(this.fence); this.part = null; }
  /** What someone else is drawing. */
  watch(fence: number[], by: number) { this.heldUntil = by ? performance.now() + HELD_MS : 0; if (!this.drag) this.put(fence); }
  startRaid(fence: number[]) { if (!this.drag) { this.fence = fence; this.part = this.shown = null; this.heldUntil = 0; const hog = hogWay(this.board, fence); this.raid = { began: performance.now(), raids: raids(this.board, fence), hog: hog && hog.free < hog.way.length ? hog : null, pulled: false }; } }
  forget() { this.drag = null; this.shown = null; this.part = null; this.raid = null; this.saved = ''; this.solved = false; this.heldUntil = 0; this.fence = [this.board.start]; }

  // ---- your hand ----
  /** Where the flag stands, and how high. null while there is none, as on a finished fence. */
  get flag(): { at: Spot; lift: number } | null {
    const { fence, board } = this, tip = fence.at(-1)!, part = this.part ?? (this.shown?.share ? this.shown : null);
    if (!this.open || this.solved || (tip === board.end && !part)) return null;
    return { at: part ? along(furrow(board, tip, part.to), part.share) : corner(board, tip), lift: fence.length === 1 && !part ? ON_POST : 0 };
  }
  /** What a press here would take hold of: the flag where it stands, or a corner of the fence or next to it. `flagOff`: how far the press is from any part of the flag, and `reach`: how far that may be. */
  under(p: Spot, flagOff: number, reach: number): { flag: true } | { flag: false; corner: number } | null {
    if (this.solved || !this.open || this.drag) return null;
    const flag = this.flag, tip = this.fence.at(-1)!, onFlag = flag && (flagOff < reach || far(flag.at, p) < GRAB);
    // While the fence goes back by itself, you can take the flag wherever it is. While the hand shows how, you can also take it at its post.
    if (this.part?.back && this.raid && !this.raid.pulled) return onFlag ? { flag: true } : null;
    const near = [...this.fence, ...nextCorners(this.board, this.fence)].map(c => ({ c, off: far(corner(this.board, c), p) })).filter(o => o.off < GRAB && !(flag && o.c === tip && !this.shown?.share)).sort((a, b) => a.off - b.off)[0];
    // Between the two it is the flag, so that a near miss doesn't cut the fence.
    if (onFlag && (!near || near.off > Math.min(flagOff, far(flag.at, p)) * 0.7)) return { flag: true };
    return near ? { flag: false, corner: near.c } : null;
  }
  /** Takes hold of what `under` found, and returns where that stands on the board. The hand's moves are measured from there. */
  grab(found: NonNullable<ReturnType<Fencing['under']>>): Spot {
    const { board } = this, was = this.fence.join(), at = found.flag ? this.flag!.at : corner(board, found.corner);
    if (this.part?.back && this.raid && !this.raid.pulled) {
      this.pullBack();
      this.drag = { was: this.fence.join(), at, moved: false };
      return at;
    }
    if (!this.raid?.pulled) this.raid = null;
    // Whoever takes the flag while the hand shows how goes on from where it is.
    this.part = found.flag && this.shown?.share ? { to: this.shown.to, share: this.shown.share, back: false, stuck: false } : null;
    this.shown = null;
    this.drag = { was, at, moved: false };
    if (!found.flag) {
      const i = this.fence.indexOf(found.corner);
      this.fence = i < 0 ? [...this.fence, found.corner] : this.fence.slice(0, i + 1);
    }
    return at;
  }
  move(p: Spot) {
    const { drag } = this;
    if (!drag || (!drag.moved && far(p, drag.at) < 9)) return;
    drag.moved = knows = true;
    // Small steps, so a quick hand can't jump over a corner.
    const from = drag.at, steps = Math.ceil(far(from, p) / 14);
    for (let i = 1; i <= steps; i++) this.pull([from[0] + (p[0] - from[0]) * i / steps, from[1] + (p[1] - from[1]) * i / steps]);
    drag.at = p;
  }
  /** Returns true if the fence should be sent: it changed, or it is finished and still wrong. */
  drop(): boolean {
    const { drag, part } = this;
    if (!drag) return false;
    if (drag.moved && part && !part.back && !part.stuck && part.share > LANDS) this.fence = [...this.fence, part.to];
    this.part = null; this.drag = null;
    return this.fence.join() !== drag.was || isFinished(this.board, this.fence);
  }
  private pull(p: Spot) {
    for (let turns = 0; turns < 4; turns++) {
      const tip = this.fence.at(-1)!, before = this.fence.at(-2), legal = nextCorners(this.board, this.fence);
      let best: { to: number; off: number; share: number } | null = null;
      for (const l of this.board.lines) {
        const to = l.a === tip ? l.b : l.b === tip ? l.a : -1;
        if (to < 0 || (tip === this.board.end && to !== before)) continue;
        const n = nearest(furrow(this.board, tip, to), p);
        if (!best || n.off < best.off - 0.5 || (n.off < best.off + 0.5 && n.share > best.share)) best = { to, ...n };
      }
      this.part = null;
      if (!best || best.share < 0.02) return;
      const { to, share } = best;
      if (to === before) {
        if (share > 0.55) { this.fence = this.fence.slice(0, -1); continue; }
        this.part = { to, share, back: true, stuck: false };
      } else if (!legal.includes(to)) this.part = { to, share: Math.min(share, 0.8), back: false, stuck: true }; // it would touch itself
      else if (share > ARRIVES) { this.fence = [...this.fence, to]; continue; }
      else this.part = { to, share, back: false, stuck: false };
      return;
    }
  }
}
/** One for each garden, in the order they are solved, and then those that stand alone and that only some worlds have. */
export const FENCINGS = ALL_GARDENS.map(garden => new Fencing(garden));
/** Puts them where this land has them. Called as soon as the land is known, before anything draws them. */
export function layGardens(map: WorldMap) { gardensOf(map, true).forEach((garden, i) => { FENCINGS[i]!.garden = garden; }); }
