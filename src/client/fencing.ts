// The fence puzzle in this browser: the fence as you draw it, ahead of the server, or as someone else does.
// The screen (ui/features/puzzle.ts) moves it, and the drawing (view/features/puzzle.ts) shows it.
import { isFinished, lineBetween, nextCorners, raids, readFence, THICKET as BOARD, type Raid } from '../rules/features/puzzle-board';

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
const corner = (c: number): Spot => [...BOARD.at[c]!];
const CURVES = BOARD.lines.map(l => smooth([corner(l.a), ...l.via.map(([x, y]): Spot => [x, y]), corner(l.b)]));
/** The furrow from one corner to a neighbor. */
export function furrow(from: number, to: number): Spot[] {
  const i = lineBetween(BOARD, from, to), curve = CURVES[i]!;
  return BOARD.lines[i]!.a === from ? curve : [...curve].reverse();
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

class Fencing {
  fence: number[] = [BOARD.start];
  part: Part | null = null;
  solved = false;
  /** Whether you are close enough for the closer view. */
  near = false;
  raid: { began: number; raids: Raid[] } | null = null;
  private drag: { was: string; at: Spot; moved: boolean } | null = null;
  private saved = '';

  get drawing() { return this.drag !== null; }

  /** What the world says. */
  sync(state: { fence?: unknown; solved?: unknown } | undefined) {
    const text = String(state?.fence ?? ''), solved = state?.solved === true;
    if (text === this.saved && solved === this.solved) return;
    this.saved = text; this.solved = solved;
    if (solved) this.drag = null;
    if (!this.drag) { this.fence = readFence(BOARD, text); this.part = null; this.raid = null; }
  }
  /** What someone else is drawing. */
  watch(fence: number[]) { if (!this.drag) { this.fence = fence; this.part = null; this.raid = null; } }
  startRaid(fence: number[]) { if (!this.drag) { this.fence = fence; this.part = null; this.raid = { began: performance.now(), raids: raids(BOARD, fence) }; } }
  forget() { this.drag = null; this.part = null; this.raid = null; this.saved = ''; this.solved = false; this.fence = [BOARD.start]; }

  // ---- your hand ----
  /** Takes hold of the end, of a corner to cut back to, or of the next corner. Returns false if nothing is there. */
  grab(p: Spot): boolean {
    if (this.solved || this.drag) return false;
    const closest = (corners: number[]) => corners.map(c => ({ c, off: far(corner(c), p) })).filter(o => o.off < GRAB).sort((a, b) => a.off - b.off)[0];
    const on = closest(this.fence), next = closest(nextCorners(BOARD, this.fence)), was = this.fence.join();
    if (!on && !next) return false;
    this.raid = null;
    this.drag = { was, at: p, moved: false };
    if (next && (!on || next.off < on.off)) this.fence = [...this.fence, next.c];
    else if (on!.c !== this.fence.at(-1)) this.fence = this.fence.slice(0, this.fence.indexOf(on!.c) + 1);
    return true;
  }
  move(p: Spot) {
    const { drag } = this;
    if (!drag || (!drag.moved && far(p, drag.at) < 9)) return;
    drag.moved = true;
    // Small steps, so a quick hand can't jump over a corner.
    const from = drag.at, steps = Math.ceil(far(from, p) / 14);
    for (let i = 1; i <= steps; i++) this.pull([from[0] + (p[0] - from[0]) * i / steps, from[1] + (p[1] - from[1]) * i / steps]);
    drag.at = p;
  }
  /** Returns true if the fence should be sent: it changed, or it is finished and still wrong. */
  drop(): boolean {
    const { drag, part } = this;
    if (!drag) return false;
    if (part && !part.back && !part.stuck && part.share > 0.5) this.fence = [...this.fence, part.to];
    this.part = null; this.drag = null;
    return this.fence.join() !== drag.was || isFinished(BOARD, this.fence);
  }
  private pull(p: Spot) {
    for (let turns = 0; turns < 4; turns++) {
      const tip = this.fence.at(-1)!, before = this.fence.at(-2), legal = nextCorners(BOARD, this.fence);
      let best: { to: number; off: number; share: number } | null = null;
      for (const l of BOARD.lines) {
        const to = l.a === tip ? l.b : l.b === tip ? l.a : -1;
        if (to < 0 || (tip === BOARD.end && to !== before)) continue;
        const n = nearest(furrow(tip, to), p);
        if (!best || n.off < best.off - 0.5 || (n.off < best.off + 0.5 && n.share > best.share)) best = { to, ...n };
      }
      this.part = null;
      if (!best || best.share < 0.02) return;
      const { to, share } = best;
      if (to === before) {
        if (share > 0.55) { this.fence = this.fence.slice(0, -1); continue; }
        this.part = { to, share, back: true, stuck: false };
      } else if (!legal.includes(to)) this.part = { to, share: Math.min(share, 0.45), back: false, stuck: true }; // it would touch itself
      else if (share > 0.9) { this.fence = [...this.fence, to]; continue; }
      else this.part = { to, share, back: false, stuck: false };
      return;
    }
  }
}
/** There is one garden, so there is one of these. */
export const fencing = new Fencing();
