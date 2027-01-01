// The harvest moon behind whoever ate Harvest Moon Crêpes: a large, painted moon that comes up out of the ground behind them, as on the evening of a harvest. It is full at first and wanes with each thing that it makes three times as much of, so that people see how many are left.
// It hangs behind the person on a card that faces the camera, so the ground is its horizon and the person always stands in front of it.
import * as THREE from 'three';
import { custom, PERSON } from './ink';

/** In tiles: how large it is from its middle, how far its light reaches, how high it hangs over their feet, how far behind them, and from how deep it comes up. In milliseconds: how long it takes to come up, how long it shines after a harvest, and how long it takes to go. */
const DISC = 0.62, WIDE = 1.15, HIGH = 1.62, BEHIND = 0.75, DEEP = 1.7, RISES = 1100, SHINES = 750, GOES = 500;
/** The thinnest that it gets, as a part of the whole. */
const THIN = 0.16;

const paint = () => custom(`out vec2 vAt; uniform vec3 uMiddle; void main() { vAt = position.xy*2.*${WIDE.toFixed(2)}; vec4 v = viewMatrix*vec4(uMiddle, 1.); v.xy += vAt; v.z -= ${BEHIND.toFixed(2)}; gl_Position = projectionMatrix*v; }`,
  /* glsl */`in vec2 vAt; uniform float uTime, uFull, uShines, uShown;
const vec3 RIM = vec3(.80, .34, .10), DEEPER = vec3(.93, .50, .13), GOLDEN = vec3(1., .80, .34), PALE = vec3(1., .95, .72), WHITE = vec3(1., .99, .91);
float cut(vec2 p) { p = fract(p*vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.); }
float puffs(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(cut(i), cut(i + vec2(1,0)), f.x), mix(cut(i + vec2(0,1)), cut(i + vec2(1,1)), f.x), f.y); }
float edge(float at, float d) { float px = max(fwidth(d), .001); return smoothstep(at + px, at - px, d); }
void main() {
  vec2 p = vAt/${DISC.toFixed(2)}; float d = length(p), soft = puffs(p*3.1 + 7.)*.6 + puffs(p*7.3 + 2.)*.4;
  // Turned a little, as a moon low in the sky is.
  vec2 q = mat2(.906, -.423, .423, .906)*p; float half_ = sqrt(max(0., 1. - q.y*q.y)), ends = half_*(1. - 2.*uFull) + (soft - .5)*.09*(1. - uFull);
  float lit = uFull > .99 ? 1. : smoothstep(-.025, .025, q.x - ends), disc = edge(1., d);
  // Its face, in clean steps like everything painted here: pale gold with a deeper side away from the light, wide seas, and a few craters. Nothing on it is glossy, or it would be a glass ball.
  float sea = puffs(p*1.45 + vec2(3.3, 8.1))*.7 + puffs(p*3.6 + 1.7)*.3, up = dot(p, vec2(-.5, .7)) + (soft - .5)*.3, px = max(fwidth(d), .004);
  vec3 face = mix(mix(GOLDEN, PALE, .4), PALE, smoothstep(-.3 - px, -.3 + px, up)), sunk = mix(DEEPER, GOLDEN, .72);
  face = mix(face, sunk, .55*smoothstep(.50 - px, .50 + px, sea)); face = mix(face, sunk, .35*smoothstep(.60 - px, .60 + px, sea));
  for (int i = 0; i < 5; i++) {
    vec3 pit = i == 0 ? vec3(-.42, .42, .17) : i == 1 ? vec3(.36, .55, .10) : i == 2 ? vec3(-.66, .02, .10) : i == 3 ? vec3(.62, .12, .13) : vec3(.02, .16, .08);
    vec2 to = p - pit.xy; float far = length(to)/pit.z; face = mix(face, WHITE, .75*edge(1.22, far)*step(.0, dot(to, vec2(.5, -.7)))); face = mix(face, sunk, .7*edge(1., far)); face = mix(face, PALE, .6*edge(.72, length(to - pit.z*vec2(.18, -.24))/pit.z));
  }
  face = mix(face, WHITE, .8*edge(1., d)*smoothstep(.0, .12, d - .90 + .25*(up - .75)));
  face = mix(face, WHITE, .55*uShines);
  // Its dark side stays as a thin veil, so that it is still a whole moon.
  vec4 c = vec4(mix(RIM, face, lit), disc*mix(.26, 1., lit));
  // Around it the air shines, in two wide steps whose edges breathe. It comes from the bright side.
  float side = mix(1., smoothstep(-1., .9, q.x), 1. - uFull), breath = (puffs(vec2(atan(p.y, p.x)*2.2 + 9., uTime*.35)) - .5)*.06;
  float near = 1. - smoothstep(1.20, 1.25, d + breath), wide = 1. - smoothstep(1.50, 1.57, d - breath), haze = pow(max(0., 1. - (d - 1.)/.8), 2.);
  float air = (near*.3 + wide*.14 + haze*.26)*side*(1. + 1.1*uShines);
  // As it gives something, light goes out from it all around.
  float goes = 1. + .85*(1. - uShines), ring = uShines > .001 ? edge(goes, d)*(1. - edge(goes - .16*uShines, d))*uShines : 0.;
  vec4 around = vec4(mix(GOLDEN, PALE, near*.75 + ring), min(.9, max(air, ring*.8)));
  c = vec4(mix(around.rgb, c.rgb, disc*max(lit, .55)), max(c.a, around.a*(1. - disc*lit)));
  // Two thin clouds drift past in front of it, brighter where the moon shines through.
  for (int i = 0; i < 2; i++) {
    float k = float(i), x = p.x*(i == 0 ? 1. : -1.) + uTime*(.07 + .03*k), y = p.y + .36 - .62*k + .05*sin(p.x*2.6 + k*2.), body = puffs(vec2(x*1.25 + k*19., 4.))*.7 + puffs(vec2(x*3.4 + k*7., 9.))*.3;
    float thick = .14*smoothstep(.42, .8, body), cloud = smoothstep(.02, -.01, abs(y) - thick)*(1. - smoothstep(1.05, 1.45, d))*step(.004, thick);
    c = vec4(mix(c.rgb, mix(PALE, WHITE, step(0., y)), cloud*.8), max(c.a, cloud*.62));
  }
  c.a *= uShown*(1. - smoothstep(1.7, 1.84, d)); if (c.a < .004) discard;
  o = vec4(screen(c.rgb*c.rgb), c.a); }`,
  { uMiddle: { value: new THREE.Vector3() }, uTime: { value: 0 }, uFull: { value: 1 }, uShines: { value: 0 }, uShown: { value: 1 } },
  { transparent: true, depthWrite: false, stencilWrite: true, stencilWriteMask: 0, stencilRef: 0, stencilFuncMask: PERSON, stencilFunc: THREE.EqualStencilFunc });

