// Runs before every file of tests. Making a land takes up to seven seconds, and nobody changes one, so each is made once for a file.
// The large ones that many files stand on are even made only once for all of them: the first file that needs one writes it down as the build does for the page
// (server/land-file.ts), and the others read that. The tests of the lands themselves (lands-….test.ts) always make them, and lands-ahead.test.ts compares the two.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, inject } from 'vitest';
import { LANDS, WORLDS, type LandName } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { readLand, writeLand } from '../src/server/land-file';

/** Every new world asks its land about the same spots, thousands of times, and the answers never change. So the latest ones are kept, each in the one place that its spot has in the list. */
const SPOTS = 2 ** 20, spot = new Float64Array(2), bits = new Uint32Array(spot.buffer);
function remembered(of: (x: number, z: number) => number) {
  const xs = new Float64Array(SPOTS).fill(NaN), zs = new Float64Array(SPOTS), answers = new Float64Array(SPOTS);
  return (x: number, z: number) => {
    spot[0] = x; spot[1] = z;
    let at = Math.imul(bits[0]! ^ Math.imul(bits[1]!, 0x9e3779b1) ^ Math.imul(bits[2]!, 0x85ebca6b) ^ Math.imul(bits[3]!, 0xc2b2ae35), 0x27d4eb2f);
    at = (at ^ at >>> 15) & SPOTS - 1;
    if (xs[at] !== x || zs[at] !== z) { answers[at] = of(x, z); xs[at] = x; zs[at] = z; }
    return answers[at]!;
  };
}

const lands = LANDS as Record<LandName, () => WorldMap>, SHARED: ReadonlySet<LandName> = new Set([WORLDS.divided, WORLDS.intro, WORLDS.gear, WORLDS.prototype]);
const itself = /[\\/]lands-[^\\/]*$/.test(expect.getState().testPath ?? '');
for (const [name, make] of Object.entries(lands) as [LandName, () => WorldMap][]) {
  let land: WorldMap | undefined;
  const shared = () => {
    const file = join(inject('landsMade'), name);
    // The functions of the file ask LANDS for this land, so it has to be the real one meanwhile.
    lands[name] = make;
    try {
      // Under a name of its own first, so that nobody reads half of it.
      if (!existsSync(file)) { const mine = `${file}.${process.pid}`; writeFileSync(mine, writeLand(name)); renameSync(mine, file); }
      const map = readLand(name, readFileSync(file));
      // Only a land that was made whole knows what stands in one chunk, and next to no test asks for that.
      let whole: WorldMap | undefined;
      return { ...map, wild: { ...map.wild!, shore: remembered(map.wild!.shore), path: remembered(map.wild!.path), scenery: (cx: number, cz: number) => (whole ??= make()).wild!.scenery(cx, cz) } };
    } finally { lands[name] = once; }
  }, once = () => (land ??= SHARED.has(name) && !itself ? shared() : make());
  lands[name] = once;
}
