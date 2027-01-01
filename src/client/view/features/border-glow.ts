// The eyes on the old stones light up in red for a moment when you come close to them on your way into an area above your level, shortly before Wim warns you. The stones themselves are in regions.ts, and where they stand in rules/features/borders.ts.
import * as THREE from 'three';
import { NEAR_STONES, goesInto, isAbove, isBorderLook, passes, type BorderLook } from '../../../rules/hard-places';
import { clamp, far } from '../../../rules/numbers';
import type { Thing } from '../../../rules/things';
import type { Game } from '../../game';
import { standingOf } from '../../levels';
import { custom } from '../ink';
import { heightAt } from '../mountain/ground';
import type { Lamp } from '../sky';

/** Whoever is this much faster than anybody walks or dashes was moved there, in tiles a second. */
const MOVED = 40;
/** In milliseconds: how long the eye takes to light up, stays lit and fades. `again`: how far you have to go, in tiles, before it can light up once more. `pair`: how close to each other two stones stand that light up together. `every`: how often it looks for stones near you. */
const GLOW = { up: 350, stays: 1300, down: 1100, again: NEAR_STONES + 10, pair: 9, every: 150, red: [0.85, 0.16, 0.1] } as const;
const paint = () => custom(/* glsl */`in vec3 aEye; out vec3 vEye; void main() { vEye = aEye; gl_Position = projectionMatrix*viewMatrix*PLACE*vec4(position, 1.); gl_Position.z -= .0006*gl_Position.w; }`,
  // The same eye that is painted on the stone, an almond around a dot with three strokes above it, but clean, with a hot middle and a soft red edge.
  /* glsl */`in vec3 vEye; uniform float uShow;
float line(vec2 a, vec2 b, vec2 p) { vec2 d = b - a; return distance(p, a + d*clamp(dot(p - a, d)/dot(d, d), 0., 1.)); }
void main() { vec2 p = vEye.xy;
  if (vEye.z > .5) { float r = length(p - vec2(0., .15))/2.9; o = vec4(screen(vec3(.9, .05, .03)), uShow*.62*pow(max(0., 1. - r), 2.)); return; }
  float rim = abs(abs(p.y) - .52*(1. - p.x*p.x))/sqrt(1. + 1.08*p.x*p.x) + 2.*max(0., abs(p.x) - 1.02), d = min(rim - .1, length(p) - .22);
  d = min(d, min(line(vec2(0., .8), vec2(0., 1.06), p), min(line(vec2(-.52, .66), vec2(-.62, .9), p), line(vec2(.52, .66), vec2(.62, .9), p))) - .08);
  float on = 1. - smoothstep(-.02, .04, d), hot = 1. - smoothstep(-.12, -.02, d), a = max(on, .6*exp(-max(d, 0.)*6.));
  o = vec4(screen(mix(vec3(.88, .03, .02), vec3(1., .26, .13), hot)), a*uShow); }`,
  { uShow: { value: 0 } }, { transparent: true, depthWrite: false });

/** The front of a stone, where its eye is, and a flat haze in front of it. `eyeAt` says where a point of the stone lies on the eye, whose middle is `middle` and which is `size` wide to each side. */
export function eyeShape(stone: THREE.BufferGeometry, eyeAt: (p: THREE.Vector3) => readonly [number, number], middle: THREE.Vector3, size: number, turn: number): THREE.BufferGeometry {
  const at = stone.getAttribute('position'), n = stone.getAttribute('normal'), index = stone.getIndex()!, points: number[] = [], eye: number[] = [], p = new THREE.Vector3();
  for (let i = 0; i < index.count; i += 3) {
    const three = [0, 1, 2].map(k => index.getX(i + k));
    if (three.some(k => n.getZ(k) < 0.12)) continue;
    for (const k of three) { p.fromBufferAttribute(at, k); points.push(p.x, p.y, p.z); eye.push(...eyeAt(p), 0); }
  }
  // It leans back to face the camera.
  const haze = new THREE.PlaneGeometry(6, 6), flat = haze.getAttribute('position'), sheet = haze.getIndex()!, lean = new THREE.Euler(-0.8, 0, 0);
  for (let i = 0; i < sheet.count; i++) { p.fromBufferAttribute(flat, sheet.getX(i)); eye.push(p.x, p.y, 1); p.multiplyScalar(size).applyEuler(lean).add(middle); points.push(p.x, p.y, p.z); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)).setAttribute('aEye', new THREE.Float32BufferAttribute(eye, 3)).rotateY(turn);
}

