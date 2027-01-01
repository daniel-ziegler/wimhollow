// The glowing trail behind Brightbeard's weapons: a band of golden light exactly where the blade went, hot along its tip and thin toward his hands. It only comes off the fast part of a swing (blade-trail.ts), in one smooth arc, and burns away from its older end.
import * as THREE from 'three';
import type { Traced } from '../wind/wind';
import { PAINT, rgb } from './wim';

interface Spot { tip: THREE.Vector3; inner: THREE.Vector3; at: number; gone: number }
interface Band extends Traced { spots: Spot[]; seed: number; hard: number }
/** How long a piece of it glows, in milliseconds, and how many pieces there can be. */
const GLOWS = 260, MOST = 220;

export class LightTrail {
  private readonly own = { uHeart: rgb(0xfffbe6), uMain: rgb(0xffc24d), uDeep: rgb(0xf08a24) };
  private readonly at = new Float32Array(MOST * 6); private readonly how = new Float32Array(MOST * 8);
  private readonly shape = new THREE.BufferGeometry(); private bands: Band[] = [];
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor() {
    this.shape.setAttribute('position', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage));
    // Across from the inner end (0) to the tip (1), how old from 0 to 1, how far along, and how strong.
    this.shape.setAttribute('aHow', new THREE.BufferAttribute(this.how, 4).setUsage(THREE.DynamicDrawUsage));
    this.shape.setIndex(new THREE.BufferAttribute(new Uint16Array(MOST * 6), 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(this.shape, new THREE.ShaderMaterial({
      ...PAINT, side: THREE.DoubleSide, uniforms: this.own,
      vertexShader: 'in vec4 aHow; out vec4 vHow; void main() { vHow = aHow; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: /* glsl */`in vec4 vHow; uniform vec3 uHeart, uMain, uDeep; out vec4 o;
        void main() {
          float u = vHow.x, old = clamp(vHow.y, 0., 1.), along = vHow.z, strong = vHow.w;
          // It burns away toward the tip, in a few long tongues.
          float tongue = .5 + .3*sin(along*1.7 + u*3.) + .2*sin(along*3.9 - u*5.), low = mix(.05, 1.05, pow(old, .75)) + (tongue - .5)*.34*(.35 + old);
          float body = smoothstep(low, low + .3, u)*(1. - smoothstep(.975, 1., u)), edge = smoothstep(.6, .93, u - old*.12);
          vec3 c = mix(mix(uDeep, uMain, smoothstep(low, low + .42, u)), uHeart, edge*(1. - old*.8));
          float a = body*mix(.5, .96, edge)*(1. - smoothstep(.55, 1., old))*strong;
          // Toward the inside it is light on what is behind it, and doesn't cover it.
          o = vec4(c*a*(1. + .3*edge*(1. - old)), a*mix(.72, .95, edge));
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
  }
  trace(_tint: unknown, hard: number): Traced { const band: Band = { over: false, spots: [], seed: Math.random() * 9, hard }; this.bands.push(band); return band; }
  along(trail: Traced, tip: THREE.Vector3, inner: THREE.Vector3, at: number) {
    const { spots } = trail as Band, had = spots.at(-1), to = this.mesh.parent, spot = { tip: tip.clone(), inner: inner.clone(), at, gone: 0 };
    if (to) { to.worldToLocal(spot.tip); to.worldToLocal(spot.inner); }
    if (had) spot.gone = had.gone + had.tip.distanceTo(spot.tip);
    spots.push(spot);
  }
  catchUp(now: number) { this.frame(now); }
  frame(now: number) {
    const index = this.shape.index!; let n = 0, k = 0;
    this.bands = this.bands.filter(b => b.spots.length ? now - b.spots.at(-1)!.at < GLOWS : !b.over);
    for (const { spots, seed } of this.bands) spots.forEach((s, i) => {
      if (now - s.at > GLOWS * 1.2 || n >= MOST) return;
      // Its older end is thinner from the beginning, so that it is a crescent and never a ring.
      const end = spots.at(-1)!.gone, old = (now - s.at) / GLOWS + 0.42 * Math.max(0, (end - s.gone) / Math.max(5, end)) ** 1.4, strong = Math.min(1, s.gone / 0.9) * (0.55 + 0.45 * Math.min(1, (end - s.gone) / 0.25 + (i === spots.length - 1 ? 1 : 0)));
      this.at.set([s.inner.x, s.inner.y, s.inner.z, s.tip.x, s.tip.y, s.tip.z], n * 6); this.how.set([0, old, s.gone + seed, strong, 1, old, s.gone + seed, strong], n * 8);
      if (i + 1 < spots.length && n + 1 < MOST) { const v = n * 2; (index.array as Uint16Array).set([v, v + 1, v + 2, v + 2, v + 1, v + 3], k); k += 6; }
      n++;
    });
    this.shape.setDrawRange(0, k); this.mesh.visible = k > 0;
    if (k) { index.needsUpdate = true; this.shape.getAttribute('position').needsUpdate = this.shape.getAttribute('aHow').needsUpdate = true; }
  }
  dispose() { this.shape.dispose(); this.mesh.material.dispose(); }
}
