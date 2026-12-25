// The Wartlock's fight: where its claw will land, its fireballs, and what flies around when something is hit.
import * as THREE from 'three';
import { actName, TOAD, type ToadNews } from '../../../rules/features/toad';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Fire } from '../fire';
import { Batch, SOLID } from '../ink';
import { COLORS } from '../palette';
import { FlatBall, shed, slivers as pieces, Sparks } from './fireball-looks';
import type { FeatureView, Scene } from './scene';
import { PLOPS, shard } from './toad-fall';
import { ember, ToadFigure } from './toad-figure';

const { corals, golds, stones, woods } = COLORS;
interface Bit { x: number; y: number; z: number; dx: number; dy: number; dz: number; age: number; life: number; size: number; kind: 'ember' | 'dust' | 'shard' }
interface Ball { x: number; y: number; z: number; way: number; age: number; marks: THREE.Mesh[]; flat: FlatBall }
/** Burning ground, with the black patch under it. */
interface Burn { x: number; z: number; age: number; lasts: number; radius: number; marks: THREE.Mesh[] }
/** How much bigger its fireballs are than the ones that people throw, and those of the rain. */
const BIG = 2.7, SMALL = 1.5, STAFF = 0.72;
/** The ring that a smash sends out along the ground. */
interface Shock { x: number; z: number; radius: number; marks: THREE.Mesh[] }
interface Drop { x: number; y: number; z: number; from: { x: number; y: number; z: number }; to: [number, number]; age: number; marks: THREE.Mesh[]; flat: FlatBall }
/** One thin spark. `a` is where it flies on the screen, from straight up. One that isn't `fast` is a ray of the flash. */
interface Spark { at: THREE.Vector3; a: number; fast: number; falls: number; age: number; life: number; wide: number; colors: readonly THREE.Color[] }
/** How high it flies. */
const FLIES = 0.8;
/** The legs, in the order they come down. */
const ORDER = PLOPS.map((_, i) => i).sort((a, b) => PLOPS[a]! - PLOPS[b]!);
/** Which way it looks as it goes down: at you. */
const FALLS = 0.75;
/** Further away than this it can't be on the screen, in tiles. */
const SEEN = 40;

/** How far its body reaches from its middle, down where the plants are. */
const WIDE = 1.45;

