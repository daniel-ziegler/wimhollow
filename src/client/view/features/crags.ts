// What the mountain's enemies leave in the world: cracks in the ground and the stones that come up from them, the
// blasts of an Oompaw, a Fleecer's coat, and the stars around whoever is dizzy.
import { TRY } from '../../address';
import * as THREE from 'three';
import type { CragNews } from '../../../rules/features/crag-stones';
import { PEAK_WIDE } from '../../../rules/features/crags';
import { BLAST, blastWay, longOf, type Way } from '../../../rules/features/horn-blast';
import { huntNow } from '../../../rules/features/kinds/woolgather';
import { kindOf, paceOf } from '../../../rules/features/kinds';
import { isUnder } from '../../../rules/features/kinds/moletain';
import { moreOf } from '../../../rules/features/kinds/more';
import { hornNow } from '../../../rules/features/kinds/blarebell';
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
import { airOf } from '../wind/wind';
import { hump, past, TAU } from './beast';
import { FACING } from './combat';
import { Fissures } from './fissure';
import { biteOf, coatShape } from './fleecer-figure';
import { ROCK } from './moletain-figure';
import { CLOSERS, wayIn } from '../../../rules/features/kinds/closers';
import { isScary, SIGNS } from '../../../rules/features/kinds/dread';
import { REMADE } from '../../../rules/features/kinds/remade';
import type { FeatureView, Scene } from './scene';
import { LAND } from './land-marks';
import { stretch, stripMesh, type StripMesh } from './strip';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';

const { corals, golds } = COLORS, EARTH = 0x7d5646, CREAM = golds[3];
type Gust = 'toot' | 'brace';
type Point = readonly [x: number, z: number];
const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, forceSinglePass: true, ...ON_GROUND });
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

