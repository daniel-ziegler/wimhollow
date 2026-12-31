// How whoever walks here bends the plants: people, animals and enemies alike. Stems bend aside around a body, a little lower under it,
// and come back slowly once it has passed. Becca asked for little movement, because a lot of it shows that plants are flat drawings. It is one small map of the ground around the picture, which every plant reads once,
// so it costs the same however many walk about. Only for looks.
import * as THREE from 'three';
import { CHUNK } from '../../../rules/forest';
import type { Walker } from '../land';
import { Kindle } from './kindle';
import { ease as smooth } from '../../../rules/numbers';

const DOTS = 5; // points along each tile
const TILES = 64; // the map repeats after this many tiles, which is more than any picture shows
const SIDE = DOTS * TILES;
const FAR = TILES / 2 - 2; // whoever is further from the middle of the picture leaves no mark
/** How far around a body plants feel it, in tiles, and how much further for each tile that it is wide. */
const REACH = 0.24, MORE = 0.3;
const BEND = 0.85; // how far the stems beside a body bend, in radians from their foot to their tip
/** How plants give way, and how they come back: how stiff, and how soon they stop swinging. */
const GIVE = { stiff: 260, slows: 31 }, RISE = { stiff: 34, slows: 9.5 };
const FASTEST = 17; // the hardest that gusts can push them, which bends them somewhat further than a body does
const HOLDS = 0.24; // how long a gust keeps them pressed low, in seconds, until that has mostly passed
const PRESSED = 16, UNPRESSED = 3; // how fast they go down under a body, and get up again
/** From this speed on, in tiles a second, a body brushes past what is behind it, and no longer pushes it back. */
const BRUSHES = 1.5;
const SAME = 1.2; // someone who was within this many tiles a picture ago is the same one
/** Within this far of a person nothing hides their face. For other creatures it is only what grows right where they stand. */
const FACE = { all: 0.7, none: 1.2 };
/** One unit of bend in the numbers of the map, which go from 0 to 255 with 128 for none. */
export const BEND_UNIT = 90;

const SQUARES = TILES / CHUNK, square = (cx: number, cz: number) => ((cz % SQUARES) + SQUARES) % SQUARES * SQUARES + ((cx % SQUARES) + SQUARES) % SQUARES;
const wrap = (i: number) => ((i % SIDE) + SIDE) % SIDE;
/** For each point along the map, the rows of squares a tile before and a tile after it. A wide plant feels what is up to a tile beside it. */
const BEFORE = Uint8Array.from({ length: SIDE }, (_, i) => square(Math.floor((i / DOTS - 1) / CHUNK), 0)), AFTER = Uint8Array.from({ length: SIDE }, (_, i) => square(Math.floor((i / DOTS + 1) / CHUNK), 0));
const toByte = (v: number) => Math.max(0, Math.min(255, Math.round(128 + v * BEND_UNIT)));

interface Dot { toX: number; toZ: number; toFlat: number; x: number; z: number; speedX: number; speedZ: number; flat: number; clear: number; /** How low a gust presses it just now, from 0 to 1. */ press: number; /** For how many more seconds something heavy keeps it down, and which way it lies. */ held: number; heldX: number; heldZ: number }

export class Tread {
  /** Red and green: which way stems bend, and how far. Blue: how low they are pressed. Alpha: how close a body is. */
  readonly map: THREE.DataTexture;
  /** The same points once more, which the graphics chip never gets as a map of their own: `send` copies from it. */
  private readonly source: THREE.DataTexture;
  /** What changed since they were last sent, in points: from the first to after the last, across and down. */
  private readonly changed = new THREE.Box2();
  readonly across = 1 / TILES;
  /** What elements do to the same plants. */
  readonly kindle = new Kindle();
  private readonly data = new Uint8Array(SIDE * SIDE * 4);
  /** Only the points that aren't at rest. */
  private readonly dots = new Map<number, Dot>();
  /** Whether the graphics chip has the whole map. Until then, sending only some rows would leave the rest at 0, which bends every plant there far over. */
  private sent = false;
  private before: readonly Walker[] = [];
  private focus = { x: 0, z: 0 };
  /** The squares of 8 tiles with plants that aren't at rest, numbered as in `moves`. */
  private readonly moving = new Uint8Array(SQUARES * SQUARES);

