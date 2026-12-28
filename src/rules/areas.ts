// The larger land: more forest and more of the Mushroom Hollow around the wide land, with eight areas that have a look of their own. areas-map.ts says what lies where.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { filled, listsKnown } from './ahead';
import feet from './area-feet.json';
import solid from './area-solids.json';
import { AREAS, FILL, FORDS, GATES, GLOW_POOLS, GRANDS, isDeck, LINKS, NEW_DIRT, NEW_STONES, RIVER, TO_THE_SEA, type Grand } from './areas-map';
import { chance, CHUNK, noise, type Wild } from './forest';
import { GREEN_TOP, seenFrom, TREE_LOOKS } from './hollow';
import type { Scenery, Solid, Tile, WorldMap } from './map';
import { apart, stretches } from './redrawn-land';
import { along } from './trail';
import { bridgeAt, crossings, highBridges, sidesOf, SOUTHWARD, STONE, WEST_BANKS, WESTWARD } from './brook';
import type { Deck } from './decks';
import { disc, GREATS, LARGE as BOULDER, WIDEST } from './solid-rocks';
import { OPEN } from './wide-land';
import { REGIONS } from './wide-map';

const COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
type Point = readonly [x: number, z: number];
const SQUARE = 16; // tiles
/** Tiles to the nearest of some lines, or 99 far from all of them. */
function toLines(lines: readonly (readonly Point[])[], pieces = 6) {
  const all = stretches(lines.map(points => along(points, pieces)));
  // Most of the land has only a few of them close by, so each square of it knows its own.
  const squares = new Map<number, typeof all>();
  const around = (i: number, j: number) => {
    const key = i * 4096 + j;
    let some = squares.get(key);
    if (!some) squares.set(key, some = all.filter(s => s.west - 8.1 < (i + 1) * SQUARE && s.east + 8.1 > i * SQUARE && s.north - 8.1 < (j + 1) * SQUARE && s.south + 8.1 > j * SQUARE));
    return some;
  };
  return (x: number, z: number) => {
    let near = 99 * 99;
    for (const { west, east, north, south, pieces } of around(Math.floor(x / SQUARE), Math.floor(z / SQUARE))) if (x > west - 8.1 && x < east + 8.1 && z > north - 8.1 && z < south + 8.1) for (const one of pieces) { const far = apart(one, x, z); if (far < near) near = far; }
    return near > 64 ? 99 : Math.sqrt(near);
  };
}

