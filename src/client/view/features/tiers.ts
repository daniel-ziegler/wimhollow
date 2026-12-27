// What the second tier of weapons does on top of its blows: the Silver Sword's feathers of light, the two rings of the Silver Hammer, the Silver Greatsword on its way and back, the chimes and the small sun of the Silver Staff, the lightning of the Storm Staff, and the streak of a stab. See rules/features/tiers.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { clamp } from '../../../rules/numbers';
import { chargeOf, jumpsOf } from '../../../rules/features/storm-staff';
import { WEAPONS, type Weapon } from '../../../rules/features/combat';
import { bladeAt, HURL } from '../../../rules/features/hurl';
import type { TierNews } from '../../../rules/features/tier-news';
import { FEATHERS, TOLL } from '../../../rules/features/tiers';
import { fightOf } from '../../fight';
import { BossLightning } from './boss-lightning';
import type { Game, Person } from '../../game';
import { DAWN, DAWNLIGHT } from '../gear/dawnsilver';
import { frostfang } from '../gear/second-tier';
import { Batch, ON_GROUND } from '../ink';
import { onBlade } from '../people';
import { cutOf } from './combat';
import type { FeatureView, Scene } from './scene';

/** The outer and the inner color of each, by element. */
const COLOR: Record<Element, readonly [number, number]> = { fire: [0xff8722, 0xfff0a8], lightning: [0x86b5f4, 0xe4ffff], life: [0x4fc26a, 0xe6ffc8] };
const colorsOf = (element: Element | null) => (element ? COLOR[element] : DAWNLIGHT);
/** How long each takes to go at the end, in milliseconds. */
const FADES = 130, RING_FADES = 220;
/** Turned toward the camera, which never turns. */
const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'));

/** A feather that flies toward +z, one tile to each side and two long. thin: how much of its width it keeps. */
function feather(thin: number) {
  const s = new THREE.Shape(), w = 0.62 * thin;
  s.moveTo(0, 1); s.quadraticCurveTo(w * 1.3, 0.35, w, -0.3); s.lineTo(w * 0.5, -0.24); s.lineTo(w * 0.72, -0.62); s.lineTo(w * 0.26, -0.5); s.lineTo(0, -1.15 * thin ** 0.3);
  s.lineTo(-w * 0.26, -0.5); s.lineTo(-w * 0.72, -0.62); s.lineTo(-w * 0.5, -0.24); s.lineTo(-w, -0.3); s.quadraticCurveTo(-w * 1.3, 0.35, 0, 1);
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).scale(1, 1, -1);
}
interface Wave { x: number; z: number; /** Null for a ring. */ dir: number | null; far: number; wide: number; soft: number; at: number; ends: number; group: THREE.Group; paints: THREE.MeshBasicMaterial[] }

