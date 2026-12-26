// The fights with the Bellwether and the Seamantis: where they will hit, and everything that flies, falls and grows around them.
import * as THREE from 'three';
import type { BossKind, BossNews } from '../../../rules/features/bosses';
import { RAM, type LambAct } from '../../../rules/features/bosses/bellwether';
import { ahead, cross, far, reachOf, type Rock, type Spot } from '../../../rules/features/bosses/marks';
import { MANTIS } from '../../../rules/features/bosses/seamantis';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { explorer, JOINTS, outfitOf } from '../explorer';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { join, put } from '../shapes';
import { BellwetherFigure, boulderShape, chunk, lambShape } from './bellwether-figure';
import { BlowSparks, HOT, PALE } from './blow-sparks';
import type { BossFigure } from './boss-figure';
import { flat, Marks } from './boss-marks';
import type { FeatureView, Scene } from './scene';
import { button, needle, SeamantisFigure } from './seamantis-figure';
import { ember } from './toad-figure';

const { golds, stones } = COLORS;
type Boss = Extract<BossNews, { t: 'boss' }>;
type Hit = Extract<BossNews, { t: 'hit' }>;
interface Bit { x: number; y: number; z: number; dx: number; dy: number; dz: number; age: number; life: number; size: number; kind: 'ember' | 'dust' | 'chunk' | 'petal' }
interface Boulder extends Spot { age: number; /** Seconds since it broke, or -1. */ broke: number; lean: number }
interface Ring extends Spot { radius: number; rocks: Rock[]; mesh: THREE.Mesh; wake: THREE.Mesh }
interface Seam { from: Spot; way: number; at: number; shown: number }
interface LambSeen extends Spot { facing: number; act: LambAct; age: number; heard: number; hurt: number; hops: number }
/** Lightning that runs along the ground. */
interface Runs { mesh: THREE.Group; age: number; long: number }
interface Thread { a: number; b: number; button: Spot | null; left: number }
interface Shade extends Spot { facing: number; age: number; swing: number }

