// Plans the homelands, see countries.mjs. A home goes wherever the rules for homes allow one, closer together toward the camps. Then the shortest trails join them to the closest camp, around water, rocks and puzzles.
import { readFileSync, writeFileSync } from 'node:fs';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CAMP_SITES, campAt, entranceOf } from '../src/rules/camps-land';
import { CLIMB_FREE, CLIMB_HOMES } from '../src/rules/climb';
import { STEP_MS } from '../src/rules/config';
import { around, COUNTRIES, insideOf, LOOSE, type Country, type Point } from '../src/rules/countries';
import { densOf } from '../src/rules/features/combat';
import { openTrail } from '../src/rules/features/guide';
import { GRANDS } from '../src/rules/areas-map';
import { FIRST_PLANNED } from '../src/rules/countries-first';
import { beforeCountries } from '../src/rules/lands';
import type { Scenery, WorldMap } from '../src/rules/map';
import { fromMountain } from '../src/rules/mountain';
import { World } from '../src/rules/world';

type Spot = { x: number; z: number };
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z), r1 = (n: number) => Math.round(n * 10) / 10;
/** `path` only knows ways that are close, and says more than 80 for everywhere else. */
/** Homes are so far apart beside a camp, and at the edge of a homeland. Each stands so far from the way, and so far inside. */
const APART = { near: 12, edge: 21, up: 11 }, WAY = { from: 6, to: 90 }, INSIDE = 7;
/** So many homes at most on the mountain, as many as its hunting grounds had. In the valley as many as on the last land, because Becca wants no more enemies in the Mushroom Hollow than there were. */
const MOST = { up: 7 };
/** At most this share of a home may be behind something large, within so many tiles of its middle. */
const HIDDEN = 0.22, SEEN = 3.2;
/** What a step costs off the way, on it, and through a tree that then goes. */
const COST = { ground: 1, way: 0.45, tree: 2.6 };

/** Every fir of the mountain's picture. */
const FIRS = Object.values(JSON.parse(readFileSync('src/client/view/mountain/climb.json', 'utf8')) as Record<string, { trees?: { plants: [number, number][] } }>).flatMap(area => area.trees?.plants ?? []).map(([u, v]) => fromMountain(u, v));

/** How far the picture of each large thing reaches from its foot: left, down, right and up on the screen. */
const PICTURES = new Map(Object.values(JSON.parse(readFileSync('src/client/view/areas/sheets.json', 'utf8')) as Record<string, { cards: Record<string, number[][]> }>).flatMap(sheet => Object.entries(sheet.cards).map(([key, parts]) => [key, parts[0]!.slice(4, 8) as [number, number, number, number]] as const)));