interface Row { mesh: StripMesh; long: number; wide: number; /** Milliseconds. */ ends: number; began: number }
interface Stone { /** Whether it comes out of a crack. Others break the ground by themselves. */ cracked: boolean; seats: Seats; x: number; z: number; rises: number; ends: number; hit: number; told: boolean; seed: number }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; life: number; size: number }
/** The most rings of a blast at once. */
const RINGS = 120;
/** Something flat on the ground that comes, fills up and goes. */

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), stones = new Map<number, Stone>(), coats = new Map<number, { x: number; z: number; from: { x: number; z: number }; at: number }>();
  let bits: Bit[] = [], crumbs: Bit[] = [], heals: { x: number; z: number; at: number }[] = [];
  const spikes = [new Batch(stoneShape(1)), new Batch(stoneShape(2)), new Batch(stoneShape(4))], rubble = new Batch(part(new THREE.DodecahedronGeometry(1, 0), ROCK[2])), plus = new Batch(join([part(new THREE.BoxGeometry(0.2, 0.07, 0.05), 0x86e27c), part(new THREE.BoxGeometry(0.07, 0.2, 0.05), 0x86e27c)])), dirt = new Batch(part(new THREE.IcosahedronGeometry(1, 0), EARTH)), stars = new Batch(starShape(), true), wool = new Batch(coatShape());
  const drawn = [...spikes, rubble, stars, wool, dirt, plus];
  const sound = (name: Extract<Happening, { t: 'crag' }>['sound'], at: { x: number; z: number }) => fight.note({ t: 'crag', sound: name, x: at.x, z: at.z });

  const lay = (to: THREE.Group, shape: THREE.BufferGeometry, color: number, opacity: number, order: number) => { const mesh = new THREE.Mesh(shape, flat(color, opacity)); mesh.renderOrder = order; mesh.frustumCulled = false; to.add(mesh); return mesh; };
  const fade = (to: THREE.Group, share: number) => { for (const m of to.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]) { m.userData.full ??= m.material.opacity; m.material.opacity = (m.userData.full as number) * share; } };
  const clear = (g: THREE.Group) => { for (const m of g.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) { m.geometry.dispose(); m.material.dispose(); } };

  // How the ground breaks: cracks that run out, the places where stones come up, and what the Moletain does to it.
  const turf = new Turf(), /** The same on level ground. */ level = new Fissures(); group.add(turf.group, level.mesh);
  interface Crack { line: Point[]; /** How near each point is to a place where a stone comes up, 0 to 1, and when that is. */ gapes: { much: number; at: number }[]; seats: { left: Seats; right: Seats }; /** How far along the whole crack it begins, 0 to 1, and how wide it gets. */ after: number; wide: number; from: number; lands: number; ends: number }
  let cracks: Crack[] = [], scars: { x: number; z: number; seats: Seats; at: number }[] = [];
  const HEALS = 1400;
  /** The marks of rows of stones that a Grumpeak sends at others than the one it goes for. */
  let rows: Row[] = [];
  const drop = ({ mesh }: Row) => { group.remove(mesh); mesh.material.dispose(); mesh.geometry.dispose(); };
  function crack({ path, in: wait }: Extract<CragNews, { t: 'crack' }>, now: number) {
    const line = split(path), long = line.length - 1, add = (points: Point[], after: number, wide: number) => cracks.push({ line: points, gapes: points.map(([x, z]) => { let much = 0, at = 0; for (const s of after ? [] : own) { const q = 1 - smooth(clamp((Math.hypot(s.x - x, s.z - z) - 0.08) / 0.42)); if (q > much) { much = q; at = s.rises; } } return { much, at }; }), seats: { left: [], right: [] }, after, wide, from: now, lands: now + wait, ends: now + wait + (after ? 5200 : 9800) }), own = [...stones.values()].filter(s => s.rises > now && line.some(([x, z]) => Math.hypot(s.x - x, s.z - z) < 0.3));
    for (const s of own) s.cracked = true;
    add(line, 0, 0.13);
    // Smaller ones to both sides.
    for (let i = 3; i < long; i += 6) { const [x, z] = line[i]!, [nx, nz] = line[i + 1]!, a = Math.atan2(nx - x, nz - z) + (i % 12 === 3 ? 1 : -1) * 0.95, far = 0.55 + 0.35 * ((i * 0.618) % 1); add([0, 1, 2, 3, 4].map(k => { const w = a + 0.35 * Math.sin(k * 2.4), d = 0.08 + far * k / 4; return [x + Math.sin(w) * d, z + Math.cos(w) * d] as const; }), i / long, 0.06); }
    sound('crack', { x: path[0]!, z: path[1]! });
  }
  /** clods: puts a lump of earth on its edge there, this big. */
  function drawCracks(now: number, clods: (x: number, z: number, size: number, turn: number) => void) {
    cracks = cracks.filter(c => now < c.ends + HEALS);
    for (const c of cracks) {
      // It tears along the ground at once, and gapes when the stones come. In the end the ground closes again.
      const q = clamp((now - c.from) / (c.lands - c.from)), run = out3(clamp(q / 0.45)) * 1.15, gapes = 0.8 + 0.2 * past(clamp((now - c.lands) / 160 + 0.35)), closed = 1 - smooth(clamp((now - c.ends) / HEALS)), many = c.line.length - 1;
      const open = (i: number) => { const t = i / many, along = c.after || t, tip = c.after ? Math.sin(Math.PI * clamp(0.5 + t / 2)) : Math.min(1, (1 - t) * 5 + 0.15) * Math.min(1, t * 8 + 0.4); const g = c.gapes[i]!, swell = g.much * past(clamp((now - g.at) / 170 + 0.55)); return Math.max(0.0001, (c.wide + 0.2 * swell) * tip * (0.75 + 0.25 * Math.sin(i * 2.1)) * clamp((run - along) * 6) * gapes * closed); };
      const hot = now < c.lands ? q * (0.6 + 0.4 * Math.sin(now * 0.02)) : 1 - clamp((now - c.lands) / 500);
      if (!turf.ready) {
        level.split(c.line, open, hot);
        // Lumps of earth lie along it, and more of them where a stone came up.
        c.line.forEach(([x, z], i) => {
          const much = c.gapes[i]!.much, next = c.line[Math.min(many, i + 1)]!, last = c.line[Math.max(0, i - 1)]!, a = Math.atan2(next[0] - last[0], next[1] - last[1]), w = open(i);
          for (const side of [-1, 1]) { const luck = lump(x * 9 + side, z * 9); if (luck < 0.7 - 0.12 * much || w < 0.03) continue; const d = side * (w + 0.06 + 0.1 * luck); clods(x + Math.cos(a) * d, z - Math.sin(a) * d, (0.02 + 0.07 * luck + 0.03 * much) * clamp(w / 0.1), i + side); }
        });
        continue;
      }
      turf.split(c.line, open, { lift: (c.after ? 0.05 : 0.15) * closed, raised: i => { const g = c.gapes[i]!; return 1 + g.much * (0.9 * clamp((now - g.at) / 560 + 1) ** 1.6 + (now > g.at ? 0.5 : 0)); }, hot }, c.seats);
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
  const tunnels = new Map<number, Tunnel>(), /** How long its path of earth lies there, and how long it then takes to turn back into grass. */ TRAIL = 3200, FADES = 2600, HUMP = [0.001, 0.3, 0.58, 0.82, 1.1];
  function dig(imp: SeenImp, now: number, seconds: number) {
    const under = isUnder(imp.state) || imp.state === 'dive', t = tunnels.get(imp.id) ?? { hp: imp.hp, up: under ? 0 : 1, deep: 0, way: [] }, there = imp.state === 'dead' || imp.state === 'sprout' ? 0 : 1, last = t.way.at(-1);
    tunnels.set(imp.id, t);
    if (imp.hp > t.hp && under) for (let i = 0; i < 5; i++) heals.push({ x: imp.x + Math.sin(i * 2.5) * 0.55, z: imp.z + Math.cos(i * 2.5) * 0.4, at: now + i * 90 });
    t.hp = imp.hp;
    t.up += ((under ? 0 : 1) - t.up) * Math.min(1, seconds * (under ? 7 : 16)); t.deep += (there - t.deep) * Math.min(1, seconds * 6);
    if (isUnder(imp.state) && there && (!last || Math.hypot(last.x - imp.x, last.z - imp.z) > 0.16)) t.way.push({ x: imp.x, z: imp.z, at: now });
    while (t.way[0] && now - t.way[0].at > TRAIL + FADES) t.way.shift();
    drawTrail(t, imp, now);
    const go = clamp(imp.speed / 2.5), back = { x: -Math.sin(imp.facing), z: -Math.cos(imp.facing) };
    if (t.deep > 0.02) turf.round(imp.x, imp.z, HUMP, 13, (r, px, pz) => {
      // Lumps stay where they are in the ground, so it heaves as the mole goes along below.
      const rough = 0.8 + 0.4 * lump(px * 1.7, pz * 1.7), slope = 1 - smooth(clamp((r - 0.1) / 0.98)), behind = clamp(((px - imp.x) * back.x + (pz - imp.z) * back.z) / 1.2), heave = 1 + 0.12 * Math.sin(now * 0.017 - r * 4) * go;
      const heap = clamp(1 - r / 0.62), mound = (0.5 * slope * rough + heap * 0.24) * heave * (1 - 0.25 * behind * go), rim = 0.34 * hump(clamp((r - 0.4) / 0.7)) * rough;
      return { lift: (mix(mound, rim, t.up) + 0.012) * t.deep, torn: 0, soil: Math.max((mix(1.35, 1.75, t.up) - r * 1.2) * t.deep, r > 0.7 && t.way.some(p => now - p.at < TRAIL && Math.hypot(p.x - px, p.z - pz) < 0.45) ? 0.95 : 0), hot: 0, plain: 1 };
    });
  }
  function drawTrail(t: Tunnel, imp: SeenImp, now: number) {
    if (t.way.length < 3) return;
    // It reaches right under the mound.
    const way = isUnder(imp.state) ? [...t.way, { x: imp.x, z: imp.z, at: now }] : t.way;
    const left = way.map(p => 1 - smooth(clamp((now - p.at - TRAIL) / FADES)));
    turf.band(way.map(p => [p.x, p.z] as const), [-0.8, -0.52, -0.2, 0.16, 0.5, 0.8], (d, i, x, z) => {
      // It is round at the old end, sinks back, and gets paler until only grass is left.
      const e = left[i]!, across = 1 - smooth(clamp(Math.abs(d) / 0.75)), end = Math.max(0, 1 - i / 4);
      return { lift: 0.17 * e * across * (0.6 + 0.8 * lump(x * 2.3, z * 2.3)) + 0.008, torn: 0, soil: (1.12 - Math.hypot(d * 1.45, end * 0.9)) * (0.72 + 0.28 * e), hot: 0, plain: Math.max(0.004, e) };
    });
  }

  // What a bite of the Fleecer can reach: a wedge of ground in front of it. It fills up, and it stitches when that is full.
  const jaws = new Map<number, StripMesh>();
  function jaw(imp: SeenImp) {
    const F = huntNow(), { bite } = F; let m = jaws.get(imp.id);
    if (!m) {
      m = stripMesh(); m.visible = true; group.add(m); jaws.set(imp.id, m);
    }
    const n = biteOf(imp), warns = bite.warns[n]!, winds = imp.state === 'snarl', far = bite.shows * (n === 2 ? F.last ?? 1 : 1) * (kindOf(imp).power?.reach ?? 1);
    // It stays where it was when the wolf stopped turning.
    if (winds) { m.position.set(imp.x, 0.05 + aboveYou(imp.x, imp.z), imp.z); m.rotation.y = imp.facing; }
    stretch(m, far, 0, winds ? clamp(imp.t / warns) : 1, winds ? clamp(imp.t / 90) : 1 - clamp((imp.t - 60) / 140), { look: REMADE.on ? 'knit' : 'claw', arc: bite.arc, side: n % 2 ? -1 : 1, age: imp.t / 1000 });
  }

  // The way of a blast: plain red like every warning, or with LAND.on five fine lines, as music is written on. It fills up. They turn with the Oompaw, and off each wall, and get wider there.
  interface Stave { group: THREE.Group; legs: { group: THREE.Group; fill: THREE.Mesh; plain: StripMesh }[]; way: Way | null; /** Where it goes while the horn still turns, as the server says, because it is to come off a stone. */ still: Way | null; shown: Way | null }
  const staves = new Map<number, Stave>();
  function stave(id: number) {
    const holder = new THREE.Group(), { wide } = BLAST, plane = (w: number) => new THREE.PlaneGeometry(w, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    const legs = [1, 0.8, 0.8, 0.8, 0.8].map(strong => {
      const leg = new THREE.Group(); holder.add(leg);
      lay(leg, plane(wide * 2 + 0.2), corals[2], 0.26 * strong, -6);
      const fill = lay(leg, plane(wide * 2 + 0.2), corals[2], 0.38 * strong, -5);
      for (let i = 0; i < 5; i++) lay(leg, plane(0.045).translate((i / 2 - 1) * wide, 0, 0), CREAM, 0.95 * strong, -3);
      const plain = stripMesh(); plain.renderOrder = -5; holder.add(plain);
      return { group: leg, fill, plain };
    });
    group.add(holder);
    const made: Stave = { group: holder, legs, way: null, still: null, shown: null }; staves.set(id, made);
    return made;
  }
  /** What a blast comes off: the stones that are up, and a Moletain out of the ground. */
  const mirrors = (now: number) => [...[...stones.values()].filter(o => now >= o.rises), ...[...fight.imps.values()].filter(o => o.kind === 'moletain' && !isUnder(o.state) && o.state !== 'dead').map(({ x, z }) => ({ x, z, radius: PEAK_WIDE }))];
  function showStave(imp: SeenImp, now: number) {
    const s = staves.get(imp.id) ?? stave(imp.id), { warns, lock } = hornNow().blast, wind = imp.state === 'wind';
    if (wind && imp.t < warns - lock - 150) s.way = null;
    // Until the server says which way it is, it goes where the horn points now.
    // It arrives twenty times a second, so it glides there.
    if (s.still && s.shown?.length === s.still.length) s.shown = s.shown.map((p, i) => ({ x: mix(p.x, s.still![i]!.x, 0.35), z: mix(p.z, s.still![i]!.z, 0.35) })); else s.shown = s.still;
    const way = s.way ?? s.shown ?? blastWay(game.land, mirrors(now), hornOf(imp), imp.facing, hornNow().further, (hornNow().bounces ?? 1) + moreOf('bounces', imp.rank), hornNow().longer), long = longOf(way), grows = 1 + (hornNow().grows ?? 0);
    let done = 0;
    s.legs.forEach(({ group: leg, fill, plain }, i) => {
      const a = way[i], b = way[i + 1], far = a && b ? Math.hypot(b.x - a.x, b.z - a.z) : 0;
      leg.visible = LAND.on && far > 0.05; plain.visible = !LAND.on && far > 0.05;
      if (!a || !b || far <= 0.05) return;
      const y = aboveYou(a.x, a.z), up = aboveYou(b.x, b.z) - y;
      leg.position.set(a.x, 0.05 + y, a.z); leg.rotation.set(-Math.atan2(up, far), Math.atan2(b.x - a.x, b.z - a.z), 0, 'YXZ'); leg.scale.set((kindOf(imp).power?.reach ?? 1) * grows ** i, 1, Math.hypot(far, up));
      const q = clamp(((wind ? clamp(imp.t / warns) : 1) * long - done) / far); fill.visible = q > 0; fill.scale.z = Math.max(0.01, q); done += far;
      const shows = wind ? clamp(imp.t / 200) : 1 - clamp(imp.t / 200); fade(leg, shows);
      plain.position.copy(leg.position); plain.rotation.copy(leg.rotation); stretch(plain, Math.hypot(far, up), BLAST.wide * leg.scale.x, q, shows, { look: 'slash', box: true });
    });
  }

  // The blast itself, in the lightning of the pack: a bolt that shoots out of the horn, waves of sound in front of it, and rings that open where it broke through the air.
  const effects = game.gear || TRY.includes('show=mountain') ? new Effects() : null;
  if (effects) { effects.element = 'lightning'; group.add(effects.group); }
  let busy = 0;
  interface Ring { x: number; y: number; z: number; dir: number; at: number; size: number; life: number; /** It closes instead of opening. */ closes?: boolean; /** It flies along this fast, in tiles per second. */ speed?: number; /** How thick it is, 1 if left out. */ thick?: number }
  let rings: Ring[] = []; const glowing: { x: number; z: number; dir: number; size: number }[] = []; const later: { at: number; run: () => void }[] = [];
  const hoops = [[LOOK.lightning.deep, 0.095], [LOOK.lightning.core, 0.042]].map(([color, thick]) => { const m = new THREE.InstancedMesh(new THREE.TorusGeometry(1, thick as number, 6, 40), new THREE.MeshBasicMaterial({ color: color as string }), RINGS); m.count = 0; m.frustumCulled = false; group.add(m); return m; });
  // The ball of light in the horn: a bright heart in a deeper rim.
  const orb = [[LOOK.lightning.middle, 1], [LOOK.lightning.bright, 0.78], [LOOK.lightning.core, 0.5]].map(([color, size], i) => { const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size as number, 2), new THREE.MeshBasicMaterial({ color: color as string, transparent: true, depthWrite: false }), 8); m.count = 0; m.frustumCulled = false; m.renderOrder = 7 + i; group.add(m); return m; });
  /** The light that gathers in the horn: sparks jump into it from all sides, more and more of them, and rings close around it. */
  const charging = new Map<number, number>();
  function charge(imp: SeenImp, now: number, warns = hornNow().blast.warns) {
    if (!effects) return;
    const q = clamp(imp.t / warns), next = charging.get(imp.id) ?? 0, at = hornOf(imp);
    lift(imp); effects.gleam({ x: at.x, y: 0.5, z: at.z }, 1.5 * q ** 1.5);
    glowing.push({ x: at.x, z: at.z, dir: imp.facing, size: 0.3 * smooth(q) * (1 + 0.13 * Math.sin(now * 0.05) * q) });
    if (now < next || q < 0.12) return;
    charging.set(imp.id, now + mix(200, 45, q)); if (Math.random() < 0.4) rings.push({ ...at, y: 0.5, dir: imp.facing, at: now, size: 0.55 + 0.5 * q, life: 260, closes: true }); busy = Math.max(busy, now + 700);
    const a = Math.random() * TAU, r = mix(0.6, 1.25, Math.random()) * (0.7 + 0.5 * q), high = 0.2 + Math.random() * 1.1, mouth = () => { const h = hornOf(imp); return { x: h.x, y: 0.42, z: h.z }; };
    effects.arcTo('lightning', () => ({ x: at.x + Math.sin(a) * r, y: high, z: at.z + Math.cos(a) * r }), mouth, 150, 0.7 + 1.1 * q, 0.1);
  }
  /** The zap: a thin bolt that is there at once, along the whole way that the ground showed. */
  const zapped = new Map<number, number>();
  function zap(imp: SeenImp, now: number) {
    if (!effects || now - (zapped.get(imp.id) ?? -1e9) < 900) return;
    zapped.set(imp.id, now); lift(imp); busy = Math.max(busy, now + 700);
    const a = hornOf(imp), long = Math.max(0.5, wayIn(imp.form) - HORN.long), dir = imp.facing, high = aboveYou(a.x, a.z), to = { x: a.x + Math.sin(dir) * long, z: a.z + Math.cos(dir) * long }, up = aboveYou(to.x, to.z) - high;
    const from = () => ({ x: a.x, y: 0.55, z: a.z }), end = () => ({ x: to.x, y: 0.4 + up, z: to.z });
    effects.arcTo('lightning', from, end, 300, 2.3, 0.01, { punch: 1.7, wild: 0.6 }); effects.arcTo('lightning', from, end, 220, 1.1, 0.03, { wild: 1.8 });
    effects.flash(a.x, 0.6, a.z, 1.8, 0.25); effects.open('lightning', end, dir, 0.6, 0.6, []);
    for (let k = 0; k < 3; k++) rings.push({ x: a.x, y: 0.55, z: a.z, dir, at: now + k * 40, size: 0.5 - 0.1 * k, life: 260, speed: 22, thick: 0.7 });
  }
  /** For as long as somebody is slow, one small arc after the other crackles across them, so that everyone sees that the zap still holds them. Only a few, and thin, because it goes on for seconds. */
  const numb = new Map<number, { ends: number; next: number; side: number }>();
  function sparks(now: number) {
    if (!effects) return;
    for (const [who, n] of numb) {
      const at = game.people.get(who)?.shown;
      if (now >= n.ends || !at) { numb.delete(who); continue; }
      busy = Math.max(busy, now + 400);
      if (now < n.next) continue;
      n.next = now + 150; n.side = -n.side; lift(at);
      // Across the front of the robe, from one side to the other, and it goes along with them. The face stays clear.
      let last = { x: at.x, z: at.z }; const here = () => { const p = game.people.get(who)?.shown; if (p) last = { x: p.x, z: p.z }; return last; };
      const { side } = n, low = 0.12 + Math.random() * 0.3, high = low + 0.1 + Math.random() * 0.25, r = 0.27 + Math.random() * 0.08;
      effects.arcTo('lightning', () => { const p = here(); return { x: p.x - side * r, y: low, z: p.z + 0.12 }; }, () => { const p = here(); return { x: p.x + side * r, y: high, z: p.z + 0.12 }; }, 260, 0.62, 0.12, { front: 0.45, punch: 1.3 });
    }
  }
  const lift = (at: { x: number; z: number }) => { if (effects) effects.group.position.y = aboveYou(at.x, at.z); };
  function blastOff(way: Way, now: number) {
    if (!effects) return;
    const start = way[0]!, { speed } = BLAST, grows = hornNow().grows ?? 0, base = aboveYou(start.x, start.z), high = (x: number, z: number) => aboveYou(x, z) - base;
    lift(start); let wait = 0;
    way.slice(1).forEach((b, i) => {
      const a = way[i]!, far = Math.hypot(b.x - a.x, b.z - a.z), dir = Math.atan2(b.x - a.x, b.z - a.z), run = far / speed * 1000, big = grows ? 0.8 * (1 + 3.5 * grows) ** i : i ? 0.55 : 1, begins = now + wait, last = i === way.length - 2;
      const end = (y: number) => () => { const q = clamp((performance.now() - begins) / run), x = mix(a.x, b.x, q), z = mix(a.z, b.z, q); return { x, y: y + high(x, z), z }; }, from = (y: number) => () => ({ x: a.x, y: y + high(a.x, a.z), z: a.z });
      later.push({ at: begins, run() {
        busy = Math.max(busy, now + wait + 1600);
        effects.arcTo('lightning', from(0.55), end(0.5), run + 270, 4.2 * big, 0.01, { punch: 1.6, wild: 0.75 }); effects.arcTo('lightning', from(0.45), end(0.45), run + 210, 2 * big, 0.02, { wild: 1.9 }); effects.arcTo('lightning', from(0.65), end(0.6), run + 150, 1.2 * big, 0.04, { wild: 2.6 });
        effects.flash(a.x, 0.6, a.z, i ? (grows ? 2.6 * big : 1.4) : 3, 0.35);
        // What it blows along with it.
        air.burst({ element: 'wind', x: a.x, z: a.z, far: far * 0.8, at: begins, ends: begins + run * 1.6, dir, half: 0.14, air: 0, things: i && !grows ? 3 : 5 });
        if (i) { effects.open('lightning', from(0.5), dir, grows ? 1.3 * big : 0.9, 1, []); sound('bounce', a); }
      } });
      // Waves of sound fly out one behind the other, and more of them stay where it broke through the air, and open.
      // Today's has lost much of its strength after the bounce: fewer, smaller and thinner ones. The new one has more of it each time, and shows that more than it is.
      const weak = i > 0 && !grows, thick = weak ? 0.6 : grows ? big : 1, apart = weak ? 1.6 : 1.15;
      for (let k = 0; k < (weak ? 2 : 4); k++) rings.push({ x: a.x, y: 0.55, z: a.z, dir, at: begins + k * 26, size: (0.92 - 0.13 * k) * big, life: run, speed, thick });
      for (let d = i ? 0.45 : 0.05, k = 0; d < far; d += apart, k++) rings.push({ x: a.x + Math.sin(dir) * d, y: 0.55, z: a.z + Math.cos(dir) * d, dir, at: begins + d / speed * 1000, size: big * (weak || k ? 0.88 + 0.14 * (k % 2) : 1.45), life: weak ? 280 : 380, thick });
      wait += run;
      if (last) later.push({ at: now + wait, run() { const at = { x: b.x, y: 0.4 + high(b.x, b.z), z: b.z }; effects.open('lightning', () => at, dir, 0.8 * big, 0.9 * big, []); } });
    });
  }
  // The burst of air all around, and the same air on its way in before that. What it looks like belongs to the wind (view/wind/burst.ts).
  const air = airOf(game), jumping = new Set<number>(), puffing = new Map<number, Gust>();
  function gust(imp: SeenImp, state: Gust, now: number) {
    if (puffing.get(imp.id) === state) return;
    puffing.set(imp.id, state); const { toot } = hornNow(), pace = paceOf(imp), at = now - imp.t / pace, { x, z } = imp;
    if (state === 'toot') air.burst({ element: 'wind', x, z, from: 0.5, far: toot.reach * (kindOf(imp).power?.reach ?? 1) + 0.7, at, ends: at + toot.blows });
    else { const pulls = state === 'brace' && isScary(imp); air.burst({ element: 'wind', x, z, from: 0.35, far: pulls ? SIGNS.oompaw.far : 3, at, ends: at + toot.breath / pace, by: imp, inward: true, air: pulls ? 1.6 : 0.8, things: pulls ? 1.6 : 0.8 }); }
  }

  const burst = (list: Bit[], x: number, y: number, z: number, count: number, speed: number, size: number, life: number) => { for (let i = 0; i < count; i++) { const a = Math.random() * TAU, v = speed * (0.4 + Math.random() * 0.7); list.push({ x, y, z, vx: Math.sin(a) * v, vy: speed * (0.4 + Math.random() * 0.8), vz: Math.cos(a) * v, at: performance.now(), life: life * (0.7 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8) }); } };
  const turn = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), spot = new THREE.Vector3(), scale = new THREE.Vector3();
  const matrix = (x: number, y: number, z: number, [rx, ry, rz]: readonly [number, number, number], w: number, h = w) => new THREE.Matrix4().compose(spot.set(x, y + aboveYou(x, z), z), turn.setFromEuler(euler.set(rx, ry, rz)), scale.set(w, h, w));
  const hitBy = (by: number, at: { x: number; z: number }) => { const who = game.people.get(by)?.shown ?? game.position; fight.struck(by, at.x, at.z, Math.atan2(at.x - who.x, at.z - who.z), false, fight.isHeavy(by)); };

  return {
    group, first: () => [stripMesh()],
    welcome() { rows.forEach(drop); rows = []; stones.clear(); later.length = 0; rings = []; effects?.clear(); coats.clear(); bits = []; crumbs = []; heals = []; cracks = []; scars = []; tunnels.clear(); puffing.clear(); jumping.clear(); numb.clear(); },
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
        case 'crack': crack(m, now); if (m.row) { const [way, long, wide, ends] = m.row, mesh = stripMesh(); mesh.position.set(m.path[0]!, 0, m.path[1]!); mesh.rotation.y = way; mesh.visible = true; group.add(mesh); rows.push({ mesh, long, wide, ends, began: now }); } break;
        case 'numb': if (m.left > 0) numb.set(m.who, { ends: now + m.left, next: 0, side: 1 }); else numb.delete(m.who); break;
        case 'aim': case 'blast': {
          const way: Way = Array.from({ length: m.way.length / 2 }, (_, i) => ({ x: m.way[i * 2]!, z: m.way[i * 2 + 1]! }));
          if (m.t === 'aim') { const imp = fight.imps.get(m.by); if (imp?.kind === 'oompaw') { const s = staves.get(m.by) ?? stave(m.by); if (m.still) s.still = way.length ? way : null; else s.way = way; } } else { const imp = fight.imps.get(m.by); if (imp) imp.blewAt = now; blastOff(way, now); sound('blast', way[0]!); }
          break;
        }
        case 'coat': if (m.at) { const owner = fight.imps.get(m.by); coats.set(m.by, { x: m.at[0], z: m.at[1], from: owner ? { x: owner.x, z: owner.z } : { x: m.at[0], z: m.at[1] }, at: now }); } else coats.delete(m.by); break;
      }
    },
    frame(now, elapsedMs) {
      // It fills as the stones come up, like the first row (grumpeakStrip).
      rows = rows.filter(r => { const t = now - r.began; if (t > r.ends + 200) { drop(r); return false; } stretch(r.mesh, r.long, r.wide, clamp(t / r.ends), Math.min(clamp(t / 110), 1 - clamp((t - r.ends) / 200)), { look: 'crack', age: t / 1000 }); return true; });
      const seconds = Math.min(100, elapsedMs) / 1000;
      const places: THREE.Matrix4[][] = spikes.map(() => []), chunks: THREE.Matrix4[] = [], around: THREE.Matrix4[] = [], lying: THREE.Matrix4[] = [], loose: THREE.Matrix4[] = [];
      turf.begin();
      if (turf.ready) {
        for (const imp of fight.imps.values()) if (imp.kind === 'moletain') dig(imp, now, seconds);
        for (const id of tunnels.keys()) if (!fight.imps.has(id)) tunnels.delete(id);
        scars = scars.filter(s => now - s.at < HEALS);
        for (const s of scars) drawPit(s.x, s.z, 0, 1, 1 - smooth((now - s.at) / HEALS), s.seats);
      }
      level.begin(); drawCracks(now, (x, z, size, a) => loose.push(matrix(x, size * 0.25, z, [0, a * 2, 0], size, size * 0.6))); level.end();
      for (const s of stones.values()) {
        const to = s.rises - now;
        if (to > 0) {
          // The ground swells and crumbs of it hop higher and higher where one is about to come up.
          const near = clamp(1 - to / 560);
          if (turf.ready && !s.cracked) drawPit(s.x, s.z, near, 0, 1, s.seats);
          if (turf.ready || !s.cracked) for (let i = 0; i < 5; i++) { const a = i * 1.257 + s.seed, hop = Math.abs(Math.sin(now * 0.016 + i * 1.7)) * 0.4 * near ** 2; loose.push(matrix(s.x + Math.sin(a) * 0.27, 0.05 + 0.25 * near ** 2 + hop, s.z + Math.cos(a) * 0.27, [now * 0.004 * near + i, a, 0], (0.05 + 0.07 * ((i * 0.618) % 1)) * smooth(clamp(near * 2)) + 0.001)); }
          continue;
        }
        if (!s.told) { s.told = true; sound('rise', s); burst(crumbs, s.x, 0.2, s.z, 11, 3, 0.1, 560); }
        const up = past(clamp(-to / 170)), sinks = clamp((s.ends - now) / 500), since = now - s.hit, shake = since < 260 ? Math.sin(since * 0.09) * 0.13 * (1 - since / 260) : 0, kind = s.seed % spikes.length;
        if (turf.ready && !s.cracked) drawPit(s.x, s.z, 1, clamp(up), sinks, s.seats);
        places[kind]!.push(matrix(s.x, -1.25 * (1 - up) - (1 - sinks) * 1.1, s.z, [shake, s.seed * 2.4, shake], 1.04 + 0.12 * ((s.seed * 0.618) % 1), 0.92 + 0.35 * ((s.seed * 0.382) % 1)));
      }
      for (const [by, c] of coats) {
        const q = clamp((now - c.at) / 460);
        lying.push(matrix(mix(c.from.x, c.x, q), mix(0.75, 0.17, q) + hump(q) * 0.95, mix(c.from.z, c.z, q), [q * TAU * (q < 1 ? 1 : 0), by * 1.7, 0], 1.12, 1.12 * (q < 1 ? 1 : 0.72 + 0.16 * Math.exp(-(now - c.at - 460) / 130))));
      }
      const loud = new Set<number>();
      sparks(now);
      for (const id of jumping) { const imp = fight.imps.get(id); if (imp?.state !== 'spring') { jumping.delete(id); if (imp && imp.state !== 'dead') { fight.note({ t: 'slam', x: imp.x, z: imp.z }); const { size = 1, reach = 1 } = kindOf(imp).power ?? {}; air.burst({ body: 'totter', x: imp.x, z: imp.z, from: 0.5, far: CLOSERS.totter.wide * size * reach, at: now, ends: now + 380, air: 1.3 }); } } }
      for (const imp of fight.imps.values()) {
        if (imp.kind === 'oompaw' && (imp.state === 'wind' || imp.state === 'blow')) {
          loud.add(imp.id); showStave(imp, now); if (imp.state === 'wind') charge(imp, now);
        }
        if (imp.kind === 'oompaw' && (imp.state === 'toot' || imp.state === 'brace')) gust(imp, imp.state, now); else puffing.delete(imp.id);
        if (imp.kind === 'oompaw' && imp.state === 'crouch') charge(imp, now, CLOSERS.oompaw.wind); else if (imp.kind === 'oompaw' && imp.state === 'spring') zap(imp, now);
        if (imp.kind === 'totter' && imp.state === 'spring') jumping.add(imp.id);
        if (imp.kind === 'fleecer' && (imp.state === 'snarl' || imp.state === 'snap')) { loud.add(imp.id); jaw(imp); }
        const dizzy = imp.state === 'topple' || imp.state === 'dizzy', high = imp.kind === 'bellstilt' ? 1.35 : imp.state === 'topple' ? 1 : imp.kind === 'fleecer' ? 1.45 : 1.75;
        if (dizzy) for (let i = 0; i < 4; i++) { const a = now * 0.004 + i / 4 * TAU; around.push(matrix(imp.x + Math.sin(a) * 0.55, high + Math.sin(a * 2) * 0.07, imp.z + Math.cos(a) * 0.55, [0, 0.733, now * 0.003 + i], 1.15)); }
      }
      for (const [id, m] of jaws) if (!loud.has(id)) { m.geometry.dispose(); m.material.dispose(); group.remove(m); jaws.delete(id); }
      for (const [id, s] of staves) if (!loud.has(id)) { for (const leg of s.legs) { clear(leg.group); leg.plain.geometry.dispose(); leg.plain.material.dispose(); } group.remove(s.group); staves.delete(id); charging.delete(id); }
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
