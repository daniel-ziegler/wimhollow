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

/** What is kept for each point, as places in `state`. A fight stirs thousands of them in every picture, and as objects they left so much behind that the browser stopped the game to clear it away.
 * TO_: where it is pushed just now. PRESS: how low a gust presses it, from 0 to 1. HELD: for how many more seconds something heavy keeps it down, and HELD_X and HELD_Z which way it lies. */
const TO_X = 0, TO_Z = 1, TO_FLAT = 2, X = 3, Z = 4, SPEED_X = 5, SPEED_Z = 6, FLAT = 7, CLEAR = 8, PRESS = 9, HELD = 10, HELD_X = 11, HELD_Z = 12, KEPT = 13;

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
  private readonly state = new Float32Array(SIDE * SIDE * KEPT);
  /** Only the points that aren't at rest: the first `many` of `dots`, and whether each one is among them. */
  private readonly dots = new Int32Array(SIDE * SIDE); private many = 0;
  private readonly stirs = new Uint8Array(SIDE * SIDE);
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
    const { state, dots } = this;
    for (let n = 0; n < this.many; n++) {
      const d = dots[n]! * KEPT, held = state[d + HELD]!;
      state[d + TO_X] = state[d + HELD_X]!; state[d + TO_Z] = state[d + HELD_Z]!; state[d + TO_FLAT] = held > 0 ? 1 : 0; state[d + CLEAR] = 0;
      if (held > 0) { state[d + HELD] = held - elapsed; if (held <= elapsed) state[d + HELD_X] = state[d + HELD_Z] = 0; }
    }
    for (const w of walkers) if (Math.abs(w.x - focus.x) < FAR && Math.abs(w.z - focus.z) < FAR) this.step(w, elapsed);
    this.before = walkers.map(w => ({ ...w }));
    this.moving.fill(0);
    if (!this.many) return;
    const seconds = Math.min(elapsed, 0.1), { min, max } = this.changed, { data, moving } = this;
    // The same for all of them, of which there are thousands in a fight.
    const down = 1 - Math.exp(-seconds * PRESSED), rise = 1 - Math.exp(-seconds * UNPRESSED), lets = Math.exp(-seconds / HOLDS);
    let first = min.x, top = min.y, right = max.x, low = max.y;
    for (let n = this.many - 1; n >= 0; n--) {
      const at = dots[n]!, d = at * KEPT, toX = state[d + TO_X]!, toZ = state[d + TO_Z]!, clear = state[d + CLEAR]!, touched = toX !== 0 || toZ !== 0, { stiff, slows } = touched ? GIVE : RISE;
      let x = state[d + X]!, z = state[d + Z]!, speedX = state[d + SPEED_X]!, speedZ = state[d + SPEED_Z]!, flat = state[d + FLAT]!;
      // In short steps, so that a slow picture can't make them swing wildly.
      for (let left = seconds; left > 0; left -= 0.016) {
        const t = Math.min(left, 0.016);
        speedX += ((toX - x) * stiff - speedX * slows) * t; speedZ += ((toZ - z) * stiff - speedZ * slows) * t;
        x += speedX * t; z += speedZ * t;
      }
      const toFlat = Math.max(state[d + TO_FLAT]!, state[d + PRESS]!);
      flat += (toFlat - flat) * (toFlat > flat ? down : rise);
      const still = !touched && !clear && flat < 0.01 && Math.abs(x) + Math.abs(z) < 0.01 && Math.abs(speedX) + Math.abs(speedZ) < 0.05, i = at * 4;
      // The last one takes its place. It had its turn already, because this goes from the end to the beginning.
      if (still) { this.stirs[at] = 0; dots[n] = dots[--this.many]!; state.fill(0, d, d + KEPT); x = z = flat = 0; }
      else { state[d + X] = x; state[d + Z] = z; state[d + SPEED_X] = speedX; state[d + SPEED_Z] = speedZ; state[d + FLAT] = flat; state[d + PRESS]! *= lets; }
      data[i] = toByte(x); data[i + 1] = toByte(z); data[i + 2] = flat * 255; data[i + 3] = clear * 255;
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
      const dx = (i + 0.5) / DOTS - x, dz = (j + 0.5) / DOTS - z, away = Math.sqrt(dx * dx + dz * dz), given = away < reach ? push(dx, dz, away) : null;
      if (!given) continue;
      const d = this.dotAt(i, j), { state } = this, [gx, gz] = given;
      let speedX = state[d + SPEED_X]! + gx, speedZ = state[d + SPEED_Z]! + gz;
      state[d + PRESS] = Math.min(1, Math.max(state[d + PRESS]!, 1.3 * Math.sqrt(gx * gx + gz * gz) / FASTEST));
      // Many people swinging at once can't press them flat.
      const fast = Math.sqrt(speedX * speedX + speedZ * speedZ);
      if (fast > FASTEST) { speedX *= FASTEST / fast; speedZ *= FASTEST / fast; }
      state[d + SPEED_X] = speedX; state[d + SPEED_Z] = speedZ;
    }
  }
  /** Something heavy came down here. Plants lie flat, away from it, for so many seconds, first those at the edge get up. */
  flatten(x: number, z: number, reach: number, seconds: number) {
    if (Math.abs(x - this.focus.x) > FAR || Math.abs(z - this.focus.z) > FAR) return;
    for (let j = Math.floor((z - reach) * DOTS); j <= (z + reach) * DOTS; j++) for (let i = Math.floor((x - reach) * DOTS); i <= (x + reach) * DOTS; i++) {
      const dx = (i + 0.5) / DOTS - x, dz = (j + 0.5) / DOTS - z, away = Math.sqrt(dx * dx + dz * dz);
      if (away >= reach) continue;
      const d = this.dotAt(i, j), { state } = this, k = BEND * smooth(Math.min(1, (reach - away) / 0.5)) / Math.max(away, 0.3);
      state[d + HELD] = Math.max(state[d + HELD]!, seconds * (1.15 - 0.6 * away / reach)); state[d + HELD_X] = dx * k; state[d + HELD_Z] = dz * k;
    }
  }
  /** Where in `state` this point begins. From now on it moves. */
  private dotAt(i: number, j: number): number {
    const at = wrap(j) * SIDE + wrap(i);
    if (!this.stirs[at]) { this.stirs[at] = 1; this.dots[this.many++] = at; }
    return at * KEPT;
  }

  /** Whether any plant in this chunk is bent. */
  moves(cx: number, cz: number) { return this.moving[square(cx, cz)] === 1; }

  /** Which way a body goes, as long as 1 when it is fast. */
  private wayOf({ x, z, r }: Walker, elapsed: number) {
    let near = SAME, was: Walker | null = null;
    for (const b of this.before) { const dx = b.x - x, dz = b.z - z, far = Math.sqrt(dx * dx + dz * dz); if (b.r === r && far < near) { near = far; was = b; } }
    if (!was || near < 1e-5 || elapsed <= 0) return { x: 0, z: 0 };
    const share = Math.min(1, near / elapsed / BRUSHES) / near;
    return { x: (x - was.x) * share, z: (z - was.z) * share };
  }

  /** One body presses on the points around it. */
  private step(walker: Walker, elapsed: number) {
    const { x, z, r, person } = walker, way = this.wayOf(walker, elapsed);
    const reach = REACH + MORE * r, far = person ? Math.max(r + reach, FACE.none) : r + reach, all = person ? FACE.all : r, none = person ? FACE.none : r + reach, { state } = this;
    for (let j = Math.floor((z - far) * DOTS); j <= (z + far) * DOTS; j++) for (let i = Math.floor((x - far) * DOTS); i <= (x + far) * DOTS; i++) {
      const dx = (i + 0.5) / DOTS - x, dz = (j + 0.5) / DOTS - z, away = Math.sqrt(dx * dx + dz * dz);
      if (away >= far) continue;
      const d = this.dotAt(i, j);
      // Straight away from the middle of the body, most at its edge.
      const bend = BEND * smooth((r + reach - away) / reach) / Math.max(away, r * 0.4), back = Math.min(0, dx * way.x + dz * way.z);
      // What it has passed already only stays aside. Nothing bends back against the way it went.
      state[d + TO_X]! += (dx - way.x * back) * bend; state[d + TO_Z]! += (dz - way.z * back) * bend;
      state[d + TO_FLAT] = Math.max(state[d + TO_FLAT]!, smooth((r + 0.04 - away) / 0.28));
      state[d + CLEAR] = Math.max(state[d + CLEAR]!, 1 - smooth((away - all) / (none - all)));
    }
  }

  dispose() { this.kindle.dispose(); this.map.dispose(); this.source.dispose(); }
}
