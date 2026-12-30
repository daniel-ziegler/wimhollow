// How a Healer imp mends (rules/features/healer.ts). The new one: a vine of light from the bud of its staff to whoever it mends, along which every beat runs like a swallow,
// rings that rise around that friend, and a camomile that opens on the ground before it mends all in there at once. A green number over each says how much they got.
// The one before, for comparing: a wreath of leaves closes around the feet of whoever is next, and flies up when it is done.
import * as THREE from 'three';
import type { HealerNews } from '../../../rules/features/healer';
import { kindOf } from '../../../rules/features/kinds';
import { clamp, out3, smooth, whole } from '../../../rules/numbers';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import { petal } from '../face';
import { Batch, ON_GROUND } from '../ink';
import { bare, join, part, put } from '../shapes';
import { aboveYou } from '../mountain/ground';
import { barHeight } from './bar-height';
import { FIGURES } from './figures';
import { tipOf } from './mender-figure';
import type { FeatureView, Scene } from './scene';

const LEAVES = 9, FLIES = 0.85, TAU = Math.PI * 2;
interface Wreath { on: number; age: number; takes: number }
/** A leaf with a pale rib, along +y from 0. */
const leaf = () => join([part(put(petal(8, 6), [0, 0, 0], [0, 0, 0], [0.085, 0.34, 0.035]), 0x7cc25a), part(put(petal(5, 5), [0, 0.03, 0.02], [0, 0, 0], [0.022, 0.26, 0.03]), 0xe6f6b0)]);

/** In tiles: how far the vine rises between its ends, and half its width. GROWS, FADES and WAVE: seconds until it gets there, until it is gone, and for a beat to run along it. LOST: without news for so long it ends by itself. */
const RISES = 0.75, WIDE = 0.52, PARTS = 26, GROWS = 0.2, FADES = 0.22, WAVE = 0.42, LOST = 1.4;
/** From the ground to the camera, which never turns. */
const TO_CAMERA = new THREE.Vector3(0.5, 0.75, 0.55).normalize();
interface Vine { mesh: ReturnType<typeof vine>; on: number; since: number; age: number; beat: number; ends: number; x: number; y: number; z: number }
function vine() {
  const g = new THREE.BufferGeometry(), uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= PARTS; i++) { uv.push(i / PARTS, -1, i / PARTS, 1); if (i < PARTS) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((PARTS + 1) * 6), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uAge: { value: 0 }, uLong: { value: 1 }, uWave: { value: -1 }, uHead: { value: 0 }, uShow: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main() { vP = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    // Two shoots that wind around each other, with a line of ink, and light between them. A leaf grows out of one or the other at every turn.
    fragmentShader: /* glsl */`varying vec2 vP; uniform float uAge, uLong, uWave, uHead, uShow;
void main() {
  if (vP.x > uHead) discard;
  float s = vP.x*uLong, px = fwidth(vP.y)*1.1, wave = uWave < 0. ? 0. : exp(-pow((s - uWave*uLong)/.5, 2.)), ends = smoothstep(0., .35, s)*smoothstep(0., .3, uLong - s);
  float turn = s*4.2 - uAge*5., off = (.24 + .16*wave)*ends, thick = .15 + .07*wave;
  float a = abs(vP.y - off*sin(turn)) - thick, b = abs(vP.y + off*sin(turn)) - thick;
  float cell = turn/3.14159 - .5, f = fract(cell) - .5, side = mod(floor(cell), 2.) < .5 ? 1. : -1.;
  float grown = abs(f + .16)*2.1 + abs(vP.y*side - (.46 + .1*wave))*2.6 - .64*ends;
  float shoots = min(a, b), d = min(shoots, grown*.35);
  float glow = (1. - smoothstep(.0, .6 + .3*wave, abs(vP.y)))*(.5 + .45*wave);
  vec3 c = mix(vec3(.42, .78, .22), vec3(.86, 1., .45), clamp(step(shoots, -.035)*.75 + wave, 0., 1.));
  c = mix(c, vec3(.10, .32, .20), smoothstep(-.06 - px, -.06, d)*(1. - .5*wave));
  float solid = 1. - smoothstep(-px, 0., d);
  gl_FragColor = vec4(mix(vec3(.86, 1., .55), c, solid), max(solid, glow)*uShow);
  #include <colorspace_fragment>
}` }));
  mesh.frustumCulled = false; mesh.renderOrder = 6;
  return mesh;
}

