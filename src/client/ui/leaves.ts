// Leaves for screens: ones that fly through the air, and drawn ones to put behind a card or around a corner.
// They have the pointed shape and the colors of the bits that fly off a beaten imp, with an ink line.
const INK = '#1d1830';
/** Each color with the darker half of its leaf. */
export const LEAF = {
  rose: ['#e27fa6', '#c25e88'], blush: ['#eda0bd', '#d57ea0'], berry: ['#c94f86', '#a5386c'], violet: ['#8b78d8', '#6c59bb'], cream: ['#fff3c0', '#ecd48e'],
  grass: ['#a3c763', '#7ba346'], lime: ['#cfe07c', '#a9c254'], mint: ['#8fd8c4', '#5fb3a0'], iris: ['#7a77e0', '#5c58c4'], lilac: ['#a5a4f2', '#8583de'],
} as const;
type Color = readonly [light: string, dark: string];
const PETALS: readonly Color[] = [LEAF.rose, LEAF.blush, LEAF.berry, LEAF.violet, LEAF.cream], GREENS: readonly Color[] = [LEAF.grass, LEAF.lime, LEAF.mint];

/** One leaf as SVG, 42 long at size 1, with its foot at x, y. It points up, and turn is in degrees. */
export function leaf(x: number, y: number, turn: number, size: number, [light, dark]: Color): string {
  const whole = 'M0 0C-15-12-13-28 0-42 13-28 15-12 0 0Z';
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"><path d="${whole}" fill="${light}"/><path d="M0 0C15-12 13-28 0-42Z" fill="${dark}"/><path d="${whole}" fill="none" stroke="${INK}" stroke-width="${3 / size}" stroke-linejoin="round"/></g>`;
}
/** The points of a star around 100, 100. */
export const star = (tips: number, far: number, near: number) => Array.from({ length: tips * 2 }, (_, i) => {
  const a = (Math.PI * i) / tips, r = i % 2 ? near : far;
  return `${(100 + Math.sin(a) * r).toFixed(1)},${(100 - Math.cos(a) * r).toFixed(1)}`;
}).join(' ');

interface Bit { x: number; y: number; vx: number; vy: number; size: number; color: Color; turn: number; spin: number; flip: number; flips: number; age: number; life: number; front: boolean; fall: number; unit: number }
export interface Burst {
  count: number;
  /** How fast they fly, and what a pixel of them is on this screen. */
  speed: number; unit: number;
  size?: number; seconds?: number;
  /** How far from the middle they start. */
  from?: number;
  /** How many of them, from 0 to 1, fly in front of the card and not behind it. */
  front?: number;
  /** How fast they rise first, and how fast they fall. */
  lift?: number; fall?: number;
}
const WHOLE = new Path2D('M0 24C-15 12-13-6 0-20 13-6 15 12 0 24Z'), HALF = new Path2D('M0 24C15 12 13-6 0-20Z');

/** Two see-through layers, for leaves behind something and in front of it. They take no room and no taps. */
export class Leaves {
  readonly behind = document.createElement('canvas');
  readonly front = document.createElement('canvas');
  private bits: Bit[] = [];
  private blank = true;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor() {
    for (const layer of [this.behind, this.front]) layer.className = 'leaves-layer';
  }
  burst(x: number, y: number, { count, speed, unit, size = 1, seconds = 2.6, from = 0, front = 1, lift = 120, fall = 290 }: Burst) {
    if (this.calm.matches) return;
    for (let i = 0; i < count; i++) {
      const way = Math.random() * Math.PI * 2, v = speed * unit * (0.35 + Math.random() * 0.8), colors = Math.random() < 0.3 ? GREENS : PETALS;
      this.bits.push({
        x: x + Math.sin(way) * from * unit, y: y - Math.cos(way) * from * unit * 1.25, vx: Math.sin(way) * v, vy: -Math.cos(way) * v - lift * unit,
        size: unit * size * (0.55 + Math.random() * 0.75), color: colors[Math.floor(Math.random() * colors.length)]!, turn: Math.random() * 6.3, spin: Math.random() * 14 - 7,
        flip: Math.random() * 6.3, flips: 3 + Math.random() * 5, age: 0, life: seconds * (0.6 + Math.random() * 0.7), front: Math.random() < front, fall: fall * unit, unit,
      });
    }
  }
  clear() { this.bits = []; }
  /** Call it for every picture. It does nothing while there are no leaves. */
  frame(seconds: number) {
    if (!this.bits.length && this.blank) return;
    this.bits = this.bits.filter(b => (b.age += seconds) < b.life);
    const drag = Math.exp(-seconds * 2.3), sharp = Math.min(2, devicePixelRatio || 1);
    for (const b of this.bits) {
      b.vx = b.vx * drag + Math.sin(b.flip + b.age * 2.4) * 60 * b.unit * seconds; b.vy = b.vy * drag + b.fall * seconds;
      b.x += b.vx * seconds; b.y += b.vy * seconds; b.turn += b.spin * seconds * Math.exp(-b.age * 0.6); b.flip += b.flips * seconds;
    }
    for (const layer of [this.behind, this.front]) {
      const wide = Math.round(innerWidth * sharp), tall = Math.round(innerHeight * sharp);
      if (layer.width !== wide || layer.height !== tall) { layer.width = wide; layer.height = tall; }
      const c = layer.getContext('2d')!;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, wide, tall);
      c.lineJoin = 'round'; c.lineWidth = 2.6; c.strokeStyle = INK;
      for (const b of this.bits) {
        if (b.front !== (layer === this.front)) continue;
        const size = b.size * sharp * Math.min(1, (b.life - b.age) * 3.5, 0.25 + b.age * 14), cos = Math.cos(b.turn), sin = Math.sin(b.turn), thin = size * (0.35 + 0.65 * Math.abs(Math.cos(b.flip)));
        c.setTransform(cos * thin, sin * thin, -sin * size, cos * size, b.x * sharp, b.y * sharp);
        c.fillStyle = b.color[0]; c.fill(WHOLE); c.fillStyle = b.color[1]; c.fill(HALF); c.stroke(WHOLE);
      }
    }
    this.blank = !this.bits.length;
  }
}
