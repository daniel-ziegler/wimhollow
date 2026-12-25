// The Wartlock's fight: where its claw will land, its fireballs, and what flies around when something is hit.
import * as THREE from 'three';
import { actName, TOAD, type ToadNews } from '../../../rules/features/toad';
import type { Game } from '../../game';
import { Fire } from '../fire';
import { Batch, SOLID } from '../ink';
import { COLORS } from '../palette';
import type { FeatureView, Scene } from './scene';
import { ember, ToadFigure } from './toad-figure';

const { corals, golds, stones, woods } = COLORS;
interface Bit { x: number; y: number; z: number; dx: number; dy: number; dz: number; age: number; life: number; size: number; kind: 'ember' | 'dust' }
interface Ball { x: number; y: number; z: number; way: number; age: number; marks: THREE.Mesh[] }
/** Burning ground, with the black patch under it. */
interface Burn { x: number; z: number; age: number; marks: THREE.Mesh[] }
/** How much bigger the fireball is than the flame it is made of. */
const BIG = 2.5, STAFF = 0.72;
/** How high it flies. */
const FLIES = 0.8;

function live(game: Game): Scene {
  const group = new THREE.Group();
  let toad: ToadFigure | null = null, news: Extract<ToadNews, { t: 'toad' }> | null = null, heard = 0, at = { x: 0, z: 0, facing: 0 };
  const fire = new Fire(), burns = new Map<number, Burn>(), balls = new Map<number, Ball>(), bits: Bit[] = [], swings: { mesh: THREE.Mesh; player: number; age: number }[] = [], waves: { mesh: THREE.Mesh; age: number; size: number }[] = [];
  const staffAt = new THREE.Vector3();
  group.add(fire.mesh);
  let embers: Batch | null = null, dust: Batch | null = null;

  // Drawn over the plants, but not over people, the toad or anything else solid.
  const ground = { depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: SOLID, stencilFuncMask: SOLID, stencilWriteMask: 0, stencilFunc: THREE.NotEqualStencilFunc } as const;
  const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, ...ground });
  const under = (shape: THREE.BufferGeometry, paint: THREE.Material, order: number) => { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; m.visible = false; group.add(m); return m; };
  const wedge = (from: number, to: number) => new THREE.RingGeometry(from, to, 40, 1, Math.PI / 2 - TOAD.slash.arc, TOAD.slash.arc * 2).rotateX(Math.PI / 2);
  const both = (paint: THREE.MeshBasicMaterial) => { paint.side = THREE.DoubleSide; return paint; };
  const spot = under(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), flat(corals[2], 0.28), -3), full = under(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), flat(corals[2], 0.4), -2), edge = under(new THREE.RingGeometry(0.955, 1.02, 56).rotateX(-Math.PI / 2), flat(golds[3], 0.95), -1);
  const sweep = under(wedge(0.1, 1), both(flat(corals[2], 0.28)), -3), sweepFull = under(wedge(0.1, 1), both(flat(corals[2], 0.4)), -2), sweepEdge = under(wedge(0.965, 1.01), both(flat(golds[3], 0.95)), -1);
  const slashShape = wedge(0.45, 1), swingShape = new THREE.RingGeometry(0.6, 1.45, 24, 1, Math.PI / 2 - 1.1, 2.2).rotateX(Math.PI / 2), ringShape = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);

  // Where a fireball will come down, and what it leaves. The edge is ragged like a scorch mark, but keeps to the size that burns.
  const disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), rim = new THREE.RingGeometry(0.94, 1.02, 56).rotateX(-Math.PI / 2), scorch = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  { const p = scorch.getAttribute('position'); for (let i = 1; i < p.count; i++) { const a = ((i - 1) / 40) * 6.283, k = 1.04 + 0.05 * Math.sin(a * 5) + 0.04 * Math.sin(a * 9 + 1); p.setXYZ(i, p.getX(i) * k, 0, p.getZ(i) * k); } }
  const lay = (x: number, z: number, shapes: readonly [THREE.BufferGeometry, number, number, number][]) => shapes.map(([shape, color, opacity, size], i) => {
    const m = under(shape, flat(color, opacity), i - 6); m.userData.opacity = opacity; m.position.set(x, 0.05, z); m.scale.setScalar(size); m.visible = true; return m;
  });
  const lift = (marks: THREE.Mesh[]) => { for (const m of marks) { group.remove(m); (m.material as THREE.Material).dispose(); } };
  const dropBall = (id: number) => { lift(balls.get(id)?.marks ?? []); balls.delete(id); };
  const light = (id: number, x: number, z: number, age: number) => {
    const r = TOAD.burn.radius;
    burns.set(id, { x, z, age, marks: lay(x, z, [[scorch, woods[0], 0.75, r], [scorch, corals[0], 0.7, r * 0.78], [rim, corals[3], 0.9, r]]) });
  };

  const burst = (kind: Bit['kind'], x: number, y: number, z: number, count: number, fast: number, size = 1) => {
    for (let i = 0; i < count; i++) {
      const way = (i / count) * 6.283 + Math.random(), speed = fast * (0.6 + Math.random() * 0.7);
      bits.push({ kind, x, y, z, dx: Math.sin(way) * speed, dy: 1.5 + Math.random() * 2.5, dz: Math.cos(way) * speed, age: 0, life: 0.4 + Math.random() * 0.4, size: size * (0.7 + Math.random() * 0.8) });
    }
  };
  const wave = (shape: THREE.BufferGeometry, color: number, x: number, y: number, z: number, size: number, turn = 0) => {
    const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    mesh.position.set(x, y, z); mesh.rotation.y = turn; mesh.renderOrder = 3; group.add(mesh); waves.push({ mesh, age: 0, size });
  };
  const leave = () => { if (toad) group.remove(toad.group); toad = null; news = null; };
  const place = (batch: Batch, list: THREE.Matrix4[]) => { if (!batch.group.parent) group.add(batch.group); batch.place(list); };
  const matrix = (x: number, y: number, z: number, way: number, size: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), way), new THREE.Vector3().setScalar(size));

  return {
    group,
    welcome() { leave(); for (const id of [...balls.keys()]) dropBall(id); for (const b of burns.values()) lift(b.marks); burns.clear(); },
    news(message) {
      const m = message as ToadNews;
      switch (m.t) {
        case 'toad':
          if (!toad) { toad = new ToadFigure(); group.add(toad.group); at = { x: m.x, z: m.z, facing: m.facing }; burst('dust', m.x, 0.2, m.z, 18, 2.6, 1.6); }
          news = m; heard = performance.now();
          break;
        case 'gone': if (news) { burst('dust', news.x, 0.5, news.z, 26, 3, 2); burst('ember', news.x, 0.8, news.z, 14, 2.4); } leave(); break;
        case 'ball': balls.set(m.id, { x: m.x, y: FLIES + 1, z: m.z, way: m.way, age: 0, marks: lay(...m.to, [[disc, corals[2], 0.3, TOAD.fire.blast], [rim, golds[3], 0.95, TOAD.fire.blast]]) }); break;
        case 'burst': dropBall(m.id); light(m.id, m.x, m.z, 0); fire.burst({ x: m.x, y: 0.6, z: m.z }, 1.45); burst('dust', m.x, 0.2, m.z, 12, 3.6, 1.5); wave(ringShape, golds[3], m.x, 0.1, m.z, TOAD.fire.blast * 1.2);
          if (m.hit) fire.wrap(() => game.people.get(m.hit)?.shown ?? null);
          break;
        case 'burn': light(m.id, m.x, m.z, TOAD.burn.lasts - m.left); break;
        case 'out': for (const id of [...balls.keys()]) dropBall(id); for (const b of burns.values()) b.age = Math.max(b.age, TOAD.burn.lasts - 0.4); break;
        case 'land':
          if (actName(m.act) === 'smash') { wave(ringShape, golds[3], m.x, 0.08, m.z, TOAD.smash.radius * 1.35); burst('dust', m.x, 0.15, m.z, 22, 3.4, 1.7); }
          else wave(slashShape, golds[3], m.x, 0.55, m.z, TOAD.slash.radius, at.facing);
          break;
        case 'hit': toad?.hurt(); burst('ember', m.x + Math.sin(at.facing) * 0.5, 1.2, m.z + Math.cos(at.facing) * 0.5, m.big ? 12 : 6, 2); break;
        case 'beaten': burst('ember', m.x, 1.6, m.z, 30, 3.4, 1.6); break;
        case 'swing': {
          const mesh = new THREE.Mesh(swingShape, new THREE.MeshBasicMaterial({ color: golds[3], transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
          mesh.rotation.y = m.way; mesh.renderOrder = 3; group.add(mesh); swings.push({ mesh, player: m.player, age: 0 });
          break;
        }
        case 'hearts': break;
      }
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000;
      for (const m of [spot, full, edge, sweep, sweepFull, sweepEdge]) m.visible = false;
      if (toad && news) {
        const act = actName(news.act), age = news.age + Math.min(0.3, (now - heard) / 1000), share = 1 - Math.exp(-seconds * 12), was = { ...at };
        at.x += (news.x - at.x) * share; at.z += (news.z - at.z) * share;
        at.facing += Math.atan2(Math.sin(news.facing - at.facing), Math.cos(news.facing - at.facing)) * share;
        toad.group.position.set(at.x, 0, at.z); toad.group.rotation.y = at.facing;
        toad.pose(act, age, act === 'walk' ? Math.hypot(at.x - was.x, at.z - was.z) : 0, seconds);
        if (act === 'smash' && age < TOAD.smash.lands) {
          const { radius } = TOAD.smash, [x, z] = news.aim, grown = Math.min(1, age / 0.15) * radius;
          for (const [mesh, size] of [[spot, grown], [full, radius * Math.min(1, age / TOAD.smash.lands)], [edge, grown]] as const) { mesh.visible = age > 0.05; mesh.position.set(x, 0.06, z); mesh.scale.setScalar(size); }
        }
        if (act === 'slash' && age < TOAD.slash.lands) {
          const { radius } = TOAD.slash, grown = Math.min(1, age / 0.15) * radius;
          for (const [mesh, size] of [[sweep, grown], [sweepFull, radius * Math.min(1, age / TOAD.slash.lands)], [sweepEdge, grown]] as const) { mesh.visible = age > 0.05; mesh.position.set(at.x, 0.06, at.z); mesh.rotation.y = at.facing; mesh.scale.setScalar(size); }
        }
        fire.hold(toad.flameAt(staffAt), seconds, STAFF * toad.fire);
        if (act === 'fire' && age < 1 && Math.random() < seconds * 26) { const p = toad.flameAt(new THREE.Vector3()), a = Math.random() * 6.28; bits.push({ kind: 'ember', x: p.x + Math.sin(a) * 0.7, y: p.y, z: p.z + Math.cos(a) * 0.7, dx: -Math.sin(a) * 1.8, dy: 1.6, dz: -Math.cos(a) * 1.8, age: 0, life: 0.38, size: 0.8 }); }
      }

      for (const [id, ball] of balls) {
        const from = { x: ball.x, y: ball.y, z: ball.z };
        ball.age += seconds;
        ball.x += Math.sin(ball.way) * TOAD.fire.speed * seconds; ball.z += Math.cos(ball.way) * TOAD.fire.speed * seconds;
        if (ball.age > 3) { dropBall(id); continue; }
        // It leaves the staff up high and comes down to where people are.
        ball.y = FLIES + Math.max(0, 1 - ball.age * 2.4) ** 2;
        fire.ball(from, ball, seconds, BIG);
      }
      for (const [id, b] of burns) {
        const left = 1 - (b.age += seconds) / TOAD.burn.lasts;
        if (left <= 0) { lift(b.marks); burns.delete(id); continue; }
        fire.ground(b.x, b.z, TOAD.burn.radius, seconds, Math.min(1, left * 4));
        for (const m of b.marks) (m.material as THREE.MeshBasicMaterial).opacity = m.userData.opacity * Math.min(1, left * 6);
      }
      fire.update(seconds);

      const seen: Record<Bit['kind'], THREE.Matrix4[]> = { ember: [], dust: [] };
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]!;
        b.age += seconds; b.dy -= 8 * seconds; b.x += b.dx * seconds; b.z += b.dz * seconds; b.y = Math.max(0.05, b.y + b.dy * seconds);
        if (b.age > b.life) { bits.splice(i, 1); continue; }
        seen[b.kind].push(matrix(b.x, b.y, b.z, b.age * 9, Math.max(0.01, 1 - b.age / b.life) * b.size));
      }
      if (seen.ember.length || embers) place(embers ??= new Batch(ember(), true), seen.ember);
      if (seen.dust.length || dust) place(dust ??= new Batch(dustShape(), false), seen.dust);

      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i]!, t = (w.age += seconds) / 0.28, paint = w.mesh.material as THREE.MeshBasicMaterial;
        w.mesh.scale.setScalar(w.size * (0.6 + 0.4 * (1 - (1 - Math.min(1, t)) ** 2))); paint.opacity = 0.9 * Math.max(0, 1 - t);
        if (t > 1) { group.remove(w.mesh); paint.dispose(); waves.splice(i, 1); }
      }
      for (let i = swings.length - 1; i >= 0; i--) {
        const s = swings[i]!, person = game.people.get(s.player), paint = s.mesh.material as THREE.MeshBasicMaterial;
        s.age += seconds; paint.opacity = 0.85 * Math.max(0, 1 - s.age / 0.2);
        if (person) s.mesh.position.set(person.shown.x, 0.6, person.shown.z);
        if (s.age > 0.2 || !person) { group.remove(s.mesh); paint.dispose(); swings.splice(i, 1); }
      }
    },
  };
}
const dustShape = () => { const s = ember(), c = s.getAttribute('color'), to = new THREE.Color(stones[3]); for (let i = 0; i < c.count; i++) c.setXYZ(i, to.r, to.g, to.b); return s; };

export const toad = { live } satisfies FeatureView;
