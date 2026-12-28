// The health that floats over an enemy: a row of little marks that works for the weakest and the strongest.
import * as THREE from 'three';
import { WEAPONS } from '../../../rules/features/combat';
import { COLORS, INK } from '../palette';

/** One mark is what a fist takes away, but there are never more than MOST. Beyond that each of them stands for more health. */
const EACH = WEAPONS.fists.moves[0].damage, MOST = 16;
/** In tiles: a mark with the gap after it, and that gap. */
const MARK = 0.095, GAP = 0.02;
/** From SNUG tiles on, which is a thistle imp's, the bar grows more slowly: with the root of the health, up to WIDEST. */
const SNUG = 1.05, SNUG_AT = 27, GROWS = 0.115, WIDEST = 1.9;
/** In tiles: how high the marks are, and the dark edge around them. */
const HIGH = 0.1, EDGE = 0.035;
/** In milliseconds: what a blow took stays lit, then runs out. */
const HOLD = 320, RUNS = 220;
/** A blow is news for this long. Whatever else takes health, such as fire, takes it in small bites and doesn't start over what is lit. */
const BLOW = 600;

const countFor = (most: number) => Math.min(MOST, Math.ceil(most / EACH));
/** How wide the bar of someone with this much health is, in tiles. */
export const wideFor = (most: number) => Math.min(countFor(most) * MARK, WIDEST, SNUG + GROWS * Math.max(0, Math.sqrt(most) - Math.sqrt(SNUG_AT)));

const SHAPE = new THREE.PlaneGeometry(1, 1), color = (hex: number) => ({ value: new THREE.Color(hex) });
const COLOR = { uInk: color(INK), uFull: color(COLORS.corals[2]), uLost: color(COLORS.golds[3]), uEmpty: color(0x6a4a5e) };

/** All of it is one flat piece, so that bars which overlap don't mix, and the gaps stay even however few pixels they get. */
export class HealthBar {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly size = { uWide: { value: 1 }, uPitch: { value: 1 }, uFill: { value: 1 }, uTrail: { value: 1 } };
  private most = 0; private hp = 0; private from = 0; private since = -1e9;
  constructor() {
    this.mesh = new THREE.Mesh(SHAPE, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...COLOR, ...this.size },
      vertexShader: `varying vec2 vP; uniform float uWide;
void main() { vP = position.xy*(vec2(uWide, ${HIGH}) + ${2 * EDGE}); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP, 0., 1.); }`,
      fragmentShader: `varying vec2 vP; uniform float uWide, uPitch, uFill, uTrail; uniform vec3 uInk, uFull, uLost, uEmpty;
void main() {
  float x = vP.x + uWide*.5, w = fwidth(vP.x)*.5, v = fwidth(vP.y)*.5, gap = min(${GAP}, uPitch*${(GAP / MARK).toFixed(3)})*.5;
  float side = abs(x - floor(x/uPitch + .5)*uPitch) - gap;
  float inside = smoothstep(-w, w, side)*(1. - smoothstep(-v, v, abs(vP.y) - ${HIGH / 2}))*step(0., x)*step(x, uWide);
  vec3 c = mix(uFull, mix(uLost, uEmpty, smoothstep(-w, w, x - uTrail)), smoothstep(-w, w, x - uFill));
  gl_FragColor = vec4(mix(uInk, c, inside), 1.);
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.renderOrder = 5; this.mesh.frustumCulled = false;
  }
  show(hp: number, most: number, hitAt: number, now: number) {
    const count = countFor(most), pitch = wideFor(most) / count;
    if (most !== this.most) {
      this.most = most; this.from = hp;
      this.size.uWide.value = wideFor(most); this.size.uPitch.value = pitch;
    } else if (hp < this.hp && (now - hitAt < BLOW || now - this.since > HOLD + RUNS)) { this.from = this.hp; this.since = now; }
    this.hp = hp;
    // A mark for a fist's blow is there or gone. One that stands for more can be partly gone, so that every hit shows.
    const whole = count * EACH >= most, at = (health: number) => pitch * (whole ? Math.ceil(health / EACH) : health / most * count);
    const left = 1 - Math.max(0, Math.min(1, (now - this.since - HOLD) / RUNS));
    // Whoever still stands has something left to see.
    this.size.uFill.value = hp > 0 ? Math.max(0.04, at(hp)) : 0;
    this.size.uTrail.value = at(hp + Math.max(0, this.from - hp) * left);
  }
  dispose() { this.mesh.material.dispose(); }
}
