// The Bellstilt's poison cloud: the circle that warns of it, and the violet puffs that stay for a while.
import * as THREE from 'three';
import { BELLSTILT, spread, type BellstiltNews } from '../../../rules/features/bellstilt-cloud';
import type { Game } from '../../game';
import { Batch, SOLID } from '../ink';
import { COLORS } from '../palette';
import { join, part } from '../shapes';
import type { FeatureView, Scene } from './scene';

const { corals, golds, plums } = COLORS, { radius: WIDE, warns: WARNS } = BELLSTILT.cloud, TAU = Math.PI * 2, SIDES = 96;
/** The poison is gone from the rules at its end, so it thins out a little before. */
const OPENS = 260, FADES = 600;
const clamp = (v: number) => Math.max(0, Math.min(1, v)), out3 = (t: number) => 1 - (1 - clamp(t)) ** 3;

/** One ball of the cloud. `away` is its place from the middle, as a share of how far the cloud gets that way. */
interface Puff { way: number; away: number; size: number; beat: number; turn: number }
interface Cloud { x: number; z: number; opens: number; ends: number; reach: number[]; puffs: Puff[]; fill: THREE.Mesh; full: THREE.Mesh; rim: THREE.Mesh; pool: THREE.Mesh; edge: THREE.Mesh }

/** A heap of balls with a bright top, like a little thundercloud. They are drawn as one, so only the heap gets an ink line inside and out. */
const LILAC = [0x9a72c4, 0xb48bd8, 0xcfaeea] as const, ACID = 0xc9ec6b;
const puff = () => join([[0, 0.1, 0, 1, 1], [0.85, -0.2, 0.25, 0.72, 0], [-0.8, -0.18, 0.3, 0.7, 0], [0.1, -0.25, 0.85, 0.68, 0], [-0.15, -0.2, -0.8, 0.7, 0], [0.38, 0.62, 0.1, 0.62, 2], [-0.42, 0.5, 0.2, 0.5, 2]].map(([x, y, z, r, c]) => part(new THREE.IcosahedronGeometry(r!, 4), LILAC[c as 0], x!, y!, z!)));
const bubble = () => part(new THREE.IcosahedronGeometry(1, 2), ACID);

function live(game: Game): Scene {
  const group = new THREE.Group(), clouds = new Map<number, Cloud>(), puffs = new Batch(puff(), true), bubbles = new Batch(bubble(), true);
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
    for (const [count, away, size] of [[13, 0.88, 0.27], [6, 0.52, 0.17], [2, 0.2, 0.14]] as const) for (let i = 0; i < count; i++)
      list.push({ way: ((i + Math.random() * 0.5) / count) * TAU, away: away - Math.random() * 0.1, size: size * (0.8 + Math.random() * 0.45), beat: Math.random() * TAU, turn: Math.random() * TAU });
    clouds.set(id, { x, z, opens: now + opens, ends: now + ends, reach, puffs: list,
      fill: lay(at, area(reach, 0, 1), corals[2], -6), full: lay(at, area(reach, 0, 1), corals[2], -5), rim: lay(at, area(reach, 0.955, 1.01), golds[3], -4),
      pool: lay(at, area(reach, 0, 1), LILAC[0], -3), edge: lay(at, area(reach, 0.95, 1), plums[1], -2) });
  }

  const turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), spot = new THREE.Vector3(), scale = new THREE.Vector3();
  const matrix = (x: number, y: number, z: number, way: number, size: number, tall = size) => new THREE.Matrix4().compose(spot.set(x, y, z), turn.setFromAxisAngle(up, way), scale.set(size, tall, size));

  return {
    group,
    welcome() { for (const id of [...clouds.keys()]) drop(id); },
    news(message) {
      const m = message as BellstiltNews;
      if (m.t === 'cloud') add(m); else drop(m.id);
    },
    frame(now) {
      if (!clouds.size && !shown) return;
      const lumps: THREE.Matrix4[] = [], balls: THREE.Matrix4[] = [];
      for (const [id, c] of clouds) {
        if (now >= c.ends) { drop(id); continue; }
        const waited = 1 - (c.opens - now) / WARNS, warning = waited < 1, open = warning ? 0 : out3((now - c.opens) / OPENS), left = clamp((c.ends - now) / FADES), grown = out3(waited * 5);
        show(c.fill, warning ? 0.28 : 0, grown); show(c.full, warning ? 0.42 : 0, waited); show(c.rim, warning ? 0.95 : 0, grown);
        show(c.pool, 0.5 * open * left, open); show(c.edge, 0.75 * open * left, open);
        if (warning) continue;
        for (const p of c.puffs) {
          const way = p.way + Math.sin(now / 1700 + p.beat) * 0.07, far = c.reach[((Math.round((way / TAU) * SIDES) % SIDES) + SIDES) % SIDES]!, size = p.size * (1 + 0.14 * Math.sin(now / 420 + p.beat)) * open * left;
          // Its widest part stays on this side of a wall.
          const away = Math.min(far * p.away, far - (far < WIDE ? p.size * 1.7 : 0)) * open;
          if (size < 0.01 || away < 0) continue;
          lumps.push(matrix(c.x + Math.sin(way) * away, size * 0.8 + 0.05 + 0.05 * Math.sin(now / 520 + p.beat), c.z + Math.cos(way) * away, p.turn + now / 4000, size, size * 0.85));
        }
        // Small bubbles rise all over it and pop.
        for (let i = 0; i < 9; i++) {
          const beat = now / 1300 + i / 9, t = beat % 1, seed = Math.floor(beat) * 7.13 + i * 2.39, way = (seed * 1.7) % TAU, far = c.reach[Math.floor((way / TAU) * SIDES)]!, away = Math.max(0, far - 0.25) * Math.sqrt((seed * 0.618) % 1);
          const size = 0.085 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * open * left;
          if (size > 0.006) balls.push(matrix(c.x + Math.sin(way) * away, 0.1 + t * 1.15, c.z + Math.cos(way) * away, 0, size));
        }
      }
      for (const [batch, list] of [[puffs, lumps], [bubbles, balls]] as const) { if (!batch.group.parent) group.add(batch.group); batch.place(list); }
      shown = clouds.size > 0;
    },
  };
}

export const bellstilt = { live } satisfies FeatureView;
