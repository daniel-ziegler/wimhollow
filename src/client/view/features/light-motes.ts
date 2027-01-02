// The light that Brightbeard gathers before a blow: drops of it come loose from the air and the ground around his weapon, curve in toward it, faster and faster, and go into the blade. When he lets go, a few are torn off the blade and burn out behind it.
import * as THREE from 'three';
import { FACING, PAINT, rgb } from './wim';

interface Mote { at: THREE.Vector3; speed: THREE.Vector3; age: number; lasts: number; size: number; share: number; seed: number; in: boolean }
const MOST = 48, v = new THREE.Vector3(), to = new THREE.Vector3(), side = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class LightMotes {
  private motes: Mote[] = []; private due = 0;
  private readonly at = new Float32Array(MOST * 4); private readonly way = new Float32Array(MOST * 4);
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor() {
    const shape = new THREE.PlaneGeometry(2, 2);
    shape.setAttribute('aAt', new THREE.InstancedBufferAttribute(this.at, 4).setUsage(THREE.DynamicDrawUsage)); shape.setAttribute('aWay', new THREE.InstancedBufferAttribute(this.way, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({
      ...PAINT, uniforms: { ...FACING, uHeart: rgb(0xfff3b8), uMain: rgb(0xffbe2e), uDeep: rgb(0xff8412) },
      // A drop with its round end ahead and a tail as long as it is fast.
      vertexShader: /* glsl */`in vec4 aAt, aWay; uniform vec3 uR, uU, uV; out vec2 vAt; out float vThere, vLong;
        void main() {
          vAt = position.xy; vThere = aWay.w; vec2 w = vec2(dot(aWay.xyz, uR), dot(aWay.xyz, uU)); float fast = length(w); w = fast > .01 ? w/fast : vec2(0., 1.);
          vLong = 1. + min(2.2, fast*.24); vec2 p = vec2(position.x, position.y*vLong - (vLong - 1.))*aAt.w, q = vec2(w.y, -w.x)*p.x + w*p.y;
          gl_Position = projectionMatrix*viewMatrix*(modelMatrix*vec4(aAt.xyz, 1.) + vec4(uR*q.x + uU*q.y, 0.));
        }`,
      fragmentShader: /* glsl */`in vec2 vAt; in float vThere, vLong; uniform vec3 uHeart, uMain, uDeep; out vec4 o;
        void main() {
          float y = vAt.y*vLong, top = vLong - 1.; vec2 p = vec2(vAt.x, max(0., y - top)); float back = clamp((top - y)/max(.001, 2.*vLong - 1.), 0., 1.);
          float d = length(p)/mix(1., .12, pow(back, .7)), body = 1. - smoothstep(.38, .62, d), glow = pow(max(0., 1. - d), 2.)*.5, a = max(body, glow)*(1. - back*.9)*vThere;
          if (a < .01) discard; o = vec4(mix(mix(uDeep, uMain, smoothstep(.9, .5, d)), uHeart, smoothstep(.45, .1, d))*a*1.15, a*.8);
        }`,
    }), MOST);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4.1; this.mesh.visible = false;
  }
  /** much: how much he has gathered, 0 to 1. tip, inner: where his weapon is, in the world. cuts: whether it is in the fast part of a blow. */
  frame({ much, tip, inner }: { much: number; tip: THREE.Vector3 | null; inner: THREE.Vector3 }, cuts: boolean, floor: number, seconds: number) {
    if (tip && (much > 0.05 || cuts)) {
      this.due += seconds * (cuts ? 46 : 12 + 22 * much);
      for (; this.due > 1; this.due--) {
        if (this.motes.length >= MOST) continue;
        // More of it goes to the far end, where it hits.
        const share = 1 - Math.random() ** 1.6 * 0.8, size = 0.06 + 0.1 * Math.random() ** 2; v.copy(inner).lerp(tip, share);
        if (cuts) { this.motes.push({ at: v.clone(), speed: new THREE.Vector3(Math.random() - 0.5, 0.3 + Math.random(), Math.random() - 0.5).multiplyScalar(1.7), age: 0, lasts: 0.2 + 0.28 * Math.random(), size: size * 0.9, share, seed: 0, in: false }); continue; }
        const turn = Math.random() * Math.PI * 2, far = 1.1 + Math.random() * 0.9; v.x += Math.cos(turn) * far; v.z += Math.sin(turn) * far; v.y = Math.max(floor + 0.08, v.y - 0.9 + Math.random() * 1.5);
        this.motes.push({ at: v.clone(), speed: new THREE.Vector3(), age: 0, lasts: 0.3 + 0.14 * Math.random(), size, share, seed: Math.random() < 0.5 ? -1 : 1, in: true });
      }
    } else this.due = 0;
    let n = 0;
    this.motes = this.motes.filter(m => (m.age += seconds) < m.lasts && (!m.in || (tip !== null && much > 0.05)));
    for (const m of this.motes) {
      const t = m.age / m.lasts; let there = Math.min(1, t * 6);
      if (m.in) {
        // Where it is going moves with him, so it goes there by the part of its time that is left, and around a little on its way.
        to.copy(inner).lerp(tip!, m.share); v.copy(to).sub(m.at); const left = Math.max(0.02, m.lasts - m.age), part = Math.min(1, seconds / left * (0.35 + 1.5 * t)), was = m.at.clone();
        m.at.addScaledVector(v, part).addScaledVector(side.crossVectors(UP, v), m.seed * seconds * 3.4 * (1 - t)); if (seconds > 0) m.speed.copy(m.at).sub(was).divideScalar(seconds);
      } else { m.speed.multiplyScalar(Math.exp(-seconds * 3)); m.at.addScaledVector(m.speed, seconds); there = 1 - t ** 2; }
      const size = m.size * (m.in ? 1 : 1 - 0.6 * t); this.at.set([m.at.x, m.at.y, m.at.z, size], n * 4); this.way.set([m.speed.x, m.speed.y, m.speed.z, there], n * 4); n++;
    }
    this.mesh.count = n; this.mesh.visible = n > 0;
    if (n) this.mesh.geometry.getAttribute('aAt').needsUpdate = this.mesh.geometry.getAttribute('aWay').needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}
