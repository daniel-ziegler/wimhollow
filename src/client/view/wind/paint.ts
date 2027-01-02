// The paints of the wind looks (looks.ts). Each of them draws one list of strips that is filled anew for every picture, so that all trails and rings of a look cost one call.
import * as THREE from 'three';
import { custom, ON_GROUND } from '../ink';

/** age: 0 when the blade was there, 1 when nothing is left. a and b mean something else in each paint. */
const VERTEX = /* glsl */`in vec2 aUv; in vec4 aHow; in vec3 aLight, aShade; out vec2 vUv; out vec4 vHow; out vec3 vLight, vShade, vAt; out float vSun;
void main() { vec4 w = PLACE*vec4(position, 1.); vUv = aUv; vHow = aHow; vLight = aLight; vShade = aShade; vAt = w.xyz; vSun = sunAt(w.xz); gl_Position = projectionMatrix*viewMatrix*w; }`;
const COMMON = /* glsl */`in vec2 vUv; in vec4 vHow; in vec3 vLight, vShade, vAt; in float vSun;
float noise(vec2 p) { return mistNoise(p + 40.); }
/** Air is lit as everything around it is: bluish in the shade, and dim at night, but never so dim that a blow can't be seen. */
vec3 lit(float bright) { vec3 c = mix(vShade, vLight, bright); c *= mix(vec3(.74, .88, .98), vec3(1.), vSun); return screen(mix(inMist(inLight(c, lightOn(vAt)), mistOn(vAt)), c, .22*uDark)); }`;

/** A thin strand: bright, with a shaded lower side. a: strength. */
const STRAND = /* glsl */`${COMMON}
void main() { float e = abs(vUv.y), w = fwidth(vUv.y), a = 1. - smoothstep(1. - w*1.5, 1., e); o = vec4(lit(step(-.35, vUv.y)), a*vHow.y); }`;
/** A gust that tears into streaks. x goes along the way of the blade in tiles, y from its edge (0) inward (1). a: strength, b: how much of it is still whole. With a seed below 0 it is made of light, and so as bright at night as by day.
 * With a seed from 2 on it is shadow (DARK in looks.ts): dark violet inside, with lighter streaks that run through it, a lit front, and a back that frays from the beginning. */
const BRUSH = /* glsl */`${COMMON}
void main() { float x = vUv.x, y = vUv.y, age = vHow.x, dark = step(1.5, vHow.w), seed = vHow.w - 2.*dark;
  float streak = noise(vec2(x*.8 + seed*9., y*7. + seed*31.)), fine = noise(vec2(x*2.2 - seed*5., y*19. + seed*13.)), n = streak*.65 + fine*.35;
  float d = 1.28 - y*.95 - age*1.15 - (1. - n)*(.4 + .6*age) - (1. - vHow.z)*.9 - dark*(1. - n)*.7*smoothstep(.3, 1., y), two = fwidth(y)*2., edge = y - max(two, .04 + .07*age*noise(vec2(x*.5, seed*7.)));
  // Both sides end by themselves, at least two dots of the screen before the strip does.
  d = min(min(d, edge*6.), (1. - two - y)*3.); float w = fwidth(d) + .001; if (d <= 0.) discard;
  if (dark > .5) {
    // Its front glows, unevenly and thinner the older it is. Behind that lighter streaks lie in the dark, in clean steps.
    float e = fwidth(y) + .001, front = (.09 + .15*streak)*(1. - .8*age), k = noise(vec2(x*1.4 + age*2. + seed*17., y*9. + seed*23.)), m = fwidth(k) + .02;
    vec3 c = mix(vShade*.55, mix(vShade, vLight, .5), smoothstep(.56 - m, .56 + m, k - .12*y)); c = mix(c, vLight*vec3(1.35, 1.05, 1.5), 1. - smoothstep(front - e, front + e, edge));
    o = vec4(screen(c), smoothstep(0., w*1.5, d)*vHow.y); return; }
  float bright = smoothstep(.2 - w, .2 + w, min(d, edge*3.4 + .12)); o = vec4(mix(lit(bright), screen(mix(vShade, vLight, bright)), seed < 0. ? .85 : 0.), smoothstep(0., w*1.5, d)*mix(.62, 1., bright)*vHow.y); }`;
