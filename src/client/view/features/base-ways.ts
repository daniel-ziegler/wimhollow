// On trial in the lab (rules/features/base-ways.ts): the burning ground of Fire, the lights of Radiance that somebody has to fetch, and the sign below the enemy that your clone waits at.
// All three lie flat on the ground in one draw. The flames themselves, and what happens in a moment, are the effects of client/pack/.
import * as THREE from 'three';
import type { BaseWaysNews } from '../../../rules/features/base-ways';
import { LIGHTS, SIDE, TORCH } from '../../../rules/base-elements';
import { clamp } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { hueOf } from '../../pack/heat';
import { share } from '../../others';
import { heightAt } from '../mountain/ground';
import type { FeatureView, Scene } from './scene';

const MOST = 40, KIND = { fire: 0, light: 1, sign: 2, side: 3 } as const;
/** high: how far a light floats over the ground, and how high it is thrown, in tiles. big: how large it is. goes: in milliseconds, how long before its end a fire gets smaller and a light begins to blink. */
const LOOK = { high: 0.75, throws: 1.5, big: 0.44, goes: 1400, every: 110 };
const AT = new THREE.Matrix4(), TURN = new THREE.Quaternion(), PLACE = new THREE.Vector3(), SIZE = new THREE.Vector3();
/** The way to whoever looks at the picture. */
const TO_EYE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'));
const NOISE = `float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }`;

/** aOwn: what it is, how clear, one number of its own (how hot, or how much time is left), and a seed. */
function flats() {
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), own = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), uniforms = { uTime: { value: 0 } };
  flat.setAttribute('aOwn', own);
  const mesh = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
    vertexShader: 'attribute vec4 aOwn; varying vec4 vOwn; varying vec2 vAt; varying float vBig; void main() { vOwn = aOwn; vAt = position.xz; vBig = length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime; varying vec4 vOwn; varying vec2 vAt; varying float vBig; ${NOISE}
void main() {
  float d = length(vAt), a = atan(vAt.y, vAt.x), o = 0.; vec3 c = vec3(0.);
  if (vOwn.x < .5) {
    // Black earth with glowing cracks, and a bright edge that says how far it reaches.
    float ragged = .9 + .07 * cloud(vec2(a * 3. + vOwn.w, vOwn.w)) + .03 * sin(a * 9. + uTime * 2.), off = (ragged - d) * vBig, inside = smoothstep(0., .08, off), edge = inside * (1. - smoothstep(.1, .3, off));
    float crack = 1. - smoothstep(.0, .09, abs(cloud(vAt * vBig * 2.2 + vOwn.w) - .5)), beat = .6 + .4 * sin(uTime * 3. + d * 5.);
    vec3 hot = mix(vec3(1., .42, .08), vec3(1., .8, .36), vOwn.z);
    c = mix(vec3(.16, .07, .05), hot, clamp(edge + crack * beat * (.35 + .5 * vOwn.z), 0., 1.)); o = inside * mix(.62, .95, edge);
  } else if (vOwn.x < 1.5) {
    // A ring of gold to step into, which closes like a clock as its time runs out.
    float ring = 1. - smoothstep(.06, .1, abs(d - .8)), left = step(fract(a / 6.2832 + .25), vOwn.z), pool = smoothstep(.8, .1, d) * .38;
    c = mix(vec3(.94, .62, .14), vec3(1., .93, .6), ring * .7 + .2 * sin(uTime * 4. + vOwn.w)); o = max(pool, ring * mix(.25, .95, left));
  } else if (vOwn.x > 2.5) {
    // The open side to strike from: a piece of ring, from close to the enemy to where a blade still reaches. It lights up while you stand there.
    float off = abs(atan(sin(atan(vAt.x, vAt.y) - vOwn.z), cos(atan(vAt.x, vAt.y) - vOwn.z))), inside = smoothstep(0., .05, (1.05 - off) * d) * smoothstep(.3, .36, d) * (1. - smoothstep(.95, 1., d));
    float edge = inside * max(1. - smoothstep(.03, .07, (1.05 - off) * d), max(1. - smoothstep(.37, .42, d), smoothstep(.88, .92, d))), flow = .5 + .5 * sin(d * 16. + uTime * 6.);
    c = mix(vec3(.3, .12, .52), vec3(.84, .62, 1.), max(edge, flow * .35 + vOwn.w * .35)); o = max(edge * .95, inside * (.38 + .25 * vOwn.w));
  } else {
    // Two arrows of shadow, one on each side of the way through: dash here.
    float spin = uTime * 1.6, s = abs(fract((a + spin) / 6.2832 * 4.) - .5) * 2., head = smoothstep(.0, .05, .2 - abs(d - .8) - .2 * (1. - s)), rim = 1. - smoothstep(.035, .06, abs(d - .94));
    c = mix(vec3(.2, .08, .36), vec3(.78, .52, 1.), rim * .8 + head * (.45 + .35 * sin(uTime * 7.))); o = max(rim * .9, head * .92);
  }
  o *= vOwn.y; if (o < .01) discard; gl_FragColor = vec4(c, o); }` }), MOST);
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.renderOrder = 1;
  return { mesh, own, uniforms };
}
/** The lights themselves: a small star in a soft round glow, turned to the picture. */
function stars() {
  const card = new THREE.PlaneGeometry(2, 2), own = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2), uniforms = { uTime: { value: 0 } };
  card.setAttribute('aOwn', own);
  const mesh = new THREE.InstancedMesh(card, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms,
    vertexShader: 'attribute vec2 aOwn; varying vec2 vOwn, vAt; void main() { vOwn = aOwn; vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uTime; varying vec2 vOwn, vAt;
float star(vec2 p, float size) { p = abs(p) / size; return smoothstep(1., .72, pow(p.x, .6) + pow(p.y, .6)); }
void main() { float d = length(vAt), t = uTime * .9 + vOwn.y, s = sin(t) * .22, k = cos(s), n = sin(s); vec2 p = mat2(k, -n, n, k) * vAt;
  float core = 1. - smoothstep(.24, .29, d), heart = 1. - smoothstep(.1, .2, d), rays = star(p, .95), small = star(mat2(.707, -.707, .707, .707) * p, .55), glow = pow(max(0., 1. - d), 2.) * .6;
  float body = max(core, max(rays, small)), o = max(body, glow) * vOwn.x; if (o < .01) discard;
  gl_FragColor = vec4(mix(mix(vec3(1., .78, .28), vec3(1., .87, .42), body), vec3(1., .99, .9), max(heart, rays * .6)), o); }` }), MOST);
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.renderOrder = 4;
  return { mesh, own, uniforms };
}

