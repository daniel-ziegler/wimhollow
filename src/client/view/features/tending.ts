// What the Drizzlepot does, see rules/features/tending.ts: its water in the air (pour.ts) and its pool. And two signs that go for everybody who helps other enemies:
// leaves rise around whoever mends, and arrows climb around whoever is stronger for now.
import * as THREE from 'three';
import { DRIZZLEPOT } from '../../../rules/features/kinds/drizzlepot';
import { RAGES } from '../../../rules/features/kinds/drizzlepot-rage';
import { kindOf } from '../../../rules/features/kinds';
import type { TendNews } from '../../../rules/features/tending';
import { clamp, out3 } from '../../../rules/numbers';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import { petal } from '../face';
import { Batch, ON_GROUND } from '../ink';
import { join, part, put } from '../shapes';
import { Bits } from './bits';
import { FIGURES } from './figures';
import { fillMark, landMark } from './land-marks';
import { Pour } from './pour';
import { stripMesh, type StripMesh } from './strip';
import type { FeatureView, Scene } from './scene';
import { mouthOf } from './supporter-figures';

const TAU = Math.PI * 2, WATER = [0x6fd0e0, 0xa8e6ee, 0xe6fbfc] as const;
/** The water leaves the mouth so long before it lands, in milliseconds. */
const FLIES = DRIZZLEPOT.flies;
interface Aim { m: Extract<TendNews, { t: 'aim' }>; age: number; mark: ReturnType<typeof landMark> | null }
interface Ground { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; age: number; left: number; wide: number; seen: number; by: number; wet: number }
/** An attack of one that is the last left, with its mark on the ground and its water. */
interface Fury { m: Extract<TendNews, { t: 'rage' }>; age: number; mark: ReturnType<typeof landMark> | null; strip: StripMesh | null; pour: Pour; over: number }
/** How high the water flies that it throws up, and how much of that way each splash of it is long. */
const HIGH = 4.2, SPLASH = 0.3;
/** One for each Drizzlepot that pours. */
interface Jet { pour: Pour; to: { x: number; y: number; z: number }; drips: number }

/** A pool of water with rings that run outward, and foam in its middle while water falls in there. Its edge is never outside of the circle that slows people. uWet: from 0 to 1. */
const GROUND = /* glsl */`varying vec2 vP; uniform float uR, uAge, uShow, uSeed, uWet;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed)*43758.5); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
void main() {
  float l = length(vP), t = atan(vP.x, vP.y), px = max(fwidth(vP.x), fwidth(vP.y))*1.2;
  float d = l - uR*(.95 + .03*sin(t*5. + uSeed) + .02*sin(t*8. + 2. + uAge*.8)), k = l/uR;
  vec3 c = mix(vec3(.23, .62, .70), vec3(.38, .78, .82), smoothstep(-.42, -.40, d));
  float ring = abs(fract(l*1.15 - uAge*mix(.75, 1.9, uWet)) - .5); c = mix(c, vec3(.72, .93, .95), (1. - smoothstep(mix(.035, .07, uWet), mix(.035, .07, uWet) + px*1.4, ring))*step(.12, k)*(1. - k)*mix(1.2, 1.7, uWet));
  float foam = l - uWet*(.62 + .34*soft(vP*3.2 + vec2(0., uAge*3.)) + .2*soft(vP*7. - uAge*2.)); c = mix(c, vec3(.93, 1., .99), 1. - smoothstep(-px, px, foam));
  c = mix(c, vec3(.62, .90, .93), (1. - smoothstep(-px, px, foam + .16))*smoothstep(.52, .56, soft(vP*8. + vec2(uAge*2.5, 0.))));
  c = mix(c, vec3(.90, .99, .98), smoothstep(-.1 - px, -.1, d));
  gl_FragColor = vec4(c, .88*uShow*(1. - smoothstep(-px, 0., d)));
  #include <colorspace_fragment>
}`;
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const groundPaint = (seed: number) => new THREE.ShaderMaterial({
  transparent: true, ...ON_GROUND, fragmentShader: GROUND,
  vertexShader: 'varying vec2 vP; uniform float uR; void main() { vP = position.xz*(uR + .1); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP.x, 0., vP.y, 1.); }',
  uniforms: { uR: { value: 0.01 }, uAge: { value: 0 }, uShow: { value: 1 }, uSeed: { value: seed }, uWet: { value: 0 } },
});
const leafShape = () => join([part(put(petal(8, 6), [0, 0, 0], [0, 0, 0], [0.075, 0.28, 0.035]), 0x7cc25a), part(put(petal(5, 5), [0, 0.03, 0.02], [0, 0, 0], [0.02, 0.21, 0.03]), 0xe6f6b0)]);
/** An arrow that points up, thick enough to be seen from every side. */
const arrowShape = () => join([-1, 1].map(s => part(put(new THREE.CapsuleGeometry(0.036, 0.13, 3, 8), [s * 0.052, 0, 0], [0, 0, s * 0.78]), 0xff9a3c)));