/** The camomile on the ground: its petals grow outward until it mends, then it flares up and a wave runs out over it. uFull: from 0 to 1. uGone: seconds since it mended, or -1. */
const FLAT = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), AFTER = 0.6;
const flower = () => new THREE.ShaderMaterial({ transparent: true, ...ON_GROUND, uniforms: { uR: { value: 1 }, uFull: { value: 0 }, uGone: { value: -1 }, uShow: { value: 1 } },
  vertexShader: 'varying vec2 vP; uniform float uR; void main() { vP = position.xz*(uR + .3); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP.x, 0., vP.y, 1.); }',
  fragmentShader: /* glsl */`varying vec2 vP; uniform float uR, uFull, uGone, uShow;
void main() {
  float l = length(vP), px = fwidth(l)*1.2, t = atan(vP.x, vP.y), n = 14., f = abs(fract((t/6.2831853 + .5)*n) - .5)*2.;
  // Every petal is round at its end and has a line on both sides.
  float grown = uR*mix(.24, 1., uFull), edge = grown*(1. - .13*f*f*f), heart = uR*.2;
  float petals = l - edge, rib = f - (.86 + .1*l/uR);
  vec3 c = mix(vec3(1., .99, .90), vec3(.88, .95, .74), smoothstep(-.03, .03, rib));
  float a = .62*(1. - smoothstep(-px, 0., petals));
  c = mix(c, vec3(.45, .74, .28), smoothstep(-.1 - px, -.1, petals)); a = max(a, .95*smoothstep(-.1 - px, -.1, petals)*(1. - smoothstep(-px, 0., petals)));
  if (l < heart) { c = mix(vec3(.96, .74, .25), vec3(.85, .56, .16), smoothstep(heart - .09 - px, heart - .09, l)); a = .85; }
  // How far it reaches shows from the start.
  float rim = 1. - smoothstep(.045, .045 + px, abs(l - uR + .05)); c = mix(c, vec3(.45, .74, .28), rim); a = max(a, rim*.9);
  if (uGone >= 0.) { float q = uGone/${AFTER.toFixed(2)}, w = uR*(1. - (1. - q)*(1. - q)*(1. - q)), ring = 1. - smoothstep(.16, .16 + px*2., abs(l - w)); c = mix(mix(c, vec3(.86, 1., .55), .7*(1. - q)), vec3(1., 1., .86), ring); a = max(a*(1. - q), ring*(1. - q*q)); }
  gl_FragColor = vec4(c, a*uShow*(1. - smoothstep(uR, uR + px, l)));
  #include <colorspace_fragment>
}` });
interface Bloom { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; age: number; takes: number; gone: number }

/** Green numbers. ADDS: what comes this soon after makes one number, in seconds. */
const STAYS = 1.1, ADDS = 0.55;
interface Count { on: number; much: number; age: number; x: number; y: number; z: number; big: boolean; sprite: THREE.Sprite }
/** Rings that rise around whoever is mended. */
interface Lift { on: number; age: number; big: boolean }