export function writeCountries() {
  // Trees and bushes go where somebody lives (`withCountries`), so the rules for homes don't see any in a homeland.
  const whole = beforeCountries(), goes = (s: Scenery) => s.shape === undefined && s.kind !== 'grand' && s.kind !== 'rock', here = (s: Scenery) => goes(s) && (COUNTRIES.some(c => !c.up && insideOf(c, s.x, s.z) > 0) || LOOSE.some(l => far(l, s) < 14)), gone = new Set(whole.scenery.filter(here).map(s => s.id));
  const keep = () => {}, map: WorldMap = { ...whole, countries: COUNTRIES.map(c => ({ ...c, plan: c.plan ?? { homes: [], trails: [] } })), scenery: whole.scenery.filter(s => !gone.has(s.id)), solids: (whole.solids ?? []).filter(s => s.of === undefined || !gone.has(s.of)), wild: { ...whole.wild!, scenery: (x, z) => whole.wild!.scenery(x, z).filter(s => !here(s)) } }, world = new World(map);
  let now = 1e12, n = 7;
  const a = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: keep, failed: (what: string, e: Error) => console.log(what, e.message), keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } } as never, false, true);
  openTrail(a, 'done');
  a.joined(world.join('Ann', 0));
  for (let i = 0; i < 40; i++) { now += STEP_MS; world.step(STEP_MS); a.step(); }
  // The rules for homes are private to Dens, because nothing in the game may go around them.
  const dens = densOf(a)!.finish() as unknown as { isGood(at: Spot, inHollow: boolean): boolean; isGoodUp(at: Spot): boolean; isLonely(at: Spot, onTrail: boolean, made: unknown): boolean; byPost(at: Spot): boolean; made(): unknown };
  const made = dens.made(), { land } = a, wild = map.wild!, hollowAt = (at: Spot) => (wild.hollow?.(at.x, at.z) ?? 0) >= 1;
  const fits = (at: Spot) => dens.isGood(at, hollowAt(at)) && dens.isLonely(at, false, made) && !dens.byPost(at);
  const grand = whole.scenery.filter(s => s.kind === 'grand');
  /** A home and all that stands around it needs its room beside ruins, and beside the feet of trunks. */
  const hasRoom = (at: Spot) => !grand.some(g => { const { key, foot } = GRANDS[g.look!]!; return far(g, at) < (key.includes('-ruin') ? 8.5 : foot > 2 ? foot + 2.8 : 0); });
  const suits = (at: Spot) => fits(at) && hasRoom(at) && hidden(at) < HIDDEN && isOpen(at);
  const things = [...a.things.values()], off = things.filter(t => ['garden', 'cairns', 'shrine', 'waystone', 'ruin', 'chest', 'mender', 'mushroom_cook'].includes(t.kind)).map(t => ({ x: t.x, z: t.z, r: t.kind === 'garden' ? 9 : t.kind === 'cairns' ? 8 : 3.5 }));
  const loose = LOOSE.map(l => ({ id: l.id, at: around(l.x, l.z, 14).find(fits) }));
  console.log('loose', JSON.stringify(loose));
  const out: Record<string, { homes: Point[]; trails: Point[][] }> = {};
  for (const country of COUNTRIES) {
    // The homes that people know already stay, as far as they still suit, and a homeland without any change keeps its trails too.
    const last = FIRST_PLANNED[country.id]!, kept = last.homes.flatMap(([x, z]) => around(x, z, 3).find(suits) ?? []);
    if (country.up || last.homes.every(([x, z]) => kept.some(k => k.x === x && k.z === z))) { out[country.id] = last; console.log(country.id, 'as before'); continue; }
    const camps = CAMP_SITES.filter(site => country.camps.includes(site.id)), toCamp = (at: Spot) => Math.min(...camps.map(c => far(c, at)));
    const homes = country.up ? up(country) : valley(country, toCamp, kept);
    out[country.id] = { homes: homes.map(h => [r1(h.x), r1(h.z)]), trails: country.up ? [] : trailsOf(homes, camps.map(entranceOf)) };
    console.log(country.id, homes.length, 'homes', out[country.id]!.trails.length, 'trails', homes.map(h => `${Math.round(h.x)},${Math.round(h.z)}`).join(' '));
  }
  writeFileSync('src/rules/countries-data.ts', `// Made by "npm run countries" (scripts/countries.ts) from COUNTRIES in countries.ts. Once people play on a land with it, never change it: a newer plan needs a new land.
import type { People, Plan } from './countries';

export const PLANNED: { readonly [P in People]?: Plan } = {
${Object.entries(out).map(([id, plan]) => `  ${id}: {\n    homes: ${JSON.stringify(plan.homes)},\n    trails: [${plan.trails.map(t => JSON.stringify(t)).join(', ')}],\n  },`).join('\n')}
};
`);

  /** Which share of a home is behind large things, whose pictures are about round. */
  function hidden(at: Spot): number {
    const near = grand.flatMap(g => { const picture = PICTURES.get(GRANDS[g.look!]!.key), dx = g.x - at.x, dz = g.z - at.z; return picture && far(g, at) < 24 ? [{ picture, right: 0.743 * dx - 0.669 * dz, down: 0.669 * dx + 0.743 * dz }] : []; });
    let all = 0, behind = 0;
    for (let a = -SEEN; a <= SEEN; a += 0.4) for (let b = -SEEN; b <= SEEN; b += 0.4) {
      if (Math.hypot(a, b) > SEEN) continue;
      all++;
      // A tile down the screen is 0.766 of one up it.
      if (near.some(({ picture: [l, low, r, high], right, down }) => down > b && ((a - right - (l + r) / 2) / ((r - l) / 2)) ** 2 + (((down - b) * 0.766 - (low + high) / 2) / ((high - low) / 2)) ** 2 < 1)) behind++;
    }
    return behind / all;
  }
  /** Whether people can walk away from a spot, so that nobody lives inside the walls of a ruin. */
  function isOpen(at: Spot): boolean {
    const seen = new Set(['0,0']), open: [number, number][] = [[0, 0]];
    for (const [i, k] of open) for (const [p, q] of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]] as const) {
      const spot = { x: at.x + p / 2, z: at.z + q / 2 }, key = `${p},${q}`;
      if (seen.has(key) || !land.isFree(spot.x, spot.z, 0.4)) continue;
      if (far(spot, at) > 12) return true;
      seen.add(key); open.push([p, q]);
    }
    return false;
  }
  /** How many firs of the mountain's picture hide a spot: those just below it on the screen. */
  function behind(at: Spot): number {
    return FIRS.filter(f => { const dx = f.x - at.x, dz = f.z - at.z, right = 0.743 * dx - 0.669 * dz, down = 0.669 * dx + 0.743 * dz; return Math.abs(right) < 2.4 && down > -0.5 && down < 7.5; }).length;
  }
  function up(country: Country): Spot[] {
    const all = [...CLIMB_HOMES.map(h => h.at), ...[...CLIMB_FREE.values()].flat()].filter(at => insideOf(country, at.x, at.z) > 0 && dens.isGoodUp(at) && !dens.byPost(at)), [x, z] = country.ground[0]!, here: Spot[] = [];
    for (const at of all.sort((p, q) => far(p, { x, z }) + behind(p) * 14 - far(q, { x, z }) - behind(q) * 14)) if (here.length < MOST.up && here.every(o => far(o, at) >= APART.up)) here.push(at);
    return here;
  }
  function valley(country: Country, toCamp: (at: Spot) => number, kept: readonly Spot[]): Spot[] {
    const all: { at: Spot; worth: number }[] = [], here: Spot[] = [...kept], most = FIRST_PLANNED[country.id]!.homes.length;
    for (const [x, z, r] of country.ground) for (let b = -r; b <= r; b += 2) for (let c = -r; c <= r; c += 2) {
      const at = { x: x + c + a.random(), z: z + b + a.random() }, way = Math.min(wild.path(at.x, at.z), (wild.earthen ?? wild.path)(at.x, at.z));
      if (insideOf(country, at.x, at.z) < INSIDE || way < WAY.from || way > WAY.to || !suits(at)) continue;
      // Close to the way, so that people see them, and close to a camp.
      all.push({ at, worth: toCamp(at) + Math.min(30, way) * 0.9 + a.random() * 14 });
    }
    for (const { at } of all.sort((p, q) => p.worth - q.worth)) if (here.length < most && here.every(o => far(o, at) >= Math.min(APART.edge, APART.near + Math.max(0, toCamp(at) - 30) * 0.3))) here.push(at);
    return here;
  }
  function trailsOf(homes: readonly Spot[], doors: readonly Spot[]): Point[][] {
    const done: Spot[] = [...doors], left = [...homes], trails: Point[][] = [];
    while (left.length) {
      left.sort((p, q) => Math.min(...done.map(d => far(d, p))) - Math.min(...done.map(d => far(d, q))));
      const home = left.shift()!, goals = [...done].sort((p, q) => far(p, home) - far(q, home)).slice(0, 3);
      const found = goals.map(g => ({ g, way: walk(g, home) })).filter(f => f.way).sort((p, q) => p.way!.cost - q.way!.cost)[0];
      done.push(home);
      if (found && found.way!.cost < 70) trails.push(found.way!.line);
    }
    return trails;
  }
  /** What a step onto a tile costs, or Infinity. Trees and bushes go where a trail runs, so only what stays is in its way. */
  function costAt(x: number, z: number): number {
    const at = { x, z }, tile = map.tiles[Math.floor(z) * map.size + Math.floor(x)];
    if (tile === 'water' || tile === undefined || campAt(map, x, z, 1) || off.some(t => far(t, at) < t.r)) return Infinity;
    if (Math.min(wild.path(x, z), (wild.earthen ?? wild.path)(x, z)) < 1) return land.isFree(x, z, 0.4) ? COST.way : Infinity;
    if (!land.isFree(x, z, 0.7)) return Infinity;
    return whole.wild!.scenery(Math.floor(x / 8), Math.floor(z / 8)).some(s => goes(s) && far(s, at) < 1.8) ? COST.tree : COST.ground;
  }
  function walk(from: Spot, to: Spot): { line: Point[]; cost: number } | null {
    const key = (x: number, z: number) => z * 1000 + x, start = { x: Math.round(from.x), z: Math.round(from.z) }, end = { x: Math.round(to.x), z: Math.round(to.z) };
    const cost = new Map([[key(start.x, start.z), 0]]), before = new Map<number, number>(), open = [{ ...start, f: 0 }], shut = new Set<number>(), known = new Map<number, number>();
    while (open.length) {
      let best = 0; for (let i = 1; i < open.length; i++) if (open[i]!.f < open[best]!.f) best = i;
      const here = open.splice(best, 1)[0]!, k = key(here.x, here.z);
      if (shut.has(k)) continue;
      shut.add(k);
      if (here.x === end.x && here.z === end.z) {
        const line: Spot[] = []; for (let p: number | undefined = k; p !== undefined; p = before.get(p)) line.unshift({ x: p % 1000, z: Math.floor(p / 1000) });
        return { line: bends(line, from, to), cost: cost.get(k)! };
      }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const x = here.x + dx, z = here.z + dz, q = key(x, z);
        if (shut.has(q) || far({ x, z }, from) + far({ x, z }, to) > far(from, to) * 1.6 + 16) continue;
        let price = known.get(q); if (price === undefined) known.set(q, price = far({ x, z }, end) < 2 || far({ x, z }, start) < 4 ? COST.ground : costAt(x + 0.5, z + 0.5));
        const sum = cost.get(k)! + price * Math.hypot(dx, dz);
        if (sum < (cost.get(q) ?? Infinity)) { cost.set(q, sum); before.set(q, k); open.push({ x, z, f: sum + far({ x, z }, end) * COST.way }); }
      }
    }
    return null;
  }
  /** Only the corners that matter, each a little off, so that no trail runs straight along the tiles. */
  function bends(line: readonly Spot[], from: Spot, to: Spot): Point[] {
    const kept: Spot[] = [], cut = (p: number, q: number) => {
      const s = line[p]!, e = line[q]!; let most = 1.1, at = -1;
      for (let i = p + 1; i < q; i++) { const o = line[i]!, d = Math.abs((e.x - s.x) * (s.z - o.z) - (s.x - o.x) * (e.z - s.z)) / (far(s, e) || 1); if (d > most) { most = d; at = i; } }
      if (at > 0) { cut(p, at); kept.push(line[at]!); cut(at, q); }
    };
    cut(0, line.length - 1);
    const spots = [from, ...kept.map(k => ({ x: k.x + 0.5, z: k.z + 0.5 })), to], all: Point[] = [];
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i]!; all.push([r1(s.x), r1(s.z)]);
      const e = spots[i + 1], long = e ? far(s, e) : 0;
      if (e && long > 9) { const side = (a.random() - 0.5) * 2.4, x = (s.x + e.x) / 2 - (e.z - s.z) / long * side, z = (s.z + e.z) / 2 + (e.x - s.x) / long * side; if (costAt(x, z) < 2) all.push([r1(x), r1(z)]); }
    }
    return all;
  }
}
