// What bursts around someone without a weapon: the Firecracker, the Clover Boots, a borrowed move of the Buckle and the bursts of tags. Only in worlds with gear.
// Each is made of the same living fire, lightning and air as everything else (pack/fx.ts, view/wind/burst.ts), and never of a flat ring. The ring of a dash is the slash of its element instead (`ring` in pack/flying-slash.ts). One burst with several elements is still one burst.
import * as THREE from 'three';
import type { BuckleNews } from '../../../rules/features/buckle';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { FeatureView, Scene } from './scene';
import { tuned } from '../../tune';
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
interface Bang { at: number; x: number; z: number; element: Made; /** Somebody else's. */ quiet: boolean }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), elements = elementsOf(game), air = airOf(game);
  /** What came since the last picture. The server sends one for each element of a burst. */
  let fresh: BuckleNews[] = [], bangs: Bang[] = [], gales: (GaleOf & { quiet: boolean })[] = [];
  /** The living part of an element, or false if it is all air. */
  const alive = (element: Made, x: number, z: number, size: number, r: number) => {
    if (element !== 'fire' && element !== 'lightning') return false;
    elements.drawn.push({ element, ms: 1800, draw: fx => { fx.open(element, () => ({ x, y: 0.45, z }), null, size, r, []); } });
    return true;
  };
  const begin = (all: readonly BuckleNews[], now: number) => {
    const { x, z, reach, heals, pops } = all[0]!, own = all.flatMap(m => m.element ?? []), made: readonly Made[] = own.length ? own : [pops ? 'fire' : heals ? 'life' : 'wind'];
    if (all[0]!.rings) {
      const others = made.filter(e => e !== 'wind'); if (others.length) air.slashes?.ring(others, x, z, reach, now); if (others.length === made.length) return;
      gales.push({ x, z, far: reach, at: now, seed: Math.random(), tint: AIR, quiet: isQuiet() });
      air.burst({ element: 'wind', x, z, from: 0.4, far: reach, at: now, ends: now + GALE.runs, air: 0, things: GALE.carries, high: 0.45, half: OPEN });
      air.bits?.throw('dust', Math.round(GALE.dust), x, z, 0, Math.PI, 1.6 * reach, DUST); return;
    }
    made.forEach((element, i) => {
      const lives = alive(element, x, z, pops ? BURST.size * 0.7 : BURST.size, reach);
      // The first brings the air, and the others only what they carry in it.
      air.burst({ element, x, z, from: 0.35, far: reach, at: now, ends: now + BURST.ends, air: i ? 0 : lives || pops ? 0.45 : 1.3, things: (lives || pops ? 1 : 1.7) / made.length, high: 0.55, half: OPEN });
    });
    if (!pops) return;
    const many = Math.round(BANGS.many * reach), turn = Math.random() * 6.28;
    for (let i = 0; i < many; i++) { const part = (i + 0.6) / many, a = turn + i * TURN, r = reach * (0.2 + 0.72 * Math.sqrt(part)); bangs.push({ at: now + BANGS.over * part * (0.85 + 0.3 * Math.random()), x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, element: made[i % made.length]!, quiet: isQuiet() }); }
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
      for (const { x, z, element, quiet } of bangs.filter(b => b.at <= now)) { hush(quiet); if (!alive(element, x, z, BANGS.size, BANGS.wide)) air.burst({ element, x, z, from: 0.1, far: BANGS.wide, at: now, ends: now + 150, air: 0.8, things: 0.8, half: OPEN }); }
      hush(false);
      bangs = bangs.filter(b => b.at > now);
    },
  };
}

export const buckle = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
