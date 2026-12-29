// What bursts around someone without a weapon: the Firecracker, the Clover Boots, a borrowed move of the Buckle and the bursts of tags. Only in worlds with gear.
// Each is made of the same living fire, lightning and air as everything else (pack/fx.ts, view/wind/burst.ts), and never of a flat ring. The ring of a dash is the slash of its element instead (`ring` in pack/flying-slash.ts). One burst with several elements is still one burst.
import * as THREE from 'three';
import type { BuckleNews } from '../../../rules/features/buckle';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { FeatureView, Scene } from './scene';
import { airOf } from '../wind/wind';

type Made = NonNullable<BuckleNews['element']>;
/** ends: how long the air is on its way, in milliseconds. size: of the fire in the middle. */
const BURST = { ends: 260, size: 1.15 };
/** The Firecracker goes off as many small bangs, from the middle outward. many: for each tile it reaches. over: until the last one, in milliseconds. size and wide: of each, wide in tiles. */
const BANGS = { many: 4.2, over: 230, size: 0.45, wide: 0.55 };
/** Nearly all around. A burst that is quite round would get a ring of wind as its front (view/wind/burst.ts). */
const OPEN = Math.PI * 0.99;
/** Around and outward in turn, so that no two bangs in a row are close together. */
const TURN = 2.39996;
interface Bang { at: number; x: number; z: number; element: Made }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), elements = elementsOf(game), air = airOf(game);
  /** What came since the last picture. The server sends one for each element of a burst. */
  let fresh: BuckleNews[] = [], bangs: Bang[] = [];
  /** The living part of an element, or false if it is all air. */
  const alive = (element: Made, x: number, z: number, size: number, r: number) => {
    if (element !== 'fire' && element !== 'lightning') return false;
    elements.drawn.push({ element, ms: 1800, draw: fx => { fx.open(element, () => ({ x, y: 0.45, z }), null, size, r, []); } });
    return true;
  };
  const begin = (all: readonly BuckleNews[], now: number) => {
    const { x, z, reach, heals, pops } = all[0]!, own = all.flatMap(m => m.element ?? []), made: readonly Made[] = own.length ? own : [pops ? 'fire' : heals ? 'life' : 'wind'];
    if (all[0]!.rings) { air.slashes?.ring(made, x, z, reach, now); return; }
    made.forEach((element, i) => {
      const lives = alive(element, x, z, pops ? BURST.size * 0.7 : BURST.size, reach);
      // The first brings the air, and the others only what they carry in it.
      air.burst({ element, x, z, from: 0.35, far: reach, at: now, ends: now + BURST.ends, air: i ? 0 : lives || pops ? 0.45 : 1.3, things: (lives || pops ? 1 : 1.7) / made.length, high: 0.55, half: OPEN });
    });
    if (!pops) return;
    const many = Math.round(BANGS.many * reach), turn = Math.random() * 6.28;
    for (let i = 0; i < many; i++) { const part = (i + 0.6) / many, a = turn + i * TURN, r = reach * (0.2 + 0.72 * Math.sqrt(part)); bangs.push({ at: now + BANGS.over * part * (0.85 + 0.3 * Math.random()), x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, element: made[i % made.length]! }); }
  };
  return {
    group,
    welcome() { fresh = []; bangs = []; },
    news(news) {
      const m = news as unknown as BuckleNews;
      fresh.push(m);
      if (!m.heals) fight.note({ t: 'clink', by: m.by, x: m.x, z: m.z, dir: m.dir, weapon: 'fists', heavy: false });
    },
    frame(now) {
      while (fresh.length) { const [first] = fresh as [BuckleNews], same = (m: BuckleNews) => m.by === first.by && m.x === first.x && m.z === first.z && m.pops === first.pops; begin(fresh.filter(same), now); fresh = fresh.filter(m => !same(m)); }
      if (!bangs.length) return;
      for (const { x, z, element } of bangs.filter(b => b.at <= now)) if (!alive(element, x, z, BANGS.size, BANGS.wide)) air.burst({ element, x, z, from: 0.1, far: BANGS.wide, at: now, ends: now + 150, air: 0.8, things: 0.8, half: OPEN });
      bangs = bangs.filter(b => b.at > now);
    },
  };
}

export const buckle = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
