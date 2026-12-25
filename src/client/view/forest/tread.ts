// How whoever walks here bends the plants: people, animals and enemies alike. Plants part around a body, lie flat under it,
// and spring back once it has passed. It is one small map of the ground around the picture, which every plant reads once,
// so it costs the same however many walk about. Only for looks.
import * as THREE from 'three';
import type { Walker } from '../land';

const DOTS = 5; // points along each tile
const TILES = 64; // the map repeats after this many tiles, which is more than any picture shows
const SIDE = DOTS * TILES;
const FAR = TILES / 2 - 2; // whoever is further from the middle of the picture leaves no mark
/** How far around a body plants feel it, in tiles, and how much further for each tile that it is wide. */
const REACH = 0.34, MORE = 0.3;
const LEAN = 0.95; // how far plants beside a body lean, as a share of their height
/** How plants give way, and how they come back: how stiff, and how soon they stop swinging. */
const GIVE = { stiff: 420, slows: 36 }, RISE = { stiff: 62, slows: 7.5 };
const PRESSED = 26, UNPRESSED = 3.2; // how fast they lie down under a body, and get up again
/** Within this far of a person nothing hides their face. */
const FACE = { all: 0.7, none: 1.2 };
/** One unit of lean in the numbers of the map, which go from 0 to 255 with 128 for none. */
export const LEAN_UNIT = 90;

const clamp = (v: number) => Math.max(0, Math.min(1, v)), smooth = (t: number) => { const c = clamp(t); return c * c * (3 - 2 * c); };
const wrap = (i: number) => ((i % SIDE) + SIDE) % SIDE;

interface Dot { toX: number; toZ: number; toFlat: number; x: number; z: number; speedX: number; speedZ: number; flat: number; clear: number }

export class Tread {
  /** Red and green: which way plants lean. Blue: how flat they lie. Alpha: how close a person is. */
  readonly map: THREE.DataTexture;
  readonly across = 1 / TILES;
  private readonly data = new Uint8Array(SIDE * SIDE * 4);
  /** Only the points that aren't at rest. */
  private readonly dots = new Map<number, Dot>();

  constructor() {
    for (let i = 0; i < this.data.length; i += 4) this.data[i] = this.data[i + 1] = 128;
    this.map = new THREE.DataTexture(this.data, SIDE, SIDE);
    this.map.wrapS = this.map.wrapT = THREE.RepeatWrapping;
    this.map.minFilter = this.map.magFilter = THREE.LinearFilter;
    this.map.needsUpdate = true;
  }

  frame(focus: { x: number; z: number }, walkers: readonly Walker[], elapsed: number) {
    for (const dot of this.dots.values()) dot.toX = dot.toZ = dot.toFlat = dot.clear = 0;
    for (const w of walkers) if (Math.abs(w.x - focus.x) < FAR && Math.abs(w.z - focus.z) < FAR) this.step(w);
    if (!this.dots.size) return;
    const seconds = Math.min(elapsed, 0.1), rows = new Set<number>();
    for (const [at, dot] of this.dots) {
      const touched = dot.toX !== 0 || dot.toZ !== 0, { stiff, slows } = touched ? GIVE : RISE;
      // In short steps, so that a slow picture can't make them swing wildly.
      for (let left = seconds; left > 0; left -= 0.016) {
        const t = Math.min(left, 0.016);
        dot.speedX += ((dot.toX - dot.x) * stiff - dot.speedX * slows) * t; dot.speedZ += ((dot.toZ - dot.z) * stiff - dot.speedZ * slows) * t;
        dot.x += dot.speedX * t; dot.z += dot.speedZ * t;
      }
      dot.flat += (dot.toFlat - dot.flat) * (1 - Math.exp(-seconds * (dot.toFlat > dot.flat ? PRESSED : UNPRESSED)));
      const still = !touched && !dot.clear && dot.flat < 0.01 && Math.abs(dot.x) + Math.abs(dot.z) < 0.01 && Math.abs(dot.speedX) + Math.abs(dot.speedZ) < 0.05, i = at * 4;
      if (still) { this.dots.delete(at); dot.x = dot.z = dot.flat = 0; }
      const lean = (v: number) => Math.max(0, Math.min(255, Math.round(128 + v * LEAN_UNIT)));
      this.data[i] = lean(dot.x); this.data[i + 1] = lean(dot.z); this.data[i + 2] = dot.flat * 255; this.data[i + 3] = dot.clear * 255;
      rows.add(Math.floor(at / SIDE));
    }
    for (const row of rows) this.map.addUpdateRange(row * SIDE * 4, SIDE * 4);
    this.map.needsUpdate = true;
  }

  /** One body presses on the points around it. */
  private step({ x, z, r, person }: Walker) {
    const reach = REACH + MORE * r, far = person ? Math.max(r + reach, FACE.none) : r + reach;
    for (let j = Math.floor((z - far) * DOTS); j <= (z + far) * DOTS; j++) for (let i = Math.floor((x - far) * DOTS); i <= (x + far) * DOTS; i++) {
      const dx = (i + 0.5) / DOTS - x, dz = (j + 0.5) / DOTS - z, away = Math.hypot(dx, dz);
      if (away >= far) continue;
      const at = wrap(j) * SIDE + wrap(i);
      let dot = this.dots.get(at);
      if (!dot) this.dots.set(at, dot = { toX: 0, toZ: 0, toFlat: 0, x: 0, z: 0, speedX: 0, speedZ: 0, flat: 0, clear: 0 });
      // Straight away from the middle of the body, most at its edge.
      const lean = LEAN * smooth((r + reach - away) / reach) / Math.max(away, r * 0.4);
      dot.toX += dx * lean; dot.toZ += dz * lean;
      dot.toFlat = Math.max(dot.toFlat, smooth((r + 0.04 - away) / 0.28));
      if (person) dot.clear = Math.max(dot.clear, 1 - smooth((away - FACE.all) / (FACE.none - FACE.all)));
    }
  }

  dispose() { this.map.dispose(); }
}
