// The stone of the small caves, painted as the boulders of the land are: uneven steps of light, a tone of its own for every side, broad patches as of a brush, worn edges that catch the sun, moss in clear shapes, and damp at the foot.
// The boulders have theirs painted ahead (scripts/rocks/rock.js, whose numbers these are). A cave comes up out of the ground and its door opens, so here it is painted as it is drawn. Everything is measured on the cave itself, so it moves along with it.
import * as THREE from 'three';
import { custom, STEPS } from '../ink';
import { LIGHT } from '../palette';
import { join } from '../shapes';
import type { Tones } from '../soft';

type Shape = THREE.BufferGeometry;
/** From the shade to the sun, in the colors of the boulders. */
export const BOULDER: Tones = [0x4d4759, 0x9c918f, 0xdcc9aa];
type Moss = readonly [number, number, number];
/** The boulders' moss, as it is in the forest, in the Mushroom Hollow, and as snow on the mountain. */
export const ROCK_MOSS = { green: [0x3f6d42, 0x6f9d48, 0xa3c25a], purple: [0x2c5170, 0x3f7a90, 0x5fa3ab], snow: [0xa3b6e2, 0xdbe5f5, 0xfbfdff] } as const satisfies Record<string, Moss>;

/** Says that a shape is stone. wide: about half as wide as it is. moss: how much grows on it, from 0. */
export const rocky = (shape: Shape, seed: number, wide: number, moss = 0): Shape => { shape.userData.rock = [(seed * 7.13) % 97, Math.max(0.12, wide), moss]; return shape; };
const isRock = (shape: Shape) => shape.userData.rock !== undefined;
/** How sharply a shape bends at each corner, above 0 where it sticks out. Only the edges of a stone bend much. */
function bends(shape: Shape): Float32Array {
  const at = shape.getAttribute('position'), n = shape.getAttribute('normal'), index = shape.index!, sum = new Float32Array(at.count), many = new Uint16Array(at.count), p = new THREE.Vector3(), q = new THREE.Vector3(), m = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < index.count; i++) {
    const a = index.getX(i), b = index.getX(i % 3 === 2 ? i - 2 : i + 1), far = p.fromBufferAttribute(at, a).sub(q.fromBufferAttribute(at, b)).lengthSq();
    if (far < 1e-7) continue;
    const bend = m.fromBufferAttribute(n, a).sub(o.fromBufferAttribute(n, b)).dot(p) / far;
    for (const k of [a, b]) { sum[k]! += bend; many[k]!++; }
  }
  return sum.map((s, i) => s / Math.max(1, many[i]!));
}
/** All that is stone of these in one shape, for `rockPaint`, and the rest in another. */
export function apart(shapes: readonly Shape[]): { rock: Shape; rest: Shape } {
  const rock = shapes.filter(isRock), rest = shapes.filter(s => !isRock(s));
  for (const s of rock) {
    const bend = bends(s), [seed, wide, moss] = s.userData.rock as [number, number, number], to = new Float32Array(bend.length * 4);
    bend.forEach((b, i) => to.set([seed, wide, moss, b], i * 4));
    s.setAttribute('aRock', new THREE.BufferAttribute(to, 4));
  }
  return { rock: join(rock), rest: join(rest) };
}

