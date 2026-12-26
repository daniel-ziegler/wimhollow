// What the mountain's enemies leave in the world: cracks in the ground and the stones that come up from them, notes of
// thunder that roll and bounce, a Fleecer's landing places and its coat, and the stars around whoever is dizzy.
import * as THREE from 'three';
import type { CragNews } from '../../../rules/features/crag-stones';
import { FLEECE } from '../../../rules/features/kinds/fleecer';
import { HORN } from '../../../rules/features/kinds/oompaw';
import { TRIAL } from '../../../rules/features/crags-try';
import { fightOf, type Happening } from '../../fight';
import type { Game } from '../../game';
import { Batch, ON_GROUND } from '../ink';
import { aboveYou } from '../mountain/ground';
import { COLORS } from '../palette';
import { bare, join, part, put } from '../shapes';
import { clamp, hump, mix, out3, past, smooth, TAU } from './beast';
import { coatShape } from './fleecer-figure';
import { ROCK, SNOW } from './moletain-figure';
import type { FeatureView, Scene } from './scene';

const { corals, golds } = COLORS, EARTH = 0x5d3d38, CREAM = golds[3];
type Point = readonly [x: number, z: number];
const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, ...ON_GROUND });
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
    const [ax, az, bx, bz] = path.slice(i, i + 4) as [number, number, number, number], long = Math.hypot(bx - ax, bz - az) || 1, parts = Math.max(2, Math.round(long / 0.32));
    for (let k = 0; k < parts; k++) { const t = k / parts, off = k ? ((Math.sin((i + k) * 91.7 + ax * 13) * 43758.5) % 1) * 0.13 : 0; points.push([ax + (bx - ax) * t - (bz - az) / long * off, az + (bz - az) * t + (bx - ax) / long * off]); }
  }
  points.push([path.at(-2)!, path.at(-1)!]);
  return points;
}

/** A sharp stone with two small ones beside it, in flat faces, with a dusting of snow. */
function stoneShape(seed: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z, r, h, lean, turn] of [[0, 0, 0.42, 1.25, 0.05, seed], [0.32, 0.16, 0.2, 0.55, -0.32, seed + 1], [-0.3, 0.2, 0.17, 0.42, 0.36, seed + 2]] as const) {
    const spike = new THREE.LatheGeometry([[r * 0.95, -0.25], [r, h * 0.22], [r * 0.66, h * 0.62], [0, h]].map(p => new THREE.Vector2(...p as [number, number])), 6), at = spike.getAttribute('position');
    for (let i = 0; i < at.count; i++) if (at.getY(i) > 0 && at.getY(i) < h * 0.9) at.setX(i, at.getX(i) + Math.sin(at.getZ(i) * 9 + seed) * 0.045);
    parts.push(part(put(spike, [x, 0, z], [0, turn, lean]), ROCK[turn === seed ? 0 : seed % 2 ? 1 : 2]));
    if (r > 0.4) parts.push(part(put(new THREE.ConeGeometry(r * 0.3, h * 0.24, 6), [-0.045, h * 0.895, 0], [0, turn, lean], [1.12, 1, 1.12]), SNOW));
  }
  return join(parts);
}
/** A ball of thunder: warm gold with a bright heart, and small bolts around it. */
const noteShape = () => join([part(new THREE.IcosahedronGeometry(0.34, 3), 0xffc83d), bare(part(new THREE.IcosahedronGeometry(0.2, 2), CREAM, 0.1, 0.2, 0.08)), ...[0, 1, 2].map(i => bare(part(new THREE.TorusGeometry(0.343, 0.018, 5, 20, 2.2).rotateY(i * 1.05).rotateX(i), 0xe8942c)))]);
const boltShape = () => { const s = new THREE.Shape([[0, 0], [0.07, 0.13], [0.02, 0.14], [0.1, 0.3], [-0.05, 0.12], [0.01, 0.11], [-0.05, 0]].map(p => new THREE.Vector2(...p as [number, number]))); return part(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }), 0xfff0a0); };
const starShape = () => { const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, r = i % 2 ? 0.055 : 0.13; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); })); return part(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), 0xffd85e); };

