// Areas that reach all the way to the shore and to each other, without the narrow strips, pockets and tongues of one inside or behind another that people walked through for a moment. Becca asked for that.
// The edges that were fine stay where they were. Where something changes, what was typical of the old area goes and what belongs to the new one grows.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same. Once people play there, never change it: a newer look needs a new layer and a new name in lands.ts.
import { filled, listsKnown } from './ahead';
import solidOf from './area-solids.json';
import { AREAS, FILL, GRANDS, type Grand } from './areas-map';
import { chance, CHUNK, noise, type Wild } from './forest';
import { TREE_LOOKS } from './hollow';
import type { Scenery, Solid, WorldMap } from './map';
import { nowAt } from './moved';
import { ruinsAsPicked } from './small-ruins';
import { disc, GREATS, greatSolids, WIDEST } from './solid-rocks';
import { WAYSTONES } from './waystones';

const STEP = 2; // tiles from one known point to the next
const COUNT = AREAS.length, WOODS = COUNT, HOLLOW = COUNT + 1, OUT = 255;
const isHollow = (k: number) => k === HOLLOW || (k < COUNT && AREAS[k]!.hollow);
/** A part narrower than twice this goes to its neighbors, in tiles: inland, and beside the sea where only open woods or Hollow lie behind an area. */
const NARROW = 8, BY_SEA = 15, SEA = 30;
/** The same for the edge between the Hollow and the Meadow. */
const KIND = 5;
/** What is left of an area after that and is smaller than this is a pocket, in tiles. */
const POCKET = 1100;
/** Around here only the areas of the Hollow are left, so that they reach the sea. */
const ALL_AREAS = { x: 440, z: 465 };
/** Gaps that are a little too wide for that, and a speck across the river: middle, how far around it, and what it becomes. */
const FILLED: readonly (readonly [x: number, z: number, reach: number, kind: number])[] = [[302, 62, 15, 1], [346, 671, 13, 3], [385, 270, 6, WOODS]];
/** The Birch Grove ends at the bank that leads down to it, so south of here nothing becomes part of it. */
const BIRCHES = AREAS.findIndex(a => a.id === 'birches'), BIRCHES_END = 256;
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** What every point is now: an area, WOODS, HOLLOW, or OUT where nothing may change. */
function solid(land: WorldMap): { across: number; was: Uint8Array; now: Uint8Array } {
  const { size } = land, wild = land.wild!, across = size / STEP, was = new Uint8Array(across * across).fill(OUT), sea = new Float32Array(across * across);
  const at = (i: number) => (i + 0.5) * STEP;
  for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
    const x = at(i), z = at(j), n = j * across + i, far = sea[n] = wild.coast!.land(x, z);
    if (far < -1.5 || wild.beyond?.(x, z) || wild.start!(x, z)) continue;
    const a = wild.area!(x, z);
    was[n] = a >= 0 ? a : wild.hollow!(x, z) > 0.5 ? HOLLOW : WOODS;
  }
  const discOf = (tiles: number) => { const r = tiles / STEP, all: [number, number][] = []; for (let b = -Math.floor(r); b <= r; b++) for (let a = -Math.floor(r); a <= r; a++) if (a * a + b * b <= r * r) all.push([a, b]); return all; };
  /** What of some points is left when everything narrower than twice `tiles` goes. */
  const opened = (has: (n: number) => boolean, tiles: number) => {
    const disc = discOf(tiles), left = new Uint8Array(across * across);
    for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
      if (has(j * across + i) && disc.every(([a, b]) => i + a >= 0 && j + b >= 0 && i + a < across && j + b < across && has((j + b) * across + i + a))) for (const [a, b] of disc) left[(j + b) * across + i + a] = 1;
    }
    return left;
  };
  /** Takes away the parts that are smaller than a pocket. */
  const withoutPockets = (left: Uint8Array) => {
    const seen = new Uint8Array(left.length);
    for (let n = 0; n < left.length; n++) if (left[n] && !seen[n]) {
      const part = [n]; seen[n] = 1;
      for (let k = 0; k < part.length; k++) for (const d of [1, -1, across, -across]) { const o = part[k]! + d; if (left[o] && !seen[o]) { seen[o] = 1; part.push(o); } }
      if (part.length * STEP * STEP < POCKET) for (const o of part) left[o] = 0;
    }
    return left;
  };
  const REACH = 24, ring = discOf(REACH * STEP).map(([a, b]) => ({ a, b, far: length(a, b) })).sort((p, q) => p.far - q.far || p.b - q.b || p.a - q.a);
  /** Gives each point that isn't `sure` to the closest one that is, with an uneven edge. Its own kind keeps what is close to it. */
  const given = (kinds: Uint8Array, sure: (n: number) => boolean, fits: (n: number, k: number) => boolean) => {
    const next = Uint8Array.from(kinds);
    for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
      const n = j * across + i, own = kinds[n]!;
      if (own === OUT || sure(n)) continue;
      const nearest = new Map<number, number>();
      for (const { a, b, far } of ring) {
        const u = i + a, v = j + b;
        if (u < 0 || v < 0 || u >= across || v >= across) continue;
        const o = v * across + u, k = kinds[o]!;
        if (k === OUT || nearest.has(k) || !sure(o) || !fits(n, k)) continue;
        nearest.set(k, far + (noise(at(i) / 9 + k * 7, at(j) / 9, 1201) - 0.5) * 5);
        if (nearest.size > 3) break;
      }
      // What lies right beside the rest of its own area stays, so that only strips and pockets go and no corner.
      if ((nearest.get(own) ?? 99) * STEP < 7) continue;
      let least = 99;
      for (const [k, far] of nearest) if (far < least) { least = far; next[n] = k; }
    }
    return next;
  };
  // First the edge between the Hollow and the Meadow, where only what is narrow or alone changes sides.
  const purple = withoutPockets(opened(n => was[n] !== OUT && isHollow(was[n]!), KIND)), green = withoutPockets(opened(n => was[n] !== OUT && !isHollow(was[n]!), KIND));
  const sides = given(was, n => (isHollow(was[n]!) ? purple : green)[n] === 1, () => true);
  // Then the areas of each.
  const lefts = Array.from({ length: COUNT + 2 }, (_, k) => withoutPockets(opened(n => sides[n] === k, NARROW))), bySea = [WOODS, HOLLOW].map(k => withoutPockets(opened(n => sides[n] === k, BY_SEA)));
  const forced = (n: number) => sides[n] === HOLLOW && at(n % across) > ALL_AREAS.x && at(Math.floor(n / across)) > ALL_AREAS.z;
  const sure = (n: number) => !forced(n) && lefts[sides[n]!]![n] === 1 && (sides[n]! < COUNT || sea[n]! > SEA || bySea[sides[n]! - COUNT]![n] === 1);
  const now = given(sides, sure, (n, k) => isHollow(k) === isHollow(sides[n]!) && (k !== BIRCHES || at(Math.floor(n / across)) < BIRCHES_END));
  for (const [x, z, reach, kind] of FILLED) for (let n = 0; n < sides.length; n++) if (now[n] !== OUT && length(at(n % across) - x, at(Math.floor(n / across)) - z) < reach) now[n] = kind;
  return { across, was, now };
}

