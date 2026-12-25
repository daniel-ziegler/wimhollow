// The Bellstilt's poison: the circle that warns of a cloud, the violet puffs that spread from it, the petals that fly at
// people, and the bubbles around someone who is poisoned.
import * as THREE from 'three';
import { BELLSTILT, reachAt, spread, type BellstiltNews } from '../../../rules/features/bellstilt-cloud';
import type { Game } from '../../game';
import { petal, piece } from '../face';
import { Batch, SOLID } from '../ink';
import { COLORS } from '../palette';
import { bare, join, part } from '../shapes';
import { shotAt } from './bellstilt-figure';
import type { FeatureView, Scene } from './scene';

const { corals, golds, pinks, plums } = COLORS, { radius: WIDE, small: SMALL } = BELLSTILT.cloud, { speed: SPEED, flies: FLIES } = BELLSTILT.petal, TAU = Math.PI * 2, SIDES = 96;
/** The poison is gone from the rules at its end, so it thins out a little before. */
const OPENS = 160, FADES = 600, SPLASH = 380;
const clamp = (v: number) => Math.max(0, Math.min(1, v)), out3 = (t: number) => 1 - (1 - clamp(t)) ** 3;

/** One ball of the cloud. `away` is its place from the middle, as a share of how far the cloud gets that way. */
interface Puff { way: number; away: number; size: number; beat: number; turn: number }
interface Cloud { x: number; z: number; warns: number; opens: number; ends: number; reach: number[]; puffs: Puff[]; fill: THREE.Mesh; full: THREE.Mesh; rim: THREE.Mesh; pool: THREE.Mesh; edge: THREE.Mesh }

/** A heap of balls with a bright top, like a little thundercloud. They are drawn as one, so only the heap gets an ink line inside and out. */
const LILAC = [0x9a72c4, 0xb48bd8, 0xcfaeea] as const, ACID = 0xc9ec6b;
const puff = () => join([[0, 0.1, 0, 1, 1], [0.85, -0.2, 0.25, 0.72, 0], [-0.8, -0.18, 0.3, 0.7, 0], [0.1, -0.25, 0.85, 0.68, 0], [-0.15, -0.2, -0.8, 0.7, 0], [0.38, 0.62, 0.1, 0.62, 2], [-0.42, 0.5, 0.2, 0.5, 2]].map(([x, y, z, r, c]) => part(new THREE.IcosahedronGeometry(r!, 4), LILAC[c as 0], x!, y!, z!)));
/** A curled petal of the bell, in pink, so that it stands out from the forest. It flies along +z with its tip first. */
const dart = () => join([
  piece(petal(12, 8), pinks[1], [0, 0, -0.35], [Math.PI / 2, 0, 0], [0.23, 0.7, 0.07]),
  bare(piece(petal(10, 6), golds[3], [0, 0.035, -0.24], [Math.PI / 2, 0, 0], [0.08, 0.46, 0.05])), bare(piece(petal(10, 6), golds[3], [0, -0.035, -0.24], [Math.PI / 2, 0, 0], [0.08, 0.46, 0.05])),
  piece(new THREE.IcosahedronGeometry(1, 2), ACID, [0, 0, -0.33], [0, 0, 0], [0.1, 0.1, 0.1]),
]);
/** How high petals fly. */
const HEIGHT = 0.7;
interface Dart { x: number; z: number; dir: number; at: number }
const bubble = () => part(new THREE.IcosahedronGeometry(1, 2), ACID);

