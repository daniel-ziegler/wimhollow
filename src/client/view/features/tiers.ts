// What the second tier of weapons does on top of its blows: Moonsliver's crescent of moonlight, and the ring that runs out when the Bellringer tolls. See rules/features/tiers.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { clamp } from '../../../rules/numbers';
import { CRESCENT, TOLL, type TierNews } from '../../../rules/features/tiers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { FeatureView, Scene } from './scene';

/** The outer and the inner color of each, by element. */
const COLOR: Record<Element, readonly [number, number]> = { fire: [0xff8722, 0xfff0a8], lightning: [0x86b5f4, 0xe4ffff], life: [0x4fc26a, 0xe6ffc8] }, MOON = [0x9db4ff, 0xffffff] as const, BELL = [0x7cc4f2, 0xfff2b8] as const;
/** How long each takes to go at the end, in milliseconds. */
const FADES = 130, RING_FADES = 220;

/** A crescent that flies toward +z, one tile to each side. thin: how much of its thickness it keeps. */
function moon(thin: number) {
  const s = new THREE.Shape(), back = 0.62 * thin, steps = 18;
  for (let i = 0; i <= steps; i++) { const a = (i / steps - 0.5) * 2.5; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) / Math.sin(1.25) * thin ** 0.3, Math.cos(a) - 1); }
  for (let i = steps; i >= 0; i--) { const u = i / steps * 2 - 1, a = u * 1.25; s.lineTo(Math.sin(a) / Math.sin(1.25) * thin ** 0.3, Math.cos(a) - 1 - back * (1 - u * u) ** 0.8); }
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).scale(1, 1, -1);
}
interface Wave { news: TierNews; at: number; ends: number; group: THREE.Group; paints: THREE.MeshBasicMaterial[] }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), moons = [moon(1), moon(0.5)], rings = [new THREE.RingGeometry(0.8, 1, 56).rotateX(-Math.PI / 2), new THREE.RingGeometry(0.9, 0.97, 56).rotateX(-Math.PI / 2)];
  let waves: Wave[] = [];
  const end = (w: Wave) => { group.remove(w.group); for (const paint of w.paints) paint.dispose(); };
  return {
    group,
    welcome() { waves.forEach(end); waves = []; },
    news(data) {
      const news = data as unknown as TierNews, now = performance.now(), flies = news.t === 'crescent', own = new THREE.Group();
      const paints = (news.element ? COLOR[news.element] : flies ? MOON : BELL).map((color, i) => {
        const paint = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), mesh = new THREE.Mesh((flies ? moons : rings)[i], paint);
        mesh.renderOrder = 3 + i; mesh.position.y = i * 0.02; own.add(mesh); return paint;
      });
      group.add(own);
      waves.push({ news, at: now, ends: now + (flies ? (news.far - CRESCENT.from) / CRESCENT.speed : news.far / TOLL.speed) * 1000, group: own, paints });
      fight.note({ t: news.t, by: news.by, x: news.x + (flies ? Math.sin(news.dir) * CRESCENT.from : 0), z: news.z + (flies ? Math.cos(news.dir) * CRESCENT.from : 0), dir: flies ? news.dir : 0, n: 0 });
    },
    frame(now) {
      waves = waves.filter(w => { const { news } = w, over = now > w.ends + (news.t === 'toll' ? RING_FADES : FADES); if (over) end(w); return !over; });
      for (const { news, at, ends, group: own, paints } of waves) {
        const q = clamp((now - at) / (ends - at));
        if (news.t === 'crescent') {
          const on = CRESCENT.from + (news.far - CRESCENT.from) * q, left = 1 - clamp((now - ends) / FADES), wide = news.wide * (0.7 + 0.3 * clamp(q * 4)) * (0.6 + 0.4 * left);
          own.position.set(news.x + Math.sin(news.dir) * on, 0.5, news.z + Math.cos(news.dir) * on); own.rotation.y = news.dir; own.scale.set(wide, 1, wide * 1.25);
          for (const paint of paints) paint.opacity = 0.95 * left;
        } else {
          // It starts fast and slows down, and never lags behind what it hits.
          const left = 1 - clamp((now - at - (ends - at) * 0.55) / ((ends - at) * 0.45 + RING_FADES)), far = news.far * (1 - (1 - q) ** 1.6);
          own.position.set(news.x, 0.12, news.z); own.scale.set(Math.max(0.01, far), 1, Math.max(0.01, far));
          for (const paint of paints) paint.opacity = 0.85 * left;
        }
      }
    },
  };
}
export const tiers = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
