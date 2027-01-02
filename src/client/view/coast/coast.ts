// The shore around the island: rock faces, the Hollow's columns, boulders and the sea. Each piece is made a little at a time before it comes into the picture.
import { finished } from '../ahead';
import { shareMs } from '../../calm';
import * as THREE from 'three';
import { driftwood, INLAND, SEA, type Coast } from '../../../rules/coast';
import { chance, type Wild } from '../../../rules/forest';
import { besideBridge, onMountain } from '../../../rules/mountain';
import { between } from '../../../rules/numbers';
import type { Paint } from '../forest/paint';
import { flowAt } from '../forest/river';
import type { Look } from '../land';
import { Gulls } from './gulls';
import { intoClouds, LEVEL, PUFF_FRAGMENT, ROCK_FRAGMENT } from './paint';
import { CoastLine, LOST, PIECE } from './line';
import { arch, boulder, columns, face, Shapes, stack } from './rock';
import { onTheSand } from './sand';

/** Tiles along one square of the sea, points along it that know how near a rock is, corners along it, and how far out it reaches past the map. */
const SQUARE = 24, POINTS = 192, CORNERS = 12, PAST = 72, MARKET = 84;
/** Tiles between two corners along the rim. Pieces have to meet exactly. */
const EACH = PIECE / 146;
/** One puff of cloud for every so many points of the rim. */
const PUFFS = Math.round(1.1 / EACH);
/** Tiles off the picture from which something is made, and from which it is thrown away. */
const SOON = 26, GONE = 90;
/** Milliseconds for each picture, while walking and behind the loading screen. */
const MOMENT = { walking: 2.5, hurried: 100 };
/** Around how many tiles from its middle a piece of the coast reaches. */
const WIDE = PIECE * 0.75 + 12;

/** The ways around a spot. The large rocks in the sea need water in each, or they would stand in the cliff. */
const ROUND = [[0, 0], [1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0, -1], [0.707, -0.707]] as const;

/** Tiles over which rock and columns run into each other, and how long a stretch of coast is at least before it gets a kind of its own. */
const MIXED = 6, SMALL = 14;

interface Piece { mesh: THREE.Mesh | null; bank?: THREE.Mesh | null; wet: readonly number[]; job: Generator<void> | null }
interface Square { mesh: THREE.Mesh | null; /** The waves on the sand in it. */ wash?: THREE.Mesh | null; job: Generator<void> | null }

export class CoastView {
  readonly group = new THREE.Group();
  /** Whether something that shows soon isn't there yet. */
  missing = 0;
  private readonly line: CoastLine;
  private readonly pieces = new Map<number, Piece>();
  private readonly squares = new Map<string, Square>();
  private readonly level: (x: number, z: number) => number;
  private readonly gulls: Gulls;
  /** The paint of the clouds that stand behind the start's upper cliff. */
  private readonly bank: Paint['cliffs'] | null = null;
  /** Where the Hollow's columns take over from the rock and the other way round, along the line. */
  private readonly borders: readonly { readonly s: number; readonly violet: boolean }[];

  /** Places along the shore, and whether each is the Hollow's. The sea takes its color from all of them, the nearest most, so that one runs into the other without a line. */
  private readonly kinds: readonly { readonly x: number; readonly z: number; readonly violet: number }[];

  constructor(private readonly wild: Wild, private readonly coast: Coast, private readonly size: number, private readonly paint: Paint, private readonly right: THREE.Vector3, private readonly up: THREE.Vector3, line = finished(CoastLine.slowly(coast, size))) {
    if (coast.clouds) { this.bank = paint.cliffs.clone(); this.bank.uniforms = paint.cliffs.uniforms; this.bank.side = THREE.DoubleSide; this.bank.fragmentShader = paint.cliffs.fragmentShader.replace(ROCK_FRAGMENT, () => PUFF_FRAGMENT); paint.cliffs.fragmentShader = intoClouds(paint.cliffs.fragmentShader, true); }
    this.line = line;
    this.level = (x, z) => coast.level(x, z);
    this.borders = this.turns();
    this.kinds = Array.from({ length: this.line.pieces * 3 }, (_, i) => { const { x, z } = this.line.middle(i / 3 - 0.5), inside = (at: number) => Math.min(size - 14, Math.max(14, at)); return { x, z, violet: this.violet(inside(x), inside(z)) ? 1 : 0 }; });
    this.group.add((this.gulls = new Gulls()).mesh, onTheSand(coast, driftwood(coast, size, coast.wood)));
  }