function live(game: Game): Scene {
  const group = new THREE.Group(), clouds = new Map<number, Cloud>(), puffs = new Batch(puff(), true), bubbles = new Batch(bubble(), true), petals = new Batch(dart(), true), darts = new Map<number, Dart>(), sick = new Map<number, number>();
  let splashes: { x: number; z: number; at: number; size: number }[] = [];
  let shown = false;

  // On the ground: over the plants, but not over people or anything else solid.
  const flat = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: SOLID, stencilFuncMask: SOLID, stencilWriteMask: 0, stencilFunc: THREE.NotEqualStencilFunc });
  /** Between two shares of the way out, so it has the cloud's own outline, with a straight side along a wall. */
  const area = (reach: number[], from: number, to: number) => {
    const at: number[] = [], index: number[] = [];
    reach.forEach((far, i) => { const a = (i / SIDES) * TAU; for (const k of [from, to]) at.push(Math.sin(a) * far * k, 0, Math.cos(a) * far * k); });
    for (let i = 0; i < SIDES; i++) { const a = i * 2, b = ((i + 1) % SIDES) * 2; index.push(a, a + 1, b, b, a + 1, b + 1); }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setIndex(index);
    return shape;
  };
  /** Fits an area to a cloud that has got `out` far. Walls still hold it back. */
  const fit = (mesh: THREE.Mesh, reach: number[], out: number, from: number, to: number) => {
    const at = mesh.geometry.getAttribute('position');
    reach.forEach((far, i) => { const a = (i / SIDES) * TAU, r = Math.min(far, out); [from, to].forEach((k, j) => at.setXYZ(i * 2 + j, Math.sin(a) * r * k, 0, Math.cos(a) * r * k)); });
    at.needsUpdate = true;
  };
  const lay = (cloud: { x: number; z: number }, shape: THREE.BufferGeometry, color: number, order: number) => { const m = new THREE.Mesh(shape, flat(color)); m.position.set(cloud.x, 0.05, cloud.z); m.renderOrder = order; group.add(m); return m; };
  const show = (mesh: THREE.Mesh, opacity: number, size = 1) => { mesh.visible = opacity > 0.005; (mesh.material as THREE.MeshBasicMaterial).opacity = opacity; mesh.scale.setScalar(Math.max(0.001, size)); };
  const drop = (id: number) => {
    const c = clouds.get(id);
    for (const m of c ? [c.fill, c.full, c.rim, c.pool, c.edge] : []) { group.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    clouds.delete(id);
  };

  function add({ id, x, z, opens, ends }: Extract<BellstiltNews, { t: 'cloud' }>) {
    drop(id);
    const at = { x, z }, now = performance.now(), reach = Array.from({ length: SIDES }, (_, i) => spread(game.land, at, (i / SIDES) * TAU)), list: Puff[] = [];
    // The largest stand around the edge and show how far it goes. Those in the middle are small, so people in it stay in sight.
    for (const [count, away, size] of [[21, 0.91, 0.28], [12, 0.62, 0.19], [5, 0.3, 0.15]] as const) for (let i = 0; i < count; i++)
      list.push({ way: ((i + Math.random() * 0.5) / count) * TAU, away: away - Math.random() * 0.1, size: size * (0.8 + Math.random() * 0.45), beat: Math.random() * TAU, turn: Math.random() * TAU });
    clouds.set(id, { x, z, warns: Math.max(1, opens), opens: now + opens, ends: now + ends, reach, puffs: list,
      fill: lay(at, area(reach, 0, 1), corals[2], -6), full: lay(at, area(reach, 0, 1), corals[2], -5), rim: lay(at, area(reach, 0.955, 1.01), golds[3], -4),
      pool: lay(at, area(reach, 0, 1), LILAC[0], -3), edge: lay(at, area(reach, 0.95, 1), plums[1], -2) });
  }

  const turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), spot = new THREE.Vector3(), scale = new THREE.Vector3();
  const matrix = (x: number, y: number, z: number, way: number, size: number, tall = size) => new THREE.Matrix4().compose(spot.set(x, y, z), turn.setFromAxisAngle(up, way), scale.set(size, tall, size));

  return {
    group,
    welcome() { for (const id of [...clouds.keys()]) drop(id); darts.clear(); sick.clear(); splashes = []; },
    news(message) {
      const m = message as BellstiltNews, now = performance.now();
      if (m.t === 'cloud') add(m);
      else if (m.t === 'stop') drop(m.id);
      else if (m.t === 'aims') shotAt.set(m.by, now + BELLSTILT.petal.aims);
      else if (m.t === 'petal') { darts.set(m.id, { x: m.x, z: m.z, dir: m.dir, at: now }); shotAt.set(m.by, now); }
      else if (m.t === 'gone') { darts.delete(m.id); splashes.push({ x: m.x, z: m.z, at: now, size: m.hit ? 1.5 : 1 }); }
      else if (m.left > 0) sick.set(m.who, now + m.left); else sick.delete(m.who);
    },
    frame(now) {
      const busy = clouds.size + darts.size + sick.size + splashes.length > 0;
      if (!busy && !shown) return;
      const lumps: THREE.Matrix4[] = [], balls: THREE.Matrix4[] = [], flying: THREE.Matrix4[] = [];
      for (const [id, d] of darts) {
        const age = (now - d.at) / 1000, far = age * SPEED;
        // Its end was lost on the way.
        if (far > FLIES + 1) { darts.delete(id); continue; }
        const x = d.x + Math.sin(d.dir) * far, z = d.z + Math.cos(d.dir) * far, grown = 0.5 + 0.5 * clamp(age / 0.1);
        flying.push(new THREE.Matrix4().compose(spot.set(x, HEIGHT, z), turn.setFromEuler(new THREE.Euler(0, d.dir, age * 9, 'YXZ')), scale.setScalar(grown)));
        // Drops of poison that stay behind it.
        for (let i = 1; i <= 4; i++) { const back = 0.22 + i * 0.19; if (back < far + 0.2) balls.push(matrix(x - Math.sin(d.dir) * back, HEIGHT + Math.sin(now / 90 + i * 2) * 0.05, z - Math.cos(d.dir) * back, 0, 0.075 * (1 - i * 0.17))); }
      }
      splashes = splashes.filter(s => now - s.at < SPLASH);
      for (const s of splashes) {
        const t = (now - s.at) / SPLASH, out = out3(t) * 0.55 * s.size;
        for (let i = 0; i < 8; i++) { const way = (i / 8) * TAU + s.x; balls.push(matrix(s.x + Math.sin(way) * out, HEIGHT * (1 - t * t) + 0.25 * Math.sin(Math.PI * t) * (i % 2), s.z + Math.cos(way) * out, 0, 0.09 * s.size * (1 - t) + 0.001)); }
      }
      for (const [who, until] of sick) {
        const at = game.people.get(who)?.shown;
        if (now >= until) { sick.delete(who); continue; }
        if (at) for (let i = 0; i < 7; i++) {
          const t = (now / 1100 + i / 7) % 1, way = i * 2.4 + now / 900, size = 0.075 * Math.sin(Math.PI * Math.min(1, t * 1.2)) * clamp((until - now) / 300);
          if (size > 0.004) balls.push(matrix(at.x + Math.sin(way) * 0.4, 0.25 + t * 1.25, at.z + Math.cos(way) * 0.4, 0, size));
        }
      }
      for (const [id, c] of clouds) {
        if (now >= c.ends) { drop(id); continue; }
        const waited = 1 - (c.opens - now) / c.warns, warning = waited < 1, open = warning ? 0 : out3((now - c.opens) / OPENS), left = clamp((c.ends - now) / FADES), grown = out3(waited * 4);
        const out = warning ? SMALL : reachAt(now - c.opens), growing = out < WIDE;
        // The circle shows how far it will get, and stays until it is there. The poison opens in the middle.
        show(c.fill, warning ? 0.25 : growing ? 0.16 : 0, grown); show(c.rim, growing ? 0.95 : 0, grown);
        if (warning) fit(c.full, c.reach, SMALL, 0, 1);
        show(c.full, warning ? 0.5 : 0, waited);
        if (!warning) { fit(c.pool, c.reach, out, 0, 1); fit(c.edge, c.reach, out, 0.95, 1); }
        show(c.pool, 0.5 * open * left, open); show(c.edge, 0.75 * open * left, open);
        if (warning) continue;
        for (const p of c.puffs) {
          const way = p.way + Math.sin(now / 1700 + p.beat) * 0.07, far = c.reach[((Math.round((way / TAU) * SIDES) % SIDES) + SIDES) % SIDES]!, size = p.size * (0.6 + 0.4 * (out / WIDE)) * (1 + 0.14 * Math.sin(now / 420 + p.beat)) * open * left;
          // Its widest part stays on this side of a wall.
          const away = Math.min(out * p.away, far - (far < WIDE ? p.size * 1.7 : 0)) * open;
          if (size < 0.01 || away < 0) continue;
          lumps.push(matrix(c.x + Math.sin(way) * away, size * 0.8 + 0.05 + 0.05 * Math.sin(now / 520 + p.beat), c.z + Math.cos(way) * away, p.turn + now / 4000, size, size * 0.85));
        }
        // Small bubbles rise all over it and pop.
        for (let i = 0; i < 16; i++) {
          const beat = now / 1300 + i / 16, t = beat % 1, seed = Math.floor(beat) * 7.13 + i * 2.39, way = (seed * 1.7) % TAU, far = c.reach[Math.floor((way / TAU) * SIDES)]!, away = Math.max(0, Math.min(far, out) - 0.25) * Math.sqrt((seed * 0.618) % 1);
          const size = 0.085 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * open * left;
          if (size > 0.006) balls.push(matrix(c.x + Math.sin(way) * away, 0.1 + t * 1.15, c.z + Math.cos(way) * away, 0, size));
        }
      }
      for (const [batch, list] of [[puffs, lumps], [bubbles, balls], [petals, flying]] as const) { if (!batch.group.parent) group.add(batch.group); batch.place(list); }
      shown = busy;
    },
  };
}

export const bellstilt = { live } satisfies FeatureView;
