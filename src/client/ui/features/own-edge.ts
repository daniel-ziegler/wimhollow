// The edge of your screen when you are hit: a strip like torn felt, thickest on the side that the blow came from and as deep as the blow was hard. Poison and other things that take a little again and again leave a thin, even one, which stays until they stop. It comes at once and is pulled back out of the picture.
import { clamp } from '../../../rules/numbers';
import { OWN_HIT, tintOf, type OwnHurt } from '../../own-hit';

/** The camera looks along this way over the land, and from so high that what lies up and down the screen is this much shorter (view/view.ts). */
const TURN = 0.733, FLAT = 0.64;
/** Milliseconds: how long it stays whole, how long it takes to go, and how much longer after a hard blow. */
const STAYS = 90, GOES = 300, HARD = 320;
/** What drains you: how strong the strip is, how quickly it comes, and how long after the last time it begins to go. */
const DRAIN = { strong: 0.8, comes: 180, stays: 1150, goes: 500 };
const POINTS = 120;

/** Where on the screen a push to `dir` came from: an angle, 0 to the right and a quarter further down. */
export function sideOf(dir: number): number {
  const x = -Math.sin(dir), z = -Math.cos(dir);
  return Math.atan2((x * Math.sin(TURN) + z * Math.cos(TURN)) * FLAT, x * Math.cos(TURN) - z * Math.sin(TURN));
}

/** The strip between the edge of the screen and a torn line further in. */
export function stripOf(wide: number, high: number, deep: (angle: number) => number): string {
  const round = 2 * (wide + high), inner = Array.from({ length: POINTS }, (_, i) => {
    // Evenly along the edge, or the longer sides would be torn in larger pieces.
    let along = i / POINTS * round, x = 0, y = 0;
    if (along < wide) x = along; else if ((along -= wide) < high) { x = wide; y = along; } else if ((along -= high) < wide) { x = wide - along; y = high; } else y = high - (along - wide);
    // Uneven as if torn by hand, the same each time.
    const torn = 1 + 0.15 * Math.sin(i * 0.9 + 1) + 0.1 * Math.sin(i * 2.3 + 2.4), goes = deep(Math.atan2(y - high / 2, x - wide / 2)) * torn;
    return `${Math.min(wide - goes, Math.max(goes, x)).toFixed(1)} ${Math.min(high - goes, Math.max(goes, y)).toFixed(1)}`;
  });
  return `M-9-9H${wide + 9}V${high + 9}H-9ZM${inner.join('L')}Z`;
}

/** How much larger it has to get until it is all outside. */
const outOf = (deep: number, size: number) => 1 / Math.max(0.3, 1 - 2.6 * deep / size);

/** The red over the whole screen, in milliseconds: it comes softly, stays, and goes, more slowly after a hard blow. */
const TINT = { comes: 50, stays: 90, goes: 320, hard: 450 };
/** One layer in one color, of which only the opacity changes. Blows close together don't add up: the strongest one shows. */
export class OwnTint {
  readonly element = document.createElement('div');
  private hit: { at: number; from: number; strong: number; goes: number } | null = null; private shown = 0;

  constructor() { this.element.id = 'own-tint'; }
  private level(now: number): number {
    if (!this.hit) return 0;
    const { at, from, strong, goes } = this.hit, since = now - at;
    return since < TINT.comes ? from + (strong - from) * since / TINT.comes : strong * (1 - clamp((since - TINT.comes - TINT.stays) / goes)) ** 1.5;
  }
  struck(share: number, now: number) {
    const strong = tintOf(share), from = this.level(now);
    if (strong > from) this.hit = { at: now, from, strong, goes: TINT.goes + TINT.hard * share };
  }
  clear() { this.hit = null; }
  frame(now: number) {
    const much = OWN_HIT.on && OWN_HIT.tint ? Math.round(this.level(now) * 500) / 500 : 0;
    if (this.hit && now - this.hit.at > TINT.comes + TINT.stays + this.hit.goes) this.hit = null;
    if (much === this.shown) return;
    this.shown = much; this.element.style.opacity = String(much); this.element.style.visibility = much ? 'visible' : 'hidden';
  }
}

