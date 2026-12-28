// The bank beside the waterfall, for the shaders of the ground and of plants: how high it is, its slopes in clean steps of light, and its steep side of bare earth.
import * as THREE from 'three';
import type { Wild } from '../../../rules/forest';
import { BANK, fallsAt, raised } from '../../../rules/waterfall';

const corners = [[BANK.left, BANK.top], [BANK.right, BANK.top], [BANK.left, BANK.bottom], [BANK.right, BANK.bottom]].map(([u, v]) => fallsAt(u!, v!));
/** Where the waterfall stands on this land, away from where rules/waterfall.ts measures it. */
export type Shift = NonNullable<Wild['falls']>;
/** The square of the land that all of it lies in, with some room around it. */
const WEST = Math.floor(Math.min(...corners.map(c => c.x))) - 1, NORTH = Math.floor(Math.min(...corners.map(c => c.z))) - 1, ACROSS = 22, FINE = 10;
/** Whether a square of the land reaches into it. */
export const onBank = (x: number, z: number, size: number, by: Shift) => x - by.x < WEST + ACROSS && z - by.z < NORTH + ACROSS && x - by.x + size > WEST && z - by.z + size > NORTH;
/** Its corner, for `high` in the shaders. */
export const cornerOf = (by: Shift) => new THREE.Vector2(WEST + by.x, NORTH + by.z);

/** How high the ground is, for `high` in the shaders. */
export function heights() {
  const side = ACROSS * FINE, data = new Uint16Array(side * side);
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) data[j * side + i] = THREE.DataUtils.toHalfFloat(raised(WEST + (i + 0.5) / FINE, NORTH + (j + 0.5) / FINE));
  const map = new THREE.DataTexture(data, side, side, THREE.RedFormat, THREE.HalfFloatType);
  map.minFilter = map.magFilter = THREE.LinearFilter; map.unpackAlignment = 2; map.needsUpdate = true;
  return map;
}

const middle = fallsAt(0, 0);
export const HILL = { HILL: '' };
export const HIGH_GLSL = /* glsl */`uniform sampler2D uHigh; uniform vec2 uHighFrom; float high(vec2 p) { return textureLod(uHigh, (p - uHighFrom)/${ACROSS}., 0.).r; }`;
/** Needs the paint's `ns` and `hash`. */
export const SLOPE = /* glsl */`
float steepness(vec2 p) { float e = .1; return length(vec2(high(p - vec2(e, 0.)) - high(p + vec2(e, 0.)), high(p - vec2(0., e)) - high(p + vec2(0., e))))/(2.*e); }
/** The light on a slope. The long way down behind the crest looks as flat as it is meant to seem. */
vec3 sloping(vec2 p) { float e = .16; vec2 to = vec2(high(p - vec2(e, 0.)) - high(p + vec2(e, 0.)), high(p - vec2(0., e)) - high(p + vec2(0., e))); if (dot(to, vec2(.669, .743)) < 0.) to -= vec2(.669, .743)*dot(to, vec2(.669, .743));
  float d = dot(normalize(vec3(to.x, 2.*e, to.y)), vec3(-.52, .86, .5)) + (ns(p*2.3) - .5)*.14; return d < .62 ? vec3(.66, .8, .9) : d < .76 ? vec3(.82, .91, .95) : d > .985 ? vec3(1.08, 1.05, .98) : vec3(1.); }
/** Earth worn into folds with a lit and a shaded side, dark under the grass that hangs over it and at its foot. */
vec3 cliff(vec3 c, vec2 p, float h) { float e = .12; vec2 up = vec2(high(p + vec2(e, 0.)) - high(p - vec2(e, 0.)), high(p + vec2(0., e)) - high(p - vec2(0., e))); up /= length(up) + 1e-4;
  float x = dot(p, vec2(.743, -.669)), wavy = x + (ns(vec2(x*.9, h*1.6)) - .5)*.8, fine = ns(vec2(x*5., h*4.)) - .5;
  float fold = ns(vec2(wavy*1.7 + .22, h*.5)) - ns(vec2(wavy*1.7 - .22, h*.5 + .08)), groove = ns(vec2(wavy*3.8 + .22, h*1.1 + 9.)) - ns(vec2(wavy*3.8 - .22, h*1.1 + 9.1)), light = fold*1.15 + groove*.34 + fine*.12;
  vec3 dark = vec3(.56, .55, .68), dim = vec3(.76, .75, .84), tone = light > .29 ? vec3(1.44, 1.36, 1.16) : light > .1 ? vec3(1.2, 1.17, 1.07) : light > -.1 ? vec3(1.) : light > -.27 ? dim : dark;
  float above = high(p + up*.42) - h, foot = h - high(p - up*.42), rag = fine*.16 + (ns(vec2(x*2.3, 4.)) - .5)*.2;
  if (above < .42 + rag) tone = min(tone, dim); if (above < .25 + rag*.8) tone = dark;
  if (foot < .3 + rag) tone = min(tone, dim*.98); if (foot < .14 + rag*.7) tone = dark*.95;
  return c*tone; }
/** The ground's color there: grass on a slope, or bare earth where it is steep. */
vec3 banked(vec3 c, vec2 p, float h, float stroke) { float steep = steepness(p) + (ns(p*2.) - .5)*.45 + stroke*.12;
  // Beside the arm around the rock no grass is left on the small steps in the earth.
  vec2 f = p - uHighFrom - vec2(${(middle.x - WEST).toFixed(3)}, ${(middle.z - NORTH).toFixed(3)}); f = vec2(dot(f, vec2(.7431, -.6691)), dot(f, vec2(.6691, .7431))); if (h > .05 && abs(f.x - 2.4) < .85 && abs(f.y + 2.65) < 1.) steep = max(steep, 2.);
  if (steep <= 1.6) return c*sloping(p);
  vec2 q = vec2(dot(p, vec2(.743, -.669)), dot(p, vec2(-.669, -.743))); float layer = h*4.2 + (ns(q*vec2(1.1, .5)) - .5)*1.6, row = fract(layer) + 2.*step(ns(q*vec2(1.7, 4.)), .82);
  vec3 earth = mix(vec3(.235, .135, .105), vec3(.29, .175, .125), step(.5, ns(q*vec2(1.4, 2.6) + 7.))); earth *= mix(1., .72, step(row, .16)); earth *= mix(1., .6, step(steep, 1.78)); return cliff(earth, p, h)*max(sloping(p), vec3(.74, .76, .82)); }
`;