const CARD = new THREE.PlaneGeometry(1, 1), out = (t: number) => 1 - (1 - t) ** 3, part = (t: number) => Math.max(0, Math.min(1, t));
/** One for each person. Add `mesh` to the scene. */
export class HarvestMoon {
  readonly mesh = new THREE.Mesh(CARD, paint());
  private many = 0; private from = 1; private full = 1; private rose = -Infinity; private gave = -Infinity; private went = 0;
  constructor() { this.mesh.frustumCulled = false; this.mesh.renderOrder = 2.4; }
  /** left: how many it still works for, of `most`. strong: how much of it shows. Returns how brightly it shines, or null once it is gone. */
  frame(left: number, most: number, at: { x: number; y: number; z: number }, strong: number, now: number): number | null {
    if (left !== this.many) {
      if (left > this.many) { if (!this.many) this.rose = now; } else { this.from = this.full; this.gave = now; if (!left) this.went = now; }
      this.many = left;
    }
    const gone = left ? 0 : part((now - this.went - SHINES * 0.4) / GOES); if (gone >= 1 || (!left && !this.went)) return null;
    const goal = left >= most ? 1 : THIN + (1 - THIN) * Math.max(0, left - 1) / (most - 1) * 0.94, given = part((now - this.gave) / SHINES); this.full = this.gave > this.rose ? this.from + (goal - this.from) * (given * given * (3 - 2 * given)) : goal;
    const up = out(part((now - this.rose) / RISES)), shines = Math.max(1 - given, 0.5 * Math.sin(Math.PI * part((now - this.rose - RISES * 0.45) / 900))), u = this.mesh.material.uniforms;
    (u.uMiddle!.value as THREE.Vector3).set(at.x, at.y + HIGH - DEEP * (1 - up) - 0.25 * gone + 0.03 * Math.sin(now / 1100), at.z);
    u.uTime!.value = now / 1000 % 1000; u.uFull!.value = this.full; u.uShines!.value = shines; const shown = strong * (1 - gone); u.uShown!.value = shown;
    return shown * (0.8 + 0.4 * shines) * up;
  }
  dispose() { this.mesh.material.dispose(); }
}
