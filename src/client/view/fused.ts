// Draws all the parts of a figure at once. A figure is many small parts, each with its color, its ink line and its shadow, and every one of those was a
// call to the graphics chip of its own: about 50 for one Totterstack. Fused, there is one call for all colors, one for all lines and one for all shadows.
// The figure still moves and hides its own parts as before. They stay in the scene, and only say where they are.
import * as THREE from 'three';
import { shadow } from './ink';

/** The most parts in one call. All of their places have to fit into what every graphics chip can hold. */
const MOST = 40;
/** How far apart, in tiles, the corners of a shadow are at least. It is less than one point of the screen, and shadows are flat, so nobody sees the difference. */
const SHADOW_STEP = 0.02;

/** The same paint, but each corner takes the place of its own part. */
const paints = new Map<THREE.ShaderMaterial, THREE.ShaderMaterial>();
function paintFor(paint: THREE.ShaderMaterial) {
  let own = paints.get(paint);
  if (!own) {
    own = paint.clone();
    // Clones get values of their own, but these have to follow the light and the time of day.
    own.uniforms = { ...paint.uniforms, uParts: { value: null } };
    own.defines = { ...paint.defines, PARTS: MOST };
    Object.defineProperty(own, 'visible', { get: () => paint.visible });
    paints.set(paint, own);
  }
  return own;
}
/** Only paints from ink.ts know how to take the place of each part. */
const knowsParts = (paint: THREE.ShaderMaterial) => { const own = paint.vertexShader.split('#endif'); return own.length > 1 && own.at(-1)!.includes('PLACE'); };
const canFuse = (o: THREE.Object3D): o is THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> =>
  o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !(o instanceof Fused) && o.material instanceof THREE.ShaderMaterial && knowsParts(o.material);

interface Whole { attributes: Record<string, THREE.BufferAttribute>; /** The corners of each part's triangles. */ indices: Uint32Array[]; count: number; /** One shape for every set of parts that shows. */ shown: Map<string, THREE.BufferGeometry> }
/** By the first of its shapes, so that they are forgotten together. */
const wholes = new WeakMap<THREE.BufferGeometry, Map<string, Whole>>();

/** The triangles of a shape with corners at least `step` apart, for its shadow. */
function coarse(shape: THREE.BufferGeometry, step: number): { at: Float32Array; index: Uint32Array } {
  const at = shape.getAttribute('position'), cells = new Map<string, number>(), cellOf = new Uint32Array(at.count), sums: number[] = [];
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), key = `${Math.round(x / step)} ${Math.round(y / step)} ${Math.round(z / step)}`;
    let cell = cells.get(key);
    if (cell === undefined) { cells.set(key, cell = cells.size); sums.push(0, 0, 0, 0); }
    cellOf[i] = cell; sums[cell * 4]! += x; sums[cell * 4 + 1]! += y; sums[cell * 4 + 2]! += z; sums[cell * 4 + 3]! += 1;
  }
  const out = new Float32Array(cells.size * 3), index: number[] = [], known = new Set<string>(), count = shape.index?.count ?? at.count;
  for (let c = 0; c < cells.size; c++) for (let k = 0; k < 3; k++) out[c * 3 + k] = sums[c * 4 + k]! / sums[c * 4 + 3]!;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => cellOf[shape.index ? shape.index.getX(i + k) : i + k]!) as [number, number, number];
    if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((p, q) => p - q).join(' ');
    if (!known.has(key)) { known.add(key); index.push(a, b, c); }
  }
  return { at: out, index: Uint32Array.from(index) };
}
function wholeOf(shapes: readonly THREE.BufferGeometry[], steps: readonly number[] | null): Whole {
  const key = shapes.map((s, i) => `${s.id}${steps ? `/${steps[i]!.toPrecision(3)}` : ''}`).join(' ');
  let known = wholes.get(shapes[0]!);
  if (!known) wholes.set(shapes[0]!, known = new Map());
  const had = known.get(key);
  if (had) return had;
  const rough = steps && shapes.map((s, i) => coarse(s, steps[i]!));
  const counts = shapes.map((s, i) => (rough ? rough[i]!.at.length / 3 : s.getAttribute('position').count)), count = counts.reduce((a, b) => a + b, 0);
  const attributes: Whole['attributes'] = {}, indices: Uint32Array[] = [], parts = new Float32Array(count);
  // A part that lacks one of these gets zeros there, which is what the graphics chip would read by itself.
  for (const name of rough ? ['position'] : new Set(shapes.flatMap(s => Object.keys(s.attributes)))) {
    const size = shapes.find(s => s.hasAttribute(name))!.getAttribute(name).itemSize, all = new Float32Array(count * size);
    let from = 0;
    shapes.forEach((s, i) => { const a = rough ? rough[i]!.at : s.getAttribute(name)?.array; if (a) all.set(a, from * size); from += counts[i]!; });
    attributes[name] = new THREE.BufferAttribute(all, size);
  }
  let from = 0;
  shapes.forEach((s, i) => {
    parts.fill(i, from, from + counts[i]!);
    const own = rough ? rough[i]!.index : s.index ? s.index.array : Uint32Array.from({ length: counts[i]! }, (_, k) => k);
    indices.push(Uint32Array.from(own, k => k + from));
    from += counts[i]!;
  });
  attributes.aPart = new THREE.BufferAttribute(parts, 1);
  const whole: Whole = { attributes, indices, count, shown: new Map() };
  known.set(key, whole);
  return whole;
}
/** Only the parts that show, so that hidden faces cost nothing. */
function shapeOf(whole: Whole, shows: readonly boolean[]) {
  const key = shows.map(Number).join('');
  let shape = whole.shown.get(key);
  if (!shape) {
    whole.shown.set(key, shape = new THREE.BufferGeometry());
    for (const [name, a] of Object.entries(whole.attributes)) shape.setAttribute(name, a);
    const lists = whole.indices.filter((_, i) => shows[i]), index = whole.count < 65536 ? new Uint16Array(lists.reduce((n, l) => n + l.length, 0)) : new Uint32Array(lists.reduce((n, l) => n + l.length, 0));
    let from = 0;
    for (const l of lists) { index.set(l, from); from += l.length; }
    shape.setIndex(new THREE.BufferAttribute(index, 1));
  }
  return shape;
}

