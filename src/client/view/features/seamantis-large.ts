// The large attacks of the Seamantis: the quilt that shows on the ground, and the silk that everything of them is made of. It is the same loose strands as the silk that people sew with (view/gear/silk.ts). In tiles.
import * as THREE from 'three';
import { QUILT_GAP } from '../../../rules/features/bosses/marks';
import { ON_GROUND } from '../ink';
import { join, put } from '../shapes';
import { soft, tube, type Tones } from '../soft';
import { PLAIN_GLSL, type LandMesh } from './land-marks';

const PALE: Tones = [0x9a90b4, 0xece6f2, 0xffffff], LILAC: Tones = [0x857ba4, 0xc6bdd8, 0xefe9f8], RED: Tones = [0x8f1f30, 0xe23a42, 0xff8a7c];

/** Every other square of the quilt, plain red as every warning, and each fills up from its middle. */
export function quiltMark(x: number, z: number, radius: number, size: number, odd: 0 | 1): LandMesh {
  const mesh: LandMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, ...ON_GROUND,
    vertexShader: 'varying vec2 vP; uniform float uR, uSize; void main() { vP = position.xz*(uR + uSize); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP.x, 0., vP.y, 1.); }',
    fragmentShader: /* glsl */`varying vec2 vP; uniform float uR, uSize, uHalf, uOdd, uFill, uShow;
${PLAIN_GLSL}
void main() {
  float px = max(fwidth(vP.x), fwidth(vP.y))*1.2;
  vec2 cell = floor(vP/uSize + .5), off = abs(vP - cell*uSize);
  if (abs(mod(cell.x + cell.y, 2.) - uOdd) > .5 || length(cell)*uSize > uR) discard;
  float far = max(off.x, off.y);
  gl_FragColor = plain(far - uHalf, step(far, uHalf*uFill), px, uShow);
  #include <colorspace_fragment>
}`,
    uniforms: { uR: { value: radius }, uSize: { value: size }, uHalf: { value: size / 2 - QUILT_GAP }, uOdd: { value: odd }, uFill: { value: 0 }, uShow: { value: 0 }, uAge: { value: 0 } },
  }));
  mesh.position.set(x, 0.05, z); mesh.renderOrder = -3; mesh.frustumCulled = false;
  return mesh;
}
/** The middles of its squares. */
export function squaresOf(x: number, z: number, radius: number, size: number, odd: 0 | 1) {
  const all: { x: number; z: number }[] = [], n = Math.floor(radius / size);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (((i + j) & 1) === odd && Math.hypot(i, j) * size <= radius) all.push({ x: x + i * size, z: z + j * size });
  return all;
}

/** A few threads that flow side by side along a way, thin at both ends. */
const strand = (way: (t: number) => readonly [number, number, number], tones: readonly Tones[], thick: number, rows: number, wave = 0.05, waves = 2) => tones.map((own, i) => {
  const lane = i - (tones.length - 1) / 2;
  return soft(tube(Array.from({ length: rows + 1 }, (_, k) => {
    const t = k / rows, [x, y, z] = way(t), [x2, , z2] = way(Math.min(1, t + 0.01)), [x1, , z1] = way(Math.max(0, t - 0.01)), long = Math.hypot(x2 - x1, z2 - z1) || 1;
    const aside = lane * thick * (1.5 + 1.4 * (2 * t - 1) ** 2) + Math.sin(t * Math.PI * 2 * waves + i * 1.3) * wave;
    return [x + (z2 - z1) / long * aside, y + Math.sin(t * 9 + i * 2) * thick * 0.5, z - (x2 - x1) / long * aside] as const;
  }), t => 0.004 + thick * Math.min(1, 0.05 + 4 * Math.min(t, 1 - t)), rows, 6), own);
});
/** What a needle pulls along behind it, one long along +z. */
export const tail = () => join(strand(t => [0, 0, t], [PALE, RED, LILAC], 0.05, 20, 0.05, 1.5));
/** A stitch across a square: two strands over each other, with their ends in the ground. */
export const stitches = () => join([-1, 1].flatMap(s => strand(t => [s * (t - 0.5) * 1.5, -0.05 + Math.sin(t * Math.PI) * (s > 0 ? 0.34 : 0.22), (t - 0.5) * 1.5], [PALE, LILAC], 0.06, 14, 0.03, 1)));
/** How wide the silk around her is made, in tiles. It is stretched to the circle. */
export const WEB = 5.5;
/** The silk that pulls tight all around her, as wide as the circle: strands from her to the edge, and two rounds across them. */
export const web = () => {
  const spokes = 12, R = WEB;
  return join([
    ...Array.from({ length: spokes }, (_, i) => strand(t => [0, 0.05 + Math.sin(t * Math.PI) * 0.4, 0.8 + t * (R - 0.85)], i % 3 ? [PALE, LILAC] : [PALE, RED], 0.06, 18, 0.09, 1.5).map(p => put(p, [0, 0, 0], [0, i / spokes * Math.PI * 2, 0]))).flat(),
    // Each hangs between two strands, and curves inward.
    ...[0.52, 0.95].flatMap(k => Array.from({ length: spokes }, (_, i) => strand(t => { const a = (i + t) / spokes * Math.PI * 2, r = R * k * (1 - 0.07 * Math.sin(t * Math.PI)); return [Math.sin(a) * r, 0.05 + Math.sin(k * Math.PI) * 0.4, Math.cos(a) * r]; }, [LILAC, PALE], 0.05, 8, 0.02, 1)).flat()),
  ]);
};
