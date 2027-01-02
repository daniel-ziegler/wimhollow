// A ball of living light in any element, as flying bolts, as one that grows in somebody's hand or at a staff, and as a small sun that hangs in the air. It is what every round, glowing thing should be made of: docs/guide/effects.md says why.
// One drawing, from the back: soft light around it that falls off, a torn dark edge, and two brighter steps in which streaks run from the front to the back, and a hot heart that sits ahead of its middle. Nothing in it is a circle, and it is never the same twice.
import * as THREE from 'three';
import { clamp } from '../../rules/numbers';
import { NOISE } from '../view/flames';
import { fades, hush, isQuiet } from '../others';
import type { Element } from './look';

/** What it is made of. `silver` has no element. */
export type OrbOf = Element | 'silver';
interface Manner {
  /** From the torn edge to the heart, and the light around it. The edge is darker and more colorful than the grass, or the ball washes out in front of it. */
  colors: readonly [edge: string, middle: string, bright: string, heart: string, glow: string];
  /** How much its edge is torn, how fast it lives, how much it turns around itself (negative: inward), how long its flares are, how angular, and how strong its light is. */
  torn: number; fast: number; turns: number; flares: number; sharp: number; light: number;
  /** How long its tail is at most, in its own radius. */
  tail: number;
}
const MANNERS: Record<OrbOf, Manner> = {
  silver: { colors: ['#5a80d6', '#8db4ee', '#dcefff', '#ffffff', '#a9cdff'], torn: 0.75, fast: 1.25, turns: 0.5, flares: 0, sharp: 0.2, light: 0.75, tail: 5.2 },
  radiance: { colors: ['#f0831c', '#ffb52f', '#ffe070', '#fffdee', '#ffc653'], torn: 0.9, fast: 1, turns: 0.5, flares: 0.95, sharp: 0, light: 1, tail: 4.6 },
  life: { colors: ['#1f9468', '#43c67d', '#b4f2a0', '#fbffe6', '#7deba6'], torn: 1, fast: 0.85, turns: 1.1, flares: 0, sharp: 0, light: 0.75, tail: 4.4 },
  shadow: { colors: ['#b766f2', '#56298a', '#2a1247', '#10061f', '#8b45cc'], torn: 1.2, fast: 0.9, turns: -1.6, flares: 0.2, sharp: 0, light: 0.6, tail: 4.6 },
  fire: { colors: ['#c23a10', '#f4741b', '#ffbd42', '#fff3c0', '#ff9136'], torn: 1.2, fast: 1.25, turns: 0.4, flares: 0.15, sharp: 0, light: 0.9, tail: 4.6 },
  lightning: { colors: ['#4a4bd0', '#78a4ff', '#cfe8ff', '#ffffff', '#8fb4ff'], torn: 1.3, fast: 1.9, turns: 0.3, flares: 0.35, sharp: 0.7, light: 0.9, tail: 4.2 },
  frost: { colors: ['#3474cc', '#62b4ee', '#c8efff', '#ffffff', '#93d5ff'], torn: 0.7, fast: 0.6, turns: 0.3, flares: 0.1, sharp: 1, light: 0.7, tail: 4.6 },
  wind: { colors: ['#57a59c', '#a5ddd0', '#e6fbf3', '#ffffff', '#bdeee2'], torn: 1, fast: 1.3, turns: 1.9, flares: 0, sharp: 0, light: 0.45, tail: 4.8 },
};