/** All parts of one figure in one paint. */
export class Fused extends THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  private readonly places = new Float32Array(MOST * 16); private readonly shows: boolean[];
  constructor(private readonly figure: THREE.Object3D, private readonly parts: readonly THREE.Mesh[], paint: THREE.ShaderMaterial, private readonly whole: Whole, readonly boundingSphere: THREE.Sphere) {
    super(shapeOf(whole, parts.map(() => true)), paintFor(paint));
    this.shows = parts.map(() => true);
    this.renderOrder = parts[0]!.renderOrder; this.frustumCulled = parts[0]!.frustumCulled;
  }
  /** Three.js calls this once for each picture. This is the last thing in its figure, so every part is in its place by now. */
  override updateMatrixWorld(force?: boolean) {
    super.updateMatrixWorld(force);
    let any = false, changed = false;
    this.parts.forEach((part, i) => {
      // Three.js stops with an error on a place that isn't a number, where it would leave out a single part.
      let shown = !Number.isNaN(part.matrixWorld.elements[0]);
      for (let o: THREE.Object3D | null = part; o && o !== this.figure; o = o.parent) if (!o.visible) { shown = false; break; }
      if (shown) { any = true; this.places.set(part.matrixWorld.elements, i * 16); }
      if (shown !== this.shows[i]) { this.shows[i] = shown; changed = true; }
    });
    this.visible = any;
    if (any && changed) this.geometry = shapeOf(this.whole, this.shows);
  }
  override onBeforeRender = () => { this.material.uniforms.uParts!.value = this.places; this.material.uniformsNeedUpdate = true; };
}

/** Fuses all parts of a finished figure that share a paint. Call it once, after everything is added. Parts whose shape changes while people play have to be in `except`. */
export function fuse(figure: THREE.Object3D, except: readonly THREE.BufferGeometry[] = []) {
  figure.updateMatrixWorld(true);
  const kinds = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]>(), toFigure = figure.matrixWorld.clone().invert();
  figure.traverse(o => { if (!canFuse(o) || except.includes(o.geometry)) return; const key = `${o.material.id} ${o.renderOrder} ${o.frustumCulled}`; const list = kinds.get(key); if (list) list.push(o); else kinds.set(key, [o]); });
  for (const all of kinds.values()) for (let i = 0; i < all.length; i += MOST) {
    const parts = all.slice(i, i + MOST), [first] = parts;
    if (parts.length < 2) continue;
    const around = new THREE.Sphere().makeEmpty();
    for (const part of parts) { if (!part.geometry.boundingSphere) part.geometry.computeBoundingSphere(); around.union(part.geometry.boundingSphere!.clone().applyMatrix4(part.matrixWorld)); }
    // Parts reach further while the figure moves, jumps or swings.
    around.radius *= 1.8;
    around.applyMatrix4(toFigure);
    const steps = first!.material === shadow ? parts.map(p => SHADOW_STEP / Math.max(1e-4, p.matrixWorld.getMaxScaleOnAxis())) : null;
    figure.add(new Fused(figure, parts, first!.material, wholeOf(parts.map(p => p.geometry), steps), around));
    for (const part of parts) part.layers.disableAll();
  }
}