const HIGH = 1.75, SUN_SIZE = 0.4, RAYS = 10, MOTES = 24, GROWS = 260, GOES = 320, RIPPLE = 420;
interface Sunrise { news: Extract<TierNews, { t: 'sunrise' }>; at: number; group: THREE.Group; sun: THREE.Group; rays: THREE.Group; motes: THREE.InstancedMesh; ripple: THREE.Mesh; paints: THREE.MeshBasicMaterial[] }
interface Flight { news: Extract<TierNews, { t: 'chime' }>; at: number; beads: THREE.Mesh[]; ring: THREE.Mesh; paints: THREE.MeshBasicMaterial[]; there: boolean }
const BEADS = 6, RINGS = 260;
interface Thrown { news: Extract<TierNews, { t: 'hurl' }>; at: number; whirl: THREE.Group; paints: THREE.MeshBasicMaterial[] }
const HURLS = HURL.out + HURL.stays + HURL.back;
/** A stab leaves a thin streak, one tile long here. */
function streakShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.5); s.lineTo(0.5, 0.12); s.lineTo(0.18, -0.5); s.lineTo(-0.18, -0.5); s.lineTo(-0.5, 0.12);
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).scale(1, 1, -1);
}
const STREAK = 150;

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), feathers = [feather(1), feather(0.5)], rings = [new THREE.RingGeometry(0.8, 1, 56).rotateX(-Math.PI / 2), new THREE.RingGeometry(0.9, 0.97, 56).rotateX(-Math.PI / 2)];
  let waves: Wave[] = [], suns: Sunrise[] = [], flights: Flight[] = [], thrown: Thrown[] = [];
  const ball = new THREE.SphereGeometry(1, 16, 12), mote = new THREE.SphereGeometry(0.035, 6, 5), ray = new THREE.ConeGeometry(0.13, 0.42, 4), disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), hem = new THREE.RingGeometry(0.955, 1, 64).rotateX(-Math.PI / 2), wave = new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2);
  const halfWhirls = [0, 1].map(i => new THREE.RingGeometry(i ? 0.86 : 0.72, i ? 0.97 : 1.04, 40, 1, 0, 2.3).rotateX(-Math.PI / 2));
  // Lying flat, and turning around its middle.
  const blade = new Batch(frostfang().solid!.translate(0, -1.05, 0).rotateY(Math.PI / 2).rotateX(Math.PI / 2)); group.add(blade.group);
  const flat = (color: number, opacity: number, more: object = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, ...more });
  const drop = (own: THREE.Object3D, paints: readonly THREE.Material[]) => { group.remove(own); for (const paint of paints) paint.dispose(); };
  const endSun = (s: Sunrise) => { s.motes.dispose(); drop(s.group, s.paints); };
  const endFlight = (f: Flight) => { for (const m of [...f.beads, f.ring]) group.remove(m); for (const paint of f.paints) paint.dispose(); };
  const endThrown = (t: Thrown) => { const person = game.people.get(t.news.by); if (person) person.empty = false; drop(t.whirl, t.paints); };

  const send = (shape: 'feather' | 'ring', element: Element | null, more: Omit<Wave, 'group' | 'paints'>) => {
    const own = new THREE.Group(), paints = colorsOf(element).map((color, i) => { const paint = flat(color, 1), mesh = new THREE.Mesh((shape === 'feather' ? feathers : rings)[i], paint); mesh.renderOrder = 3 + i; mesh.position.y = i * 0.02; own.add(mesh); return paint; });
    group.add(own); waves.push({ ...more, group: own, paints });
  };
  const rise = (news: Sunrise['news'], now: number) => {
    const own = new THREE.Group(), [warm, pale] = news.element ? COLOR[news.element] : [0xffb45c, 0xfff3c4], sun = new THREE.Group(), rays = new THREE.Group();
    const paints = [flat(warm, 0.16, ON_GROUND), flat(warm, 0.8, ON_GROUND), flat(warm, 0, ON_GROUND), flat(pale, 0.8), flat(warm, 1), flat(pale, 1), flat(warm, 1)];
    const pool = new THREE.Mesh(disc, paints[0]), ring = new THREE.Mesh(hem, paints[1]), ripple = new THREE.Mesh(wave, paints[2]), motes = new THREE.InstancedMesh(mote, paints[3], MOTES);
    [pool, ring, ripple].forEach((m, i) => { m.position.y = 0.04 + i * 0.01; m.renderOrder = 3 + i; }); pool.scale.set(news.wide, 1, news.wide); ring.scale.copy(pool.scale); motes.frustumCulled = false;
    const outside = new THREE.Mesh(ball, paints[4]), inside = new THREE.Mesh(ball, paints[5]); outside.scale.setScalar(SUN_SIZE); inside.scale.setScalar(SUN_SIZE * 0.78); inside.position.set(0, 0, SUN_SIZE); inside.renderOrder = 6; outside.renderOrder = 5;
    for (let i = 0; i < RAYS; i++) { const a = i / RAYS * Math.PI * 2, m = new THREE.Mesh(ray, paints[6]); m.position.set(Math.sin(a) * SUN_SIZE * 1.75, Math.cos(a) * SUN_SIZE * 1.75, 0); m.rotation.z = -a; m.scale.setScalar(i % 2 ? 0.7 : 1); m.renderOrder = 5; rays.add(m); }
    // On the far rim of its light, so that it comes up behind whoever stands there.
    sun.position.set(-Math.sin(0.733) * news.wide * 0.85, 0, -Math.cos(0.733) * news.wide * 0.85);
    sun.quaternion.copy(FACING); sun.add(outside, inside, rays);
    own.position.set(news.x, 0, news.z); own.add(sun, pool, ring, ripple, motes); group.add(own);
    suns.push({ news, at: now, group: own, sun, rays, motes, ripple, paints });
    // Whoever holds the staff turns to where it comes up.
    const me = game.position; if (news.by === game.you && Math.hypot(news.x - me.x, news.z - me.z) > 0.3) fight.looks.set(news.by, Math.atan2(news.x - me.x, news.z - me.z));
  };
  // The Storm Staff's lightning is always lightning, whatever its pendant is.
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), storm = new BossLightning(() => calm.matches); group.add(storm.group);
  let was = performance.now(); const crackled = new Map<number, number>();
  const levels = new Map<number, { since: number; level: number }>(), spot = new THREE.Vector3();
  const ahead = (far: number, y: number) => (who: number, dir: number, x: number, z: number) => () => { const at = game.people.get(who)?.shown ?? { x, z }; return { x: at.x + Math.sin(dir) * far, y, z: at.z + Math.cos(dir) * far }; };
  /** Where the back end of someone's Storm Staff is while it points ahead, and where small bolts leap from it. */
  const backOfStaff = (who: number, dir: number, x: number, z: number) => { const guess = ahead(1.15, 0.6)(who, dir, x, z); return () => { const person = game.people.get(who); if (person?.holds !== 'storm_staff' || !person.pose) return guess(); const { x, y, z } = onBlade(person.shown, person.pose, -0.95, spot); return { x, y, z }; }; }, besideStaff = ahead(0.75, 0.8);
  /** A spark at an end of someone's staff: 1 for the crystal, and -1 for the back end. */
  const sparkAt = ({ shown, pose }: Person, end: 1 | -1, wide: number, size: number) => {
    const { x, y, z } = onBlade(shown, pose!, end * (end > 0 ? 0.62 : 0.95), spot), a = Math.random() * 6.28, up = (Math.random() - 0.35) * wide;
    storm.spark(() => ({ x, y, z }), () => ({ x: x + Math.sin(a) * wide, y: Math.max(0.05, y + up), z: z + Math.cos(a) * wide }), size, 110, 0.3);
  };
  const place = new THREE.Matrix4(), streaks = new Map<number, { mesh: THREE.Mesh; paint: THREE.MeshBasicMaterial }>(), streak = streakShape();
  const stabbing = () => new THREE.MeshBasicMaterial({ color: DAWN.edge, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const end = (w: Wave) => drop(w.group, w.paints);
  return {
    group, first: () => [new THREE.Mesh(streak, stabbing()), new THREE.InstancedMesh(mote, flat(0xffffff, 1), 1)],
    welcome() { storm.clear(); waves.forEach(end); waves = []; suns.forEach(endSun); suns = []; flights.forEach(endFlight); flights = []; thrown.forEach(endThrown); thrown = []; for (const s of streaks.values()) { group.remove(s.mesh); s.paint.dispose(); } streaks.clear(); },
    news(data) {
      const news = data as unknown as TierNews, now = performance.now(), { by, x, z } = news;
      switch (news.t) {
        case 'sunrise': rise(news, now); break;
        case 'tip': fight.note({ t: 'tip', by, x, z, dir: news.dir, n: 0 }); break;
        case 'feathers': {
          const { dir, far: fars, wide, element } = news;
          fars.forEach((far, i) => send('feather', element, { x, z, dir: dir + FEATHERS.fan[i]!, far, wide, soft: 1, at: now, ends: now + (far - FEATHERS.from) / FEATHERS.speed * 1000 }));
          fight.note({ t: 'feathers', by, x: x + Math.sin(dir) * FEATHERS.from, z: z + Math.cos(dir) * FEATHERS.from, dir, n: 0 }); break;
        }
        case 'toll': send('ring', news.element, { x, z, dir: null, far: news.far, wide: 0, soft: news.echo ? 0.6 : 1, at: now, ends: now + news.far / TOLL.speed * 1000 }); fight.note({ t: news.echo ? 'echo' : 'toll', by, x, z, dir: 0, n: 0 }); break;
        case 'bolt': {
          const { path, hits, power, leaps } = news, [first] = path, dir = Math.atan2(first![0] - x, first![1] - z);
          if (!leaps) fight.charging.delete(by);
          let from = leaps ? besideStaff(by, dir, x, z) : backOfStaff(by, dir, x, z);
          path.forEach(([px, pz], i) => {
            const a = from, imp = hits ? fight.nearest(px, pz, 1) : null, b = () => ({ x: imp?.x ?? px, y: hits ? 0.6 : 0.5, z: imp?.z ?? pz });
            if (leaps) storm.spark(a, b, 1.1, 170, 0.2);
            // Always one line, straight ahead. The longer it was charged, the thicker it is.
            else storm.spark(a, b, i ? 1.2 + 1.1 * power : 1.8 + 3.4 * power, (i ? 190 : 230) + 200 * power, i ? 0.12 : 0, { wild: i ? 0.8 : 0.4 / (1 + power) });
            from = b;
          });
          if (power && hits) send('ring', 'lightning', { x: first![0], z: first![1], dir: null, far: 0.7 + 0.9 * power, wide: 0, soft: 0.9, at: now, ends: now + 170 });
          fight.note({ t: leaps ? 'leap' : power ? 'blast' : 'bolt', by, x: first![0], z: first![1], dir, n: power ? Math.round(power * 10) : hits ? path.length : 0 }); break;
        }
        case 'charge': if (by !== game.you) { if (news.on) fight.charging.set(by, now); else fight.charging.delete(by); } break;
        case 'hurl': {
          const paints = colorsOf(news.element).map(color => flat(color, 0.8)), whirl = new THREE.Group();
          // Two bright halves run around with it.
          for (const half of [0, 1]) paints.forEach((paint, i) => { const m = new THREE.Mesh(halfWhirls[i], paint); m.rotation.y = half * Math.PI; m.position.y = i * 0.02; m.renderOrder = 3 + i; whirl.add(m); });
          group.add(whirl); thrown.push({ news, at: now, whirl, paints }); fight.note({ t: 'hurl', by, x, z, dir: news.dir, n: 0 }); break;
        }
        case 'chime': {
          const [warm, pale] = news.element ? COLOR[news.element] : news.foe ? DAWNLIGHT : [0xffb45c, 0xfff3c4], paints = [flat(pale, 1), flat(warm, 0.7), flat(warm, 0, ON_GROUND)];
          const beads = Array.from({ length: BEADS }, (_, i) => { const m = new THREE.Mesh(ball, paints[i ? 1 : 0]); m.renderOrder = i ? 4 : 5; group.add(m); return m; }), ring = new THREE.Mesh(wave, paints[2]);
          ring.position.set(news.to[0], 0.06, news.to[1]); ring.visible = false; group.add(ring);
          flights.push({ news, at: now, beads, ring, paints, there: false }); fight.note({ t: 'chime', by, x, z, dir: 0, n: 0 });
        }
      }
    },
    frame(now) {
      // Sparks fly off both ends of the Storm Staff while it whirls.
      for (const [who, s] of fight.swings) {
        const ms = (now - s.at) * s.quick, person = game.people.get(who);
        if (s.weapon !== 'storm_staff' || (s.move !== 2 && s.move !== 3) || !person?.pose || now < (crackled.get(who) ?? 0)) continue;
        const { from, for: goes } = cutOf('storm_staff', s.move); if (ms < from || ms > from + goes) continue;
        crackled.set(who, now + 45); sparkAt(person, Math.random() < 0.5 ? 1 : -1, 0.65, 1.1);
      }
      // They gather in its crystal while it is charged, more and more, and for each enemy more that it will jump on to it ticks once.
      for (const [who, since] of fight.charging) {
        const person = game.people.get(who), much = chargeOf(now - since); if (!person) { fight.charging.delete(who); continue; }
        if (person.holds !== 'storm_staff' || !person.pose) continue;
        const level = jumpsOf(much), had = levels.get(who); if (had?.since !== since) levels.set(who, { since, level: 0 }); else if (level > had.level) { had.level = level; fight.note({ t: 'charged', by: who, x: person.shown.x, z: person.shown.z, dir: 0, n: level }); }
        if (now < (crackled.get(who) ?? 0)) continue;
        crackled.set(who, now + 95 - 55 * much); sparkAt(person, 1, 0.25 + 0.4 * much, 0.6 + 0.7 * much);
        // Once it is full, it wants to get out at the other end.
        if (much > 0.5 && Math.random() < much * 0.6) sparkAt(person, -1, 0.2 + 0.15 * much, 0.5 + 0.4 * much);
      }
      storm.frame(Math.min(100, now - was)); was = now;
      waves = waves.filter(w => { const done = now > w.ends + (w.dir === null ? RING_FADES : FADES); if (done) end(w); return !done; });
      for (const { x, z, dir, far, wide, soft, at, ends, group: own, paints } of waves) {
        const q = clamp((now - at) / Math.max(1, ends - at));
        if (dir !== null) {
          const on = FEATHERS.from + (far - FEATHERS.from) * q, left = 1 - clamp((now - ends) / FADES), size = wide * (0.7 + 0.3 * clamp(q * 4)) * (0.6 + 0.4 * left);
          own.position.set(x + Math.sin(dir) * on, 0.5, z + Math.cos(dir) * on); own.rotation.y = dir; own.scale.set(size * 1.35, 1, size * 1.7);
          for (const paint of paints) paint.opacity = 0.95 * left;
        } else {
          // It starts fast and slows down, and never lags behind what it hits.
          const left = 1 - clamp((now - at - (ends - at) * 0.55) / ((ends - at) * 0.45 + RING_FADES)), size = Math.max(0.01, far * (1 - (1 - q) ** 1.6));
          own.position.set(x, 0.12, z); own.scale.set(size, 1, size);
          for (const paint of paints) paint.opacity = 0.85 * left * soft;
        }
      }
      suns = suns.filter(s => { const done = now > s.at + s.news.ms + GOES; if (done) endSun(s); return !done; });
      for (const { news, at, sun, rays, motes, ripple, paints } of suns) {
        const age = now - at, here = clamp(age / GROWS), left = 1 - clamp((age - news.ms) / GOES), up = clamp(age / news.ms);
        // It comes up out of the ground, and its rays jump with each pulse.
        const last = news.pulses.filter(p => p <= age).pop(), since = last === undefined ? 1 : clamp((age - last) / RIPPLE), beat = Math.sin(Math.PI * since) * (1 - since);
        sun.position.y = 0.15 + (HIGH - 0.15) * (1 - (1 - up) ** 2.2); sun.scale.setScalar(news.wide / 1.8 * (0.35 + 0.65 * here) * (1 + 0.3 * beat) * (0.7 + 0.3 * left)); rays.rotation.z = age / 1500; rays.scale.setScalar(1 + 0.25 * beat);
        paints[0]!.opacity = 0.2 * here * left; paints[1]!.opacity = 0.75 * here * left; paints[2]!.opacity = 0.7 * (1 - since) * left; paints[3]!.opacity = 0.85 * here * left;
        for (const i of [4, 5, 6]) paints[i]!.opacity = here * left;
        ripple.scale.set(news.wide * (0.25 + 0.75 * since), 1, news.wide * (0.25 + 0.75 * since));
        for (let i = 0; i < MOTES; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / MOTES) * news.wide * 0.9, q = (age / 1100 + i * 0.618) % 1, size = Math.sin(Math.PI * q); motes.setMatrixAt(i, place.makeScale(size, size, size).setPosition(Math.sin(a) * r, 0.1 + 1.1 * q, Math.cos(a) * r)); }
        motes.instanceMatrix.needsUpdate = true;
      }
      flights = flights.filter(f => { const done = now > f.at + f.news.ms + RINGS; if (done) endFlight(f); return !done; });
      for (const f of flights) {
        const { news: { x, z, to, ms, by }, at, beads, ring, paints } = f, q = (now - at) / ms, high = 0.25 + Math.hypot(to[0] - x, to[1] - z) * 0.12;
        beads.forEach((m, i) => { const p = q - i * 0.075; m.visible = p > 0 && p < 1; m.position.set(x + (to[0] - x) * p, 0.7 + high * Math.sin(Math.PI * clamp(p)), z + (to[1] - z) * p); m.scale.setScalar(0.15 * (1 - i * 0.14)); });
        if (q < 1) continue;
        if (!f.there) { f.there = true; fight.note({ t: 'chimed', by, x: to[0], z: to[1], dir: 0, n: 0 }); }
        const p = clamp((now - at - ms) / RINGS), size = 0.25 + 0.6 * p; ring.visible = true; ring.scale.set(size, 1, size); paints[2]!.opacity = 0.9 * (1 - p);
      }
      thrown = thrown.filter(t => { const done = now > t.at + HURLS; if (done) { endThrown(t); const at = game.people.get(t.news.by)?.shown; if (at) fight.note({ t: 'caught', by: t.news.by, x: at.x, z: at.z, dir: at.facing, n: 0 }); } return !done; });
      blade.place(thrown.map(({ news, at, whirl, paints }) => {
        const person = game.people.get(news.by), ms = now - at, spot = bladeAt(news, person?.shown ?? news, ms), size = news.wide / HURL.wide;
        if (person) person.empty = true;
        whirl.position.set(spot.x, 0.6, spot.z); whirl.rotation.y = ms / 46; whirl.scale.set(news.wide * 1.08, 1, news.wide * 1.08);
        const left = clamp(ms / 80) * clamp((HURLS - ms) / 90); for (const paint of paints) paint.opacity = 0.8 * left;
        return new THREE.Matrix4().makeRotationY(ms / 46 + 0.35).scale(new THREE.Vector3(size, size, size)).setPosition(spot.x, 0.62, spot.z);
      }));
      for (const [who, s] of fight.swings) {
        const stabs = s.weapon === 'edelweiss_spear' || s.weapon === 'moonsliver';
        if (!stabs && !streaks.has(who)) continue;
        const own: Weapon = WEAPONS[s.weapon], move = own.moves[s.move], at = who === game.you ? game.position : game.people.get(who)?.shown;
        // Cuts have a trail of their own instead.
        const age = stabs && move && (move.line ?? own.line) ? now - s.at - move.contact / s.quick + 45 : -1, q = age / STREAK, seen = stabs && at !== undefined && q > 0 && q < 1;
        let line = streaks.get(who);
        if (!line) {
          if (!seen) continue;
          const paint = stabbing(); line = { paint, mesh: new THREE.Mesh(streak, paint) }; line.mesh.renderOrder = 4; group.add(line.mesh); streaks.set(who, line);
        }
        line.mesh.visible = seen;
        if (!seen || !move) continue;
        const reach = (move.reach ?? own.reach) + 0.1, from = 0.7 + (reach - 1.5) * clamp(q * 1.6) * 0.8, to = Math.min(reach, 1.3 + (reach - 1.3) * clamp(q * 3.5)), long = Math.max(0.05, to - from);
        // Along the shaft, which is in the right hand.
        line.mesh.position.set(at.x + Math.sin(s.dir) * (from + to) / 2 - Math.cos(s.dir) * 0.2, 0.55, at.z + Math.cos(s.dir) * (from + to) / 2 + Math.sin(s.dir) * 0.2); line.mesh.rotation.y = s.dir;
        line.mesh.scale.set((s.move === own.moves.length - 1 ? 0.55 : s.weapon === 'moonsliver' ? 0.38 : move.steps ? 0.3 + (s.move - 3) * 0.12 : 0.26) * (1 - q * 0.7), 1, long); line.paint.opacity = 0.9 * (1 - q) ** 0.7;
      }
      for (const [who, s] of streaks) if (!fight.swings.has(who)) { group.remove(s.mesh); s.paint.dispose(); streaks.delete(who); }
    },
  };
}
export const tiers = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
