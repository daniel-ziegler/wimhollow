// Falling snow over the mountain, more of it further up and on a rainy day, and what a breeze lifts off the snowfields.
import * as THREE from 'three';
import { carved } from '../features/small-ruins';
import { custom } from '../ink';
import { SKY } from '../sky';
import type { Breeze } from './breeze';
import { highIn, snowfall, snowIn } from './ground';
import { COS, SIN, type Seen } from './picture';

/** MORE: how many flakes come on top when it snows instead of raining. */
const FLAKES = 260, MORE = 420, PUFFS = 44, WISPS = 3, GRAINS = 7, EACH = WISPS + GRAINS;
interface Puff { u: number; s: number; age: number; long: number; size: number; wave: number; grains: (readonly [number, number, number])[] }

export class Snow {
  readonly group = new THREE.Group();
  private readonly flakes: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly blown: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly spots = new Float32Array(PUFFS * EACH * 4);
  private readonly shown = new Float32Array(PUFFS * EACH);
  private readonly puffs: Puff[] = [];
  private readonly values: { uSeen: { value: THREE.Vector4 }; uDrift: { value: THREE.Vector3 }; uMany: { value: number }; uSnows: { value: number } };

  constructor(private readonly breeze: Breeze, seen: { value: THREE.Vector4 }) {
    this.values = { uSeen: seen, uDrift: { value: new THREE.Vector3() }, uMany: { value: 0 }, uSnows: { value: 0 } };
    const card = new THREE.PlaneGeometry(1, 1), over = { transparent: true, depthWrite: false, depthTest: false } as const, make = (count: number) => { const g = new THREE.InstancedBufferGeometry(); g.index = card.index; g.setAttribute('position', card.getAttribute('position')); g.instanceCount = count; return g; };
    const paint = /* glsl */`in vec2 vAt; in float vShown; void main() { float d = length(vAt), e = fwidth(d); o = vec4(screen(vec3(1.)*mix(uTint, vec3(1.), .3)), vShown*(1. - smoothstep(1. - e*2., 1. - e*.5, d))); if (o.a < .01) discard; }`;
    // Flakes keep their place over the land while the picture moves, and come back in on the other side.
    const falling = make(FLAKES + MORE);
    falling.setAttribute('aFlake', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: (FLAKES + MORE) * 4 }, Math.random)), 4));
    this.flakes = new THREE.Mesh(falling, custom(/* glsl */`in vec4 aFlake; uniform vec4 uSeen; uniform vec3 uDrift; uniform float uMany, uSnows; out vec2 vAt; out float vShown;
void main() { vAt = position.xy*2.; float extra = float(max(gl_InstanceID - ${FLAKES}, 0))/${MORE}.;
  // Each flake comes and goes softly as the wind and the weather turn, because a single one that switches on in the air is seen.
  vShown = .85*smoothstep(aFlake.w*.9, aFlake.w*.9 + .1, uMany)*(gl_InstanceID < ${FLAKES} ? 1. : smoothstep(extra*.85, extra*.85 + .15, uSnows)); vec2 room = uSeen.zw*2. + .6; float speed = .6 + aFlake.z*.8; vec2 p = aFlake.xy*97. + vec2(uDrift.x*speed + .25*sin(uDrift.z*.9 + aFlake.w*40.), -uDrift.y*speed);
  p = (fract((p - uSeen.xy)/room) - .5)*room; p += position.xy*speed*.075*(1. + uSnows*(.25 + 1.3*aFlake.z*aFlake.z)); gl_Position = vec4(p/uSeen.zw, 0., 1.); if (vShown <= 0.) gl_Position = vec4(2.); }`, paint, this.values, over));
    const blown = make(PUFFS * EACH);
    blown.setAttribute('aSpot', new THREE.InstancedBufferAttribute(this.spots, 4)); blown.setAttribute('aShown', new THREE.InstancedBufferAttribute(this.shown, 1));
    this.blown = new THREE.Mesh(blown, custom(/* glsl */`in vec4 aSpot; in float aShown; uniform vec4 uSeen; out vec2 vAt; out float vShown;
void main() { vAt = position.xy*2.; vShown = aShown; gl_Position = vec4((aSpot.xy + position.xy*aSpot.zw - uSeen.xy)/uSeen.zw, 0., 1.); if (vShown <= 0.) gl_Position = vec4(2.); }`, paint, this.values, over));
    for (const mesh of [this.flakes, this.blown]) { mesh.frustumCulled = false; mesh.renderOrder = 50; this.group.add(mesh); }
  }

  /** v: how far down the mountain you are. */
  frame(seconds: number, { u, wide, tall }: Seen, v: number) {
    const { breeze, values: { uDrift, uMany }, puffs } = this;
    // Up close, flakes would cover the words of a small ruin.
    this.group.visible = !breeze.still && v < 41 && carved.read === null;
    if (!this.group.visible) return;
    const blow = breeze.at(u), snows = snowfall.much * SKY.uRain.value, up = Math.min(1, Math.max(0.12, (26 - v) / 34)) * Math.min(1, Math.max(0, (41 - v) / 5));
    uDrift.value.x += seconds * (0.55 + blow * 4.6); uDrift.value.y += seconds * (0.95 + blow * 0.3 + snows * 0.5); uDrift.value.z += seconds;
    uMany.value = Math.min(1, up * (0.3 + wide * tall / 900) * (1 + blow * 0.9) + snows * 0.5);
    this.values.uSnows.value = snows; this.flakes.geometry.instanceCount = FLAKES + Math.min(MORE, Math.ceil(MORE * snows / 0.85));
    if (blow > 0.35) for (let i = 0; i < 4 && puffs.length < PUFFS; i++) {
      const a = u + (Math.random() * 1.15 - 0.65) * wide, b = v + (Math.random() - 0.5) * tall / SIN * 1.1;
      if (snowIn(a, b)) puffs.push({ u: a, s: highIn(a, b) * COS - b * SIN + 0.08, age: 0, long: 0.9 + Math.random() * 0.9, size: 0.5 + Math.random() * 0.7, wave: Math.random() * 6, grains: Array.from({ length: GRAINS }, () => [Math.random() * 1.6 - 0.8, Math.random() * 0.34 - 0.05, 0.5 + Math.random()] as const) });
    }
    if (!puffs.length && !this.blown.visible) return;
    this.shown.fill(0);
    let n = 0;
    const add = (x: number, y: number, w: number, h: number, a: number) => { this.spots.set([x, y, w, h], n * 4); this.shown[n++] = a; };
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i]!;
      p.age += seconds / p.long; p.u += seconds * (1 + breeze.at(p.u) * 3.4); p.s += seconds * 0.12;
      if (p.age >= 1) { puffs.splice(i, 1); continue; }
      const k = Math.sin(p.age * Math.PI), y = p.s + 0.05 * Math.sin(p.age * 5 + p.wave), grown = 0.6 + p.age * 0.6;
      for (let q = 0; q < WISPS; q++) add(p.u - q * 0.22 * p.size, y - q * 0.035, (1.1 - q * 0.2) * p.size * grown, 0.15 * p.size, k * 0.2);
      for (const [a, b, r] of p.grains) add(p.u + a * p.size, y + b * p.size, 0.05 * r, 0.05 * r, k * 0.9);
    }
    this.blown.visible = n > 0;
    for (const name of ['aSpot', 'aShown']) this.blown.geometry.getAttribute(name).needsUpdate = true;
  }
  dispose() { for (const mesh of [this.flakes, this.blown]) { mesh.geometry.dispose(); mesh.material.dispose(); } }
}
