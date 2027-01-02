// A hoop of light around every enemy that a ring of Radiance has made weaker (rules/base-elements.ts). It comes in from outside, closes around the body below its face, and opens and fades when its time is up.
import * as THREE from 'three';

const MOST = 32, CLOSES = 320, GOES = 450;
/** In tiles: how far out it begins. tilt: how far it leans, turns: how fast that goes around. */
const HOOP = { from: 2.2, tilt: 0.16, turns: 1.6 };
interface Spot { readonly x: number; readonly y: number; readonly z: number; /** Where it is, over the ground, and how wide. */ readonly high: number; readonly wide: number }
const AT = new THREE.Matrix4(), TURN = new THREE.Quaternion(), LEAN = new THREE.Euler(), SIZE = new THREE.Vector3(), PLACE = new THREE.Vector3();

export class Hoops {
  readonly mesh; private readonly clear_ = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1);
  private readonly ones = new Map<number, { since: number; until: number }>();
  constructor() {
    // A band that stands upright, bright along its middle.
    const band = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true); band.setAttribute('aClear', this.clear_);
    this.mesh = new THREE.InstancedMesh(band, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 } },
      vertexShader: 'attribute float aClear; varying float vClear; varying vec2 vAt; void main() { vClear = aClear; vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uTime; varying float vClear; varying vec2 vAt;
void main() { float off = abs(vAt.y - .5) * 2., line = 1. - smoothstep(.42, .54, off), edge = 1. - smoothstep(.72, .84, off), soft = pow(1. - off, 1.2) * .4, gleam = pow(.5 + .5 * sin((vAt.x - uTime * .5) * 6.2832 * 2.), 6.);
  float o = max(edge * .96, soft) * vClear; if (o < .01) discard;
  gl_FragColor = vec4(mix(vec3(.85, .5, .1), mix(vec3(1., .84, .36), vec3(1., .98, .84), .35 + .65 * gleam), line), o); }` }), MOST);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; this.mesh.renderOrder = 3;
  }
  clear() { this.ones.clear(); }
  /** One that is there stays closed and only lasts longer. */
  put(id: number, now: number, ms: number) { const was = this.ones.get(id); this.ones.set(id, { since: was && was.until > now ? was.since : now, until: now + ms }); }
  frame(now: number, where: (id: number) => Spot | null) {
    let n = 0;
    for (const [id, { since, until }] of this.ones) {
      const at = where(id); if (!at || now >= until) { this.ones.delete(id); continue; }
      if (n >= MOST) continue;
      const t = Math.min(1, (now - since) / CLOSES), closes = 1 - (1 - t) ** 3, goes = Math.min(1, (until - now) / GOES), wide = at.wide * (1 + (HOOP.from - 1) * (1 - closes) + 0.5 * (1 - goes)), turn = now / 1000 * HOOP.turns + id;
      LEAN.set(Math.sin(turn) * HOOP.tilt, 0, Math.cos(turn) * HOOP.tilt);
      AT.compose(PLACE.set(at.x, at.y + at.high, at.z), TURN.setFromEuler(LEAN), SIZE.set(wide, 0.15, wide));
      this.mesh.setMatrixAt(n, AT); this.clear_.setX(n++, closes * goes);
    }
    this.mesh.material.uniforms.uTime!.value = now / 1000 % 1000;
    this.mesh.count = n; this.mesh.visible = n > 0; if (n) this.mesh.instanceMatrix.needsUpdate = this.clear_.needsUpdate = true;
  }
}
