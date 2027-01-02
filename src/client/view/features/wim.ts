// What Wim is painted with: two pale colors, a line close to them, and pieces that let go. All of it is worked out in the shaders, on cards that face the camera.
// view/wim-body.ts and spark.ts put its spark together from this, and features/companion.ts and revive.ts show it.
import * as THREE from 'three';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';

export const PALE = 0xd8f0ff, BLUE = 0x86c4fb, GLOW = 0xa6d6ff;
/** The most pieces that can be loose at once. */
export const PIECES = 14;


export const rgb = (hex: number) => { const { r, g, b } = new THREE.Color(hex).convertLinearToSRGB(); return { value: new THREE.Vector3(r, g, b) }; };
/** Always the same number from 0 to 1 for a piece. */
export const own = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Its colors are ready for the screen and already multiplied by how solid they are. */
export const PAINT = { glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
export const FACING = { uR: { value: RIGHT }, uU: { value: UP }, uV: { value: LOOK_FROM } };
/** Turns a card to the camera. uShape stretches it across and up. near: how far it moves toward it, so that the ground doesn't cut through. */
export const card = (near: string) => /* glsl */`uniform vec3 uR, uU, uV; uniform vec2 uShape; out vec2 vAt; void main() { vAt = position.xy; float s = length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix*viewMatrix*vec4(modelMatrix[3].xyz + (uR*vAt.x*uShape.x + uU*vAt.y*uShape.y + uV*${near})*s, 1.); }`;

/** The same for a card that is 2 to each side, but only the part `uOnly` of it: left, bottom, right, top. What is on it takes a long time to work out for every point, and most of the card is empty. */
export const cardPart = (near: string) => card(near).replace('out vec2 vAt;', 'uniform vec4 uOnly; out vec2 vAt;').replace('vAt = position.xy;', 'vAt = mix(uOnly.xy, uOnly.zw, position.xy*.25 + .5);');
/** Finds that part. */
export class Only {
  readonly value = new THREE.Vector4();
  none() { this.value.set(2, 2, -2, -2); }
  add(x: number, y: number, reach: number) { const v = this.value; v.set(Math.max(-2, Math.min(v.x, x - reach)), Math.max(-2, Math.min(v.y, y - reach)), Math.min(2, Math.max(v.z, x + reach)), Math.min(2, Math.max(v.w, y + reach))); }
}

export const STUFF = /* glsl */`in vec2 vAt; uniform float uT, uBend, uBeat, uDark, uLine; uniform vec3 uA, uB; uniform vec4 uPos[${PIECES}], uForm[${PIECES}]; uniform int uPieces; out vec4 o;
float slope(vec2 i, vec2 f, float rows, float s) { i.y = mod(i.y, rows); float a = fract(sin(dot(i + s, vec2(127.1, 311.7)))*43758.5453)*6.2832; return dot(vec2(cos(a), sin(a)), f); }
// Noise that climbs, and is back where it was after a round.
float climb(vec2 p, float rows, float s) { p.y -= uT*rows; vec2 i = floor(p), f = p - i, k = f*f*f*(f*(f*6. - 15.) + 10.);
  return 1.5*mix(mix(slope(i, f, rows, s), slope(i + vec2(1, 0), f - vec2(1, 0), rows, s), k.x), mix(slope(i + vec2(0, 1), f - vec2(0, 1), rows, s), slope(i + vec2(1), f - vec2(1), rows, s), k.x), k.y); }
float melt(float a, float b, float r) { float m = clamp(.5 + .5*(b - a)/r, 0., 1.); return mix(b, a, m) - r*m*(1. - m); }
// The loose pieces. uPos: x, y, turn, how clear. uForm: half its length, how thick, how bent, its own number.
float loose(float d, inout float gone, inout float away) {
  for (int i = 0; i < uPieces; i++) {
    vec4 P = uPos[i], F = uForm[i]; vec2 q = vAt - P.xy; float reach = F.x + F.y*1.5 + abs(F.z) + .09; if (dot(q, q) > reach*reach) continue;
    float s = sin(P.z), c = cos(P.z); q = mat2(c, s, -s, c)*q; float k = clamp(q.y/max(F.x + F.y, .02), -1.3, 1.3);
    q.x -= F.z*(k*k - .35) + .45*F.y*sin(k*2.4 + F.w*2. + uT*6.2832*3.);
    float n = climb((vAt - P.xy)*vec2(11., 7.) + F.w*3.7, 6., F.w + 60.);
    float e = length(vec2(q.x, q.y - clamp(q.y, -F.x, F.x))) - F.y*(1. - .75*smoothstep(-.3, 1.05, k))*(1. - .3*smoothstep(.2, 1.1, -k)) - .026*n*smoothstep(0., .03, F.y);
    float r = .03, m = clamp(.5 + .5*(d - e)/r, 0., 1.);
    gone = mix(gone, max(P.w, gone*smoothstep(.004, -.004, d)), m); d = mix(d, e, m) - r*m*(1. - m)*smoothstep(.35, .8, P.w); away = mix(away, .5, m);
  }
  return d; }
// away: 0 near the body, 1 at the end. fold: pale folds that drift through it, like cloth in water.
// Where a part is too far away to count, the distance jumps, which would show as a thin ring, so the width of an edge has a limit.
void show(float d, float away, float fold, float gone) {
  float px = clamp(fwidth(d), 1e-4, .08), soft = .003 + .006*smoothstep(.6, 1.4, away), inside = smoothstep(px + soft, -px - soft, d); if (inside*gone < .004) discard;
  vec3 c = mix(mix(uA, vec3(1.), .3), uB, clamp(.1 + .55*smoothstep(.1, 1., away) - .26*smoothstep(-.15, .75, fold), 0., 1.)); c = mix(uB, c, mix(.5, 1., smoothstep(-.01, .05, -d)));
  float line = smoothstep(-uLine*1.5 - px, -uLine*.6 + px, d); c = mix(c, uB*mix(vec3(1.), uB, .7)*.9, line*.8*(1. - .15*smoothstep(.5, 1.2, away))*(1. - .3*uDark));
  float a = inside*gone*mix(.95, .86, smoothstep(.25, 1.05, away)); o = vec4(c*a, a);
#ifdef FAINT
  // One pale color without any shading, as people have behind trees, only clearer because it is so small.
  o = vec4(mix(uA, uB, .45), 1.)*inside*gone*.55;
#endif
}`;
/** Pieces and nothing else. */
export const WISPS = /* glsl */`${STUFF}
void main() { float gone = 0., away = .5, d = loose(1., gone, away); show(d, away, climb(vAt*vec2(13., 3.), 5., 51.), gone); }`;
/** One smooth light, with no rings: as wide as its card, or lying on the ground. */
export const LIGHT = /* glsl */`in vec2 vAt; uniform vec3 uC; uniform float uK, uDark; out vec4 o; void main() { float d = length(vAt); if (d > 1.) discard; float a = pow(1. - d, 1.7)*uK; o = vec4(mix(uC, vec3(1.), .5 - .3*uDark)*a, a*mix(1., .55, uDark)); }`;
export const POOL = /* glsl */`in vec2 vAt; uniform vec3 uC; uniform float uDark; out vec4 o; void main() { float d = length(vAt); if (d > 1.) discard; float a = .17*pow(1. - d*d, 2.)*(1. - .6*uDark); o = vec4(mix(uC, vec3(1.), .55)*a, a*.75); }`;

/** How big each piece is, one after the other: big ones, small ones and some in between, never two alike in a row. */
export const SIZES = [1.3, 0.55, 0.9, 0.42, 1.2, 0.65, 1.4, 0.48, 0.8, 1, 0.4, 1.25, 0.6, 1.35, 0.5];
export interface Loose { value: THREE.Vector4[] }