/** How far its light reaches in its own radius, and how much further behind it for each radius of its tail. The square is as large as that, or the light would end in a straight line. */
const LIGHT = { far: '3.05', tail: '.32' } as const;
/** How steeply the camera looks down: so much higher is what stands one tile closer to it. */
const STEEP = '.643';
const VERTEX = /* glsl */`uniform vec3 uAt, uA, uB; uniform float uLong, uNear; out vec2 vP; out float vHigh;
void main() { float far = ${LIGHT.far} + .1; vP = vec2(mix(-far*(1. + ${LIGHT.tail}*uLong), far, uv.x), mix(-far, far, uv.y)); vec3 w = uAt + uA*vP.x + uB*vP.y; vHigh = w.y + uNear*${STEEP}; vec4 v = viewMatrix*vec4(w, 1.); v.z += uNear; gl_Position = projectionMatrix*v; }`;
const FRAGMENT = /* glsl */`precision highp float; in vec2 vP; in float vHigh; out vec4 o;
uniform vec3 uColors[5]; uniform float uTime, uSeed, uLong, uSolid, uLight; uniform vec4 uHow; uniform vec2 uMore;
${NOISE}
// How many flares it has around it and how far each one reaches here. They bend, grow and shrink by themselves, and a few are much longer than the others.
float flares(float a, float r, float T, float n, float s) { a += r*.32; float k = a*n/6.2832, c = floor(k), f = abs(fract(k) - .5)*2., m = mod(c, n), own = h1(vec2(m, s)), beat = ns(vec2(T*(.7 + own) + m*9., s)); return (.2 + .8*own*own)*(.35 + 1.1*beat)*pow(1. - f, 2.1)*1.25; }
void main() {
  float T = uTime*uHow.y, r0 = length(vP), back = clamp(-vP.x/max(uLong, 1.2), 0., 1.); vec2 p = vP;
  // Behind it everything wavers, more and more.
  p.y -= (ns(vec2(p.x*.75 + T*6., uSeed)) - .5)*1.5*back*smoothstep(.4, 2.2, -p.x);
  float r = length(p), a = atan(p.y, p.x), side = p.y < 0. ? 7. : 0.;
  // Its outline: licks that run around it from the front to the back, or around and around if it turns.
  float lick = fb(vec2(cos(a + uHow.z*T*.5), sin(a + uHow.z*T*.5))*1.5 + vec2(T*1.7, uSeed + side*.0)) - .5;
  if (uMore.x > .5) lick = mix(lick, (abs(fract(a*1.1141 + .2*sin(T)) - .5) - .25)*1.1, .75*uMore.x);
  float R = 1. + lick*.62*uHow.x;
  if (uHow.w > 0.) R += uHow.w*max(flares(a + T*.22, r, T*2., 7., uSeed), .6*flares(a - T*.15 + 1., r, T*2.6, 11., uSeed + 5.))*(1. - .7*clamp(uLong*.4, 0., 1.));
  float d = R - r;
  // The tail grows out of the ball, thins out, and is torn into tongues.
  if (uLong > .05 && p.x < 0.) {
    float t = -p.x/uLong, tongue = ns(vec2(p.y*2.6 + uSeed, p.x*.55 + T*5.)), w = pow(max(0., 1. - t*(1. + .5*(1. - tongue))), 1.25)*(.95 + .25*lick);
    float tear = smoothstep(.15, 1., t)*(ns(vec2(p.x*1.25 + T*9., p.y*2.4 + uSeed + 3.)) - .34)*1.1*uHow.x;
    d = max(d, w - abs(p.y) - max(0., tear));
  }
  // Streaks of heat that bulge over the ball as over a sphere and stream back into the tail.
  vec2 q = p/(.62 + .5*sqrt(max(0., 1.25 - min(r*r, 1.2)))); float turn = uHow.z*(T*1.1 + 1.3*log(.35 + r)); q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn))*q;
  vec2 flow = vec2(T*(1.1 + 1.6*min(uLong, 1.)), 0.); vec2 bend = vec2(fb(q*1.3 + flow + uSeed), fb(q*1.3 - flow*.4 + uSeed + 9.)) - .5;
  float streak = fb(q*1.9 + bend*2.4 + flow*1.3) - .5;
  float h = d/(.95 + .35*back); if (h > 0.) h = max(h*(1. + 1.1*streak) + streak*.34*smoothstep(0., .25, h), min(h, .05));
  // The heart sits ahead of the middle, and is never round either.
  float heart = .56 - length((p - vec2(.2*min(uLong, 1.), .05*sin(T*3.)))*vec2(.92, 1.08)) + .5*streak + .16*lick;
  float aa = max(fwidth(h)*.8, .012), ha = max(fwidth(heart)*.8, .012);
  float body = smoothstep(0., 2.*aa, h), m = smoothstep(.13 - aa, .13 + aa, h), b = smoothstep(.38 - aa, .38 + aa, h), c = smoothstep(-ha, ha, heart);
  // Within a step it goes on getting a little lighter toward the middle, so that no step is one flat color.
  vec3 col = mix(uColors[0], uColors[1], m); col = mix(col, uColors[2], b); col = mix(col, uColors[3], c); col = mix(col, uColors[min(3, int(m + b + c) + 1)], .45*clamp(h*1.5, 0., 1.)*(1. - c));
  // The heart is so bright that it shines over all that is around it.
  col += (uColors[3] - col)*(.5*exp(-dot(p, p)*2.2))*(1. - c)*step(.5, uLight);
  // The edge lets a little of the ground through, and tears off into nothing at the end of the tail.
  float solid = body*mix(.5 + 2.6*clamp(h, 0., .16), 1., m)*(1. - .55*smoothstep(.45, 1., back));
  // Its light: strong close by and far away almost nothing, and longer behind it.
  vec2 g = vec2(vP.x < 0. ? vP.x/(1. + ${LIGHT.tail}*uLong) : vP.x, vP.y); float gd = length(g), fall = max(0., 1. - gd/${LIGHT.far})*smoothstep(0., .7, vHigh); /* Where it would go into the ground it fades before. */ float light = uLight*(.8*exp(-gd*gd*.62) + .36*exp(-gd*gd*.2))*fall*(.92 + .08*sin(T*9.));
  // Soft rays reach out of one that shines, each by itself, and wander slowly.
  if (uHow.w > 0.) { float ray = ns(vec2(cos(a*1. + T*.12)*3.1 + 7., sin(a*1. + T*.12)*3.1 + T*.35 + uSeed))*.6 + ns(vec2(cos(a - T*.2)*6. + 20., sin(a - T*.2)*6. + uSeed))*.4; light += uLight*min(1., uHow.w*1.6)*.85*smoothstep(.5, .74, ray)*exp(-gd*.95)*fall*smoothstep(.5, 1., gd); }
  float veil = light*.66*(1. - solid);
  o = vec4(col*solid + uColors[4]*veil + uColors[4]*light*.24*(1. - solid*.6), solid + veil*.82)*uSolid;
  if (o.a < .003) discard;
}`;