export class OwnEdge {
  readonly element = document.createElement('div');
  private readonly blow = this.strip('blow'); private readonly drain = this.strip('drain');
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)');
  private hit: { at: number; strong: number; stays: number; goes: number } | null = null;
  private drained = 0; private drainedAt = -1e9; private drawn = '';

  constructor() { this.element.id = 'own-edge'; }

  private strip(name: string) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), paths = ['deep', 'bright'].map(kind => { const p = document.createElementNS(svg.namespaceURI, 'path') as SVGPathElement; p.setAttribute('class', kind); p.setAttribute('fill-rule', 'evenodd'); svg.append(p); return p; });
    svg.setAttribute('class', name); svg.style.opacity = '0'; this.element.append(svg);
    return { svg, paths, shown: -1, out: 1 };
  }
  private cut({ svg, paths }: OwnEdge['blow'], deep: (angle: number) => number) {
    const wide = innerWidth, high = innerHeight;
    svg.setAttribute('viewBox', `0 0 ${wide} ${high}`);
    paths[0]!.setAttribute('d', stripOf(wide, high, deep)); paths[1]!.setAttribute('d', stripOf(wide, high, a => deep(a) * 0.74));
  }

  /** From 1 down to 0: how much of it is still in the picture. */
  private level(now: number): number { return this.hit ? 1 - clamp((now - this.hit.at - this.hit.stays) / this.hit.goes) ** 1.5 : 0; }

  /** Drawn once for each blow. After that only how strong it is changes. */
  struck({ dir, much, again, around }: Pick<OwnHurt, 'dir' | 'much' | 'again' | 'around'>, now: number) {
    const size = Math.min(innerWidth, innerHeight), side = sideOf(dir), most = size * 0.2 * much ** 1.3, all = around ? 0.5 : 0;
    this.cut(this.blow, angle => most * Math.max(all, clamp(Math.cos(angle - side)) ** 3.2));
    this.blow.out = outOf(most, size);
    const peak = 0.6 + 0.35 * much;
    // Soon after another one it goes on from there and takes longer to go, so blow upon blow is one red side and no flicker.
    this.hit = { at: now, strong: again ? Math.max(this.level(now) * (this.hit?.strong ?? 0), 0.75 * peak) : peak, stays: STAYS, goes: (GOES + HARD * much) * (again ? 1.6 : 1) };
  }

  /** Something took a little health without a blow. */
  drips(now: number) {
    const key = `${innerWidth} ${innerHeight}`;
    if (this.drawn !== key) { this.drawn = key; const deep = Math.min(innerWidth, innerHeight) * 0.018; this.cut(this.drain, () => deep); this.drain.out = outOf(deep, Math.min(innerWidth, innerHeight)); }
    this.drainedAt = now;
  }
  clear() { this.hit = null; this.drained = 0; this.drainedAt = -1e9; }

  frame(now: number, elapsedMs: number) {
    const drains = now - this.drainedAt < DRAIN.stays;
    this.drained = drains ? Math.min(1, this.drained + elapsedMs / DRAIN.comes) : Math.max(0, this.drained - elapsedMs / DRAIN.goes);
    this.show(this.blow, OWN_HIT.on ? this.level(now) : 0, this.hit?.strong ?? 0); this.show(this.drain, OWN_HIT.on ? this.drained : 0, DRAIN.strong);
    if (this.hit && now - this.hit.at > this.hit.stays + this.hit.goes) this.hit = null;
  }
  /** much: how far it is in the picture. Only its place and how clearly it shows change, which costs the browser next to nothing. */
  private show(strip: OwnEdge['blow'], much: number, strong: number) {
    if (strip.shown === much) return;
    strip.shown = much; const { style } = strip.svg;
    style.visibility = much ? 'visible' : 'hidden'; style.opacity = (strong * (this.still.matches ? much : Math.min(1, much * 2.2))).toFixed(3);
    style.transform = this.still.matches ? '' : `scale(${(1 + (strip.out - 1) * (1 - much)).toFixed(4)})`;
  }
}