/** Bent grass shows its light side. It only makes the ground lighter, so grass, path and night stay what they are. y goes across the band, 0 at its front. */
const GROUND = /* glsl */`${COMMON}
void main() { float x = vUv.x, y = vUv.y, age = vHow.x, seed = vHow.w, n = noise(vec2(x*1.1 + seed*9., y*6. + seed*31.))*.6 + noise(vec2(x*3.4, y*13. + seed*7.))*.4;
  float d = min(y*7., 1.15 - y) - age*.9 - (1. - n)*.75; float w = fwidth(d) + .001, k = smoothstep(0., w, d)*.55 + smoothstep(.3, .3 + w, d)*.45; if (k <= 0.) discard; o = vec4(mix(vShade, vLight, .6)*k*.46*vHow.y, 1.); }`;
/** The picture behind, pushed aside. y goes across, from -1 to 1, and a is how strong. */
const SHIMMER = /* glsl */`${COMMON} uniform sampler2D uBehind;
void main() { float y = vUv.y, age = vHow.x, n = noise(vec2(vUv.x*2.2, y*3. + vHow.w*20.)); vec2 g = vec2(dFdx(y), dFdy(y)); g /= max(length(g), 1e-5);
  float bump = (1. - y*y)*sin(y*4.2 + n*2.)*(1. - age)*vHow.y, wide = float(textureSize(uBehind, 0).y)*.03;
  vec3 c = texture(uBehind, (gl_FragCoord.xy + g*bump*wide)/vec2(textureSize(uBehind, 0))).rgb;
  float rim = smoothstep(.1, .0, abs(y - .72 - .12*(n - .5)) - .05*(1. - age))*step(.32 + .7*age, n + .3);
  c = mix(c, lit(1.), (rim*.75 + (1. - y*y)*.1)*(1. - age)*min(1., vHow.y)); o = vec4(c, smoothstep(1., .85, abs(y))); }`;
/** A round puff of mist with a lit upper side. It is eaten away from behind. a: strength, b: which way it goes on the screen. */
const PUFF = /* glsl */`${COMMON}
void main() { vec2 p = vUv; float age = vHow.x, seed = vHow.w, a = atan(p.y, p.x), r = length(p) + .1*sin(a*3. + seed*20.) + .06*sin(a*5. - seed*33.); vec2 to = vec2(cos(vHow.z), sin(vHow.z));
  float d = .84 - r, gone = length(p + to*(1.25 - 1.05*age)) - (.1 + 1.45*age*age); d = min(d, gone); float w = fwidth(d) + .001; if (d <= 0.) discard;
  float bright = smoothstep(-w, w, .62 - length(p - vec2(-.2, .3))); o = vec4(lit(bright), smoothstep(0., w, d)*vHow.y); }`;

const SEEN = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true } as const;
/** What is behind the bent air, copied right before it is drawn. */
const behind = { value: null as THREE.FramebufferTexture | null };
export const PAINTS = {
  strand: () => custom(VERTEX, STRAND, {}, SEEN), brush: () => custom(VERTEX, BRUSH, {}, SEEN), puff: () => custom(VERTEX, PUFF, {}, SEEN),
  ground: () => custom(VERTEX, GROUND, {}, { ...SEEN, ...ON_GROUND, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor }),
  shimmer: () => custom(VERTEX, SHIMMER, { uBehind: behind }, SEEN),
} as const;
export type PaintName = keyof typeof PAINTS;

const size = new THREE.Vector2(), corner = new THREE.Vector2();
/** Copies the picture so far. A small copy is all that a window costs. */
export function lookBehind(renderer: THREE.WebGLRenderer) {
  renderer.getDrawingBufferSize(size);
  const { x, y } = size, had = behind.value;
  if (!had || had.image.width !== x || had.image.height !== y) { had?.dispose(); behind.value = new THREE.FramebufferTexture(x, y); behind.value.minFilter = behind.value.magFilter = THREE.LinearFilter; }
  renderer.copyFramebufferToTexture(behind.value!, corner);
}