const PAST = 24, STEP = 2, NONE = 255; // tiles past the edges where it is known what lies there, and from one known point to the next
const MELT = 26; // tiles over which the spots of one area grow together
const RIM = 11; // the Hollow reaches this far past its areas
const BROOK = AREAS.findIndex(a => a.id === 'brook');
/** Which area every point of the land is in and how deep, and how far it is into the new parts of the Hollow. */
function zones(old: Wild, size: number, kept: readonly { x: number; z: number; radius: number }[], links = LINKS, banks: readonly (readonly [x: number, z: number, radius: number])[] = []) {
  const across = Math.floor((size + PAST * 2) / STEP) + 1, area = new Uint8Array(across * across).fill(NONE), deep = new Float32Array(across * across), purple = new Float32Array(across * across).fill(-40);
  const boxes = AREAS.map(({ spots }) => ({ west: Math.min(...spots.map(s => s[0] - s[2])) - 52, east: Math.max(...spots.map(s => s[0] + s[2])) + 52, north: Math.min(...spots.map(s => s[1] - s[2])) - 52, south: Math.max(...spots.map(s => s[1] + s[2])) + 52 }));
  filled([area, deep, purple], () => {
    for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
      const x = i * STEP - PAST, z = j * STEP - PAST, at = j * across + i, before = old.hollow!(x, z);
      if (before >= 0.5) continue;
      const rough = (noise(x / 11 + 9, z / 11 + 9, 71) - 0.5) * 20 + (noise(x / 4.5 + 9, z / 4.5 + 9, 72) - 0.5) * 6;
      const into = AREAS.map(({ spots, id }, n) => {
        const box = boxes[n]!;
        if (x < box.west || x > box.east || z < box.north || z > box.south) return -99;
        let most = -99;
        for (const [a, b, reach] of spots) { const here = reach - length(x - a, z - b), mix = Math.max(0, MELT - Math.abs(most - here)) / MELT; most = Math.max(most, here) + mix * mix * MELT * 0.25; }
        return most - (noise(x / 30 + 9, z / 30 + 9, 80 + id.length * 7 + id.charCodeAt(0)) - 0.5) * 50 - rough;
      });
      let hollow = -99;
      for (const [[ax, az], [bx, bz], reach] of links) {
        const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        hollow = Math.max(hollow, reach - length(ax + dx * t - x, az + dz * t - z) - rough * 0.7 - (noise(x / 34 + 9, z / 34 + 9, 71) - 0.5) * 28);
      }
      AREAS.forEach((a, n) => { if (a.hollow) hollow = Math.max(hollow, into[n]! + RIM); });
      purple[at] = Math.max(-40, hollow);
      // What people know of the older land keeps some of its own ground around it.
      let away = 16;
      for (const k of kept) away = Math.min(away, Math.max(0, length(x - k.x, z - k.z) - k.radius));
      const could = into.map((d, n) => (AREAS[n]!.hollow ? d : Math.min(d - (16 - away) * 2, -hollow - 2)));
      // Beside the river it is the brook, whatever else would be there.
      let bank = -99;
      for (const [a, b, reach] of banks) if (Math.abs(a - x) < 30 && Math.abs(b - z) < 30) bank = Math.max(bank, reach - length(x - a, z - b) - rough * 0.35);
      if (bank > 0) could[BROOK] = Math.max(could[BROOK]!, Math.max(...could) + bank, bank);
      const best = could.indexOf(Math.max(...could)), d = could[best]!;
      if (d <= 0) continue;
      const next = Math.max(0, ...could.filter((_, n) => n !== best));
      area[at] = best; deep[at] = Math.min(d, d - next + 1, before > 0 ? 1 : 99);
    }
  });
  const mixed = (values: Float32Array, x: number, z: number) => {
    const a = Math.max(0, Math.min(across - 1.001, (x + PAST) / STEP)), b = Math.max(0, Math.min(across - 1.001, (z + PAST) / STEP)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, here = j * across + i;
    return (values[here]! * (1 - u) + values[here + 1]! * u) * (1 - v) + (values[here + across]! * (1 - u) + values[here + across + 1]! * u) * v;
  };
  return {
    area: (x: number, z: number) => { const i = Math.max(0, Math.min(across - 1, Math.floor((x + PAST) / STEP + 0.5))), j = Math.max(0, Math.min(across - 1, Math.floor((z + PAST) / STEP + 0.5))), n = area[j * across + i]!; return n === NONE ? -1 : n; },
    deep: (x: number, z: number) => mixed(deep, x, z), purple: (x: number, z: number) => mixed(purple, x, z),
  };
}

/** The log lies from its left end to its right one, as you see it. */
const LOG = Array.from({ length: 12 }, (_, i): readonly [number, number, number] => { const t = i / 11, r = -6.2 + 12.7 * t, u = 1 - 2.1 * t; return [r * COS - u * SIN, -r * SIN - u * COS, 0.7]; });

/** Numbers of what is far larger than people begin here. Saves hold none of them, because nobody can fell one. */
const FIRST = 700_000, BOULDERS = 780_000;
/** Where the bridge stands whose middle fell into the water. */
const BROKEN: Point = [276.4, 594.3];
const RUINS_APART = 46, RUINS = 7;

/** The same land with the areas, and everything between them.
 * winding: the Boulder Brook as its picture has it, with great boulders, more bends and bridges, stepping stones and shallow water to get across. See brook.ts.
 * island: the Hollow reaches the shore in the south-east. See coast.ts.
 * varied: twelve shapes of boulders at the brook, from the size of a person to that of a house, where there were two. Their numbers begin at BOULDERS, so that none means a rock of older land.
 * west: the river runs the other way and ends in the sea in the west, and all its crossings are high bridges that a canoe fits under.
 * whole: everything stops people as wide as it is, down to its roots and up to a person's height. On `wide-2` people could walk into some of it. */
