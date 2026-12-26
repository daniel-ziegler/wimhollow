// Ground that bulges, tears and splits open on the mountain. The land there is one painted picture, so this lifts pieces of that very picture:
// grass stays the grass it was, and snow stays snow. Everything is laid out anew for each frame: `begin`, then what there is, then `end`.
// Positions are measured from the ground that you stand on, like everything a feature draws.
import * as THREE from 'three';
import { custom } from '../ink';
import { onMountain } from '../../../rules/mountain';
import { clamp } from '../../../rules/numbers';
import { LOOK_FROM } from '../ruin/picture';
import { hasGround, heightAt, yours } from './ground';
import { COOL, LAND, painted } from './mountain';
import { COS, PICTURE, SIN } from './picture';

/** One point of a piece. lift: how high above the ground. torn: how far the turf is broken into clods. soil: how much bare earth shows. hot: a glow from below.
 * plain: above 0, it is drawn simply, with flat faces in three browns and a clean edge, and this is how strongly the earth covers the grass. */
export interface Clod { x: number; z: number; lift: number; torn: number; soil: number; hot: number; plain?: number }
export type Line = readonly (readonly [x: number, z: number])[];
/** How high the ground is under each point of a piece that stays where it is. Give the same one every time, so that it is looked up only once. */
export type Seats = number[];

const { left, right, top, bottom, px, cols, rows, pad } = PICTURE, WIDE = (right - left) / cols, TALL = (top - bottom) / rows, SIDE = pad / (WIDE * px + pad * 2);
const TAU = Math.PI * 2, MOST = 9000;
/** Away from the camera, along the ground. */
const AWAY = { x: -LOOK_FROM.x / Math.hypot(LOOK_FROM.x, LOOK_FROM.z), z: -LOOK_FROM.z / Math.hypot(LOOK_FROM.x, LOOK_FROM.z) };

const EARTH = /* glsl */`
/** Crumbly brown earth, darker the further down it is. */
vec3 earth(vec2 p, float deep) { float n = ns(p*7.)*.6 + ns(p*19.)*.4; vec3 c = mix(vec3(.43, .29, .23), vec3(.60, .43, .32), smoothstep(.3, .75, n)); c = mix(c, vec3(.70, .60, .52), smoothstep(.80, .84, ns(p*11. + 40.))*.8); return mix(c, vec3(.17, .11, .13), clamp(deep, 0., 1.)); }`;