function live(game: Game): Scene {
  const group = new THREE.Group(), bits = new Bits(), aims = new Map<number, Aim>(), grounds = new Map<number, Ground>(), jets = new Map<number, Jet>(), falling: Jet[] = [], newest = new Map<number, number>(), furies = new Map<number, Fury>();
  const strong = new Map<number, { age: number; left: number }>(), leaves: { on: number; age: number; way: number }[] = [];
  const leaf = new Batch(leafShape(), true), arrow = new Batch(arrowShape(), true);
  group.add(bits.mesh, leaf.group, arrow.group);
  const at = (x: number, y: number, z: number, turn: number, size: number, thick = size) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(turn ? 0.4 : 0, turn, 0, 'YXZ')), new THREE.Vector3(Math.max(0.001, size), Math.max(0.001, size), Math.max(0.001, thick)));
  const sizeOf = (imp: SeenImp) => kindOf(imp).power?.size ?? 1;
  const lift = (id: number) => { const a = aims.get(id); if (a) { if (a.mark) { group.remove(a.mark); a.mark.material.dispose(); } aims.delete(id); } };
  const unmark = (f: Fury) => { if (f.mark) { group.remove(f.mark); f.mark.material.dispose(); f.mark = null; } if (f.strip) { group.remove(f.strip); f.strip.geometry.dispose(); f.strip.material.dispose(); f.strip = null; } };
  const ends = (id: number) => { const f = furies.get(id); if (f) { unmark(f); group.remove(f.pour.group); f.pour.free(); furies.delete(id); } };
  const dry = (id: number) => { const g = grounds.get(id); if (g) { group.remove(g.mesh); g.mesh.material.dispose(); grounds.delete(id); } };
  const shut = (j: Jet) => { group.remove(j.pour.group); j.pour.free(); };
  /** It lets go of the mouth. What is in the air still comes down. */
  const lets = (by: number) => { const j = jets.get(by); if (j) { j.pour.stop(); falling.push(j); jets.delete(by); } };
  /** Its water is on the way there, or flows. */
  const flows = (from: SeenImp, to: { x: number; z: number }, head: number, seconds: number) => {
    let j = jets.get(from.id);
    // The next one gets water of its own.
    if (j && (j.to.x !== to.x || j.to.z !== to.z)) { lets(from.id); j = undefined; }
    if (!j) { const pour = new Pour(); group.add(pour.group); jets.set(from.id, j = { pour, to: { x: to.x, y: 0.06, z: to.z }, drips: 0 }); }
    j.pour.frame(seconds, mouthOf(from), j.to, head, sizeOf(from));
    return j;
  };
  return {
    group, first: () => { const p = new Pour(); p.group.visible = true; return [p.group]; },
    welcome() { for (const id of [...furies.keys()]) ends(id); for (const id of [...aims.keys()]) lift(id); for (const id of [...grounds.keys()]) dry(id); for (const j of [...jets.values(), ...falling.splice(0)]) shut(j); jets.clear(); newest.clear(); strong.clear(); leaves.length = 0; },
    news(news) {
      const m = news as TendNews;
      switch (m.t) {
        case 'aim': { lift(m.id); const mark = m.harms ? landMark('plain', m.x, m.z, m.wide) : null; if (mark) group.add(mark); aims.set(m.id, { m, age: 0, mark }); break; }
        case 'rage': {
          ends(m.id);
          const pour = new Pour(), strip = m.shape === 'lane' ? stripMesh(m.long) : null, mark = strip ? null : landMark('plain', m.x, m.z, m.wide);
          if (strip && m.shape === 'lane') { const u = strip.material.uniforms; u.uLong!.value = m.long; u.uWide!.value = m.wide; u.uBox!.value = 1; strip.position.set(m.x, 0.03, m.z); strip.rotation.y = m.way; strip.visible = true; group.add(strip); }
          if (mark) group.add(mark);
          group.add(pour.group); furies.set(m.id, { m, age: 0, mark, strip, pour, over: -1 });
          break;
        }
        case 'landed': { const a = aims.get(m.id); lift(m.id); if (a) { bits.throw('drop', 15, a.m.x, a.m.z, 0, Math.PI, 5, WATER, 0.3, 0.4); bits.throw('drop', 6, a.m.x, a.m.z, 0, Math.PI, 2, WATER, 0.9, 0.3); } break; }
        case 'patch': {
          const was = grounds.get(m.id);
          if (was) { was.wide = m.wide; was.left = m.left / 1000; break; }
          const mesh = new THREE.Mesh(FLAT, groundPaint(m.id % 6)); mesh.position.set(m.x, 0.045, m.z); newest.set(m.by, m.id); mesh.renderOrder = -9; mesh.frustumCulled = false; group.add(mesh);
          grounds.set(m.id, { mesh, age: 0, left: m.left / 1000, wide: m.wide, seen: 0.1, by: m.by, wet: 0 });
          break;
        }
        case 'gone': dry(m.id); break;
        case 'mend': for (const on of m.to) for (let i = 0; i < 2; i++) leaves.push({ on, age: -0.18 * i, way: Math.random() * TAU }); break;
        case 'strong': { const was = strong.get(m.imp), o = fightOf(game).imps.get(m.imp); if (!was && o) bits.throw('drop', 9, o.x, o.z, 0, Math.PI, 2.2, WATER, FIGURES[o.kind].tall * 0.8 * sizeOf(o), 0.25); strong.set(m.imp, { age: was?.age ?? 0, left: Math.max(m.ms / 1000, was?.left ?? 0) }); break; }
      }
    },
    frame(_now, elapsed) {
      const s = Math.min(elapsed, 100) / 1000, { imps } = fightOf(game), ups: THREE.Matrix4[] = [], greens: THREE.Matrix4[] = [], pours = new Set<number>();
      for (const [id, a] of aims) {
        const { m } = a, q = (a.age += s) * 1000 / m.ms, from = imps.get(m.by);
        // A blow stopped it, or the news of its landing is lost.
        if (q > 1.6 || (a.age > 0.1 && q < 1 && from?.state !== 'swell')) { lift(id); continue; }
        if (a.mark) fillMark(a.mark, q, Math.min(1, a.age / 0.12), a.age);
        const flown = 1 - (m.ms - a.age * 1000) / FLIES;
        if (from && flown > 0) { pours.add(m.by); flows(from, m, Math.min(1, flown), s); }
      }
      for (const [id, f] of furies) {
        const { m, pour } = f, q = (f.age += s) * 1000 / m.ms, from = imps.get(m.by), show = Math.min(1, f.age / 0.12), k = from ? sizeOf(from) : 1;
        // What it has thrown comes down whatever happens to it. The others end with it, or with a stun.
        if (m.shape !== 'fall' && f.over < 0 && (!from || from.state === 'dead' || from.state === 'stunned')) { if (q < 1) { ends(id); continue; } f.over = 0; pour.stop(); }
        if (f.mark) fillMark(f.mark, q, show, f.age);
        if (f.strip) { const u = f.strip.material.uniforms; u.uFill!.value = Math.min(1, q); u.uShow!.value = show; u.uAge!.value = f.age; }
        const since = f.age - m.ms / 1000;
        if (m.shape === 'fall') {
          const to = { x: m.x, y: 0.06, z: m.z };
          if (q < 1) pour.frame(s, from ? mouthOf(from) : null, to, Math.min(0.99, q * (1 + SPLASH) - SPLASH * 0.2), 1.5, { rise: HIGH, fat: 1.9, tail: q * (1 + SPLASH) - SPLASH * 1.2 });
          else {
            if (f.mark) { unmark(f); pour.stop(); bits.throw('drop', 22, m.x, m.z, 0, Math.PI, 5.5, WATER, 0.4, 0.5); }
            if (!pour.bursts(since, m, m.wide)) ends(id);
          }
        } else if (since >= 0 && m.shape === 'burst') {
          if (f.mark) { unmark(f); bits.throw('drop', 40, m.x, m.z, 0, Math.PI, 8, WATER, 0.5, 0.8); }
          if (!pour.bursts(since, m, m.wide)) ends(id);
        } else if (since >= 0 && m.shape === 'lane') {
          const flows = m.flows / 1000, to = { x: m.x + Math.sin(m.way) * m.long, y: 0.25, z: m.z + Math.cos(m.way) * m.long };
          if (f.over < 0 && since > flows) { f.over = 0; pour.stop(); }
          if (f.strip && since > flows) unmark(f);
          if (!pour.frame(s, from && f.over < 0 ? mouthOf(from) : null, to, Math.min(1, since / 0.1), 1.7, { rise: 0.12, fat: 2.5 * Math.min(1.25, k) })) { ends(id); continue; }
          if (f.over < 0) for (let n = 0; n < 2; n++) { const a = 0.3 + Math.random() * 0.7; bits.throw('drop', 1, m.x + Math.sin(m.way) * m.long * a, m.z + Math.cos(m.way) * m.long * a, m.way, 0.9, 4.5, WATER, 0.5, 0.4); }
        }
      }
      // One that has changed is so full that it keeps running over.
      for (const o of imps.values()) if (o.kind === 'drizzlepot' && o.form === RAGES && o.state !== 'dead' && Math.random() < s * (o.state === 'brace' ? 60 : 9)) { const mouth = mouthOf(o); bits.throw('drop', o.state === 'brace' ? 2 : 1, mouth.x, mouth.z, 0, Math.PI, o.state === 'brace' ? 2.6 : 1.2, WATER, mouth.y, 0.25); }
      for (const [id, g] of grounds) {
        g.age += s; g.left -= s;
        if (g.left < -1) { dry(id); continue; }
        g.seen += (g.wide - g.seen) * Math.min(1, s * 7);
        const from = imps.get(g.by), on = !!from && from.form !== RAGES && (from.state === 'toot' || (from.state === 'swell' && g.age < 0.4)) && !pours.has(g.by) && newest.get(g.by) === id && g.age < DRIZZLEPOT.pours / 1000 + 0.3, { x, z } = g.mesh.position;
        if (on) {
          pours.add(g.by); const j = flows(from, g.mesh.position, 1, s);
          for (j.drips += s * 34; j.drips >= 1; j.drips--) bits.throw('drop', 1, x, z, 0, Math.PI, 3.4, WATER, 0.25, 0.35);
        }
        g.wet += ((on || falling.some(j => j.pour.lands && j.to.x === x && j.to.z === z) ? 1 : 0) - g.wet) * Math.min(1, s * 9);
        const u = g.mesh.material.uniforms; u.uR!.value = g.seen; u.uAge!.value = g.age; u.uShow!.value = clamp(g.left / 0.5); u.uWet!.value = g.wet;
      }
      for (const by of [...jets.keys()]) if (!pours.has(by)) lets(by);
      for (let i = falling.length - 1; i >= 0; i--) { const j = falling[i]!; if (!j.pour.frame(s, null, j.to, 0, 1)) { shut(j); falling.splice(i, 1); } }
      for (const [id, t] of strong) {
        const o = imps.get(id); t.age += s; t.left -= s;
        if (!o || o.state === 'dead' || t.left < 0) { strong.delete(id); continue; }
        const { wide, tall } = FIGURES[o.kind], k = sizeOf(o), show = clamp(t.left / 0.3) * clamp(t.age / 0.15);
        // Three pairs of arrows climb as it begins. As long as it lasts, only one smaller pair does, and they always look at the camera.
        for (let i = 0; i < 3; i++) { const q = (t.age * 0.85 + i / 3) % 1, a = i / 3 * TAU + 0.5, r = wide * k + 0.14, size = (i ? 1.25 * clamp((1.3 - t.age) / 0.3) : 0.95) * show * Math.min(1, Math.sin(q * Math.PI) * 2.2); for (const up of [0, 0.13]) ups.push(at(o.x + Math.sin(a) * r, (0.15 + q * tall * 0.85) * k + up, o.z + Math.cos(a) * r, 0, size)); }
      }
      for (let i = leaves.length - 1; i >= 0; i--) {
        const l = leaves[i]!, o = imps.get(l.on), q = (l.age += s) / 0.9;
        if (!o || q >= 1) { leaves.splice(i, 1); continue; }
        if (q < 0) continue;
        const { wide, tall } = FIGURES[o.kind], k = sizeOf(o), a = l.way + q * 3, r = (wide + 0.15) * k;
        greens.push(at(o.x + Math.sin(a) * r, 0.1 + out3(q) * tall * k, o.z + Math.cos(a) * r, a + Math.PI / 2, 1.15 * (1 - q ** 3), 1.15));
      }
      arrow.place(ups); leaf.place(greens); bits.frame(s);
    },
  };
}
export const tending = { live } satisfies FeatureView;
