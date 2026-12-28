// The small shade right below each person, and the ring around whoever wades. The backdrop shows the ground a moment late, so these are drawn on top of it, or they would trail behind.
import * as THREE from 'three';
import { HEIGHTS_GLSL } from '../mountain/ground';
import { custom, ON_GROUND } from '../ink';
import { MOST_PEOPLE } from './plants';
import { STYLE } from './style';

const WIDE = 0.45;
export function feet(uTime: THREE.IUniform, uPeople: THREE.IUniform): THREE.Mesh {
  const shape = new THREE.BufferGeometry(), at = Array.from({ length: MOST_PEOPLE }, (_, i) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].flatMap(([x, z]) => [x! * WIDE, i, z! * WIDE])).flat();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setIndex(Array.from({ length: MOST_PEOPLE }, (_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k)).flat());
  const paint = custom(/* glsl */`${HEIGHTS_GLSL} uniform vec3 uPeople[${MOST_PEOPLE}]; out vec3 vAt; out vec2 vFrom; flat out float vWades;
void main() { vec3 who = uPeople[int(position.y + .5)]; vec2 p = who.xy; vWades = who.z; vFrom = position.xz; vAt = vec3(p.x + position.x, standsOn(p) + .012, p.y + position.z); gl_Position = projectionMatrix*viewMatrix*vec4(vAt, 1.); gl_Position.z += projectionMatrix[2][2]*.45; }`,
  /* glsl */`in vec3 vAt; in vec2 vFrom; flat in float vWades; uniform vec3 uRing; uniform float uTime;
void main() { float l = length(vFrom); if (vWades > .5 && texture(uMap, (vAt.xz - uMapBox.xy)*uMapBox.zw).a < .5) o = vec4(screen(inMist(inLight(uRing, lightOn(vAt)), mistOn(vAt))), smoothstep(.04, .02, abs(l - .33 - .03*sin(uTime*3.)))*.8); else o = vec4(0., 0., 0., .1*smoothstep(.27, .25, l)); }`,
  { uTime, uPeople, uRing: { value: new THREE.Color(STYLE.water.shoreLine) } }, { ...ON_GROUND, depthTest: true, transparent: true });
  const mesh = new THREE.Mesh(shape, paint);
  mesh.frustumCulled = false; mesh.renderOrder = -1;
  return mesh;
}