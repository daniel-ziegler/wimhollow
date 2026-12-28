// Nets of the Snare imp: in the air, the mark where one comes down, over whoever it caught, and in pieces. And the rocks that it throws in between.
import * as THREE from 'three';
import type { NetNews } from '../../../rules/features/nets';
import { out3 } from '../../../rules/numbers';
import type { Game } from '../../game';
import { Batch, ON_GROUND } from '../ink';
import { COLORS } from '../palette';
import { part, put } from '../shapes';
import { fillMark, isLand, LAND, landMark } from './land-marks';
import { drapeShape, netShape, rockShape } from './net-shapes';
import type { FeatureView, Scene } from './scene';
import { Throw } from './throws';

const { corals, golds } = COLORS;
/** How high each leaves an imp that nobody sees and how high it climbs, in tiles, and how long one on the ground takes to come apart, in seconds. */
const ROCK_FROM = 1, ROCK_CLIMBS = 0.35, FROM = 1.6, CLIMBS = 1.1, GOES = 0.35, SCRAPS = 14;
interface Flight { throw: Throw; wide: number; marks: THREE.Mesh[]; rock: boolean }
/** gone: seconds since it began to come apart, below 0 until then. */
interface Lying { id: number; x: number; z: number; wide: number; gone: number }
interface Caught { /** Milliseconds. */ left: number; of: number; age: number; /** Seconds since the last tug. */ tugged: number }
/** What is left of a rock that came down. */
interface Chip extends Scrap { size: number }
interface Scrap { x: number; y: number; z: number; dx: number; dy: number; dz: number; age: number; turn: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), flights = new Map<number, Flight>(), caught = new Map<number, Caught>();
  let lying: Lying[] = [], scraps: Scrap[] = [], chips: Chip[] = [];
  const open = new Batch(netShape()), drape = new Batch(drapeShape()), bits = new Batch(part(put(new THREE.CapsuleGeometry(0.024, 0.2, 3, 6)), 0xf7e3b5));
  const rock = new Batch(rockShape());
  group.add(open.group, drape.group, bits.group, rock.group);
  const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, ...ON_GROUND });
  const disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), ring = new THREE.RingGeometry(0.93, 1.02, 48).rotateX(-Math.PI / 2);
  const paints = [[disc, flat(corals[2], 0.3)], [disc, flat(corals[2], 0.45)], [ring, flat(golds[3], 0.95)]] as const;
  const mark = (x: number, z: number, wide: number, rock: boolean): THREE.Mesh[] => {
    if (LAND.on) { const m = landMark(rock ? 'rock' : 'net', x, z, wide); group.add(m); return [m]; }
    return paints.map(([shape, paint], i) => { const m = new THREE.Mesh(shape, paint); m.renderOrder = i - 3; m.position.set(x, 0.05, z); m.scale.setScalar(0.001); group.add(m); return m; });
  };
  const lift = (id: number) => { for (const m of flights.get(id)?.marks ?? []) { group.remove(m); if (isLand(m)) m.material.dispose(); } flights.delete(id); };
  const matrix = (x: number, y: number, z: number, [rx, ry, rz]: [number, number, number], wide: number, tall = wide) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(wide, tall, wide));
  const placeOf = (id: number) => game.people.get(id)?.shown ?? null;
  /** Pieces of cord fly off around someone. */
  const tear = (who: number, many: number) => {
    const at = placeOf(who);
    if (at) for (let i = 0; i < many; i++) { const a = (i / many) * Math.PI * 2 + Math.random(), v = 1.6 + Math.random() * 2; scraps.push({ x: at.x + Math.sin(a) * 0.4, y: 0.4 + Math.random() * 0.8, z: at.z + Math.cos(a) * 0.4, dx: Math.sin(a) * v, dy: 2 + Math.random() * 2, dz: Math.cos(a) * v, age: 0, turn: Math.random() * 6 }); }
  };
  return {
    group,
    welcome() { for (const id of [...flights.keys()]) lift(id); caught.clear(); lying = []; scraps = []; chips = []; },
    news(news) {
      const m = news as NetNews;
      if (m.t === 'cast') flights.set(m.id, { throw: new Throw(game, m.by, { x: m.x, y: m.rock ? ROCK_FROM : FROM, z: m.z }, m.to, m.flies / 1000), wide: m.wide, marks: mark(...m.to, m.wide, !!m.rock), rock: !!m.rock });
      else if (m.t === 'down') { lift(m.id); if (m.rock) for (let i = 0; i < 7; i++) { const a = i * 0.9 + Math.random(), v = 1.5 + Math.random() * 1.8; chips.push({ x: m.x, y: 0.15, z: m.z, dx: Math.sin(a) * v, dy: 2 + Math.random() * 1.6, dz: Math.cos(a) * v, age: 0, turn: a, size: 0.2 + 0.25 * Math.random() }); } }
      else if (m.t === 'lies') lying.push({ id: m.id, x: m.x, z: m.z, wide: m.wide, gone: -1 });
      else if (m.t === 'gone') { for (const l of lying) if (l.id === m.id) l.gone = 0; }
      else if (m.t === 'held') {
        const was = caught.get(m.who);
        if (was) { was.left = m.left; if (m.hit) { tear(m.who, 4); was.tugged = 0; } } else caught.set(m.who, { left: m.left, of: m.of, age: 0, tugged: 9 });
      } else { tear(m.who, m.torn ? SCRAPS : 5); caught.delete(m.who); }
    },
    frame(_now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000, flying: THREE.Matrix4[] = [], over: THREE.Matrix4[] = [], rocks: THREE.Matrix4[] = [];
      for (const [id, f] of flights) {
        const t = f.throw.step(seconds, group), { age, flies } = f.throw, lands = Math.min(1, age / flies);
        // The news of its landing is late or lost.
        if (age > flies * 2) { lift(id); continue; }
        if (isLand(f.marks[0])) fillMark(f.marks[0], lands, Math.min(1, age / 0.12), age);
        else f.marks.forEach((m, i) => m.scale.setScalar(f.wide * (i === 1 ? lands : Math.min(1, age / 0.12))));
        if (t === null) continue;
        const at = Math.min(1, t), { x, y, z } = f.throw.at(at, f.rock ? ROCK_CLIMBS : CLIMBS), { way } = f.throw;
        if (f.rock) rocks.push(matrix(x, y, z, [age * 17, way, 0], 1));
        else flying.push(matrix(x, y, z, [0.5 * (1 - 1.6 * at), way - age * 16, 0], 1 + (f.wide - 1) * at, 1));
      }
      lying = lying.filter(l => l.gone < 0 || (l.gone += seconds) < GOES);
      for (const l of lying) { const gone = Math.max(0, l.gone / GOES); flying.push(matrix(l.x, 0.05, l.z, [0, 0, 0], l.wide * (1 - gone) + 0.001, 0.35 * (1 - gone) + 0.001)); }
      open.place(flying);
      for (const [id, c] of caught) {
        const at = placeOf(id);
        c.age += seconds; c.tugged += seconds; c.left = Math.max(0, c.left - seconds * 1000);
        if (!at || c.age > c.of / 1000 + 2) { if (!at) continue; caught.delete(id); continue; }
        // It comes down over them, jerks with every tug, and hangs looser the sooner it falls off.
        const falls = out3(Math.min(1, c.age / 0.16)), jerk = Math.exp(-c.tugged * 9) * Math.sin(c.tugged * 42), loose = 1 - c.left / c.of;
        over.push(matrix(at.x, 0.02, at.z, [0.1 * jerk, 0.5 * loose, 0.16 * jerk + 0.12 * loose], (1.5 - 0.5 * falls) * (1 + 0.12 * loose + 0.1 * jerk), falls * (1 - 0.16 * loose - 0.12 * jerk)));
      }
      drape.place(over);
      const flies = (s: Scrap) => { s.age += seconds; s.dy -= 11 * seconds; s.x += s.dx * seconds; s.y += s.dy * seconds; s.z += s.dz * seconds; return s.y > 0 && s.age < 1; };
      scraps = scraps.filter(flies); chips = chips.filter(flies);
      rock.place([...rocks, ...chips.map(s => matrix(s.x, s.y, s.z, [s.turn + s.age * 9, s.turn, 0], s.size))]);
      bits.place(scraps.map(s => matrix(s.x, s.y, s.z, [s.turn + s.age * 9, s.turn, 0], 1)));
    },
  };
}

export const nets = { live } satisfies FeatureView;
