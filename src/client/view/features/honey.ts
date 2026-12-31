// Honey in the air, the mark where it will land, and the puddles it leaves.
import * as THREE from 'three';
import { HONEY, type HoneyNews } from '../../../rules/features/honey';
import type { Game } from '../../game';
import { legible } from '../../legible';
import { bridgeHigh, layFlat } from '../decks';
import { Batch, ON_GROUND } from '../ink';
import { COLORS, INK } from '../palette';
import { bare, join, part, put } from '../shapes';
import { fillMark, landMark } from './land-marks';
import type { FeatureView, Scene } from './scene';
import { Throw } from './throws';

const { golds } = COLORS, AMBER = 0xe08f24;
/** How high it leaves the dipper and how high it climbs, how long a puddle takes to spread, and to dry, in seconds. */
const FROM = 1.1, CLIMBS = 1.6, SPREADS = 0.22, DRIES = 0.7;
interface Fling { throw: Throw; size: number; mark: ReturnType<typeof landMark> }
/** The mark where a deep puddle will come up. */
interface Brew { size: number; age: number; takes: number; mark: ReturnType<typeof landMark> }
interface Puddle { group: THREE.Group; age: number; left: number; wide: number; /** How much of its width there is room for: on a bridge less than on the ground. */ fits: number }
/** How far to each side of its middle a bridge has room for honey, in tiles. */
const ON_BRIDGE = 0.86;
interface Drip { x: number; y: number; z: number; dx: number; dy: number; dz: number; age: number; size: number }

/** A flat blot with round lobes. Its edge stays close to the circle that slows people. */
function blot(size: number, x = 0, z = 0) {
  const shape = new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2), p = shape.getAttribute('position');
  for (let i = 1; i < p.count; i++) { const a = ((i - 1) / 56) * Math.PI * 2, r = size * (1 + 0.06 * Math.sin(a * 5 + 0.6) + 0.045 * Math.sin(a * 8 + 2)); p.setXYZ(i, p.getX(i) * r, 0, p.getZ(i) * r); }
  return shape.translate(x, 0, z);
}
const ball = () => new THREE.SphereGeometry(1, 14, 10);
const glob = () => join([part(put(ball(), [0, 0, 0], [0, 0, 0], [0.24, 0.22, 0.27]), golds[1]), part(put(ball(), [0, 0.02, -0.3], [0, 0, 0], [0.13, 0.12, 0.17]), golds[1]), bare(part(put(ball(), [-0.08, 0.13, 0.1], [0, 0, 0], [0.09, 0.07, 0.09]), golds[3]))]);