/** How wide each is down where the plants are, and how far out and how high a blow lands on it. */
const SIZE: Record<BossKind, { wide: number; out: number; high: number; make: () => BossFigure }> = {
  bellwether: { wide: 1.7, out: 1.55, high: 1.15, make: () => new BellwetherFigure() }, seamantis: { wide: 1.3, out: 1.05, high: 1.2, make: () => new SeamantisFigure() },
};
const SEEN = 40, SIDES = 96;
const painted = (shape: THREE.BufferGeometry, color: number) => { const c = shape.getAttribute('color'), to = new THREE.Color(color); for (let i = 0; i < c.count; i++) c.setXYZ(i, to.r, to.g, to.b); return shape; };
/** Someone's shadow that stands up: the shape of a player, all dark but for pale eyes. */
function shadeShape() {
  const dark = { cloak: 0x4a3c66, rim: 0x5d4d7c, scarf: 0x3f3358, ends: 0x3f3358, skin: 0x332a4a, eye: 0xf3e4ff, blush: 0x332a4a, nose: 0x332a4a, hood: outfitOf(0).hood } as const, parts = explorer(dark);
  return join((['left', 'right', 'body', 'armL', 'armR', 'head'] as const).map(name => put(parts[name], JOINTS[name]))).scale(0.031, 0.031, 0.031);
}
/** A jagged bolt from the sky to the ground, flat and facing the camera. */
function boltShape() {
  const at: number[] = [], left: [number, number][] = [], right: [number, number][] = [];
  let x = 0;
  for (let i = 0; i <= 9; i++) { const y = i / 9 * 9, w = 0.06 + i * 0.022; left.push([x - w, y]); right.push([x + w, y]); x += (i % 2 ? -1 : 1) * (0.35 + (i * 37 % 10) / 28); }
  for (let i = 0; i < 9; i++) { const [a, b, c, d] = [left[i]!, right[i]!, left[i + 1]!, right[i + 1]!]; at.push(...a, 0, ...b, 0, ...d, 0, ...a, 0, ...d, 0, ...c, 0); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}

/** Three crooked lines of lightning along +z, each one long. One after the other they make it flicker. */
function runShapes(wide: number) {
  return [3, 11, 29].map(seed => {
    const at: number[] = [], N = 15, mid = Array.from({ length: N + 1 }, (_, i) => [i === 0 ? 0 : (i % 2 ? 1 : -1) * (0.1 + ((i * seed * 7) % 10) / 45), i / N] as const);
    for (let i = 0; i < N; i++) { const [ax, az] = mid[i]!, [bx, bz] = mid[i + 1]!, a = wide * (1 - i / N * 0.45), b = wide * (1 - (i + 1) / N * 0.45); at.push(ax - a, 0, az, ax + a, 0, az, bx + b, 0, bz, ax - a, 0, az, bx + b, 0, bz, bx - b, 0, bz); }
    // Short branches
    for (const i of [4, 8, 11]) { const [x, z] = mid[i]!, s = x > 0 ? 1 : -1; at.push(x, 0, z - 0.012, x, 0, z + 0.012, x + s * 0.42, 0, z + 0.055); }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  });
}
/** How high each jump goes, in tiles. */
const HIGH: Record<string, number> = { leap: RAM.leap.high, pounce: 4.3, hop: 1.6 };

function live(game: Game): Scene {
  const group = new THREE.Group(), marks = new Marks(), sparks = new BlowSparks(), fight = fightOf(game), calm = matchMedia('(prefers-reduced-motion: reduce)'), nudge = { x: 0, z: 0 };
  group.add(marks.group, sparks.mesh);
  let figure: BossFigure | null = null, news: Boss | null = null, heard = 0, at = { x: 0, z: 0, facing: 0 }, clock = 0, clocked = '';
  // News comes ten times a second. In between it goes from where it was said to be last to where it is now, at an even speed.
  let before = { x: 0, z: 0, facing: 0 }, gap = 100;
  let shove = { x: 0, z: 0, size: 0 }, thump = 9, hard = 0, fell = false, shown = '';
  const nearest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
  const between = (now: number) => { const t = Math.min(1, (now - heard) / gap), to = news ?? before; return { x: before.x + (to.x - before.x) * t, z: before.z + (to.z - before.z) * t, facing: before.facing + nearest(to.facing - before.facing) * t }; };
  const bits: Bit[] = [], boulders = new Map<number, Boulder>(), rings: Ring[] = [], bolts: { mesh: THREE.Mesh; age: number }[] = [], waves: { mesh: THREE.Mesh; age: number; size: number; lasts: number }[] = [], seams: Seam[] = [], needles: (Spot & { age: number; turn: number })[] = [], blows: { m: Hit; at: number }[] = [];
  let thread: Thread | null = null, tied = 0, shade: Shade | null = null, shadeAt: Shade | null = null, shadeHurt = 9;

  const lambs = new Map<number, LambSeen>(), runs: Runs[] = [], arms: THREE.Group[] = [];
  let forked = 0, armsWay = 0, armsOn = false, armsHeard = 0;
  let cores: THREE.BufferGeometry[] | null = null, glows: THREE.BufferGeometry[] = [];
  /** One line of lightning on the ground: a pale core in a soft gold glow. */
  const lightning = () => {
    if (!cores) { cores = runShapes(0.085); glows = runShapes(0.24); }
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) for (const [shape, color, opacity, y] of [[glows[i]!, golds[2], 0.42, 0.1], [cores[i]!, 0xfff6cf, 1, 0.16]] as const) { const m = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })); m.position.y = y; m.renderOrder = 3; m.frustumCulled = false; m.userData = { i, opacity }; g.add(m); }
    group.add(g);
    return g;
  };
  const flicker = (g: THREE.Group, now: number, strong: number, shift = 0) => { const n = calm.matches ? 0 : Math.floor(now / 110 + shift) % 3; for (const m of g.children as THREE.Mesh[]) { m.visible = m.userData.i === n; (m.material as THREE.MeshBasicMaterial).opacity = m.userData.opacity * strong; } };
  const dropRun = (g: THREE.Group) => { group.remove(g); for (const m of g.children as THREE.Mesh[]) (m.material as THREE.Material).dispose(); };
  // Its shadow on the ground while it is up in the air.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), flat(0x3a2c4a, 0.35)); shadow.visible = false; shadow.renderOrder = -1; group.add(shadow);

  const batches = new Map<string, Batch>();
  /** Draws all copies of one shape, which is only made once there is something to draw. */
  const place = (name: string, make: () => THREE.BufferGeometry, list: THREE.Matrix4[], bright = false) => {
    let batch = batches.get(name);
    if (!batch) { if (!list.length) return; batches.set(name, batch = new Batch(make(), bright)); group.add(batch.group); }
    batch.place(list);
  };
  const matrix = (x: number, y: number, z: number, way: number, size: number | [number, number, number], lean = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, way, 0, 'YXZ')), typeof size === 'number' ? new THREE.Vector3().setScalar(size) : new THREE.Vector3(...size));
  const burst = (kind: Bit['kind'], x: number, y: number, z: number, count: number, fast: number, size = 1) => {
    for (let i = 0; i < count; i++) {
      const way = (i / count) * 6.283 + Math.random(), speed = fast * (0.6 + Math.random() * 0.7);
      bits.push({ kind, x, y, z, dx: Math.sin(way) * speed, dy: 1.5 + Math.random() * 2.5, dz: Math.cos(way) * speed, age: 0, life: (kind === 'chunk' ? 0.7 : 0.4) + Math.random() * 0.4, size: size * (0.7 + Math.random() * 0.8) });
    }
  };
  const roundShape = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), sweep = (from: number, arc: number) => new THREE.RingGeometry(from, 1, 40, 1, Math.PI / 2 - arc, arc * 2).rotateX(Math.PI / 2);
  const buttSweep = sweep(0.5, RAM.butt.arc), swatSweep = sweep(0.62, MANTIS.swat.arc), shadeSweep = sweep(0.5, MANTIS.shade.arc), sliceSweeps = [sweep(0.6, MANTIS.slash.arc[0]), sweep(0.55, MANTIS.slash.arc[2])];
  const wave = (shape: THREE.BufferGeometry, color: number, x: number, y: number, z: number, size: number, turn = 0, lasts = 0.28) => {
    const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    mesh.position.set(x, y, z); mesh.rotation.y = turn; mesh.renderOrder = 3; group.add(mesh); waves.push({ mesh, age: 0, size, lasts });
  };
  /** The two cuts of the scissors: a thin bright sliver along each line. */
  const cutShape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.09, 0, 0.45, -0.09, 0, 0.45, 0.09, 0, 0.45, 0, 0, 1, -0.09, 0, 0.45], 3));
  const shake = (strong: number) => { thump = 0; hard = strong; };
  const lasting = { bolt: null as THREE.BufferGeometry | null };

  // ---- The ring of the bell: a band that grows, but not past a boulder ----
  const bandOf = (mesh: THREE.Mesh, r: Ring, from: number, to: number) => {
    const p = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i <= SIDES; i++) {
      const a = i / SIDES * Math.PI * 2, reach = reachOf(r, a, RAM.toll.reach, r.rocks), inner = Math.min(from, reach), outer = Math.min(to, reach);
      p.setXYZ(i * 2, Math.sin(a) * inner, 0, Math.cos(a) * inner); p.setXYZ(i * 2 + 1, Math.sin(a) * outer, 0, Math.cos(a) * outer);
    }
    p.needsUpdate = true;
  };
  const bandMesh = (color: number, opacity: number, order: number) => {
    const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((SIDES + 1) * 6), 3)), index: number[] = [];
    for (let i = 0; i < SIDES; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    shape.setIndex(index);
    const mesh = new THREE.Mesh(shape, flat(color, opacity)); mesh.renderOrder = order; mesh.frustumCulled = false; group.add(mesh);
    return mesh;
  };
  const dropRing = (r: Ring) => { for (const m of [r.mesh, r.wake]) { group.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); } };

  // ---- The red thread ----
  const cord = (color: number, order: number) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color })); m.renderOrder = order; m.visible = false; m.frustumCulled = false; group.add(m); return m; };
  const line = cord(0xe23a42, 0), edge = cord(0x5d1c2e, 0), RED = new THREE.Color(0xe23a42), GOLD = new THREE.Color(golds[2]), RED_EDGE = new THREE.Color(0x5d1c2e), GOLD_EDGE = new THREE.Color(0x8a5a1c);
  (edge.material as THREE.MeshBasicMaterial).side = THREE.BackSide;
  const personAt = (id: number) => game.people.get(id)?.shown ?? null;
  const ends = (): [THREE.Vector3, THREE.Vector3] | null => {
    if (!thread) return null;
    const a = personAt(thread.a), b = thread.b ? personAt(thread.b) : thread.button;
    return a && b ? [new THREE.Vector3(a.x, 0.52, a.z), new THREE.Vector3(b.x, thread.b ? 0.52 : 0.26, b.z)] : null;
  };
  /** Whether her scissors will cut it where it is now. */
  const caught = (a: Spot, b: Spot) => [...marks.all.values()].some(m => m.look === 'stitch' && m.off < 0 && m.mark.shape === 'lane' && cross(a, b, at, ahead(at, at.facing + m.mark.way, m.mark.long)));

  const clear = () => {
    if (figure) group.remove(figure.group);
    figure = null; news = null; fight.boss = null; shown = ''; thread = shade = shadeAt = null; blows.length = seams.length = needles.length = 0; boulders.clear(); marks.clear();
    for (const r of rings) dropRing(r); rings.length = 0; for (const b of bolts) group.remove(b.mesh); bolts.length = 0;
    for (const r of runs) dropRun(r.mesh); runs.length = 0; for (const a of arms) dropRun(a); arms.length = 0; armsOn = false; lambs.clear(); shadow.visible = false;
    nudge.x = nudge.z = 0; thump = 9; line.visible = edge.visible = false;
  };
  const blow = (m: Hit) => {
    if (!news) return;
    const { out, high } = SIZE[news.kind], heavy = m.big || fight.isHeavy(m.by), who = personAt(m.by) ?? { x: m.x + Math.sin(at.facing), z: m.z + Math.cos(at.facing) }, way = Math.atan2(who.x - at.x, who.z - at.z), x = at.x + Math.sin(way) * out, z = at.z + Math.cos(way) * out, mine = m.by === game.you;
    fight.struck(m.by, x, z, way + Math.PI, m.blocked, heavy);
    if (m.blocked) { burst('dust', x, high, z, 5, 2.2, 0.8); if (!m.far) sparks.throw(x, high, z, way, 7, 0.6, PALE); return; }
    // Only your own blows light it up fully, or it would be white all the time with several people around it.
    figure?.hurt(heavy ? 1.6 : 1, calm.matches ? 0.2 : mine ? 1 : 0.25); shove = { x: -Math.sin(way), z: -Math.cos(way), size: heavy ? 0.45 : 0.28 };
    if (figure instanceof BellwetherFigure) figure.strike(heavy ? 0.5 : 0.25);
    burst(news.kind === 'seamantis' ? 'petal' : 'dust', x, high, z, heavy ? 10 : 5, 3, 1.1); burst('ember', x, high, z, heavy ? 8 : 4, 3.4, 1);
    if (!m.far) sparks.throw(x, high, z, way, (heavy ? 34 : 20) * (mine ? 1 : 0.4), (heavy ? 1.35 : 1) * (mine ? 1 : 0.75), HOT);
  };

  const bolt = (x: number, z: number, y = 0) => {
    const mesh = new THREE.Mesh(lasting.bolt ??= boltShape(), new THREE.MeshBasicMaterial({ color: golds[3], side: THREE.DoubleSide, transparent: true, depthWrite: false }));
    mesh.position.set(x, y, z); mesh.rotation.set(0, 0.733, 0); mesh.scale.x = Math.random() < 0.5 ? -1 : 1; mesh.renderOrder = 4; group.add(mesh); bolts.push({ mesh, age: 0 });
  };
  /** Where its horns are, about. */
  const horns = () => ahead(at, at.facing, 1);
  const did = ({ what, x, z, way = 0, long = 1 }: Extract<BossNews, { t: 'did' }>) => {
    const note = (sound: string) => fight.note({ t: 'boss', sound, x, z });
    switch (what) {
      // The Bellwether
      case 'boulder': burst('dust', x, 0.15, z, 14, 2.4, 1.5); note('rumble'); break;
      case 'butt': wave(buttSweep, golds[3], x, 0.6, z, RAM.butt.radius, at.facing); note('swoosh'); break;
      case 'charge': note('gallop'); burst('dust', x, 0.15, z, 16, 3, 1.7); break;
      case 'crash': shake(0.2); note('crash'); burst('chunk', x, 0.9, z, 12, 3.4, 1); burst('dust', x, 0.4, z, 22, 3.6, 1.9); wave(roundShape, stones[4], x, 0.1, z, 2.6); break;
      case 'stop': shake(0.07); burst('dust', x + Math.sin(way) * 1.2, 0.15, z + Math.cos(way) * 1.2, 16, 2.6, 1.7); note('skid'); break;
      case 'broke': for (const b of boulders.values()) if (far(b, { x, z }) < 0.3) b.broke = 0; burst('chunk', x, 0.7, z, 16, 3, 1.25); burst('dust', x, 0.3, z, 18, 2.8, 1.8); note('rumble'); break;
      case 'ring': {
        if (figure instanceof BellwetherFigure) figure.strike(1);
        shake(0.09); note('bell'); burst('dust', x, 0.15, z, 18, 3, 1.5);
        rings.push({ x, z, radius: RAM.toll.from, rocks: [...boulders.values()].filter(b => b.broke < 0).map(b => ({ x: b.x, z: b.z, radius: RAM.boulders.radius })), mesh: bandMesh(golds[2], 0.95, 1), wake: bandMesh(golds[3], 0.45, 0) });
        break;
      }
      case 'bolt': {
        bolt(x, z);
        wave(roundShape, golds[2], x, 0.1, z, RAM.burst.radius); burst('ember', x, 0.3, z, 10, 3, 1.1); burst('dust', x, 0.1, z, 8, 2.4, 1.3); note('zap'); break;
      }
      case 'fork': { const mesh = lightning(); mesh.position.set(x, 0, z); mesh.rotation.y = way; runs.push({ mesh, age: 0, long }); const e = ahead({ x, z }, way, long); burst('ember', e.x, 0.3, e.z, 6, 2.6, 1); if (performance.now() - forked > 100) { forked = performance.now(); note('crackle'); shake(0.07); const h = horns(); burst('dust', h.x, 0.15, h.z, 14, 2.8, 1.5); burst('ember', h.x, 0.6, h.z, 10, 3, 1.2); } break; }
      case 'jump': note('leap'); burst('dust', x, 0.12, z, 22, 3.2, 1.7); wave(roundShape, stones[4], x, 0.1, z, 2.2); break;
      case 'land': shake(0.24); note('thud'); burst('dust', x, 0.15, z, 34, 4.6, 2.1); burst('chunk', x, 0.2, z, 10, 3.6, 0.8); wave(roundShape, golds[3], x, 0.1, z, RAM.leap.radius + 0.6, 0, 0.35); break;
      case 'wheel': if (performance.now() - forked > 100) { forked = performance.now(); note('crackle'); shake(0.12); bolt(x, z, 2.2); burst('ember', x, 1.6, z, 18, 4, 1.3); } break;
      case 'part': { const h = horns(); bolt(h.x, h.z, 1.8); note('bleat'); note('zap'); shake(0.12); wave(roundShape, golds[2], x, 0.1, z, 4.5, 0, 0.5); burst('ember', x, 2, z, 24, 4, 1.4); break; }
      case 'shed': note('baa'); burst('dust', x, 1.6, z, 26, 3.4, 1.9); break;
      case 'lambhit': { note('soft'); sparks.throw(x, 0.6, z, way + Math.PI, 14, 0.8, HOT); let best: LambSeen | null = null; for (const l of lambs.values()) if (!best || far(l, { x, z }) < far(best, { x, z })) best = l; if (best) best.hurt = 0; break; }
      case 'lambzap': bolt(x, z); wave(roundShape, golds[2], x, 0.1, z, RAM.lamb.blast); burst('ember', x, 0.3, z, 8, 2.8, 1); note('zap'); break;
      case 'lambgone': burst('dust', x, 0.4, z, 14, 2.2, 1.5); burst('ember', x, 0.5, z, 5, 2.4, 0.9); note('baa'); break;
      case 'lambburst': shake(0.14); bolt(x, z, 0.4); wave(roundShape, golds[3], x, 0.6, z, 2.4, 0, 0.35); burst('ember', x, 1, z, 26, 4.4, 1.4); burst('dust', x, 0.8, z, 16, 3, 1.7); note('zap'); note('crash'); break;
      // The Seamantis
      case 'slice': case 'sweep': { const n = what === 'sweep' ? 2 : 0; wave(sliceSweeps[n ? 1 : 0]!, 0xfff8ee, x, 0.85, z, MANTIS.slash.radius[n]!, at.facing, n ? 0.4 : 0.3); note('swoosh'); if (n) { burst('petal', x, 0.9, z, 14, 3.4, 1.2); burst('dust', x, 0.15, z, 14, 3, 1.4); } break; }
      case 'pounce': shake(0.18); note('thud'); note('snip'); burst('dust', x, 0.15, z, 26, 4, 1.8); burst('petal', x, 0.6, z, 14, 3, 1.3); wave(roundShape, 0xfff8ee, x, 0.1, z, MANTIS.pounce.radius + 0.4, 0, 0.32); break;
      case 'hop': note('swoosh'); burst('petal', x, 0.5, z, 7, 2, 1.1); burst('dust', x, 0.12, z, 8, 2, 1.2); break;
      case 'swat': wave(swatSweep, 0xfff8ee, x, 0.8, z, MANTIS.swat.radius, at.facing); note('swoosh'); break;
      case 'snip': {
        note('snip');
        const side = news?.more.side === -1 ? -1 : 1;
        for (const w of [at.facing, at.facing + side * MANTIS.snip.apart]) wave(cutShape, 0xfff8ee, x + Math.sin(w) * 0.9, 0.5, z + Math.cos(w) * 0.9, MANTIS.snip.long - 0.9, w, 0.24);
        break;
      }
      case 'seam': seams.push({ from: { x, z }, way, at: MANTIS.sew.from, shown: MANTIS.sew.from }); note('stitch'); break;
      case 'tie': tied = 0; note('thread'); break;
      case 'jam': note('jam'); shake(0.08); burst('ember', at.x + Math.sin(at.facing) * 1.8, 1.4, at.z + Math.cos(at.facing) * 1.8, 16, 3, 1.4); break;
      case 'untied': note('untied'); break;
      case 'shade': note('shade'); burst('dust', x, 0.3, z, 14, 1.8, 1.3); break;
      case 'slash': wave(shadeSweep, 0xcdb4ec, x, 0.6, z, MANTIS.shade.reach, way); note('swoosh'); break;
      case 'shadehit': shadeHurt = 0; note('soft'); sparks.throw(x, 0.8, z, Math.random() * 6, 12, 0.7, PALE); break;
      case 'faded': burst('dust', x, 0.6, z, 20, 2.2, 1.4); note('untied'); break;
    }
  };

  return {
    group, nudge,
    get walkers() {
      const all = figure?.group.visible && news ? [{ x: at.x, z: at.z, r: SIZE[news.kind].wide }] : [];
      for (const l of lambs.values()) if (l.act !== 'fly') all.push({ x: l.x, z: l.z, r: 0.45 });
      return shadeAt ? [...all, { x: shadeAt.x, z: shadeAt.z, r: 0.35 }] : all;
    },
    welcome() { clear(); },
    news(message) {
      const m = message as BossNews;
      switch (m.t) {
        case 'boss': {
          if (!figure || news?.kind !== m.kind) { clear(); figure = SIZE[m.kind].make(); group.add(figure.group); at = { x: m.x, z: m.z, facing: m.facing }; burst('dust', m.x, 0.2, m.z, 20, 3, 1.8); before = { ...at }; gap = 100; } else if (news) { before = between(performance.now()); gap = Math.min(150, Math.max(60, gap + (performance.now() - heard - gap) * 0.2)); }
          news = m; heard = performance.now();
          const list = (m.more.boulders ?? []) as [number, number, number][];
          for (const [id, x, z] of list) { const b = boulders.get(id); if (!b || b.broke >= 0 && far(b, { x, z }) > 0.1 || b.broke < 0 && far(b, { x, z }) > 0.1) boulders.set(id, { x, z, age: 0, broke: -1, lean: id * 1.9 }); }
          const herd = (m.more.lambs ?? []) as (Spot & { id: number; facing: number; act: LambAct; age: number })[];
          for (const l of herd) { const old = lambs.get(l.id); if (old) Object.assign(old, { act: l.act, age: l.age, heard }); else lambs.set(l.id, { ...l, heard, hurt: 9, hops: l.id }); }
          for (const id of lambs.keys()) if (!herd.some(l => l.id === id)) lambs.delete(id);
          const wheel = m.more.wheel as { way: number; side: number; on: boolean } | null | undefined;
          if (wheel?.on) { if (!armsOn) armsWay = wheel.way; armsOn = true; armsHeard = heard; } else armsOn = false;
          thread = (m.more.thread ?? null) as Thread | null; if (thread) { const spot = thread.button as unknown as [number, number] | null; thread = { ...thread, button: spot && { x: spot[0], z: spot[1] } }; }
          shade = (m.more.shade ?? null) as Shade | null;
          break;
        }
        case 'gone': if (news && news.act !== 'beaten') burst('dust', news.x, 0.5, news.z, 26, 3, 2); clear(); break;
        case 'mark': marks.add(m.id, m.mark, m.lands, m.turns, m.look); break;
        case 'off': marks.off(m.ids); break;
        // It shows when the fist or blade gets there, which is a moment after the server decided.
        case 'hit': blows.push({ m, at: performance.now() + fight.untilContact(m.by, performance.now()) }); break;
        case 'did': did(m); break;
        case 'beaten': fell = false; for (const b of boulders.values()) if (b.broke < 0) b.broke = 0; break;
      }
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000, seen = figure !== null && news !== null && Math.hypot(news.x - game.position.x, news.z - game.position.z) < SEEN;
      if (figure) figure.group.visible = seen;
      if (!seen) fight.boss = null;
      if (figure && news && seen) {
        const { act, kind } = news, runs = news.more.runs === true, share = fight.frozen && !runs ? 0 : 1 - Math.exp(-seconds * (runs || news.more.air ? 60 : 18)), was = { ...at }, goal = between(now);
        // Its own clock, so that news which comes a little early or late doesn't make a move jump.
        const told = news.age + Math.min(0.3, (now - heard) / 1000), key = `${act} ${news.more.again === true}`, still = fight.frozen; if (!still) clock += seconds;
        if (key !== clocked || Math.abs(told - clock) > 0.3) { clocked = key; clock = told; } else if (!still) clock += (told - clock) * Math.min(1, seconds * 7);
        const age = clock;
        at.x += (goal.x - at.x) * share; at.z += (goal.z - at.z) * share;
        // Beaten, it turns to the camera, so that its face shows as it goes down.
        const facing = act === 'beaten' ? 0.75 : goal.facing;
        at.facing += nearest(facing - at.facing) * (act === 'beaten' ? 1 - Math.exp(-seconds * 3) : share);
        if (act === 'beaten' && !fell && age >= 1.05) { fell = true; shake(0.16); fight.dropped(at.x, at.z, 1); burst('dust', at.x, 0.2, at.z, 30, 3.6, 2); if (kind === 'seamantis') burst('petal', at.x, 0.8, at.z, 26, 2.6, 1.4); }
        fight.boss = act === 'beaten' ? null : { x: at.x, z: at.z, radius: kind === 'bellwether' ? RAM.radius : MANTIS.radius, resting: false };
        while (blows[0] && blows[0].at <= now) blow(blows.shift()!.m);
        if (!fight.frozen) shove.size *= Math.exp(-seconds * 9);
        const trembles = fight.frozen ? 0.05 * Math.sin(now * 0.4) : 0;
        const air = news.more.air as [number, number] | null | undefined, t = air ? Math.min(1, Math.max(0, (age - air[0]) / (air[1] - air[0]))) : 0;
        // Up fast, a moment at the top, and down faster.
        const high = (act === 'pounce' && air && air[0] > 0.3 && air[1] - air[0] < 0.82 ? 2.9 : HIGH[act] ?? 0) * Math.sin(Math.PI * t ** 1.25) ** 0.8;
        shadow.visible = high > 0.05; shadow.position.set(at.x, 0.06, at.z); shadow.scale.setScalar(SIZE[kind].wide * (1 - high * 0.07)); (shadow.material as THREE.MeshBasicMaterial).opacity = 0.4 * Math.min(1, high);
        figure.group.position.set(at.x + shove.x * shove.size + trembles, high, at.z + shove.z * shove.size); figure.group.rotation.y = at.facing;
        if (act !== shown) {
          if (act === 'rise' && age < 1) fight.note({ t: 'boss', sound: kind === 'bellwether' ? 'bleat' : 'snips', x: at.x, z: at.z });
          if (act === 'fork' || act === 'wheel') { const h = horns(); bolt(h.x, h.z, 1.9); fight.note({ t: 'boss', sound: 'zap', x: h.x, z: h.z }); burst('ember', h.x, 2.6, h.z, 12, 2.6, 1.2); }
          if (act === 'burst') fight.note({ t: 'boss', sound: 'storm', x: at.x, z: at.z });
          shown = act;
        }
        figure.shine(elapsed);
        if (!fight.frozen) figure.pose(act, age, Math.hypot(at.x - was.x, at.z - was.z), seconds, news.more);
        // Its horns spark while lightning gathers in them.
        if (kind === 'bellwether' && (act === 'fork' && age < RAM.fork.lands + RAM.fork.second || act === 'wheel' || act === 'burst') && Math.random() < seconds * 26) { const h = horns(); burst('ember', h.x + (Math.random() - 0.5) * 1.6, 2.2 + Math.random() * 0.6, h.z + (Math.random() - 0.5) * 1.6, 1, 1.2, 0.9); }
        if (act === 'charge') {
          const front = ahead(at, at.facing, runs ? -0.6 : 0.9);
          if (Math.random() < seconds * (runs ? 60 : 14)) burst('dust', front.x + (Math.random() - 0.5) * 1.4, 0.12, front.z + (Math.random() - 0.5) * 1.4, 2, 1.7, runs ? 1.7 : 1.1);
        }
      }
      marks.frame(seconds, figure ? at : null);
      thump += seconds;
      const push = calm.matches || thump > 0.5 || Math.hypot(game.position.x - at.x, game.position.z - at.z) > 14 ? 0 : hard * Math.exp(-thump * 9) * Math.cos(thump * 38);
      nudge.x = nudge.z = push * 0.7;

      // Boulders push up out of the ground, and sink back once they are broken.
      const stand: THREE.Matrix4[] = [];
      for (const [id, b] of boulders) {
        b.age += seconds;
        if (b.broke >= 0 && (b.broke += seconds) > 0.35) { if (b.broke > 0.4 && (!news || !(news.more.boulders as unknown[] | undefined)?.some(o => (o as number[])[0] === id))) boulders.delete(id); continue; }
        const t = Math.min(1, b.age / 0.45), up = b.broke >= 0 ? 1 - b.broke / 0.35 : 1 - (1 - t) ** 3 + Math.sin(t * Math.PI) * 0.12, hit = news?.act === 'stuck' && news.more.into === id ? Math.sin(now * 0.05) * 0.03 : 0;
        stand.push(matrix(b.x + hit, (up - 1) * 1.7, b.z, b.lean, b.broke >= 0 ? [1 + b.broke, up, 1 + b.broke] : 1));
      }
      place('boulder', boulderShape, stand);

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]!, gone = (r.radius += RAM.toll.speed * seconds) - RAM.toll.reach;
        if (gone > 0.6) { dropRing(r); rings.splice(i, 1); continue; }
        for (const m of [r.mesh, r.wake]) m.position.set(r.x, 0.07, r.z);
        bandOf(r.mesh, r, r.radius - 0.24, r.radius + 0.06); bandOf(r.wake, r, r.radius - 0.75, r.radius - 0.42);
        const pale = Math.max(0, 1 - Math.max(0, gone) / 0.6); (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95 * pale; (r.wake.material as THREE.MeshBasicMaterial).opacity = 0.5 * pale;
        if (gone < 0) for (let n = Math.ceil(seconds * 70); n > 0; n--) { const a = Math.random() * 6.283; if (r.radius < reachOf(r, a, RAM.toll.reach, r.rocks)) bits.push({ kind: 'dust', x: r.x + Math.sin(a) * r.radius, y: 0.1, z: r.z + Math.cos(a) * r.radius, dx: Math.sin(a) * 1.6, dy: 1.6 + Math.random() * 1.2, dz: Math.cos(a) * 1.6, age: 0, life: 0.35, size: 0.8 + Math.random() * 0.5 }); }
      }
      for (let i = runs.length - 1; i >= 0; i--) {
        const r = runs[i]!, t = (r.age += seconds);
        if (t > 0.5) { dropRun(r.mesh); runs.splice(i, 1); continue; }
        r.mesh.scale.set(1, 1, r.long * Math.min(1, 0.15 + t / 0.1)); flicker(r.mesh, now, 1 - Math.max(0, t - 0.22) / 0.28, i);
      }
      // The arms that go around. Between two messages they keep turning by themselves.
      const wheel = news?.more.wheel as { way: number; side: number; on: boolean } | null | undefined;
      if (armsOn && wheel && news) {
        const { arms: count, long, turns } = RAM.wheel, goal = wheel.way + wheel.side * turns * Math.min(0.3, (now - armsHeard) / 1000), rocks = [...boulders.values()].filter(b => b.broke < 0).map(b => ({ x: b.x, z: b.z, radius: RAM.boulders.radius }));
        armsWay += wheel.side * turns * seconds; armsWay += Math.atan2(Math.sin(goal - armsWay), Math.cos(goal - armsWay)) * Math.min(1, seconds * 8);
        while (arms.length < count) arms.push(lightning());
        arms.forEach((a, i) => { const way = armsWay + i / count * Math.PI * 2, reach = reachOf(at, way, long, rocks), tip = ahead(at, way, reach); a.position.set(at.x, 0.1, at.z); a.rotation.y = way; a.scale.set(1.25, 1, reach); flicker(a, now, 1, i); if (Math.random() < seconds * 14) burst('ember', tip.x, 0.2, tip.z, 1, 1.8, 0.9); });
      } else if (arms.length) { for (const a of arms) dropRun(a); arms.length = 0; }

      const herd: THREE.Matrix4[] = [];
      for (const l of lambs.values()) {
        const sent = ((news?.more.lambs ?? []) as (Spot & { id: number; facing: number })[]).find(o => lambs.get(o.id) === l), age = l.age + Math.min(0.3, (now - l.heard) / 1000), was = { x: l.x, z: l.z };
        if (sent) { const k = 1 - Math.exp(-seconds * (l.act === 'hop' ? 12 : 24)); l.x += (sent.x - l.x) * k; l.z += (sent.z - l.z) * k; l.facing += Math.atan2(Math.sin(sent.facing - l.facing), Math.cos(sent.facing - l.facing)) * k; }
        l.hurt += seconds; l.hops += far(l, was) * 3.6;
        const { crouch, leaps } = RAM.lamb, squash = Math.max(0, 1 - l.hurt / 0.2) * 0.25, bounce = Math.abs(Math.sin(l.hops));
        let y = 0, lean = 0, tall = 1 + Math.sin(now * 0.005 + l.hops) * 0.03, turn = l.facing;
        if (l.act === 'pop') y = Math.sin(Math.min(1, age / 0.5) * Math.PI) * 1.9 + 0.9 * (1 - Math.min(1, age / 0.5));
        else if (l.act === 'hop') { y = bounce * 0.34; tall = 0.88 + bounce * 0.22; }
        else if (l.act === 'crouch') { const t = Math.min(1, age / (crouch - leaps)); tall = 1 - t * 0.32; turn += Math.sin(now * 0.045) * 0.09 * t; if (Math.random() < seconds * 22) burst('ember', l.x, 0.8, l.z, 1, 1.3, 0.7); }
        else if (l.act === 'leap') { const t = Math.min(1, age / leaps); y = Math.sin(t * Math.PI) * 1.1; tall = 1.15; lean = (t - 0.5) * 1; }
        else if (l.act === 'fly') { y = 0.3 + Math.abs(Math.sin(age * 6)) * 0.4; turn += age * 16; lean = age * 11; }
        herd.push(matrix(l.x, y, l.z, turn, [1.25 * (1 + squash) * (2 - tall), 1.25 * tall * (1 - squash), 1.25 * (1 + squash) * (2 - tall)], lean));
      }
      place('lamb', lambShape, herd);
      for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]!, t = (b.age += seconds) / 0.26; (b.mesh.material as THREE.MeshBasicMaterial).opacity = calm.matches ? 0.7 * (1 - t) : t < 0.3 ? 1 : 1 - (t - 0.3) / 0.7; if (t >= 1) { group.remove(b.mesh); (b.mesh.material as THREE.Material).dispose(); bolts.splice(i, 1); } }

      // The seam: a needle every so often, up and back down, and a stitch of thread between them.
      const { sew } = MANTIS;
      for (let i = seams.length - 1; i >= 0; i--) {
        const s = seams[i]!; s.at += sew.speed * seconds;
        while (s.shown < s.at && s.shown < sew.long) { const p = ahead(s.from, s.way, s.shown), side = needles.length % 2 ? 0.22 : -0.22; needles.push({ x: p.x + Math.cos(s.way) * side, z: p.z - Math.sin(s.way) * side, age: 0, turn: s.way }); burst('dust', p.x, 0.1, p.z, 3, 1.4, 1); s.shown += sew.every; }
        if (s.shown >= sew.long) seams.splice(i, 1);
      }
      const up: THREE.Matrix4[] = [];
      for (let i = needles.length - 1; i >= 0; i--) { const n = needles[i]!, t = (n.age += seconds); if (t > 0.85) { needles.splice(i, 1); continue; } const high = t < 0.1 ? t / 0.1 : t > 0.6 ? 1 - (t - 0.6) / 0.25 : 1; up.push(matrix(n.x, (high - 1) * 1.45, n.z, n.turn, 1.15, 0.22)); }
      place('needle', needle, up);

      const spots = ends();
      line.visible = edge.visible = spots !== null;
      if (spots) {
        tied += seconds;
        // It flies out from her spool, and then sags between the two, less the further they are apart.
        const [a, b] = spots, grown = Math.min(1, tied / 0.18), from = figure instanceof SeamantisFigure && grown < 1 ? figure.spool(new THREE.Vector3()) : b, end = from.clone().lerp(b, grown), long = a.distanceTo(end), sag = Math.min(0.42, 2.2 / Math.max(2, long)), golden = caught(a, b);
        const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const t = i / 8, p = a.clone().lerp(end, t); p.y = Math.max(0.06, p.y - Math.sin(Math.PI * t) * sag); return p; }));
        for (const [mesh, thick] of [[line, golden ? 0.06 : 0.045], [edge, golden ? 0.09 : 0.07]] as const) { mesh.geometry.dispose(); mesh.geometry = new THREE.TubeGeometry(curve, 22, thick, 7); }
        const paint = line.material as THREE.MeshBasicMaterial, rim = edge.material as THREE.MeshBasicMaterial;
        // Gold: her scissors would cut it here. It blinks shortly before it lets go by itself.
        paint.color.copy(golden ? GOLD : RED); rim.color.copy(golden ? GOLD_EDGE : RED_EDGE);
        if (thread!.left < 1.5 && Math.sin(now * 0.03) > 0.3) line.visible = edge.visible = false;
      }
      place('button', button, thread?.button ? [matrix(thread.button.x, 0, thread.button.z, 0.4, Math.min(1, 0.3 + tied * 5))] : []);

      if (shade) {
        shadeAt ??= { ...shade };
        const share = 1 - Math.exp(-seconds * 12); shadeAt.x += (shade.x - shadeAt.x) * share; shadeAt.z += (shade.z - shadeAt.z) * share; shadeAt.facing += Math.atan2(Math.sin(shade.facing - shadeAt.facing), Math.cos(shade.facing - shadeAt.facing)) * share;
        shadeAt.age = shade.age + Math.min(0.3, (now - heard) / 1000); shadeAt.swing = shade.swing < 0 ? -1 : shade.swing + Math.min(0.3, (now - heard) / 1000);
      } else shadeAt = null;
      shadeHurt += seconds;
      if (shadeAt) {
        // It gets up from the ground, and winds up before it strikes.
        const { lands } = MANTIS.shade, rise = Math.min(1, shadeAt.age / 0.5), s = shadeAt.swing, wind = s < 0 ? 0 : s < lands ? -Math.min(1, s / (lands * 0.8)) * 0.75 : Math.max(0, 1 - (s - lands) / 0.3) * 0.95, squash = Math.max(0, 1 - shadeHurt / 0.2) * 0.18;
        place('shade', shadeShape, [matrix(shadeAt.x, Math.sin(now * 0.004) * 0.03, shadeAt.z, shadeAt.facing + wind, [1 + squash, Math.max(0.03, rise) * (1 - squash), 1 + squash], s >= 0 && s < lands ? -0.12 * Math.min(1, s / lands) : 0)]);
      } else place('shade', shadeShape, []);

      const loose: Record<Bit['kind'], THREE.Matrix4[]> = { ember: [], dust: [], chunk: [], petal: [] };
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]!;
        b.age += seconds; b.dy -= (b.kind === 'petal' ? 3.5 : 8) * seconds; b.x += b.dx * seconds; b.z += b.dz * seconds; b.y = Math.max(0.05, b.y + b.dy * seconds);
        if (b.age > b.life) { bits.splice(i, 1); continue; }
        loose[b.kind].push(matrix(b.x, b.y, b.z, b.age * 9, Math.max(0.01, 1 - b.age / b.life) * b.size));
      }
      place('ember', () => painted(ember(), golds[2]), loose.ember, true); place('dust', () => painted(ember(), stones[3]), loose.dust); place('chunk', chunk, loose.chunk); place('petal', () => painted(ember(), 0xf2adc4).scale(1.5, 0.4, 1), loose.petal);
      sparks.frame(seconds);

      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i]!, t = (w.age += seconds) / w.lasts, paint = w.mesh.material as THREE.MeshBasicMaterial;
        w.mesh.scale.setScalar(w.size * (0.75 + 0.25 * (1 - (1 - Math.min(1, t)) ** 2))); paint.opacity = 0.9 * Math.max(0, 1 - t);
        if (t > 1) { group.remove(w.mesh); paint.dispose(); waves.splice(i, 1); }
      }
    },
  };
}

export const bosses = { live } satisfies FeatureView;
