// What shows who lives in a homeland (rules/countries.ts): their signs beside the way, more of them toward their camps, what belongs to each of their homes, and prints along their trails. Put down once, when a world begins, always in the same places.
import { around, countryAt, heartAt, insideOf, livesIn, LOOSE, planOf, type Country, type People, type Point } from '../countries';
import { campAt, onSite } from '../camps-land';
import { seeded } from '../map';
import { LANDMARK_RADIUS, type LandmarkLook } from '../things';
import type { Adventure } from '../adventure';
import { onClimbPath } from './off-paths';
import type { Feature } from './feature';

type Mark = readonly [look: LandmarkLook, x: number, z: number, turn?: number];
type AtHome = readonly (readonly [look: LandmarkLook, right: number, up: number, turn?: number])[];
interface Signs {
  /** Beside the way. The first is the one that nobody else has, and comes most often. */
  readonly signs: readonly LandmarkLook[];
  /** At each home, by how it looks on the screen: tiles to the right and up. */
  readonly home: AtHome;
  /** Along their trails, so many tiles apart. */
  readonly trail: LandmarkLook | null; readonly apart: number;
  /** Chosen by hand instead of `signs`. */
  readonly marks?: readonly Mark[];
}
export const PEOPLES: Readonly<Record<People, Signs>> = {
  cubs: {
    signs: ['clawtree', 'drygrass', 'thistles', 'thistle', 'deadwood'], trail: 'pawprints', apart: 2.6,
    home: [['burrow', 0, 3.4], ['drygrass', -2.6, 2.9], ['drygrass', 2.5, 3.1, 1], ['thistles', 3.9, 1], ['thistle', -3.7, 0.6], ['drygrass', -3.2, -2.4, 2], ['thistle', 3, -2.6]],
    marks: [
      // The first signs, far out: one scratched trunk on each side of the way, and prints across it.
      ['clawtree', 104.6, 466.4], ['clawtree', 94, 463], ['clawtree', 99, 449.6], ['clawtree', 82.6, 444.6], ['clawtree', 95.6, 430.4], ['clawtree', 88.6, 415], ['clawtree', 74, 394], ['clawtree', 83.6, 397.4],
      ['thistles', 101.8, 462], ['thistle', 93.4, 456.6], ['thistles', 90.4, 453], ['thistle', 97, 446.6], ['thistles', 87.4, 444.6], ['thistle', 94.4, 440.6], ['thistles', 93.6, 427], ['thistle', 80.4, 424.6], ['thistles', 87.8, 420.6], ['thistle', 77.6, 410.6], ['thistles', 83.6, 404], ['thistle', 73, 399.4],
      ['drygrass', 100.4, 458, 1], ['drygrass', 92, 449.6], ['drygrass', 96.6, 436, 2], ['drygrass', 90.6, 424, 1], ['drygrass', 79.6, 406.4], ['drygrass', 84.6, 410.6, 3],
      ['deadwood', 88.4, 457, 1], ['deadwood', 100, 434.6], ['deadwood', 74.4, 447.6, 1], ['deadwood', 92.6, 398, 1],
    ],
  },
  bees: { signs: ['honeystump', 'skep', 'honeystump', 'honeypot', 'honeysign'], trail: null, apart: 0, home: [['skep', -1.7, 3], ['skep', 1.5, 3.4], ['honeystump', 3.5, 1.4], ['flowerbed', -3.6, 0.8], ['honeypot', -2.9, -2.3], ['skep', 0, 4.4]] },
  nets: { signs: ['netline', 'netline', 'netrack', 'fishbarrel'], trail: 'bootprints', apart: 3, home: [['tent', -2, 3.2], ['netrack', 1.6, 3.4], ['fishbarrel', 3.4, 1.4], ['netline', -3.8, -0.6], ['fishbarrel', 3, 2.5]] },
  dancers: { signs: ['capcurl', 'smallcaps', 'capcurl', 'caps', 'bigcap'], trail: 'capcurl', apart: 7, home: [['dancering', 0, 0.2], ['bigcap', -2.6, 3.2], ['toadseat', 2, 3.2], ['toadseat', 3.5, 1.5], ['smallcaps', -3.8, 0.2], ['capcurl', 3.1, -2.3]] },
  shields: { signs: ['barkshield', 'barkshield', 'stakes', 'barkshield', 'whorl'], trail: 'bootprints', apart: 3, home: [['tent', 0, 3.6], ['barkshield', -2.2, 3], ['barkshield', 2.3, 3], ['barkshield', -3.8, 0.9], ['barkshield', 3.9, 0.9], ['stakes', -3, -2.4]] },
  imps: { signs: ['banner', 'drum', 'banner', 'stakes', 'banner', 'crates'], trail: 'bootprints', apart: 2.8, home: [['hut', -1.8, 3.6], ['cookpot', 1.8, 2.8], ['logseat', 3.7, 1.2], ['drum', -3.9, 0.9], ['banner', 0.3, 4.2], ['laundry', 3.6, 3.6]] },
  watch: { signs: ['paving', 'stump', 'paving', 'rack', 'leaner', 'paving'], trail: 'paving', apart: 5, home: [['tent', -1.8, 3.3], ['rack', 1.8, 3.2], ['paving', 0, 0.4], ['restfire', 3.6, 1.2], ['leaner', -3.8, 1], ['paving', -2.2, -2.2, 1]] },
  pandas: { signs: ['bamboo', 'bamboo', 'bamboobits', 'bamboo'], trail: 'pawprints', apart: 2.8, home: [['bamboo', -2.3, 3.2], ['bamboo', 2.2, 3.5], ['bamboo', 3.9, 1.4], ['bamboobits', -2.8, -1.8], ['bamboobits', 2, -2.6, 1], ['bamboo', -4, 0.9]] },
  band: { signs: ['drum', 'banner', 'horn', 'banner'], trail: null, apart: 0, home: [['horn', -2.2, 2.8], ['drum', 2.2, 2.9], ['banner', 0, 3.7]] },
  flock: { signs: ['woolpost'], trail: null, apart: 0, home: [['woolpost', -2.5, 2.6], ['woolpost', 3, 1.8], ['roundbed', 0, 0.6]] },
  moles: { signs: ['molehill', 'molehill', 'leaner'], trail: null, apart: 0, home: [['molehill', -2.5, 2.8], ['molehill', 2.7, 2.4], ['molehill', 3.4, -1.6]] },
};
/** What the small groups elsewhere have with them: just enough to see why they stopped there. */
const AT_LOOSE: Readonly<Record<string, AtHome>> = {
  supper: [['cookpot', 0, 2.8], ['logseat', -2.3, 2], ['logseat', 2.4, 1.9, 1], ['bedroll', -3.6, 0.2]], pier: [['netrack', -1.8, 3], ['fishbarrel', 1.5, 3.1], ['fishbarrel', 2.5, 2.6], ['boat', 3.9, -0.4]],
  ring: [['dancering', 0, 0.2], ['bigcapred', -2.5, 3], ['bigcap', 2.5, 3]], lair: [['burrow', 0, 3.4], ['drygrass', -2.6, 2.6], ['drygrass', 2.7, 2.8, 1], ['deadwood', 3.8, -0.4]],
};
/** Signs stand in squares this wide, at most one in each, so far from the middle of the way. On average every third square at the edge has one, and two of three beside a camp. */
const SQUARE = 6, BESIDE = { from: 2.3, to: 6.5 }, SHARE = { edge: 0.3, heart: 0.72, up: 0.3 } as const;
/** No sign is this close to somebody else's thing, and none at all this close to a puzzle. On the mountain, where the ways are narrow, people can walk around each on every side. A camp's own ground stays as it is laid out, because one sign could shut its way in. */
const CLEAR = { camp: 1.5, yard: 16, thing: 1.4, puzzle: 10, around: 1.1 } as const;
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Behind these is a boss in a yard of its own, which isn't part of their ground. */
const YARDS: ReadonlySet<string> = new Set(['barracks', 'larder']);
/** These lie on the ground, so that they may be on the way too. */
const lies = (look: LandmarkLook) => look === 'pawprints' || look === 'bootprints';

