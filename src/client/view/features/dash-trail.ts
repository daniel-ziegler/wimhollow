// The light that Brightbeard leaves behind when he dashes through the woods (rules/features/bosses/roams.ts): a broad band of it along his whole way, in the gold of his weapons' trail (light-trail.ts). It stands for a moment, and then burns away, its older end first.
import * as THREE from 'three';
import { PAINT, rgb } from './wim';

interface Spot { x: number; y: number; z: number; at: number; gone: number; /** Which dash it belongs to. */ dash: number }
/** How long a piece of it glows, in milliseconds, half its width in tiles, and how many pieces there can be. */
const GLOWS = 1300, WIDE = 1.15, MOST = 160;

export class DashTrail {
  private readonly at = new Float32Array(MOST * 6); private readonly way = new Float32Array(MOST * 6); private readonly how = new Float32Array(MOST * 8);
  private readonly shape = new THREE.BufferGeometry(); private spots: Spot[] = []; private dash = 0;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor() {
    this.shape.setAttribute('position', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage));
    this.shape.setAttribute('aWay', new THREE.BufferAttribute(this.way, 3).setUsage(THREE.DynamicDrawUsage));
    // Across from -1 to 1, how old from 0 to 1, how far along, and how far it is to the nearer end.
    this.shape.setAttribute('aHow', new THREE.BufferAttribute(this.how, 4).setUsage(THREE.DynamicDrawUsage));
    this.shape.setIndex(new THREE.BufferAttribute(new Uint16Array(MOST * 6), 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(this.shape, new THREE.ShaderMaterial({
      ...PAINT, side: THREE.DoubleSide, uniforms: { uHeart: rgb(0xffedb4), uMain: rgb(0xffb41c), uDeep: rgb(0xff7608) },
      // It always shows its broad side, whichever way he went.
      vertexShader: `in vec3 aWay; in vec4 aHow; out vec4 vHow; void main() { vHow = aHow; vec4 p = modelViewMatrix*vec4(position, 1.); vec2 w = (modelViewMatrix*vec4(aWay, 0.)).xy; p.xy += normalize(vec2(-w.y, w.x) + 1e-5)*aHow.x*${WIDE.toFixed(2)}; gl_Position = projectionMatrix*p; }`,
      fragmentShader: /* glsl */`in vec4 vHow; uniform vec3 uHeart, uMain, uDeep; out vec4 o;
        void main() {
          float old = clamp(vHow.y, 0., 1.), along = vHow.z, u = vHow.x, ends = smoothstep(0., 2.2, vHow.w);
          // One flame, like the one behind his weapons: hot in the middle, and it burns away toward there from both sides, in slow, wide waves and without any stripes.
          float side = u < 0. ? 1.7 : 0., wave = .6*sin(along*1.3 + side + old*2.) + .4*sin(along*2.9 - side*2. - old*3.), sways = (.08 + .14*old)*sin(along*.6);
          float wide = max(0., (mix(.64, .02, pow(old, .8)) + wave*(.17 + .08*old))*ends), off = abs(u - sways);
          float body = 1. - smoothstep(wide*.55, wide + .03, off), deep = 1. - smoothstep(0., wide + .01, off), heart = (1. - smoothstep(wide*.1, wide*.5 + .01, off))*(1. - old);
          float beyond = (1. - smoothstep(wide*.5, wide + .24, off))*ends;
          vec3 c = mix(mix(uDeep, uMain, smoothstep(.1, .7, deep)), uHeart, heart*.9);
          float gone = 1. - smoothstep(.6, 1., old), a = max(body*mix(.42, .9, deep), beyond*beyond*.5)*gone;
          if (a < .004) discard;
          o = vec4(c*a*(1. + .18*heart), a*mix(.5, .9, deep));
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
  }
  /** A new dash begins, so its light doesn't hang together with the last one. */
  begins() { this.dash++; }
  add(x: number, y: number, z: number, at: number) {
    const had = this.spots.at(-1), same = had?.dash === this.dash, long = same ? Math.hypot(x - had.x, z - had.z) : 0;
    if (same && long < 0.25) return;
    this.spots.push({ x, y, z, at, gone: same ? had.gone + long : 0, dash: this.dash });
  }
  frame(now: number) {
    this.spots = this.spots.filter(s => now - s.at < GLOWS).slice(-MOST);
    const { spots } = this, index = this.shape.index!.array as Uint16Array; let k = 0;
    spots.forEach((s, i) => {
      const next = spots[i + 1]?.dash === s.dash ? spots[i + 1]! : null, last = spots[i - 1]?.dash === s.dash ? spots[i - 1]! : null, a = last ?? s, b = next ?? s, way = [b.x - a.x, b.y - a.y, b.z - a.z];
      let end = s; for (let j = i; spots[j]?.dash === s.dash; j++) end = spots[j]!;
      let first = s; for (let j = i; spots[j]?.dash === s.dash; j--) first = spots[j]!;
      const old = (now - s.at) / GLOWS, near = Math.min(s.gone - first.gone, (end.gone - s.gone) * 2 + 0.6);
      this.at.set([s.x, s.y, s.z, s.x, s.y, s.z], i * 6); this.way.set([...way, ...way], i * 6); this.how.set([-1, old, s.gone, near, 1, old, s.gone, near], i * 8);
      if (next) { const v = i * 2; index.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], k); k += 6; }
    });
    this.shape.setDrawRange(0, k); this.mesh.visible = k > 0;
    if (k) { this.shape.index!.needsUpdate = true; for (const name of ['position', 'aWay', 'aHow']) this.shape.getAttribute(name).needsUpdate = true; }
  }
  dispose() { this.shape.dispose(); this.mesh.material.dispose(); }
}