const sheet = new THREE.PlaneGeometry(1, 1);
/** As it is on the screen, since it is laid over the finished picture. */
const color = (c: string) => new THREE.Vector3(...[1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255));
const X = new THREE.Vector3(), Y = new THREE.Vector3(), W = new THREE.Vector3();

/** One of them. Lay it in each picture in which it shows. */
export class Orb {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly manner: Manner; private readonly begins = Math.random() * 40;
  constructor(of: OrbOf, order = 21) {
    const u = (value: unknown) => ({ value }), m = this.manner = MANNERS[of];
    this.mesh = new THREE.Mesh(sheet, fades(new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uAt: u(new THREE.Vector3()), uA: u(new THREE.Vector3(1, 0, 0)), uB: u(new THREE.Vector3(0, 1, 0)), uNear: u(0), uColors: u(m.colors.map(color)), uTime: u(0), uSeed: u(Math.random() * 60), uLong: u(0), uSolid: u(1), uLight: u(m.light), uHow: u(new THREE.Vector4(m.torn, m.fast, m.turns, m.flares)), uMore: u(new THREE.Vector2(m.sharp, 0)) },
    }), 'whole'));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  /** at: its middle. way: which way it flies, or null if it stays. r: its radius in tiles, without its tail and its light. tail: how much of its tail shows, from 0 to 1. flares: how long they are, if not as usual. */
  lay(at: THREE.Vector3Like, way: THREE.Vector3Like | null, r: number, now: number, facing: THREE.Quaternion, { tail = 0, solid = 1, light = 1, flares }: { tail?: number; solid?: number; light?: number; flares?: number } = {}) {
    const u = this.mesh.material.uniforms, { light: own, tail: long, flares: usual } = this.manner; X.set(1, 0, 0).applyQuaternion(facing); Y.set(0, 1, 0).applyQuaternion(facing);
    const a = way ? W.copy(way as THREE.Vector3).dot(X) : 1, b = way ? W.dot(Y) : 0, n = Math.hypot(a, b) || 1;
    u.uAt!.value.copy(at); u.uA!.value.copy(X).multiplyScalar(a / n * r).addScaledVector(Y, b / n * r); u.uB!.value.copy(X).multiplyScalar(-b / n * r).addScaledVector(Y, a / n * r);
    u.uTime!.value = this.begins + now / 1000; u.uLong!.value = way ? long * clamp(tail) : 0; u.uSolid!.value = solid; u.uLight!.value = own * light; u.uNear!.value = 0.35 + 1.5 * r; u.uHow!.value.w = flares ?? usual; this.mesh.visible = r > 0.004 && solid > 0.01;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.material.dispose(); }
}

/** Those that are said anew in every picture, such as one that grows at somebody's staff: `show` as many as there are, and then `tidy` once. */
export class Orbs {
  readonly group = new THREE.Group(); private readonly kept = new Map<string, Orb[]>(); private readonly used = new Map<string, number>();
  show(of: OrbOf, ...how: Parameters<Orb['lay']>) {
    const quiet = isQuiet(), key = `${of} ${quiet}`, own = this.kept.get(key) ?? [], i = this.used.get(key) ?? 0; this.kept.set(key, own); this.used.set(key, i + 1);
    if (!own[i]) { own[i] = new Orb(of); this.group.add(own[i]!.mesh); }
    own[i]!.lay(...how);
  }
  tidy() { for (const [key, own] of this.kept) for (let i = this.used.get(key) ?? 0; i < own.length; i++) own[i]!.mesh.visible = false; this.used.clear(); hush(false); }
  /** What has to be ready before the first one is seen. */
  static sample(): THREE.Object3D { return new Orb('silver').mesh; }
}