const TURF_VERTEX = /* glsl */`in vec2 aFlat; in vec4 aMark; out vec2 vFlat; out vec4 vMark; out vec3 vN, vWorld; uniform vec3 uFrom;
void main() { vFlat = aFlat; vMark = aMark; vN = normal; vec4 w = modelMatrix*vec4(position, 1.); vWorld = w.xyz; w.xyz += uFrom*.05; gl_Position = projectionMatrix*viewMatrix*w; }`;
const TURF_FRAGMENT = /* glsl */`in vec2 vFlat; in vec4 vMark; in vec3 vN, vWorld; uniform sampler2D uColor; uniform vec2 uCorner; ${LAND} ${COOL} ${EARTH}
vec2 spot2(vec2 i) { return vec2(hash(i), hash(i + 17.3)); }
/** How far a place is from the edge of its clod, and a number for that clod. */
vec2 clods(vec2 p) { vec2 i = floor(p), f = fract(p), near = vec2(0.); float a = 9., b = 9., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + .15 + .7*spot2(i + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = hash(i + g + 5.); } else if (d < b) b = d; }
  return vec2(sqrt(b) - sqrt(a), id); }
void main() {
  vec2 q = vec2((vFlat.x - uCorner.x)/${WIDE.toFixed(4)}, (uCorner.y - vFlat.y)/${TALL.toFixed(4)});
  if (q.x < 0. || q.x >= 1. || q.y < 0. || q.y >= 1.) discard;
  vec3 c = cool(texture(uColor, vec2(mix(${SIDE.toFixed(5)}, ${(1 - SIDE).toFixed(5)}, q.x), q.y)).rgb);
  if (vMark.w > 0.) {
    // Simple earth: the light on each flat face picks one of three browns, and the grass around it one of two greens.
    vec3 flat_ = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (flat_.y < 0.) flat_ = -flat_;
    float d = dot(flat_, uToSun) - uToSun.y, s = dot(normalize(vN), uToSun) - uToSun.y, w = (ns(vWorld.xz*2.6) - .5)*.34, rim = vMark.y + w, e = fwidth(rim) + .001;
    vec3 brown = mix(mix(vec3(.36, .24, .25), vec3(.52, .36, .29), step(-.2, d)), vec3(.66, .48, .36), step(.03, d));
    c = mix(c, c*vec3(.70, .76, .88), smoothstep(-.09, -.13, s)*.8*min(1., vMark.w*1.5));
    // A darker line where the earth ends.
    brown = mix(vec3(.31, .21, .23), brown, smoothstep(.56, .56 + e, rim));
    c = mix(c, brown, smoothstep(.5 - e, .5, rim)*vMark.w);
    o = vec4(lit(clamp(c, 0., 1.), vWorld), 1.); return;
  }
  float torn = vMark.x, soil = vMark.y, hot = vMark.z;
  vec2 p = vWorld.xz, k = clods(p*1.9 + (vec2(ns(p*3.), ns(p*3. + 50.)) - .5)*1.1);
  float gap = torn > .01 ? 1. - smoothstep(.09*torn, .09*torn + .07, k.x + (1. - torn)*.3 + (ns(p*11.) - .5)*.12) : 0.;
  // Bare earth begins at a ragged edge.
  float bare = max(gap, smoothstep(.42, .58, soil + ((ns(p*4.) - .5)*.5 + (ns(p*13.) - .5)*.3)*step(.01, soil)));
  float light = clamp(1. + .85*(dot(normalize(vN), uToSun) - uToSun.y), .66, 1.25) + (k.y - .5)*.16*torn*(1. - bare);
  vec3 e = earth(p, gap*.75*(1. - soil)); e = mix(e, vec3(1., .56, .36), hot*gap*.9);
  c = mix(c, e, bare); c = mix(c*light, c*vec3(.62, .66, .86), clamp((1. - light)*.55, 0., .5));
  o = vec4(lit(clamp(c, 0., 1.), vWorld), 1.); }`;

const GAP_VERTEX = /* glsl */`in vec4 aMark; out vec4 vMark; out vec3 vWorld; uniform vec3 uFrom; void main() { vMark = aMark; vec4 w = modelMatrix*vec4(position, 1.); vWorld = w.xyz; w.xyz += uFrom*.03; gl_Position = projectionMatrix*viewMatrix*w; }`;
/** Looking into a crack you see its far side: roots at the top, then earth, and then only the dark. */
const GAP_FRAGMENT = /* glsl */`in vec4 vMark; in vec3 vWorld; ${LAND} ${EARTH}
void main() { float down = vMark.x*.84 + (ns(vWorld.xz*9.) - .5)*.05; vec2 p = vec2(dot(vWorld.xz, vec2(.743, -.669)), down*2.);
  vec3 c = earth(p, smoothstep(.05, .32, down)); c = mix(vec3(.24, .29, .17), c, smoothstep(.015, .045, down)); c = mix(c, vec3(1., .52, .34), vMark.y*smoothstep(.08, .34, down)*.85);
  o = vec4(lit(c, vWorld), 1.); }`;

/** Many triangles in one shape that is written anew each time. */
class Pile {
  readonly shape = new THREE.BufferGeometry();
  readonly at = new Float32Array(MOST * 3); readonly n = new Float32Array(MOST * 3); readonly flat = new Float32Array(MOST * 2); readonly mark = new Float32Array(MOST * 4);
  private readonly index = new Uint16Array(MOST * 6); count = 0; private corners = 0;
  constructor() {
    for (const [name, list, size] of [['position', this.at, 3], ['normal', this.n, 3], ['aFlat', this.flat, 2], ['aMark', this.mark, 4]] as const) this.shape.setAttribute(name, new THREE.BufferAttribute(list, size).setUsage(THREE.DynamicDrawUsage));
    this.shape.setIndex(new THREE.BufferAttribute(this.index, 1).setUsage(THREE.DynamicDrawUsage)); this.clear();
  }
  clear() { this.count = this.corners = 0; this.shape.setDrawRange(0, 0); }
  square(a: number, b: number, c: number, d: number) { this.index.set([a, b, c, b, d, c], this.corners); this.corners += 6; }
  send() {
    this.shape.setDrawRange(0, this.corners);
    for (const name of ['position', 'normal', 'aFlat', 'aMark']) { const a = this.shape.getAttribute(name) as THREE.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.count * a.itemSize); a.needsUpdate = true; }
    const i = this.shape.index!; i.clearUpdateRanges(); i.addUpdateRange(0, this.corners); i.needsUpdate = true;
  }
}

