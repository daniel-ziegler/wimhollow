// The line where the land ends, all around the island, in pieces that are worked out as somebody comes near.
import * as THREE from 'three';
import { SEA, type Coast } from '../../../rules/coast';
import type { Wild } from '../../../rules/forest';

/** Tiles of coast in one piece. */
export const PIECE = 16;
/** Out here it is lost in the mist beside the mountain. */
export const LOST = 0.7;
/** Tiles between two points of the line as it is followed around the island, and along the squares in which the nearest one is looked up. */
const STEP = 0.5, CELL = 12;

export interface Rim { /** How far around the island it is, in tiles. */ readonly s: number; readonly x: number; readonly z: number; /** Out to sea. */ readonly nx: number; readonly nz: number }

/** One line that comes back to where it began. An island cut in two by an arm of the sea has two. */
interface Round { /** Its first point, its first piece, and how many of each it has. */ readonly from: number; readonly first: number; readonly count: number; readonly pieces: number; /** Makes the pieces fit exactly once around: tiles of `s` from one point to the next. */ readonly each: number }

export class CoastLine {
  pieces = 0;
  /** Points along the lines, x and z in turn. */
  private readonly points: number[] = [];
  private readonly rounds: Round[] = [];
  private readonly cells = new Map<string, number[]>();

  /** In small parts. */
  static* slowly(coast: Coast, size: number): Generator<void, CoastLine> { const line = new CoastLine(coast); yield* line.goRound(size); return line; }
  private constructor(private readonly coast: Coast) {}
  private* goRound(size: number): Generator<void> {
    const { coast } = this;
    // In from the right until there is land, and then along its edge until the way comes round.
    let x = size + 70;
    while (x > 0 && coast.land(x, size / 2) < 0) x -= STEP;
    yield* this.follow(x, size / 2);
    // Where an arm of the sea cuts through the land, the other part has a line of its own: every edge that no line runs along yet.
    if (coast.parted) for (let z = 4; z < size; z += 8) for (let x = -56; x < size + 60; x += 8) {
      if (x === -56) yield;
      const a = coast.land(x, z), b = coast.land(x + 8, z);
      if (a > 0 === b > 0 || (!coast.clouds && Math.max(coast.misty(x, z), coast.misty(x + 8, z)) > LOST)) continue;
      let low = x, high = x + 8;
      for (let k = 0; k < 6; k++) { const mid = (low + high) / 2; if (coast.land(mid, z) > 0 === a > 0) low = mid; else high = mid; }
      if (this.off(low, z) > 4) yield* this.follow(low, z);
    }
    const last = this.rounds.at(-1)!;
    this.pieces = last.first + last.pieces;
  }
  /** How far the nearest line is, at least about as far as the squares around are wide. */
  private off(x: number, z: number) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let least = CELL;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (const i of this.cells.get(`${cx + a} ${cz + b}`) ?? []) least = Math.min(least, Math.hypot(this.points[i * 2]! - x, this.points[i * 2 + 1]! - z));
    return least;
  }
  private* follow(x: number, z: number): Generator<void> {
    const { coast, points } = this, from = points.length / 2;
    const slope = (x: number, z: number) => { const gx = coast.land(x + 0.2, z) - coast.land(x - 0.2, z), gz = coast.land(x, z + 0.2) - coast.land(x, z - 0.2), long = Math.hypot(gx, gz) || 1; return { gx: gx / long, gz: gz / long, steep: long / 0.4 }; };
    const set = () => { for (let k = 0; k < 3; k++) { const { gx, gz, steep } = slope(x, z), off = Math.max(-1, Math.min(1, coast.land(x, z) / Math.max(0.4, steep))); x -= gx * off; z -= gz * off; } };
    set(); points.push(x, z);
    const beginX = x, beginZ = z;
    for (let i = 0; i < 40_000; i++) {
      if (i % 100 === 99) yield;
      const { gx, gz } = slope(x, z);
      x += gz * STEP; z -= gx * STEP; set();
      if (i > 60 && Math.hypot(x - beginX, z - beginZ) < STEP * 0.8) break;
      points.push(x, z);
    }
    const count = points.length / 2 - from, before = this.rounds.at(-1);
    let long = 0;
    for (let i = 0; i < count; i++) { const a = (from + i) * 2, b = (from + (i + 1) % count) * 2; long += Math.hypot(points[b]! - points[a]!, points[b + 1]! - points[a + 1]!); }
    const pieces = Math.max(1, Math.round(long / PIECE));
    this.rounds.push({ from, first: before ? before.first + before.pieces : 0, count, pieces, each: pieces * PIECE / count });
    for (let i = from; i < from + count; i++) { const key = `${Math.floor(points[i * 2]! / CELL)} ${Math.floor(points[i * 2 + 1]! / CELL)}`, list = this.cells.get(key); if (list) list.push(i); else this.cells.set(key, [i]); }
  }
  private point(round: Round, i: number) { const { from, count } = round, n = (from + ((i % count) + count) % count) * 2; return { x: this.points[n]!, z: this.points[n + 1]! }; }
  /** The line that a piece belongs to. */
  private roundOf(piece: number) { return this.rounds.find(r => piece >= r.first && piece < r.first + r.pieces) ?? this.rounds[0]!; }
  /** A place on a line, and the way out from there. */
  private at(s: number, round = this.roundOf(Math.floor(s / PIECE))) {
    const on = (s - round.first * PIECE) / round.each, i = Math.floor(on), t = on - i, p = (k: number) => this.point(round, i + k), a = p(0), b = p(1), before = p(-2), after = p(3), dx = after.x - before.x, dz = after.z - before.z, long = Math.hypot(dx, dz) || 1;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: dz / long, nz: -dx / long };
  }

  /** How far around the island the nearest part of the line is. */
  near(x: number, z: number) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = 0, least = Infinity;
    for (let ring = 0; ring < 80 && (ring - 1) * CELL < least; ring++) for (let b = -ring; b <= ring; b++) for (let a = -ring; a <= ring; a += Math.abs(b) === ring ? 1 : Math.max(1, ring * 2))
      for (const i of this.cells.get(`${cx + a} ${cz + b}`) ?? []) { const d = Math.hypot(this.points[i * 2]! - x, this.points[i * 2 + 1]! - z); if (d < least) { least = d; best = i; } }
    const round = this.rounds.find(r => best >= r.from && best < r.from + r.count)!, own = best - round.from, a = this.point(round, own - 1), b = this.point(round, own + 1), dx = b.x - a.x, dz = b.z - a.z, on = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const s = (own - 1 + on * 2) * round.each, all = round.pieces * PIECE;
    return ((s % all) + all) % all + round.first * PIECE;
  }
  private readonly middles: { readonly x: number; readonly z: number }[] = [];
  /** The middle of a piece. Those of whole pieces are asked for many times in every picture, so they are kept. */
  middle(piece: number): { readonly x: number; readonly z: number } {
    if (Number.isInteger(piece) && piece >= 0) return this.middles[piece] ??= this.placeOf(piece);
    return this.placeOf(piece);
  }
  private placeOf(piece: number) { const { x, z } = this.at((piece + 0.5) * PIECE); return { x, z }; }

  /** The rim from one place to another, every `each` tiles. It goes round its line once and starts again. */
  between(from: number, count: number, each: number): Rim[] {
    const round = this.roundOf(Math.floor(from / PIECE + 0.5));
    const spots: { x: number; z: number; s: number; nx: number; nz: number }[] = [];
    for (let i = -4; i < count + 4; i++) {
      const s = from + i * each, at = this.at(s, round), land = (far: number) => this.coast.land(at.x + at.nx * far, at.z + at.nz * far);
      let low = -0.4, high = 0.4;
      for (let k = 0; k < 7; k++) { const mid = (low + high) / 2; if (land(mid) > 0) low = mid; else high = mid; }
      spots.push({ s, x: at.x + at.nx * low, z: at.z + at.nz * low, nx: at.nx, nz: at.nz });
    }
    return Array.from({ length: count }, (_, i) => {
      const a = spots[i]!, b = spots[i + 8]!, here = spots[i + 4]!, dx = b.x - a.x, dz = b.z - a.z, long = Math.hypot(dx, dz) || 1, turn = dz * here.nx - dx * here.nz > 0 ? 1 : -1;
      return { s: here.s, x: here.x, z: here.z, nx: dz / long * turn, nz: -dx / long * turn };
    });
  }
}

