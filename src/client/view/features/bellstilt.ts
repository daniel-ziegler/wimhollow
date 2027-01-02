// The Bellstilt's poison: the violet puffs of a cloud that spreads, the petals that fly at
// people, and the bubbles around someone who is poisoned.
import * as THREE from 'three';
import { BELLSTILT, CLOUD_RADIUS as WIDE, hitsAt, reachAt, spread, type BellstiltNews } from '../../../rules/features/bellstilt-cloud';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { petal, piece } from '../face';
import { Batch, SOLID } from '../ink';
import { bare, join, part } from '../shapes';
import { airOf } from '../wind/wind';
import { castAt, DEEP, PALE, PETAL, RIM_STEP, rimOf, shotAt, throws } from './bellstilt-figure';
import { FAN } from '../../../rules/features/kinds/bellstilt';
import { isScary } from '../../../rules/features/kinds/dread';
import { moreOf } from '../../../rules/features/kinds/more';
import { wrap } from '../../../rules/features/imps';
import { Charms, type Charm } from './charm';
import type { FeatureView, Scene } from './scene';
import { clamp, smooth } from '../../../rules/numbers';

const { speed: SPEED, flies: FLIES } = BELLSTILT.petal, TAU = Math.PI * 2, SIDES = 96;
const PUFFS = 88;
/** The share of them along the edge, and of the small ones inside. */
const RIM = 0.62, INSIDE = 0.28;
/** The poison is gone from the rules at its end, so it thins out a little before. */
const OPENS = 260, FADES = 900, SPLASH = 380;
const out3 = (t: number) => 1 - (1 - clamp(t)) ** 3;

/** What leaks out before a cloud opens, so that everyone sees that it comes and how far. Puffs slip out under the rim of the bell, `count` of them, closer and closer together and each larger than the last (`small` to `large`), and each is there for `lasts`.
 * On the ground others creep out from the middle, and the last ones get as far as the cloud does in its first moments (`BELLSTILT.cloud.small` and a bit). They have no mist and no bubbles between them, so nobody takes them for the cloud. */
const LEAKS = { starts: 0.08, count: 22, small: 0.14, large: 0.48, lasts: 620, creep: 26, every: 4 };
/** How long puffs take to shrink away once the cast is broken off, in milliseconds. */
const STOPPED = 320;
/** When the puff `i` of `count` comes, as a share of the warning: slowly at first, then faster and faster. */
const leaksAt = (i: number, count: number) => LEAKS.starts + (0.97 - LEAKS.starts) * ((i + 0.5) / count) ** 0.62;
/** One ball of the cloud. `away` is its place from the middle, as a share of how far the cloud gets that way. */
interface Puff { way: number; away: number; size: number; /** It thins out sooner or later than others, from 0 to 1. */ late: number; beat: number; turn: number }
/** What leaks out before it opens: how long that takes, and around which spot. rims: where each puff slipped out, which it then leaves behind however the bell moves. stopped: when somebody broke the cast off, after which no more come. */
interface Leaks { from: number; long: number; x: number; z: number; heard: number; reach: number[]; size: number; rims: Map<number, { x: number; y: number; z: number }>; stopped?: number }
interface Cloud { /** Its caster, or 0. */ by: number; leaks: Leaks; x: number; z: number; size: number; opens: number; ends: number; reach: number[]; puffs: Puff[]; mist: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }

