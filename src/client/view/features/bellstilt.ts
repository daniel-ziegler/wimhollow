// The Bellstilt's poison: the violet puffs of a cloud that spreads, the petals that fly at
// people, and the bubbles around someone who is poisoned.
import * as THREE from 'three';
import { BELLSTILT, CLOUD_RADIUS as WIDE, reachAt, spread, type BellstiltNews } from '../../../rules/features/bellstilt-cloud';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { petal, piece } from '../face';
import { Batch, SOLID } from '../ink';
import { bare, join, part, put } from '../shapes';
import { airOf } from '../wind/wind';
import { castAt, DEEP, PALE, PETAL, shotAt } from './bellstilt-figure';
import type { FeatureView, Scene } from './scene';
import { clamp, smooth } from '../../../rules/numbers';

const { speed: SPEED, flies: FLIES } = BELLSTILT.petal, TAU = Math.PI * 2, SIDES = 96;
const PUFFS = 88;
/** The poison is gone from the rules at its end, so it thins out a little before. */
const OPENS = 260, FADES = 900, SPLASH = 380;
const out3 = (t: number) => 1 - (1 - clamp(t)) ** 3;

/** One ball of the cloud. `away` is its place from the middle, as a share of how far the cloud gets that way. */
interface Puff { way: number; away: number; size: number; /** It thins out sooner or later than others, from 0 to 1. */ late: number; beat: number; turn: number }
interface Cloud { x: number; z: number; size: number; opens: number; ends: number; reach: number[]; puffs: Puff[]; mist: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> }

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
/** What an Elite shoots: three petals wound into a pointed bud, as dark as its bell, which drills through the air with its tip first. inside: how wide the smooth one under it is, which shows as stripes in the grooves. */
function wound(inside: number, from = 0, to = 1) {
  const rows = 26, sides = 60, shape = new THREE.CylinderGeometry(1, 1, 1, sides, rows, false), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = from + (to - from) * (0.5 - p.getY(i)), a = Math.atan2(p.getX(i), p.getZ(i)), cap = Math.hypot(p.getX(i), p.getZ(i)) < 0.5 ? 0 : 1;
    // t: 0 at its tip. Widest a little behind the middle, and drawn together at its end.
    const wide = 0.25 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.95) + 0.008, turn = ((a - t * 2.6) * 3 / TAU % 1 + 1) % 1, ridge = 0.68 + 0.32 * Math.pow(Math.sin(Math.PI * turn), 0.65), r = cap * wide * (inside || ridge);
    p.setXYZ(i, -Math.sin(a) * r, Math.cos(a) * r, 0.5 - t * 0.98);
  }
  shape.computeVertexNormals();
  return shape;
}
const bud = () => join([part(wound(0), 0x5548cf), bare(part(wound(0.8), 0xc9b2ff)), part(put(new THREE.ConeGeometry(0.06, 0.24, 12), [0, 0, 0.5], [Math.PI / 2, 0, 0]), ACID)]);
/** How high petals fly. */
const HEIGHT = 0.7, DART = 0.86;
/** A puff comes out every so many tiles, and is gone when the petal is this far ahead. */
const PUFFED = 0.17, TRAIL = 1.7;
interface Dart { x: number; z: number; dir: number; at: number; speed: number; big: number }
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
  gl_FragColor = vec4(mix(uDark, uPale, smoothstep(.5, .54, m)), a*uShow);
  #include <colorspace_fragment>
}`,
};

/** What a large petal pulls behind it: one tapered stream of poison with an ink edge, in tiles. */
const STREAM = { back: 0.3, long: 3.2, wide: 0.62, most: 24 };
const streamPaint = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 } },
  vertexShader: 'attribute vec3 aIs; varying vec3 vIs; void main() { vIs = aIs; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
  // vIs: how far behind the petal from 0 to 1, how far to the side from -1 to 1, and how long it is.
  fragmentShader: /* glsl */`varying vec3 vIs; uniform float uTime;
