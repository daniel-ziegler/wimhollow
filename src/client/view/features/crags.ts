// What the mountain's enemies leave in the world: cracks in the ground and the stones that come up from them, the
// blasts of an Oompaw, a Fleecer's landing places and its coat, and the stars around whoever is dizzy.
import * as THREE from 'three';
import type { CragNews } from '../../../rules/features/crag-stones';
import { BLAST, blastWay, longOf, type Way } from '../../../rules/features/horn-blast';
import { FLEECE } from '../../../rules/features/kinds/fleecer';
import { isUnder } from '../../../rules/features/kinds/moletain';
import { HORN, hornOf } from '../../../rules/features/kinds/oompaw';
import { fightOf, type Happening, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import { Effects } from '../../pack/fx';
import { LOOK } from '../../pack/look';
import { Batch, ON_GROUND } from '../ink';
import { aboveYou } from '../mountain/ground';
import { Turf, type Seats } from '../mountain/turf';
import { COLORS } from '../palette';
import { join, part } from '../shapes';
import { hump, past, TAU } from './beast';
import { FACING } from './combat';
import { coatShape } from './fleecer-figure';
import { ROCK } from './moletain-figure';
import type { FeatureView, Scene } from './scene';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';

const { corals, golds } = COLORS, EARTH = 0x7d5646, CREAM = golds[3];
type Point = readonly [x: number, z: number];
const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, forceSinglePass: true, ...ON_GROUND });
/** A band along a line on the ground, as wide as `wide` says from 0 at its start to 1 at its end. */
function band(points: readonly Point[], wide: (t: number) => number) {
  const at: number[] = [], many = points.length - 1, side = points.map((_, i) => { const a = points[Math.max(0, i - 1)]!, b = points[Math.min(many, i + 1)]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long] as const; });
  const edge = (i: number, k: number) => { const [x, z] = points[i]!, w = wide(i / many) / 2 * k; return [x + side[i]![0] * w, 0, z + side[i]![1] * w] as const; };
  for (let i = 0; i < many; i++) at.push(...edge(i, -1), ...edge(i, 1), ...edge(i + 1, 1), ...edge(i, -1), ...edge(i + 1, 1), ...edge(i + 1, -1));
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
/** A line that zigzags a little, as the ground splits. The points stay close to where the stones come up. */
function split(path: readonly number[]): Point[] {
  const points: Point[] = [];
  for (let i = 0; i + 3 < path.length; i += 2) {
    const [ax, az, bx, bz] = path.slice(i, i + 4) as [number, number, number, number], long = Math.hypot(bx - ax, bz - az) || 1, parts = Math.max(2, Math.round(long / 0.2));
    for (let k = 0; k < parts; k++) { const t = k / parts, off = k ? ((Math.sin((i + k) * 91.7 + ax * 13) * 43758.5) % 1) * 0.13 : 0; points.push([ax + (bx - ax) * t - (bz - az) / long * off, az + (bz - az) * t + (bx - ax) / long * off]); }
  }
  points.push([path.at(-2)!, path.at(-1)!]);
  return points;
}

/** What the Moletain breaks out of the mountain: one tall splinter of rock and smaller ones that lean away from it, with hard edges, a snapped-off top and earth still on them. */
function stoneShape(seed: number) {
  const parts: THREE.BufferGeometry[] = [], random = (n: number) => { const v = Math.sin(seed * 91.7 + n * 47.3) * 43758.5; return v - Math.floor(v); }, light = new THREE.Color(0xb9bfd2), shade = new THREE.Color(0x474c74), soil = new THREE.Color(EARTH), sun = new THREE.Vector3(-0.45, 0.62, 0.64).normalize(), n = new THREE.Vector3(), e = new THREE.Vector3(), c = new THREE.Color();
  for (const [i, [far, wide, high, lean]] of ([[0, 0.25, 1.2, 0.1], [0.24, 0.17, 0.74, 0.42], [0.24, 0.14, 0.5, 0.62], [0.2, 0.12, 0.36, 0.7]] as const).entries()) {
    const sides = 5 + (i + seed) % 2, a = seed * 2.1 + i * 2.2 + random(i) * 0.7, grow = random(i + 30) * TAU, points: number[] = [];
    // Five rings: far under the ground, at the ground, two up the rock, and the slanting break at the top.
    const spot = (ring: number, k: number) => { const w = (k % sides + 0.55 * random(i * 9 + k % sides)) / sides * TAU, r = wide * [0.8, 1, 0.92, 0.62, 0.17][ring]! * (0.85 + 0.35 * random(i * 31 + ring * 7 + k % sides)), y = high * [-1, 0, 0.42, 0.78, 1][ring]! + (ring > 1 ? high * 0.09 * Math.cos(w - grow) * ring / 2 : 0); return new THREE.Vector3(Math.sin(w) * r + (ring > 1 ? Math.sin(grow) * wide * 0.12 * ring : 0), y, Math.cos(w) * r + (ring > 1 ? Math.cos(grow) * wide * 0.12 * ring : 0)); };
    const face = (...p: THREE.Vector3[]) => p.forEach(q => points.push(q.x, q.y, q.z)), tip = [...Array(sides)].reduce((m: THREE.Vector3, _, k) => m.addScaledVector(spot(4, k), 1 / sides), new THREE.Vector3());
    for (let k = 0; k < sides; k++) { for (let ring = 0; ring < 4; ring++) { const p = spot(ring, k), q = spot(ring, k + 1), u = spot(ring + 1, k), v = spot(ring + 1, k + 1); face(p, q, u); face(q, v, u); } face(spot(4, k), spot(4, k + 1), tip); }
    const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); shape.rotateZ(-lean).rotateY(a).translate(Math.cos(a) * far, 0, -Math.sin(a) * far); shape.computeVertexNormals();
    const at = shape.getAttribute('position'), normals = shape.getAttribute('normal'), colors = new Float32Array(at.count * 3);
    for (let k = 0; k < at.count; k++) {
      n.fromBufferAttribute(normals, k); e.fromBufferAttribute(at, k); const lit = n.dot(sun) + (random(Math.floor(k / 6) + i * 40) - 0.5) * 0.18;
      c.set(ROCK[i % 2 ? 1 : 0]); if (lit > 0.35) c.lerp(light, 0.85 * clamp((lit - 0.35) * 1.7)); else c.lerp(shade, 0.7 * clamp(0.35 - lit));
      c.lerp(soil, 0.9 * clamp(1 - e.y / 0.24)).toArray(colors, k * 3);
    }
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3)); parts.push(shape);
  }
  return join(parts);
}
const starShape = () => { const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, r = i % 2 ? 0.055 : 0.13; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); })); return part(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), 0xffd85e); };

