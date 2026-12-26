// The health that floats over an enemy: one smooth bar that works for the weakest and the strongest.
import * as THREE from 'three';
import { COLORS, INK } from '../palette';

/** In tiles. It grows with the root of the greatest health: four times as much makes it twice as long, until it would cover its neighbors. */
const WIDE = 0.12, WIDEST = 1.5, HIGH = 0.115, LINE = 0.034;
/** How much health lies between two marks: the finest of these that needs no more than MOST of them. */
const STEPS = [10, 25, 50, 100, 250, 500, 1000] as const, MOST = 11;
/** In milliseconds: what a blow took stays lit, then runs out. */
const HOLD = 320, RUNS = 220;
/** A blow is news for this long. Whatever else takes health, such as fire, takes it in small bites and doesn't start over what is lit. */
const BLOW = 600;

export const wideFor = (most: number) => Math.min(WIDEST, WIDE * Math.sqrt(most));
export const stepFor = (most: number) => STEPS.find(step => most / step <= MOST) ?? STEPS.at(-1)!;

const SHAPE = new THREE.PlaneGeometry(1, 1), color = (hex: number) => ({ value: new THREE.Color(hex) });
const COLOR = { uInk: color(INK), uFull: color(COLORS.corals[2]), uLight: color(COLORS.corals[3]), uLost: color(COLORS.golds[3]), uEmpty: color(0x6a4a5e) };

export class HealthBar {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly size = { uWide: { value: 1 }, uFill: { value: 1 }, uTrail: { value: 1 }, uStep: { value: 1 } };
  private most = 0; private hp = 0; private from = 0; private since = -1e9;
  constructor() {
    this.mesh = new THREE.Mesh(SHAPE, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...COLOR, ...this.size },
      vertexShader: `varying vec2 vP; uniform float uWide;
void main() { vP = position.xy*(vec2(uWide, ${HIGH}) + ${(2 * LINE + 0.04).toFixed(3)}); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP, 0., 1.); }`,
      fragmentShader: `varying vec2 vP; uniform float uWide, uFill, uTrail, uStep; uniform vec3 uInk, uFull, uLight, uLost, uEmpty;
float box(vec2 p, vec2 h, float r) { vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  vec2 h = vec2(uWide, ${HIGH})*.5; float d = box(vP, h, .045), w = fwidth(vP.x) + fwidth(vP.y), x = vP.x + h.x;
  float soft = w*.35, at = uStep > 0. ? abs(x - max(1., floor(x/uStep + .5))*uStep) : 1.;
  // Flat color in two steps, lighter where the sun comes from.
  vec3 full = mix(uFull, uLight, smoothstep(-soft, soft, vP.y - .016));
  vec3 c = mix(mix(uEmpty, uLost, 1. - smoothstep(-soft, soft, x - uTrail)), full, 1. - smoothstep(-soft, soft, x - uFill));
  // The marks hang down from the top edge. None of them stands at the very end.
  float mark = (1. - smoothstep(-soft, soft, at - .011))*smoothstep(-soft, soft, vP.y + .012)*step(x, uWide - uStep*.15);
  c = mix(c, uInk, max(mark, smoothstep(-soft, soft, d)));
  gl_FragColor = vec4(c, 1. - smoothstep(-soft, soft, d - ${LINE}));
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.renderOrder = 5; this.mesh.frustumCulled = false;
  }
  show(hp: number, most: number, hitAt: number, now: number) {
    if (most !== this.most) {
      this.most = most; this.from = hp;
      this.size.uWide.value = wideFor(most); this.size.uStep.value = stepFor(most) / most * wideFor(most);
    } else if (hp < this.hp) {
      if (now - hitAt < BLOW || now - this.since > HOLD + RUNS) { this.from = this.hp; this.since = now; }
    }
    this.hp = hp;
    const left = 1 - Math.max(0, Math.min(1, (now - this.since - HOLD) / RUNS)), wide = wideFor(most), at = (health: number) => health / most * wide;
    // Whoever still stands has something left to see.
    this.size.uFill.value = hp > 0 ? Math.max(0.035, at(hp)) : 0;
    this.size.uTrail.value = at(hp + Math.max(0, this.from - hp) * left);
  }
  dispose() { this.mesh.material.dispose(); }
}
