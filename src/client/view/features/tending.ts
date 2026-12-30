// What the three supporters do, see rules/features/tending.ts: the Drizzlepot's arc of water and its pool, the Sipcap's threads, the Coddlehen's eggs of ice, her snowballs
// and the frost they leave. And two signs that go for all of them: leaves rise around whoever mends, and arrows climb around whoever is stronger for now.
import * as THREE from 'three';
import { TEND, type TendNews } from '../../../rules/features/tending';
import { kindOf } from '../../../rules/features/kinds';
import { clamp, mix, out3 } from '../../../rules/numbers';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import { petal } from '../face';
import { Batch, ON_GROUND } from '../ink';
import { tube } from '../model';
import { bare, join, part, put } from '../shapes';
import { Bits } from './bits';
import { FIGURES } from './figures';
import { fillMark, landMark } from './land-marks';
import type { FeatureView, Scene } from './scene';
import { snowShape } from './supporter-figures';

const TAU = Math.PI * 2, THREAD = 0xf07a92, WATER = [0x6fd0e0, 0xa8e6ee, 0xdff8fa] as const, ICE = [0xffffff, 0xcfeaf8, 0x9fd0ee] as const;
type At = { x: number; z: number };
interface Aim { m: Extract<TendNews, { t: 'aim' }>; age: number; mark: ReturnType<typeof landMark> }
interface Ground { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; age: number; left: number; wide: number; seen: number; by: number; pool: boolean }
interface Thread { who: number; to: number[]; cuts: number; age: number; shook: number; pulls: boolean }
interface Egg { group: THREE.Group; ice: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; age: number; shook: number; hp: number; full: number; left: number }

/** A pool of water with rings that run outward, or ground that is white with frost and its needles. Its edge is never outside of the circle that slows people. */
const GROUND = /* glsl */`varying vec2 vP; uniform float uR, uAge, uShow, uSeed;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed)*43758.5); }
void main() {
  float l = length(vP), t = atan(vP.x, vP.y), px = max(fwidth(vP.x), fwidth(vP.y))*1.2; vec3 c; float a;
#if POOL == 1
  float d = l - uR*(.95 + .03*sin(t*5. + uSeed) + .02*sin(t*8. + 2. + uAge*.8)), k = l/uR;
  c = mix(vec3(.23, .62, .70), vec3(.38, .78, .82), smoothstep(-.42, -.40, d));
  float ring = abs(fract(l*1.15 - uAge*.75) - .5); c = mix(c, vec3(.72, .93, .95), (1. - smoothstep(.035, .035 + px*1.4, ring))*step(.12, k)*(1. - k)*1.2);
  c = mix(c, vec3(.90, .99, .98), smoothstep(-.1 - px, -.1, d)); a = .88;
#else
  float n = 22., w = (t/TAU_ + .5)*n, id = mod(floor(w), n), f = abs(fract(w) - .5)*2., spike = .14 + .16*fract(sin(id*91.7 + uSeed)*4375.5);
  float d = l - uR*(1. - spike*f);
  c = mix(vec3(.78, .90, .97), vec3(.93, .98, 1.), smoothstep(-.26, -.25, d));
  float r = abs(sin(t*4.5 + uSeed + .25*sin(l*9.)))*l; c = mix(c, vec3(.58, .78, .92), (1. - smoothstep(.03, .03 + px, r))*step(.12, l)*step(l, uR*.68)*.75);
  c = mix(c, vec3(1.), step(.93, h2(floor(vP*6.)))*.8); a = .86;
#endif
  gl_FragColor = vec4(c, a*uShow*(1. - smoothstep(-px, 0., d)));
  #include <colorspace_fragment>
}`.replace(/TAU_/g, '6.2831853');
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const groundPaint = (pool: boolean, seed: number) => new THREE.ShaderMaterial({
  transparent: true, ...ON_GROUND, defines: { POOL: pool ? 1 : 0 }, fragmentShader: GROUND,
  vertexShader: 'varying vec2 vP; uniform float uR; void main() { vP = position.xz*(uR + .1); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP.x, 0., vP.y, 1.); }',
  uniforms: { uR: { value: 0.01 }, uAge: { value: 0 }, uShow: { value: 1 }, uSeed: { value: seed } },
});