/** Numbers of what grows anew begin here. */
const FIRST = 1_900_000;
const COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees
/** How thick the woods are in each area, as in areas.ts, then in the open woods and in the Hollow. */
const THICK = [0.85, 0.22, 0, 0.3, 0.5, 0.7, 0.55, 0.12, 0.6, 0.7];
/** How many of the bushes that were there stay in an area of the Meadow. */
const BUSHES = [0.5, 0.3, 0.22, 0.6];
const KEPT = 250; // nothing changed here
const MOST = 14; // tiles from the edge of an area that count
const WIDE = ['pink1', 'white1', 'gold1'].map(k => `bloom-${k}`), GROUPS = ['pink2', 'pink3', 'white2', 'gold2', 'gold3', 'blue2'].map(k => `bloom-${k}`);

export function withSolidAreas(land: WorldMap): WorldMap {
  const old = land.wild!, across = land.size / STEP, kinds = new Uint8Array(across * across), deeps = new Float32Array(across * across), purples = new Float32Array(across * across), near = new Uint8Array(across * across);
  const mid = (i: number) => (i + 0.5) * STEP;
  filled([kinds, deeps, purples, near], () => {
    const { was, now } = solid(land), ring: { a: number; b: number; far: number }[] = [], r = MOST / STEP;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (a || b) ring.push({ a, b, far: length(a, b) * STEP });
    ring.sort((p, q) => p.far - q.far || p.b - q.b || p.a - q.a);
    for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
      const n = j * across + i, x = mid(i), z = mid(j), own = now[n]!;
      kinds[n] = own;
      let changed = own !== was[n], edge = MOST;
      for (const { a, b, far } of ring) {
        const u = i + a, v = j + b;
        if (u < 0 || v < 0 || u >= across || v >= across) continue;
        const o = v * across + u;
        if (now[o] !== was[o] && far < 11) changed = true;
        if (edge === MOST && now[o] !== OUT && now[o] !== own) edge = far - STEP / 2;
      }
      near[n] = own !== was[n] ? 2 : changed ? 1 : 0; // 2: it became something else, 1: that is close by
      deeps[n] = own >= COUNT ? 0 : changed ? edge : old.deep!(x, z);
      purples[n] = own !== OUT && own !== was[n] && isHollow(own) !== isHollow(was[n]!) ? (isHollow(own) ? 1 : 0) : old.hollow!(x, z);
    }
  });
  const cell = (x: number, z: number) => { const i = Math.floor(x / STEP), j = Math.floor(z / STEP); return i < 0 || j < 0 || i >= across || j >= across ? -1 : j * across + i; };
  const isNear = (x: number, z: number) => { const n = cell(x, z); return n >= 0 && near[n]! > 0; };
  /** What a place became, or KEPT. */
  const becomes = (x: number, z: number) => { const n = cell(x, z); return n >= 0 && near[n] === 2 ? kinds[n]! : KEPT; };
  const mixed = (values: Float32Array, x: number, z: number) => {
    const a = Math.max(0, Math.min(across - 1.001, x / STEP - 0.5)), b = Math.max(0, Math.min(across - 1.001, z / STEP - 0.5)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, n = j * across + i;
    return (values[n]! * (1 - u) + values[n + 1]! * u) * (1 - v) + (values[n + across]! * (1 - u) + values[n + across + 1]! * u) * v;
  };
  const area = (x: number, z: number) => { const k = isNear(x, z) ? kinds[cell(x, z)]! : OUT; return k === OUT ? old.area!(x, z) : k < COUNT ? k : -1; };
  const deep = (x: number, z: number) => (isNear(x, z) ? mixed(deeps, x, z) : old.deep!(x, z));
  const hollow = (x: number, z: number) => (isNear(x, z) ? mixed(purples, x, z) : old.hollow!(x, z));
  const woods = (x: number, z: number) => { const k = becomes(x, z), before = old.woods(x, z); if (k >= KEPT) return before; const share = k < COUNT ? Math.min(1, deep(x, z) / 4) : 1; return before * (1 - share) + THICK[k]! * share; };

  const isOf = (s: Scenery, n: number) => AREAS[n]?.id === GRANDS[s.look!]!.area;
  /** What becomes of something that stood there before: only what suits the new ground stays. */
  const turned = (s: Scenery): Scenery[] => {
    const k = becomes(s.x, s.z), roll = chance(s.id, 11, 1211);
    if (k >= KEPT) return [s];
    const purple = isHollow(k), fits = purple === (s.look !== undefined);
    if (s.kind === 'grand') { const { layer, key } = GRANDS[s.look!]!; return (layer === 0 && !key.startsWith('bloom-')) || isOf(s, k) ? [s] : []; }
    if (s.kind === 'rock') { if (s.shape !== undefined || fits) return [s]; const { look: _, ...plain } = s; return [purple ? { ...plain, look: 0 } : plain]; }
    if (s.kind === 'hollowtree') return k === HOLLOW ? [s] : [];
    if (s.kind === 'oak') return k === WOODS || (k < COUNT && !purple && (AREAS[k]!.id === 'brook' ? roll < 0.16 : deep(s.x, s.z) < 3 && roll < 0.4)) ? [s] : [];
    if (s.kind === 'bush') return fits && (k >= COUNT || roll < (purple ? 0.3 : BUSHES[k]!)) ? [s] : [];
    return [s];
  };

  // ---- what is new ----
  const found: Scenery[] = [], solids: Solid[] = [], gone = new Set<number>(), stood = listsKnown() ? [] : land.scenery.flatMap(s => { const t = turned(s); if (!t.length) gone.add(s.id); return t; });
  if (!listsKnown()) {
    // What stands there, by squares of 8 tiles, with how much room it takes.
    const EACH = 8, squares = new Map<number, { x: number; z: number; r: number }[]>(), keyOf = (x: number, z: number) => Math.floor(z / EACH) * 4096 + Math.floor(x / EACH);
    const note = (x: number, z: number, r: number) => { const key = keyOf(x, z), all = squares.get(key); if (all) all.push({ x, z, r }); else squares.set(key, [{ x, z, r }]); };
    for (const s of stood) note(s.x, s.z, s.kind === 'grand' ? GRANDS[s.look!]!.room * s.size : s.shape !== undefined ? GREATS[s.shape]!.wide * s.size : s.kind === 'oak' || s.kind === 'hollowtree' ? 1.2 : s.radius);
    for (const s of land.solids ?? []) if (s.of === undefined || !gone.has(s.of)) note(s.x, s.z, s.radius);
    const free = (x: number, z: number, room: number) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (const s of squares.get(keyOf(x + a * EACH, z + b * EACH)) ?? []) if (length(s.x - x, s.z - z) < s.r + room) return false; return true; };
    // What must stay in full view and easy to walk around: how wide and deep it is.
    const places = land.places, views = [
      ...Object.values(WAYSTONES).map(w => ({ ...nowAt(land, { x: w.x, z: w.z }), wide: 1, deep: 2.2, keep: 4.5 })), ...ruinsAsPicked(land).map(({ x, z, wide, deep: far }) => ({ x, z, wide, deep: far, keep: 1 + Math.max(wide, far) })),
      ...[...Object.values(places?.gardens ?? {}), ...Object.values(places?.cairns ?? {})].map(([x, z]) => ({ x, z, wide: 6, deep: 6, keep: 9 })),
    ];
    const hides = (x: number, z: number, room: number, high: number) => views.some(v => { const dx = x - v.x, dz = z - v.z, down = dx * SIN + dz * COS, aside = Math.abs(dx * COS - dz * SIN); return length(dx, dz) < v.keep + room || (down > 0 && down < v.deep + high * 1.19 && aside < v.wide + room); });
    const open = (x: number, z: number, foot: number) => old.path(x, z) > foot + 1.7 && old.shore(x, z) > foot + 0.9 && old.coast!.land(x, z) > foot + 1.6 && (old.drops ?? []).every(d => d.rim.every(([a, b]) => length(a - x, b - z) > foot + 2));
    const circles = (g: Grand) => (solidOf as unknown as Record<string, readonly (readonly [x: number, z: number, r: number])[]>)[g.key] ?? [];
    const put = (s: Omit<Scenery, 'id'>, room: number) => { const one = { ...s, id: FIRST + found.length }; found.push(one); note(s.x, s.z, room); return one; };
    const grand = (look: number, x: number, z: number, size: number) => {
      const g = GRANDS[look]!, all = circles(g), { id } = put({ kind: 'grand', x, z, radius: Math.min(WIDEST, (g.foot || 0.3) * size), size, look }, g.room * size);
      if (!all.length) { solids.push(...disc(x, z, g.foot * size, id)); return; }
      for (const [a, b, r] of all) {
        const u = x + a * size, v = z + b * size, wide = r * size;
        // A root never closes a path.
        if (g.foot > 2 && a !== 0 && old.path(u, v) < wide + 0.9) continue;
        solids.push(...(wide > WIDEST ? disc(u, v, wide, id) : [{ x: u, z: v, radius: wide, of: id, ...(g.tall > 2 && wide > 0.45 && { tall: true as const }) }]));
      }
    };
    /** Goes over all places that became this, about so far apart. */
    const over = (kind: number, step: number, salt: number, each: (x: number, z: number, i: number, j: number) => void) => {
      for (let j = 0; j * step < land.size; j++) for (let i = 0; i * step < land.size; i++) { const x = (i + chance(i, j, salt)) * step, z = (j + chance(i, j, salt + 1)) * step; if (becomes(x, z) === kind) each(x, z, i, j); }
    };
    const fits = (g: Grand, x: number, z: number, size: number) => deep(x, z) > 1.5 && open(x, z, Math.max(g.foot, 0.3) * size + (g.foot > 2 ? 0.9 : 0)) && free(x, z, g.room * size) && !hides(x, z, g.room * size * 0.7, g.tall * size);
    const lookOf = (key: string) => GRANDS.findIndex(g => g.key === key);
    AREAS.forEach(({ id }, n) => {
      const salt = 1220 + n * 12;
      if (id === 'brook') over(n, 7, salt, (x, z, i, j) => {
        const shape = Math.floor(chance(i, j, salt + 2) * GREATS.length), { wide, most } = GREATS[shape]!, size = Math.min(most, (1.5 + 2 * chance(i, j, salt + 3)) * 0.84 / wide), room = wide * size;
        if (chance(i, j, salt + 4) > 0.5 || !open(x, z, room) || !free(x, z, room + 0.9) || hides(x, z, room, 2)) return;
        solids.push(...greatSolids(put({ kind: 'rock', x, z, radius: Math.min(WIDEST, 0.5 * size), size, shape }, room), shape));
      });
      if (id === 'flowers') for (const [keys, step] of [[WIDE, 11.5], [GROUPS, 5]] as const) over(n, step, salt + step, (x, z, i, j) => {
        const look = lookOf(keys[Math.floor((noise(x / 15, z / 15, salt + 5) * 2.2 + chance(i, j, salt + 6) * 0.35) * keys.length) % keys.length]!), size = 0.9 + 0.2 * chance(i, j, salt + 7);
        if (fits(GRANDS[look]!, x, z, size)) grand(look, x, z, size);
      });
      const { apart, open: bare, small } = FILL[id] as { apart: number; open: number; small?: number };
      if (id !== 'brook' && id !== 'flowers') for (const layer of [1, 2] as const) {
        const step = layer === 1 ? apart : small, list = GRANDS.map((g, look) => ({ g, look })).filter(({ g }) => g.area === id && g.layer === layer), sum = list.reduce((all, { g }) => all + g.often, 0);
        // The large ones are far apart, so a narrow piece would get none if it were only tried once.
        if (step) for (let again = 0; again < (layer === 1 ? 2 : 1); again++) over(n, step, salt + layer * 4 + again * 2 - 4, (x, z, i, j) => {
          if (noise(x / 13 + 40, z / 13 + 40, 780 + n) < bare + (layer === 2 ? -0.1 : 0)) return;
          let roll = ((chance(i, j, salt + 9) * 0.55 + noise(x / 11, z / 11, 790 + n) * 1.2 - 0.375) * sum % sum + sum) % sum;
          const { g, look } = list.find(({ g }) => (roll -= g.often) < 0) ?? list[0]!, size = 0.84 + 0.3 * chance(i, j, salt + 10);
          if (fits(g, x, z, size)) grand(look, x, z, size);
        });
      }
    });
    for (const [kind, salt] of [[WOODS, 1330], [HOLLOW, 1340]] as const) over(kind, 3.4, salt, (x, z, i, j) => {
      const tree = chance(i, j, salt + 2) < 0.55, big = chance(i, j, salt + 3), room = tree ? 1.2 : 0.6;
      if (chance(i, j, salt + 4) > 0.7 || !open(x, z, room) || !free(x, z, room) || hides(x, z, room, tree ? 6 : 1)) return;
      if (tree) put(kind === WOODS ? { kind: 'oak', x, z, radius: 0.3 + big * 0.1, size: 0.8 + big * 0.45 } : { kind: 'hollowtree', x, z, look: Math.floor(chance(i, j, salt + 5) * TREE_LOOKS), size: 0.95 + big * 0.4, radius: 0.42 * (0.95 + big * 0.4) }, room);
      else put({ kind: 'bush', x, z, radius: 0.4 + big * 0.2, size: 0.8 + big * 0.5, ...(kind === HOLLOW && { look: 1 + Math.floor(big * 3) }) }, room);
    });
  }
  const keyOf = (cx: number, cz: number) => (cz + 50) * 1000 + cx, byChunk = new Map<number, Scenery[]>(), known = new Map<number, Scenery[]>();
  for (const s of found) { const key = keyOf(Math.floor(s.x / CHUNK), Math.floor(s.z / CHUNK)), all = byChunk.get(key); if (all) all.push(s); else byChunk.set(key, [s]); }
  const wild: Wild = { ...old, area, deep, hollow, woods, scenery: (cx, cz) => { const key = keyOf(cx, cz); let all = known.get(key); if (!all) known.set(key, all = [...old.scenery(cx, cz).flatMap(turned), ...byChunk.get(key) ?? []]); return all; } };
  return { ...land, wild, scenery: [...stood, ...found], ...(land.solids && { solids: [...land.solids.filter(s => s.of === undefined || !gone.has(s.of)), ...solids] }) };
}
/** Whether it came with this. */
export const isGrownAnew = ({ id }: Pick<Scenery, 'id'>) => id >= FIRST && id < FIRST + 100_000;
