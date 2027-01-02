// Fire on trial in the lab (rules/element-tricks.ts): it climbs up the enemy's own body with each stack (pack/worn.ts), and once the enemy is full it changes its shape: it breaks out over the head as a crown of three tips.
// Only its outline moves, there is no noise in it, and all crowns together are one call to the graphics chip. Shortly before a fire goes out it sinks, so that you see whom to hit next.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';

const MOST = 40;
/** In milliseconds: how fast it comes and goes, how long a stack too many shows, and how long before its end it sinks. */
const PACE = { comes: 90, goes: 200, beats: 260, sinks: 1300 } as const;
/** How high and how wide the crown is, as a part of the enemy's. */
const HIGH = 2.1, WIDE = 1.45;

interface Stands { readonly x: number; readonly y: number; readonly z: number; /** In tiles. */ readonly tall: number; readonly wide: number; /** How clear, from 0 to 1. */ readonly much: number }
interface One { at: Stands; there: number; sunk: number; beat: number; seen: boolean }
const near = (from: number, to: number, ms: number, takes: number) => from + (to - from) * (1 - Math.exp(-ms / takes));

const VERTEX = /* glsl */`attribute vec4 aHow; attribute vec4 aSize; varying vec4 vHow; varying vec2 vAt;
void main() {
  vHow = aHow; vAt = position.xy; vec4 w = modelMatrix*instanceMatrix*vec4(0., 0., 0., 1.);
  w.xyz += normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]))*position.x*aSize.x - normalize(vec3(viewMatrix[0][2], 0., viewMatrix[2][2]))*aSize.z; w.y += position.y*aSize.y; gl_Position = projectionMatrix*viewMatrix*w;
}`;
// vHow: how much of it is there, how bright a new stack makes it, how clear, and its own clock.
const FRAGMENT = /* glsl */`precision highp float; varying vec4 vHow; varying vec2 vAt;
/** How far inside one tongue: round below, and drawn out into a tip that leans. */
float tongue(vec2 p, float x, float high, float wide, float lean, float t) {
  float up = p.y/high; if (up > 1.) return -1.;
  float bend = lean*up*up + .13*up*sin(t*2.1 - up*3.2 + x*5.);
  return wide*pow(max(0., 1. - up), .72)*(.62 + .9*up*(1. - up)) - abs(p.x - x - bend);
}
float join(float a, float b) { float h = clamp(.5 + .5*(a - b)/.07, 0., 1.); return mix(b, a, h) + .07*h*(1. - h); }
void main() {
  float crown = vHow.x, t = vHow.w; vec2 p = vec2(vAt.x, vAt.y*1.04);
  float in1 = tongue(p, 0., .93 + .04*sin(t*1.7), .8, 0., t);
  in1 = join(in1, max(tongue(p, -.5*crown, (.68 + .05*sin(t*2.3 + 1.))*crown + .01, .62*crown, -.2, t + 2.), tongue(p, .5*crown, (.68 + .05*sin(t*2. + 4.))*crown + .01, .62*crown, .2, t + 4.)));
  if (in1 <= 0.) discard;
  // Three flat tones with clean steps, and the inner ones sit low. A full one has a pale heart.
  float deep = in1 - .1*vAt.y + .07*vHow.y, soft = fwidth(deep) + .004;
  vec3 c = mix(vec3(.93, .33, .1), vec3(1., .6, .15), smoothstep(-.005, -.005 + soft, deep - .06));
  c = mix(c, vec3(1., .9, .42), smoothstep(0., soft, deep - .15));
  c = mix(c, vec3(1., .98, .82), smoothstep(0., soft, deep - .32));
  float o = smoothstep(0., fwidth(in1) + .004, in1)*smoothstep(.24, .4, vAt.y)*vHow.z; gl_FragColor = vec4(c*o, o);
}`;

export class CalmFlames {
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly ones = new Map<number, One>(); private readonly how; private readonly size;
  constructor() {
    const shape = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0); this.how = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); this.size = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    shape.setAttribute('aHow', this.how); shape.setAttribute('aSize', this.size);
    this.mesh = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERTEX, fragmentShader: FRAGMENT }), MOST);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; this.mesh.renderOrder = 2;
  }
  clear() { this.ones.clear(); }
  /** One more stack came that no longer fits: it flares up for a moment. */
  flares(id: number) { const one = this.ones.get(id); if (one) one.beat = 1; }
  /** Says in each picture who is full of fire, and for how long still, in milliseconds. */
  tell(id: number, left: number, at: Stands) {
    if (left <= 0) return;
    let one = this.ones.get(id); if (!one) this.ones.set(id, one = { at, there: 0, sunk: 0, beat: 1, seen: true });
    one.at = at; one.seen = true; one.sunk = 1 - clamp(left / PACE.sinks);
  }
  frame(now: number, elapsedMs: number) {
    const ms = Math.min(100, elapsedMs); let n = 0;
    for (const [id, one] of this.ones) {
      one.there = near(one.there, one.seen ? 1 : 0, ms, one.seen ? PACE.comes : PACE.goes); one.beat = Math.max(0, one.beat - ms / PACE.beats);
      if (!one.seen && one.there < 0.03) { this.ones.delete(id); continue; }
      one.seen = false; if (n >= MOST) continue;
      const { at, there, beat } = one, high = at.tall * HIGH * (0.5 + 0.5 * there) * (1 - 0.3 * one.sunk) * (1 + 0.16 * beat * beat), wide = at.wide * WIDE * (1 - 0.25 * one.sunk) * (1 + 0.12 * beat);
      this.mesh.setMatrixAt(n, AT.makeTranslation(at.x, at.y, at.z)); this.how.setXYZW(n, there, beat, Math.min(1, there * 2) * at.much, now / 1000 % 1000 * (1 + 0.15 * (id % 3)) + id * 1.7); this.size.setXYZW(n++, wide, high, at.wide * 0.35, 0);
    }
    this.mesh.count = n; this.mesh.visible = n > 0; if (n) this.mesh.instanceMatrix.needsUpdate = this.how.needsUpdate = this.size.needsUpdate = true;
  }
}
const AT = new THREE.Matrix4();