function live(game: Game): Scene {
  const group = new THREE.Group();
  let toad: ToadFigure | null = null, news: Extract<ToadNews, { t: 'toad' }> | null = null, heard = 0, at = { x: 0, z: 0, facing: 0 };
  const fire = new Fire(), splinters = new Sparks(), parts = pieces().map(shape => new Batch(shape, true)), burns = new Map<number, Burn>(), balls = new Map<number, Ball>(), drops: Drop[] = [], shocks: Shock[] = [], bits: Bit[] = [], waves: { mesh: THREE.Mesh; age: number; size: number }[] = [];
  const staffAt = new THREE.Vector3();
  group.add(fire.mesh, ...parts.map(p => p.group));
  let splintering = false;
  const throwOne = (x: number, y: number, z: number, way: number, size: number) => { const flat = new FlatBall(way, size); flat.show(x, y, z, 0); group.add(flat.mesh); return flat; };
  const douse = (flat: FlatBall | undefined) => { if (flat) { group.remove(flat.mesh); flat.dispose(); } };
  let embers: Batch | null = null, dust: Batch | null = null, shards: Batch | null = null;
  /** Whether it has hit the ground yet, once it is beaten. */
  let landed = false, plopped = 0;
  /** Seconds since the thump, and how far it moves the picture. */
  let thump = 9;
  const nudge = { x: 0, z: 0 };

  // Drawn over the plants, but not over people, the toad or anything else solid.
  const ground = { depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: SOLID, stencilFuncMask: SOLID, stencilWriteMask: 0, stencilFunc: THREE.NotEqualStencilFunc } as const;
  const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, ...ground });
  const under = (shape: THREE.BufferGeometry, paint: THREE.Material, order: number) => { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; m.visible = false; group.add(m); return m; };
  const wedge = (from: number, to: number) => new THREE.RingGeometry(from, to, 40, 1, Math.PI / 2 - TOAD.slash.arc, TOAD.slash.arc * 2).rotateX(Math.PI / 2);
  const both = (paint: THREE.MeshBasicMaterial) => { paint.side = THREE.DoubleSide; return paint; };
  const spot = under(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), flat(corals[2], 0.28), -3), full = under(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), flat(corals[2], 0.4), -2), edge = under(new THREE.RingGeometry(0.955, 1.02, 56).rotateX(-Math.PI / 2), flat(golds[3], 0.95), -1);
  /** How far the shockwave will go: a paler circle around the first one. */
  const outer = under(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2), flat(corals[3], 0.16), -5), outerEdge = under(new THREE.RingGeometry(0.98, 1.005, 64).rotateX(-Math.PI / 2), flat(golds[3], 0.6), -4);
  const sweep = under(wedge(0.1, 1), both(flat(corals[2], 0.28)), -3), sweepFull = under(wedge(0.1, 1), both(flat(corals[2], 0.4)), -2), sweepEdge = under(wedge(0.965, 1.01), both(flat(golds[3], 0.95)), -1);
  const slashShape = wedge(0.45, 1), ringShape = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);

  // Where a fireball will come down, and what it leaves. The edge is ragged like a scorch mark, but keeps to the size that burns.
  const disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), rim = new THREE.RingGeometry(0.94, 1.02, 56).rotateX(-Math.PI / 2), scorch = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  { const p = scorch.getAttribute('position'); for (let i = 1; i < p.count; i++) { const a = ((i - 1) / 40) * 6.283, k = 1.04 + 0.05 * Math.sin(a * 5) + 0.04 * Math.sin(a * 9 + 1); p.setXYZ(i, p.getX(i) * k, 0, p.getZ(i) * k); } }
  const front = new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), trail = new THREE.RingGeometry(0.76, 0.94, 64).rotateX(-Math.PI / 2);
  const lay = (x: number, z: number, shapes: readonly [THREE.BufferGeometry, number, number, number][]) => shapes.map(([shape, color, opacity, size], i) => {
    const m = under(shape, flat(color, opacity), i - 6); m.userData.opacity = opacity; m.position.set(x, 0.05, z); m.scale.setScalar(size); m.visible = true; return m;
  });
  const lift = (marks: THREE.Mesh[]) => { for (const m of marks) { group.remove(m); (m.material as THREE.Material).dispose(); } };
  const dropBall = (id: number) => { lift(balls.get(id)?.marks ?? []); douse(balls.get(id)?.flat); balls.delete(id); };
  const dropRain = () => { for (const d of drops) { lift(d.marks); douse(d.flat); } drops.length = 0; };
  /** The small fires of the rain, which count down so that they never share a number with a big one. */
  let small = 0;
  const light = (id: number, x: number, z: number, age: number, r: number = TOAD.burn.radius, lasts: number = TOAD.burn.lasts) => {
    burns.set(id, { x, z, age, lasts, radius: r, marks: lay(x, z, [[scorch, woods[0], 0.75, r], [scorch, corals[0], 0.7, r * 0.78], [rim, corals[3], 0.9, r]]) });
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
  // Sparks off a blow: thin slivers that shoot away from it, slow down and fall. They face the camera, which never turns.
  const sliver = new THREE.BufferGeometry(); sliver.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, 0.5, 0.18, 0, 0, -0.5, 0, -0.5, 0.18, 0], 3)); sliver.setIndex([0, 3, 1, 3, 2, 1]);
  const sparks: Spark[] = [], MOST = 220, slivers = new THREE.InstancedMesh(sliver, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true }), MOST);
  slivers.renderOrder = 5; slivers.frustumCulled = false; slivers.count = 0; group.add(slivers);
  const facing = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')), right = new THREE.Vector3(1, 0, 0).applyQuaternion(facing), up = new THREE.Vector3(0, 1, 0).applyQuaternion(facing);
  const HOT = [golds[3], golds[2], golds[1], corals[2]].map(c => new THREE.Color(c)), PALE = [0xffffff, stones[4], stones[3], stones[3]].map(c => new THREE.Color(c)), LINE = new THREE.Color(0x1c2340);
  /** Most of them fly off to the side that the blow came from, `way`. */
  const sparkle = (x: number, y: number, z: number, way: number, count: number, size: number, colors: readonly THREE.Color[]) => {
    const to = new THREE.Vector3(Math.sin(way), 0, Math.cos(way)), side = Math.atan2(to.dot(right), to.dot(up) + 0.35);
    for (let i = 0; i < count && sparks.length < MOST / 2; i++) {
      const spread = i % 4 === 0 ? 3.14 : 1.15, a = side + (Math.random() * 2 - 1) * spread, fast = (4 + Math.random() * 11) * size, off = (0.12 + Math.random() * 0.4) * size;
      sparks.push({ at: new THREE.Vector3(x, y, z).addScaledVector(right, Math.sin(a) * off).addScaledVector(up, Math.cos(a) * off), a, fast, falls: 0, age: 0, life: 0.18 + Math.random() * 0.3, wide: (0.035 + Math.random() * 0.05) * size, colors });
    }
    // A few short rays that stay where they are, for the flash itself.
    for (let i = 0, turn = Math.random() * 6; i < 5 && sparks.length < MOST / 2; i++) sparks.push({ at: new THREE.Vector3(x, y, z), a: turn + i * 1.257 + Math.random() * 0.5, fast: 0, falls: 0, age: 0, life: 0.07 + Math.random() * 0.05, wide: (0.06 + Math.random() * 0.04) * size, colors });
  };
  /** Which way the last blow pushed it, and how far. It only looks so: by the rules it stands its ground. */
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let shove = { x: 0, z: 0, size: 0 };
  const fight = fightOf(game), blows: { m: Extract<ToadNews, { t: 'hit' }>; at: number }[] = [];
  const blow = (m: Extract<ToadNews, { t: 'hit' }>) => {
    const heavy = m.big || fight.isHeavy(m.by), who = game.people.get(m.by)?.shown ?? { x: m.x + Math.sin(at.facing), z: m.z + Math.cos(at.facing) }, way = Math.atan2(who.x - m.x, who.z - m.z), x = m.x + Math.sin(way) * 1.45, z = m.z + Math.cos(way) * 1.45;
    fight.struck(m.by, x, z, way + Math.PI, m.blocked, heavy);
    // A blow that its armor stops only knocks off a few pale chips, and it doesn't flinch.
    if (m.blocked) { burst('dust', x, 0.95, z, 5, 2.2, 0.8); if (!m.far) sparkle(x, 1.05, z, way, 7, 0.6, PALE); return; }
    // Only your own blows light it up fully, or it would be white all the time with several people around it.
    toad?.hurt(heavy ? 1.6 : 1, calm.matches ? 0.2 : m.by === game.you ? 1 : 0.25); shove = { x: -Math.sin(way), z: -Math.cos(way), size: heavy ? 0.5 : 0.32 };
    burst('ember', x, 1.1, z, heavy ? 12 : 6, 3.6, 1.1); burst('dust', x, 0.8, z, heavy ? 10 : 5, 3, 1.1);
    const mine = m.by === game.you;
    // A fireball brings its own sparks.
    if (!m.far) sparkle(x, 1.1, z, way, (heavy ? 34 : 20) * (mine ? 1 : 0.4), (heavy ? 1.35 : 1) * (mine ? 1 : 0.75), HOT);
  };
  /** What it mumbles in its shell, written in the air above it. */
  const words = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false }));
  words.visible = false; words.renderOrder = 6; words.rotation.set(-0.7, 0.733, 0, 'YXZ'); group.add(words);
  const write = (text: string) => {
    const c = document.createElement('canvas'), pen = c.getContext('2d')!; c.width = 512; c.height = 128;
    pen.font = '800 76px Nunito, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
    pen.lineWidth = 18; pen.strokeStyle = '#1c2340'; pen.strokeText(text, 256, 64); pen.fillStyle = '#fff8e4'; pen.fillText(text, 256, 64);
    const paint = words.material as THREE.MeshBasicMaterial; paint.map?.dispose(); paint.map = new THREE.CanvasTexture(c); paint.map.colorSpace = THREE.SRGBColorSpace; paint.needsUpdate = true;
  };
  const MUMBLES = ['Grrmbl…', 'Hrrmpf!', 'Mrrrgh…'];
  /** The last of its acts that was shown, and whether it has burst out of its shell. */
  let shown = '', mumbled = 0, burstOut = false;
  const leave = () => { nudge.x = nudge.z = 0; thump = 9; if (toad) group.remove(toad.group); toad = null; news = null; fight.boss = null; shown = ''; words.visible = false; blows.length = 0; };
  const place = (batch: Batch, list: THREE.Matrix4[]) => { if (!batch.group.parent) group.add(batch.group); batch.place(list); };
  const matrix = (x: number, y: number, z: number, way: number, size: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), way), new THREE.Vector3().setScalar(size));

  return {
    group, nudge,
    get walkers() { return toad?.group.visible ? [{ x: at.x, z: at.z, r: WIDE }] : []; },
    welcome() { leave(); for (const id of [...balls.keys()]) dropBall(id); dropRain(); for (const s of shocks) lift(s.marks); shocks.length = 0; for (const b of burns.values()) lift(b.marks); burns.clear(); },
    news(message) {
      const m = message as ToadNews;
      switch (m.t) {
        case 'toad':
          if (!toad) { toad = new ToadFigure(); group.add(toad.group); at = { x: m.x, z: m.z, facing: m.facing }; burst('dust', m.x, 0.2, m.z, 18, 2.6, 1.6); }
          news = m; heard = performance.now();
          break;
        case 'gone': if (news && actName(news.act) !== 'beaten') { burst('dust', news.x, 0.5, news.z, 26, 3, 2); burst('ember', news.x, 0.8, news.z, 14, 2.4); } leave(); break;
        case 'ball': balls.set(m.id, { x: m.x, y: FLIES + 1, z: m.z, way: m.way, age: 0, flat: throwOne(m.x, FLIES + 1, m.z, m.way, BIG), marks: lay(...m.to, [[disc, corals[2], 0.3, TOAD.fire.blast], [rim, golds[3], 0.95, TOAD.fire.blast]]) }); break;
        case 'burst': splinters.burst(m.x, 0.7, m.z, balls.get(m.id)?.way ?? 0, BIG); dropBall(m.id); light(m.id, m.x, m.z, 0); fire.wink({ x: m.x, y: 0.6, z: m.z }, 2.2); burst('dust', m.x, 0.2, m.z, 12, 3.6, 1.5);
          if (m.hit) fire.wrap(() => game.people.get(m.hit)?.shown ?? null);
          break;
        case 'burn': light(m.id, m.x, m.z, TOAD.burn.lasts - m.left); break;
        case 'drop': {
          const from = toad ? { ...toad.flameAt(staffAt) } : { x: m.x, y: 3, z: m.z }, r = TOAD.rain.radius;
          drops.push({ x: from.x, y: from.y, z: from.z, from: { x: from.x, y: from.y, z: from.z }, to: [m.x, m.z], age: 0, flat: throwOne(from.x, from.y, from.z, 0, SMALL), marks: lay(m.x, m.z, [[disc, corals[2], 0.3, r], [rim, golds[3], 0.9, r]]) });
          break;
        }
        case 'out': dropRain(); for (const id of [...balls.keys()]) dropBall(id); for (const b of burns.values()) b.age = Math.max(b.age, b.lasts - 0.4); for (const s of shocks) lift(s.marks); shocks.length = 0; break;
        case 'land':
          if (actName(m.act) === 'smash') { wave(ringShape, golds[3], m.x, 0.08, m.z, TOAD.smash.radius); burst('dust', m.x, 0.15, m.z, 22, 3.4, 1.7); shocks.push({ x: m.x, z: m.z, radius: TOAD.smash.radius, marks: lay(m.x, m.z, [[front, golds[3], 0.95, TOAD.smash.radius], [trail, corals[3], 0.5, TOAD.smash.radius]]) }); }
          else wave(slashShape, golds[3], m.x, 0.55, m.z, TOAD.slash.radius, at.facing);
          break;
        // It shows when the fist or blade gets there, which is a moment after the server decided.
        case 'hit': blows.push({ m, at: performance.now() + fight.untilContact(m.by, performance.now()) }); break;
        // Bits of its shell fly off as it cracks.
        case 'beaten': landed = false; plopped = 0; burst('shard', m.x, 1.9, m.z, 7, 1.7); break;
      }
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000;
      for (const m of [spot, full, edge, outer, outerEdge, sweep, sweepFull, sweepEdge]) m.visible = false;
      // It lives in one place, so most of the time nobody sees it.
      const seen = toad !== null && news !== null && Math.hypot(news.x - game.position.x, news.z - game.position.z) < SEEN;
      if (toad) toad.group.visible = seen;
      if (!seen) fight.boss = null;
      if (toad && news && seen) {
        const act = actName(news.act), age = news.age + Math.min(0.3, (now - heard) / 1000), share = 1 - Math.exp(-seconds * (act === 'dash' ? 22 : 12)), was = { ...at };
        at.x += (news.x - at.x) * share; at.z += (news.z - at.z) * share;
        // Beaten, it staggers round to you, so that you see its face and the cracks above it.
        const facing = act === 'beaten' ? FALLS : news.facing;
        at.facing += Math.atan2(Math.sin(facing - at.facing), Math.cos(facing - at.facing)) * (act === 'beaten' ? 1 - Math.exp(-seconds * 3) : share);
        if (act === 'beaten') {
          // The thump: dust all around it, and the picture shakes a little. Then each leg comes down with a puff of its own.
          if (!landed && age >= TOAD.falls) {
            landed = true; thump = 0; fight.dropped(at.x, at.z, 1);
            for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; burst('dust', at.x + Math.sin(a) * 1.25, 0.15, at.z + Math.cos(a) * 1.25, 3, 2.2, 1.9); }
            wave(ringShape, stones[4], at.x, 0.1, at.z, 2.7);
          }
          for (; plopped < ORDER.length && age >= TOAD.falls + PLOPS[ORDER[plopped]!]!; plopped++) {
            const leg = ORDER[plopped]!, a = at.facing + (leg < 3 ? -1 : 1) * [1.1, 1.57, 2.05][leg % 3]!, x = at.x + Math.sin(a) * 1.6, z = at.z + Math.cos(a) * 1.75;
            burst('dust', x, 0.12, z, 6, 1.2, 1.4); fight.dropped(x, z, 0.3);
          }
        }
        thump += seconds;
        const push = calm.matches || thump > 0.5 || Math.hypot(game.position.x - at.x, game.position.z - at.z) > 14 ? 0 : 0.16 * Math.exp(-thump * 9) * Math.cos(thump * 38);
        nudge.x = nudge.z = push * 0.7;
        fight.boss = act === 'beaten' ? null : { x: at.x, z: at.z, radius: TOAD.radius };
        while (blows[0] && blows[0].at <= now) blow(blows.shift()!.m);
        // The picture holds still for a moment when a blow lands, and it only trembles.
        if (!fight.frozen) shove.size *= Math.exp(-seconds * 9);
        const shake = fight.frozen ? 0.05 * Math.sin(now * 0.4) : 0;
        toad.group.position.set(at.x + shove.x * shove.size + shake, 0, at.z + shove.z * shove.size); toad.group.rotation.y = at.facing;
        if (act !== shown) {
          if (act === 'grumble') { fight.note({ t: 'grumble', x: at.x, z: at.z }); write(MUMBLES[mumbled++ % MUMBLES.length]!); burst('dust', at.x, 0.1, at.z, 10, 1.6, 1.2); }
          if (act === 'rise') burstOut = age > TOAD.rise.bursts + 0.3;
          shown = act;
        }
        if (act === 'rise') {
          if (age < TOAD.rise.bursts) { if (Math.random() < seconds * 30) burst('dust', at.x, 0.1, at.z, 2, 2, 1.3); }
          else if (!burstOut) {
            burstOut = true; fight.note({ t: 'roar', x: at.x, z: at.z });
            burst('dust', at.x, 0.2, at.z, 34, 4.6, 2.1); burst('ember', at.x, 1.4, at.z, 26, 4, 1.7);
            wave(ringShape, golds[3], at.x, 0.1, at.z, 4.6); wave(ringShape, corals[2], at.x, 0.12, at.z, 3.2);
          }
        }
        words.visible = act === 'grumble' && age < TOAD.grumble.lasts;
        if (words.visible) { const t = age / TOAD.grumble.lasts, paint = words.material as THREE.MeshBasicMaterial; words.position.set(at.x, 2.5 + t * 0.5, at.z); words.scale.setScalar(Math.min(1, 0.5 + t * 4)); paint.opacity = Math.min(1, (1 - t) * 4); }
        toad.shine(elapsed);
        if (!fight.frozen) toad.pose(act, age, act === 'walk' || act === 'dash' || act === 'double' ? Math.hypot(at.x - was.x, at.z - was.z) : 0, seconds);
        if (act === 'smash' && age < TOAD.smash.lands) {
          const { radius } = TOAD.smash, [x, z] = news.aim, grown = Math.min(1, age / 0.15) * radius;
          for (const [mesh, size] of [[spot, grown], [full, radius * Math.min(1, age / TOAD.smash.lands)], [edge, grown], [outer, grown * TOAD.shock.reach / radius], [outerEdge, grown * TOAD.shock.reach / radius]] as const) { mesh.visible = age > 0.05; mesh.position.set(x, 0.06, z); mesh.scale.setScalar(size); }
        }
        if (act === 'dash' && age > TOAD.dash.aims) { if (Math.random() < seconds * 45) burst('dust', at.x, 0.15, at.z, 2, 1.6, 1.5); }
        // How far the sweep that is coming has got, from 0 to 1. The second of two starts as soon as the first is over.
        const [one, two] = TOAD.double.lands, coming = act === 'slash' ? age / TOAD.slash.lands : act !== 'double' ? 1 : age < one ? age / one : age < one + 0.1 ? 1 : (age - one - 0.1) / (two - one - 0.1);
        if (coming < 1) {
          const { radius } = TOAD.slash, grown = Math.min(1, coming * 4) * radius;
          for (const [mesh, size] of [[sweep, grown], [sweepFull, radius * coming], [sweepEdge, grown]] as const) { mesh.visible = coming > 0.05; mesh.position.set(at.x, 0.06, at.z); mesh.rotation.y = at.facing; mesh.scale.setScalar(size); }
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
        const dir = new THREE.Vector3(ball.x - from.x, ball.y - from.y, ball.z - from.z).normalize();
        ball.flat.show(ball.x, ball.y, ball.z, ball.age, dir.lengthSq() ? dir : undefined); fire.glow(ball, 1.8); shed(fire, ball, dir, TOAD.fire.speed, seconds, BIG);
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]!, t = (d.age += seconds) / TOAD.rain.falls, was = { x: d.x, y: d.y, z: d.z };
        // Up out of the staff and down on its spot.
        d.x = d.from.x + (d.to[0] - d.from.x) * t; d.z = d.from.z + (d.to[1] - d.from.z) * t; d.y = d.from.y * (1 - t) + 0.2 * t + 7 * t * (1 - t);
        if (t < 1) {
          const dir = new THREE.Vector3(d.x - was.x, d.y - was.y, d.z - was.z), long = dir.length(); dir.normalize();
          d.flat.show(d.x, d.y, d.z, d.age, long ? dir : undefined); fire.glow(d, 0.9); shed(fire, d, dir, long / Math.max(seconds, 0.001), seconds * 0.5, SMALL);
          continue;
        }
        splinters.burst(d.to[0], 0.3, d.to[1], 0, SMALL); douse(d.flat);
        fire.wink({ x: d.to[0], y: 0.3, z: d.to[1] }, 1.4); light(--small, d.to[0], d.to[1], 0, TOAD.rain.radius * 0.8, TOAD.rain.burns);
        lift(d.marks); drops.splice(i, 1);
      }
      for (let i = shocks.length - 1; i >= 0; i--) {
        const s = shocks[i]!, { reach, speed } = TOAD.shock, gone = (s.radius += speed * seconds) - reach;
        if (gone > 0.5) { lift(s.marks); shocks.splice(i, 1); continue; }
        for (const m of s.marks) { m.scale.setScalar(Math.min(reach, s.radius)); (m.material as THREE.MeshBasicMaterial).opacity = m.userData.opacity * Math.min(1, 1 - gone / 0.5); }
        // Earth thrown up along the front.
        if (gone < 0) for (let n = Math.ceil(seconds * 130); n > 0; n--) { const a = Math.random() * 6.283; bits.push({ kind: 'dust', x: s.x + Math.sin(a) * s.radius, y: 0.1, z: s.z + Math.cos(a) * s.radius, dx: Math.sin(a) * 1.6, dy: 1.8 + Math.random() * 1.6, dz: Math.cos(a) * 1.6, age: 0, life: 0.4, size: 1.1 + Math.random() * 0.7 }); }
      }
      for (const [id, b] of burns) {
        const left = 1 - (b.age += seconds) / b.lasts;
        if (left <= 0) { lift(b.marks); burns.delete(id); continue; }
        fire.ground(b.x, b.z, b.radius, seconds, Math.min(1, left * 4));
        for (const m of b.marks) (m.material as THREE.MeshBasicMaterial).opacity = m.userData.opacity * Math.min(1, left * 6);
      }
      fire.update(seconds);
      const flown = splinters.step(seconds), some = flown.some(p => p.length > 0);
      if (some || splintering) parts.forEach((p, i) => { p.place(flown[i]!); p.group.children[1]!.visible = p.group.children[2]!.visible = false; }); // They shine, so they have no line and cast no shadow.
      splintering = some;

      const loose: Record<Bit['kind'], THREE.Matrix4[]> = { ember: [], dust: [], shard: [] };
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]!;
        b.age += seconds; b.dy -= 8 * seconds; b.x += b.dx * seconds; b.z += b.dz * seconds; b.y = Math.max(0.05, b.y + b.dy * seconds);
        if (b.age > b.life) { bits.splice(i, 1); continue; }
        loose[b.kind].push(matrix(b.x, b.y, b.z, b.age * 9, Math.max(0.01, 1 - b.age / b.life) * b.size));
      }
      if (loose.ember.length || embers) place(embers ??= new Batch(ember(), true), loose.ember);
      if (loose.dust.length || dust) place(dust ??= new Batch(dustShape(), false), loose.dust);
      if (loose.shard.length || shards) place(shards ??= new Batch(shard()), loose.shard);

      // Behind each spark a dark one that is a little bigger, as its ink line. All the dark ones come first.
      const flying = new THREE.Matrix4(), turn = new THREE.Quaternion(), middle = new THREE.Vector3(), way = new THREE.Vector3(), stretch = new THREE.Vector3(), color = new THREE.Color();
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]!; s.age += seconds;
        if (s.age > s.life) { sparks.splice(i, 1); continue; }
        s.fast *= Math.exp(-seconds * 5); s.falls += seconds * 9;
        s.at.addScaledVector(right, Math.sin(s.a) * s.fast * seconds).addScaledVector(up, (Math.cos(s.a) * s.fast - s.falls) * seconds);
      }
      sparks.forEach((s, i) => {
        const t = s.age / s.life, ray = s.fast === 0, x = Math.sin(s.a) * s.fast, y = Math.cos(s.a) * s.fast - (ray ? 0 : s.falls), a = ray ? s.a : Math.atan2(x, y);
        const long = ray ? s.wide * 6 * (0.6 + 0.4 * t) : 0.1 + Math.hypot(x, y) * 0.06, wide = s.wide * (1 - t * t);
        turn.copy(facing).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -a)); way.copy(right).multiplyScalar(Math.sin(a)).addScaledVector(up, Math.cos(a));
        middle.copy(s.at).addScaledVector(way, ray ? long * 0.7 : 0);
        slivers.setMatrixAt(i, flying.compose(middle, turn, stretch.set(wide + 0.035 * (1 - t), long + 0.06, 1))); slivers.setColorAt(i, LINE);
        slivers.setMatrixAt(i + sparks.length, flying.compose(middle, turn, stretch.set(wide, long, 1))); slivers.setColorAt(i + sparks.length, color.copy(s.colors[ray ? 0 : Math.min(3, Math.floor(t * 4))]!));
      });
      slivers.count = sparks.length * 2; slivers.instanceMatrix.needsUpdate = true; if (slivers.instanceColor) slivers.instanceColor.needsUpdate = true;

      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i]!, t = (w.age += seconds) / 0.28, paint = w.mesh.material as THREE.MeshBasicMaterial;
        w.mesh.scale.setScalar(w.size * (0.6 + 0.4 * (1 - (1 - Math.min(1, t)) ** 2))); paint.opacity = 0.9 * Math.max(0, 1 - t);
        if (t > 1) { group.remove(w.mesh); paint.dispose(); waves.splice(i, 1); }
      }
    },
  };
}
const dustShape = () => { const s = ember(), c = s.getAttribute('color'), to = new THREE.Color(stones[3]); for (let i = 0; i < c.count; i++) c.setXYZ(i, to.r, to.g, to.b); return s; };

export const toad = { live } satisfies FeatureView;
