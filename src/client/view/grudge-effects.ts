// The energy shield and a smooth beam. Taken over from the effects playground.
import * as THREE from 'three';

const NOISE = /* glsl */`float h1(vec2 p) { p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.3); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
float nl(vec2 p) { vec2 i = floor(p), f = fract(p); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
float fb(vec2 p) { return ns(p)*.55 + ns(p*2.03 + 7.1)*.29 + ns(p*4.1 + 3.7)*.16; }
/** The middle of the nearest of many scattered points, and a number of its own. */
vec3 cell(vec2 p) { vec2 i = floor(p); float best = 9.; vec3 o = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y), q = c + .15 + .7*vec2(h1(c), h1(c + 57.)); float d = dot(q - p, q - p); if (d < best) { best = d; o = vec3(q, h1(c + 113.)); } } return o; }
vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }`;
const linear = (c: string) => { const { r, g, b } = new THREE.Color(c); return new THREE.Vector3(r, g, b); };

/** How the shield is drawn. */
export const SHIELDS = { scales: 30, leaves: 31, bubble: 32 } as const;
const HALF = { wide: 0.98, high: 0.8 }, RADIUS = 0.86;
const SHELL_V = /* glsl */`uniform vec3 uAt; uniform float uDir, uBig, uDent; uniform vec2 uHit; out vec2 vP;
void main() { vP = position.xy; vec2 a = vP/${RADIUS}; float d = length(vP - uHit), r = ${RADIUS}*uBig - .2*uDent*exp(-d*d*7.);
  vec3 way = vec3(sin(uDir + a.x)*cos(a.y), sin(a.y), cos(uDir + a.x)*cos(a.y)); gl_Position = projectionMatrix*viewMatrix*vec4(uAt + way*r, 1.); }`;
const SHELL_F = /* glsl */`precision highp float; in vec2 vP; out vec4 o; ${NOISE} uniform vec3 uColors[4]; uniform float uOpen, uWave, uGone, uTime, uGrain, uThick, uCore, uSolid; uniform vec2 uHit;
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
  vec3 c = x < .25 ? uColors[0] : x < .58 ? uColors[1] : x < .86 ? uColors[2] : uColors[3]; o = vec4(screen(c), a*solid*uSolid);
}`;
export interface ShellAt { x: number; z: number; /** Which way it faces. */ dir: number; /** 0 to 1 while it is raised. */ open: number; /** Seconds since the blow, or less than 0 before it. */ wave: number; /** 0 to 1 while it bursts. */ gone: number; time: number }
/** A curved shield of light in front of somebody. */
export class Shell {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(kind: number, colors: readonly string[], { grain = 1, thick = 1, core = 1, solid = 1 } = {}) {
    const u = (value: unknown) => ({ value });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(HALF.wide * 2, HALF.high * 2, 28, 20), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: { KIND: kind }, vertexShader: SHELL_V, fragmentShader: SHELL_F, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uAt: u(new THREE.Vector3()), uDir: u(0), uBig: u(1), uDent: u(0), uHit: u(new THREE.Vector2(0, -0.08)), uColors: u(colors.map(linear)), uOpen: u(0), uWave: u(-1), uGone: u(0), uTime: u(0), uGrain: u(grain), uThick: u(thick), uCore: u(core), uSolid: u(solid) } }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 18;
  }
  show({ x, z, dir, open, wave, gone, time }: ShellAt, size = 1) {
    const u = this.mesh.material.uniforms, hit = wave > 0 ? Math.exp(-wave * 16) * Math.cos(wave * 34) : 0;
    u.uAt!.value.set(x, 0.7, z); u.uDir!.value = dir; u.uOpen!.value = open; u.uWave!.value = wave; u.uGone!.value = gone; u.uTime!.value = time; u.uDent!.value = hit; u.uBig!.value = size * (1 + 0.55 * gone * (2 - gone)); this.mesh.visible = open > 0.03 && gone < 1;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// A smooth beam of light between two places.

const POINTS = 64, LAYERS = [1, 0.66, 0.3] as const;
export class Ribbon {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly at: THREE.BufferAttribute;
  /** `colors`: from the edge in. */
  constructor(colors: readonly string[], order = 9) {
    const shape = new THREE.BufferGeometry(), tint = new Float32Array(POINTS * 2 * LAYERS.length * 3), index: number[] = [], c = new THREE.Color();
    this.at = new THREE.BufferAttribute(new Float32Array(tint.length), 3); this.at.setUsage(THREE.DynamicDrawUsage);
    LAYERS.forEach((_, k) => { c.set(colors[k]!); for (let i = 0; i < POINTS; i++) { const n = (k * POINTS + i) * 2; c.toArray(tint, n * 3); c.toArray(tint, n * 3 + 3); if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1); } });
    shape.setAttribute('position', this.at); shape.setAttribute('color', new THREE.BufferAttribute(tint, 3)); shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  /** Shows the part of `path` from `tail` to `head`, both 0 to 1. `wide` gives half the width at each place. `eye` looks from the camera into the world. */
  show(path: (t: number) => THREE.Vector3, tail: number, head: number, wide: (t: number) => number, eye: THREE.Vector3) {
    this.mesh.visible = head > tail + 0.005; if (!this.mesh.visible) return;
    const line = Array.from({ length: POINTS }, (_, i) => path(tail + (head - tail) * i / (POINTS - 1))), way = new THREE.Vector3(), out = new THREE.Vector3();
    for (let i = 0; i < POINTS; i++) {
      way.subVectors(line[Math.min(POINTS - 1, i + 1)]!, line[Math.max(0, i - 1)]!); out.crossVectors(way, eye).normalize();
      const p = line[i]!, t = i / (POINTS - 1), w = Math.max(0, wide(tail + (head - tail) * t)) * Math.sqrt(Math.min(1, Math.min(t, 1 - t) * 9 + 0.01));
      LAYERS.forEach((part, k) => { const n = (k * POINTS + i) * 2, d = w * part; this.at.setXYZ(n, p.x + out.x * d, p.y + out.y * d, p.z + out.z * d); this.at.setXYZ(n + 1, p.x - out.x * d, p.y - out.y * d, p.z - out.z * d); });
    }
    this.at.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
