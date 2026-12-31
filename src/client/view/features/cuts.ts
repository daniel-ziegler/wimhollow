// What a blade leaves in bark and rock: a small notch along the way that it really went, which closes again by itself.
// From a burning blade it is charred, with a rim that glows for a moment. It is only a look, and each browser draws the cuts of the swings that it sees.
// All of them are one mesh, which is hidden while there are none. A new cut is written once, and the shader does the rest.
import * as THREE from 'three';
import { custom } from '../ink';

/** So many at once, each of this many parts. */
const MOST = 20, PARTS = 11, ROWS = PARTS + 1;
/** The notch is this wide to each side at size 1, in tiles, and its scorched rim reaches out this much further. */
const WIDE = 0.054, RIM = 2.1;
/** Its shade, and the fresh lip below it that catches the light. */
const LOOKS = { wood: [0x5a3d3a, 0xf3d9a8], stone: [0x5f6483, 0xf4efe2] } as const, CHAR = [0x1f1722, 0x54353a] as const;
export interface CutLook { what: keyof typeof LOOKS; /** How charred it gets, from 0 to 1. */ char: number; /** The light in it at first, or null. */ glow: THREE.Color | null; /** 1 for the cut of a sword. */ wide: number; /** 1 for a blade. Less only scuffs. */ clear: number; /** How strongly it is drawn: less for the cuts of others. */ much: number }

export class Cuts {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly lists: Record<'position' | 'aAlong' | 'aTime' | 'aDeep' | 'aLip' | 'aGlow', THREE.BufferAttribute>;
  private readonly time = { value: 0 };
  private next = 0; private ends = 0; private begins: number | null = null;

  constructor() {
    const shape = new THREE.BufferGeometry(), index: number[] = [], list = (each: number) => new THREE.BufferAttribute(new Float32Array(MOST * ROWS * 2 * each), each).setUsage(THREE.DynamicDrawUsage);
    for (let n = 0; n < MOST; n++) for (let i = 0; i < PARTS; i++) { const a = (n * ROWS + i) * 2; index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    this.lists = { position: list(3), aAlong: list(4), aTime: list(4), aDeep: list(3), aLip: list(3), aGlow: list(4) };
    for (const [name, each] of Object.entries(this.lists)) shape.setAttribute(name, each);
    shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, custom(/* glsl */`in vec4 aAlong, aGlow; in vec4 aTime; in vec3 aDeep, aLip; uniform float uTime; out vec4 vAlong, vGlow, vTime; out vec3 vDeep, vLip, vAt;
void main() { vAlong = aAlong; vGlow = aGlow; vDeep = aDeep; vLip = aLip; vAt = position; float age = uTime - aTime.x; vTime = vec4(age, aTime.yzw);
  gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); gl_Position.z += projectionMatrix[2][2]*.14; if (age < 0. || age > aTime.z || aTime.z <= 0.) gl_Position = vec4(2.); }`,
    // vAlong: how far along, across (above 1 is the rim), how charred, how clear. vTime: age, how long the blade takes, how long it stays.
    /* glsl */`in vec4 vAlong, vGlow, vTime; in vec3 vDeep, vLip, vAt;
void main() { float age = vTime.x, t = vAlong.x, came = clamp(age/max(vTime.y, .01), 0., 1.), heals = smoothstep(.45, 1., age/vTime.z);
  // It opens along with the blade, and closes from both ends.
  float a = t/max(came, .02); if (a > 1.) discard;
  float wide = pow(max(0., sin(3.1416*mix(pow(a, .8), a, came))), .55)*(1. - heals); if (wide < .02) discard;
  float rough = sin(t*23. + vAt.y*31. + vTime.z)*.07 + sin(t*9.7 + vAt.x*7.)*.1, s = vAlong.y + rough*.6, d = abs(s)/wide, e = fwidth(d) + .02;
  float in_ = 1. - smoothstep(1. - e, 1. + e, d), lip = smoothstep(-.12, -.32, s/wide);
  vec3 c = mix(vDeep, vLip, lip); float sooty = vAlong.z*(1. - smoothstep(.9, ${RIM.toFixed(1)}, d))*.62*(1. - heals);
  c = mix(${rgb(CHAR[0])}, c, max(in_, 1. - vAlong.z)); vec3 lit = inLight(c, lightOn(vAt));
  // The heat runs out of it from the rim inward.
  float hot = vGlow.a*(1. - smoothstep(.12, .95, age/vTime.z*2.2 + d*.25 + rough)); lit = mix(lit, vGlow.rgb*1.15, clamp(hot*(1.25 - d*.55), 0., 1.));
  float alpha = max(in_*vAlong.w, max(sooty, hot*.55*(1. - smoothstep(.8, ${RIM.toFixed(1)}, d)))); if (alpha < .01) discard;
  o = vec4(screen(inMist(lit, mistOn(vAt))), alpha*vTime.w*(1. - smoothstep(.85, 1., age/vTime.z))); }`, { uTime: this.time }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = -1; // under everyone
  }

  /** points: where the blade went on the surface, in order, with which way that faces. takes and stays: in milliseconds. */
  add(points: readonly { at: THREE.Vector3; out: THREE.Vector3 }[], look: CutLook, now: number, takes: number, stays: number) {
    if (points.length < 2 || stays <= 0) return;
    this.begins ??= now;
    const from = this.next * ROWS * 2, { position, aAlong, aTime, aDeep, aLip, aGlow } = this.lists, born = (now - this.begins) / 1000, [deep, lip] = LOOKS[look.what].map((c, i) => new THREE.Color(c).lerp(DARK.set(CHAR[i]!), look.char)) as [THREE.Color, THREE.Color];
    this.next = (this.next + 1) % MOST; this.ends = Math.max(this.ends, now + stays);
    for (let i = 0; i < ROWS; i++) {
      const u = i / PARTS * (points.length - 1), k = Math.min(points.length - 2, Math.floor(u)), a = points[k]!, b = points[k + 1]!;
      spot.lerpVectors(a.at, b.at, u - k); out.lerpVectors(a.out, b.out, u - k).normalize(); way.subVectors(b.at, a.at);
      side.crossVectors(out, way).normalize(); if (side.y < 0 || (Math.abs(side.y) < 0.15 && side.x + side.z > 0)) side.negate(); // the lip that catches the light is below
      for (const s of [1, -1]) {
        const n = from + i * 2 + (s < 0 ? 1 : 0), far = s * WIDE * RIM * look.wide;
        position.setXYZ(n, spot.x + side.x * far + out.x * 0.015, spot.y + side.y * far + out.y * 0.015, spot.z + side.z * far + out.z * 0.015);
        aAlong.setXYZW(n, i / PARTS, s * RIM, look.char, look.clear); aTime.setXYZW(n, born, takes / 1000, stays / 1000, look.much);
        aDeep.setXYZ(n, deep.r, deep.g, deep.b); aLip.setXYZ(n, lip.r, lip.g, lip.b); aGlow.setXYZW(n, look.glow?.r ?? 0, look.glow?.g ?? 0, look.glow?.b ?? 0, look.glow ? 1 : 0);
      }
    }
    for (const each of Object.values(this.lists)) { each.addUpdateRange(from * each.itemSize, ROWS * 2 * each.itemSize); each.needsUpdate = true; }
  }
  frame(now: number) { this.mesh.visible = now < this.ends; if (this.mesh.visible) this.time.value = (now - this.begins!) / 1000; else this.begins = null; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
const spot = new THREE.Vector3(), out = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), DARK = new THREE.Color();
function rgb(hex: number) { const { r, g, b } = new THREE.Color(hex); return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`; }
