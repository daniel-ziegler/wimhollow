// A few gulls that glide in wide circles over the sea near you. Only for looks.
import * as THREE from 'three';
import type { Coast } from '../../../rules/coast';
import { chance } from '../../../rules/forest';
import { custom } from '../ink';
import type { Look } from '../land';

const MANY = 5, APART = 34, SEEN = 60; // tiles along the edge between two of them
const color = (hex: string) => new THREE.Color(hex);

/** One gull, one tile from wing to wing or a little more, flying toward +z. The last number of a corner is how much it goes along with the beating wing. */
function shape() {
  const at: number[] = [], paint: number[] = [], beat: number[] = [];
  const tri = (points: readonly (readonly [number, number, number, number])[], hex: string) => { const c = color(hex); for (const [x, y, z, b] of points) { at.push(x, y, z); paint.push(c.r, c.g, c.b); beat.push(b); } };
  const quad = (a: readonly [number, number, number, number], b: typeof a, c: typeof a, d: typeof a, hex: string) => { tri([a, b, c], hex); tri([a, c, d], hex); };
  for (const k of [-1, 1]) {
    quad([0.05 * k, 0.03, 0.1, 0], [0.42 * k, 0.03, 0.17, 0.5], [0.42 * k, 0.03, -0.06, 0.5], [0.05 * k, 0.03, -0.12, 0], k < 0 ? '#f7f6f0' : '#dfe3ea');
    quad([0.42 * k, 0.03, 0.17, 0.5], [0.66 * k, 0.03, 0.08, 0.85], [0.6 * k, 0.03, -0.07, 0.8], [0.42 * k, 0.03, -0.06, 0.5], k < 0 ? '#e9ebee' : '#cdd3de');
    tri([[0.66 * k, 0.03, 0.08, 0.85], [0.88 * k, 0.03, -0.14, 1], [0.6 * k, 0.03, -0.07, 0.8]], '#5c6478');
  }
  const body = new THREE.SphereGeometry(1, 10, 8).scale(0.085, 0.07, 0.25).toNonIndexed(), b = body.getAttribute('position');
  for (let i = 0; i < b.count; i++) { const c = color(b.getY(i) > -0.01 ? '#fbf8f0' : '#d3d6de'); at.push(b.getX(i), b.getY(i), b.getZ(i)); paint.push(c.r, c.g, c.b); beat.push(0); }
  tri([[-0.06, 0.02, -0.2, 0], [0.06, 0.02, -0.2, 0], [0, 0.02, -0.4, 0]], '#f3efe6'); tri([[-0.1, 0.02, -0.36, 0], [0, 0.02, -0.2, 0], [0.1, 0.02, -0.36, 0]], '#f3efe6');
  tri([[-0.025, 0.02, 0.24, 0], [0.025, 0.02, 0.24, 0], [0, 0.01, 0.34, 0]], '#efa03c');
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3)); g.setAttribute('aBeat', new THREE.Float32BufferAttribute(beat, 1));
  body.dispose();
  return g;
}

export class Gulls {
  readonly mesh: THREE.InstancedMesh;
  private readonly paint = custom(/* glsl */`in vec3 color; in float aBeat; uniform float uGull; out vec3 vColor, vAt; void main() { float own = instanceMatrix[3].w - 1.; mat4 m = instanceMatrix; m[3].w = 1.; vec3 p = position;
    float glide = smoothstep(-.2, .5, sin(uGull*.45 + own)); p.y += aBeat*aBeat*mix(.3*sin(uGull*7. + own*3.), .2, glide); vec4 w = m*vec4(p, 1.); vAt = w.xyz; vColor = color; gl_Position = projectionMatrix*viewMatrix*w; }`,
  /* glsl */`in vec3 vColor, vAt; void main() { vec3 at = vec3(vAt.x, 0., vAt.z); o = vec4(screen(inMist(inLight(vColor*vec3(1.05, 1.03, .98), lightOn(at)), mistOn(at))), 1.); }`, { uGull: { value: 0 } }, { side: THREE.DoubleSide });
  constructor() { this.mesh = new THREE.InstancedMesh(shape(), this.paint, MANY); this.mesh.count = 0; this.mesh.frustumCulled = false; }

  frame({ focus, seconds }: Look, coast: Coast, size: number) {
    let n = 0;
    const { x, z } = focus, place = new THREE.Matrix4(), turn = new THREE.Quaternion(), tilt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), ahead = new THREE.Vector3(0, 0, 1);
    this.paint.uniforms.uGull!.value = seconds % 1000;
    if (Math.min(x, z, size - x, size - z) < SEEN) for (let side = 0; side < 4; side++) for (let k = Math.floor(((side % 2 ? z : x) - SEEN) / APART); k <= ((side % 2 ? z : x) + SEEN) / APART && n < MANY; k++) {
      const along = (k + chance(k, side, 951)) * APART, out = side < 2 ? 3 : size - 3, own = chance(k, side, 952) * 40, wide = 3.5 + 3 * chance(k, side, 953), a = own + seconds * (chance(k, side, 954) < 0.5 ? 1 : -1) * 1.7 / wide, way = chance(k, side, 954) < 0.5 ? 1 : -1;
      const cx = side % 2 ? out : along, cz = side % 2 ? along : out;
      if (along < 0 || along > size || Math.hypot(cx - x, cz - z) > SEEN || chance(k, side, 955) > 0.6 || coast.misty(cx, cz) > 0.1) continue;
      turn.setFromAxisAngle(up, Math.atan2(-Math.sin(a) * way, Math.cos(a) * way)).multiply(tilt.setFromAxisAngle(ahead, -0.3 * way));
      place.compose(new THREE.Vector3(cx + Math.cos(a) * wide, 1.2 + chance(k, side, 956) * 1.4, cz + Math.sin(a) * wide * 1.2), turn, new THREE.Vector3().setScalar(1.05));
      place.elements[15] = 1 + own; this.mesh.setMatrixAt(n++, place);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.paint.dispose(); this.mesh.dispose(); }
}
