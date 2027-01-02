// What bursts around someone without a weapon: the Firecracker, the Clover Boots, a borrowed move of the Buckle and the bursts of tags. Only in worlds with gear.
// Each is made of the same living fire, lightning and air as everything else (pack/fx.ts, view/wind/burst.ts), and never of a flat ring. The ring of a dash is the slash of its element instead (`ring` in pack/flying-slash.ts). One burst with several elements is still one burst.
import * as THREE from 'three';
import type { BuckleNews } from '../../../rules/features/buckle';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { FeatureView, Scene } from './scene';
import { tuned } from '../../tune';
import { PIECES } from '../../makings/matter';
import { gale, galeLasts, type GaleOf } from '../wind/gale';
import { airOf } from '../wind/wind';
import { actor, hush, isQuiet } from '../../others';

type Made = NonNullable<BuckleNews['element']>;
/** ends: how long the air is on its way, in milliseconds. size: of the fire in the middle. */
const BURST = { ends: 260, size: 1.15 };
/** The Firecracker goes off as many small bangs, from the middle outward. many: for each tile it reaches. over: until the last one, in milliseconds. size and wide: of each, wide in tiles. */
const BANGS = { many: 4.2, over: 230, size: 0.45, wide: 0.55 };
/** Nearly all around. A burst that is quite round would get a ring of wind as its front (view/wind/burst.ts). */
const OPEN = Math.PI * 0.99;
/** The Seed Pod without an element: a puff of pollen in the same living way as fire (`puff` in pack/fx.ts), with a few shells of its husk and seeds on down that float after it. Of these: how many in the first bang and in each small one after it, how fast, how big and in which colors. */
const POD = {
  husk: { sort: 'petal', many: [8, 0], fast: 2.6, size: 1.9, colors: [0x6f9c50, 0x8fb866] }, seed: { sort: 'wool', many: [5, 1], fast: 2.4, size: 0.9, colors: [0xfffdf0, 0xfff0c4] },
} as const;
/** How big the puff in the middle is, and each small one. */
const PUFF = [0.85, 0.4] as const;
const POD_AIR = [new THREE.Color(0xfbffe9), new THREE.Color(0xb9d98a)] as const;
/** Around and outward in turn, so that no two bangs in a row are close together. */
const TURN = 2.39996;
/** Wind on boots is no thin ring but a whirl of air (view/wind/gale.ts). carries: how many leaves go along, and dust: how much of the ground. */
const GALE = tuned('leather_boots', 'Wind where a dash ends', { runs: 280, fades: 300, strokes: 5, turns: 3, wide: 0.23, strong: 0.95, carries: 1.1, dust: 9 }, {
  runs: ['How long it runs outward, ms', 100, 900], fades: ['How long it takes to go, ms', 50, 900], strokes: ['How many broad strokes', 1, 12], turns: ['How far they bend around', 0, 6], wide: ['How broad they are', 0.05, 0.8], strong: ['Strength', 0, 1], carries: ['Leaves', 0, 3], dust: ['Dust', 0, 30],
});
/** The dust that it lifts. */
const DUST = [0xe9dcc0, 0xd8c49c];
/** Its light and its shade. */
const AIR = [new THREE.Color(0xf6fffc), new THREE.Color(0x9fdcd2)] as const;
/** A place, or somebody who it goes along with. */
type At = { readonly x: number; readonly z: number };
interface Bang { at: number; /** x and z are from there. */ of: At; x: number; z: number; /** null: of a Seed Pod without one. */ element: Made | null; /** Somebody else's. */ quiet: boolean }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), elements = elementsOf(game), air = airOf(game);
  /** What came since the last picture. The server sends one for each element of a burst. */
  let fresh: BuckleNews[] = [], bangs: Bang[] = [], gales: (GaleOf & { quiet: boolean })[] = [];
  /** The living part of an element, or false if it is all air. */
  const alive = (element: Made, of: At, x: number, z: number, size: number, r: number) => {
    if (element !== 'fire' && element !== 'lightning') return false;
    elements.drawn.push({ element, ms: 1800, draw: fx => { fx.open(element, () => ({ x: of.x + x, y: 0.45, z: of.z + z }), null, size, r, []); } });
    return true;
  };
  /** n: 0 for the first bang of a Seed Pod without an element, and 1 for a small one. */
  const pod = (n: 0 | 1, of: At, dx: number, dz: number, reach: number) => {
    elements.drawn.push({ element: 'pollen', ms: 1800, draw: fx => { fx.puff(() => ({ x: of.x + dx, y: 0.35, z: of.z + dz }), PUFF[n], reach); } });
    for (const { sort, many, fast, size, colors } of Object.values(POD)) { const own = PIECES[sort]; air.bits?.fling({ ...own, size: [own.size[0] * size, own.size[1] * size] }, many[n], of.x + dx, of.z + dz, 0, Math.PI, fast * reach, colors, n ? 0.25 : 0.5, 0.2); }
  };
  /** Where this person is drawn, now and later, so that a burst stays underneath whoever walks on. */
  const under = (who: number, x: number, z: number): At => { let last: At = { x, z }; const now = () => (last = game.people.get(who)?.shown ?? last); return { get x() { return now().x; }, get z() { return now().z; } }; };
  const begin = (all: readonly BuckleNews[], now: number) => {
    const { by, reach, heals, pops } = all[0]!, of: At = pops ? under(by, all[0]!.x, all[0]!.z) : { x: all[0]!.x, z: all[0]!.z }, { x, z } = of, own = all.flatMap(m => m.element ?? []), made: readonly Made[] = own.length ? own : [heals ? 'life' : 'wind'], husk = pops === true && !own.length;
    if (all[0]!.rings) {
      const others = made.filter(e => e !== 'wind'); if (others.length) air.slashes?.ring(others, x, z, reach, now); if (others.length === made.length) return;
      gales.push({ x, z, far: reach, at: now, seed: Math.random(), tint: AIR, quiet: isQuiet() });
      air.burst({ element: 'wind', x, z, from: 0.4, far: reach, at: now, ends: now + GALE.runs, air: 0, things: GALE.carries, high: 0.45, half: OPEN });
      air.bits?.throw('dust', Math.round(GALE.dust), x, z, 0, Math.PI, 1.6 * reach, DUST); return;
    }
    if (husk) {
      air.burst({ x, z, by: of, from: 0.3, far: reach, at: now, ends: now + BURST.ends, air: 1.6, things: 0, high: 0.5, half: OPEN, tint: POD_AIR });
      pod(0, of, 0, 0, reach);
    } else made.forEach((element, i) => {
      const lives = alive(element, of, 0, 0, pops ? BURST.size * 0.7 : BURST.size, reach);
      // The first brings the air, and the others only what they carry in it.
      air.burst({ element, x, z, by: of, from: 0.35, far: reach, at: now, ends: now + BURST.ends, air: i ? 0 : lives || pops ? 0.45 : 1.3, things: (lives || pops ? 1 : 1.7) / made.length, high: 0.55, half: OPEN });
    });
    if (!pops) return;
    const many = Math.round(BANGS.many * reach), turn = Math.random() * 6.28;
    for (let i = 0; i < many; i++) { const part = (i + 0.6) / many, a = turn + i * TURN, r = reach * (0.2 + 0.72 * Math.sqrt(part)); bangs.push({ at: now + BANGS.over * part * (0.85 + 0.3 * Math.random()), of, x: Math.sin(a) * r, z: Math.cos(a) * r, element: husk ? null : made[i % made.length]!, quiet: isQuiet() }); }
  };
  return {
    group,
    welcome() { fresh = []; bangs = []; gales = []; },
    news(news) {
      const m = news as unknown as BuckleNews;
      fresh.push(m);
      if (!m.heals) fight.note({ t: 'clink', by: m.by, x: m.x, z: m.z, dir: m.dir, weapon: 'fists', heavy: false });
    },
    frame(now) {
      while (fresh.length) { const [first] = fresh as [BuckleNews], same = (m: BuckleNews) => m.by === first.by && m.x === first.x && m.z === first.z && m.pops === first.pops; actor(first.by); begin(fresh.filter(same), now); actor(null); fresh = fresh.filter(m => !same(m)); }
      gales = gales.filter(g => now - g.at < galeLasts(GALE)); for (const g of gales) { hush(g.quiet); gale(air, g, GALE, now); } hush(false);
      if (!bangs.length) return;
      for (const { of, x: dx, z: dz, element, quiet } of bangs.filter(b => b.at <= now)) { const x = of.x + dx, z = of.z + dz; hush(quiet); if (!element) { pod(1, of, dx, dz, BANGS.wide); } else if (!alive(element, of, dx, dz, BANGS.size, BANGS.wide)) air.burst({ element, x, z, from: 0.1, far: BANGS.wide, at: now, ends: now + 150, air: 0.8, things: 0.8, half: OPEN }); }
      hush(false);
      bangs = bangs.filter(b => b.at > now);
    },
  };
}

export const buckle = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
