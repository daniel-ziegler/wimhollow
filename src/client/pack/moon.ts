// The beam of life: a quiet green flame that lies on its side and streams along, with soft pulses that run through it. Where it arrives it goes on around whoever
// it reaches, as one light: it opens from the side where the beam comes in, and flows on the same way.
import * as THREE from 'three';
import { linear, NOISE } from './field';
import { LOOK, type Paint, type Stuff } from './look';
import { fades } from '../others';

/** `uNear`: how far toward the camera it is drawn, so that a body covers it or doesn't. */
const VERTEX = /* glsl */`uniform vec3 uAt, uA, uB; uniform vec4 uBox; uniform float uNear; out vec2 vAt; out float vHigh;
void main() { vAt = mix(uBox.xz, uBox.yw, uv); vec3 at = uAt + uA*vAt.x + uB*vAt.y; vHigh = at.y; vec4 v = viewMatrix*vec4(at, 1.); v.z += uNear; gl_Position = projectionMatrix*v; }`;
const HEAD = /* glsl */`precision highp float; in vec2 vAt; out vec4 o; ${NOISE}
uniform float uTime, uWide, uRise, uTall, uRough, uGrain, uCore, uFlat, uSolid, uGlow; uniform vec3 uColors[4], uLight;
vec3 flame(float x) { const float e = .025; vec3 f = mix(mix(mix(uColors[0], uColors[1], smoothstep(.36 - e, .36 + e, x)), uColors[2], smoothstep(.62 - e, .62 + e, x)), uColors[3], smoothstep(.98 - e, .98 + e, x));
  vec3 s = mix(mix(mix(uColors[0], uColors[1], smoothstep(.2, .5, x)), uColors[2], smoothstep(.45, .85, x)), uColors[3], smoothstep(.8, 1.3, x)); return mix(s, f, uFlat); }
void put(float x, float light) { float a = mix(smoothstep(.05, .27, x), smoothstep(.105, .155, x), uFlat)*uSolid; x = x < .36 ? x : .36 + (x - .36)*uCore;
  o = vec4(screen(flame(x))*a + uLight*light*(1. - .75*a), a); if (o.a < .004 && light < .004) discard; }
`;
const BEAM = `${HEAD}${/* glsl */`
uniform float uHead, uTail, uFull, uUp, uSway, uThere, uWave, uSwell, uSteady;
void main() {
  float u = vAt.x, y = vAt.y, t = uTime, g = uGrain, x = 0.;
  y -= uSway*uWide*(sin(u*1.7 - t*2.6)*.5 + sin(u*3.1 - t*4.4 + 1.)*.25)*smoothstep(0., 1.2, u)*smoothstep(0., 1.2, uFull - u);
  float cap = sqrt(clamp(min((uHead - u)/mix(.45, .2, uThere), (u - uTail)/.3), 0., 1.));
  // The pulses are mostly light, and hardly wider than the beam.
  float beat = pow(.5 + .5*cos(6.28318*(u*.55*g - t*2.1)), 3.)*(1. - uSteady), wave = uWave < 0. ? 0. : exp(-(u - uWave)*(u - uWave)*5./max(1., uSwell*.4));
  float w = max(.001, uWide*(.6 + .4*smoothstep(0., .9, u))*cap*(1. + .1*beat + .35*uSwell*wave)), v = y/w, high = v*(uUp < 0. ? -1. : 1.);
  if (cap > 0.) { float s = high > 0. ? high/(1. + .45*uRise*uTall) : -high; vec2 q = vec2(u*1.5*g - t*4.4, y/uWide*.8*g - t*.7*uRise*sign(uUp)); float n = fb(q + (ns(q*1.3 + 4.) - .5)*.8);
    x = 1.22*(1. - pow(s, 1.25)) - uRough*(n - .25)*(.35 + 1.2*s) + (.3*beat + .4*min(uSwell, 1.5)*wave)*max(0., 1. - s); }
  float out1 = max(0., max(uTail - u, u - uHead)), d = length(vec2(out1, y))/uWide;
  put(x, uGlow*(1. + .35*beat + min(uSwell, 2.)*wave)*(.24*exp(-d*d*.3) + .06*exp(-d*d*.08))*smoothstep(0., .4, uHead - uTail)*max(0., 1. - d*d/16.));
}`}`;
/** `uFrom`: the side where the beam comes in. */
const AROUND = `${HEAD}${/* glsl */`
in float vHigh; uniform vec2 uFrom, uR; uniform float uOpen, uLeft, uBeat;
void main() {
  vec2 p = vAt/uR; float r = length(p), t = uTime, side = r > .001 ? dot(p/r, uFrom) : 0., on = -dot(p, uFrom);
  // Drawn out toward the beam, so that the two are one shape, and with licks at the top.
  float s = r/(1. + .3*pow(max(0., side), 5.) + .22*uRise*uTall*max(0., p.y)*(.5 + ns(vec2(p.x*2.4*uGrain, t*2.2))));
  float shown = smoothstep(1.1, 0., on + 1.5 - 2.6*uOpen)*uLeft*smoothstep(.06, .4, vHigh); // It is gone before the ground.
#ifdef FRONT
  put(0., uGlow*shown*(.42 + .14*uBeat)*exp(-r*r*2.6)*max(0., 1. - r*r/3.));
#else
  vec2 q = p*1.7*uGrain + uFrom*t*2.2 - vec2(0., t*.9*uRise); float n = fb(q + (ns(q*1.3 + 4.) - .5)*.8);
  // Softer than the beam: it thins out toward its edge, and has no dark rim.
  float x = 1.25*(1. - s*s) - uRough*(n - .25)*(.3 + 1.1*s) + .1*uBeat - (1. - shown)*1.2, a = uSolid*shown*(.62*smoothstep(.04, .2, x) + .25*smoothstep(.4, .5, x)), light = uGlow*shown*(.42 + .12*uBeat)*exp(-r*r*.95)*max(0., 1. - r*r/4.);
  o = vec4(screen(mix(mix(uColors[1], uColors[2], smoothstep(.4, .5, x)), uColors[3], .6*smoothstep(.85, .95, x)))*a + uLight*light*(1. - .75*a), a); if (o.a < .004 && light < .004) discard;
#endif
}`}`;
const u = (value: unknown) => ({ value }), plain = (c: string) => new THREE.Vector3(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255));
type Sheet = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
function sheet(fragmentShader: string, order: number, near: number, own: Record<string, unknown>, defines: Record<string, number> = {}): Sheet {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fades(new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader, defines, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uAt: u(new THREE.Vector3()), uA: u(new THREE.Vector3(1, 0, 0)), uB: u(new THREE.Vector3(0, 1, 0)), uBox: u(new THREE.Vector4()), uNear: u(near), uLight: u(new THREE.Vector3()), uColors: u([0, 0, 0, 0].map(() => new THREE.Vector3())), ...Object.fromEntries(['uTime', 'uWide', 'uRise', 'uTall', 'uRough', 'uGrain', 'uCore', 'uFlat', 'uSolid', 'uGlow'].map(k => [k, u(1)])), ...Object.fromEntries(Object.entries(own).map(([k, v]) => [k, u(v)])) },
  }), 'whole'));;
  mesh.frustumCulled = false; mesh.renderOrder = order; return mesh;
}
const paintOf = (e: Stuff | Paint) => (typeof e === 'string' ? LOOK[e] : e);
function set(mesh: Sheet, e: Stuff | Paint, more: Record<string, number>) {
  const all = mesh.material.uniforms, l = paintOf(e);
  for (const [k, v] of Object.entries({ uRise: l.rise, uTall: l.tall, uRough: l.rough, uGrain: l.grain, uCore: l.coreSize, uFlat: l.flat, uSolid: l.opacity, uGlow: l.light, ...more })) all[k]!.value = v;
  all.uLight!.value.copy(plain(l.glow)); [l.deep, l.middle, l.bright, l.core].forEach((c, i) => (all.uColors!.value as THREE.Vector3[])[i]!.copy(linear(c)));
}