/** damp: whether its foot stands on the ground outside. extra: `marks(SOLID)` for what stands up, and nothing for a floor, on which shadows fall. */
export const rockPaint = (moss: Moss, damp: boolean, extra?: THREE.ShaderMaterialParameters) => custom(/* glsl */`in vec3 color, aDeep, aPale; in vec4 aRock; out vec3 vColor, vDeep, vPale, vNormal, vAt, vShone, vOwn, vTurned; out vec4 vRock; out float vSun;
void main() { mat4 place = PLACE; vColor = color; vDeep = aDeep; vPale = aPale; vRock = aRock; vOwn = position; vTurned = normal; vNormal = mat3(place)*normal; vShone = vec3(0.); vec4 w = place*vec4(position, 1.); vAt = w.xyz; vSun = sunAt(place[3].xz); gl_Position = projectionMatrix*viewMatrix*w; }`, /* glsl */`${STEPS}
in vec3 vOwn, vTurned; in vec4 vRock; uniform vec3 uMoss[3]; uniform float uDamp;
float h3(vec3 p) { p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return n3(p)*.55 + n3(p*2.1 + 7.)*.29 + n3(p*4.3 + 3.)*.16; }
float over(float v, float at) { float a = fwidth(v)*.7 + 1e-5; return smoothstep(at - a, at + a, v); }
float mossAt(vec3 p, float up, float big, float seed) { return fbm(p*1.25/pow(big, .7) + seed*3.1) + (n3(p*17.) - .5)*.09 + (n3(p*41.) - .5)*.05 + up*.12 + (1. - smoothstep(0., .5, p.y))*.13; }
void main() { float sun = max(vSun, uDamp), seed = vRock.x, big = vRock.y, moss = vRock.z; vec3 p = vOwn + 40., own = normalize(vTurned), n = normalize(vNormal);
  float side = clamp((n3(own*2.3 + seed*3.7) - .5)*1.7 + .5, 0., 1.), large = fbm(p*2.2/big + seed), fine = fbm(p*7./sqrt(big) + seed);
  // Boulders keep their sunlit colors in the shade of trees too, and so does what stands outside.
  float t = dot(n, uToSun)*.92 + (side - .5)*.22 + (large - .5)*.2 + (fine - .5)*.11; t = mix(min(t, .62*t - .02), t, sun);
  // The five tones of the boulders, out of the three that a part has.
  vec3 c = mix(vDeep, mix(vDeep, vColor, .42), over(t, -.22)); c = mix(c, vColor, over(t, .16)); c = mix(c, mix(vColor, vPale, .5), over(t, .5)); c = mix(c, vPale, over(t, .82));
  float w = fbm(p*2.6/big + 40. + seed); c = mix(c, c*vec3(1.08, .97, .92), over(w, .56)*.8); c = mix(c, c*vec3(.93, .97, 1.04), (1. - over(w, .4))*.8);
  vec3 s = vec3(p.x + p.z*.6, p.y*3.6 + p.x*.7, p.z - p.x*.4)*3.4/sqrt(big); w = n3(s + seed)*.65 + n3(s*2.3)*.35; c *= 1. - .05*over(w, .63); c *= 1. + .05*(1. - over(w, .33));
  // Worn edges, broken here and there, and the dark inside of a corner.
  float broken = fbm(p*4.5/sqrt(big) + 70. + seed);
  c = mix(c, mix(vPale*1.12, mix(vColor, vPale, .5), .6*(1. - over(t, .16))), over(vRock.w, 7. + 9.*(1. - broken))*over(broken, .36)*step(.12, n.y)*.36*sun); c *= 1. - .3*over(-vRock.w, 2.5 + 3.*broken);
  vec3 g = p*8.5/sqrt(big), i = floor(g), m = vec3(h3(i + seed), h3(i + seed + 5.), h3(i + seed + 9.)); c = mix(c, c*.68, (1. - over(length(g - i - .25 - m*.5), .05 + .11*m.x))*step(.94, h3(i + 3.)));
  if (uDamp > 0.) { float low = vOwn.y/.75 + (n3(p*3.) - .5)*.16 + (n3(p*11.) - .5)*.07; c = mix(c, c*vec3(.7, .82, .68), 1. - over(low, .15)); c = mix(c, c*vec3(.7, .88, .66), 1. - over(low, .05)); }
  if (moss > 0.) { float at = 1. - moss, a = mossAt(vOwn, own.y, big, seed), on = over(a, at), under = over(mossAt(vOwn + vec3(0., .03, 0.), own.y, big, seed), at)*(1. - on); c = mix(c, c*.55, under*.8);
    float l = t + (n3(p*24.) - .5)*.55 + (n3(p*9.) - .5)*.35; vec3 k = mix(uMoss[0], uMoss[1], over(l, .12)); k = mix(k, uMoss[2], over(l, .66)); c = mix(c, mix(k, k*.74, 1. - over(a, at + .022)), on); }
  vec3 day = mix(uShade/vec3(${LIGHT.shade}), uSun/vec3(${LIGHT.sun}), smoothstep(-.2, .4, t));
  o = vec4(screen(inMist(inLight(c*day, lightOn(vAt)), mistOn(vAt))), 1.); }`, { uMoss: { value: moss.map(c => new THREE.Color(c)) }, uDamp: { value: damp ? 1 : 0 } }, extra);
