// The light glow around what is ready to pick in a planter, so that people see it from afar, and a sparkle on it now and then. By day it is a pale halo behind the plant, because added light doesn't show on bright grass.
import * as THREE from 'three';
import type { CropId } from '../../rules/crops';
import { cropShape } from './crop-maker';
import { CROP_STAGES } from './crops';
import { SKY } from './sky';

const MOST = 400;
const talls = new Map<CropId, number>();
/** How tall a ripe plant is, once its shape is there. */
export function tallOfRipe(crop: CropId): number {
  const known = talls.get(crop);
  if (known) return known;
  const shape = cropShape(crop, CROP_STAGES[crop].length - 1, false);
  if (!shape) return 0.8;
  const tall = Math.max(...[shape.solid, shape.glow].map(part => { part?.computeBoundingBox(); return part?.boundingBox?.max.y ?? 0; }));
  talls.set(crop, tall);
  return tall;
}

export class RipeGlow {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  /** Where each one is, and how tall. */
  private readonly spots = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2 * 4), 4);
  /** 0 for the halo and 1 for the sparkle, and a number of its own for its rhythm. */
  private readonly kinds = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2 * 2), 2);
  private readonly uNow = { value: 0 };

  constructor() {
    const card = new THREE.PlaneGeometry(2, 2), shape = new THREE.InstancedBufferGeometry();
    shape.index = card.index; shape.setAttribute('position', card.getAttribute('position')); shape.setAttribute('aSpot', this.spots); shape.setAttribute('aKind', this.kinds); shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: { uNow: this.uNow, uDark: SKY.uDark },
      // The halo stands behind the plant and the sparkle in front of it, at another place each time.
      vertexShader: /* glsl */`in vec4 aSpot; in vec2 aKind; uniform float uNow; out vec2 vAt; out float vKind, vShows;
        void main() {
          vAt = position.xy; vKind = aKind.x; float own = aKind.y;
          if (aKind.x < .5) {
            vShows = .82 + .18*sin(uNow*1.5 + own*6.);
            vec4 p = viewMatrix*vec4(aSpot.xyz + vec3(0., aSpot.w*.5, 0.), 1.); p.xy += position.xy*vec2(.72, .42 + aSpot.w*.55); p.z -= .45; gl_Position = projectionMatrix*p;
          } else {
            float clock = uNow/3.4 + own, turn = floor(clock), k = (clock - turn)/.38; vShows = k < 1. ? sin(k*3.1416) : 0.;
            vec4 p = viewMatrix*vec4(aSpot.xyz + vec3(0., aSpot.w*(.6 + .35*fract(turn*.618 + own)), 0.), 1.); p.x += .26*sin(turn*2.4 + own*9.); p.xy += position.xy*.2*vShows; p.z += .5; gl_Position = projectionMatrix*p;
          }
        }`,
      fragmentShader: /* glsl */`in vec2 vAt; in float vKind, vShows; uniform float uDark; out vec4 o;
        void main() {
          if (vKind < .5) { float d = length(vAt); if (d > 1.) discard; float a = 1. - d; o = vec4(1., .95, .7, min(.85, a*a*2.4)*vShows*mix(1., .6, uDark)); }
          else { vec2 a = abs(vAt); float star = sqrt(a.x) + sqrt(a.y); if (star > 1.) discard; o = vec4(1., 1., .93, 1.); }
        }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }

  place(now: number, ripe: readonly { id: number; x: number; y: number; z: number; tall: number }[]) {
    this.uNow.value = now / 1000 % 3400;
    const many = Math.min(MOST, ripe.length);
    this.mesh.visible = many > 0;
    this.mesh.geometry.instanceCount = many * 2;
    for (let i = 0; i < many * 2; i++) { const { id, x, y, z, tall } = ripe[i >> 1]!; this.spots.setXYZW(i, x, y, z, tall); this.kinds.setXY(i, i & 1, id * 0.618 % 1); }
    this.spots.needsUpdate = this.kinds.needsUpdate = true;
  }
}