  constructor() {
    for (let i = 0; i < this.data.length; i += 4) this.data[i] = this.data[i + 1] = 128;
    this.map = new THREE.DataTexture(this.data, SIDE, SIDE);
    this.map.wrapS = this.map.wrapT = THREE.RepeatWrapping;
    this.map.minFilter = this.map.magFilter = THREE.LinearFilter;
    this.map.onUpdate = () => { this.sent = true; };
    this.map.needsUpdate = true;
    this.source = new THREE.DataTexture(this.data, SIDE, SIDE);
  }

  /** The graphics chip lost the map, so it needs the whole of it once more. */
  renew() { this.sent = false; this.map.needsUpdate = true; this.kindle.renew(); }

  /** Sends what changed, in one piece. Call before each picture. Three.js by itself would send every row alone, about forty of them. */
  send(renderer: THREE.WebGLRenderer) {
    this.kindle.send(renderer);
    if (this.changed.isEmpty()) return;
    // Until the chip has the whole map, that goes first, with everything in it.
    if (this.sent) renderer.copyTextureToTexture(this.source, this.map, this.changed, this.changed.min);
    this.changed.makeEmpty();
  }

  frame(focus: { x: number; z: number }, walkers: readonly Walker[], elapsed: number) {
    this.focus = focus; this.kindle.frame(elapsed);
    for (const dot of this.dots.values()) { dot.toX = dot.heldX; dot.toZ = dot.heldZ; dot.toFlat = dot.held > 0 ? 1 : 0; dot.clear = 0; if (dot.held > 0 && (dot.held -= elapsed) <= 0) dot.heldX = dot.heldZ = 0; }
    for (const w of walkers) if (Math.abs(w.x - focus.x) < FAR && Math.abs(w.z - focus.z) < FAR) this.step(w, elapsed);
    this.before = walkers.map(w => ({ ...w }));
    this.moving.fill(0);
    if (!this.dots.size) return;
    const seconds = Math.min(elapsed, 0.1), { min, max } = this.changed, { data, moving } = this;
    // The same for all of them, of which there are thousands in a fight.
    const down = 1 - Math.exp(-seconds * PRESSED), rise = 1 - Math.exp(-seconds * UNPRESSED), lets = Math.exp(-seconds / HOLDS);
    let first = min.x, top = min.y, right = max.x, low = max.y;
    for (const [at, dot] of this.dots) {
      const touched = dot.toX !== 0 || dot.toZ !== 0, { stiff, slows } = touched ? GIVE : RISE;
      // In short steps, so that a slow picture can't make them swing wildly.
      for (let left = seconds; left > 0; left -= 0.016) {
        const t = Math.min(left, 0.016);
        dot.speedX += ((dot.toX - dot.x) * stiff - dot.speedX * slows) * t; dot.speedZ += ((dot.toZ - dot.z) * stiff - dot.speedZ * slows) * t;
        dot.x += dot.speedX * t; dot.z += dot.speedZ * t;
      }
      const toFlat = Math.max(dot.toFlat, dot.press);
      dot.flat += (toFlat - dot.flat) * (toFlat > dot.flat ? down : rise);
      dot.press *= lets;
      const still = !touched && !dot.clear && dot.flat < 0.01 && Math.abs(dot.x) + Math.abs(dot.z) < 0.01 && Math.abs(dot.speedX) + Math.abs(dot.speedZ) < 0.05, i = at * 4;
      if (still) { this.dots.delete(at); dot.x = dot.z = dot.flat = dot.press = 0; }
      data[i] = toByte(dot.x); data[i + 1] = toByte(dot.z); data[i + 2] = dot.flat * 255; data[i + 3] = dot.clear * 255;
      const column = at % SIDE, row = Math.floor(at / SIDE);
      if (column < first) first = column; if (column >= right) right = column + 1; if (row < top) top = row; if (row >= low) low = row + 1;
      const x0 = BEFORE[column]!, x1 = AFTER[column]!, z0 = BEFORE[row]! * SQUARES, z1 = AFTER[row]! * SQUARES;
      moving[z0 + x0] = moving[z0 + x1] = moving[z1 + x0] = moving[z1 + x1] = 1;
    }
    min.set(first, top); max.set(right, low);
  }