function live(game: Game): Scene {
  const group = new THREE.Group(), batch = new Batch(leaf()), wreaths = new Map<number, Wreath>(), flights: { on: number; age: number }[] = [];
  const vines = new Map<number, Vine>(), blooms = new Map<number, Bloom>(), counts: Count[] = [], lifts: Lift[] = [], words = new Map<string, THREE.SpriteMaterial>();
  const rings = new Batch(join([bare(part(new THREE.TorusGeometry(1, 0.07, 8, 36).rotateX(Math.PI / 2), 0xc6f27a))]), true);
  group.add(batch.group, rings.group);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), next = new THREE.Vector3(), side = new THREE.Vector3();
  const at = (x: number, y: number, z: number, turn: number, tip: number, size: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, 0, 'YXZ')), new THREE.Vector3().setScalar(Math.max(0.001, size)));
  const sizeOf = (imp: SeenImp) => kindOf(imp).power?.size ?? 1;
  /** On the mountain everything goes up and down with the ground. */
  const up = (x: number, z: number) => (game.land.beyond(x, z) ? aboveYou(x, z) : 0);
  const cut = (by: number) => { const v = vines.get(by); if (v) { group.remove(v.mesh); v.mesh.geometry.dispose(); v.mesh.material.dispose(); vines.delete(by); } };
  const wilt = (by: number) => { const f = blooms.get(by); if (f) { group.remove(f.mesh); f.mesh.material.dispose(); blooms.delete(by); } };
  const written = (text: string) => {
    let paint = words.get(text);
    if (!paint) {
      const c = document.createElement('canvas'), pen = c.getContext('2d')!; c.width = 192; c.height = 96;
      pen.font = '800 70px Nunito, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
      pen.lineWidth = 17; pen.strokeStyle = '#17402a'; pen.strokeText(text, 96, 50); pen.fillStyle = '#b8f56e'; pen.fillText(text, 96, 50);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      words.set(text, paint = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
    }
    return paint;
  };
  const count = (on: number, much: number, big: boolean) => {
    const imp = fightOf(game).imps.get(on);
    if (!imp || much <= 0) return;
    lifts.push({ on, age: 0, big }); if (big) lifts.push({ on, age: -0.12, big });
    const had = counts.find(c => c.on === on && c.age < ADDS);
    if (had) { had.much += much; had.big ||= big; had.sprite.material = written(`+${Math.max(1, whole(had.much))}`); return; }
    const sprite = new THREE.Sprite(written(`+${Math.max(1, whole(much))}`)); sprite.renderOrder = 8; group.add(sprite);
    counts.push({ on, much, age: 0, x: imp.x, y: barHeight(imp), z: imp.z, big, sprite });
  };
  return {
    group,
    welcome() { wreaths.clear(); flights.length = lifts.length = 0; for (const by of [...vines.keys()]) cut(by); for (const by of [...blooms.keys()]) wilt(by); for (const c of counts.splice(0)) group.remove(c.sprite); },
    news(news) {
      const m = news as HealerNews;
      switch (m.t) {
        case 'lights': wreaths.set(m.by, { on: m.on, age: 0, takes: m.ms / 1000 }); break;
        case 'healed': wreaths.delete(m.by); if (m.on !== undefined) flights.push({ on: m.on, age: 0 }); break;
        case 'beat': {
          let v = vines.get(m.by);
          if (!v || v.ends >= 0) { cut(m.by); const mesh = vine(); mesh.visible = false; group.add(mesh); vines.set(m.by, v = { mesh, on: m.on, since: 0, age: 0, beat: 9, ends: -1, x: NaN, y: 0, z: 0 }); }
          v.on = m.on; v.age = 0;
          if (m.much) { v.beat = 0; count(m.on, m.much, false); }
          break;
        }
        case 'ends': { const v = vines.get(m.by); if (v && v.ends < 0) v.ends = 0; const f = blooms.get(m.by); if (f && f.gone < 0) wilt(m.by); break; }
        case 'warns': {
          wilt(m.by);
          const mesh = new THREE.Mesh(FLAT, flower()), imp = fightOf(game).imps.get(m.by); mesh.material.uniforms.uR!.value = m.wide; mesh.position.set(imp?.x ?? 0, 0.045, imp?.z ?? 0); mesh.renderOrder = -9; mesh.frustumCulled = false; mesh.visible = !!imp; group.add(mesh);
          blooms.set(m.by, { mesh, age: 0, takes: m.ms / 1000, gone: -1 });
          break;
        }
        case 'pulse': { const f = blooms.get(m.by); if (f) f.gone = 0; for (const [on, much] of m.to) count(on, much, true); break; }
      }
    },
    frame(_now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000, places: THREE.Matrix4[] = [], around: THREE.Matrix4[] = [], { imps } = fightOf(game);
      for (const [by, v] of vines) {
        const from = imps.get(by), to = imps.get(v.on);
        v.since += seconds; v.age += seconds; v.beat += seconds;
        if (v.ends < 0 && (!from || !to || from.state === 'hurt' || from.state === 'dead' || from.state === 'stunned' || v.age > LOST)) v.ends = 0;
        if (v.ends >= 0) v.ends += seconds;
        if (!from || !to || v.ends > FADES) { cut(by); continue; }
        const tip = tipOf(from), y = FIGURES[to.kind].tall * 0.5 * sizeOf(to) + up(to.x, to.z), k = Number.isNaN(v.x) ? 1 : Math.min(1, seconds * 14);
        // When it goes over to somebody else it swings there.
        if (k === 1) { v.x = to.x; v.y = y; v.z = to.z; } else { v.x += (to.x - v.x) * k; v.y += (y - v.y) * k; v.z += (to.z - v.z) * k; }
        a.set(tip.x, tip.y, tip.z); b.set(v.x, v.y, v.z);
        const long = a.distanceTo(b), rise = RISES * clamp(long / 4), where = v.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
        const spot = (t: number, out: THREE.Vector3) => { out.lerpVectors(a, b, t); out.y += rise * 4 * t * (1 - t); return out; };
        for (let i = 0; i <= PARTS; i++) { const t = i / PARTS; spot(t, p); spot(t + 0.01, next).sub(p); side.crossVectors(next, TO_CAMERA).normalize().multiplyScalar(WIDE); where.setXYZ(i * 2, p.x - side.x, p.y - side.y, p.z - side.z); where.setXYZ(i * 2 + 1, p.x + side.x, p.y + side.y, p.z + side.z); }
        where.needsUpdate = true; v.mesh.visible = true;
        const u = v.mesh.material.uniforms; u.uAge!.value = v.since; u.uLong!.value = long; u.uHead!.value = clamp(v.since / GROWS); u.uWave!.value = v.beat < WAVE ? v.beat / WAVE : -1; u.uShow!.value = v.ends < 0 ? 1 : 1 - clamp(v.ends / FADES);
      }
      for (const [by, f] of blooms) {
        const from = imps.get(by), u = f.mesh.material.uniforms;
        f.age += seconds; if (f.gone >= 0) f.gone += seconds;
        // A hit stopped it, or the news of it is lost.
        if (f.gone > AFTER || (f.gone < 0 && (!from || f.age > f.takes + 0.6 || (f.age > 0.35 && from.state !== 'swell')))) { wilt(by); continue; }
        if (from && f.gone < 0) { f.mesh.position.set(from.x, 0.045 + up(from.x, from.z), from.z); }
        u.uFull!.value = smooth(clamp(f.age / f.takes)); u.uGone!.value = f.gone; u.uShow!.value = clamp(f.age / 0.12);
      }
      for (let i = lifts.length - 1; i >= 0; i--) {
        const l = lifts[i]!, imp = imps.get(l.on), q = (l.age += seconds) / (l.big ? 0.8 : 0.65);
        if (!imp || q >= 1) { lifts.splice(i, 1); continue; }
        if (q < 0) continue;
        const { wide, tall } = FIGURES[imp.kind], k = sizeOf(imp), r = (wide + (l.big ? 0.4 : 0.22)) * k * Math.min(1, q * 6) * (1 - 0.35 * q);
        around.push(new THREE.Matrix4().makeScale(r, Math.max(0.001, (1 - q) * 1.2), r).setPosition(imp.x, 0.08 + out3(q) * tall * k + up(imp.x, imp.z), imp.z));
      }
      for (let i = counts.length - 1; i >= 0; i--) {
        const c = counts[i]!, imp = imps.get(c.on), q = (c.age += seconds) / STAYS;
        if (q >= 1) { group.remove(c.sprite); counts.splice(i, 1); continue; }
        if (imp && imp.state !== 'dead') { c.x = imp.x; c.y = barHeight(imp) + up(imp.x, imp.z); c.z = imp.z; }
        const size = (c.big ? 0.78 : 0.56) * Math.min(1, 0.4 + q * 7) * (1 - smooth(clamp((q - 0.75) / 0.25)));
        c.sprite.position.set(c.x + 0.34, c.y + 0.25 + 0.5 * out3(q), c.z - 0.3); c.sprite.scale.set(size * 2, size, 1);
      }
      for (const [by, w] of wreaths) {
        const imp = imps.get(w.on), from = imps.get(by);
        w.age += seconds;
        // A hit stopped it, or it is gone.
        if (!imp || !from || w.age > w.takes + 0.5 || (w.age > 0.35 && from.state !== 'swell')) { wreaths.delete(by); continue; }
        const q = clamp(w.age / w.takes), wide = FIGURES[imp.kind].wide + 0.75 - 0.5 * q;
        for (let i = 0; i < LEAVES; i++) { const a = i / LEAVES * TAU + w.age * 1.6; places.push(at(imp.x + Math.sin(a) * wide, 0.04, imp.z + Math.cos(a) * wide, a, 1.1 - 0.9 * q, clamp(w.age / 0.15) * (0.75 + 0.35 * q))); }
      }
      for (let k = flights.length - 1; k >= 0; k--) {
        const f = flights[k]!, imp = imps.get(f.on), q = (f.age += seconds) / FLIES;
        if (!imp || q >= 1) { flights.splice(k, 1); continue; }
        const { wide, tall } = FIGURES[imp.kind];
        for (let i = 0; i < LEAVES; i++) { const a = i / LEAVES * TAU + f.age * 5 + 2, r = wide + 0.25; places.push(at(imp.x + Math.sin(a) * r, 0.05 + out3(q) * tall * (0.75 + 0.25 * (i % 3)), imp.z + Math.cos(a) * r, a + Math.PI / 2, 0.5, 1.1 * (1 - q ** 3))); }
      }
      batch.place(places); rings.place(around);
    },
  };
}
export const healer = { live } satisfies FeatureView;
