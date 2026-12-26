// What the second tier of weapons does on top of its blows: Moonsliver's crescent of moonlight, the ring that runs out when the Bellringer tolls, the Cloud Staff's rain, and the streak of a stab with the Edelweiss Spear. See rules/features/tiers.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { clamp } from '../../../rules/numbers';
import { WEAPONS, type Weapon } from '../../../rules/features/combat';
import type { TierNews } from '../../../rules/features/tier-news';
import { CRESCENT, TOLL } from '../../../rules/features/tiers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { ON_GROUND } from '../ink';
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
type Flying = Extract<TierNews, { t: 'crescent' | 'toll' }>;
interface Wave { news: Flying; at: number; ends: number; group: THREE.Group; paints: THREE.MeshBasicMaterial[] }

/** The rain below a cloud, by element. */
const RAIN: Record<Element | 'none', number> = { none: 0x9fdcff, fire: 0xffb45c, lightning: 0xb9d4ff, life: 0x8fe86a };
const HIGH = 2.35, DROPS = 26, CLOUD_GROWS = 260, CLOUD_GOES = 320, RIPPLE = 420;
const PUFFS = [[0, 0, 0, 0.5], [-0.52, -0.08, 0.05, 0.36], [0.54, -0.07, -0.02, 0.38], [0.24, 0.2, 0.05, 0.36], [-0.25, 0.18, -0.08, 0.36], [0.05, -0.08, 0.36, 0.34], [-0.05, -0.05, -0.36, 0.34], [0.86, -0.13, 0.02, 0.22], [-0.84, -0.14, 0, 0.21]] as const;
interface Cloud { news: Extract<TierNews, { t: 'cloud' }>; at: number; group: THREE.Group; puffs: THREE.Mesh; rain: THREE.InstancedMesh; ring: THREE.Mesh; ripple: THREE.Mesh; paints: THREE.MeshBasicMaterial[]; white: THREE.MeshLambertMaterial }
/** A stab leaves a thin streak, one tile long here. */
function streakShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.5); s.lineTo(0.5, 0.12); s.lineTo(0.18, -0.5); s.lineTo(-0.18, -0.5); s.lineTo(-0.5, 0.12);
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).scale(1, 1, -1);
}
const STREAK = 150;

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), moons = [moon(1), moon(0.5)], rings = [new THREE.RingGeometry(0.8, 1, 56).rotateX(-Math.PI / 2), new THREE.RingGeometry(0.9, 0.97, 56).rotateX(-Math.PI / 2)];
  let waves: Wave[] = [], clouds: Cloud[] = [];
  const puff = new THREE.SphereGeometry(1, 14, 10), drop = new THREE.CylinderGeometry(0.012, 0.02, 0.3, 5), disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), hem = new THREE.RingGeometry(0.955, 1, 64).rotateX(-Math.PI / 2), wave = new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2);
  const over = (c: Cloud) => { group.remove(c.group); c.rain.dispose(); for (const paint of [...c.paints, c.white]) paint.dispose(); };
  const gather = (news: Cloud['news'], now: number) => {
    const own = new THREE.Group(), color = RAIN[news.element ?? 'none'], white = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8ea2c4, emissiveIntensity: 0.45, transparent: true });
    const flat = (opacity: number, more: object = ON_GROUND) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, ...more });
    const puffs = new THREE.Mesh(new THREE.BufferGeometry(), white); puffs.position.y = HIGH;
    for (const [x, y, z, r] of PUFFS) { const p = new THREE.Mesh(puff, white); p.position.set(x, y, z); p.scale.set(r, r * 0.82, r); puffs.add(p); }
    const paints = [flat(0.16), flat(0.8), flat(0), flat(0.8, {})], pool = new THREE.Mesh(disc, paints[0]), ring = new THREE.Mesh(hem, paints[1]), ripple = new THREE.Mesh(wave, paints[2]), rain = new THREE.InstancedMesh(drop, paints[3], DROPS);
    [pool, ring, ripple].forEach((m, i) => { m.position.y = 0.04 + i * 0.01; m.renderOrder = 3 + i; }); pool.scale.set(news.wide, 1, news.wide); ring.scale.copy(pool.scale); rain.frustumCulled = false;
    own.position.set(news.x, 0, news.z); own.add(puffs, pool, ring, ripple, rain); group.add(own);
    clouds.push({ news, at: now, group: own, puffs, rain, ring, ripple, paints, white });
    // Whoever holds the staff turns to where it rains.
    const me = game.position; if (news.by === game.you && Math.hypot(news.x - me.x, news.z - me.z) > 0.3) fight.looks.set(news.by, Math.atan2(news.x - me.x, news.z - me.z));
  };
  const place = new THREE.Matrix4(), streaks = new Map<number, { mesh: THREE.Mesh; paint: THREE.MeshBasicMaterial }>(), streak = streakShape();
  const end = (w: Wave) => { group.remove(w.group); for (const paint of w.paints) paint.dispose(); };
  return {
    group,
    welcome() { waves.forEach(end); waves = []; clouds.forEach(over); clouds = []; for (const s of streaks.values()) { group.remove(s.mesh); s.paint.dispose(); } streaks.clear(); },
    news(data) {
      const news = data as unknown as TierNews, now = performance.now();
      if (news.t === 'cloud') { gather(news, now); return; }
      if (news.t === 'tip') { fight.note({ t: 'tip', by: news.by, x: news.x, z: news.z, dir: news.dir, n: 0 }); return; }
      const flies = news.t === 'crescent', own = new THREE.Group();
      const paints = (news.element ? COLOR[news.element] : flies ? MOON : BELL).map((color, i) => {
        const paint = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), mesh = new THREE.Mesh((flies ? moons : rings)[i], paint);
        mesh.renderOrder = 3 + i; mesh.position.y = i * 0.02; own.add(mesh); return paint;
      });
      group.add(own);
      waves.push({ news, at: now, ends: now + (flies ? (news.far - CRESCENT.from) / CRESCENT.speed : news.far / TOLL.speed) * 1000, group: own, paints });
      fight.note({ t: news.t, by: news.by, x: news.x + (flies ? Math.sin(news.dir) * CRESCENT.from : 0), z: news.z + (flies ? Math.cos(news.dir) * CRESCENT.from : 0), dir: flies ? news.dir : 0, n: 0 });
    },
    frame(now) {
      waves = waves.filter(w => { const { news } = w, done = now > w.ends + (news.t === 'toll' ? RING_FADES : FADES); if (done) end(w); return !done; });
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
      clouds = clouds.filter(c => { const done = now > c.at + c.news.ms + CLOUD_GOES; if (done) over(c); return !done; });
      for (const c of clouds) {
        const { news, puffs, rain, ripple, paints, white } = c, age = now - c.at, here = clamp(age / CLOUD_GROWS), left = 1 - clamp((age - news.ms) / CLOUD_GOES), size = news.wide / 1.55 * (1 - (1 - here) ** 3) * (0.8 + 0.2 * left);
        // It swells a little with each pulse.
        const last = news.pulses.filter(p => p <= age).pop(), since = last === undefined ? 1 : clamp((age - last) / RIPPLE), swell = 1 + 0.1 * Math.sin(Math.PI * since);
        puffs.scale.set(size * swell, size * (2 - swell), size * swell); puffs.position.y = HIGH + Math.sin(age / 420) * 0.05; white.opacity = here * left * 0.88;
        paints[0]!.opacity = 0.16 * here * left; paints[1]!.opacity = 0.75 * here * left; paints[2]!.opacity = 0.7 * (1 - since) * left; paints[3]!.opacity = 0.8 * here * left;
        ripple.scale.set(news.wide * (0.25 + 0.75 * since), 1, news.wide * (0.25 + 0.75 * since));
        for (let i = 0; i < DROPS; i++) {
          const a = i * 2.4, r = Math.sqrt((i + 0.5) / DROPS) * news.wide * 0.88, fall = (age / 430 + i * 0.618) % 1;
          rain.setMatrixAt(i, place.makeTranslation(Math.sin(a) * r, (HIGH - 0.35) * (1 - fall) + 0.1, Math.cos(a) * r));
        }
        rain.instanceMatrix.needsUpdate = true;
      }
      for (const [who, s] of fight.swings) {
        if (s.weapon !== 'edelweiss_spear' && !streaks.has(who)) continue;
        const own: Weapon = WEAPONS.edelweiss_spear, move = own.moves[s.move], at = who === game.you ? game.position : game.people.get(who)?.shown;
        const age = move ? now - s.at - move.contact / s.quick + 45 : -1, q = age / STREAK, seen = s.weapon === 'edelweiss_spear' && at !== undefined && q > 0 && q < 1;
        let line = streaks.get(who);
        if (!line) {
          if (!seen) continue;
          const paint = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }); line = { paint, mesh: new THREE.Mesh(streak, paint) }; line.mesh.renderOrder = 4; group.add(line.mesh); streaks.set(who, line);
        }
        line.mesh.visible = seen;
        if (!seen || !move) continue;
        const reach = (move.reach ?? own.reach) + 0.1, from = 0.7 + (reach - 1.5) * clamp(q * 1.6) * 0.8, to = Math.min(reach, 1.3 + (reach - 1.3) * clamp(q * 3.5)), long = Math.max(0.05, to - from);
        // Along the shaft, which is in the right hand.
        line.mesh.position.set(at.x + Math.sin(s.dir) * (from + to) / 2 - Math.cos(s.dir) * 0.2, 0.55, at.z + Math.cos(s.dir) * (from + to) / 2 + Math.sin(s.dir) * 0.2); line.mesh.rotation.y = s.dir;
        line.mesh.scale.set((s.move === 2 ? 0.42 : 0.26) * (1 - q * 0.7), 1, long); line.paint.opacity = 0.9 * (1 - q) ** 0.7;
      }
      for (const [who, s] of streaks) if (!fight.swings.has(who)) { group.remove(s.mesh); s.paint.dispose(); streaks.delete(who); }
    },
  };
}
export const tiers = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
