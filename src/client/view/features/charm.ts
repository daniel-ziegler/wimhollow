// Petals that carry magic: a small petal, plucked and filled with light, and the light around it that makes it easy to see. The Bellstilt shoots them (bellstilt.ts), and small ones in passing (nicks.ts).
// The petal is a solid thing with an ink line. Its light is painted on two flat pictures turned to the camera, one behind the petal and one in front of it, in clean steps of color.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { Batch, inkGlow, inkLine } from '../ink';
import { join } from '../shapes';
import { petal, soft, times, toward } from '../soft';

/** What the light around a petal looks like. Both are in ?test=feel, to compare. */
export const CHARMS = ['Flame', 'Rings'] as const;
export const CHARM = { look: 0 };
/** x, y, z: its middle. big: the radius of all its light, in tiles. petal: how long the petal itself is. long: how far its light trails. gone: how much of it has faded. charge: below 1 while light still runs into it. */
export interface Charm { x: number; y: number; z: number; dir: number; rises?: number; big: number; petal: number; long: number; seed: number; gone?: number; charge?: number }

const TINT = { spark: 0xfff0b8, core: 0xffe6f4, light: 0xdf9df2, shade: 0x8246d8 };
const MOST = 40;
/** A cupped petal around 0, its tip along +z. It is brightest at its foot, where the light went in. */
const shape = () => {
  const glow = new THREE.Color(0xfff6d8), p = petal({ long: 1, wide: 0.78, thick: 0.07, bend: 0.75, cup: 0.45, tip: 1.5, belly: 0.55, curl: 0.25, rows: 12, sides: 14 });
  soft(p, [0xb0357c, 0xe85fa6, 0xff9fcb], c => { toward(c, glow, 0.6 * clamp(1 - c.l.y / 0.3)); if (Math.abs(c.l.x) < 0.16) times(c, 0.84); });
  return join([p]).translate(0, -0.5, -0.06).rotateX(Math.PI / 2);
};

const paint = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uLook: { value: 0 }, uSpark: { value: new THREE.Color(TINT.spark) }, uCore: { value: new THREE.Color(TINT.core) }, uLight: { value: new THREE.Color(TINT.light) }, uShade: { value: new THREE.Color(TINT.shade) } },
  vertexShader: /* glsl */`attribute vec4 aAt, aHow; varying vec4 vAt, vHow; void main() { vAt = aAt; vHow = aHow; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
// As if it were so much closer, or the grass it flies over would cut into its light.
gl_Position.z += projectionMatrix[2][2]*1.1; }`,
  // vAt: how far behind its middle and to the side, in its own radius, how far its light trails, and 1 for the picture in front. vHow: seed, gone, charge.
  fragmentShader: /* glsl */`varying vec4 vAt, vHow; uniform float uTime, uLook; uniform vec3 uSpark, uCore, uLight, uShade;
vec4 over(vec4 c, vec3 tone, float a) { float o = a + c.a*(1. - a); return vec4((tone*a + c.rgb*c.a*(1. - a))/max(o, .001), o); }
float px;
float within(float d) { return 1. - smoothstep(-px, px, d); }
// A drop of light with a torn, licking tail. k: how large it is, next to the whole.
float flame(float u, float v, float trail, float k, float t) {
  float end = trail*(.35 + .65*k), s = clamp(u/end, 0., 1.);
  float sway = .22*s*sin(u*2.1 - t*1.3), lick = 1. + s*(.34*sin(u*5.2 - t*2.6 + sign(v - sway)*1.3) + .16*sin(u*9. - t*4.1));
  float wide = u < 0. ? sqrt(max(0., k*k - u*u)) : k*pow(1. - s, .75)*lick;
  return (abs(v - sway) - wide)*(u < 0. ? .8 : .95) + (u > end || u < -k ? 1. : 0.);
}
void main() {
  float u = vAt.x, v = vAt.y, trail = vAt.z, front = vAt.w, r = length(vec2(u, v)), t = uTime*5. + vHow.x, charge = vHow.z;
  px = fwidth(v);
  float breath = 1. + .04*sin(uTime*7. + vHow.x);
  vec4 c = vec4(0.);
  if (uLook < .5) {
    if (front < .5) {
      c = over(c, uShade, .42*within(flame(u, v, trail, .96*breath, t)));
      c = over(c, uLight, .7*within(flame(u, v, trail*.86, .7*breath, t + .7)));
      c = over(c, uCore, .92*within(flame(u, v, trail*.66, .42*breath, t + 1.4)));
    }
  } else {
    if (front < .5) {
      c = over(c, uShade, .3*within(r - .95*breath)); c = over(c, uShade, .6*within(abs(r - .95*breath) - .03));
      c = over(c, uLight, .6*within(r - .66*breath)); c = over(c, uCore, .95*within(r - .46*breath));
    }
    // Two hoops of light run around it, each with a bright head and a thin end.
    for (int i = 0; i < 2; i++) {
      float a = (i == 0 ? .6 : -.75) + .25*sin(t*.3), way = i == 0 ? 1. : -1.;
      vec2 q = vec2(cos(a)*u + sin(a)*v, cos(a)*v - sin(a)*u)/vec2(.84, .3);
      float s = fract((atan(q.y, q.x)*way - t*1.5)/6.28318), thick = .075*(1. - s) + .012;
      if ((q.y > 0.) != (front > .5)) continue;
      float d = abs(length(q) - 1.)*mix(.84, .3, abs(q.y)/max(length(q), .01)) - thick;
      c = over(c, uShade, .9*within(d - .035)*step(s, .92)); c = over(c, mix(uSpark, uLight, smoothstep(.2, .5, s)), within(d));
    }
    // What it leaves in the air: two thin lines that swing around each other.
    float s = clamp(u/trail, 0., 1.);
    if (front < .5 && u > .6 && s < 1.) for (int i = 0; i < 2; i++) { float d = abs(v - .42*(1. - s*.5)*sin(u*1.7 - t + float(i)*3.1416)) - .07*(1. - s); c = over(c, i == 0 ? uLight : uShade, .85*within(d)*smoothstep(.6, 1., u)); }
  }
  // While she charges it, light runs into it from all around.
  if (charge < 1. && front > .5) for (int i = 0; i < 4; i++) {
    float a = atan(v, u) - float(i)*1.5708 + t*.8, far = fract(charge*1.6 + float(i)*.25), at = mix(1.05, .3, far), s = fract((a + r*2.2)/6.28318);
    float d = abs(r - at - s*.5) - .07*(1. - s*3.);
    if (s < .33) c = over(c, i%2 == 0 ? uSpark : uLight, .95*within(d)*within(r - 1.08)*smoothstep(0., .2, far));
  }
  c.a *= 1. - vHow.y;
  if (c.a < .01) discard;
  gl_FragColor = c;
  #include <colorspace_fragment>
}`,
});
/** The camera always looks from the same side. */
const TO_CAMERA = new THREE.Vector3(0.5, 0.75, 0.55).normalize(), along = new THREE.Vector3(), across = new THREE.Vector3(), flat = new THREE.Vector3(), up = new THREE.Vector3(), basis = new THREE.Matrix4();
const spot = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion(), roll = new THREE.Quaternion(), tilt = new THREE.Euler();