/** For shaders, one point for each tile: how far inside the land it is (red, from -10 to 6 tiles), how low the sea lies (green, from 0 for SEA.low to 1 for the ground) and how much mist there is instead of it (blue). The mountain counts as land. */
export function seaDots(wild: Wild, coast: Coast, tiles: number, start: number): Uint8Array {
  const data = new Uint8Array(tiles * tiles * 4).fill(255);
  for (let i = 0; i < tiles * tiles; i++) {
    const x = (i % tiles) + start + 0.5, z = Math.floor(i / tiles) + start + 0.5, land = coast.land(x, z);
    data[i * 4 + 2] = 0;
    if (land > 6 || wild.beyond?.(x, z)) continue;
    data[i * 4] = Math.max(0, (land + 10) * 255 / 16); data[i * 4 + 1] = (1 - coast.level(x, z) / SEA.low) * 255; data[i * 4 + 2] = Math.min(1, Math.max(0, coast.misty(x, z))) * 255;
  }
  return data;
}
export function seaMap(data: Uint8Array, tiles: number): THREE.DataTexture {
  const map = new THREE.DataTexture(data, tiles, tiles, THREE.RGBAFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  return map;
}
/** `seen(p)`: what the camera sees at a place where the ground would be, at height 0. x: 0 for ground, 1 for the rock of the shore, 2 for the sea, 3 for mist. yzw: where the sea is there.
 * Needs uSeaMap, uMapBox and the two sides of the picture, uAcross and uUpward. */
export const SEEN_GLSL = /* glsl */`uniform sampler2D uSeaMap;
vec4 seen(vec2 p) { vec4 g = texture(uSeaMap, (p - uMapBox.xy)*uMapBox.zw); if (g.r*16. - 10. > 0.) return vec4(0.); if (g.b > .5) return vec4(3., 0., 0., 0.);
  vec3 way = cross(uUpward, uAcross); way /= -way.y; vec3 at = vec3(p.x, 0., p.y); for (int i = 0; i < 2; i++) { at = vec3(p.x, 0., p.y) + way*(1. - g.g)*${(-SEA.low).toFixed(2)}; g = texture(uSeaMap, (at.xz - uMapBox.xy)*uMapBox.zw); }
  if (g.b > .5) return vec4(3., 0., 0., 0.); return vec4(g.r*16. - 10. > mix(-1.6, -.3, smoothstep(.75, .95, g.g)) ? 1. : 2., at); }`;
