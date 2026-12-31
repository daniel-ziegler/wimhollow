// What people see of the dishes with something from an enemy: the smell of the sausage, the whirl of the egg, and the puff of wool of the cheese. See rules/features/larder.ts.
import * as THREE from 'three';
import { WHIRLS, type LarderNews } from '../../../rules/features/larder';
import { clamp } from '../../../rules/numbers';
import { buffsOf } from '../../fed';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { hush, isQuiet, shareOf } from '../../others';
import { cloudWool } from '../gear/materials';
import { Batch } from '../ink';
import { aboveYou } from '../mountain/ground';
import { Smell } from '../smell';
import { gale, galeLasts, type GaleLook, type GaleOf } from '../wind/gale';
import type { Tint } from '../wind/looks';
import { airOf } from '../wind/wind';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

/** How long a puff of wool is there, in milliseconds. */
const PUFF = 620, WOOL = [0xffffff, 0xe9e6fa, 0xcfc9ee];
/** The whirl of the pan: hot air in the colors of butter and toast, made like the wind of the boots. */
const WHIRL: GaleLook = { runs: 300, fades: 260, strokes: 4, turns: 4.2, wide: 0.24, strong: 1 };
const BUTTER: Tint = [new THREE.Color(0xffd873), new THREE.Color(0xe58a2c)], CREAM: Tint = [new THREE.Color(0xfffbe6), new THREE.Color(0xffeeb0)];
/** How much of the smell shows in a fight. */
const QUIET = 0.6;

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), air = airOf(game), bits = new Bits(), wool = new Batch(cloudWool().solid!, true);
  group.add(bits.mesh, wool.group);
  let whirls: (GaleOf & { by: number; quiet: boolean })[] = [], puffs: { by: number; at: number }[] = [], before = 0, calm = 1;
  const smells = new Map<number, Smell>(), airs = (id: number) => { const own = smells.get(id); if (own) { group.remove(own.mesh); own.dispose(); smells.delete(id); } };
  return {
    group, early: true, first() { return [new Smell(0).mesh]; },
    welcome() { whirls = []; puffs = []; [...smells.keys()].forEach(airs); },
    news(news) {
      const { whirl, puff } = news as LarderNews, at = performance.now();
      if (whirl !== undefined && game.people.has(whirl)) whirls.push({ by: whirl, x: 0, z: 0, far: WHIRLS.reach, at, seed: Math.random(), tint: BUTTER, heart: CREAM, quiet: isQuiet() });
      if (puff !== undefined && game.people.has(puff)) { const { x, z } = game.people.get(puff)!.shown; puffs.push({ by: puff, at }); bits.throw('spore', 12, x, z, 0, Math.PI, 1.6, WOOL, 0.8, 0.35); }
    },
    frame(now) {
      const passed = Math.min(100, now - before), places: THREE.Matrix4[] = [];
      before = now; calm += ((fight.inCombat ? QUIET : 1) - calm) * (1 - Math.exp(-passed / 300));
      // It goes along with whoever struck.
      whirls = whirls.filter(w => game.people.has(w.by) && now - w.at < galeLasts(WHIRL));
      for (const w of whirls) { ({ x: w.x, z: w.z } = game.people.get(w.by)!.shown); hush(w.quiet); gale(air, w, WHIRL, now); } hush(false);
      puffs = puffs.filter(p => game.people.has(p.by) && now - p.at < PUFF);
      for (const { by, at } of puffs) {
        const { x, z } = game.people.get(by)!.shown, k = (now - at) / PUFF, size = 1.25 * Math.min(1, k * 7) * (1 - clamp((k - 0.55) / 0.45) ** 2);
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.4, r = 0.42 + 0.28 * k; places.push(new THREE.Matrix4().compose(new THREE.Vector3(x + Math.sin(a) * r, 0.28 + 0.4 * k + 0.1 * (i % 2), z + Math.cos(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0.3 * k)), new THREE.Vector3(size, size, size))); }
      }
      for (const id of smells.keys()) if (!game.people.has(id)) airs(id);
      for (const { id, shown: { x, z } } of game.people.values()) {
        const on = !!buffsOf(game, id).lures; let own = smells.get(id); if (!own) { if (!on) continue; smells.set(id, own = new Smell(id)); group.add(own.mesh); }
        if (!own.frame(on, { x, y: aboveYou(x, z), z }, shareOf(id) * calm, now, passed)) airs(id);
      }
      wool.place(places); bits.frame(passed / 1000);
    },
  };
}
export const larder = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