function live(game: Game): Scene {
  const group = new THREE.Group(), flings = new Map<number, Fling>(), brews = new Map<number, Brew>(), puddles = new Map<number, Puddle>(), drips: Drip[] = [];
  const globs = new Batch(glob()), drops = new Batch(part(put(ball(), [0, 0, 0], [0, 0, 0], 0.09), golds[1]));
  group.add(globs.group, drops.group);

  const flat = (color: number, opacity = 1) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, ...ON_GROUND });
  const lay = (to: THREE.Group, shape: THREE.BufferGeometry, paint: THREE.Material, order: number) => { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; to.add(m); return m; };
  const r = HONEY.radius, edge = blot(r + 0.032), rim = blot(r), top = blot(r * 0.86, -0.03, -0.05), deepEdge = blot(r + 0.032 * r / HONEY.deep.radius), shine = blot(0.2, -0.45, -0.38).scale(1.5, 1, 0.8), fleck = blot(0.09, 0.2, -0.62);
  const line = flat(new THREE.Color(INK).lerp(new THREE.Color(golds[0]), 0.5).getHex()), dark = flat(AMBER), gold = flat(golds[1]), pale = flat(golds[3]);
  const land = (id: number) => { for (const m of [flings.get(id)?.mark, brews.get(id)?.mark]) if (m) { group.remove(m); m.material.dispose(); } flings.delete(id); brews.delete(id); };
  const markAt = (x: number, z: number, wide: number) => { const m = landMark('honey', x, z, wide); group.add(m); return m; };
  const lift = (id: number) => { const p = puddles.get(id); if (p) group.remove(p.group); puddles.delete(id); };
  const matrix = (x: number, y: number, z: number, way: number, tip: number, size: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, way, 0, 'YXZ')), new THREE.Vector3().setScalar(size));

  return {
    group,
    welcome() { for (const id of [...flings.keys(), ...brews.keys()]) land(id); for (const id of [...puddles.keys()]) lift(id); drips.length = 0; },
    news(news) {
      const m = news as HoneyNews;
      if (m.t === 'fling') {
        flings.set(m.id, { throw: new Throw(game, m.by, { x: m.x, y: FROM, z: m.z }, m.to, m.flies / 1000), size: m.size, mark: markAt(...m.to, HONEY.splash * m.size) });
      } else if (m.t === 'brew') brews.set(m.id, { size: m.size, age: 0, takes: m.takes / 1000, mark: markAt(m.x, m.z, HONEY.deep.radius * m.size) });
      else if (m.t === 'puddle') {
        land(m.id); lift(m.id);
        const whole = new THREE.Group();
        [[m.deep ? deepEdge : edge, line], [rim, dark], [top, gold], [shine, pale], [fleck, pale]].forEach(([shape, paint], i) => lay(whole, shape as THREE.BufferGeometry, paint as THREE.Material, i - 12));
        // Turned a little differently each time.
        const along = layFlat(whole, m.x, m.z, 0.04, Math.sin(m.id * 2.4) * 0.6), floor = bridgeHigh(m.x, m.z); if (along !== null) layFlat(whole, m.x, m.z, 0.04, along); group.add(whole);
        puddles.set(m.id, { group: whole, age: m.splat ? 0 : SPREADS, left: m.left / 1000, wide: m.radius / r, fits: along === null ? 1 : Math.min(1, ON_BRIDGE / m.radius) });
        const many = m.deep ? 22 : 12;
        if (m.splat) for (let i = 0; i < many; i++) { const a = (i / many) * Math.PI * 2 + Math.random() * 0.4, v = (m.deep ? 2.2 : 1.4) + Math.random() * 1.6; drips.push({ x: m.x, y: floor + 0.15, z: m.z, dx: Math.sin(a) * v, dy: 2 + Math.random() * 2, dz: Math.cos(a) * v, age: 0, size: 0.7 + Math.random() * 0.8 }); }
      } else if (m.t === 'dry') { land(m.id); lift(m.id); }
    },
    frame(_now, elapsed) {
      line.opacity = legible.honey ? 0.14 : 1; dark.opacity = legible.honey ? 0.12 : 1; gold.opacity = legible.honey ? 0.34 : 1; pale.opacity = legible.honey ? 0.5 : 1;
      const seconds = Math.min(elapsed, 100) / 1000, air: THREE.Matrix4[] = [];
      for (const [id, f] of flings) {
        const t = f.throw.step(seconds, group), { age, flies } = f.throw, lands = Math.min(1, age / flies);
        // The news of its landing is late or lost.
        if (age > flies * 2) { land(id); continue; }
        fillMark(f.mark, lands, Math.min(1, age / 0.12), age);
        if (t === null || t >= 1) continue;
        const { x, y, z } = f.throw.at(t, CLIMBS);
        air.push(matrix(x, y, z, f.throw.way, Math.atan2(FROM - 4 * CLIMBS * (1 - 2 * t), 6), 1));
      }
      globs.place(air);
      for (const [id, b] of brews) {
        const t = (b.age += seconds) / b.takes;
        if (t > 2) { land(id); continue; }
        fillMark(b.mark, t, Math.min(1, b.age / 0.15), b.age);
      }
      for (const [id, p] of puddles) {
        p.age += seconds; p.left -= seconds;
        if (p.left < -1) { lift(id); continue; }
        const q = Math.min(1, p.age / SPREADS), size = (1 - (1 - q) ** 3) * Math.max(0.001, Math.min(1, p.left / DRIES));
        p.group.scale.set(size * p.wide, 1, size * p.wide * p.fits);
      }
      for (let i = drips.length - 1; i >= 0; i--) {
        const d = drips[i]!;
        d.age += seconds; d.dy -= 11 * seconds; d.x += d.dx * seconds; d.y += d.dy * seconds; d.z += d.dz * seconds;
        if (d.y < bridgeHigh(d.x, d.z) || d.age > 1) drips.splice(i, 1);
      }
      drops.place(drips.map(d => matrix(d.x, d.y, d.z, 0, 0, d.size)));
    },
  };
}

export const honey = { live } satisfies FeatureView;