void main() {
  float s = vIs.x, back = s*vIs.z, sway = s*(.26*sin(back*3.1 - uTime*13.) + .12*sin(back*6.7 - uTime*19.)), a = abs(vIs.y - sway), px = fwidth(vIs.y)*1.2;
  float body = .70*pow(1. - s, .75)*smoothstep(-.02, .07, s + .02), d = a - body;
  // It tears into two tongues at its end.
  float gap = .34*smoothstep(.5, 1., s), split = gap - abs(vIs.y - sway*1.3); if (s > .5) d = max(d, split);
  float alpha = 1. - smoothstep(-px, 0., d);
  if (alpha < .01) discard;
  vec3 c = mix(vec3(.64, .37, .86), vec3(.81, .68, .92), 1. - smoothstep(-px, 0., a - body*.52));
  c = mix(c, vec3(.79, .93, .42), 1. - smoothstep(-px, 0., a - body*.2*(1. - s*1.5)));
  c = mix(c, vec3(.27, .13, .36), smoothstep(-.12 - px, -.12, d));
  gl_FragColor = vec4(c, alpha*(1. - smoothstep(.8, 1., s)*.5));
  #include <colorspace_fragment>
}` });
/** All of them in one mesh. */
function streamMesh() {
  const g = new THREE.BufferGeometry(), index: number[] = [];
  for (let i = 0; i < STREAM.most; i++) { const a = i * 4; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  for (const name of ['position', 'aIs']) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(STREAM.most * 12), 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(index); g.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(g, streamPaint()); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}
/** Its four corners, turned to the camera, which always looks from the same side. */
const TO_CAMERA = new THREE.Vector3(0.5, 0.75, 0.55).normalize(), along = new THREE.Vector3(), across = new THREE.Vector3();
function stream(d: Dart, x: number, z: number, long: number, age: number, list: number[][]) {
  if (list.length >= STREAM.most || long < 0.1) return;
  along.set(Math.sin(d.dir), 0, Math.cos(d.dir)); across.crossVectors(along, TO_CAMERA).normalize();
  const wide = STREAM.wide * d.big / 2.4 * clamp(age / 0.12);
  list.push([0, 1].flatMap(s => [-1, 1].flatMap(q => [x - along.x * long * s + across.x * wide * q, HEIGHT + across.y * wide * q, z - along.z * long * s + across.z * wide * q, s, q, long])));
}

function live(game: Game): Scene {
  const group = new THREE.Group(), clouds = new Map<number, Cloud>(), puffs = new Batch(puff(), true), bubbles = new Batch(bubble(), true), fumes = new Batch(fume(), true), petals = new Batch(dart(), true), buds = new Batch(bud(), true), darts = new Map<number, Dart>(), sick = new Map<number, number>();
  // Where one has slammed down: a ring of torn air runs out over the ground (view/wind/burst.ts), and drops of poison fly.
  let slams: { id: number; x: number; z: number; at: number; told: boolean }[] = [];
  let splashes: { x: number; z: number; at: number; size: number }[] = [];
  let shown = false;
  const tails = streamMesh(); group.add(tails);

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
  const drop = (id: number) => {
    const c = clouds.get(id);
    if (c) { group.remove(c.mist); c.mist.geometry.dispose(); c.mist.material.dispose(); }
    clouds.delete(id);
  };

  function add({ id, x, z, opens, ends, size: grows, heals }: Extract<BellstiltNews, { t: 'cloud' }>) {
    drop(id);
    const at = { x, z }, now = performance.now(), reach = Array.from({ length: SIDES }, (_, i) => spread(game.land, at, (i / SIDES) * TAU, WIDE * grows)), list: Puff[] = [];
    // Evenly all over it. The largest are near the edge and show how far it goes. Those in the middle are small, so people in it stay in sight.
    // A large one is a wall of puffs around open ground with only small ones on it, or it would hide everybody in it.
    const many = Math.round(PUFFS * Math.min(1.5, Math.max(1, grows))), rim = grows > 1.15 ? Math.round(many * 0.62) : 0;
    for (let i = 0; i < many; i++) {
      const inner = i >= rim, away = rim ? inner ? 0.8 * Math.sqrt((i - rim + 0.5) / (many - rim)) : 0.88 + 0.14 * ((i * 0.618) % 1) : Math.sqrt((i + 0.5) / many), size = rim ? inner ? 0.085 : 0.21 + 0.07 * ((i * 0.382) % 1) : 0.17 + 0.15 * away ** 2;
      list.push({ way: (i * 2.39996 + Math.random() * 0.35) % TAU, away: away * 0.95 - Math.random() * 0.05, size: size * (0.75 + Math.random() * 0.5), late: Math.random(), beat: Math.random() * TAU, turn: Math.random() * TAU });
    }
    const mist = new THREE.Mesh(area(), wisps());
    if (heals) { mist.material.uniforms.uPale!.value = new THREE.Color(HEALS); mist.material.uniforms.uMore!.value = 1; }
    mist.position.set(x, 0.3, z); mist.frustumCulled = false; mist.visible = false; group.add(mist);
    clouds.set(id, { x, z, size: grows, opens: now + opens, ends: now + ends, reach, puffs: list, mist });
  }

  const turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), spot = new THREE.Vector3(), scale = new THREE.Vector3();
  const matrix = (x: number, y: number, z: number, way: number, size: number, tall = size) => new THREE.Matrix4().compose(spot.set(x, y, z), turn.setFromAxisAngle(up, way), scale.set(size, tall, size));

  return {
    group,
    first: () => [new THREE.Mesh(area(), wisps())],
    welcome() { for (const id of [...clouds.keys()]) drop(id); darts.clear(); sick.clear(); splashes = []; slams = []; },
    news(message) {
      const m = message as BellstiltNews, now = performance.now();
      if (m.t === 'cloud') { add(m); if (m.by && m.opens > 0) { castAt.set(m.by, { from: now, opens: now + m.opens }); slams.push({ id: m.id, x: m.x, z: m.z, at: now + m.opens, told: false }); } else for (const s of slams) if (s.id === m.id) { s.x = m.x; s.z = m.z; } }
      else if (m.t === 'stop') { slams = slams.filter(s => s.id !== m.id); drop(m.id); castAt.delete(m.by); }
      else if (m.t === 'aims') shotAt.set(m.by, now + BELLSTILT.petal.aims);
      else if (m.t === 'petal') { darts.set(m.id, { x: m.x, z: m.z, dir: m.dir, at: now, speed: m.speed ?? SPEED, big: m.big ?? 1 }); shotAt.set(m.by, now); }
      else if (m.t === 'gone') { splashes.push({ x: m.x, z: m.z, at: now, size: (m.hit ? 1.5 : 1) * Math.min(1.3, darts.get(m.id)?.big ?? 1) }); darts.delete(m.id); }
      else if (m.left > 0) sick.set(m.who, now + m.left); else sick.delete(m.who);
    },
    frame(now) {
      const busy = clouds.size + darts.size + sick.size + splashes.length + slams.length > 0;
      if (!busy && !shown) return;
      const lumps: THREE.Matrix4[] = [], balls: THREE.Matrix4[] = [], flying: THREE.Matrix4[] = [], smoke: THREE.Matrix4[] = [], streams: number[][] = [], drills: THREE.Matrix4[] = [];
      for (const [id, d] of darts) {
        const age = (now - d.at) / 1000, far = age * d.speed;
        // Its end was lost on the way.
        if (far > FLIES + 1) { darts.delete(id); continue; }
        const x = d.x + Math.sin(d.dir) * far, z = d.z + Math.cos(d.dir) * far, grown = 0.5 + 0.5 * clamp(age / 0.1);
        (d.big > 1 ? drills : flying).push(new THREE.Matrix4().compose(spot.set(x, HEIGHT, z), turn.setFromEuler(new THREE.Euler(0, d.dir, age * 9, 'YXZ')), scale.setScalar(grown * DART * d.big)));
        if (d.big > 1) { const back = STREAM.back * d.big; stream(d, x - Math.sin(d.dir) * back, z - Math.cos(d.dir) * back, Math.min(far, STREAM.long), age, streams); continue; }
        // Puffs of poison that it leaves hanging in the air. Each stays where it came out, drifts up and shrinks away.
        for (let i = Math.floor(far / PUFFED); i >= 0 && i > (far - TRAIL) / PUFFED; i--) {
          const at = i * PUFFED, t = (far - at) / TRAIL, side = Math.sin(i * 2.4 + d.at) * 0.1 * (0.4 + t), size = (0.075 + 0.04 * ((i * 0.618) % 1)) * smooth(clamp(t * 6)) * (1 - t * t);
          if (size > 0.006) smoke.push(matrix(d.x + Math.sin(d.dir) * (at - 0.3) + Math.cos(d.dir) * side, HEIGHT + Math.cos(i * 1.9) * 0.05 + t * 0.22, d.z + Math.cos(d.dir) * (at - 0.3) - Math.sin(d.dir) * side, 0, size));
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
      for (const [id, c] of clouds) {
        if (now >= c.ends) { drop(id); continue; }
        // Nothing on the ground warns of it: the Bellstilt itself hops.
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
      for (const [batch, list] of [[puffs, lumps], [bubbles, balls], [fumes, smoke], [petals, flying], [buds, drills]] as const) { if (!batch.group.parent) group.add(batch.group); batch.place(list); }
      const at = tails.geometry.getAttribute('position') as THREE.BufferAttribute, is = tails.geometry.getAttribute('aIs') as THREE.BufferAttribute;
      streams.forEach((s, i) => { for (let k = 0; k < 4; k++) { at.setXYZ(i * 4 + k, s[k * 6]!, s[k * 6 + 1]!, s[k * 6 + 2]!); is.setXYZ(i * 4 + k, s[k * 6 + 3]!, s[k * 6 + 4]!, s[k * 6 + 5]!); } });
      tails.visible = streams.length > 0; tails.geometry.setDrawRange(0, streams.length * 6); at.needsUpdate = is.needsUpdate = true; tails.material.uniforms.uTime!.value = (now / 1000) % 1000;
      shown = busy;
    },
  };
}

export const bellstilt = { live } satisfies FeatureView;
