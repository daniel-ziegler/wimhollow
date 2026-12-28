// Cracks in level ground, for wherever the land isn't the painted mountain (that one splits in mountain/turf.ts). Each is a few flat strips along its line:
// earth with a ragged edge, a darker lip, the far wall that you look at, and the dark below. Everything is laid out anew for each frame: `begin`, `split`, `end`.
import * as THREE from 'three';
import { custom, ON_GROUND } from '../ink';
import { LOOK_FROM } from '../ruin/picture';

type Line = readonly (readonly [x: number, z: number])[];
const MOST = 6000, color = (hex: number) => new THREE.Color(hex), EARTH = color(0xa9774f), LIP = color(0x6a463b), WALL = color(0x85583f), DARK = color(0x2b1b2b), GLOW = color(0xff8e58);
const PAINT = [/* glsl */`in vec3 color; out vec3 vColor, vAt; void main() { vColor = color; vec4 w = modelMatrix*vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  /* glsl */`in vec3 vColor, vAt; void main() { o = vec4(screen(inMist(inLight(vColor*mix(.72, 1.04, sunAt(vAt.xz)), lightOn(vAt)), mistOn(vAt))), 1.); }`] as const;

export class Fissures {
  readonly mesh: THREE.Mesh;
  private readonly shape = new THREE.BufferGeometry();
  private readonly at = new Float32Array(MOST * 3); private readonly colors = new Float32Array(MOST * 3); private readonly index = new Uint16Array(MOST * 3);
  private count = 0; private corners = 0;

  constructor() {
    for (const [name, list] of [['position', this.at], ['color', this.colors]] as const) this.shape.setAttribute(name, new THREE.BufferAttribute(list, 3).setUsage(THREE.DynamicDrawUsage));
    this.shape.setIndex(new THREE.BufferAttribute(this.index, 1).setUsage(THREE.DynamicDrawUsage)); this.shape.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(this.shape, custom(PAINT[0], PAINT[1], {}, { ...ON_GROUND, side: THREE.DoubleSide }));
    this.mesh.renderOrder = -7; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  begin() { this.count = this.corners = 0; }

  /** open: half as wide as it is at each point. hot: how much it glows from below, from 0 to 1. */
  split(line: Line, open: (i: number) => number, hot: number) {
    const ways = line.map((_, i) => { const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long] as const; });
    const wide = line.map((_, i) => open(i)), rough = (i: number, side: number) => 0.55 + 0.9 * Math.abs((Math.sin(i * 12.9 + side * 3.1 + line[0]![0]) * 43758.5) % 1);
    // Whether the far wall is to the left, seen from the camera.
    const far = ways.reduce((sum, [x, z]) => sum - x * LOOK_FROM.x - z * LOOK_FROM.z, 0) > 0 ? 1 : -1, deep = DARK.clone().lerp(GLOW, 0.8 * hot), wall = WALL.clone().lerp(GLOW, 0.35 * hot);
    const rim = (i: number, side: number, more: number) => side * (wide[i]! + Math.min(1, wide[i]! / 0.1) * more * rough(i, side));
    this.strip(line, ways, i => rim(i, -1, 0.16), i => rim(i, 1, 0.16), EARTH);
    this.strip(line, ways, i => rim(i, -1, 0.055), i => rim(i, 1, 0.055), LIP);
    this.strip(line, ways, i => -wide[i]!, i => wide[i]!, wall);
    this.strip(line, ways, i => far * (wide[i]! - Math.min(0.11, wide[i]! * 0.7) * rough(i, 5)), i => -far * wide[i]!, deep);
  }
  private strip(line: Line, ways: Line, from: (i: number) => number, to: (i: number) => number, { r, g, b }: THREE.Color) {
    const first = this.count;
    if (first + line.length * 2 > MOST) return;
    line.forEach(([x, z], i) => {
      const [nx, nz] = ways[i]!;
      for (const d of [from(i), to(i)]) { this.at.set([x + nx * d, 0.02, z + nz * d], this.count * 3); this.colors.set([r, g, b], this.count * 3); this.count++; }
      if (i) { const k = first + i * 2; this.index.set([k - 2, k - 1, k, k - 1, k + 1, k], this.corners); this.corners += 6; }
    });
  }
  end() {
    this.mesh.visible = this.corners > 0;
    if (!this.corners) return;
    this.shape.setDrawRange(0, this.corners);
    for (const name of ['position', 'color']) { const a = this.shape.getAttribute(name) as THREE.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.count * 3); a.needsUpdate = true; }
    const i = this.shape.index!; i.clearUpdateRanges(); i.addUpdateRange(0, this.corners); i.needsUpdate = true;
  }
}