/** All of one feature's. */
export class Charms {
  readonly group = new THREE.Group();
  // See-through only by name, so that they are drawn after their light and lie on it.
  private readonly petals = new Batch(shape(), inkGlow({ transparent: true }), inkLine({ transparent: true }));
  private readonly light = new THREE.Mesh(new THREE.BufferGeometry(), paint());
  private readonly over = new THREE.Mesh(new THREE.BufferGeometry(), this.light.material);
  constructor() {
    const g = this.light.geometry, front = this.over.geometry;
    for (const [name, wide] of [['position', 3], ['aAt', 4], ['aHow', 4]] as const) { const list = new THREE.BufferAttribute(new Float32Array(MOST * 8 * wide), wide).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, list); front.setAttribute(name, list); }
    for (const [shape, first] of [[g, 0], [front, 4]] as const) { shape.setIndex(Array.from({ length: MOST }, (_, i) => { const a = i * 8 + first; return [a, a + 1, a + 2, a + 1, a + 3, a + 2]; }).flat()); shape.setDrawRange(0, 0); }
    // First the light behind the petals, then the petals, then what is in front of them.
    const last = new THREE.Group(); last.add(this.over); last.renderOrder = 8; this.petals.group.renderOrder = 7;
    for (const mesh of [this.light, this.over]) { mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; }
    this.group.add(this.light, this.petals.group, last);
  }
  show(all: readonly Charm[], now: number) {
    const n = Math.min(MOST, all.length), look = Math.round(CHARM.look), time = now / 1000;
    if (!n && !this.light.visible) return;
    this.light.visible = this.over.visible = n > 0;
    const at = this.light.geometry.getAttribute('position') as THREE.BufferAttribute, own = this.light.geometry.getAttribute('aAt') as THREE.BufferAttribute, how = this.light.geometry.getAttribute('aHow') as THREE.BufferAttribute;
    this.petals.place(all.slice(0, n).map((w, i) => {
      const long = Math.max(0.6, w.long / w.big), gone = clamp(w.gone ?? 0);
      along.set(Math.sin(w.dir), w.rises ?? 0, Math.cos(w.dir)).normalize(); across.crossVectors(along, TO_CAMERA).normalize();
      for (let k = 0; k < 8; k++) {
        const front = k > 3, back = k % 4 < 2 ? -1.15 : long * 1.1, side = k % 2 ? 1.15 : -1.15, j = i * 8 + k;
        at.setXYZ(j, w.x - along.x * back * w.big + across.x * side * w.big, w.y - along.y * back * w.big + across.y * side * w.big, w.z - along.z * back * w.big + across.z * side * w.big);
        own.setXYZW(j, back, side, long, front ? 1 : 0); how.setXYZW(j, w.seed, gone, w.charge ?? 1, 0);
      }
      // It rocks like something light in the wind, and shows its broad side most of the time.
      flat.copy(along).addScaledVector(TO_CAMERA, -0.7 * along.dot(TO_CAMERA)).normalize(); up.crossVectors(flat, across).normalize();
      turn.setFromRotationMatrix(basis.makeBasis(across, up, flat));
      const beat = time * 7 + w.seed;
      roll.setFromEuler(look === 1 ? tilt.set(0.5, time * 9 + w.seed, 0.25, 'YXZ') : tilt.set(0.35 * Math.sin(beat), 0.4 * Math.sin(beat * 0.7), 0.8 * Math.sin(beat * 0.8), 'YXZ'));
      return new THREE.Matrix4().compose(spot.set(w.x, w.y, w.z), turn.multiply(roll), size.setScalar(w.petal * (1 - gone)));
    }));
    if (!n) return;
    for (const a of [at, own, how]) a.needsUpdate = true;
    for (const mesh of [this.light, this.over]) mesh.geometry.setDrawRange(0, n * 6);
    this.light.material.uniforms.uTime!.value = time % 1000; this.light.material.uniforms.uLook!.value = look;
  }
}
