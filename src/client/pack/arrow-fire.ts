// The small flame at the tip of each burning arrow. On the string and wherever it is stuck it rises, and in flight it is drawn out behind the arrow. A bow itself never burns.
// It is part of the one fire of all weapons (one-flame.ts), so arrows side by side burn as one.
import * as THREE from 'three';
import type { Game } from '../game';
import type { FlameBox } from '../view/flame-box';
import { UNDER } from './one-flame';

/** An arrow as it is drawn, and how much it flies, from 0 to 1. */
export interface Burning { readonly place: THREE.Matrix4; readonly flies: number }
/** bow.ts says here in each picture which arrows burn. */
export const burningArrows = new WeakMap<Game, readonly Burning[]>();

/** How long an arrow is, in tiles, before it is drawn bigger. Its flame sits a little behind the tip. */
const TIP = 0.68, MOST = 96;
export const ARROW_VERTEX = /* glsl */`${UNDER} in float aFlies; out vec2 vAt; flat out float vLong, vMany, vFat;
void main() {
  mat3 own = mat3(instanceMatrix); float size = clamp(length(own[1]), .2, 1.6); vec3 Y = normalize(own[1]), eye = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), tip = (instanceMatrix*vec4(0., ${TIP}, 0., 1.)).xyz;
  vec3 goes = normalize(mix(vec3(0., 1., 0.), -Y, .9*aFlies)), along = goes - eye*dot(goes, eye); float seen = length(along); along = seen > .02 ? along/seen : normalize(cross(eye, vec3(1., 0., 0.))); vec3 side = cross(along, eye);
  vLong = mix(.46, 1.5, aFlies)*max(seen, .4); vFat = mix(1., 1.75, aFlies); vMany = float(gl_InstanceID)*7.3; vAt = vec2((uv.x - .5)*.52*vFat, mix(-.2*vFat, vLong + .08, uv.y));
  vec3 at = tip + (side*vAt.x + along*vAt.y)*size + eye*.35*aFlies; gl_Position = projectionMatrix*viewMatrix*vec4(at, 1.); vUnder = under(at.y, 0.);
}`;
/** A drop of fire: round at the arrow, and pointed at its other end, which wavers. */
export const ARROW_FIRE = /* glsl */`in vec2 vAt; in float vUnder; flat in float vLong, vMany, vFat;
void main() {
  float T = uTime, k = clamp(vAt.y/vLong, 0., 1.), x = vAt.x/vFat - (ns(vec2(k*2.2 - T*3.4, vMany)) - .5)*.13*k, wide = .115*sqrt(1. - k)*(1. - .45*k*ns(vec2(k*5. - T*6., vMany + sign(x)*3. + 9.)));
  float d = vAt.y < 0. ? .115 - length(vAt)/vFat : wide - abs(x); heat(d/.1, uSolid, vUnder);
}`;

export class ArrowFire {
  readonly mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly flies = new THREE.InstancedBufferAttribute(new Float32Array(MOST), 1);
  constructor(paint: THREE.ShaderMaterial) {
    const shape = new THREE.PlaneGeometry(1, 1); shape.setAttribute('aFlies', this.flies);
    this.mesh = new THREE.InstancedMesh(shape, paint, MOST); this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  /** Puts a flame on each of them, and says which part of the picture they need. */
  place(all: readonly Burning[], box: FlameBox) {
    const n = this.mesh.count = Math.min(MOST, all.length);
    for (let i = 0; i < n; i++) { const { place, flies } = all[i]!, e = place.elements; this.mesh.setMatrixAt(i, place); this.flies.setX(i, flies); box.add(e[12]! + e[4]! * TIP, e[13]! + e[5]! * TIP, e[14]! + e[6]! * TIP, 2); }
    this.mesh.instanceMatrix.needsUpdate = this.flies.needsUpdate = true;
  }
}