  /** A gust, such as the wind of a blade, gives the plants around a place a push, which flattens them for a moment, and they swing back by themselves.
   * push: how fast it bends what stands here, from the place and how far that is. Null leaves it alone. */
  gust(x: number, z: number, reach: number, push: (dx: number, dz: number, away: number) => readonly [number, number] | null) {
    if (Math.abs(x - this.focus.x) > FAR || Math.abs(z - this.focus.z) > FAR) return;
    for (let j = Math.floor((z - reach) * DOTS); j <= (z + reach) * DOTS; j++) for (let i = Math.floor((x - reach) * DOTS); i <= (x + reach) * DOTS; i++) {
      const dx = (i + 0.5) / DOTS - x, dz = (j + 0.5) / DOTS - z, away = Math.hypot(dx, dz), given = away < reach ? push(dx, dz, away) : null;
      if (!given) continue;
      const dot = this.dotAt(i, j);
      dot.speedX += given[0]; dot.speedZ += given[1];
      dot.press = Math.min(1, Math.max(dot.press, 1.3 * Math.hypot(...given) / FASTEST));
      // Many people swinging at once can't press them flat.
      const fast = Math.hypot(dot.speedX, dot.speedZ);
      if (fast > FASTEST) { dot.speedX *= FASTEST / fast; dot.speedZ *= FASTEST / fast; }
    }
  }
  /** Something heavy came down here. Plants lie flat, away from it, for so many seconds, first those at the edge get up. */
  flatten(x: number, z: number, reach: number, seconds: number) {
    if (Math.abs(x - this.focus.x) > FAR || Math.abs(z - this.focus.z) > FAR) return;
    for (let j = Math.floor((z - reach) * DOTS); j <= (z + reach) * DOTS; j++) for (let i = Math.floor((x - reach) * DOTS); i <= (x + reach) * DOTS; i++) {
      const dx = (i + 0.5) / DOTS - x, dz = (j + 0.5) / DOTS - z, away = Math.hypot(dx, dz);
      if (away >= reach) continue;
      const dot = this.dotAt(i, j), k = BEND * smooth(Math.min(1, (reach - away) / 0.5)) / Math.max(away, 0.3);
      dot.held = Math.max(dot.held, seconds * (1.15 - 0.6 * away / reach)); dot.heldX = dx * k; dot.heldZ = dz * k;
    }
  }
  private dotAt(i: number, j: number): Dot {
    const at = wrap(j) * SIDE + wrap(i);
    let dot = this.dots.get(at);
    if (!dot) this.dots.set(at, dot = { toX: 0, toZ: 0, toFlat: 0, x: 0, z: 0, speedX: 0, speedZ: 0, flat: 0, clear: 0, press: 0, held: 0, heldX: 0, heldZ: 0 });
    return dot;
  }

  /** Whether any plant in this chunk is bent. */
  moves(cx: number, cz: number) { return this.moving[square(cx, cz)] === 1; }

  /** Which way a body goes, as long as 1 when it is fast. */
  private wayOf({ x, z, r }: Walker, elapsed: number) {
    let near = SAME, was: Walker | null = null;
    for (const b of this.before) { const far = Math.hypot(b.x - x, b.z - z); if (b.r === r && far < near) { near = far; was = b; } }
    if (!was || near < 1e-5 || elapsed <= 0) return { x: 0, z: 0 };
    const share = Math.min(1, near / elapsed / BRUSHES) / near;
    return { x: (x - was.x) * share, z: (z - was.z) * share };
  }

  /** One body presses on the points around it. */
  private step(walker: Walker, elapsed: number) {
    const { x, z, r, person } = walker, way = this.wayOf(walker, elapsed);
    const reach = REACH + MORE * r, far = person ? Math.max(r + reach, FACE.none) : r + reach;
    for (let j = Math.floor((z - far) * DOTS); j <= (z + far) * DOTS; j++) for (let i = Math.floor((x - far) * DOTS); i <= (x + far) * DOTS; i++) {
      const dx = (i + 0.5) / DOTS - x, dz = (j + 0.5) / DOTS - z, away = Math.hypot(dx, dz);
      if (away >= far) continue;
      const dot = this.dotAt(i, j);
      // Straight away from the middle of the body, most at its edge.
      const bend = BEND * smooth((r + reach - away) / reach) / Math.max(away, r * 0.4), back = Math.min(0, dx * way.x + dz * way.z);
      // What it has passed already only stays aside. Nothing bends back against the way it went.
      dot.toX += (dx - way.x * back) * bend; dot.toZ += (dz - way.z * back) * bend;
      dot.toFlat = Math.max(dot.toFlat, smooth((r + 0.04 - away) / 0.28));
      const { all, none } = person ? FACE : { all: r, none: r + reach };
      dot.clear = Math.max(dot.clear, 1 - smooth((away - all) / (none - all)));
    }
  }

  dispose() { this.kindle.dispose(); this.map.dispose(); this.source.dispose(); }
}