interface Stone { x: number; z: number; rises: number; ends: number; hit: number; told: boolean; seed: number }
interface Rolling { x: number; z: number; dir: number; speed: number; at: number; from: number; bat: boolean }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; life: number; size: number }
/** Something flat on the ground that comes, fills up and goes. */
interface Warning { by: number; group: THREE.Group; from: number; lands: number; ends: number; frame(now: number, left: number): void }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), stones = new Map<number, Stone>(), notes = new Map<number, Rolling>(), coats = new Map<number, { x: number; z: number; from: { x: number; z: number }; at: number }>();
  let warnings: Warning[] = [], bits: Bit[] = [], sparks: Bit[] = [];
  const spikes = [new Batch(stoneShape(1)), new Batch(stoneShape(2)), new Batch(stoneShape(4))], rubble = new Batch(part(new THREE.DodecahedronGeometry(1, 0), ROCK[2])), balls = new Batch(noteShape(), true), bolts = new Batch(boltShape(), true), stars = new Batch(starShape(), true), wool = new Batch(coatShape()), puffs = new Batch(part(new THREE.IcosahedronGeometry(1, 1), CREAM), true);
  const drawn = [...spikes, rubble, balls, bolts, stars, wool, puffs];
  const sound = (name: Extract<Happening, { t: 'crag' }>['sound'], at: { x: number; z: number }) => fight.note({ t: 'crag', sound: name, x: at.x, z: at.z });

  if (__TRY__.includes('show=mountain')) {
    // Half of the clearing is snow, to see them on both kinds of ground.
    const edge: Point[] = Array.from({ length: 73 }, (_, i) => { const a = i / 72 * TAU, r = TRIAL.snow * (1 + 0.06 * Math.sin(a * 3) + 0.045 * Math.sin(a * 7 + 1)); return [Math.sin(a) * r, Math.cos(a) * r]; });
    const at = edge.slice(1).flatMap(([x, z], i) => [0, 0, 0, edge[i]![0], 0, edge[i]![1], x, 0, z]), shape = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    const snow = new THREE.Mesh(shape, flat(0xe4eef5, 0.94)), rim = new THREE.Mesh(band(edge, () => 0.16), flat(0xffffff, 0.9));
    for (const m of [snow, rim]) { m.position.set(TRIAL.x - 3, 0.03, TRIAL.z - 2); m.renderOrder = -12; m.frustumCulled = false; group.add(m); }
  }

  const lay = (to: THREE.Group, shape: THREE.BufferGeometry, color: number, opacity: number, order: number) => { const mesh = new THREE.Mesh(shape, flat(color, opacity)); mesh.renderOrder = order; mesh.frustumCulled = false; to.add(mesh); return mesh; };
  const fade = (to: THREE.Group, share: number) => { for (const m of to.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]) { m.userData.full ??= m.material.opacity; m.material.opacity = (m.userData.full as number) * share; } };
  const clear = (w: Warning) => { group.remove(w.group); for (const m of w.group.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) { m.geometry.dispose(); m.material.dispose(); } };
  const warn = (w: Warning) => { warnings.push(w); group.add(w.group); };

  function crack({ path, in: wait }: Extract<CragNews, { t: 'crack' }>, now: number) {
    const line = split(path), holder = new THREE.Group(), many = (line.length - 1) * 6;
    const dark = lay(holder, band(line, t => 0.3 * (1 - t * 0.55) + 0.05), EARTH, 0.95, -4), hot = lay(holder, band(line, t => 0.15 * (1 - t * 0.5) + 0.03), corals[3], 0.95, -3), side: THREE.Mesh[] = [];
    // Small cracks to both sides.
    for (let i = 3; i < line.length - 1; i += 3) { const [x, z] = line[i]!, [nx, nz] = line[i + 1]!, a = Math.atan2(nx - x, nz - z) + (i % 2 ? 1 : -1) * 0.95, long = 0.45 + 0.25 * ((i * 0.618) % 1); side.push(lay(holder, band([[x, z], [x + Math.sin(a) * long * 0.5 + 0.04, z + Math.cos(a) * long * 0.5], [x + Math.sin(a + 0.3) * long, z + Math.cos(a + 0.3) * long]], t => 0.1 * (1 - t) + 0.012), EARTH, 0.85, -4)); }
    sound('crack', { x: path[0]!, z: path[1]! });
    warn({ by: 0, group: holder, from: now, lands: now + wait, ends: now + wait + 6500, frame(at, left) {
      holder.position.y = 0.045 + aboveYou(path[0]!, path[1]!);
      // It runs out fast, then glows more and more until the stones come.
      const q = clamp((at - now) / wait), run = out3(clamp(q / 0.38)), reach = Math.ceil(run * (line.length - 1));
      dark.geometry.setDrawRange(0, Math.min(many, reach * 6)); hot.geometry.setDrawRange(0, Math.min(many, Math.ceil(smooth(clamp((q - 0.15) / 0.8)) * (line.length - 1)) * 6));
      side.forEach((m, i) => { m.visible = reach > 3 + i * 3; });
      fade(holder, left);
      hot.material.opacity = 0.95 * (at < now + wait ? 0.55 + 0.45 * Math.sin(at * 0.012 + q * 14) ** 2 : 1 - clamp((at - now - wait) / 400));
    } });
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

  // The way of the notes: five fine lines, as music is written on, which fill up. They turn with the Oompaw.
  const staves = new Map<number, { group: THREE.Group; fill: THREE.Mesh }>();
  function stave(id: number) {
    const holder = new THREE.Group(), { wide, shows, long } = HORN, plane = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 0, d / 2);
    lay(holder, plane(wide * 2 + 0.24, shows).translate(0, 0, long), corals[2], 0.24, -6);
    const fill = lay(holder, plane(wide * 2 + 0.24, shows), corals[2], 0.36, -5); fill.position.z = long;
    for (let i = 0; i < 5; i++) lay(holder, plane(0.045, shows).translate((i / 2 - 1) * wide, 0, long), CREAM, 0.95, -3);
    group.add(holder);
    const made = { group: holder, fill }; staves.set(id, made);
    return made;
  }
  // The blast from the horn that pushes: pale rings that run out of it.
  const gusts = new Map<number, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]>();
  const arc = new THREE.TorusGeometry(1, 0.055, 6, 26, HORN.toot.arc * 2).rotateZ(Math.PI / 2 - HORN.toot.arc).rotateX(Math.PI / 2);

  const burst = (list: Bit[], x: number, y: number, z: number, count: number, speed: number, size: number, life: number) => { for (let i = 0; i < count; i++) { const a = Math.random() * TAU, v = speed * (0.4 + Math.random() * 0.7); list.push({ x, y, z, vx: Math.sin(a) * v, vy: speed * (0.4 + Math.random() * 0.8), vz: Math.cos(a) * v, at: performance.now(), life: life * (0.7 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8) }); } };
  const turn = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), spot = new THREE.Vector3(), scale = new THREE.Vector3();
  const matrix = (x: number, y: number, z: number, [rx, ry, rz]: readonly [number, number, number], w: number, h = w) => new THREE.Matrix4().compose(spot.set(x, y + aboveYou(x, z), z), turn.setFromEuler(euler.set(rx, ry, rz)), scale.set(w, h, w));
  const hitBy = (by: number, at: { x: number; z: number }) => { const who = game.people.get(by)?.shown ?? game.position; fight.struck(by, at.x, at.z, Math.atan2(at.x - who.x, at.z - who.z), false, fight.isHeavy(by)); };

  return {
    group,
    welcome() { stones.clear(); notes.clear(); coats.clear(); warnings.forEach(clear); warnings = []; bits = []; sparks = []; },
    news(message) {
      const m = message as CragNews, now = performance.now();
      switch (m.t) {
        case 'stone': stones.set(m.id, { x: m.x, z: m.z, rises: now + m.in, ends: now + m.left, hit: -1e9, told: m.in <= 0, seed: m.id }); break;
        case 'chip': case 'crumble': {
          const s = stones.get(m.id);
          if (!s) break;
          if (m.by) hitBy(m.by, s);
          s.hit = now; burst(bits, s.x, 0.6, s.z, m.t === 'chip' ? 6 : 14, m.t === 'chip' ? 2.4 : 3, m.t === 'chip' ? 0.08 : 0.15, 520);
          if (m.t === 'crumble') { stones.delete(m.id); sound('crumble', s); }
          break;
        }
        case 'crack': crack(m, now); break;
        case 'spots': spots(m, now); break;
        case 'note': {
          const old = notes.get(m.id);
          if (m.why === 'batted') { hitBy(m.by, m); burst(sparks, m.x, 0.5, m.z, 8, 3, 0.09, 300); sound('bat', m); } else sound(m.why === 'bounce' ? 'bounce' : 'note', m);
          if (m.why === 'bounce') burst(sparks, m.x, 0.4, m.z, 5, 2.2, 0.07, 260);
          notes.set(m.id, { x: m.x, z: m.z, dir: m.dir, speed: m.speed, at: now, from: old?.from ?? now, bat: m.why === 'batted' || (old?.bat ?? false) });
          break;
        }
        case 'pop': notes.delete(m.id); burst(sparks, m.x, 0.45, m.z, 11, 2.6, 0.12, 380); sound('pop', m); break;
        case 'coat': if (m.at) { const owner = fight.imps.get(m.by); coats.set(m.by, { x: m.at[0], z: m.at[1], from: owner ? { x: owner.x, z: owner.z } : { x: m.at[0], z: m.at[1] }, at: now }); } else coats.delete(m.by); break;
      }
    },
    frame(now, elapsedMs) {
      const seconds = Math.min(100, elapsedMs) / 1000, rolling: { x: number; z: number }[] = [];
      const places: THREE.Matrix4[][] = spikes.map(() => []), chunks: THREE.Matrix4[] = [], round: THREE.Matrix4[] = [], flashes: THREE.Matrix4[] = [], around: THREE.Matrix4[] = [], lying: THREE.Matrix4[] = [], air: THREE.Matrix4[] = [];
      for (const s of stones.values()) {
        const to = s.rises - now;
        if (to > 0) {
          // Pebbles hop higher and higher where one is about to come up.
          const near = clamp(1 - to / 900);
          for (let i = 0; i < 5; i++) { const a = i * 1.257 + s.seed, hop = Math.abs(Math.sin(now * 0.013 + i * 1.7)) * 0.3 * near ** 2; chunks.push(matrix(s.x + Math.sin(a) * 0.27, 0.05 + hop, s.z + Math.cos(a) * 0.27, [now * 0.004 * near + i, a, 0], (0.05 + 0.07 * ((i * 0.618) % 1)) * smooth(clamp(near * 2)) + 0.001)); }
          continue;
        }
        if (!s.told) { s.told = true; sound('rise', s); burst(bits, s.x, 0.15, s.z, 6, 2.6, 0.1, 480); }
        const up = past(clamp(-to / 170)), sinks = clamp((s.ends - now) / 500), since = now - s.hit, shake = since < 260 ? Math.sin(since * 0.09) * 0.13 * (1 - since / 260) : 0, kind = s.seed % spikes.length;
        places[kind]!.push(matrix(s.x, -1.25 * (1 - up) - (1 - sinks) * 1.1, s.z, [shake, s.seed * 2.4, shake], 1.04 + 0.12 * ((s.seed * 0.618) % 1), 0.92 + 0.35 * ((s.seed * 0.382) % 1)));
      }
      for (const n of notes.values()) {
        const far = (now - n.at) / 1000 * n.speed, x = n.x + Math.sin(n.dir) * far, z = n.z + Math.cos(n.dir) * far, grown = past(clamp((now - n.from) / 180)), gone = (now - n.from) / 1000 * n.speed, hop = Math.abs(Math.sin(gone * 1.9)) * 0.16;
        rolling.push({ x, z });
        round.push(matrix(x, 0.36 + hop, z, [gone * 2.8, n.dir, 0], Math.max(0.01, grown) * (n.bat ? 1.1 : 1), Math.max(0.01, grown) * (1 - 0.12 * (1 - hop / 0.16))));
        for (let i = 0; i < 4; i++) { const beat = Math.floor(now / 90) + i * 3, a = beat * 2.4 + i * 1.57, tilt = ((beat * 0.618) % 1) * 1.6 - 0.4; flashes.push(matrix(x + Math.sin(a) * 0.32 * Math.cos(tilt), 0.36 + hop + Math.sin(tilt) * 0.32, z + Math.cos(a) * 0.32 * Math.cos(tilt), [0, 0.733, -Math.sin(a - 0.733) * 1.2], 0.8 + 0.5 * ((beat * 0.382) % 1))); }
        if (Math.random() < seconds * (n.bat ? 40 : 9)) burst(sparks, x, 0.35, z, 1, 0.7, 0.07, 340);
      }
      fight.rolling = rolling;
      for (const [by, c] of coats) {
        const q = clamp((now - c.at) / 460), owner = fight.imps.get(by), worn = owner?.state === 'dress' && owner.t > FLEECE.bare.dress * 0.55;
        if (!worn) lying.push(matrix(mix(c.from.x, c.x, q), mix(0.75, 0.17, q) + hump(q) * 0.95, mix(c.from.z, c.z, q), [q * TAU * (q < 1 ? 1 : 0), by * 1.7, 0], 1.12, 1.12 * (q < 1 ? 1 : 0.72 + 0.16 * Math.exp(-(now - c.at - 460) / 130))));
      }
      const loud = new Set<number>(), blown = new Set<number>();
      for (const imp of fight.imps.values()) {
        if (imp.kind === 'oompaw' && (imp.state === 'wind' || imp.state === 'blow')) {
          const s = staves.get(imp.id) ?? stave(imp.id), { warns, ends } = HORN.notes, q = imp.state === 'wind' ? clamp(imp.t / warns) : 1;
          loud.add(imp.id); s.group.position.set(imp.x, 0.05 + aboveYou(imp.x, imp.z), imp.z); s.group.rotation.y = imp.facing; s.fill.scale.set(1, 1, Math.max(0.01, q)); fade(s.group, imp.state === 'wind' ? clamp(imp.t / 200) : 1 - clamp(imp.t / (ends * 0.8)));
        }
        if (imp.kind === 'oompaw' && (imp.state === 'toot' || imp.state === 'brace')) {
          blown.add(imp.id);
          let mine = gusts.get(imp.id);
          if (!mine) gusts.set(imp.id, mine = [0, 1, 2].map(() => { const m = new THREE.Mesh(arc, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); m.renderOrder = 2; group.add(m); return m; }));
          mine.forEach((m, i) => {
            // It draws the air in first, and then lets it all out.
            const q = imp.state === 'toot' ? clamp(imp.t / HORN.toot.blows * 1.5 - i * 0.22) : clamp(1 - ((imp.t / HORN.toot.breath + i / 3) % 1)), far = imp.state === 'toot' ? HORN.long + out3(q) * (HORN.toot.reach - HORN.long + 0.5) : HORN.long + q * 0.9;
            m.visible = q > 0 && q < 1; m.position.set(imp.x, 0.5 + aboveYou(imp.x, imp.z), imp.z); m.rotation.y = imp.facing; m.scale.set(far, 1 + 2.5 * q, far); m.material.opacity = (imp.state === 'toot' ? 0.95 : 0.4) * (1 - q ** 2);
          });
        }
        const dizzy = imp.state === 'topple' || imp.state === 'dizzy', high = imp.state === 'topple' ? 1 : 1.75;
        if (dizzy) for (let i = 0; i < 4; i++) { const a = now * 0.004 + i / 4 * TAU; around.push(matrix(imp.x + Math.sin(a) * 0.55, high + Math.sin(a * 2) * 0.07, imp.z + Math.cos(a) * 0.55, [0, 0.733, now * 0.003 + i], 1.15)); }
      }
      for (const [id, s] of staves) if (!loud.has(id)) { clear({ group: s.group } as Warning); staves.delete(id); }
      for (const [id, mine] of gusts) if (!blown.has(id)) { for (const m of mine) { group.remove(m); m.material.dispose(); } gusts.delete(id); }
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
      sparks = move(sparks, 3, (b, q) => air.push(matrix(b.x, b.y, b.z, [0, 0, 0], b.size * (1 - q))));
      [...places, chunks, round, flashes, around, lying, air].forEach((list, i) => { const batch = drawn[i]!; if (!batch.group.parent) { if (!list.length) return; group.add(batch.group); } batch.place(list); });
    },
  };
}
export const crags = { live } satisfies FeatureView;
