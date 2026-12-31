// Finds the ways that src/client/ways-ahead.ts reads. See ways.mjs.
import { writeFileSync } from 'node:fs';
import { Route } from '../src/client/route';
import { readWays } from '../src/client/ways-ahead';
import { LANDS, STAYED, WORLDS, type LandName } from '../src/rules/lands';
import { goalPlaces, landWithDoorsOpen, marketStops } from '../tests/goal-places';

interface Spot { x: number; z: number }
const text = (s: Spot) => `${Math.round(s.x * 100)} ${Math.round(s.z * 100)}`, tile = (s: Spot) => `${Math.floor(s.x)} ${Math.floor(s.z)}`;
/** Only the steps where it turns. */
const cornersOf = (steps: readonly Spot[]) => steps.filter((s, i) => { const a = steps[i - 1], b = steps[i + 1]; return !a || !b || Math.abs((s.x - a.x) * (b.z - s.z) - (s.z - a.z) * (b.x - s.x)) > 1e-6; });

export function writeWays() {
  const all = [STAYED, 'camped-3' as const, WORLDS.divided].map(name => `  '${name}': [\n${waysOn(name).map(t => `    '${t}',`).join('\n')}\n  ],\n`);
  writeFileSync('src/client/ways-data.ts', `// Made by "npm run ways" (scripts/ways.ts). Don't change it by hand.\nimport type { WaysText } from './ways-ahead';\n\nexport const WAYS: WaysText = {\n${all.join('')}};\n`);
}
function waysOn(name: LandName): string[] {
  const land = landWithDoorsOpen(LANDS[name]()), { door, arrives, gate } = marketStops(land.map), search = (from: Spot, to: Spot) => {
    const route = new Route(land, from, to);
    while (!route.found) route.search(1000);
    if (!route.arrives) throw new Error(`No way from ${text(from)} to ${text(to)}`);
    return cornersOf(route.steps);
  };
  const lines: Spot[][] = [], texts: string[] = [];
  const add = (corners: Spot[], on = '') => { lines.push(corners); texts.push(`${on}:${corners.map(text).join(' ')}`); };
  add([...search(door, arrives), ...search(arrives, gate).slice(1)]);
  for (const [from, spot] of Object.entries(goalPlaces(land))) {
    const steps = search(spot, door), ways = readWays(texts), on = new Map<string, [number, number]>();
    ways.forEach((way, w) => { const places = new Map(way.steps.map((s, i) => [tile(s), i])); lines[w]!.forEach((c, i) => { if (places.has(tile(c))) on.set(tile(c), [w, i]); }); });
    // It ends where it first comes to a corner of one that is there already.
    const meets = steps.findIndex(s => on.has(tile(s))), at = meets < 0 ? undefined : on.get(tile(steps[meets]!))!;
    if (!at) add([...steps, door], '0 0');
    else if (meets > 0) add([...steps.slice(0, meets), lines[at[0]]![at[1]]!], at.join(' '));
    console.log(from, texts.length, 'ways');
  }
  return texts;
}