interface Fire { id: number; x: number; z: number; reach: number; heat: number; /** What it has now, on its way there. */ shown: number; until: number; lit: number }
interface Light { id: number; x: number; z: number; from: readonly [x: number, z: number]; born: number }
function live(game: Game): Scene {
  const group = new THREE.Group(), flat = flats(), star = stars(), elements = elementsOf(game), fight = fightOf(game), fires = new Map<number, Fire>(); let lights: Light[] = [], ready: { id: number; x: number; z: number; since: number } | null = null, side: { at: readonly [id: number, x: number, z: number]; angle: number; since: number } | null = null, before = 0;
  group.add(flat.mesh, star.mesh);
  const where = (l: Light, now: number) => { const t = clamp((now - l.born) / LIGHTS.lands), go = 1 - (1 - t) ** 1.6; return { x: l.from[0] + (l.x - l.from[0]) * go, z: l.from[1] + (l.z - l.from[1]) * go, y: LOOK.high + LOOK.throws * 4 * t * (1 - t) * 0.5 + 0.06 * Math.sin(now / 300 + l.id) }; };
  return {
    group, grounded: true, early: true,
    welcome() { fires.clear(); lights = []; ready = side = null; },
    news(news) {
      const m = news as unknown as BaseWaysNews, now = performance.now();
      if (m.t === 'all') {
        for (const f of m.fires) { const was = fires.get(f.id); fires.set(f.id, { ...f, until: now + f.ms, shown: was?.shown ?? 0.3, lit: was?.lit ?? 0 }); }
        for (const id of fires.keys()) if (!m.fires.some(f => f.id === id)) fires.delete(id);
        lights = m.lights.map(l => lights.find(o => o.id === l.id) ?? { ...l, born: now - l.age });
      } else if (m.t === 'lit') { const { x, z, reach } = m; elements.drawn.push({ element: 'fire', ms: 900, draw: fx => { fx.cloud('fire', x, z, reach * 0.75, 380); fx.ring('fire', x, z, reach * 0.4, reach * 1.08, 360); } }); }
      else if (m.t === 'got') {
        const l = lights.find(o => o.id === m.id), who = m.by; if (!l) return;
        const { x, z } = l, body = () => { const p = game.people.get(who)?.shown ?? { x, z }; return { x: p.x, y: 0.75, z: p.z }; };
        elements.drawn.push({ element: 'radiance', ms: 900, draw: fx => { fx.open('radiance', () => ({ x, y: LOOK.high, z }), null, 1.1, 0.9, []); fx.strand('radiance', () => ({ x, y: LOOK.high, z }), body, { run: 100, stay: 90, go: 200, size: 0.8, bow: 0.15 }); fx.lift('radiance', body, 7, 750); } });
      } else if (m.t === 'ready') ready = m.at && { id: m.at[0], x: m.at[1], z: m.at[2], since: now };
      else if (m.t === 'side') side = m.at && { at: m.at, angle: m.angle, since: now };
      else if (m.t === 'thrown') {
        const at = ([id, x, z]: readonly [number, number, number]) => () => { const i = id ? fight.imps.get(id) : undefined; return { x: i?.x ?? x, y: 0.6, z: i?.z ?? z }; }, [, x, z] = m.from;
        elements.drawn.push({ element: 'fire', ms: 800, draw: fx => { fx.ring('fire', x, z, 0.3, TORCH.near * 1.05, 320); for (const to of m.to.slice(0, 8)) fx.strand('fire', at(m.from), at(to), { run: 130, stay: 90, go: 200, size: 1.2, bow: 0.25, many: 2 }); } });
      } else if (m.t === 'dawn') {
        const at = ([id, x, z]: readonly [number, number, number]) => () => { const i = id ? fight.imps.get(id) : undefined; return { x: i?.x ?? x, y: 0.7, z: i?.z ?? z }; };
        elements.drawn.push({ element: 'radiance', ms: 800, draw: fx => { for (const from of m.from.slice(0, 8)) if (from[0] !== m.to[0]) fx.strand('radiance', at(from), at(m.to), { run: 90, stay: 80, go: 220, size: 1.3, bow: 0.15, many: 2 }); fx.open('radiance', at(m.to), null, 1 + 0.25 * m.from.length, 1, []); } });
      } else { const [, x, z] = m.at; elements.drawn.push({ element: 'shadow', ms: 800, draw: fx => { fx.ring('shadow', x, z, 0.3, 1.9, 320); fx.lift('shadow', () => ({ x, y: 0.5, z }), 7, 650); } }); }
    },
    frame(now) {
      const ease = 1 - Math.exp(-Math.min(100, now - before) / 120); before = now; let n = 0, s = 0;
      const lay = (kind: number, x: number, z: number, size: number, clear: number, own: number, seed: number, over = 0.05) => { if (n >= MOST) return; flat.mesh.setMatrixAt(n, AT.makeScale(size, 1, size).setPosition(x, heightAt(x, z) + over, z)); flat.own.setXYZW(n++, kind, clear, own, seed); };
      for (const f of fires.values()) {
        const left = clamp((f.until - now) / LOOK.goes); f.shown += (f.reach - f.shown) * ease;
        lay(KIND.fire, f.x, f.z, f.shown * 1.08 * (0.75 + 0.25 * left), Math.min(1, left * 2.5), f.heat, f.id % 17);
        if (now >= f.lit && left > 0.05) { f.lit = now + LOOK.every; const { x, z, shown, heat } = f; elements.drawn.push({ element: 'fire', ms: LOOK.every + 500, hue: hueOf(1 + Math.floor(heat * 2.2)), draw: fx => fx.smoulder(x, z, shown * 0.86, left * share() * (0.3 + 0.6 * heat), LOOK.every + 15) }); }
      }
      for (const l of lights) {
        const at = where(l, now), age = now - l.born, there = clamp((age - LIGHTS.lands * 0.8) / 120), left = clamp(1 - (age - LIGHTS.lands) / (LIGHTS.lasts - LIGHTS.lands)), blink = (1 - left) * LIGHTS.lasts > LIGHTS.lasts - LOOK.goes ? 0.7 + 0.3 * Math.sin(now / 60) : 1;
        if (there) lay(KIND.light, l.x, l.z, LIGHTS.near * 0.95 * (0.6 + 0.4 * there), there, left, l.id % 11, 0.06);
        if (s < MOST) { const big = LOOK.big * 1.9 * (0.6 + 0.4 * clamp(age / 150)) * (1 + 0.06 * Math.sin(now / 220 + l.id)); star.mesh.setMatrixAt(s, AT.compose(PLACE.set(at.x, heightAt(at.x, at.z) + at.y, at.z), TURN.copy(TO_EYE), SIZE.set(big, big, big))); star.own.setXY(s++, blink, l.id % 7); }
      }
      if (ready) { const imp = ready.id ? fight.imps.get(ready.id) : undefined, at = ready.id ? imp : fight.boss; if (at && imp?.state !== 'dead') lay(KIND.sign, at.x, at.z, ready.id ? 1.15 : 2.5, clamp((now - ready.since) / 140), 0, 0, 0.07); }
      if (side) {
        const imp = side.at[0] ? fight.imps.get(side.at[0]) : undefined, at = side.at[0] ? imp : fight.boss, me = game.people.get(game.you)?.shown;
        if (at && imp?.state !== 'dead') {
          const here = me ? Math.atan2(me.x - at.x, me.z - at.z) - side.angle : 9, stands = Math.abs(Math.atan2(Math.sin(here), Math.cos(here))) <= SIDE.wide, big = side.at[0] ? 2.3 : 3.6, t = clamp((now - side.since) / 220);
          lay(KIND.side, at.x, at.z, big * (0.7 + 0.3 * t), t, side.angle, +stands, 0.07);
        }
      }
      flat.uniforms.uTime.value = star.uniforms.uTime.value = now / 1000 % 1000;
      flat.mesh.count = n; flat.mesh.visible = n > 0; if (n) flat.mesh.instanceMatrix.needsUpdate = flat.own.needsUpdate = true;
      star.mesh.count = s; star.mesh.visible = s > 0; if (s) star.mesh.instanceMatrix.needsUpdate = star.own.needsUpdate = true;
    },
  };
}
export const baseWays = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
