// The strip of ground that an attack will hit, with round ends. It fills up, and is drawn on the ground, never over people or trees.
import * as THREE from 'three';
import { ON_GROUND } from '../ink';

export type StripMesh = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
/** From 0 to 1 along it and from -1 to 1 across. It is stretched to whatever the strip needs, so that no size of enemy cuts off the round ends. */
export function stripMesh(long = 1): StripMesh {
  const mesh: StripMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1).rotateX(-Math.PI / 2).translate(0, 0.03, 0.5), new THREE.ShaderMaterial({
    transparent: true, ...ON_GROUND, side: THREE.DoubleSide,
    uniforms: { uFill: { value: 0 }, uShow: { value: 0 }, uLong: { value: long }, uWide: { value: 0.5 } },
    vertexShader: 'varying vec2 vP; uniform float uLong, uWide; void main() { float r = uWide + .1; vP = vec2(position.x*r, mix(-r, uLong + r, position.z)); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP.x, position.y, vP.y, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uFill, uShow, uLong, uWide;
void main() { float d = length(vec2(vP.x, vP.y - clamp(vP.y, 0., uLong))) - uWide, w = fwidth(d);
  float inside = 1. - smoothstep(-w, w, d), edge = inside*smoothstep(-.05 - w, -.05 + w, d), full = step(vP.y, uFill*(uLong + 2.*uWide) - uWide);
  gl_FragColor = vec4(mix(vec3(.87, .12, .07), vec3(.35, .03, .06), edge), inside*uShow*max(edge*.9, mix(.3, .62, full)));
  #include <colorspace_fragment>
}`,
  }));
  mesh.renderOrder = 3; mesh.frustumCulled = false; mesh.visible = false;
  return mesh;
}
/** fill: how close the attack is, and show: how clearly it can be seen, both from 0 to 1. */
export function stretch({ material: { uniforms: u } }: StripMesh, long: number, wide: number, fill: number, show: number) {
  u.uLong!.value = long; u.uWide!.value = wide; u.uFill!.value = fill; u.uShow!.value = show;
}