/** Ice in flat faces: you see who sits in it, and its edge is bright. uCracks: from 0 to 1. */
const ICE_FRAGMENT = /* glsl */`varying vec3 vN, vV, vO; varying float vTone; uniform float uCracks, uShow, uHit;
float h(float n) { return fract(sin(n*127.1)*43758.5); }
void main() {
  float edge = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.6);
  vec3 c = mix(vec3(.16, .52, .80), vec3(.62, .88, 1.), vTone); c = mix(c, vec3(.93, .99, 1.), smoothstep(.5, .56, edge));
  float a = mix(.5, .62, vTone) + .4*smoothstep(.45, .6, edge);
  // Cracks run down from its top, more and longer the more it was hit.
  float t = atan(vO.x, vO.z), way = 1. - (vO.y + 1.)*.5; float line = 0.;
  for (int i = 0; i < 9; i++) { float k = float(i); if (k >= uCracks*9.) break; float s = floor(way*7.), f = fract(way*7.), at = mix(h(s + k*13.), h(s + 1. + k*13.), f)*.55 + k*.698 - 3.14; float off = abs(mod(t - at + 3.14159, 6.28318) - 3.14159)*max(.2, length(vO.xz)); line = max(line, (1. - smoothstep(.03, .045, off))*step(way, .35 + .6*uCracks)); }
  c = mix(c, vec3(.20, .42, .66), line); a = max(a, line*.95);
  gl_FragColor = vec4(mix(c, vec3(1.), uHit), clamp(a + uHit*.4, 0., 1.)*uShow);
  #include <colorspace_fragment>
}`;
function eggShape() {
  const shape = new THREE.IcosahedronGeometry(1, 2), at = shape.getAttribute('position'), tone = new Float32Array(at.count), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  // Narrower at the top, as an egg is.
  for (let i = 0; i < at.count; i++) { const y = at.getY(i), k = 1 - 0.2 * Math.max(0, y); at.setXYZ(i, at.getX(i) * k, y, at.getZ(i) * k); }
  shape.computeVertexNormals();
  for (let i = 0; i < at.count; i += 3) { a.fromBufferAttribute(at, i); b.fromBufferAttribute(at, i + 1); c.fromBufferAttribute(at, i + 2); b.sub(a); c.sub(a); b.cross(c).normalize(); const v = clamp(0.5 + 0.5 * (b.y * 0.75 - b.x * 0.5) + 0.12 * Math.sin(i * 7.3)); tone.fill(Math.round(v * 4) / 4, i, i + 3); }
  shape.setAttribute('aTone', new THREE.BufferAttribute(tone, 1));
  return shape;
}
const icePaint = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fragmentShader: ICE_FRAGMENT, uniforms: { uCracks: { value: 0 }, uShow: { value: 1 }, uHit: { value: 0 } },
  vertexShader: 'attribute float aTone; varying vec3 vN, vV, vO; varying float vTone; void main() { vec4 p = modelViewMatrix*vec4(position, 1.); vN = normalMatrix*normal; vV = isOrtho() ? vec3(0., 0., 1.) : -p.xyz; vO = position; vTone = aTone; gl_Position = projectionMatrix*p; }'.replace('isOrtho()', '(projectionMatrix[2][3] == 0.)'),
});

/** A thread from 0 to 1 along +z, which winds a little to both sides. */
const threadShape = (thick: number, color: number, winds = 0.13) => part(tube(Array.from({ length: 13 }, (_, i) => [winds * Math.sin(i * 1.55) * Math.sin(i / 12 * Math.PI), 0, i / 12] as const), () => thick, 40, 6), color);
/** Water in the air from a mouth 0.95 high down to the ground, from 0 to 1 along +z. */
const arcShape = () => { const at = (t: number, x: number) => [x, 0.95 * (1 - t) + 5.2 * t * (1 - t) * 0.55, t] as const, line = (x: number) => Array.from({ length: 11 }, (_, i) => at(i / 10, x));
  return join([part(tube(line(0), t => 0.085 + 0.05 * t, 26, 9), WATER[0]), bare(part(tube(line(-0.035), t => 0.03 + 0.02 * t, 26, 6).translate(0, 0.075, 0), WATER[2]))]); };