/** What a beam does now. `tail` to `head`: the part of its way that shows, both 0 to 1. `wave`: where one big pulse is, also 0 to 1. `open`: how far the light has gone around whoever it reached. `left`: how much of that light is still there. `swell`: how large that pulse is, 1 is as usual. `steady`: 1 if nothing but that pulse runs along it. `lands`: 0 to 1, the light flares up around whoever it reached. */
export interface Shine { tail: number; head: number; wave?: number | null; open: number; left: number; swell?: number; steady?: number; lands?: number }
export class MoonBeam {
  readonly group = new THREE.Group();
  private readonly beam = sheet(BEAM, 12, 0.3, { uHead: 0, uTail: 0, uFull: 1, uUp: 1, uSway: 1, uThere: 0, uWave: -1, uSwell: 1, uSteady: 0 });
  /** Behind the body, and a soft light in front of it. */
  private readonly around = [sheet(AROUND, 11, -0.3, { uFrom: new THREE.Vector2(1, 0), uR: new THREE.Vector2(1, 1), uOpen: 0, uLeft: 1, uBeat: 0 }), sheet(AROUND, 13, 0.55, { uFrom: new THREE.Vector2(1, 0), uR: new THREE.Vector2(1, 1), uOpen: 0, uLeft: 1, uBeat: 0 }, { FRONT: 1 })];
  constructor() { this.group.add(this.beam, ...this.around); }
  /** `e`: what it is made of, or a look of its own. `wide`: half as wide as the beam is. `big`: how far the light around somebody reaches, 0 for none. */
  show(e: Stuff | Paint, from: THREE.Vector3, to: THREE.Vector3, { tail, head, wave, open, left, swell = 1, steady = 0, lands = 0 }: Shine, wide: number, big: number, time: number, facing: THREE.Quaternion) {
    const l = paintOf(e), right = new THREE.Vector3(1, 0, 0).applyQuaternion(facing), up = new THREE.Vector3(0, 1, 0).applyQuaternion(facing), eye = new THREE.Vector3(0, 0, -1).applyQuaternion(facing), way = new THREE.Vector3().subVectors(to, from), full = way.length();
    this.beam.visible = head > tail && full > 0.01 && wide > 0.004;
    if (full > 0.01) way.divideScalar(full);
    if (this.beam.visible) {
      const a = this.beam.material.uniforms, side = new THREE.Vector3().crossVectors(way, eye).normalize(), climbs = side.dot(up), reach = wide * (4.5 + 1.5 * l.tall * (0.5 + l.rise) + l.swirl);
      a.uAt!.value.copy(from); a.uA!.value.copy(way); a.uB!.value.copy(side); a.uBox!.value.set(-wide * 4, full + wide * 4, -reach, reach);
      set(this.beam, e, { uTime: time, uWide: wide, uHead: head * full, uTail: tail * full, uFull: full, uUp: climbs, uRise: l.rise * Math.min(1, Math.abs(climbs) * 1.6 + 0.25), uSway: l.swirl, uThere: Number(head === 1), uWave: wave == null ? -1 : wave * full, uSwell: swell, uSteady: steady });
    }
    for (const m of this.around) {
      m.visible = big > 0 && open > 0 && left > 0.01; if (!m.visible) continue;
      const a = m.material.uniforms, x = -way.dot(right), y = -way.dot(up), n = Math.hypot(x, y) || 1, R = big * (0.8 + 0.2 * left) * (1 + 0.45 * lands);
      a.uAt!.value.copy(to); a.uA!.value.copy(right); a.uB!.value.copy(up); a.uBox!.value.set(-R * 2, R * 2, -R * 2.2, R * 2.5); a.uFrom!.value.set(x / n, y / n); a.uR!.value.set(R, R * 1.15);
      // A pulse that arrives lights it up.
      set(m, e, { uTime: time, uWide: wide, uOpen: open, uLeft: left, uBeat: Math.max((0.5 + 0.5 * Math.cos(6.28318 * (full * 0.55 * l.grain - time * 2.1))) ** 3 * (1 - steady), wave != null && wave > 0.85 ? 1 : 0, 4 * lands) });
    }
  }
  dispose() { for (const m of [this.beam, ...this.around]) { m.geometry.dispose(); m.material.dispose(); } }
}
