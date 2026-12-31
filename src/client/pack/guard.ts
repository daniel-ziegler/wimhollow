// The energy shield, and the grudge that a blocked enemy holds. Nothing here knows about builds or the playground: every value comes in from outside.
import * as THREE from 'three';
import { ROOM } from '../view/room';
import { linear, NOISE } from './field';
import { fades } from '../others';

/** How the shield is drawn. */
export const SHIELDS = { scales: 30, leaves: 31, bubble: 32 } as const;
/** Half of the shape that each is drawn on. The outer leaves reach far around whoever holds it. */
const HALF = { wide: 0.98, high: 0.8 }, WIDEST = 1.55, RADIUS = 0.86;
const SHELL_V = /* glsl */`uniform vec3 uAt; uniform float uDir, uBig, uDent; uniform vec2 uHit; out vec2 vP;
void main() { vP = position.xy; vec2 a = vP/${RADIUS}; float d = length(vP - uHit), r = ${RADIUS}*uBig - .2*uDent*exp(-d*d*7.);
  vec3 way = vec3(sin(uDir + a.x)*cos(a.y), sin(a.y), cos(uDir + a.x)*cos(a.y)); gl_Position = projectionMatrix*viewMatrix*vec4(uAt + way*r, 1.); }`;
const SHELL_F = /* glsl */`precision highp float; in vec2 vP; out vec4 o; ${NOISE} uniform vec3 uColors[4]; uniform float uOpen, uWave, uGone, uTime, uGrain, uThick, uCore, uSolid; uniform vec2 uHit; ${ROOM}
/** x: how far inside, y: how close to a line of the pattern, z: a tone for each part. */
vec3 scales(vec2 p) {
  float h = .27/uGrain, r = h*.8, line = 9., tone = 0.; float d = 1. - length(vec2(p.x/.9, (p.y + .04)/(p.y > -.04 ? .7 : .74)));
  for (int k = 1; k >= -1; k--) { float row = floor(p.y/h) + float(k), off = mod(row, 2.)*.5, i = floor(p.x/h/1.15 - off + .5); vec2 q = p - vec2((i + off)*h*1.15, row*h + h*.45); q.y = q.y > 0. ? q.y*.6 : q.y; float e = length(q); if (e < r) { line = r - e; tone = h1(vec2(i, row) + 7.); } else line = min(line, e - r); }
  return vec3(d*.72, line, tone);
}
vec3 leaves(vec2 p) {
  float D = -1., line = 9., tone = 0.; p.y += .7;
  for (int k = 0; k < 5; k++) { int n = k == 0 ? -2 : k == 1 ? 2 : k == 2 ? -1 : k == 3 ? 1 : 0; float a = float(n)*.56*uOpen, len = 1.42 - .13*abs(float(n)); vec2 q = vec2(p.x*cos(a) - p.y*sin(a), p.x*sin(a) + p.y*cos(a)); float t = q.y/len; if (t < 0. || t > 1.) continue;
    float w = .33*pow(sin(3.1416*pow(t, .85)), .8), d = w - abs(q.x); if (d > 0.) { D = D < 0. ? d : max(d, .03); line = min(d, abs(q.x) + .012); tone = q.x > 0. ? .8 : .2; } else line = min(line, -d + .02); }
  return vec3(D, line, tone);
}
vec3 bubble(vec2 p) { float d = 1. - length(vec2(p.x/.9, p.y/.72)); float g = abs(p.x*.8 + p.y*.6 - .32); return vec3(d*.74, 9., d > .16 && d < .5 && (g < .045 || (g > .085 && g < .105)) && p.y > -.1 ? 2. : .4 + .2*d); }
void main() {
  vec2 p = vP; if (KIND != ${SHIELDS.leaves}) p = (p - vec2(0., -.5*(1. - uOpen)))/max(.05, uOpen); else p.y = (p.y + .7)/max(.05, .3 + .7*uOpen) - .7;
  vec3 v = KIND == ${SHIELDS.scales} ? scales(p) : KIND == ${SHIELDS.leaves} ? leaves(p) : bubble(p); float px = fwidth(v.x) + 1e-4, a = smoothstep(-px, px, v.x); if (a < .02) discard;
  // The blow runs over it from where it hit, and takes it along to the rim.
  float far = length(vP - uHit), edge = uGone*1.5 - .05; if (uGone > 0. && far < edge) discard;
  float front = uWave > 0. ? smoothstep(.16, .0, abs(far - uWave*4.6))*max(0., 1. - uWave*3.5) : 0.; if (uGone > 0.) front = max(front, smoothstep(.2, .02, far - edge));
  float hot = uWave > 0. ? exp(-far*far*9.)*max(0., 1. - uWave*6.) : 0., sweep = smoothstep(.09, .0, abs(p.y - 1.1 + fract(uTime*.55)*2.6 + p.x*.25));
  float rim = .062*uThick, line = .017*uThick, x = .3 + .22*step(.5, v.z), solid = mix(.4, .55, step(.5, v.z)); if (v.z > 1.5) { x = 1.; solid = .8; }
  if (v.y < line) { x = .62; solid = .85; } if (sweep > .5 && x < .6) x = .6;
  if (v.x < rim) { x = v.x < rim*.36 ? 0. : 1.; solid = 1.; }
  x += front*.5 + hot; solid = max(solid, max(front, hot)*.95); x *= mix(.8, 1., clamp(uCore, 0., 1.)) + max(0., uCore - 1.)*.25;
  vec3 c = x < .25 ? uColors[0] : x < .58 ? uColors[1] : x < .86 ? uColors[2] : uColors[3]; o = vec4(screen(c), a*solid*uSolid*room(vP/vec2(KIND == ${SHIELDS.leaves} ? ${WIDEST.toFixed(2)} : ${HALF.wide.toFixed(2)}, ${HALF.high.toFixed(2)})));
}`;
export interface ShellAt { x: number; z: number; /** Which way it faces. */ dir: number; /** 0 to 1 while it is raised. */ open: number; /** Seconds since the blow, or less than 0 before it. */ wave: number; /** 0 to 1 while it bursts. */ gone: number; time: number }
/** A curved shield of light in front of somebody. */
export class Shell {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(kind: number, colors: readonly string[], { grain = 1, thick = 1, core = 1, solid = 1 } = {}) {
    const u = (value: unknown) => ({ value });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry((kind === SHIELDS.leaves ? WIDEST : HALF.wide) * 2, HALF.high * 2, 28, 20), fades(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: { KIND: kind }, vertexShader: SHELL_V, fragmentShader: SHELL_F, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uAt: u(new THREE.Vector3()), uDir: u(0), uBig: u(1), uDent: u(0), uHit: u(new THREE.Vector2(0, -0.08)), uColors: u(colors.map(linear)), uOpen: u(0), uWave: u(-1), uGone: u(0), uTime: u(0), uGrain: u(grain), uThick: u(thick), uCore: u(core), uSolid: u(solid) } })));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 18;
  }
  show({ x, z, dir, open, wave, gone, time }: ShellAt, size = 1) {
    const u = this.mesh.material.uniforms, hit = wave > 0 ? Math.exp(-wave * 16) * Math.cos(wave * 34) : 0;
    u.uAt!.value.set(x, 0.7, z); u.uDir!.value = dir; u.uOpen!.value = open; u.uWave!.value = wave; u.uGone!.value = gone; u.uTime!.value = time; u.uDent!.value = hit; u.uBig!.value = size * (1 + 0.55 * gone * (2 - gone)); this.mesh.visible = open > 0.03 && gone < 1;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

const SIGN_V = /* glsl */`uniform vec3 uAt, uA, uB; uniform float uNear; out vec2 vP; void main() { vP = position.xy; vec4 v = viewMatrix*vec4(uAt + uA*vP.x + uB*vP.y, 1.); v.z += uNear; gl_Position = projectionMatrix*v; }`;
const SIGN_F = /* glsl */`precision highp float; in vec2 vP; out vec4 o; ${NOISE} uniform vec3 uColors[4]; uniform float uTurn, uPart, uSolid; const float TAU = 6.28318;
void main() { float r = length(vP), a = atan(vP.x, vP.y), d, x;
#if RING
  float part = fract(a/TAU + 1.), w = .062, e = w - abs(r - .82); // It runs down to the front.
  float cut = min(part, uPart - part)*TAU*.82; vec2 end = vec2(sin(uPart*TAU), cos(uPart*TAU))*.82; float ball = .115 - length(vP - end); d = max(min(e, uPart > .999 ? 1. : cut), max(uPart > .01 ? ball : -1., uPart > .01 ? w - length(vP - vec2(0., .82)) : -1.)); x = ball > 0. ? 1. + ball*4. : d;
  float inkd = d + .045; if (inkd < 0.) { if (e < 0.) discard; o = vec4(screen(uColors[0]), .3*uSolid); return; } vec3 c = d < 0. ? uColors[0] : x > 1.12 ? uColors[3] : x > 1. ? uColors[2] : uColors[1];
#else
  float k = 1. - abs(fract((a + uTurn)/TAU*8.) - .5)*2., spike = mix(.4, .86, pow(k, 1.5)); d = (spike - r)*.7; float inkd = d + .085; if (inkd < 0.) discard; float heart = .27 - r;
  vec3 c = d < 0. ? uColors[0] : heart > .1 ? uColors[3] : heart > 0. ? uColors[2] : uColors[1];
#endif
  float px = fwidth(inkd) + 1e-4; o = vec4(screen(c), smoothstep(0., px*1.5, inkd)*uSolid); }`;
/** The spark over the head of an enemy that holds a grudge, or the ring that runs down at the feet of whoever it goes for. */
export class Sign {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(what: 'spark' | 'ring', colors: readonly string[]) {
    const u = (value: unknown) => ({ value });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fades(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: { RING: what === 'ring' ? 1 : 0 }, vertexShader: SIGN_V, fragmentShader: SIGN_F, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uAt: u(new THREE.Vector3()), uA: u(new THREE.Vector3()), uB: u(new THREE.Vector3()), uNear: u(what === 'ring' ? 0 : 0.7), uColors: u(colors.map(linear)), uTurn: u(0), uPart: u(1), uSolid: u(1) } })));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = what === 'ring' ? 3 : 24;
  }
  /** `a` and `b`: which way its x and its y go, as long as it is big. `part`: how much of the ring is left. */
  show(at: THREE.Vector3Like, a: THREE.Vector3Like, b: THREE.Vector3Like, { turn = 0, part = 1, solid = 1 } = {}) { const u = this.mesh.material.uniforms; u.uAt!.value.copy(at); u.uA!.value.copy(a); u.uB!.value.copy(b); u.uTurn!.value = turn; u.uPart!.value = part; u.uSolid!.value = solid; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