interface Stone { /** Whether it comes out of a crack. Others break the ground by themselves. */ cracked: boolean; seats: Seats; x: number; z: number; rises: number; ends: number; hit: number; told: boolean; seed: number }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; life: number; size: number }
/** The most rings of a blast at once. */
const RINGS = 72;
/** Something flat on the ground that comes, fills up and goes. */
interface Warning { by: number; group: THREE.Group; from: number; lands: number; ends: number; frame(now: number, left: number): void }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), stones = new Map<number, Stone>(), coats = new Map<number, { x: number; z: number; from: { x: number; z: number }; at: number }>();
  let warnings: Warning[] = [], bits: Bit[] = [], crumbs: Bit[] = [], heals: { x: number; z: number; at: number }[] = [];
  const spikes = [new Batch(stoneShape(1)), new Batch(stoneShape(2)), new Batch(stoneShape(4))], rubble = new Batch(part(new THREE.DodecahedronGeometry(1, 0), ROCK[2])), plus = new Batch(join([part(new THREE.BoxGeometry(0.2, 0.07, 0.05), 0x86e27c), part(new THREE.BoxGeometry(0.07, 0.2, 0.05), 0x86e27c)])), dirt = new Batch(part(new THREE.IcosahedronGeometry(1, 0), EARTH)), stars = new Batch(starShape(), true), wool = new Batch(coatShape());
  const drawn = [...spikes, rubble, stars, wool, dirt, plus];
  const sound = (name: Extract<Happening, { t: 'crag' }>['sound'], at: { x: number; z: number }) => fight.note({ t: 'crag', sound: name, x: at.x, z: at.z });

  const lay = (to: THREE.Group, shape: THREE.BufferGeometry, color: number, opacity: number, order: number) => { const mesh = new THREE.Mesh(shape, flat(color, opacity)); mesh.renderOrder = order; mesh.frustumCulled = false; to.add(mesh); return mesh; };
  const fade = (to: THREE.Group, share: number) => { for (const m of to.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]) { m.userData.full ??= m.material.opacity; m.material.opacity = (m.userData.full as number) * share; } };
  const clear = (w: Warning) => { group.remove(w.group); for (const m of w.group.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) { m.geometry.dispose(); m.material.dispose(); } };
  const warn = (w: Warning) => { warnings.push(w); group.add(w.group); };

  // How the ground breaks: cracks that run out, the places where stones come up, and what the Moletain does to it.
  const turf = new Turf(); group.add(turf.group);
  interface Crack { line: Point[]; /** How near each point is to a place where a stone comes up, 0 to 1, and when that is. */ gapes: { much: number; at: number }[]; seats: { left: Seats; right: Seats }; /** How far along the whole crack it begins, 0 to 1, and how wide it gets. */ after: number; wide: number; from: number; lands: number; ends: number }
  let cracks: Crack[] = [], scars: { x: number; z: number; seats: Seats; at: number }[] = [];
  const HEALS = 1400;
  function crack({ path, in: wait }: Extract<CragNews, { t: 'crack' }>, now: number) {
    const line = split(path), long = line.length - 1, add = (points: Point[], after: number, wide: number) => cracks.push({ line: points, gapes: points.map(([x, z]) => { let much = 0, at = 0; for (const s of after ? [] : own) { const q = 1 - smooth(clamp((Math.hypot(s.x - x, s.z - z) - 0.08) / 0.42)); if (q > much) { much = q; at = s.rises; } } return { much, at }; }), seats: { left: [], right: [] }, after, wide, from: now, lands: now + wait, ends: now + wait + (after ? 5200 : 9800) }), own = [...stones.values()].filter(s => s.rises > now && line.some(([x, z]) => Math.hypot(s.x - x, s.z - z) < 0.3));
    for (const s of own) s.cracked = true;
    add(line, 0, 0.13);
    // Smaller ones to both sides.
    for (let i = 3; i < long; i += 6) { const [x, z] = line[i]!, [nx, nz] = line[i + 1]!, a = Math.atan2(nx - x, nz - z) + (i % 12 === 3 ? 1 : -1) * 0.95, far = 0.55 + 0.35 * ((i * 0.618) % 1); add([0, 1, 2, 3, 4].map(k => { const w = a + 0.35 * Math.sin(k * 2.4), d = 0.08 + far * k / 4; return [x + Math.sin(w) * d, z + Math.cos(w) * d] as const; }), i / long, 0.06); }
    sound('crack', { x: path[0]!, z: path[1]! });
  }
  function drawCracks(now: number) {
    cracks = cracks.filter(c => now < c.ends + HEALS);
    for (const c of cracks) {
      // It tears along the ground at once, and gapes when the stones come. In the end the ground closes again.
      const q = clamp((now - c.from) / (c.lands - c.from)), run = out3(clamp(q / 0.45)) * 1.15, gapes = 0.8 + 0.2 * past(clamp((now - c.lands) / 160 + 0.35)), closed = 1 - smooth(clamp((now - c.ends) / HEALS)), many = c.line.length - 1;
      const open = (i: number) => { const t = i / many, along = c.after || t, tip = c.after ? Math.sin(Math.PI * clamp(0.5 + t / 2)) : Math.min(1, (1 - t) * 5 + 0.15) * Math.min(1, t * 8 + 0.4); const g = c.gapes[i]!, swell = g.much * past(clamp((now - g.at) / 170 + 0.55)); return Math.max(0.0001, (c.wide + 0.2 * swell) * tip * (0.75 + 0.25 * Math.sin(i * 2.1)) * clamp((run - along) * 6) * gapes * closed); };
      turf.split(c.line, open, { lift: (c.after ? 0.05 : 0.15) * closed, raised: i => { const g = c.gapes[i]!; return 1 + g.much * (0.9 * clamp((now - g.at) / 560 + 1) ** 1.6 + (now > g.at ? 0.5 : 0)); }, hot: now < c.lands ? q * (0.6 + 0.4 * Math.sin(now * 0.02)) : 1 - clamp((now - c.lands) / 500) }, c.seats);
    }
  }
  /** Where a stone comes up: the turf swells and tears first, and then lies in clods around it. */
  const RINGS_OF = [0.001, 0.14, 0.26, 0.36, 0.47, 0.6, 0.78, 1];
  function drawPit(x: number, z: number, near: number, up: number, left: number, seats: Seats) {
    turf.round(x, z, RINGS_OF, 18, (r, px, pz) => {
      const rough = 0.7 + 0.6 * lump(px * 3.1, pz * 3.1), swell = 0.34 * near ** 1.6 * (1 - smooth(clamp(r / 0.8))), rim = 0.25 * hump(clamp((r - 0.2) / 0.72)) * rough;
      return { lift: (mix(swell, rim, up) + 0.012) * left, torn: clamp(1.5 - r * 1.45) * Math.max(near, up) * left, soil: up * clamp(1.35 - r * 1.9) * left, hot: near * (1 - up) };
    }, seats);
  }
  /** Uneven like clods, from 0 to 1, and always the same in one place. */
  const lump = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), a = smooth(x - i), b = smooth(z - j), of = (p: number, q: number) => { const v = Math.sin(p * 127.1 + q * 311.7) * 43758.5; return v - Math.floor(v); }; return mix(mix(of(i, j), of(i + 1, j), a), mix(of(i, j + 1), of(i + 1, j + 1), a), b); };

  // The Moletain under the ground: a hump of turf that moves with it, and the ground that it has pushed up behind it.
  interface Tunnel { hp: number; up: number; deep: number; way: { x: number; z: number; at: number }[] }
  const tunnels = new Map<number, Tunnel>(), TRAIL = 3600, HUMP = [0.001, 0.2, 0.4, 0.58, 0.74, 0.88, 1.02, 1.18, 1.4];
  function dig(imp: SeenImp, now: number, seconds: number) {
    const under = isUnder(imp.state) || imp.state === 'dive', t = tunnels.get(imp.id) ?? { hp: imp.hp, up: under ? 0 : 1, deep: 0, way: [] }, there = imp.state === 'dead' || imp.state === 'sprout' ? 0 : 1, last = t.way.at(-1);
    tunnels.set(imp.id, t);
    if (imp.hp > t.hp && under) for (let i = 0; i < 5; i++) heals.push({ x: imp.x + Math.sin(i * 2.5) * 0.55, z: imp.z + Math.cos(i * 2.5) * 0.4, at: now + i * 90 });
    t.hp = imp.hp;
    t.up += ((under ? 0 : 1) - t.up) * Math.min(1, seconds * (under ? 7 : 16)); t.deep += (there - t.deep) * Math.min(1, seconds * 6);
    if (isUnder(imp.state) && there && (!last || Math.hypot(last.x - imp.x, last.z - imp.z) > 0.16)) t.way.push({ x: imp.x, z: imp.z, at: now });
    while (t.way[0] && now - t.way[0].at > TRAIL) t.way.shift();
    drawTrail(t, now);
    const go = clamp(imp.speed / 2.5), back = { x: -Math.sin(imp.facing), z: -Math.cos(imp.facing) };
    if (t.deep > 0.02) turf.round(imp.x, imp.z, HUMP, 26, (r, px, pz) => {
      // Lumps stay where they are in the ground, so it heaves as the mole goes along below.
      const rough = 0.68 + 0.64 * lump(px * 2.3, pz * 2.3), slope = 1 - smooth(clamp((r - 0.1) / 1.18)), behind = clamp(((px - imp.x) * back.x + (pz - imp.z) * back.z) / 1.2), heave = 1 + 0.12 * Math.sin(now * 0.017 - r * 4) * go;
      const heap = clamp(1 - r / 0.62), mound = (0.5 * slope * rough + heap * (0.16 + 0.2 * lump(px * 6.1, pz * 6.1))) * heave * (1 - 0.25 * behind * go), rim = 0.34 * hump(clamp((r - 0.55) / 0.8)) * rough;
      return { lift: (mix(mound, rim, t.up) + 0.012) * t.deep, torn: clamp(1.6 - r * 1.25) * t.deep, soil: clamp(mix(1.25, 2.1, t.up) - r * 1.75) * t.deep, hot: 0 };
    });
  }
  function drawTrail(t: Tunnel, now: number) {
    if (t.way.length < 3) return;
    const old = t.way.map(p => 1 - smooth(clamp((now - p.at) / TRAIL)));
    turf.band(t.way.map(p => [p.x, p.z] as const), [-0.72, -0.5, -0.32, -0.15, 0, 0.15, 0.32, 0.5, 0.72], (d, i, x, z) => {
      const e = old[i]! * Math.min(1, i / 2, (t.way.length - 1 - i) / 2 + 0.4), across = 1 - smooth(clamp(Math.abs(d) / 0.7));
      return { lift: 0.3 * e * across * (0.5 + 0.6 * lump(x * 2.9, z * 2.9) + 0.4 * lump(x * 6.1, z * 6.1)) + 0.008, torn: clamp(1.25 - Math.abs(d) * 1.7) * Math.min(1, e * 1.6), soil: clamp(1.15 - Math.abs(d) * 2.6) * Math.min(1, e * 2), hot: 0 };
    });
  }
  function spots({ by, at, radius, first, second }: Extract<CragNews, { t: 'spots' }>, now: number) {
    // The same two circles move along with you until it has made up its mind.
    const old = warnings.find(w => w.by === by), circle = (r: number): Point[] => Array.from({ length: 41 }, (_, i) => [Math.sin(i / 40 * TAU) * r, Math.cos(i / 40 * TAU) * r]);
    if (old) { old.group.children.forEach(m => { const k = m.userData.which as number; m.userData.x = at[k * 2]; m.userData.z = at[k * 2 + 1]; }); return; }
    const holder = new THREE.Group(), fills: THREE.Mesh[] = [];
    const disc = (r: number) => new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2);
    for (const k of [0, 1]) {
      const mine = [lay(holder, disc(radius), corals[2], 0.24, -6), lay(holder, disc(radius), corals[2], 0.36, -5), lay(holder, band(circle(radius - 0.04), () => 0.08), CREAM, 0.95, -3)];
      fills.push(mine[1]!);
      // A paw print in each.
      for (const [x, z, r, long] of [[0, 0.12, 0.22, 0.8], [-0.27, -0.12, 0.09, 1.25], [-0.1, -0.27, 0.095, 1.25], [0.1, -0.27, 0.095, 1.25], [0.27, -0.12, 0.09, 1.25]] as const) mine.push(lay(holder, disc(r).scale(1, 1, long).translate(x, 0, z), CREAM, 0.85, -2));
      for (const m of mine) { m.userData.which = k; m.userData.x = at[k * 2]; m.userData.z = at[k * 2 + 1]; m.position.set(at[k * 2]!, 0, at[k * 2 + 1]!); }
    }
    warn({ by, group: holder, from: now, lands: now + second, ends: now + second + 60, frame(time, left) {
      for (const m of holder.children) { m.position.x += ((m.userData.x as number) - m.position.x) * 0.35; m.position.z += ((m.userData.z as number) - m.position.z) * 0.35; m.position.y = 0.05 + aboveYou(m.position.x, m.position.z); }
      const grown = past(clamp((time - now) / 220));
      fade(holder, left);
      holder.children.forEach(m => { m.scale.setScalar(Math.max(0.01, grown)); if (m.userData.which === 0) m.visible = time < now + first + 40; });
      fills.forEach((m, k) => m.scale.setScalar(Math.max(0.01, grown * clamp((time - now) / (k ? second : first)))));
    } });
  }

  // The way of a blast: five fine lines, as music is written on, which fill up. They turn with the Oompaw, and off a wall. The part behind the wall is paler.
  interface Stave { group: THREE.Group; legs: { group: THREE.Group; fill: THREE.Mesh }[]; way: Way | null }
  const staves = new Map<number, Stave>();
  function stave(id: number) {
    const holder = new THREE.Group(), { wide } = BLAST, plane = (w: number) => new THREE.PlaneGeometry(w, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    const legs = [1, 0.5].map(strong => {
      const leg = new THREE.Group(); holder.add(leg);
      lay(leg, plane(wide * 2 + 0.2), corals[2], 0.26 * strong, -6);
      const fill = lay(leg, plane(wide * 2 + 0.2), corals[2], 0.38 * strong, -5);
      for (let i = 0; i < 5; i++) lay(leg, plane(0.045).translate((i / 2 - 1) * wide, 0, 0), CREAM, 0.95 * strong, -3);
      return { group: leg, fill };
    });
    group.add(holder);
    const made: Stave = { group: holder, legs, way: null }; staves.set(id, made);
    return made;
  }
  function showStave(imp: SeenImp, now: number) {
    const s = staves.get(imp.id) ?? stave(imp.id), { warns, lock } = HORN.blast, wind = imp.state === 'wind';
    if (wind && imp.t < warns - lock - 150) s.way = null;
    // Until the server says which way it is, it goes where the horn points now.
    const way = s.way ?? blastWay(game.land, [...stones.values()].filter(o => now >= o.rises), hornOf(imp), imp.facing), long = longOf(way);
    let done = 0;
    s.legs.forEach(({ group: leg, fill }, i) => {
      const a = way[i], b = way[i + 1], far = a && b ? Math.hypot(b.x - a.x, b.z - a.z) : 0;
      leg.visible = far > 0.05;
      if (!a || !b || !leg.visible) return;
      const y = aboveYou(a.x, a.z), up = aboveYou(b.x, b.z) - y;
      leg.position.set(a.x, 0.05 + y, a.z); leg.rotation.set(-Math.atan2(up, far), Math.atan2(b.x - a.x, b.z - a.z), 0, 'YXZ'); leg.scale.set(1, 1, Math.hypot(far, up));
      const q = clamp(((wind ? clamp(imp.t / warns) : 1) * long - done) / far); fill.visible = q > 0; fill.scale.z = Math.max(0.01, q); done += far;
      fade(leg, wind ? clamp(imp.t / 200) : 1 - clamp(imp.t / 200));
    });
  }

  // The blast itself, in the lightning of the pack: a bolt that shoots out of the horn, waves of sound in front of it, and rings that open where it broke through the air.
  const effects = game.gear || __TRY__.includes('show=mountain') ? new Effects() : null;
  if (effects) { effects.element = 'lightning'; group.add(effects.group); }
  let busy = 0;
  interface Ring { x: number; y: number; z: number; dir: number; at: number; size: number; life: number; /** It closes instead of opening. */ closes?: boolean; /** It flies along this fast, in tiles per second. */ speed?: number; /** How thick it is, 1 if left out. */ thick?: number }
  let rings: Ring[] = []; const glowing: { x: number; z: number; dir: number; size: number }[] = []; const later: { at: number; run: () => void }[] = [];
  const hoops = [[LOOK.lightning.deep, 0.095], [LOOK.lightning.core, 0.042]].map(([color, thick]) => { const m = new THREE.InstancedMesh(new THREE.TorusGeometry(1, thick as number, 6, 40), new THREE.MeshBasicMaterial({ color: color as string }), RINGS); m.count = 0; m.frustumCulled = false; group.add(m); return m; });
  // The ball of light in the horn: a bright heart in a deeper rim.
  const orb = [[LOOK.lightning.middle, 1], [LOOK.lightning.bright, 0.78], [LOOK.lightning.core, 0.5]].map(([color, size], i) => { const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size as number, 2), new THREE.MeshBasicMaterial({ color: color as string, transparent: true, depthWrite: false }), 8); m.count = 0; m.frustumCulled = false; m.renderOrder = 7 + i; group.add(m); return m; });
  /** The light that gathers in the horn: sparks jump into it from all sides, more and more of them, and rings close around it. */
  const charging = new Map<number, number>();
  function charge(imp: SeenImp, now: number) {
    if (!effects) return;
    const q = clamp(imp.t / HORN.blast.warns), next = charging.get(imp.id) ?? 0, at = hornOf(imp);
    lift(imp); effects.gleam({ x: at.x, y: 0.5, z: at.z }, 1.5 * q ** 1.5);
    glowing.push({ x: at.x, z: at.z, dir: imp.facing, size: 0.3 * smooth(q) * (1 + 0.13 * Math.sin(now * 0.05) * q) });
    if (now < next || q < 0.12) return;
    charging.set(imp.id, now + mix(200, 45, q)); if (Math.random() < 0.4) rings.push({ ...at, y: 0.5, dir: imp.facing, at: now, size: 0.55 + 0.5 * q, life: 260, closes: true }); busy = Math.max(busy, now + 700);
    const a = Math.random() * TAU, r = mix(0.6, 1.25, Math.random()) * (0.7 + 0.5 * q), high = 0.2 + Math.random() * 1.1, mouth = () => { const h = hornOf(imp); return { x: h.x, y: 0.42, z: h.z }; };
    effects.arcTo('lightning', () => ({ x: at.x + Math.sin(a) * r, y: high, z: at.z + Math.cos(a) * r }), mouth, 150, 0.7 + 1.1 * q, 0.1);
  }
  const lift = (at: { x: number; z: number }) => { if (effects) effects.group.position.y = aboveYou(at.x, at.z); };
  function blastOff(way: Way, now: number) {
    if (!effects) return;
    const start = way[0]!, { speed } = BLAST, base = aboveYou(start.x, start.z), high = (x: number, z: number) => aboveYou(x, z) - base;
    lift(start); let wait = 0;
    way.slice(1).forEach((b, i) => {
      const a = way[i]!, far = Math.hypot(b.x - a.x, b.z - a.z), dir = Math.atan2(b.x - a.x, b.z - a.z), run = far / speed * 1000, big = i ? 0.55 : 1, begins = now + wait, last = i === way.length - 2;
      const end = (y: number) => () => { const q = clamp((performance.now() - begins) / run), x = mix(a.x, b.x, q), z = mix(a.z, b.z, q); return { x, y: y + high(x, z), z }; }, from = (y: number) => () => ({ x: a.x, y: y + high(a.x, a.z), z: a.z });
      later.push({ at: begins, run() {
        busy = Math.max(busy, now + wait + 1600);
        effects.arcTo('lightning', from(0.55), end(0.5), run + 270, 4.2 * big, 0.01, { punch: 1.6, wild: 0.75 }); effects.arcTo('lightning', from(0.45), end(0.45), run + 210, 2 * big, 0.02, { wild: 1.9 }); effects.arcTo('lightning', from(0.65), end(0.6), run + 150, 1.2 * big, 0.04, { wild: 2.6 });
        effects.flash(a.x, 0.6, a.z, i ? 1.4 : 3, 0.35);
        if (i) { effects.open('lightning', from(0.5), dir, 0.9, 1, []); sound('bounce', a); }
      } });
      // Waves of sound fly out one behind the other, and more of them stay where it broke through the air, and open.
      // After the bounce it has lost much of its strength: fewer, smaller and thinner ones.
      const thick = i ? 0.6 : 1, apart = i ? 1.6 : 1.15;
      for (let k = 0; k < (i ? 2 : 4); k++) rings.push({ x: a.x, y: 0.55, z: a.z, dir, at: begins + k * 26, size: (0.92 - 0.13 * k) * big, life: run, speed, thick });
      for (let d = i ? 0.45 : 0.05, k = 0; d < far; d += apart, k++) rings.push({ x: a.x + Math.sin(dir) * d, y: 0.55, z: a.z + Math.cos(dir) * d, dir, at: begins + d / speed * 1000, size: big * (i || k ? 0.88 + 0.14 * (k % 2) : 1.45), life: i ? 280 : 380, thick });
      wait += run;
      if (last) later.push({ at: now + wait, run() { const at = { x: b.x, y: 0.4 + high(b.x, b.z), z: b.z }; effects.open('lightning', () => at, dir, 0.8 * big, 0.9 * big, []); } });
    });
  }
  // The burst of air: gusts that run out over the ground, and wisps that shoot out between them. First the same air comes in.
  /** A ring of gusts, each with a sharp front that fades away behind it and thin ends. */
  function gustShape() {
    const at: number[] = [], colors: number[] = [], MANY = 5, PARTS = 14;
    for (let g = 0; g < MANY; g++) for (let i = 0; i < PARTS; i++) {
      const long = 0.86 + 0.24 * ((g * 0.618) % 1), corner = (k: number, front: number) => { const q = k / PARTS, a = (g + q * long) / MANY * TAU, r = front ? 1 - 0.05 * q : 1 - 0.05 * q - 0.24 * Math.sin(Math.PI * q) ** 0.8; return [Math.sin(a) * r, front * 0.07, Math.cos(a) * r] as const; };
      for (const [k, front] of [[i, 0], [i, 1], [i + 1, 1], [i, 0], [i + 1, 1], [i + 1, 0]] as const) { at.push(...corner(k, front)); colors.push(1, 1, 1, front); }
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  }
  const WISPS = 26, gustRing = gustShape(), gusts = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(gustRing, new THREE.MeshBasicMaterial({ color: 0xf6fbff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.frustumCulled = false; m.renderOrder = 2; group.add(m); return m; });
  const wisp = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, -0.6], [0.06, 0.03, -0.15], [0.02, 0.05, 0.25], [-0.13, 0.1, 0.47], [-0.22, 0.2, 0.42]].map(p => new THREE.Vector3(...p as [number, number, number]))), 18, 0.05, 5);
  // Thin at both ends.
  { const p = wisp.getAttribute('position'), rounds = 6; for (let i = 0; i <= 18; i++) { const middle = new THREE.Vector3(), v = new THREE.Vector3(), thin = Math.sin(Math.PI * (0.04 + 0.92 * i / 18)); for (let k = 0; k < 5; k++) middle.add(v.fromBufferAttribute(p, i * rounds + k)); middle.divideScalar(5); for (let k = 0; k < rounds; k++) { v.fromBufferAttribute(p, i * rounds + k).sub(middle).multiplyScalar(thin).add(middle); p.setXYZ(i * rounds + k, v.x, v.y, v.z); } } }
  const wisps = new THREE.InstancedMesh(wisp, new THREE.MeshBasicMaterial({ color: 0xf6fbff, transparent: true, opacity: 0.9, depthWrite: false }), 4 * WISPS); wisps.count = 0; wisps.frustumCulled = false; wisps.renderOrder = 2; group.add(wisps);
  let blowing = 0;
  /** Everything about it follows from how long the Oompaw has been at it. */
  function gust(imp: SeenImp) {
    const { toot } = HORN, out = imp.state === 'toot', q = clamp(imp.t / (out ? toot.blows : toot.breath)), reach = toot.reach + 0.7;
    for (let i = 0; i < 4; i++) {
      const k = out ? clamp(q * 1.4 - i * 0.13) : 1 - ((q * 1.4 + i / 4) % 1), far = out ? 0.5 + out3(k) * reach * (1 - i * 0.1) : 0.7 + k * 1.9, m = gusts[blowing];
      if (!m || k <= 0 || k >= 1) continue;
      blowing++; m.visible = true; m.position.set(imp.x, 0.12 + i * 0.16 + aboveYou(imp.x, imp.z), imp.z); m.rotation.y = i * 1.9 + imp.id + (out ? 0.9 : -0.5) * k; m.scale.set(far, 1 + 3 * k, far); m.material.opacity = out ? 0.95 * (1 - k ** 2.2) : 0.5 * hump(k) * q;
    }
    for (let i = 0; i < WISPS; i++) {
      const a = i / WISPS * TAU + Math.sin(i * 7.7) * 0.12, late = 0.16 * ((i * 0.618) % 1), k = clamp((q - late) / (1 - late)), far = out ? 0.7 + out3(k) * reach * (0.75 + 0.35 * ((i * 0.382) % 1)) : 3 - 2.2 * smooth(k), big = hump(out ? 0.12 + 0.88 * k : k) * (out ? 1 : 0.55), way = a + (out ? 0.35 * k : 0);
      if (big <= 0.02 || wisps.count >= 4 * WISPS) continue;
      const x = imp.x + Math.sin(way) * far, z = imp.z + Math.cos(way) * far;
      wisps.setMatrixAt(wisps.count++, new THREE.Matrix4().compose(spot.set(x, 0.22 + 0.75 * ((i * 0.755) % 1) + aboveYou(x, z), z), turn.setFromEuler(euler.set(0, way + (out ? 0 : Math.PI), 0)), scale.set(big, big, big * (out ? 2.1 - 0.9 * k : 1))));
    }
  }

  const burst = (list: Bit[], x: number, y: number, z: number, count: number, speed: number, size: number, life: number) => { for (let i = 0; i < count; i++) { const a = Math.random() * TAU, v = speed * (0.4 + Math.random() * 0.7); list.push({ x, y, z, vx: Math.sin(a) * v, vy: speed * (0.4 + Math.random() * 0.8), vz: Math.cos(a) * v, at: performance.now(), life: life * (0.7 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8) }); } };
  const turn = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), spot = new THREE.Vector3(), scale = new THREE.Vector3();
  const matrix = (x: number, y: number, z: number, [rx, ry, rz]: readonly [number, number, number], w: number, h = w) => new THREE.Matrix4().compose(spot.set(x, y + aboveYou(x, z), z), turn.setFromEuler(euler.set(rx, ry, rz)), scale.set(w, h, w));
  const hitBy = (by: number, at: { x: number; z: number }) => { const who = game.people.get(by)?.shown ?? game.position; fight.struck(by, at.x, at.z, Math.atan2(at.x - who.x, at.z - who.z), false, fight.isHeavy(by)); };

  return {
    group,
    welcome() { stones.clear(); later.length = 0; rings = []; effects?.clear(); coats.clear(); warnings.forEach(clear); warnings = []; bits = []; crumbs = []; heals = []; cracks = []; scars = []; tunnels.clear(); },
    news(message) {
      const m = message as CragNews, now = performance.now();
      switch (m.t) {
        case 'stone': stones.set(m.id, { cracked: false, seats: [], x: m.x, z: m.z, rises: now + m.in, ends: now + m.left, hit: -1e9, told: m.in <= 0, seed: m.id }); break;
        case 'chip': case 'crumble': {
          const s = stones.get(m.id);
          if (!s) break;
          if (m.by) hitBy(m.by, s);
          s.hit = now; burst(bits, s.x, 0.6, s.z, m.t === 'chip' ? 6 : 14, m.t === 'chip' ? 2.4 : 3, m.t === 'chip' ? 0.08 : 0.15, 520);
          if (m.t === 'crumble') { stones.delete(m.id); if (!s.cracked) scars.push({ x: s.x, z: s.z, seats: s.seats, at: now }); sound('crumble', s); }
          break;
        }
        case 'crack': crack(m, now); break;
        case 'spots': spots(m, now); break;
        case 'aim': case 'blast': {
          const way: Way = Array.from({ length: m.way.length / 2 }, (_, i) => ({ x: m.way[i * 2]!, z: m.way[i * 2 + 1]! }));
          if (m.t === 'aim') { const imp = fight.imps.get(m.by); if (imp?.kind === 'oompaw') (staves.get(m.by) ?? stave(m.by)).way = way; } else { blastOff(way, now); sound('blast', way[0]!); }
          break;
        }
        case 'coat': if (m.at) { const owner = fight.imps.get(m.by); coats.set(m.by, { x: m.at[0], z: m.at[1], from: owner ? { x: owner.x, z: owner.z } : { x: m.at[0], z: m.at[1] }, at: now }); } else coats.delete(m.by); break;
      }
    },
    frame(now, elapsedMs) {
      const seconds = Math.min(100, elapsedMs) / 1000;
      const places: THREE.Matrix4[][] = spikes.map(() => []), chunks: THREE.Matrix4[] = [], around: THREE.Matrix4[] = [], lying: THREE.Matrix4[] = [], loose: THREE.Matrix4[] = [];
      turf.begin();
      if (turf.ready) {
        for (const imp of fight.imps.values()) if (imp.kind === 'moletain') dig(imp, now, seconds);
        for (const id of tunnels.keys()) if (!fight.imps.has(id)) tunnels.delete(id);
        drawCracks(now);
        scars = scars.filter(s => now - s.at < HEALS);
        for (const s of scars) drawPit(s.x, s.z, 0, 1, 1 - smooth((now - s.at) / HEALS), s.seats);
      }
      for (const s of stones.values()) {
        const to = s.rises - now;
        if (to > 0) {
          // The ground swells and crumbs of it hop higher and higher where one is about to come up.
          const near = clamp(1 - to / 560);
          if (turf.ready && !s.cracked) drawPit(s.x, s.z, near, 0, 1, s.seats);
          for (let i = 0; i < 5; i++) { const a = i * 1.257 + s.seed, hop = Math.abs(Math.sin(now * 0.016 + i * 1.7)) * 0.4 * near ** 2; loose.push(matrix(s.x + Math.sin(a) * 0.27, 0.05 + 0.25 * near ** 2 + hop, s.z + Math.cos(a) * 0.27, [now * 0.004 * near + i, a, 0], (0.05 + 0.07 * ((i * 0.618) % 1)) * smooth(clamp(near * 2)) + 0.001)); }
          continue;
        }
        if (!s.told) { s.told = true; sound('rise', s); burst(crumbs, s.x, 0.2, s.z, 11, 3, 0.1, 560); }
        const up = past(clamp(-to / 170)), sinks = clamp((s.ends - now) / 500), since = now - s.hit, shake = since < 260 ? Math.sin(since * 0.09) * 0.13 * (1 - since / 260) : 0, kind = s.seed % spikes.length;
        if (turf.ready && !s.cracked) drawPit(s.x, s.z, 1, clamp(up), sinks, s.seats);
        places[kind]!.push(matrix(s.x, -1.25 * (1 - up) - (1 - sinks) * 1.1, s.z, [shake, s.seed * 2.4, shake], 1.04 + 0.12 * ((s.seed * 0.618) % 1), 0.92 + 0.35 * ((s.seed * 0.382) % 1)));
      }
      for (const [by, c] of coats) {
        const q = clamp((now - c.at) / 460), owner = fight.imps.get(by), worn = owner?.state === 'dress' && owner.t > FLEECE.bare.dress * 0.55;
        if (!worn) lying.push(matrix(mix(c.from.x, c.x, q), mix(0.75, 0.17, q) + hump(q) * 0.95, mix(c.from.z, c.z, q), [q * TAU * (q < 1 ? 1 : 0), by * 1.7, 0], 1.12, 1.12 * (q < 1 ? 1 : 0.72 + 0.16 * Math.exp(-(now - c.at - 460) / 130))));
      }
      const loud = new Set<number>(); wisps.count = blowing = 0; for (const m of gusts) m.visible = false;
      for (const imp of fight.imps.values()) {
        if (imp.kind === 'oompaw' && (imp.state === 'wind' || imp.state === 'blow')) {
          loud.add(imp.id); showStave(imp, now); if (imp.state === 'wind') charge(imp, now);
        }
        if (imp.kind === 'oompaw' && (imp.state === 'toot' || imp.state === 'brace')) {
          gust(imp);
        }
        const dizzy = imp.state === 'topple' || imp.state === 'dizzy', high = imp.state === 'topple' ? 1 : 1.75;
        if (dizzy) for (let i = 0; i < 4; i++) { const a = now * 0.004 + i / 4 * TAU; around.push(matrix(imp.x + Math.sin(a) * 0.55, high + Math.sin(a * 2) * 0.07, imp.z + Math.cos(a) * 0.55, [0, 0.733, now * 0.003 + i], 1.15)); }
      }
      for (const [id, s] of staves) if (!loud.has(id)) { for (const leg of s.legs) clear({ group: leg.group } as Warning); group.remove(s.group); staves.delete(id); charging.delete(id); }
      wisps.instanceMatrix.needsUpdate = true;
      if (effects) {
        for (const o of later.filter(o => o.at <= now)) { later.splice(later.indexOf(o), 1); o.run(); }
        effects.group.visible = now < busy || effects.busy > 0;
        if (effects.group.visible) { effects.facing.copy(FACING); effects.frame(Math.min(elapsedMs, 100)); }
      }
      rings = rings.filter(r => now < r.at + r.life).slice(-RINGS);
      let shown = 0;
      for (const r of rings) {
        const q = (now - r.at) / r.life;
        if (q < 0) continue;
        const wide = r.size * (r.closes ? 1 - 0.8 * q : r.speed ? 0.6 + 0.4 * out3(clamp(q * 4)) : 0.3 + 0.7 * out3(q)), left = r.closes ? 0.55 * hump(q) : r.speed ? 1.2 : 1 - q ** 1.6, on = (r.speed ?? 0) * (now - r.at) / 1000, x = r.x + Math.sin(r.dir) * on, z = r.z + Math.cos(r.dir) * on;
        // It gets thinner as it opens.
        hoops.forEach((m, i) => m.setMatrixAt(shown, new THREE.Matrix4().compose(spot.set(x, r.y + aboveYou(x, z), z), turn.setFromEuler(euler.set(0, r.dir, 0)), scale.set(wide, wide, Math.max(0.01, left * (r.thick ?? 1)) * (i ? 0.9 : 1.6)))));
        shown++;
      }
      orb.forEach((m, i) => { m.count = Math.min(8, glowing.length); for (let k = 0; k < m.count; k++) { const o = glowing[k]!; m.setMatrixAt(k, new THREE.Matrix4().compose(spot.set(o.x, 0.48 + aboveYou(o.x, o.z), o.z), turn.identity(), scale.setScalar(Math.max(0.001, o.size * (1 + 0.08 * Math.sin(now * 0.07 + i * 2)))))); } m.instanceMatrix.needsUpdate = true; });
      glowing.length = 0;
      for (const m of hoops) { m.count = shown; m.instanceMatrix.needsUpdate = true; }
      warnings = warnings.filter(w => {
        // An enemy that is beaten or loses its coat won't land any more.
        const owner = w.by ? fight.imps.get(w.by) : null, off = w.by !== 0 && (!owner || (now - w.from > 250 && owner.state !== 'wind' && owner.state !== 'pounce' && owner.state !== 'crouch' && owner.state !== 'spring'));
        if (off) w.ends = Math.min(w.ends, now);
        const left = 1 - clamp((now - w.ends) / 260);
        if (left <= 0) { clear(w); return false; }
        w.frame(now, left);
        return true;
      });
      const move = (list: Bit[], falls: number, put_: (b: Bit, q: number) => void) => list.filter(b => { const q = (now - b.at) / b.life; if (q >= 1) return false; b.vy -= falls * seconds; b.x += b.vx * seconds; b.z += b.vz * seconds; b.y += b.vy * seconds; if (b.y < 0.05) { b.y = 0.05; b.vy *= -0.4; b.vx *= 0.6; b.vz *= 0.6; } put_(b, q); return true; });
      bits = move(bits, 11, (b, q) => chunks.push(matrix(b.x, b.y, b.z, [q * 7, b.size * 90, q * 5], b.size * (1 - q ** 3))));
      crumbs = move(crumbs, 11, (b, q) => loose.push(matrix(b.x, b.y, b.z, [q * 7, b.size * 90, q * 5], b.size * (1 - q ** 3))));
      turf.end();
      heals = heals.filter(h => now - h.at < 1000);
      const cures = heals.map(h => { const q = clamp((now - h.at) / 1000); return matrix(h.x, 0.7 + 1.1 * q, h.z, [0, 0.733, 0], 1.25 * hump(Math.min(1, q * 0.85 + 0.1)) ** 0.5 * (now < h.at ? 0 : 1)); });
      [...places, chunks, around, lying, loose, cures].forEach((list, i) => { const batch = drawn[i]!; if (!batch.group.parent) { if (!list.length) return; group.add(batch.group); } batch.place(list); });
    },
  };
}
export const crags = { live } satisfies FeatureView;
