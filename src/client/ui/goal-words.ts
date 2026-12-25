// The first time you have read the ruin's tablet, its three lines lift off the stone, stay in the air while the view moves out,
// and fly one after another into the list of goals. They are the same letters as on the stone, and start exactly where those are.
import { fromRuin, TABLET, type Spot } from '../../rules/features/ruin';
import { outlines } from '../view/ruin/letters';
import { FRONT, WORDS } from '../view/ruin/ruin';
import type { App } from './features/screen';
import { clamp } from './recipe-card';
import { star } from './leaves';

/** Seconds: how long the words hang in the air, how long after each other they set off, and how long each one flies. */
const HANGS = 0.5, APART = 0.2, FLIES = 0.62;
/** Seconds between two sparks behind a line, and how long a spark lasts. */
const SPARK_EVERY = 0.045, SPARK_LASTS = 0.5;

/** Where a line of text is on the screen: which way one unit of its letters goes to the right and up, and where it begins. The same order as in an SVG matrix. */
type Place = readonly [rightX: number, rightY: number, upX: number, upY: number, x: number, y: number];
const LINES = TABLET.map(outlines);

/** Where the lines on the tablet are on the screen right now. */
export function onTablet(app: App, ruin: Spot): Place[] {
  const { size, first, apart, out } = WORDS, cos = Math.cos(FRONT.lean), sin = Math.sin(FRONT.lean);
  const at = (x: number, up: number) => { const { x: wx, z: wz } = fromRuin(ruin, x, FRONT.z + up * sin + out * cos); return app.onScreen({ x: wx, y: FRONT.y + up * cos - out * sin, z: wz }); };
  return LINES.map(({ wide }, i) => {
    const left = -wide / 2000 * size, up = first - i * apart, from = at(left, up), right = at(left + size, up), top = at(left, up + size);
    return [(right.x - from.x) / 1000, (right.y - from.y) / 1000, (top.x - from.x) / 1000, (top.y - from.y) / 1000, from.x, from.y];
  });
}
/** Where a line has to be to cover this text on the screen. */
function onText(text: Element, wide: number): Place {
  const range = document.createRange();
  range.selectNodeContents(text);
  const box = range.getBoundingClientRect(), size = box.width / wide;
  return [size, 0, 0, -size, box.left, box.bottom - box.height * 0.26];
}

const make = (name: string, into: Element, attributes: Record<string, string>) => {
  const made = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value);
  into.append(made);
  return made;
};
interface Spark { element: Element; x: number; y: number; fall: number; size: number; turn: number; age: number }

export class GoalWords {
  readonly element = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private from: readonly Place[] = [];
  private lines: Element[] = [];
  private sparks: Spark[] = [];
  private age = 0;
  private nextSpark = 0;

  constructor() { this.element.id = 'goal-words'; this.element.setAttribute('aria-hidden', 'true'); this.stop(); }
  get flying() { return this.from.length > 0; }

  start(from: readonly Place[]) {
    this.stop();
    this.from = from; this.age = this.nextSpark = 0;
    this.element.removeAttribute('hidden');
    this.lines = LINES.map(({ glyphs }, i) => {
      const line = make('g', this.element, {});
      glyphs.forEach(({ x, path }, k) => {
        const hop = make('g', make('g', line, { transform: `translate(${x} 0)` }), { class: 'hop', style: `--after: ${i * 70 + k * 14}ms` });
        make('path', hop, { class: 'low', d: path, transform: 'translate(0 -42)' });
        make('path', hop, { class: 'top', d: path });
      });
      return line;
    });
  }
  /** Takes everything away at once. */
  stop() {
    this.from = []; this.lines = []; this.sparks = [];
    this.element.replaceChildren();
    this.element.setAttribute('hidden', '');
  }

  /** texts: what each line flies to. Returns how many have landed, and is done once all of them have. */
  frame(seconds: number, texts: readonly Element[]): number {
    this.age += seconds;
    const spark = this.age >= this.nextSpark;
    if (spark) this.nextSpark = this.age + SPARK_EVERY;
    let landed = 0;
    this.lines.forEach((line, i) => {
      const { wide } = LINES[i]!, from = this.from[i]!, p = clamp((this.age - HANGS - i * APART) / FLIES);
      if (p >= 1) { landed++; line.setAttribute('visibility', 'hidden'); return; }
      const to = onText(texts[i]!, wide), e = p * p * (3 - 2 * p), rise = 1 - (1 - clamp(this.age / 0.4)) ** 3;
      // It grows a little as it comes off the stone, and turns to face you on its way.
      const grow = 1 + 0.12 * rise * (1 - e), [a, b, c, d, x, y] = from.map((n, k) => n + (to[k]! - n) * e) as unknown as Place;
      const half = wide / 2 * (grow - 1), em = Math.hypot(c, d) * 1000, lift = em * 0.3 * rise * (1 - e) + Math.sin(e * Math.PI) * Math.min(90, innerHeight * 0.1);
      const place: Place = [a * grow, b * grow, c * grow, d * grow, x - a * half, y - b * half - lift];
      line.setAttribute('transform', `matrix(${place.map(n => n.toFixed(4)).join(' ')})`);
      if (!spark || p <= 0 || p > 0.92) return;
      const along = Math.random() * wide;
      this.sparks.push({ element: make('polygon', this.element, { points: star(4, 100, 34) }), x: place[4] + place[0] * along, y: place[5] + place[1] * along - em * 0.25, fall: 20 + Math.random() * 40, size: 0.05 + Math.random() * 0.06, turn: Math.random() * 90, age: 0 });
    });
    this.sparks = this.sparks.filter(s => {
      s.age += seconds;
      const left = 1 - s.age / SPARK_LASTS;
      if (left <= 0) { s.element.remove(); return false; }
      s.element.setAttribute('transform', `translate(${s.x.toFixed(1)} ${(s.y + s.fall * s.age).toFixed(1)}) rotate(${s.turn}) scale(${(s.size * Math.min(1, left * 1.6)).toFixed(4)}) translate(-100 -100)`);
      return true;
    });
    if (landed === this.lines.length) this.stop();
    return landed;
  }
}