interface Lit { readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; readonly look: BorderLook; readonly x: number; readonly z: number; readonly began: number }
export class BorderGlow {
  readonly group = new THREE.Group();
  private readonly shapes = new Map<BorderLook, THREE.BufferGeometry>(); private readonly spare: Lit['mesh'][] = [];
  /** By stone. One that has gone dark stays in `seen` until you have left it. */
  private readonly lit = new Map<number, Lit>(); private readonly seen = new Map<number, Thing>(); private looked = -Infinity;
  /** Where you were when it last looked. */
  private was: { x: number; z: number } | null = null;
  constructor(private readonly game: Game, private readonly shapeOf: (look: BorderLook) => THREE.BufferGeometry) {}
  forget() { this.seen.clear(); }
  sample() { return new THREE.Mesh(this.shape('watcher'), paint()); }
  private shape(look: BorderLook) { let one = this.shapes.get(look); if (!one) this.shapes.set(look, one = this.shapeOf(look)); return one; }
  private look(now: number) {
    const me = this.game.me?.shown;
    if (!me || now - this.looked < GLOW.every) return;
    const { was } = this, s = (now - this.looked) / 1000, going = was ? { x: (me.x - was.x) / s, z: (me.z - was.z) / s } : { x: 0, z: 0 };
    this.looked = now; this.was = { x: me.x, z: me.z };
    for (const [id, stone] of this.seen) if (far(stone, me) > GLOW.again) this.seen.delete(id);
    // Only on your way into an area above your level.
    const into = Math.hypot(going.x, going.z) > MOVED ? null : goesInto(this.game.land, me.x, me.z, going);
    if (!into || !isAbove(into.id, standingOf(this.game).level)) return;
    const stones = [...this.game.land.ofKind('landmark')].filter(t => isBorderLook(t.state.look) && far(t, me) < NEAR_STONES + GLOW.pair), close = stones.filter(t => !this.seen.has(t.id) && far(t, me) <= NEAR_STONES && passes(t, into));
    // Both beside a path light up together.
    for (const stone of stones) if (!this.seen.has(stone.id) && !this.lit.has(stone.id) && close.some(c => far(c, stone) < GLOW.pair)) this.light(stone, now);
  }
  private light(stone: Thing, now: number) {
    const { id, x, z, state: { look } } = stone;
    if (!isBorderLook(look)) return;
    const mesh = this.spare.pop() ?? new THREE.Mesh(this.shape(look), paint());
    mesh.geometry = this.shape(look); mesh.position.set(x, heightAt(x, z), z); mesh.renderOrder = 3;
    this.group.add(mesh); this.seen.set(id, stone); this.lit.set(id, { mesh, look, x, z, began: now });
  }
  frame(now: number, lamps: Lamp[]) {
    this.look(now);
    for (const [id, { mesh, look, x, z, began }] of this.lit) {
      const t = now - began, up = clamp(t / GLOW.up), down = clamp((t - GLOW.up - GLOW.stays) / GLOW.down), show = up * up * (3 - 2 * up) * (1 - down * down * (3 - 2 * down));
      if (down >= 1) { this.group.remove(mesh); this.spare.push(mesh); this.lit.delete(id); continue; }
      mesh.material.uniforms.uShow!.value = show;
      lamps.push({ x: x + 0.5, y: look === 'stump' ? 0.5 : 0.9, z: z + 0.55, wide: 2.6 * show, color: GLOW.red });
    }
  }
}
