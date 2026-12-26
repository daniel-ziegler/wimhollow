// Three softer looks for what a goal is about, to choose from instead of the gold stars: fireflies, wisps and petals.
// Each is a card that faces the camera. A rim of deeper color around the light keeps it clear by day, when light alone washes out.
import * as THREE from 'three';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import { PAINT } from './wim';

export const GLOWS = ['fireflies', 'wisps', 'petals'] as const;
export type Glow = typeof GLOWS[number];
/** How many times as many as stars, seconds that each lives, and how large its card is, in tiles from the middle. */
export const GLOW: { readonly [G in Glow]: { more: number; life: readonly [number, number]; size: readonly [number, number] } } = {
  fireflies: { more: 1.8, life: [2.6, 4.2], size: [0.28, 0.5] },
  wisps: { more: 1.3, life: [2, 3], size: [0.3, 0.46] },
  petals: { more: 1.8, life: [2.8, 4], size: [0.34, 0.48] },
};

const VERTEX = /* glsl */`in vec4 aSpot, aOwn; uniform vec3 uR, uU, uV; out vec2 vAt; flat out vec4 vOwn;
void main() { vAt = position.xy*1.15; vOwn = aOwn; gl_Position = projectionMatrix*viewMatrix*vec4(aSpot.xyz + (uR*vAt.x + uU*vAt.y)*aSpot.w, 1.); }`;
// vOwn: how far through its life, its own number from 0 to 1, its turn, how clear it is. Colors are ready for the screen.
const START = /* glsl */`in vec2 vAt; flat in vec4 vOwn; out vec4 o;
const vec3 CREAM = vec3(1., .98, .86), GOLD = vec3(1., .83, .42), DEEP = vec3(.93, .56, .16);
vec4 over(vec4 a, vec4 b) { return a + b*(1. - a.a); }
vec4 solid(vec3 c, float a) { return vec4(c*a, a); }
// Light around a shape, d away from it: it brightens what is behind it more than it covers it.
vec4 halo(float d, float wide, vec3 c, float much) { float a = pow(clamp(1. - max(d, 0.)/wide, 0., 1.), 2.)*much; return vec4(c*a, a*.62); }
`;
const SHAPES: { readonly [G in Glow]: string } = {
  // A round light with a clean pale heart.
  fireflies: `void main() { float d = length(vAt), px = fwidth(d); if (d > 1.) discard;
    vec4 c = solid(mix(CREAM, GOLD, smoothstep(.08, .24, d)), smoothstep(.24 + px, .24 - px, d));
    c = over(c, solid(mix(GOLD, DEEP, .45), smoothstep(.36, .22, d)*.8));
    o = over(c, halo(d - .24, .74, GOLD, .95))*vOwn.w; }`,
  // A curling ribbon of light, thin at both ends, that winds upward.
  wisps: `void main() { vec2 p = vAt; float s = vOwn.y*6.2832, y = clamp((p.y + .72)/1.44, 0., 1.), bend = sin(y*5.2 - vOwn.x*8. + s);
    p.x -= .19*bend*(.45 + .55*y);
    float w = .125*pow(sin(3.1416*pow(y, .72)), .85), d = max((abs(p.x) - w)*.8, abs(p.y) - .72), px = fwidth(d);
    vec4 c = solid(mix(CREAM, GOLD, smoothstep(.45, 1., y)*.8), smoothstep(px, -px, d + .022));
    c = over(c, solid(mix(GOLD, DEEP, .6), smoothstep(px, -px, d)*.75));
    o = over(c, halo(d, .34, GOLD, .62)*smoothstep(1.12, .7, length(vAt)))*vOwn.w; }`,
  // A petal in two clean tones that turns over as it floats, with light around it.
  petals: `void main() { float t = vOwn.z, c1 = cos(t), s1 = sin(t); vec2 p = mat2(c1, s1, -s1, c1)*vAt; float flip = .66 + .34*abs(cos(vOwn.x*7. + vOwn.y*6.2832)); p.x /= flip;
    float y = clamp((p.y + .42)/.84, 0., 1.), w = .27*pow(sin(3.1416*pow(y, .75)), .8), d = max(abs(p.x - .05*sin(y*3.1416)) - w, abs(p.y) - .42)*flip, px = fwidth(d);
    vec3 pink = vec3(.98, .74, .82), rim = vec3(.79, .33, .5), pale = vec3(1., .95, .9);
    vec4 c = solid(p.x > .05*sin(y*3.1416) ? pink : pale, smoothstep(px, -px, d + .028));
    c = over(c, solid(rim, smoothstep(px, -px, d)*.75));
    o = over(c, halo(length(vAt) - .22, .78, vec3(1., .85, .62), .95))*vOwn.w; }`,
};

/** All the lights of one look. Set each with `put`, then call `done` with how many there are. */
export class Glows {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly spots: THREE.InstancedBufferAttribute;
  private readonly owns: THREE.InstancedBufferAttribute;

  constructor(glow: Glow, most: number) {
    const flat = new THREE.PlaneGeometry(2, 2), shape = new THREE.InstancedBufferGeometry();
    this.spots = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); this.owns = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.setAttribute('aSpot', this.spots); shape.setAttribute('aOwn', this.owns); shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ ...PAINT, uniforms: { uR: { value: RIGHT }, uU: { value: UP }, uV: { value: LOOK_FROM } }, vertexShader: VERTEX, fragmentShader: START + SHAPES[glow] }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  put(i: number, x: number, y: number, z: number, size: number, t: number, own: number, turn: number, clear: number) { this.spots.setXYZW(i, x, y, z, size); this.owns.setXYZW(i, t, own, turn, clear); }
  done(count: number) { this.mesh.geometry.instanceCount = count; this.mesh.visible = count > 0; this.spots.needsUpdate = this.owns.needsUpdate = count > 0; }
}
