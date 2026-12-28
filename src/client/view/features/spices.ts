// What the tricks of spices show in the world: a puff of smoke where a smoky dash begins, and a gust around whoever a blow slid past. Bursts and flashes are sweeps, see buckle.ts.
import * as THREE from 'three';
import type { SpiceNews } from '../../../rules/features/spices';
import { clamp } from '../../../rules/numbers';
import { SPICE } from '../../../rules/spices';
import { elementsOf } from '../../elements';
import type { Game } from '../../game';
import type { FeatureView, Scene } from './scene';

/** Round balls of smoke: how far to the side, how high and how big, in tiles. The darker ones are at the bottom. */
const BALLS = [[0, 0.5, 0.62], [0.62, 0.42, 0.5], [-0.6, 0.45, 0.52], [0.2, 0.4, 0.55], [-0.25, 0.95, 0.46], [0.36, 0.9, 0.4], [0.95, 0.28, 0.32], [-0.98, 0.3, 0.34]] as const;
const TONES = [0xb7abd0, 0xd3c9e4, 0xece6f4] as const, MOST = 4, OPENS = 170;
interface Puff { at: number; group: THREE.Group; paints: THREE.MeshBasicMaterial[] }

function live(game: Game): Scene {
  const group = new THREE.Group(), ball = new THREE.IcosahedronGeometry(1, 3), puffs: Puff[] = [];
  const make = (): Puff => {
    const paints = TONES.map(color => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })), one = new THREE.Group();
    BALLS.forEach(([side, up, size], i) => paints.forEach((paint, k) => {
      // Each lighter tone is a smaller ball, up and toward the light, so that the shade has clean steps.
      const mesh = new THREE.Mesh(ball, paint), part = 1 - k * 0.2;
      mesh.position.set(side - k * 0.07, up + k * 0.1, (i % 3 - 1) * 0.35 + k * 0.1); mesh.scale.setScalar(size * part); mesh.renderOrder = 3 + k;
      one.add(mesh);
    }));
    one.visible = false; group.add(one);
    return { at: -Infinity, group: one, paints };
  };
  return {
    group,
    welcome() { for (const p of puffs) p.at = -Infinity; },
    news(news) {
      const heard = news as SpiceNews, now = performance.now();
      if ('slid' in heard) {
        let last = { x: 0, z: 0 };
        elementsOf(game).life.push(fx => fx.lift('wind', () => { const p = game.people.get(heard.slid)?.shown; if (p) last = { x: p.x, z: p.z }; return last; }, 9, 700));
        return;
      }
      let puff = puffs.find(p => !p.group.visible);
      if (!puff && puffs.length < MOST) puffs.push(puff = make());
      puff ??= puffs.reduce((a, b) => (a.at < b.at ? a : b));
      puff.at = now; puff.group.visible = true; puff.group.position.set(heard.smoke[0], 0, heard.smoke[1]);
    },
    frame(now) {
      for (const { at, group: one, paints } of puffs) {
        const ms = now - at, k = ms / SPICE.smoky.lasts;
        one.visible = k < 1;
        if (!one.visible) continue;
        const opens = 1 - (1 - clamp(ms / OPENS)) ** 3;
        one.scale.setScalar(0.35 + 0.65 * opens + 0.3 * k); one.position.y = 0.45 * k;
        for (const paint of paints) paint.opacity = 0.88 * clamp((1 - k) / 0.6);
      }
    },
  };
}

export const spices = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