export function withAreas(land: WorldMap, whole = false, winding = false, island = false, varied = false, west = false): WorldMap {
  const old = land.wild!, { size } = land, chunks = size / CHUNK, { boss, arena, mantis } = land;
  const kept = [...REGIONS.map(({ x, z, radius }) => ({ x, z, radius: radius + 8 })), { x: 56, z: 66, radius: 60 }, { ...boss!, radius: 40 }];
  const known = zones(old, size, kept, island ? [...LINKS, ...TO_THE_SEA] : LINKS, west ? WEST_BANKS : []), water = west ? WESTWARD : SOUTHWARD, COURSE = water.course, dirt = toLines(NEW_DIRT), stones = toLines(NEW_STONES), river = winding ? toLines([COURSE], 1) : toLines([RIVER]);
  const newPart = (x: number, z: number) => {
    const deep = known.purple(x, z);
    // The noise moves its edge by 1.5 at most, so further out or in than this it changes nothing.
    return deep < -3.6 ? 0 : deep > 3.6 ? 1 : Math.min(1, Math.max(0, (deep + (noise(x * 0.3, z * 0.3, 73) - 0.5) * 3) / 4 + 0.5));
  };
  const hollow = (x: number, z: number) => Math.max(old.hollow!(x, z), newPart(x, z));

  const over = west ? highBridges(WESTWARD, (x, z) => Math.min(dirt(x, z), old.path(x, z), stones(x, z)), (x, z) => Math.min(length(x - BROKEN[0], z - BROKEN[1]), old.shore(x, z) + 5)) : winding ? crossings((x, z) => Math.min(dirt(x, z), length(x - BROKEN[0], z - BROKEN[1])), size) : [], fords: readonly Point[] = winding ? over.filter(c => c.kind === 'ford').map(c => [c.x, c.z]) : FORDS, bridges = over.filter(c => c.kind === 'bridge');
  const fresh = (x: number, z: number) => {
    let near = 99;
    const off = river(x, z);
    if (off < 9) {
      near = off - (west ? 2.45 + 0.8 * noise(x / 11, z / 11, 745) + 0.4 * Math.max(0, 15 - x) : winding ? 1.75 + 0.9 * noise(x / 11, z / 11, 745) : 1.55) - (noise(x * 0.12, z * 0.12, 741) - 0.5) * 0.7 + (noise(x * 0.8, z * 0.8, 742) - 0.5) * 0.4;
      let shallow = 0;
      for (const [a, b] of fords) shallow = Math.max(shallow, 1 - length(x - a, z - b) / 5);
      if (!west) shallow = Math.max(shallow, 1.6 - dirt(x, z) / 2.2);
      // It is narrow under a bridge.
      for (const b of bridges) { const far = length(x - b.x, z - b.z); if (far < 8) near = Math.max(near, off - (west ? 2 : 1.62) - Math.max(0, far - 2.6) * 0.3); }
      if (shallow > 0) near = Math.max(near, -1.7 + 1.35 * Math.min(1, shallow * 2));
    }
    for (const [a, b, reach] of GLOW_POOLS) { const far = length(x - a, z - b); if (far < reach + 10) near = Math.min(near, far - reach + (noise(x * 0.22, z * 0.22, 743) - 0.5) * 5 + (noise(x * 0.7, z * 0.7, 744) - 0.5) * 0.8); }
    return near;
  };
  // Older ponds end where a new path runs past them.
  const ashore = (x: number, z: number) => { const near = old.shore(x, z); if (near > 4) return near; const way = Math.min(dirt(x, z), stones(x, z)); return way < 6 ? Math.max(near, (5 - way) * 0.8) : near; };
  const shore = (x: number, z: number) => Math.min(ashore(x, z), fresh(x, z));
  const dirty = (x: number, z: number) => dirt(x, z) * 0.85, laid = (x: number, z: number) => { const far = stones(x, z); return far > 5 ? 99 : far + (noise(x * 0.35, z * 0.35, 941) - 0.5) * 0.5; };
  const dry = (x: number, z: number, far: number) => (far < 9 && shore(x, z) < 0.9 ? 99 : far);
  const earthen = (x: number, z: number) => Math.min(old.earthen!(x, z), dry(x, z, dirty(x, z))), added = (x: number, z: number) => Math.min(dirty(x, z), laid(x, z));
  const path = (x: number, z: number) => Math.min(old.path(x, z), dry(x, z, added(x, z)));
  const stony = (x: number, z: number) => { const far = dry(x, z, laid(x, z)); return Math.max(old.stony!(x, z), far > 5 ? 0 : Math.min(1, Math.max(0, Math.min(1.5 - far, earthen(x, z) - 0.15)))); };
  const area = (x: number, z: number) => (old.hollow!(x, z) >= 0.5 ? -1 : known.area(x, z));
  /** How thick the woods are in each area, for what grows on its ground. */
  const thick = AREAS.map(({ id }) => ({ giants: 0.85, birches: 0.22, flowers: 0, brook: 0.3, caps: 0.5, glow: 0.7, shelves: 0.55, puffs: 0.12 })[id]);
  const woods = (x: number, z: number) => {
    const h = hollow(x, z), before = old.woods(x, z), here = h > 0 && old.hollow!(x, z) <= 0 ? before * (1 - h) + 0.7 * h : before, n = area(x, z);
    if (n < 0) return here;
    const k = Math.min(1, known.deep(x, z) / 4);
    return here * (1 - k) + thick[n]! * k;
  };

  // ---- what stood here already ----
  const wasPurple = (s: Scenery) => s.look !== undefined, purple = (x: number, z: number) => hollow(x, z) >= 0.3;
  /** What becomes of something that grew here before: it stays, changes or goes. */
  const turned = (s: Scenery): Scenery | null => {
    if (wasPurple(s)) return s.kind !== 'vine' && added(s.x, s.z) < (s.kind === 'hollowtree' ? 2.1 : 1.5) ? null : s;
    const tree = s.kind === 'oak', roll = chance(s.id, 11, 751), again = chance(s.id, 12, 752), wet = fresh(s.x, s.z), way = added(s.x, s.z);
    if (wet < (tree ? 1.6 : s.kind === 'rock' ? 0.4 : 0.9) || way < (tree ? 2.2 : 1.6)) return null;
    // A treetop that would hide the path.
    if (tree && way < 9) for (let up = 2; up <= 5; up++) if (added(s.x - SIN * up, s.z - COS * up) < 1.6) return null;
    if (across(s.x, s.z) < 2.4) return null;
    // A treetop that would hide the brook or its banks.
    if (winding && tree && river(s.x - SIN * 4, s.z - COS * 4) < 12) for (let up = 0; up <= 7; up++) if (river(s.x - SIN * up, s.z - COS * up) < 6.5) return null;
    const n = area(s.x, s.z), deep = n < 0 ? 0 : known.deep(s.x, s.z);
    if (purple(s.x, s.z)) {
      if (s.kind === 'rock') return { ...s, look: 0 };
      if (s.kind === 'boulder') return s;
      if (n >= 0 && deep > 1 && (tree || roll > 0.3)) return null;
      if (tree) { const big = 0.95 + again * 0.4; return roll < 0.72 ? { ...s, kind: 'hollowtree', look: Math.floor(chance(s.id, 13, 753) * TREE_LOOKS), size: big, radius: 0.42 * big } : null; }
      return { ...s, look: 1 + Math.floor(again * 3) };
    }
    if (tree && purple(s.x - SIN * GREEN_TOP, s.z - COS * GREEN_TOP)) return null;
    if (n < 0 || deep < 1) return s;
    if (tree) return AREAS[n]!.id === 'brook' ? (roll < (winding ? 0.16 : 0.36) ? s : null) : deep < 3 && roll < 0.4 ? s : null;
    return s.kind !== 'bush' || roll < ({ giants: 0.5, birches: 0.3, flowers: 0.22, brook: 0.6 } as Record<string, number>)[AREAS[n]!.id]! ? s : null;
  };

  // ---- what is new ----
  const inside = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < chunks && cz < chunks, chunkOf = (s: { x: number; z: number }) => Math.floor(s.z / CHUNK) * 1000 + Math.floor(s.x / CHUNK);
  const found: Scenery[] = [], solids: Solid[] = [], byCell = new Map<number, { x: number; z: number; room: number; ruin: boolean }[]>(), CELL = 16;
  const open = [...OPEN, ...(mantis ? [mantis] : []), ...(arena ? [arena] : []), ...(boss ? [{ ...boss, radius: boss.radius + 6 }] : [])];
  /** Whether it keeps clear of puzzles and other open ground, and hides none of it. */
  const clear = (x: number, z: number, room: number, tall: number) => open.every(o => {
    if (Math.abs(x - o.x) > o.radius + 20 || Math.abs(z - o.z) > o.radius + 20) return true;
    const [right, up] = seenFrom(o, x, z);
    return length(right, up > 0 ? up : Math.min(0, up + tall)) >= o.radius + room;
  });
  const free = (x: number, z: number, room: number) => {
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (const s of byCell.get((Math.floor(z / CELL) + b) * 1000 + Math.floor(x / CELL) + a) ?? []) if (length(s.x - x, s.z - z) < s.room + room) return false;
    return true;
  };
  const put = (look: number, x: number, z: number, scale = 1) => {
    const { key, foot, room } = GRANDS[look]!, id = FIRST + found.length, cell = Math.floor(z / CELL) * 1000 + Math.floor(x / CELL), list = byCell.get(cell), circles = key === 'log' ? LOG : (feet as unknown as Record<string, readonly (readonly [number, number, number])[]>)[key];
    // Nobody bumps into the middle of a bridge, so it is less than a point there.
    found.push({ id, kind: 'grand', x, z, radius: isDeck(key) ? -1 : circles ? 0 : Math.min(WIDEST, foot * scale), size: scale, look });
    if (whole) for (const [a, b, r] of (solid as unknown as Record<string, readonly (readonly [number, number, number])[]>)[key] ?? []) {
      const at = { x: x + a * scale, z: z + b * scale }, wide = r * scale;
      // A root never closes a path.
      if (foot > 2 && a !== 0 && Math.min(old.path(at.x, at.z), added(at.x, at.z)) < wide + 0.9) continue;
      solids.push(...(wide > WIDEST ? disc(at.x, at.z, wide, id) : [{ ...at, radius: wide, of: id, ...((GRANDS[look]!.tall > 2 || circles) && wide > 0.45 && { tall: true as const }) }]));
    } else if (circles) for (const [a, b, r] of circles) solids.push(...(r > WIDEST ? disc(x + a, z + b, r, id) : [{ x: x + a, z: z + b, radius: r, of: id, ...(r > 0.45 && { tall: true as const }) }])); else solids.push(...disc(x, z, foot * scale, id));
    const spot = { x, z, room: room * scale, ruin: circles !== undefined };
    if (list) list.push(spot); else byCell.set(cell, [spot]);
  };
  const lookOf = (key: string) => GRANDS.findIndex(g => g.key === key);
  /** Whether something fits: in its area, on dry ground, off the paths and clear of everything else. */
  const fits = (n: number, g: Grand, x: number, z: number, scale: number, edge: number) => x > 3 && z > 3 && x < size - 3 && z < size - 3 && area(x, z) === n && known.deep(x, z) > edge
    && Math.min(old.path(x, z), added(x, z)) > Math.max(g.foot, 0.3) * scale + (g.layer === 2 ? 1.5 : g.foot > 2 ? 2.6 : 1.9) && shore(x, z) > g.foot * scale + 0.8 && clear(x, z, g.room * scale * 0.7, g.tall) && free(x, z, g.room * scale);

  // The gates stand across their path, the bridge at the river, and the other ruins beside the paths, where people would have built them. Some are lost in the wild.
  const way = along(NEW_DIRT[1]!, 24), onWay = (z: number) => way.reduce((best, p) => (Math.abs(p[1] - z) < Math.abs(best[1] - z) ? p : best));
  for (const z of GATES) { const [x] = onWay(z); put(lookOf('giants-ruin1'), x - 0.1, z); }
  put(lookOf('brook-ruin1'), ...BROKEN);
  const decks: Deck[] = [];
  for (const c of over) {
    if (c.kind === 'bridge') { put(lookOf(`brook-bridge${c.turn + 1}`), c.x, c.z); solids.push(...sidesOf(c.turn).map(([a, b, radius]) => ({ x: c.x + a, z: c.z + b, radius, of: found.at(-1)!.id }))); decks.push(bridgeAt(c.x, c.z, c.turn)); }
    if (c.kind !== 'steps') continue;
    // One stone after another from bank to bank, and a few on the grass that lead there.
    for (const side of [1, -1]) for (let i = side > 0 ? 0 : 1, ashore = 0; i < 9 && ashore < 3; i++) {
      const far = i * STONE.apart * side, off = (chance(i, found.length, 811) - 0.5) * 0.34, x = c.x - c.dz * far + c.dx * off, z = c.z + c.dx * far + c.dz * off;
      if (fresh(x, z) > 0.1) ashore++;
      put(lookOf(`step${1 + Math.floor(chance(i, found.length, 812) * 4)}`), x, z); decks.push({ x, z, cos: 1, sin: 0, long: 0, wide: STONE.wide, high: STONE.high });
    }
  }
  const lines = [...NEW_DIRT, ...NEW_STONES].flatMap(points => along(points, 6));
  if (!listsKnown()) AREAS.forEach(({ id }, n) => {
    const big = lookOf(`${id}-ruin1`), small = lookOf(`${id}-ruin2`), mine: { x: number; z: number }[] = found.filter(s => s.look === big);
    const beside = lines.filter(([x, z]) => area(x, z) === n).flatMap(([x, z], i) => [1, -1].map(side => { const far = 6 + 3 * chance(i, side + 2, 761), turn = chance(i, side + 2, 762) * 2 - 1, other = Math.sqrt(1 - turn * turn) * side; return { x: x + far * other, z: z + far * turn }; }));
    const box = AREAS[n]!.spots, lost = Array.from({ length: 400 }, (_, i) => { const [a, b, r] = box[i % box.length]!; return { x: a + (chance(i, n, 763) * 2 - 1) * r, z: b + (chance(i, n, 764) * 2 - 1) * r }; });
    for (const at of [...beside, ...lost]) {
      if (mine.length >= RUINS) break;
      if (mine.some(o => length(o.x - at.x, o.z - at.z) < RUINS_APART)) continue;
      const large = mine.length % 2 === 0 && id !== 'giants' && id !== 'brook', look = large ? big : small, g = GRANDS[look]!;
      if (!fits(n, { ...g, foot: large ? 3.4 : 2 }, at.x, at.z, 1, 4)) continue;
      put(look, at.x, at.z); mine.push(at);
    }
  });
  const log = lookOf('log'), stumps = AREAS.findIndex(a => a.id === 'shelves');
  for (let i = 0, logs = 0; i < 300 && logs < 5 && !listsKnown(); i++) { const x = 420 + chance(i, 1, 765) * 150, z = 430 + chance(i, 2, 766) * 170; if (fits(stumps, { ...GRANDS[log]!, foot: 5.5 }, x, z, 1, 6) && found.every(s => s.look !== log || length(s.x - x, s.z - z) > 40)) { put(log, x, z); logs++; } }
  if (!listsKnown()) AREAS.forEach(({ id, spots }, n) => {
    const { apart: gap, open: bare, small } = FILL[id] as { apart: number; open: number; small?: number };
    const west = Math.min(...spots.map(s => s[0] - s[2])) - 30, east = Math.max(...spots.map(s => s[0] + s[2])) + 30, north = Math.min(...spots.map(s => s[1] - s[2])) - 30, south = Math.max(...spots.map(s => s[1] + s[2])) + 30;
    for (const layer of [1, 2] as const) {
      const step = layer === 1 ? gap : small, list = GRANDS.map((g, look) => ({ g, look })).filter(({ g }) => g.area === id && g.layer === layer);
      if (!step || !list.length) continue;
      const sum = list.reduce((all, { g }) => all + g.often, 0);
      for (let z = Math.max(0, north), j = 0; z < Math.min(size, south); z += step, j++) for (let x = Math.max(0, west), i = 0; x < Math.min(size, east); x += step, i++) {
        const salt = 770 + n * 8 + layer * 4, a = x + chance(i, j, salt) * step, b = z + chance(i, j, salt + 1) * step;
        if (area(a, b) !== n || noise(a / 13 + 40, b / 13 + 40, 780 + n) < bare + (layer === 2 ? -0.1 : 0)) continue;
        // The same sort likes to stand together.
        let roll = (chance(i, j, salt + 2) * 0.55 + noise(a / 11, b / 11, 790 + n) * 1.2 - 0.375) * sum;
        roll = ((roll % sum) + sum) % sum;
        const pick = list.find(({ g }) => (roll -= g.often) < 0) ?? list[0]!, scale = pick.g.foot > 2 ? 0.86 + 0.26 * chance(i, j, salt + 3) : 0.82 + 0.36 * chance(i, j, salt + 3);
        if (fits(n, pick.g, a, b, scale, 1.5)) put(pick.look, a, b, scale);
      }
    }
  });
  // The brook is full of rocks, most of them close to the water.
  const brook = AREAS.findIndex(a => a.id === 'brook');
  /** How far the nearest way across is, and the ground that leads to it. */
  const across = (x: number, z: number) => over.reduce((least, c) => { const along = (x - c.x) * c.dx + (z - c.z) * c.dz, aside = Math.max(0, Math.abs((x - c.x) * c.dz - (z - c.z) * c.dx) - (west ? 8.4 : 6)); return Math.min(least, length(along, aside)); }, 99);
  const greats: { x: number; z: number; shape: number }[] = [];
  /** The shape whose like is furthest away, so that no two of a kind stand side by side. */
  const shapeAt = (x: number, z: number) => {
    const away = GREATS.map((_, n) => 60 + 20 * chance(Math.floor(x * 4), Math.floor(z * 4), 841 + n));
    for (const o of greats) away[o.shape] = Math.min(away[o.shape]!, length(o.x - x, o.z - z));
    return away.indexOf(Math.max(...away));
  };
  const rock = (x: number, z: number, big: number, room: number, shape = varied && big > BOULDER ? shapeAt(x, z) : undefined) => {
    const id = (varied ? BOULDERS : FIRST) + found.length, cell = Math.floor(z / CELL) * 1000 + Math.floor(x / CELL), list = byCell.get(cell), spot = { x, z, room, ruin: false };
    found.push({ id, kind: 'rock', x, z, radius: Math.min(WIDEST, 0.5 * big), size: big, ...(shape !== undefined && { shape }) });
    if (shape !== undefined) greats.push({ x, z, shape });
    if (list) list.push(spot); else byCell.set(cell, [spot]);
  };
  if (winding && !listsKnown()) {
    // Boulders as high as houses on both banks, most of them close to the water and in loose groups, with smaller ones that lean on them.
    const ways = (x: number, z: number) => Math.min(added(x, z), old.path(x, z));
    for (let z = west ? 184 : 366, j = 0; z < size - 4; z += 5.2, j++) for (let x = west ? 4 : 160, i = 0; x < 372; x += 5.2, i++) {
      const a = x + chance(i, j, 821) * 5.2, b = z + chance(i, j, 822) * 5.2, off = river(a, b), roll = chance(i, j, 823), shape = varied ? shapeAt(a, b) : 0, { wide, most } = GREATS[shape]!;
      if (area(a, b) !== brook || known.deep(a, b) < 2 || chance(i, j, 824) > (off < 9 ? 0.8 : 0.12 + 0.5 * noise(a / 14, b / 14, 825))) continue;
      const fitting = (big: number, w: number) => shore(a, b) >= w * 0.6 - 0.35 && ways(a, b) >= w * 0.75 + 1.5 && across(a, b) >= w * 0.75 + 1.4 && clear(a, b, w * 0.8, big) && free(a, b, w * 0.8);
      // `like`: how wide it is, as the size of an old boulder, which reached 0.84 tiles from its middle at size 1.
      let big = 2.3 + 2.2 * roll, like = big;
      if (varied) {
        // Some are small and some huge, more of those close to the water. One that has no room there is smaller.
        const grand = off < 9 ? Math.max(roll, chance(i, j, 834)) : roll;
        const first = Math.min(most, (grand < 0.33 ? 1.4 + 2.4 * grand : grand < 0.74 ? 2.2 + 3.6 * (grand - 0.33) : 3.9 + 6 * (grand - 0.74)) * 0.84 / wide);
        big = [1, 0.74, 0.52].map(share => first * share).find(size => size > BOULDER && fitting(size, size * wide / 0.84)) ?? 0; like = big * wide / 0.84;
        if (!big) continue;
      } else if (!fitting(big, like)) continue;
      rock(a, b, big, like * 0.72, varied ? shape : undefined);
      for (let k = 0; k < 3; k++) {
        const turn = chance(i * 7 + k, j, 826) * 2 - 1, other = Math.sqrt(1 - turn * turn) * (chance(i * 7 + k, j, 827) < 0.5 ? 1 : -1), little = 0.75 + 0.95 * chance(i * 7 + k, j, 828), far = like * 0.72 + little * 0.55, u = a + turn * far, v = b + other * far;
        if (chance(i * 7 + k, j, 829) < 0.62 && shore(u, v) > -0.3 && ways(u, v) > little + 1.2 && across(u, v) > little * 0.6 + 1.2 && clear(u, v, 1, 1) && free(u, v, little * 0.2)) rock(u, v, little, little * 0.6);
      }
    }
    // A few stand in the water, which runs around them.
    COURSE.forEach(([x, z], i) => {
      const off = west ? (chance(i, 1, 831) < 0.5 ? -1 : 1) * (1.95 + 0.4 * chance(i, 4, 835)) : (chance(i, 1, 831) - 0.5) * 2.6, before = COURSE[i - 1] ?? [x, z - 1], long = length(x - before[0], z - before[1]) || 1, a = x - (z - before[1]) / long * off, b = z + (x - before[0]) / long * off, big = west ? 0.55 + 0.55 * chance(i, 2, 832) : 0.7 + 0.75 * chance(i, 2, 832);
      if (chance(i, 3, 833) < 0.24 && area(a, b) === brook && shore(a, b) < (west ? -0.3 : -0.8) && across(a, b) > 3.4 && added(a, b) > 4 && length(a - BROKEN[0], b - BROKEN[1]) > 5 && free(a, b, big * 0.6 + 1.6)) rock(a, b, big, big * 0.7);
    });
  } else if (!listsKnown()) for (let z = 370, j = 0; z < 690; z += 3.4, j++) for (let x = 160, i = 0; x < 372; x += 3.4, i++) {
    const a = x + chance(i, j, 801) * 3.4, b = z + chance(i, j, 802) * 3.4, off = river(a, b), roll = chance(i, j, 803);
    if (area(a, b) !== brook || roll > (off < 5 ? 0.62 : 0.1 + 0.34 * noise(a / 12, b / 12, 804)) || added(a, b) < 2.4 || old.path(a, b) < 2.4) continue;
    const big = 0.7 + 1.15 * chance(i, j, 805) * chance(i, j, 806) + (off > 5 ? 0.25 : 0), wet = shore(a, b), ford = FORDS.some(f => length(a - f[0], b - f[1]) < 4.5);
    if ((wet < 0.5 && (ford || big > 1.1 || wet < -0.9)) || !clear(a, b, 1, 1) || !free(a, b, big * 0.75)) continue;
    const id = FIRST + found.length;
    rock(a, b, big, big * 0.75); found[id - FIRST] = { ...found[id - FIRST]!, radius: 0.5 * big };
  }

  const byChunk = new Map<number, Scenery[]>();
  for (const s of found) { const key = chunkOf(s), list = byChunk.get(key); if (list) list.push(s); else byChunk.set(key, [s]); }
  /** Whether something new stands here: nothing that was there before grows into it. */
  const taken = (s: Scenery) => !wasPurple(s) && !free(s.x, s.z, s.kind === 'oak' || s.kind === 'hollowtree' ? 1.4 : 0.3);
  const now = new Map<number, Scenery[]>();
  const wild: Wild = {
    ...old, shore, path, earthen, stony, woods, hollow, area, deep: known.deep, ...(winding && { decks, river: water }),
    scenery: (cx, cz) => {
      if (!inside(cx, cz)) return old.scenery(cx, cz).flatMap(s => turned(s) ?? []);
      const key = cz * 1000 + cx, there = now.get(key);
      if (there) return there;
      const all = [...old.scenery(cx, cz).flatMap(s => { const t = turned(s); return t && !taken(t) ? [t] : []; }), ...(byChunk.get(key) ?? [])];
      now.set(key, all);
      return all;
    },
  };
  const tiles = land.tiles.map((tile, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5;
    return shore(x, z) < -0.1 ? 'water' : tile === 'path' || path(x, z) < 1 ? 'path' : 'grass';
  }), scenery: Scenery[] = [];
  if (!listsKnown()) for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) scenery.push(...wild.scenery(cx, cz));
  return { ...land, tiles, scenery, wild, solids };
}