/** A heap of balls with a bright top, like a little thundercloud. They are drawn as one, so only the heap gets an ink line inside and out. */
/** The wisps in a cloud that heals enemies: as green as the leaves that rise around them. */
const HEALS = 0xb4e06c;
const LILAC = [0x9a72c4, 0xb48bd8, 0xcfaeea] as const, ACID = 0xc9ec6b, VENOM = 0xa45fdc;
const puff = () => join([[0, 0.1, 0, 1, 1], [0.85, -0.2, 0.25, 0.72, 0], [-0.8, -0.18, 0.3, 0.7, 0], [0.1, -0.25, 0.85, 0.68, 0], [-0.15, -0.2, -0.8, 0.7, 0], [0.38, 0.62, 0.1, 0.62, 2], [-0.42, 0.5, 0.2, 0.5, 2]].map(([x, y, z, r, c]) => part(new THREE.IcosahedronGeometry(r!, 2), LILAC[c as 0], x!, y!, z!)));
/** A curled petal, as blue as the bell it comes from, with a drop of poison at its end. It flies along +z with its tip first. */
const dart = () => join([
  piece(petal(12, 8), PETAL, [0, 0, -0.35], [Math.PI / 2, 0, 0], [0.23, 0.7, 0.07]),
  ...[1, -1].flatMap(s => [bare(piece(petal(10, 6), DEEP, [0, s * 0.03, -0.28], [Math.PI / 2, 0, 0], [0.13, 0.54, 0.05])), bare(piece(petal(10, 6), PALE, [0, s * 0.045, -0.2], [Math.PI / 2, 0, 0], [0.05, 0.38, 0.05]))]),
  piece(new THREE.IcosahedronGeometry(1, 2), VENOM, [0, 0, -0.33], [0, 0, 0], [0.11, 0.11, 0.11]),
]);
/** How high petals fly. */
const HEIGHT = 0.7, DART = 0.86;
/** A puff comes out every so many tiles, and is gone when the petal is this far ahead. */
const PUFFED = 0.17, TRAIL = 1.7;
interface Dart { x: number; z: number; dir: number; at: number; speed: number; big: number; /** Which one of those that fly at once, from the left. */ side: number; /** How far from its path it left her rim. */ off: { x: number; y: number; z: number } }
const SLAM = 460;
const bubble = () => part(new THREE.IcosahedronGeometry(1, 2), ACID), fume = () => part(new THREE.IcosahedronGeometry(1, 2), VENOM);

/** Thin wisps that drift between the puffs, in flat color with a torn edge. They have no outline of their own. */
const MIST = {
  vertex: 'attribute float aShare; varying float vShare; varying vec2 vAt; void main() { vShare = aShare; vec4 at = modelMatrix*vec4(position, 1.); vAt = at.xz; gl_Position = projectionMatrix*viewMatrix*at; }',
  fragment: /* glsl */`uniform float uTime, uShow, uMore; uniform vec3 uDark, uPale; varying float vShare; varying vec2 vAt;
float h1(vec2 p) { p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.3); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
void main() { vec2 p = vAt*.95, bend = vec2(ns(p*1.1 + uTime*.22), ns(p*1.1 - uTime*.19 + 7.)) - .5; float n = ns(p + bend*1.7)*.65 + ns(p*2.3 - bend + uTime*.12)*.35;
  float m = n*1.15 - smoothstep(.45, 1., vShare)*.62 - smoothstep(.86, .99, vShare)*.6, a = smoothstep(.3, .34, m)*.24 + smoothstep(.5, .54, m)*(.2 + .3*uMore); a = max(a, uMore*.2*(1. - step(.97, vShare)));
  gl_FragColor = vec4(mix(uDark, uPale, smoothstep(.5, .54, m)), a*uShow*mix(.8, 1., smoothstep(.4, .8, vShare)));
  #include <colorspace_fragment>
}`,
};

/** What an Elite shoots: petals that come off her own rim while she swings her bell back, fill with light there, and are flung off it. petal: how long each is, big: how large its light is next to what it hits, long: how far that trails, bursts: how large at most what flies off where one ends, plucks: the share of the time until one has come loose, and off how far. */
const LIGHT = { petal: 0.45, big: 0.95, long: 1.5, bursts: 1.05, plucks: 0.4, off: 0.22 };
/** How long until a petal, wherever on the rim it left, is on its path and down at its own height, in seconds. */
const COMES = 0.22, PLAIN_COMES = 0.34;

