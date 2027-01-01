// Footprints in the snow. Everyone who walks there leaves them, and they fade within a minute. Each browser draws them by itself: nothing is sent or saved.
import * as THREE from 'three';
import { custom } from '../ink';
import { heightAt, onMountain, snowIn } from './ground';
import { SNOWLIGHT_GLSL } from './picture';

/** In seconds: how long they last, and from when on they fade. In tiles: how far apart they are, and how far beside the middle. */
export const PRINTS = { last: 60, fade: 22, apart: 0.38, beside: 0.09, most: 1600 } as const;
const JUMP = 1.5; // nobody walks this far between two pictures

export class Footprints {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly spots = new Float32Array(PRINTS.most * 4);
  private readonly ways = new Float32Array(PRINTS.most * 2).fill(-1e4);
  private next = 0;
  private count = 0;
  /** Where each person made their last one, and with which foot. */
  private readonly last = new Map<number, { x: number; z: number; left: boolean }>();
  private readonly time = { value: 0 };

  constructor() {
    const shape = new THREE.InstancedBufferGeometry(), card = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    shape.index = card.index; shape.setAttribute('position', card.getAttribute('position')); shape.instanceCount = 0;
    // Where it is and which way it points, then when it was made.
    shape.setAttribute('aSpot', new THREE.InstancedBufferAttribute(this.spots, 4)); shape.setAttribute('aMade', new THREE.InstancedBufferAttribute(this.ways, 2));
    this.mesh = new THREE.Mesh(shape, custom(/* glsl */`in vec4 aSpot; in vec2 aMade; uniform float uTime; out vec2 vAt; out vec3 vWorld; out float vShown;
void main() { float age = uTime - aMade.x; vShown = age < 0. || age > ${PRINTS.last}. ? 0. : smoothstep(0., .08, age)*(1. - smoothstep(${PRINTS.fade}., ${PRINTS.last}., age)); vAt = position.xz*2.; vec2 p = position.xz*vec2(.21, .34), w = vec2(sin(aSpot.w), cos(aSpot.w));
  vWorld = aSpot.xyz + vec3(p.x*w.y + p.y*w.x, .015, p.y*w.y - p.x*w.x); gl_Position = projectionMatrix*viewMatrix*vec4(vWorld, 1.); gl_Position.z += projectionMatrix[2][2]*.12; if (vShown <= 0.) gl_Position = vec4(2.); }`,
    /* glsl */`in vec2 vAt; in vec3 vWorld; in float vShown; ${SNOWLIGHT_GLSL}
/** Below 0 inside: a wide ball of the foot in front and a smaller heel behind it. */
float sole(vec2 p) { return min(length((p - vec2(0., .28))/vec2(.62, .56)), length((p + vec2(0., .5))/vec2(.46, .36))) - 1.; }
void main() { float d = sole(vAt), e = fwidth(d) + 1e-3, in_ = 1. - smoothstep(-e, e, d), rim = (1. - smoothstep(.16 - e, .16 + e, d))*(1. - in_);
  // Pressed in, so the edge toward the sun lies in the shade and the far one catches light.
  float deep = smoothstep(-.05, .22, sole(vAt + vec2(.16, -.2)) + .12); vec3 c = mix(vec3(.56, .65, .84), vec3(.41, .50, .73), deep*in_); c = mix(vec3(1.), c, in_);
  o = vec4(screen(mountainLight(c, lightOnLand(vWorld))), (in_*.8 + rim*.55)*vShown); if (o.a < .01) discard; }`, { uTime: this.time }, { transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; // under everyone
  }

  private add(x: number, z: number, way: number) {
    const i = this.next, { geometry } = this.mesh;
    this.next = (i + 1) % PRINTS.most; this.count = Math.min(PRINTS.most, this.count + 1);
    this.spots.set([x, heightAt(x, z), z, way], i * 4); this.ways.set([this.time.value, 0], i * 2);
    for (const [name, each] of [['aSpot', 4], ['aMade', 2]] as const) { const list = geometry.getAttribute(name) as THREE.InstancedBufferAttribute; list.addUpdateRange(i * each, each); list.needsUpdate = true; }
    geometry.instanceCount = this.count;
  }

  frame(seconds: number, people: ReadonlyMap<number, { shown: { x: number; z: number } }>) {
    this.time.value += seconds;
    for (const id of this.last.keys()) if (!people.has(id)) this.last.delete(id);
    for (const [id, { shown: { x, z } }] of people) {
      const last = this.last.get(id);
      if (!last) { this.last.set(id, { x, z, left: false }); continue; }
      const dx = x - last.x, dz = z - last.z, far = Math.hypot(dx, dz);
      if (far < PRINTS.apart) continue;
      if (far > JUMP) { last.x = x; last.z = z; continue; }
      last.left = !last.left; last.x = x; last.z = z;
      const side = (last.left ? -1 : 1) * PRINTS.beside / far, px = x - dz * side, pz = z + dx * side, { u, v } = onMountain(px, pz);
      if (snowIn(u, v)) this.add(px, pz, Math.atan2(dx, dz));
    }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
