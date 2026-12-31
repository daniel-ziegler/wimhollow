// What people see of the dishes with something from an enemy: the smell of the sausage, the whirl of the egg, and the puff of wool of the cheese. See rules/features/larder.ts.
import * as THREE from 'three';
import { WHIRLS, type LarderNews } from '../../../rules/features/larder';
import { clamp } from '../../../rules/numbers';
import { buffsOf } from '../../fed';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { shareOf } from '../../others';
import { Ribbon } from '../../pack/vine';
import { cloudWool } from '../gear/materials';
import { Batch } from '../ink';
import { aboveYou } from '../mountain/ground';
import { Smell } from '../smell';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

/** In milliseconds: the whirl, and how long a puff of wool is there. */
const WHIRL = 460, PUFF = 620, TURNS = 1.6;
const EGG = ['#d98a1e', '#ffd34a', '#fff8d8'], YOLK = [0xffd34a, 0xfff8d8, 0xffb52e], WOOL = [0xffffff, 0xe9e6fa, 0xcfc9ee];
/** How much of the smell shows in a fight. */
const QUIET = 0.6;
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), bits = new Bits(), wool = new Batch(cloudWool().solid!, true);
  group.add(bits.mesh, wool.group);
  let whirls: { by: number; at: number; ribbons: Ribbon[] }[] = [], puffs: { by: number; at: number }[] = [], before = 0, calm = 1;
  const smells = new Map<number, Smell>(), airs = (id: number) => { const own = smells.get(id); if (own) { group.remove(own.mesh); own.dispose(); smells.delete(id); } };
  const drop = (ribbons: Ribbon[]) => { for (const r of ribbons) { group.remove(r.mesh); r.dispose(); } };
  return {
    group, early: true, first() { return [new Smell(0).mesh]; },
    welcome() { whirls.forEach(w => { drop(w.ribbons); }); whirls = []; puffs = []; [...smells.keys()].forEach(airs); },
    news(news) {
      const { whirl, puff } = news as LarderNews, at = performance.now();
      if (whirl !== undefined && game.people.has(whirl)) {
        const ribbons = [new Ribbon(EGG), new Ribbon(EGG)], { x, z } = game.people.get(whirl)!.shown;
        for (const r of ribbons) { r.mesh.visible = false; group.add(r.mesh); }
        whirls.push({ by: whirl, at, ribbons }); bits.throw('spore', 14, x, z, 0, Math.PI, 3.4, YOLK, 0.5, 0.5);
      }
      if (puff !== undefined && game.people.has(puff)) { const { x, z } = game.people.get(puff)!.shown; puffs.push({ by: puff, at }); bits.throw('spore', 12, x, z, 0, Math.PI, 1.6, WOOL, 0.8, 0.35); }
    },
    frame(now) {
      const passed = Math.min(100, now - before), places: THREE.Matrix4[] = [];
      before = now; calm += ((fight.inCombat ? QUIET : 1) - calm) * (1 - Math.exp(-passed / 300));
      whirls = whirls.filter(w => { const here = game.people.has(w.by) && now - w.at < WHIRL * 1.5; if (!here) drop(w.ribbons); return here; });
      for (const { by, at, ribbons } of whirls) {
        const { x, z } = game.people.get(by)!.shown, k = (now - at) / WHIRL;
        // Two bands on opposite sides, which widen as they go around.
        ribbons.forEach((ribbon, i) => { ribbon.show(t => { const a = (t * TURNS + i / 2) * Math.PI * 2, r = 0.55 + (WHIRLS.reach - 0.55) * Math.sqrt(t); return new THREE.Vector3(x + Math.sin(a) * r, 0.75 - 0.35 * t, z + Math.cos(a) * r); }, clamp(k - 0.45), clamp(k), t => 0.07 + 0.07 * t, EYE); });
      }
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
