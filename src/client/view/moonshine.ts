// The soft shine at night around the pale berries of an elderberry, like small moons in the mist. In the dark, the paint alone would only make them pale.
import * as THREE from 'three';
import { MOON_BERRIES } from './farm-plants';
import { SKY } from './sky';

const MOST = 900, WIDE = 0.18;

export class Moonshine {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly spots = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);

  constructor() {
    const card = new THREE.PlaneGeometry(2, 2), shape = new THREE.InstancedBufferGeometry();
    shape.index = card.index; shape.setAttribute('position', card.getAttribute('position')); shape.setAttribute('aSpot', this.spots); shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: { uDark: SKY.uDark },
      vertexShader: /* glsl */`in vec3 aSpot; out vec2 vAt;
        void main() { vAt = position.xy; vec4 p = viewMatrix*vec4(aSpot, 1.); p.xy += position.xy*${WIDE.toFixed(2)}; p.z += .12; gl_Position = projectionMatrix*p; }`,
      fragmentShader: /* glsl */`in vec2 vAt; uniform float uDark; out vec4 o;
        void main() { float d = length(vAt); if (d > 1.) discard; o = vec4(vec3(.24, .33, .62)*(1. - d)*(1. - d)*uDark*uDark, 1.); }`,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
  }

  /** Where the ripe bushes are, as they are drawn. */
  place(bushes: readonly THREE.Matrix4[]) {
    this.mesh.visible = SKY.uDark.value > 0.05 && bushes.length > 0;
    if (!this.mesh.visible) return;
    const at = new THREE.Vector3();
    let count = 0;
    for (const bush of bushes) for (const berry of MOON_BERRIES) if (count < MOST) { at.set(...berry).applyMatrix4(bush); this.spots.setXYZ(count++, at.x, at.y, at.z); }
    this.spots.needsUpdate = true; this.mesh.geometry.instanceCount = count;
  }
}