function inhabit(adventure: Adventure, countries: readonly Country[]) {
  const { land } = adventure, { wild } = land.map, stood: { x: number; z: number; r: number }[] = [];
  const others = [...adventure.things.values()].filter(t => t.kind !== 'pickup' && !t.kind.startsWith('wild_')).map(t => ({ x: t.x, z: t.z, r: t.kind === 'garden' || t.kind === 'cairns' ? CLEAR.puzzle : CLEAR.thing }));
  const way = (x: number, z: number) => Math.min(wild?.path(x, z) ?? 99, (wild?.earthen ?? wild?.path)?.(x, z) ?? 99);
  const atCamp = (o: { x: number; z: number }, r: number) => { const site = campAt(land.map, o.x, o.z, r + CLEAR.yard); return !!site && (YARDS.has(site.id) || campAt(land.map, o.x, o.z, r + CLEAR.camp) !== null); };
  const put = (look: LandmarkLook, x: number, z: number, turn = 0, up = false) => {
    const r = LANDMARK_RADIUS[look], mark = lies(look), wide = Math.max(r, mark ? 0.3 : 0.6);
    const spot = (mark ? [{ x, z }] : around(x, z)).find(o => land.isFree(o.x, o.z, r + (up && !mark ? CLEAR.around : 0.1)) && !(up && !mark && onClimbPath(land, o, r)) && (mark || !atCamp(o, r)) && !stood.some(s => Math.hypot(s.x - o.x, s.z - o.z) < s.r + (mark ? 0 : wide + 0.3)) && !others.some(t => Math.hypot(t.x - o.x, t.z - o.z) < t.r + (mark ? 0 : r)) && (mark || up || way(o.x, o.z) > r + 1.5));
    if (!spot) return;
    if (!mark && !up) for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) adventure.clearGround(spot.x + dx, spot.z + dz);
    adventure.add('landmark', r2(spot.x), r2(spot.z), { look, turn }); stood.push({ ...spot, r: wide });
  };
  const atHome = (x: number, z: number, all: AtHome, up = false) => { for (const [look, right, high, turn] of all) { const at = onSite({ x, z }, [right, high]); put(look, at.x, at.z, turn, up); } };
  const along = (trail: readonly Point[], look: LandmarkLook, apart: number) => {
    for (let i = 1, left = 0.6; i < trail.length; i++) {
      const [a, b] = trail[i - 1]!, [c, d] = trail[i]!, long = Math.hypot(c - a, d - b) || 1;
      // Prints look in one of four ways, whichever is closest to how the trail runs. What stands goes beside it.
      for (; left < long; left += apart) { const off = lies(look) ? 0 : 1.9; put(look, a + (c - a) * left / long + (d - b) / long * off, b + (d - b) * left / long - (c - a) / long * off, ((Math.round(Math.atan2(c - a, d - b) / (Math.PI / 2)) % 4) + 4) % 4); }
      left -= long;
    }
  };
  for (const { id, x, z } of LOOSE) atHome(x, z, AT_LOOSE[id] ?? []);
  for (const country of countries) {
    const { signs, home, trail, apart, marks } = PEOPLES[country.id], up = !!country.up, homes = livesIn(country), { trails } = planOf(country), random = seeded(country.id.length * 977 + Math.round(country.ground[0]![0] * 31 + country.ground[0]![1]) + 100_000);
    for (const [look, x, z, turn] of marks ?? []) put(look, x, z, turn);
    for (const [x, z] of homes) atHome(x, z, home, up);
    for (const line of trails) if (trail) along(line, trail, apart);
    if (marks) continue;
    let n = 0;
    const boxes = country.ground.reduce((b, [x, z, r]) => [Math.min(b[0]!, x - r), Math.min(b[1]!, z - r), Math.max(b[2]!, x + r), Math.max(b[3]!, z + r)], [999, 999, -999, -999]);
    for (let b = boxes[1]!; b < boxes[3]!; b += SQUARE) for (let a = boxes[0]!; a < boxes[2]!; a += SQUARE) {
      const x = a + random() * SQUARE, z = b + random() * SQUARE, chance = random(), turn = Math.floor(random() * 4), heart = heartAt(land.map, x, z);
      if (insideOf(country, x, z) < 0 || countryAt(land.map, x, z) !== country || chance > (up ? SHARE.up : 1) * (SHARE.edge + (SHARE.heart - SHARE.edge) * heart)) continue;
      const from = way(x, z);
      if (!up && (from < BESIDE.from || from > BESIDE.to)) continue;
      const look = signs[n++ % signs.length]!;
      put(look, x, z, look === 'paving' || look === 'bamboo' || look === 'bamboobits' || look === 'honeystump' ? turn : 0, up);
    }
  }
}

const PUT = 'homelands';
export const homelands: Feature = {
  gear: true,
  open(adventure) {
    const { countries } = adventure.land.map;
    if (!countries || adventure.recall(PUT)) return;
    inhabit(adventure, countries);
    adventure.remember(PUT, true);
  },
};