function live(game: Game): Scene {
  const group = new THREE.Group(), clouds = new Map<number, Cloud>(), puffs = new Batch(puff(), true), bubbles = new Batch(bubble(), true), fumes = new Batch(fume(), true), petals = new Batch(dart(), true), darts = new Map<number, Dart>(), sick = new Map<number, number>();
  // Where one has slammed down: a ring of torn air runs out over the ground (view/wind/burst.ts), and drops of poison fly.
  let slams: { id: number; x: number; z: number; at: number; told: boolean }[] = [];
  let splashes: { x: number; z: number; at: number; size: number }[] = [];
  let shown = false;
  const charms = new Charms(), gathers = new Map<number, number>(); group.add(charms.group);

  /** The cloud's own area, with a straight side along a wall. */
  const area = () => {
    const share: number[] = [], index: number[] = [];
    for (let i = 0; i < SIDES; i++) { share.push(0, 1); const a = i * 2, b = ((i + 1) % SIDES) * 2; index.push(a, a + 1, b + 1); }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SIDES * 6), 3)); shape.setAttribute('aShare', new THREE.Float32BufferAttribute(share, 1)); shape.setIndex(index);
    return shape;
  };
  /** Fits it to a cloud that has got `out` far. Walls still hold it back. */
  const fit = (mesh: THREE.Mesh, reach: number[], out: number) => {
    const at = mesh.geometry.getAttribute('position');
    reach.forEach((far, i) => { const a = (i / SIDES) * TAU, r = Math.min(far, out); at.setXYZ(i * 2 + 1, Math.sin(a) * r, 0, Math.cos(a) * r); });
    at.needsUpdate = true;
  };
  // Among the grass and behind trees, like the puffs, and never over people.
  const wisps = () => new THREE.ShaderMaterial({
    vertexShader: MIST.vertex, fragmentShader: MIST.fragment, uniforms: { uTime: { value: 0 }, uShow: { value: 0 }, uMore: { value: 0 }, uDark: { value: new THREE.Color(LILAC[0]) }, uPale: { value: new THREE.Color(LILAC[1]) } },
    transparent: true, side: THREE.DoubleSide, depthWrite: false, stencilWrite: true, stencilRef: SOLID, stencilFuncMask: SOLID, stencilWriteMask: 0, stencilFunc: THREE.NotEqualStencilFunc,
  });
  /** Puffs of casts that were broken off, until they are gone. */
  let fading: (Leaks & { by: number })[] = [];
  const drop = (id: number) => {
    const c = clouds.get(id);
    if (c) { group.remove(c.mist); c.mist.geometry.dispose(); c.mist.material.dispose(); }
    clouds.delete(id);
  };

  function add({ id, by, x, z, opens, ends, size: grows, heals }: Extract<BellstiltNews, { t: 'cloud' }>) {
    // A caster that was shoved opens it where it has got to. What leaked out until then stays where it is.
    const before = clouds.get(id)?.leaks;
    drop(id);
    const at = { x, z }, now = performance.now(), reach = Array.from({ length: SIDES }, (_, i) => spread(game.land, at, (i / SIDES) * TAU, WIDE * grows)), list: Puff[] = [];
    // A wall of puffs along the edge shows how far it goes. On the open ground inside there are only a few small ones, or it would hide everybody in it, and two of them half of a fight.
    const many = Math.round(PUFFS * Math.min(1.5, Math.max(1, grows))), rim = Math.round(many * RIM);
    for (let i = 0; i < rim + Math.round(many * INSIDE); i++) {
      const inner = i >= rim, away = inner ? 0.8 * Math.sqrt((i - rim + 0.5) / (many * INSIDE)) : 0.88 + 0.14 * ((i * 0.618) % 1), size = inner ? 0.085 : 0.21 + 0.07 * ((i * 0.382) % 1);
      list.push({ way: (i * 2.39996 + Math.random() * 0.35) % TAU, away: away * 0.95 - Math.random() * 0.05, size: size * (0.75 + Math.random() * 0.5), late: Math.random(), beat: Math.random() * TAU, turn: Math.random() * TAU });
    }
    const mist = new THREE.Mesh(area(), wisps());
    if (heals) { mist.material.uniforms.uPale!.value = new THREE.Color(HEALS); mist.material.uniforms.uMore!.value = 1; }
    mist.position.set(x, 0.3, z); mist.frustumCulled = false; mist.visible = false; group.add(mist);
    clouds.set(id, { by, leaks: before ?? { from: now, long: opens, x, z, heard: 0, reach, size: grows, rims: new Map() }, x, z, size: grows, opens: now + opens, ends: now + ends, reach, puffs: list, mist });
  }

  const turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), spot = new THREE.Vector3(), scale = new THREE.Vector3();
  const matrix = (x: number, y: number, z: number, way: number, size: number, tall = size) => new THREE.Matrix4().compose(spot.set(x, y, z), turn.setFromAxisAngle(up, way), scale.set(size, tall, size));

  /** What slips out while the Bellstilt still swells up. */
  function leak(by: number, c: Leaks, now: number, lumps: THREE.Matrix4[], balls: THREE.Matrix4[]) {
    const { long, stopped = Infinity } = c, left = 1 - smooth(clamp((now - stopped) / STOPPED)), until = Math.min(now, stopped);
    if (long <= 0) return;
    for (let i = 0; i < LEAKS.count; i++) {
      const at = leaksAt(i, LEAKS.count), comes = c.from + at * long, t = (now - comes) / LEAKS.lasts;
      if (comes >= until) break;
      // Every few of them are heard, louder and higher towards the end.
      if (i % LEAKS.every === 0 && c.heard <= i) { c.heard = i + 1; fightOf(game).note({ t: 'fume', x: c.x, z: c.z, much: at }); }
      if (t >= 1) continue;
      const way = i * 2.39996 + c.x;
      let rim = c.rims.get(i);
      if (!rim) { const imp = fightOf(game).imps.get(by), own = imp && Math.hypot(imp.x - c.x, imp.z - c.z) < 3 ? rimOf(by, way / RIM_STEP, 0.1) : null; if (!own) continue; c.rims.set(i, rim = own); }
      const size = (LEAKS.small + (LEAKS.large - LEAKS.small) * at ** 1.5) * smooth(clamp(t * 4)) * (1 - t ** 3) * left, out = out3(t) * (0.4 + 0.65 * at), far = Math.atan2(rim.x - c.x, rim.z - c.z);
      if (size > 0.006) lumps.push(matrix(rim.x + Math.sin(far) * out, Math.max(size * 0.6, rim.y - 0.1 - 1.1 * t + 0.08 * Math.sin(t * 6 + i)), rim.z + Math.cos(far) * out, way, size, size * 0.85));
    }
    const edge = reachAt(150) * c.size;
    for (let i = 0; i < LEAKS.creep; i++) {
      const at = leaksAt(i, LEAKS.creep), comes = c.from + at * long, t = (now - comes) / (LEAKS.lasts * 1.25);
      if (comes >= until) break;
      if (t >= 1) continue;
      const way = i * 2.39996 + c.z, side = ((Math.round(((way % TAU) / TAU) * SIDES) % SIDES) + SIDES) % SIDES, away = Math.min(edge * (0.3 + 0.7 * at) * (0.35 + 0.65 * out3(t)), c.reach[side]! - 0.2), size = (0.1 + 0.22 * at) * smooth(clamp(t * 4)) * (1 - t ** 3) * left;
      if (away > 0 && size > 0.006) lumps.push(matrix(c.x + Math.sin(way) * away, size * 0.5 + 0.06, c.z + Math.cos(way) * away, way, size, size * 0.8));
      if (i % 3 === 0 && away > 0) balls.push(matrix(c.x + Math.sin(way) * away, 0.1 + t * 0.6, c.z + Math.cos(way) * away, 0, 0.06 * Math.sin(Math.PI * t) * left + 0.001));
    }
  }

  return {
    group,
    first: () => [new THREE.Mesh(area(), wisps())],
    welcome() { for (const id of [...clouds.keys()]) drop(id); darts.clear(); sick.clear(); splashes = []; slams = []; fading = []; },
    news(message) {
      const m = message as BellstiltNews, now = performance.now();
      if (m.t === 'cloud') { add(m); if (m.by && m.opens > 0) { castAt.set(m.by, { from: now, opens: now + m.opens }); slams.push({ id: m.id, x: m.x, z: m.z, at: now + m.opens, told: false }); } else for (const s of slams) if (s.id === m.id) { s.x = m.x; s.z = m.z; } }
      else if (m.t === 'stop') { slams = slams.filter(s => s.id !== m.id); const c = clouds.get(m.id); if (c) fading.push({ ...c.leaks, by: c.by, stopped: now }); drop(m.id); castAt.delete(m.by); }
      else if (m.t === 'aims') { shotAt.set(m.by, now + BELLSTILT.petal.aims); throws.set(m.by, { from: now, lets: now + BELLSTILT.petal.aims }); gathers.set(m.by, now); }
      else if (m.t === 'petal') {
        const imp = fightOf(game).imps.get(m.by), side = imp ? Math.max(-2, Math.min(2, Math.round(wrap(m.dir - imp.facing) / FAN))) : 0, rim = imp ? rimOf(m.by, side, LIGHT.off) : null, toss = throws.get(m.by);
        // Only one that is thrown right now begins at the rim, and not one that somebody hears of who has just come.
        const off = rim && toss && now - toss.from < 1000 ? { x: rim.x - m.x, y: rim.y - HEIGHT, z: rim.z - m.z } : { x: 0, y: 0, z: 0 };
        if (toss) toss.let ??= now;
        gathers.delete(m.by); shotAt.set(m.by, now); darts.set(m.id, { x: m.x, z: m.z, dir: m.dir, at: now, speed: m.speed ?? SPEED, big: m.big ?? 1, side, off });
      }
      else if (m.t === 'gone') { splashes.push({ x: m.x, z: m.z, at: now, size: (m.hit ? 1.5 : 1) * Math.min(LIGHT.bursts, darts.get(m.id)?.big ?? 1) }); darts.delete(m.id); }
      else if (m.left > 0) sick.set(m.who, now + m.left); else sick.delete(m.who);
    },
    frame(now) {
      const busy = clouds.size + darts.size + sick.size + splashes.length + slams.length + gathers.size + fading.length > 0;
      if (!busy && !shown) return;
      const lumps: THREE.Matrix4[] = [], balls: THREE.Matrix4[] = [], flying: THREE.Matrix4[] = [], smoke: THREE.Matrix4[] = [], shining: Charm[] = [];
      for (const [id, d] of darts) {
        const age = (now - d.at) / 1000, far = age * d.speed;
        // Its end was lost on the way.
        if (far > FLIES + 1) { darts.delete(id); continue; }
        const x = d.x + Math.sin(d.dir) * far, z = d.z + Math.cos(d.dir) * far;
        const comes = d.big > 1 ? COMES : PLAIN_COMES, still = 1 - smooth(clamp(age / comes)), rises = -d.off.y * still / (d.speed * comes) * 1.5;
        if (d.big > 1) {
          const big = hitsAt({ strong: { speed: d.speed, big: d.big, blow: 0 } }) * LIGHT.big;
          shining.push({ x: x + d.off.x * still, y: HEIGHT + d.off.y * still + 0.05 * Math.sin(age * 9), z: z + d.off.z * still, dir: d.dir, rises, big, petal: LIGHT.petal, long: Math.min(LIGHT.long, 0.4 + far), seed: d.at % 100 + d.side, gone: clamp((far - FLIES + 0.8) / 0.8) });
          continue;
        }
        flying.push(new THREE.Matrix4().compose(spot.set(x + d.off.x * still, HEIGHT + d.off.y * still, z + d.off.z * still), turn.setFromEuler(new THREE.Euler(-Math.atan(rises), d.dir, age * 9, 'YXZ')), scale.setScalar(DART * d.big)));
        // Puffs of poison that it leaves hanging in the air. Each stays where it came out, drifts up and shrinks away.
        for (let i = Math.floor(far / PUFFED); i >= 0 && i > (far - TRAIL) / PUFFED; i--) {
          const at = i * PUFFED, t = (far - at) / TRAIL, high = 1 - smooth(clamp(at / d.speed / comes)), side = Math.sin(i * 2.4 + d.at) * 0.1 * (0.4 + t), size = (0.075 + 0.04 * ((i * 0.618) % 1)) * smooth(clamp(t * 6)) * (1 - t * t);
          if (size > 0.006) smoke.push(matrix(d.x + Math.sin(d.dir) * (at - 0.3) + Math.cos(d.dir) * side + d.off.x * high, HEIGHT + d.off.y * high + Math.cos(i * 1.9) * 0.05 + t * 0.22, d.z + Math.cos(d.dir) * (at - 0.3) - Math.sin(d.dir) * side + d.off.z * high, 0, size));
        }
      }
      
      for (const [by, at] of gathers) {
        const imp = fightOf(game).imps.get(by), t = (now - at) / BELLSTILT.petal.aims;
        // It holds them until word comes that they fly.
        if (!imp || t >= 1.6 || (imp.state !== 'chase' && t > 0.2)) { gathers.delete(by); continue; }
        // They come loose on her rim, which takes them along as it swings, and light runs into those of an Elite.
        const most = Math.floor((1 + moreOf('petals', imp.rank)) / 2), off = smooth(clamp(t / LIGHT.plucks)), fills = smooth(clamp((t - LIGHT.plucks * 0.5) / (0.9 - LIGHT.plucks * 0.5))), scary = isScary(imp);
        for (let side = -most; side <= most; side++) {
          const rim = rimOf(by, side, LIGHT.off * off);
          if (!rim) continue;
          if (scary) shining.push({ ...rim, big: 0.06 + 0.34 * fills, petal: LIGHT.petal * (0.4 + 0.6 * off), long: 0.4, seed: at % 100 + side, charge: Math.min(0.999, fills) });
          else flying.push(new THREE.Matrix4().compose(spot.set(rim.x, rim.y, rim.z), turn.setFromEuler(new THREE.Euler(-Math.atan(rim.rises), rim.dir, 0, 'YXZ')), scale.setScalar(DART * (0.3 + 0.7 * off))));
        }
      }
      slams = slams.filter(s => now - s.at < SLAM);
      for (const s of slams) {
        if (now < s.at) continue;
        if (!s.told) { s.told = true; airOf(game).burst({ body: 'bellstilt', x: s.x, z: s.z, from: 0.5, far: 3, at: s.at, ends: s.at + SLAM * 0.6, air: 0.8 }); fightOf(game).note({ t: 'slam', x: s.x, z: s.z }); }
        const t = (now - s.at) / SLAM;
        for (let i = 1; i < 16; i += 2) {
          const way = (i / 16) * TAU + s.x * 3, far = 0.4 + out3(t) * (1.5 + 0.9 * ((i * 0.618) % 1)), high = Math.sin(Math.PI * Math.min(1, t * 1.05)) * (0.5 + 0.8 * ((i * 0.382) % 1));
          balls.push(matrix(s.x + Math.sin(way) * far, 0.12 + high, s.z + Math.cos(way) * far, way, 0.13 * (1 - t * t) + 0.001));
        }
      }
      splashes = splashes.filter(s => now - s.at < SPLASH);
      for (const s of splashes) {
        const t = (now - s.at) / SPLASH, out = out3(t) * 0.55 * s.size;
        for (let i = 0; i < 8; i++) { const way = (i / 8) * TAU + s.x; smoke.push(matrix(s.x + Math.sin(way) * out, HEIGHT * (1 - t * t) + 0.25 * Math.sin(Math.PI * t) * (i % 2), s.z + Math.cos(way) * out, 0, 0.09 * s.size * (1 - t) + 0.001)); }
      }
      for (const [who, until] of sick) {
        const at = game.people.get(who)?.shown;
        if (now >= until) { sick.delete(who); continue; }
        if (at) for (let i = 0; i < 7; i++) {
          const t = (now / 1100 + i / 7) % 1, way = i * 2.4 + now / 900, size = 0.075 * Math.sin(Math.PI * Math.min(1, t * 1.2)) * clamp((until - now) / 300);
          if (size > 0.004) balls.push(matrix(at.x + Math.sin(way) * 0.4, 0.25 + t * 1.25, at.z + Math.cos(way) * 0.4, 0, size));
        }
      }
      fading = fading.filter(c => now - c.stopped! < STOPPED);
      for (const c of fading) leak(c.by, c, now, lumps, balls);
      for (const [id, c] of clouds) {
        if (now >= c.ends) { drop(id); continue; }
        // The last puffs are still there as it opens, so that it grows out of them.
        if (now < c.opens + LEAKS.lasts * 1.25) leak(c.by, c.leaks, now, lumps, balls);
        if (now < c.opens) continue;
        const age = now - c.opens, open = out3(age / OPENS), left = clamp((c.ends - now) / FADES), out = reachAt(age) * c.size, grown = Math.min(1.9, (out / 3.2) ** 0.95);
        fit(c.mist, c.reach, out * open); c.mist.visible = true;
        c.mist.material.uniforms.uTime!.value = (now / 1000) % 1000; c.mist.material.uniforms.uShow!.value = open * left;
        for (const p of c.puffs) {
          // They swell up one after another, breathe, and shrink away one after another.
          const swells = smooth(clamp((age - p.late * 160) / 340)), fades = smooth(clamp((c.ends - now) / FADES * 1.6 - p.late * 0.6));
          const way = p.way + Math.sin(now / 2600 + p.beat) * 0.09 + age / 26_000, far = c.reach[((Math.round((way / TAU) * SIDES) % SIDES) + SIDES) % SIDES]!, size = p.size * 1.25 * grown * (1 + 0.1 * Math.sin(now / 700 + p.beat)) * swells * fades;
          // Its widest part stays on this side of a wall.
          const away = Math.min(out * p.away, far - (far < WIDE * c.size ? p.size * 1.7 * Math.max(1, grown) : 0)) * open;
          if (size < 0.01 || away < 0) continue;
          lumps.push(matrix(c.x + Math.sin(way) * away, size * 0.55 + 0.24 + 0.06 * Math.sin(now / 900 + p.beat), c.z + Math.cos(way) * away, p.turn + now / 5000, size, size * 0.8));
        }
        // Small bubbles rise all over it and pop.
        for (let i = 0; i < 24; i++) {
          const beat = now / 1300 + i / 24, t = beat % 1, seed = Math.floor(beat) * 7.13 + i * 2.39, way = (seed * 1.7) % TAU, far = c.reach[Math.floor((way / TAU) * SIDES)]!, away = Math.max(0, Math.min(far, out) - 0.25) * Math.sqrt((seed * 0.618) % 1);
          const size = 0.085 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * open * left;
          if (size > 0.006) balls.push(matrix(c.x + Math.sin(way) * away, 0.1 + t * 1.15, c.z + Math.cos(way) * away, 0, size));
        }
      }
      for (const [batch, list] of [[puffs, lumps], [bubbles, balls], [fumes, smoke], [petals, flying]] as const) { if (!batch.group.parent) group.add(batch.group); batch.place(list); }
      charms.show(shining, now);
      shown = busy;
    },
  };
}

export const bellstilt = { live } satisfies FeatureView;