  /** A bit of rock and of sea, see `Scene.first`. */
  first(): THREE.Object3D[] {
    const shape = (...parts: [string, number][]) => { const g = new THREE.BufferGeometry(); for (const [name, size] of parts) g.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(size * 3), size)); return g; };
    return [new THREE.Mesh(shape(['position', 3], ['normal', 3], ['aLook', 3]), this.paint.cliffs), new THREE.Mesh(shape(['position', 3], ['aSea', 2], ['aRun', 4]), this.paint.sea(new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat), new THREE.Vector3(0, 0, SQUARE))), new THREE.Mesh(shape(['position', 3]), this.paint.wash)];
  }
  /** Whether the ground here is that of the Hollow. */
  private violet(x: number, z: number) { return (this.wild.hollow?.(x, z) ?? 0) > 0.5; }

  /** Goes once around the island. Patches of the other ground that are too small for a coast of their own count as what lies beside them. */
  private turns() {
    const all = this.line.pieces * PIECE, found: { s: number; violet: boolean }[] = [], much = (s: number) => { const { x, z } = this.line.middle(s / PIECE - 0.5); return (this.wild.hollow?.(x, z) ?? 0) - 0.5; };
    let before = much(0);
    for (let s = 1; s <= all; s++) { const now = much(s); if (now > 0 !== before > 0) found.push({ s: s - now / (now - before), violet: now > 0 }); before = now; }
    for (;;) {
      const small = found.findIndex((a, i) => (found[(i + 1) % found.length]!.s - a.s + all) % all < SMALL);
      if (small < 0 || found.length < 3) return found;
      const next = (small + 1) % found.length; found.splice(Math.max(small, next), 1); found.splice(Math.min(small, next), 1);
    }
  }
  /** Tiles along the coast to where the Hollow's begins: above 0 in it, below 0 outside, and 99 far from there. */
  private within(s: number) {
    const all = this.line.pieces * PIECE;
    let near = 99, last = -1, violet = this.borders.length ? this.borders.at(-1)!.violet : this.violet(this.line.middle(0).x, this.line.middle(0).z);
    s = ((s % all) + all) % all;
    for (const b of this.borders) { const off = Math.abs(b.s - s); near = Math.min(near, off, all - off); if (b.s <= s && b.s > last) { last = b.s; violet = b.violet; } }
    return violet ? near : -near;
  }

  private *build(n: number, piece: Piece): Generator<void> {
    const { coast, line, level } = this, into = new Shapes(level), count = Math.round(PIECE / EACH), rims = line.between(n * PIECE - EACH, count + 3, EACH);
    yield;
    // Rock stands wherever the land is high above the sea. It goes on into the Hollow and draws back there, until the columns hide it.
    let run: { rim: (typeof rims)[number]; full: number }[] = [];
    const stands = rims.map(({ x, z }) => level(x, z) < SEA.beach - 0.06 && (coast.clouds || coast.misty(x, z) < LOST)), deep = rims.map(({ s }) => this.within(s)), violet = deep.map(d => d > 0);
    yield;
    const flush = function* () { if (run.length > 3) { const behind = run.every(({ rim }) => rim.nx * 0.669 + rim.nz * 0.743 < -0.3); yield* face(run.map(r => r.rim), level, into, { out: 1.1, lean: 1.1, seed: 6, behind, full: run.map(r => r.full) }); } run = []; };
    for (let i = 0; i < rims.length; i++) {
      if (stands[i] && deep[i]! < MIXED) run.push({ rim: rims[i]!, full: Math.min(1, Math.max(0, 1 - (deep[i]! + 1.5) / MIXED), (SEA.beach - level(rims[i]!.x, rims[i]!.z)) / 0.6 + 0.3) }); else yield* flush();
    }
    yield* flush();
    if (deep.some(d => d > -MIXED)) {
      const xs = rims.map(r => r.x), zs = rims.map(r => r.z), from = n * PIECE, to = from + PIECE;
      // Beside the Hollow single ones already stand in front of the rock, fewer and lower the further away.
      const mine = (x: number, z: number) => { const s = line.near(x, z); return s >= from && s < to && level(x, z) < SEA.beach - 0.25 ? Math.min(1, 1 + this.within(s) / MIXED) : 0; };
      yield* columns(Math.min(...xs) - 5, Math.min(...zs) - 5, Math.max(...xs) + 5, Math.max(...zs) + 5, mine, (x, z) => coast.land(x, z), level, into);
    }
    // What lies in the water. The largest things stand only where their front can be seen.
    const out = (i: number, far: number) => { const r = rims[Math.min(rims.length - 1, i)]!; return { x: r.x + r.nx * far, z: r.z + r.nz * far, front: r.nx * 0.669 + r.nz * 0.743, violet: violet[Math.min(violet.length - 1, i)]! }; };
    const roll = chance(n * 37 + 5, 1, 941), middle = out(Math.round(count / 2), 7.6), open = level(middle.x, middle.z) < -3.4 && ROUND.every(([a, b]) => coast.land(middle.x + a * 4.6, middle.z + b * 4.6) < -1.8) && middle.front > 0.45 && !middle.violet && coast.misty(middle.x, middle.z) < 0.2;
    const large = open && roll < 0.3;
    if (large) yield* roll < 0.13 ? arch(middle.x, middle.z, level, into) : stack(middle.x, middle.z, n * 7 + 3, level, into);
    for (let k = 0; k < 3; k++) {
      if (chance(n * 37, k * 11, 942) > 0.62) continue;
      yield;
      const i = Math.floor(chance(n * 37, k * 11, 943) * count), wide = 0.5 + 0.75 * chance(n * 37, k * 11, 944) ** 1.6, at = out(i, 1.7 + wide + 5.2 * chance(n * 37, k * 11, 945) ** 1.5), edge = coast.land(at.x, at.z);
      if (edge > -wide - 1.2 || (large && Math.hypot(at.x - middle.x, at.z - middle.z) < 5) || coast.misty(at.x, at.z) > (coast.clouds ? 0.4 : LOST) || level(at.x, at.z) > -0.5) continue;
      yield* boulder(at.x, at.z, wide, n * 31 + k * 7, level, into);
      const beside = chance(n * 37, k * 11, 946) * 6.28;
      if (chance(n * 37, k * 11, 947) < 0.7) yield* boulder(at.x + Math.cos(beside) * wide * 1.35, at.z + Math.sin(beside) * wide * 1.35, wide * (0.3 + 0.25 * chance(n * 37, k * 11, 948)), n * 31 + k * 7 + 3, level, into);
    }
    yield;
    piece.bank = this.banks(rims); yield; piece.wet = into.wet;
    if (!into.empty) { piece.mesh = new THREE.Mesh(into.done(), this.paint.cliffs); piece.mesh.matrixAutoUpdate = false; this.group.add(piece.mesh); }
  }

  /** Puffs of cloud right outside the rim, where it faces away from the camera: elsewhere they would hide the cliff. Not in front of the bridge to the mountain. */
  private banks(rims: ReturnType<CoastLine['between']>): THREE.Mesh | null {
    if (!this.bank) return null;
    const at: number[] = [], look: number[] = [], index: number[] = [], { x: rx, z: rz } = this.right;
    for (const { x, z, s, nx, nz } of rims.slice(1, -2)) {
      const n = Math.round(s / EACH); if (n % PUFFS) continue;
      const front = nx * 0.669 + nz * 0.743, { u, v } = onMountain(x, z);
      if (front > -0.15 || this.coast.misty(x, z) < 0.62 || (besideBridge(u, v) < 4.5 && v < 34)) continue;
      // Nor in a small notch, with a cliff right behind it up the screen, which it would hide.
      if ([1.5, 3, 4.5, 6].some(d => this.coast.land(x + nx - 0.707 * d, z + nz - 0.707 * d) > -0.2)) continue;
      const wide = 1.3 + 1.5 * chance(n, 3, 981), out = 0.7 + 1.1 * chance(n, 5, 982), low = -0.75 + 0.5 * chance(n, 7, 983) - 1.6 * between(-0.5, -0.15, front), first = at.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { at.push(x + nx * out + rx * a * wide, low + b * wide, z + nz * out + rz * a * wide); look.push(a, b, n % 289); }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
    if (!index.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(at.length), 3)); g.setAttribute('aLook', new THREE.Float32BufferAttribute(look, 3)); g.setIndex(index); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, this.bank); mesh.matrixAutoUpdate = false; this.group.add(mesh);
    return mesh;
  }

  private *flood(i: number, j: number, square: Square): Generator<void> {
    const { coast, level } = this, west = i * SQUARE, north = j * SQUARE, at: number[] = [], sea: number[] = [], run: number[] = [], index: number[] = [], step = SQUARE / CORNERS;
    for (let b = 0; b <= CORNERS; b++) for (let a = 0; a <= CORNERS; a++) {
      const x = west + a * step, z = north + b * step, y = level(x, z);
      let hollow = 0, all = 0; for (const c of this.kinds) { const far = 1 / ((c.x - x) ** 2 + (c.z - z) ** 2 + 6) ** 2; all += far; hollow += far * c.violet; } hollow /= all;
      at.push(x, y, z); sea.push((y - SEA.low) / (SEA.beach - SEA.low), hollow); run.push(...flowAt(this.wild, x + this.up.x * y * LEVEL, z + this.up.z * y * LEVEL));
      if (a === CORNERS) yield;
    }
    for (let b = 0; b < CORNERS; b++) for (let a = 0; a < CORNERS; a++) {
      const n = b * (CORNERS + 1) + a, x = west + (a + 0.5) * step, z = north + (b + 0.5) * step;
      if (coast.misty(x, z) < LOST + 0.1 && coast.land(x, z) < 6) index.push(n, n + CORNERS + 1, n + 1, n + 1, n + CORNERS + 1, n + CORNERS + 2);
    }
    if (!index.length) return;
    yield;
    // How far every point of it is from the nearest rock: first the points right at one, then those beside them, each time with the place that is nearest.
    const N = this.around(west, north).some(p => p.wet.length) ? POINTS : 2, k = N / SQUARE, nearX = new Float32Array(N * N).fill(1e6), nearZ = new Float32Array(N * N), far = new Float32Array(N * N).fill(1e6), spots: number[] = [];
    for (const { wet } of this.around(west, north)) for (let e = 0; e < wet.length; e += 4) {
      const ax = wet[e]!, az = wet[e + 1]!, bx = wet[e + 2]!, bz = wet[e + 3]!;
      if (Math.max(ax, bx) < west - 4 || Math.max(az, bz) < north - 4 || Math.min(ax, bx) > west + SQUARE + 4 || Math.min(az, bz) > north + SQUARE + 4) continue;
      const parts = Math.ceil(Math.hypot(bx - ax, bz - az) * k) + 1;
      for (let q = 0; q <= parts; q++) spots.push(ax + (bx - ax) * q / parts, az + (bz - az) * q / parts);
    }
    for (let e = 0; e < spots.length; e += 2) {
      // Rock just outside counts from the edge.
      const x = spots[e]!, z = spots[e + 1]!, a = Math.min(N - 1, Math.max(0, Math.floor((x - west) * k))), b = Math.min(N - 1, Math.max(0, Math.floor((z - north) * k))), n = b * N + a, d = Math.hypot((a + 0.5) / k + west - x, (b + 0.5) / k + north - z);
      if (d < far[n]!) { far[n] = d; nearX[n] = x; nearZ[n] = z; }
    }
    yield;
    const look = (n: number, a: number, b: number, from: number) => { const x = nearX[from]!; if (x > 1e5) return; const d = Math.hypot((a + 0.5) / k + west - x, (b + 0.5) / k + north - nearZ[from]!); if (d < far[n]!) { far[n] = d; nearX[n] = x; nearZ[n] = nearZ[from]!; } };
    for (let b = 0; b < N; b++) { for (let a = 0; a < N; a++) { const n = b * N + a; if (a) look(n, a, b, n - 1); if (b) { look(n, a, b, n - N); if (a) look(n, a, b, n - N - 1); if (a < N - 1) look(n, a, b, n - N + 1); } } if (b % 12 === 11) yield; }
    for (let b = N - 1; b >= 0; b--) { for (let a = N - 1; a >= 0; a--) { const n = b * N + a; if (a < N - 1) look(n, a, b, n + 1); if (b < N - 1) { look(n, a, b, n + N); if (a < N - 1) look(n, a, b, n + N + 1); if (a) look(n, a, b, n + N - 1); } } if (b % 12 === 0) yield; }
    const contact = new THREE.DataTexture(Uint8Array.from(far, d => Math.min(255, d * 63.75)), N, N, THREE.RedFormat);
    contact.minFilter = contact.magFilter = THREE.LinearFilter; contact.needsUpdate = true;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aSea', new THREE.Float32BufferAttribute(sea, 2)); g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 4)); g.setIndex(index); g.computeBoundingSphere();
    const water = this.paint.sea(contact, new THREE.Vector3(west, north, SQUARE)); if (coast.clouds) water.fragmentShader = intoClouds(water.fragmentShader, false);
    square.mesh = new THREE.Mesh(g, water); square.mesh.matrixAutoUpdate = false;
    square.mesh.addEventListener('removed', () => { contact.dispose(); (square.mesh!.material as THREE.Material).dispose(); });
    this.group.add(square.mesh);
    if (sea.some((v, n) => n % 2 === 0 && v > 0.9)) { yield; yield* this.washed(west, north, square); }
  }
  /** The sand that waves can get to, tile by tile. */
  private *washed(west: number, north: number, square: Square): Generator<void> {
    const at: number[] = [], index: number[] = [];
    for (let b = 0; b < SQUARE; b++) {
      for (let a = 0; a < SQUARE; a++) {
        const x = west + a, z = north + b, land = this.coast.land(x + 0.5, z + 0.5);
        if (land < -1.5 || land > 5.5 || this.coast.sand(x + 0.5, z + 0.5) < -1.5) continue;
        const n = at.length / 3; at.push(x, 0.01, z, x + 1, 0.01, z, x, 0.01, z + 1, x + 1, 0.01, z + 1); index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      }
      if (b % 6 === 5) yield;
    }
    if (!index.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeBoundingSphere();
    // Before all else that can be seen through, so that shadows fall on it.
    square.wash = new THREE.Mesh(g, this.paint.wash); square.wash.matrixAutoUpdate = false; square.wash.renderOrder = -97; this.group.add(square.wash);
  }

  /** The pieces of the coast that may reach into a square of the sea. */
  private around(west: number, north: number): Piece[] {
    const x = west + SQUARE / 2, z = north + SQUARE / 2;
    return this.near(x, z, SQUARE * 0.71 + WIDE).map(n => this.pieces.get(n)).filter(p => p !== undefined);
  }
  private near(x: number, z: number, reach: number) {
    const found: number[] = [];
    for (let n = 0; n < this.line.pieces; n++) { const at = this.line.middle(n); if (Math.abs(at.x - x) < reach && Math.abs(at.z - z) < reach) found.push(n); }
    return found;
  }

  /** How far outside the picture something round is, in tiles. The sea lies lower than the ground, so it shows further down. */
  private off(x: number, z: number, radius: number, look: Look) {
    const dx = x - look.focus.x, dz = z - look.focus.z, across = dx * this.right.x + dz * this.right.z, upward = dx * this.up.x + dz * this.up.z;
    return Math.max(Math.abs(across) - look.wide / 2 - radius, (Math.abs(upward) - look.tall / 2) / 0.643 - radius - 6);
  }

  frame(look: Look, hurried: boolean) {
    const { size, coast } = this, { x, z } = look.focus, reach = Math.hypot(look.wide, look.tall / 0.643) / 2 + SOON + 8;
    this.gulls.frame(look, coast, this.line); this.missing = 0;
    if (coast.land(x, z) > INLAND && !this.near(x, z, reach + PIECE).length) { if (this.pieces.size) this.tidy(look); return; }
    const jobs: { far: number; run: () => Generator<void> | null; done: () => void }[] = [], squares: { i: number; j: number; far: number }[] = [];
    for (let j = Math.floor((z - reach) / SQUARE); j <= (z + reach) / SQUARE; j++) for (let i = Math.floor((x - reach) / SQUARE); i <= (x + reach) / SQUARE; i++) {
      const mx = (i + 0.5) * SQUARE, mz = (j + 0.5) * SQUARE;
      // The cliffs of the large ruined market reach further out than anything else, but for the start's edge below the larger mountain.
      if (Math.min(mz > 150 ? mx + MARKET : mx, mz, size - mx, size - mz) < (coast.clouds ? -PAST - 60 : -PAST) || coast.land(mx, mz) > SQUARE * 1.2) continue;
      const far = this.off(mx, mz, SQUARE * 0.71, look);
      if (far < SOON) squares.push({ i, j, far });
    }
    const wanted = new Map<number, number>();
    for (const { i, j, far } of squares) for (const n of this.near((i + 0.5) * SQUARE, (j + 0.5) * SQUARE, SQUARE * 0.71 + WIDE)) wanted.set(n, Math.min(wanted.get(n) ?? 99, far));
    for (const [n, far] of wanted) {
      let piece = this.pieces.get(n);
      if (!piece) { this.pieces.set(n, piece = { mesh: null, wet: [], job: null }); piece.job = this.build(n, piece); }
      const it = piece; if (it.job) jobs.push({ far: far - 0.5, run: () => it.job, done: () => { it.job = null; } });
    }
    for (const { i, j, far } of squares) {
      const key = `${i} ${j}`; let square = this.squares.get(key);
      if (!square) { this.squares.set(key, square = { mesh: null, job: null }); square.job = this.flood(i, j, square); }
      const it = square; if (it.job) jobs.push({ far, run: () => (this.around(i * SQUARE, j * SQUARE).some(p => p.job) ? null : it.job), done: () => { it.job = null; } });
    }
    jobs.sort((a, b) => a.far - b.far);
    const until = performance.now() + (hurried ? shareMs(MOMENT.hurried) : MOMENT.walking);
    for (const job of jobs) {
      if (performance.now() > until) break;
      for (;;) { const run = job.run(); if (!run) break; if (run.next().done) { job.done(); break; } if (performance.now() > until) break; }
    }
    this.missing = jobs.filter(j => j.far < 1 && j.run()).length;
    if (this.pieces.size > 40 || this.squares.size > 60) this.tidy(look);
  }
  private tidy(look: Look) {
    for (const [n, piece] of this.pieces) { const at = this.line.middle(n); if (this.off(at.x, at.z, WIDE, look) > GONE) { this.drop(piece.mesh); this.drop(piece.bank ?? null); this.pieces.delete(n); } }
    for (const [key, square] of this.squares) { const [i, j] = key.split(' ').map(Number) as [number, number]; if (this.off((i + 0.5) * SQUARE, (j + 0.5) * SQUARE, SQUARE * 0.71, look) > GONE) { this.drop(square.mesh); this.drop(square.wash ?? null); this.squares.delete(key); } }
  }
  private drop(mesh: THREE.Mesh | null) { if (mesh) { this.group.remove(mesh); mesh.geometry.dispose(); } }
  dispose() { for (const { mesh } of [...this.pieces.values(), ...this.squares.values()]) this.drop(mesh); for (const { bank } of this.pieces.values()) this.drop(bank ?? null); for (const { wash } of this.squares.values()) this.drop(wash ?? null); this.gulls.dispose(); }
}
