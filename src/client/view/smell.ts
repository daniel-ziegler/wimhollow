// The good smell of a warm dish around somebody: a few curling wisps that rise from behind them and drift off. For the Picnic Skillet, whose smell enemies follow (features/larder.ts).
// It is one card that faces the camera, and nothing of it is drawn over a person, so faces stay clear.
import * as THREE from 'three';
import { custom, PERSON } from './ink';

/** In tiles: how wide and how high the card is, and how high over their feet it begins. */
const WIDE = 2.2, TALL = 2.2, FROM = 0.55;
const paint = () => custom(`out vec2 vAt; uniform vec3 uMiddle; void main() { vAt = vec2(position.x*${WIDE.toFixed(1)}, (position.y + .5)*${TALL.toFixed(1)}); vec4 v = viewMatrix*vec4(uMiddle, 1.); v.xy += vAt; v.z -= .2; gl_Position = projectionMatrix*v; }`,
  /* glsl */`in vec2 vAt; uniform float uTime, uShown, uSeed;
const vec3 TOAST = vec3(.86, .47, .24), WARM = vec3(1., .77, .50), CREAM = vec3(1., .95, .82);
float cut(vec2 p) { p = fract(p*vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.); }
float edge(float d) { float px = max(fwidth(d), .001); return smoothstep(px, -px, d); }
void over(inout vec4 c, vec3 tone, float a) { c = vec4(mix(c.rgb, tone, a), c.a + a*(1. - c.a)); }
void main() {
  vec4 c = vec4(WARM, 0.);
  for (int i = 0; i < 4; i++) {
    // Each wisp has a time and a place of its own, and the next one there goes another way.
    float k = float(i), t = uTime/2.9 + k*.27 + uSeed, turn = floor(t), q = fract(t), own = cut(vec2(k*17. + 3., turn*7. + uSeed*13.)), side = (k - 1.5)*.36 + (own - .5)*.16;
    float top = 2.05*(1. - (1. - q)*(1. - q)), low = max(0., top - 1.15*(.5 + .5*sin(q*3.1416))), y = vAt.y, s = (y - low)/max(.01, top - low); if (s < 0. || s > 1.) continue;
    // It sways more the higher it is, and leans the way the air goes.
    float sway = (.05 + .09*y)*sin(y*4.4 - uTime*2.1 + own*6.28), x = side*(1. + .22*y) + sway + .10*y*y*.5, slope = (.05 + .09*y)*4.4*cos(y*4.4 - uTime*2.1 + own*6.28), d = abs(vAt.x - x)/sqrt(1. + slope*slope);
    float wide = (.066 + .030*own)*pow(sin(3.1416*pow(s, .72)), .8), fades = smoothstep(0., .12, q)*(1. - smoothstep(.62, 1., q));
    over(c, TOAST, .55*edge(d - wide)*fades); over(c, WARM, .9*edge(d - wide*.74)*fades); over(c, CREAM, .95*edge(d - wide*.36)*fades*smoothstep(.1, .3, s));
  }
  c.a *= uShown; if (c.a < .004) discard; o = vec4(screen(c.rgb*c.rgb), c.a); }`,
  { uMiddle: { value: new THREE.Vector3() }, uTime: { value: 0 }, uShown: { value: 0 }, uSeed: { value: 0 } },
  { transparent: true, depthWrite: false, stencilWrite: true, stencilWriteMask: 0, stencilRef: 0, stencilFuncMask: PERSON, stencilFunc: THREE.EqualStencilFunc });

const CARD = new THREE.PlaneGeometry(1, 1), COMES = 400;
/** One for each person. Add `mesh` to the scene. */
export class Smell {
  readonly mesh = new THREE.Mesh(CARD, paint());
  private much = 0;
  constructor(seed: number) { this.mesh.frustumCulled = false; this.mesh.renderOrder = 2.8; this.mesh.material.uniforms.uSeed!.value = seed * 0.37 % 1; }
  /** Returns whether any of it is left. */
  frame(smells: boolean, at: { x: number; y: number; z: number }, strong: number, now: number, passed: number): boolean {
    const u = this.mesh.material.uniforms; this.much = Math.max(0, Math.min(1, this.much + (smells ? passed : -passed) / COMES)); (u.uMiddle!.value as THREE.Vector3).set(at.x, at.y + FROM, at.z); u.uTime!.value = now / 1000 % 1000; u.uShown!.value = this.much * strong; return this.much > 0;
  }
  dispose() { this.mesh.material.dispose(); }
}