const leafShape = () => join([part(put(petal(8, 6), [0, 0, 0], [0, 0, 0], [0.075, 0.28, 0.035]), 0x7cc25a), part(put(petal(5, 5), [0, 0.03, 0.02], [0, 0, 0], [0.02, 0.21, 0.03]), 0xe6f6b0)]);
/** An arrow that points up, thick enough to be seen from every side. */
const arrowShape = () => join([-1, 1].map(s => part(put(new THREE.CapsuleGeometry(0.036, 0.13, 3, 8), [s * 0.052, 0, 0], [0, 0, s * 0.78]), 0xff9a3c)));
const shardShape = () => { const s = new THREE.OctahedronGeometry(0.13, 0).scale(0.7, 1.3, 0.35); return part(s, ICE[1]); };

function live(game: Game): Scene {
  const group = new THREE.Group(), bits = new Bits(), aims = new Map<number, Aim>(), grounds = new Map<number, Ground>(), threads = new Map<number, Thread>(), eggs = new Map<number, Egg>();
  const strong = new Map<number, { age: number; left: number }>(), leaves: { on: number; age: number; way: number }[] = [], shards: { x: number; y: number; z: number; dx: number; dy: number; dz: number; age: number; turn: number; size: number }[] = [];
  const thick = new Batch(threadShape(0.062, THREAD)), thin = new Batch(threadShape(0.04, 0xf7a8a8)), taut = new Batch(threadShape(0.07, THREAD, 0.012)), coil = new Batch(part(put(new THREE.TorusGeometry(0.4, 0.05, 7, 28), [0, 0, 0], [Math.PI / 2, 0, 0]), THREAD));
  const gulp = new Batch(part(put(new THREE.SphereGeometry(1, 12, 9), [0, 0, 0], [0, 0, 0], [0.11, 0.1, 0.2]), 0xf0607e)), arc = new Batch(arcShape()), snow = new Batch(snowShape()), leaf = new Batch(leafShape(), true), arrow = new Batch(arrowShape(), true), shard = new Batch(shardShape());
  const egg = eggShape();
  group.add(bits.mesh, ...[thick, taut, thin, coil, gulp, arc, snow, leaf, arrow, shard].map(b => b.group));
  const at = (x: number, y: number, z: number, [rx, ry, rz]: readonly [number, number, number], [sx, sy, sz]: readonly [number, number, number]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(Math.max(0.001, sx), Math.max(0.001, sy), Math.max(0.001, sz)));
  /** From one place to another, `part` of the way. */
  const along = (a: At, b: At, ya: number, yb: number, part: number, sway: number) => { const gap = Math.max(0.05, Math.hypot(b.x - a.x, b.z - a.z)), long = Math.hypot(gap, yb - ya); return at(a.x, ya, a.z, [-Math.atan2(yb - ya, gap), Math.atan2(b.x - a.x, b.z - a.z), 0], [sway, 1, long * part]); };
  const sizeOf = (imp: SeenImp) => kindOf(imp).power?.size ?? 1;
  const lift = (id: number) => { const a = aims.get(id); if (a) { group.remove(a.mark); a.mark.material.dispose(); aims.delete(id); } };
  const dry = (id: number) => { const g = grounds.get(id); if (g) { group.remove(g.mesh); g.mesh.material.dispose(); grounds.delete(id); } };
  const melt = (id: number) => { const e = eggs.get(id); if (e) { group.remove(e.group); e.ice.material.dispose(); eggs.delete(id); } };
  const burst = (x: number, z: number, high: number, many: number, fast: number) => { for (let i = 0; i < many; i++) { const a = i / many * TAU + Math.random() * 0.5, v = fast * (0.6 + Math.random() * 0.7); shards.push({ x: x + Math.sin(a) * 0.4, y: high * (0.2 + 0.8 * Math.random()), z: z + Math.cos(a) * 0.4, dx: Math.sin(a) * v, dy: 1.4 + Math.random() * 2.4, dz: Math.cos(a) * v, age: 0, turn: a, size: 0.7 + Math.random() * 0.9 }); } };
  const placeOf = (id: number) => game.people.get(id)?.shown ?? null;
  return {
    group,
    welcome() { for (const m of [aims, grounds, eggs] as const) for (const id of [...m.keys()]) (m === aims ? lift : m === grounds ? dry : melt)(id); threads.clear(); strong.clear(); leaves.length = shards.length = 0; },
    news(news) {
      const m = news as TendNews, { imps } = fightOf(game);
      switch (m.t) {
        case 'aim': { lift(m.id); const mark = landMark('plain', m.x, m.z, m.wide); group.add(mark); aims.set(m.id, { m, age: 0, mark }); break; }
        case 'landed': {
          const a = aims.get(m.id); lift(m.id);
          if (a?.m.what === 'pour') bits.throw('spore', 16, a.m.x, a.m.z, 0, Math.PI, 3.2, WATER, 0.25, 0.4);
          else if (a?.m.what === 'ball') { bits.throw('wool', 14, a.m.x, a.m.z, 0, Math.PI, 2.8, ICE, 0.25, 0.3); burst(a.m.x, a.m.z, 0.3, 4, 1.5); }
          else if (a) bits.throw('dust', 8, a.m.x, a.m.z, 0, Math.PI, 2, [0xe6d9ba, 0xc9bda6]);
          break;
        }
        case 'patch': {
          const was = grounds.get(m.id);
          if (was) { was.wide = m.wide; was.left = m.left / 1000; break; }
          const mesh = new THREE.Mesh(FLAT, groundPaint(m.what === 'pool', m.id % 6)); mesh.position.set(m.x, 0.045, m.z); mesh.renderOrder = -9; mesh.frustumCulled = false; group.add(mesh);
          grounds.set(m.id, { mesh, age: 0, left: m.left / 1000, wide: m.wide, seen: 0.1, by: m.by, pool: m.what === 'pool' });
          break;
        }
        case 'gone': dry(m.id); break;
        case 'thread': { const was = threads.get(m.by); threads.set(m.by, { who: m.who, to: m.to, cuts: m.cuts, age: was?.age ?? 0, shook: m.hit ? 0 : was?.shook ?? 9, pulls: !!m.pulls }); if (m.hit) { const p = placeOf(m.who); if (p) bits.throw('petal', 5, p.x, p.z, 0, Math.PI, 2.4, [THREAD, 0xf7a8a8], 0.5); } break; }
        case 'snap': { const t = threads.get(m.by), a = imps.get(m.by), b = t && placeOf(t.who); threads.delete(m.by); if (m.cut && a && b) for (const k of [0.3, 0.6, 0.9]) bits.throw('petal', 5, mix(a.x, b.x, k), mix(a.z, b.z, k), 0, Math.PI, 2.2, [THREAD, 0xf7a8a8], 0.35); break; }
        case 'egg': {
          let e = eggs.get(m.imp);
          if (!e) { const ice = new THREE.Mesh(egg, icePaint()), whole = new THREE.Group(); ice.renderOrder = 4; whole.add(ice); group.add(whole); eggs.set(m.imp, e = { group: whole, ice, age: (m.of - m.left) / 1000, shook: 9, hp: m.hp, full: m.full, left: m.left / 1000 }); }
          if (m.hp < e.hp) { e.shook = 0; const o = imps.get(m.imp); if (o) burst(o.x, o.z, 1, 3, 1.8); }
          e.hp = m.hp; e.left = m.left / 1000;
          break;
        }
        case 'hatch': { const o = imps.get(m.imp); melt(m.imp); if (o) { burst(o.x, o.z, FIGURES[o.kind].tall * sizeOf(o), m.good ? 18 : 13, m.good ? 3.6 : 2.2); bits.throw('wool', 12, o.x, o.z, 0, Math.PI, m.good ? 3.6 : 2, ICE, 0.4, 0.4); } break; }
        case 'mend': for (const on of m.to) for (let i = 0; i < 2; i++) leaves.push({ on, age: -0.18 * i, way: Math.random() * TAU }); break;
        case 'strong': { const was = strong.get(m.imp); strong.set(m.imp, { age: was?.age ?? 0, left: Math.max(m.ms / 1000, was?.left ?? 0) }); break; }
      }
    },
    frame(now, elapsed) {
      const s = Math.min(elapsed, 100) / 1000, { imps } = fightOf(game), time = now / 1000;
      const lines: THREE.Matrix4[] = [], tight: THREE.Matrix4[] = [], fine: THREE.Matrix4[] = [], coils: THREE.Matrix4[] = [], gulps: THREE.Matrix4[] = [], arcs: THREE.Matrix4[] = [], balls: THREE.Matrix4[] = [], ups: THREE.Matrix4[] = [], greens: THREE.Matrix4[] = [];
      const pours = (from: SeenImp, to: At, show: number) => { const k = sizeOf(from), gap = Math.hypot(to.x - from.x, to.z - from.z), way = Math.atan2(to.x - from.x, to.z - from.z), out = 0.5 * k; if (gap > 0.7) arcs.push(at(from.x + Math.sin(way) * out, 0, from.z + Math.cos(way) * out, [0, way, 0], [show * (1 + 0.12 * Math.sin(time * 21)), k * (1 + 0.02 * Math.sin(time * 17)), gap - out])); };
      for (const [id, a] of aims) {
        const { m } = a, q = (a.age += s) * 1000 / m.ms, from = imps.get(m.by);
        // A blow stopped it, or the news of its landing is lost. A snowball that is in the air comes down anyway.
        if (q > 1.6 || (m.what !== 'ball' && a.age > 0.3 && q < 1 && from?.state !== 'swell')) { lift(id); continue; }
        fillMark(a.mark, q, Math.min(1, a.age / 0.12), a.age);
        if (!from || q > 1) continue;
        if (m.what === 'ball') { const t = clamp(q), k = m.wide / TEND.frost.ball; balls.push(at(mix(from.x, m.x, t), mix(1.6, 0.15, t) + 4.4 * t * (1 - t), mix(from.z, m.z, t), [time * 9, 0, 0], [0.16 * k, 0.16 * k, 0.16 * k])); }
        else if (m.what === 'creep') { lines.push(along(from, m, 0.07, 0.07, out3(clamp(q)), 1 + 0.35 * Math.sin(time * 13))); }
        else if (q > 0.86) pours(from, m, clamp((q - 0.86) / 0.1));
      }
      for (const [id, g] of grounds) {
        g.age += s; g.left -= s;
        if (g.left < -1) { dry(id); continue; }
        g.seen += (g.wide - g.seen) * Math.min(1, s * 7);
        const u = g.mesh.material.uniforms; u.uR!.value = g.seen; u.uAge!.value = g.age; u.uShow!.value = clamp(g.left / 0.5);
        const from = g.pool ? imps.get(g.by) : undefined;
        if (from?.state === 'toot') { pours(from, g.mesh.position, 1); if (Math.random() < s * 14) bits.throw('spore', 2, g.mesh.position.x, g.mesh.position.z, 0, Math.PI, 2, WATER, 0.15, 0.25); }
      }
      for (const [by, t] of threads) {
        const from = imps.get(by), p = placeOf(t.who);
        t.age += s; t.shook += s;
        if (!from) { threads.delete(by); continue; }
        if (!p) continue;
        // Tight while it pulls, one coil less with every cut, and it shakes when it is hit.
        const shake = Math.exp(-t.shook * 8) * Math.sin(t.shook * 50), sway = 1 + 0.25 * Math.sin(time * 6) + 1.6 * shake, grows = out3(clamp(t.age / 0.15));
        (t.pulls ? tight : lines).push(along(from, p, 0.25, 0.5, grows, t.pulls ? 1 : sway));
        for (let i = 0; i < t.cuts; i++) coils.push(at(p.x, 0.34 + i * 0.13, p.z, [0.12 * Math.sin(i * 2 + time * 3), i, 0.1 * shake], [grows * (1 + 0.04 * Math.sin(time * 12)), 1, grows * (1 + 0.04 * Math.sin(time * 12))]));
        { const k = 1 - (t.age * 1000 % TEND.beat) / TEND.beat; gulps.push(at(mix(from.x, p.x, k), mix(0.25, 0.5, k), mix(from.z, p.z, k), [0, Math.atan2(p.x - from.x, p.z - from.z), 0], [1, 1, 1])); }
        for (const id of t.to) { const o = imps.get(id); if (o) fine.push(along(from, o, 0.1, 0.2, grows, 1 + 0.3 * Math.sin(time * 5 + id))); }
      }
      for (const [id, e] of eggs) {
        const o = imps.get(id); e.age += s; e.shook += s; e.left -= s;
        if (!o || o.state === 'dead' || e.left < -1.5) { melt(id); continue; }
        const { wide, tall } = FIGURES[o.kind], k = sizeOf(o), grow = out3(clamp(e.age / 0.28)), soon = clamp(1 - e.left / 1.1), shake = Math.exp(-e.shook * 9) * Math.sin(e.shook * 60) * 0.09 + Math.sin(time * 38) * 0.045 * soon;
        const high = (tall + 0.35) * k / 2 * grow, r = (wide + 0.3) * k * grow;
        e.group.position.set(o.x, high * 0.93, o.z); e.group.rotation.set(shake, id, shake * 0.8); e.ice.scale.set(r, high, r);
        const u = e.ice.material.uniforms; u.uCracks!.value = clamp(1 - e.hp / e.full); u.uHit!.value = 0.7 * Math.exp(-e.shook * 12) + 0.35 * soon * (0.5 + 0.5 * Math.sin(time * 24));
      }
      for (const [id, t] of strong) {
        const o = imps.get(id); t.age += s; t.left -= s;
        if (!o || o.state === 'dead' || t.left < 0) { strong.delete(id); continue; }
        if (eggs.has(id)) continue;
        const { wide, tall } = FIGURES[o.kind], k = sizeOf(o), show = clamp(t.left / 0.3) * clamp(t.age / 0.15);
        // Three pairs of arrows that take turns, and always look at the camera.
        for (let i = 0; i < 3; i++) { const q = (t.age * 0.85 + i / 3) % 1, a = i / 3 * TAU + 0.5, r = wide * k + 0.14, size = 1.25 * show * Math.min(1, Math.sin(q * Math.PI) * 2.2); for (const up of [0, 0.13]) ups.push(at(o.x + Math.sin(a) * r, (0.15 + q * tall * 0.85) * k + up, o.z + Math.cos(a) * r, [0, 0, 0], [size, size, size])); }
      }
      for (let i = leaves.length - 1; i >= 0; i--) {
        const l = leaves[i]!, o = imps.get(l.on), q = (l.age += s) / 0.9;
        if (!o || q >= 1) { leaves.splice(i, 1); continue; }
        if (q < 0) continue;
        const { wide, tall } = FIGURES[o.kind], k = sizeOf(o), a = l.way + q * 3, r = (wide + 0.15) * k;
        greens.push(at(o.x + Math.sin(a) * r, 0.1 + out3(q) * tall * k, o.z + Math.cos(a) * r, [0.4, a + Math.PI / 2, 0], [1.15 * (1 - q ** 3), 1.15 * (1 - q ** 3), 1.15]));
      }
      for (let i = shards.length - 1; i >= 0; i--) { const p = shards[i]!; p.age += s; p.dy -= 11 * s; p.x += p.dx * s; p.y += p.dy * s; p.z += p.dz * s; if (p.y < 0 || p.age > 1) shards.splice(i, 1); }
      thick.place(lines); taut.place(tight); thin.place(fine); coil.place(coils); gulp.place(gulps); arc.place(arcs); snow.place(balls); arrow.place(ups); leaf.place(greens);
      shard.place(shards.map(p => at(p.x, p.y, p.z, [p.turn + p.age * 8, p.turn, 0], [p.size, p.size, p.size])));
      bits.frame(s);
    },
  };
}
export const tending = { live } satisfies FeatureView;