export class Turf {
  readonly group = new THREE.Group();
  private readonly turf = new Pile(); private readonly gaps = new Pile();
  private readonly pieces: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private readonly gap: THREE.Mesh;
  private low = [0, 0]; private high = [0, 0];

  constructor() {
    this.gap = new THREE.Mesh(this.gaps.shape, custom(GAP_VERTEX, GAP_FRAGMENT, { uFrom: { value: LOOK_FROM } }, { side: THREE.DoubleSide, stencilWrite: false }));
    this.gap.renderOrder = -2; this.gap.frustumCulled = false; this.group.add(this.gap);
  }
  /** Whether there is painted ground to break. */
  get ready() { return hasGround() && painted.tiles.length > 0; }

  begin() { this.turf.clear(); this.gaps.clear(); this.low = [1e9, 1e9]; this.high = [-1e9, -1e9]; }

  /** A piece of turf with `across` points in each of its rows. The rows of a round one close, see `around`. */
  private lay(points: readonly Clod[], across: number, seats: Seats | undefined, around: boolean) {
    const { turf } = this, first = turf.count, many = points.length;
    if (first + many > MOST) return;
    points.forEach(({ x, z, lift, torn, soil, hot, plain = 0 }, i) => {
      const k = first + i, base = seats ? seats[i] ??= heightAt(x, z) : heightAt(x, z), { u, v } = onMountain(x, z), s = base * COS - v * SIN;
      turf.at.set([x, base - yours.lift + lift, z], k * 3); turf.flat.set([u, s], k * 2); turf.mark.set([torn, soil, hot, plain], k * 4);
      this.low = [Math.min(this.low[0]!, u), Math.min(this.low[1]!, s)]; this.high = [Math.max(this.high[0]!, u), Math.max(this.high[1]!, s)];
    });
    const deep = many / across, get = (row: number, col: number) => (first + Math.max(0, Math.min(deep - 1, row)) * across + (around ? (col + across - 1) % (across - 1) : Math.max(0, Math.min(across - 1, col)))) * 3, { at } = turf;
    for (let r = 0; r < deep; r++) for (let c = 0; c < across; c++) {
      const a = get(r, c - 1), b = get(r, c + 1), d = get(r - 1, c), e = get(r + 1, c), ax = at[b]! - at[a]!, ay = at[b + 1]! - at[a + 1]!, az = at[b + 2]! - at[a + 2]!, bx = at[e]! - at[d]!, by = at[e + 1]! - at[d + 1]!, bz = at[e + 2]! - at[d + 2]!;
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const long = (Math.hypot(nx, ny, nz) || 1) * (ny < 0 ? -1 : 1);
      nx /= long; ny /= long; nz /= long; turf.n.set([nx, ny || 1, nz], (first + r * across + c) * 3);
      if (r + 1 < deep && c + 1 < across) { const k = first + r * across + c; turf.square(k, k + 1, k + across, k + across + 1); }
    }
    turf.count += many;
  }

  /** A round piece. `of` says for each distance from the middle, and the way from there, how it looks. */
  round(x: number, z: number, rings: readonly number[], sides: number, of: (r: number, x: number, z: number) => Omit<Clod, 'x' | 'z'>, seats?: Seats) {
    const points: Clod[] = [];
    for (const r of rings) for (let i = 0; i <= sides; i++) { const a = (i % sides) / sides * TAU, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; points.push({ x: px, z: pz, ...of(r, px, pz) }); }
    this.lay(points, sides + 1, seats, true);
  }

