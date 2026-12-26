// Now and then a breeze goes over the mountain, from left to right. Trees, flowers, falling snow and Kitelets all feel the same one.
const LATE = 0.07; // seconds later for each tile to the right
/** How hard it blows, `x` seconds after it came to a place. The same formula is in the shader. */
const blows = (x: number) => { if (x <= 0) return 0; const t = Math.min(1, x / 1.1); return t * t * (3 - 2 * t) * Math.exp(-Math.max(0, x - 2.6) * 0.8) * (0.74 + 0.26 * Math.cos((x - 1.1) * 3.4)); };
/** uWind: the time, when the last breeze began, where, and whether there is any. */
export const BREEZE_GLSL = /* glsl */`uniform vec4 uWind;
float blows(float x) { return x <= 0. ? 0. : smoothstep(0., 1.1, x)*exp(-max(0., x - 2.6)*.8)*(.74 + .26*cos((x - 1.1)*3.4)); }
float breezeAt(float u) { return uWind.w*blows(uWind.x - uWind.y - (u - uWind.z)*${LATE}); }`;

export class Breeze {
  /** For uWind. */
  readonly wind = { x: 0, y: -99, z: 0, w: 1 };
  private next = 3.5;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  get still() { return this.calm.matches; }
  /** from: the left edge of the picture, where the next one comes in. */
  frame(seconds: number, from: number) {
    const { wind } = this;
    wind.x += seconds; wind.w = this.still ? 0 : 1;
    if (wind.x > this.next) { wind.y = wind.x; wind.z = from; this.next = wind.x + 9 + Math.random() * 8; }
  }
  at(u: number) { const { x, y, z, w } = this.wind; return w * blows(x - y - (u - z) * LATE); }
}