  /** A band along a line. `sides` are distances to its left and right, and `of` says how it looks there. */
  band(line: Line, sides: readonly number[], of: (side: number, i: number, x: number, z: number) => Omit<Clod, 'x' | 'z'>, seats?: Seats) {
    if (line.length < 2) return;
    const points: Clod[] = [], ways = waysOf(line);
    line.forEach(([x, z], i) => { for (const d of sides) { const px = x + ways[i]![0] * d, pz = z + ways[i]![1] * d; points.push({ x: px, z: pz, ...of(d, i, px, pz) }); } });
    this.lay(points, sides.length, seats, false);
  }

  /** The ground splits along a line: both edges stand up a little, and between them you look down into the earth. `open` is half as wide as the crack is at each point. */
  split(line: Line, open: (i: number) => number, { lift, hot, raised }: { lift: number; hot: number; /** How much higher the edges are at each point. */ raised?: (i: number) => number }, seats: { left: Seats; right: Seats }) {
    const { gaps } = this, ways = waysOf(line), first = gaps.count;
    if (line.length < 2 || first + line.length * 2 > MOST) return;
    for (const k of [-1, 1] as const) {
      const points: Clod[] = [], own = k < 0 ? seats.left : seats.right;
      line.forEach(([x, z], i) => {
        const w = open(i), up = lift * clamp(w / 0.13), rough = 0.75 + 0.5 * ((Math.sin(i * 12.9 + k * 3.1) * 43758.5) % 1);
        for (const [d, high, torn] of [[0, 1, 0.9], [0.1, 0.92, 0.75], [0.26, 0.45, 0.45], [0.5, 0, 0]] as const) points.push({ x: x + ways[i]![0] * k * (w + d), z: z + ways[i]![1] * k * (w + d), lift: up * high * rough * (raised?.(i) ?? 1), torn: torn * clamp(w / 0.1), soil: 0, hot: 0 });
      });
      const from = this.turf.count; this.lay(points, 4, own, false);
      if (this.turf.count === from) return;
      line.forEach((_, i) => {
        // How far it is from here to the far edge, looking down at the crack as the camera does.
        const n = ways[i]![0] * AWAY.x + ways[i]![1] * AWAY.z, isFar = k * n > 0, wide = isFar ? 0 : Math.min(1.2, open(i) * 2 / Math.max(0.12, Math.abs(n))), at = (from + i * 4) * 3, to = first + i * 2 + (k > 0 ? 1 : 0);
        gaps.at.set([this.turf.at[at]!, this.turf.at[at + 1]!, this.turf.at[at + 2]!], to * 3); gaps.mark.set([wide, hot, 0, 0], to * 4);
      });
    }
    for (let i = 0; i + 1 < line.length; i++) { const k = first + i * 2; gaps.square(k, k + 1, k + 2, k + 3); }
    gaps.count += line.length * 2;
  }

  end() {
    this.turf.send(); this.gaps.send(); this.gap.visible = this.gaps.count > 0;
    let used = 0;
    if (this.turf.count) for (const t of painted.tiles) {
      const color = t.mesh.material.uniforms.uColor!.value as THREE.Texture | null;
      if (!color || !t.ready || t.x > this.high[0]! || t.x + WIDE < this.low[0]! || t.y - TALL > this.high[1]! || t.y < this.low[1]!) continue;
      const piece = this.pieces[used++] ??= this.piece();
      piece.visible = true; piece.material.uniforms.uColor!.value = color; (piece.material.uniforms.uCorner!.value as THREE.Vector2).set(t.x, t.y);
    }
    for (const rest of this.pieces.slice(used)) rest.visible = false;
  }
  private piece() {
    const mesh = new THREE.Mesh(this.turf.shape, custom(TURF_VERTEX, TURF_FRAGMENT, { uFrom: { value: LOOK_FROM }, uColor: { value: null }, uCorner: { value: new THREE.Vector2() } }, { side: THREE.DoubleSide, stencilWrite: false }));
    mesh.renderOrder = -2; mesh.frustumCulled = false; this.group.add(mesh);
    return mesh;
  }
}
/** To the left of a line at each of its points. */
function waysOf(line: Line) {
  return line.map((_, i) => { const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long] as const; });
}
