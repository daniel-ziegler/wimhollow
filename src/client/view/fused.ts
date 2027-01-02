// Draws all the parts of a figure at once. A figure is many small parts, each with its color, its ink line and its shadow, and every one of those was a
// call to the graphics chip of its own: about 50 for one Totterstack. Fused, there is one call for all colors, one for all lines and one for all shadows.
// The figure still moves and hides its own parts as before. They stay in the scene, and only say where they are. Those that never move by themselves leave it.
import * as THREE from 'three';
import { finished } from './ahead';
import { bridgeHigh } from './decks';
import { fill, MOST_PARTS, paintForParts, shadow, shadowOnBridge } from './ink';
import { keepSmall, madeLater } from './kept';
import { simpler } from './simpler';

const simple = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();
/** What a shape in other colors was made from, and how. */
const recolored = new WeakMap<THREE.BufferGeometry, { from: THREE.BufferGeometry; key: string; paint: (color: THREE.Color) => void }>();
const versions = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();
/** The same shape in other colors. key: the same for the same colors. It costs little, because everything but the colors is shared and worked out once. */
export function recolor(from: THREE.BufferGeometry, key: string, paint: (color: THREE.Color) => void): THREE.BufferGeometry {
  let all = versions.get(from);
  if (!all) versions.set(from, all = new Map());
  let shape = all.get(key);
  if (!shape) {
    shape = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(from.attributes)) shape.setAttribute(name, a);
    shape.setIndex(from.index); shape.boundingSphere = from.boundingSphere; shape.boundingBox = from.boundingBox;
    const c = new THREE.Color();
    for (const name of ['color', 'aDeep', 'aPale']) {
      const own = from.getAttribute(name) as THREE.BufferAttribute | undefined;
      if (!own) continue;
      const out = own.clone(), done = new Map<string, readonly [number, number, number]>();
      let to: readonly [number, number, number] | undefined, x = NaN, y = NaN, z = NaN;
      for (let i = 0; i < out.count; i++) {
        // Corners beside each other mostly have the same color.
        if (out.getX(i) === x && out.getY(i) === y && out.getZ(i) === z) { out.setXYZ(i, ...to!); continue; }
        x = out.getX(i); y = out.getY(i); z = out.getZ(i);
        const was = `${x} ${y} ${z}`;
        to = done.get(was);
        // A part without soft tones has zeros or less there.
        if (!to) { c.fromBufferAttribute(out, i); if (name === 'color' || c.r + c.g + c.b > 0) paint(c); done.set(was, to = [c.r, c.g, c.b]); }
        out.setXYZ(i, ...to);
      }
      shape.setAttribute(name, out);
    }
    all.set(key, shape); recolored.set(shape, { from, key, paint }); keepSmall(shape);
  }
  return shape;
}
/** A shape as fine as it has to be at this size. Parts that share one go on sharing it. */
function simply(shape: THREE.BufferGeometry, size: number): THREE.BufferGeometry {
  const other = recolored.get(shape);
  if (other) return recolor(simply(other.from, size), other.key, other.paint);
  let known = simple.get(shape);
  if (!known) simple.set(shape, known = new Map());
  const key = size.toPrecision(2);
  let out = known.get(key);
  if (!out) { known.set(key, out = simpler(shape, STEP / Math.max(1e-4, Number(key)))); if (out !== shape) keepSmall(out); }
  return out;
}

/** What was worked out of a shape so far: as fine as some sizes need it, null where that is the shape itself, and its shadows. */
export interface Fineness { simple: [size: string, shape: THREE.BufferGeometry | null][]; shadows: [step: string, shadow: Coarse][] }
export const finenessOf = (shape: THREE.BufferGeometry): Fineness => ({ simple: [...simple.get(shape) ?? []].map(([size, s]) => [size, s === shape ? null : s]), shadows: [...coarser.get(shape) ?? []] });
/** Takes that from a worker, for the same shape. */
export function bringFineness(shape: THREE.BufferGeometry, { simple: sizes, shadows }: Fineness) { simple.set(shape, new Map(sizes.map(([size, s]) => [size, s ?? shape]))); coarser.set(shape, new Map(shadows)); }

/** How far apart, in tiles, the corners of a shadow are at least. It is less than one point of the screen, and shadows are flat, so nobody sees the difference. */
const SHADOW_STEP = 0.05;
/** The same for the shapes themselves. */
const STEP = 0.045;

type Add = (shape: THREE.BufferGeometry, place: THREE.Matrix4, bend?: Bend) => void;
/** Makes another paint move a shape as its own paint does. */
export type Bend = (paint: THREE.ShaderMaterial) => THREE.ShaderMaterial;
/** For the ink line of a figure whose paint moves it, such as Ondalo. */
export const bends = new WeakMap<THREE.Object3D, Bend>();
/** For a mesh that draws the ink lines of many parts at once: hands over each part that shows and is no longer in the scene by itself. */
export const partsOf = new WeakMap<THREE.Object3D, (add: Add) => void>();
/** Every part of a figure that has an ink line and shows, for whoever draws a line around all of it. */
export function linesOf(figure: THREE.Object3D, add: Add) {
  figure.traverseVisible(o => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || o.material.side !== THREE.BackSide) return;
    if (partsOf.has(o)) partsOf.get(o)!(add); else if (!o.geometry.hasAttribute('aPart')) add(o.geometry, o.matrixWorld, bends.get(o));
  });
}

/** Meshes that never move or hide by themselves, only together with what they are in. */
export const resting = new WeakSet<THREE.Object3D>();
const canFuse = (o: THREE.Object3D): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> =>
  o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !(o instanceof Fused) && paintForParts(o.material) !== null;

interface Whole { attributes: Record<string, THREE.BufferAttribute>; /** The corners of all triangles. */ index: Uint16Array | Uint32Array; /** Those of each part, which are pieces of the same list, so that nothing is kept twice. */ indices: (Uint16Array | Uint32Array)[]; count: number; /** One shape for every set of parts that shows. */ shown: Map<string, THREE.BufferGeometry> }
/** By the first of its shapes, so that they are forgotten together. */
const wholes = new WeakMap<THREE.BufferGeometry, Map<string, Whole>>();

/** How many steps a shape can be long, for one number out of three. */
const SIDE = 1 << 14;
interface Coarse { at: Float32Array; index: Uint16Array | Uint32Array }
/** A list of corners, in half the room where that is enough. */
const corners = (long: number, count: number) => (count < 65536 ? new Uint16Array(long) : new Uint32Array(long));
/** Most parts of an enemy are the same whatever its step, so each shape is worked out only once for a size. */
const coarser = new WeakMap<THREE.BufferGeometry, Map<string, Coarse>>();
/** The triangles of a shape with corners at least `step` apart, for its shadow. */
function coarse(shape: THREE.BufferGeometry, step: number): Coarse {
  let known = coarser.get(shape);
  if (!known) coarser.set(shape, known = new Map());
  const key = step.toPrecision(3);
  let out = known.get(key);
  if (!out) known.set(key, out = makeCoarse(shape, step));
  return out;
}
function makeCoarse(shape: THREE.BufferGeometry, step: number): Coarse {
  const at = new THREE.BufferAttribute(shape.getAttribute('position').array, 3), cells = new Map<number, number>(), cellOf = new Uint32Array(at.count), sums: number[] = [];
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), key = ((Math.round(x / step) + SIDE / 2) * SIDE + Math.round(y / step) + SIDE / 2) * SIDE + Math.round(z / step) + SIDE / 2;
    let cell = cells.get(key);
    if (cell === undefined) { cells.set(key, cell = cells.size); sums.push(0, 0, 0, 0); }
    cellOf[i] = cell; sums[cell * 4]! += x; sums[cell * 4 + 1]! += y; sums[cell * 4 + 2]! += z; sums[cell * 4 + 3]! += 1;
  }
  const out = new Float32Array(cells.size * 3), index: number[] = [], known = new Set<number>(), all = cells.size, count = shape.index?.count ?? at.count;
  for (let c = 0; c < cells.size; c++) for (let k = 0; k < 3; k++) out[c * 3 + k] = sums[c * 4 + k]! / sums[c * 4 + 3]!;
  for (let i = 0; i < count; i += 3) {
    const corner = (k: number) => cellOf[shape.index ? shape.index.getX(i + k) : i + k]!, a = corner(0), b = corner(1), c = corner(2);
    if (a === b || b === c || a === c) continue;
    const low = Math.min(a, b, c), high = Math.max(a, b, c), key = (low * all + a + b + c - low - high) * all + high;
    if (!known.has(key)) { known.add(key); index.push(a, b, c); }
  }
  const list = corners(index.length, all); list.set(index);
  return { at: out, index: list };
}
function wholeOf(shapes: readonly THREE.BufferGeometry[], steps: readonly number[] | null): Whole {
  const key = shapes.map((s, i) => `${s.id}${steps ? `/${steps[i]!.toPrecision(3)}` : ''}`).join(' ');
  let known = wholes.get(shapes[0]!);
  if (!known) wholes.set(shapes[0]!, known = new Map());
  const had = known.get(key);
  if (had) return had;
  const rough = steps && shapes.map((s, i) => coarse(s, steps[i]!));
  const counts = shapes.map((s, i) => (rough ? rough[i]!.at.length / 3 : s.getAttribute('position').count)), count = counts.reduce((a, b) => a + b, 0);
  const attributes: Whole['attributes'] = {}, indices: Whole['indices'] = [];
  // A part that lacks one of these gets zeros there, which is what the graphics chip would read by itself.
  for (const name of rough ? ['position'] : new Set(shapes.flatMap(s => Object.keys(s.attributes)))) {
    const size = shapes.find(s => s.hasAttribute(name))!.getAttribute(name).itemSize;
    // Most figures that are made ahead are never met, and this costs little, so it is put together for the graphics chip and not kept.
    attributes[name] = madeLater(count, size, () => {
      const all = new Float32Array(count * size);
      let from = 0;
      shapes.forEach((s, i) => { const a = rough ? rough[i]!.at : s.getAttribute(name)?.array; if (a) all.set(a, from * size); from += counts[i]!; });
      return all;
    });
  }
  const lists = shapes.map((s, i) => (rough ? rough[i]!.index : s.index?.array)), longs = lists.map((l, i) => l?.length ?? counts[i]!), index = corners(longs.reduce((a, b) => a + b, 0), count);
  let from = 0, begins = 0;
  lists.forEach((own, i) => {
    const list = index.subarray(begins, begins += longs[i]!); // loops, because Uint32Array.from is many times slower
    if (own) for (let k = 0; k < list.length; k++) list[k] = own[k]! + from; else for (let k = 0; k < list.length; k++) list[k] = k + from;
    indices.push(list);
    from += counts[i]!;
  });
  attributes.aPart = madeLater(count, 1, () => { const parts = new Float32Array(count); let at = 0; counts.forEach((n, i) => parts.fill(i, at, at += n)); return parts; });
  const whole: Whole = { attributes, index, indices, count, shown: new Map() };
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
    const lists = whole.indices.filter((_, i) => shows[i]);
    shape.setIndex(lists.length === whole.indices.length ? new THREE.BufferAttribute(whole.index, 1) : madeLater(lists.reduce((n, l) => n + l.length, 0), 1, () => {
      const index = corners(lists.reduce((n, l) => n + l.length, 0), whole.count);
      let from = 0;
      for (const l of lists) { index.set(l, from); from += l.length; }
      return index;
    }));
  }
  return shape;
}

/** Where some parts of a figure are and which of them show. All paints that cover the same parts share it, so it is worked out once for each picture. */
class Places {
  readonly all = new Float32Array(MOST_PARTS * 16); readonly shows: boolean[]; /** Goes up when other parts show. */ turn = 0;
  constructor(private readonly figure: THREE.Object3D, readonly nodes: readonly THREE.Object3D[]) { this.shows = nodes.map(() => true); }
  update() {
    let changed = false;
    this.nodes.forEach((node, i) => {
      // Three.js stops with an error on a place that isn't a number, where it would leave out a single part.
      let shown = !Number.isNaN(node.matrixWorld.elements[0]);
      for (let o: THREE.Object3D | null = node; shown && o && o !== this.figure; o = o.parent) if (!o.visible) shown = false;
      if (shown) this.all.set(node.matrixWorld.elements, i * 16);
      if (shown !== this.shows[i]) { this.shows[i] = shown; changed = true; }
    });
    if (changed) this.turn++;
  }
}

/** Parts of one figure in one paint. */
export class Fused extends THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  /** Off for what covers the figure only now and then. */
  on = true;
  private turn = -1; private any = true;
  /** leads: whether it is the first of those that share these places. only: which parts it covers, if not all. */
  constructor(private readonly places: Places, private readonly leads: boolean, private readonly whole: Whole, paint: THREE.ShaderMaterial, readonly boundingSphere: THREE.Sphere, private readonly only?: readonly boolean[]) {
    super(shapeOf(whole, places.nodes.map((_, i) => only?.[i] ?? true)), paint);
  }
  /** The same parts once more, in another paint. */
  again(paint: THREE.ShaderMaterial) { return new Fused(this.places, false, this.whole, paint, this.boundingSphere, this.only); }
  /** Three.js calls this once for each picture. This is the last thing in its figure, so every part is in its place by now. */
  override updateMatrixWorld(force?: boolean) {
    super.updateMatrixWorld(force);
    const { places } = this;
    if (this.leads) places.update();
    if (this.on && this.turn !== places.turn) {
      const shows = places.shows.map((s, i) => s && (this.only?.[i] ?? true));
      this.turn = places.turn; this.any = shows.includes(true);
      if (this.any) this.geometry = shapeOf(this.whole, shows);
    }
    this.visible = this.on && this.any;
    // The floor of a bridge is marked like the soil around trunks, which the usual shadow leaves out. What goes by far below, such as a canoe, isn't on it.
    const falls = paintForParts(shadow), onBridge = paintForParts(shadowOnBridge);
    if (this.visible && (this.material === falls || this.material === onBridge)) {
      const at = this.matrixWorld.elements, high = bridgeHigh(at[12]!, at[14]!);
      this.material = (high > 0.02 && at[13]! > high / 2 ? onBridge : falls)!;
    }
  }
  override onBeforeRender = () => { this.material.uniforms.uParts!.value = this.places.all; this.material.uniformsNeedUpdate = true; };
}

/** The flashes of a fused figure, which reach over all of its parts. */
interface Skin { flash: THREE.MeshBasicMaterial; places: Places; whole: Whole; around: THREE.Sphere; culled: boolean }
const skins = new WeakMap<THREE.Object3D, Skin[]>();
export const flashesOf = (figure: THREE.Object3D) => (skins.get(figure) ?? []).map(s => s.flash);
/** Covers the parts of a fused figure that `which` picks with one more paint, made with PARTS from ink.ts. It shows nothing until it is `on`. */
export function cover(figure: THREE.Object3D, paint: THREE.ShaderMaterial, which: (part: THREE.Object3D) => boolean): Fused[] {
  return (skins.get(figure) ?? []).flatMap(({ places, whole, around, culled }) => {
    const only = places.nodes.map(which);
    if (!only.includes(true)) return [];
    const coat = new Fused(places, false, whole, paint, around, only);
    coat.renderOrder = 2; coat.frustumCulled = culled; coat.on = coat.visible = false; figure.add(coat);
    return [coat];
  });
}

/** Fuses all parts of a finished figure that share a paint. Call it once, after everything is added. Parts whose shape changes while people play have to be in `except`. */
export const fuse = (figure: THREE.Object3D, except: readonly THREE.BufferGeometry[] = []) => finished(fuseSlowly(figure, except));
/** The same in small parts: it goes on after each shape that it had to make coarser. */
export function* fuseSlowly(figure: THREE.Object3D, except: readonly THREE.BufferGeometry[] = []): Generator<void> {
  figure.updateMatrixWorld(true);
  const kinds = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>(), toFigure = figure.matrixWorld.clone().invert(), known = new Map<string, Places>();
  figure.traverse(o => { if (!canFuse(o) || except.includes(o.geometry)) return; const key = `${o.material.id} ${o.renderOrder} ${o.frustumCulled}`; const list = kinds.get(key); if (list) list.push(o); else kinds.set(key, [o]); });
  for (const all of kinds.values()) for (let i = 0; i < all.length; i += MOST_PARTS) {
    const parts = all.slice(i, i + MOST_PARTS), first = parts[0]!;
    if (parts.length < 2 && !resting.has(first)) continue;
    const around = new THREE.Sphere().makeEmpty();
    for (const part of parts) { if (!part.geometry.boundingSphere) part.geometry.computeBoundingSphere(); around.union(part.geometry.boundingSphere!.clone().applyMatrix4(part.matrixWorld)); }
    // Parts reach further while the figure moves, jumps or swings.
    around.radius *= 1.8;
    around.applyMatrix4(toFigure);
    const steps = first.material === shadow ? parts.map(p => SHADOW_STEP / Math.max(1e-4, p.matrixWorld.getMaxScaleOnAxis())) : null, shapes: THREE.BufferGeometry[] = [];
    for (const [k, p] of parts.entries()) {
      if (steps) { const from = recolored.get(p.geometry)?.from ?? p.geometry; coarse(from, steps[k]!); shapes.push(from); } else shapes.push(simply(p.geometry, p.matrixWorld.getMaxScaleOnAxis()));
      yield;
    }
    const nodes = parts.map(p => (resting.has(p) ? p.parent! : p)), key = nodes.map(n => n.id).join(' '), had = known.get(key), places = had ?? new Places(figure, nodes);
    known.set(key, places);
    const whole = wholeOf(shapes, steps), fused = new Fused(places, !had, whole, paintForParts(first.material)!, around);
    fused.renderOrder = first.renderOrder; fused.frustumCulled = first.frustumCulled; figure.add(fused);
    const gone = parts.map(p => resting.has(p));
    partsOf.set(fused, add => nodes.forEach((n, k) => { if (gone[k] && places.shows[k]) add(shapes[k]!, n.matrixWorld); }));
    if (first.material instanceof THREE.MeshBasicMaterial) { const own = { flash: first.material, places, whole, around, culled: first.frustumCulled }, list = skins.get(figure); if (list) list.push(own); else skins.set(figure, [own]); }
    for (const part of parts) if (resting.has(part)) part.removeFromParent(); else part.layers.disableAll();
  }
}

/** Makes a fused figure see-through as one whole, over everything it hides, people and marks on the ground too. line: the paint of its ink line. much: 1 for solid. */
export function veil(figure: THREE.Object3D, line: THREE.Material, much: number) {
  const paints = [fill, line].map(paintForParts);
  for (const part of figure.children.filter((o): o is Fused => o instanceof Fused && paints.includes(o.material))) {
    // First only how near it is, so that none of its parts shows through another.
    const like = (own: Partial<THREE.ShaderMaterial>) => { const paint = part.material.clone(); paint.uniforms = part.material.uniforms; paint.transparent = true; return Object.assign(paint, own); };
    const near = part.again(like({ colorWrite: false }));
    near.renderOrder = 3.4; near.frustumCulled = part.frustumCulled; figure.add(near);
    part.material = like({ blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: much, depthWrite: false }); part.renderOrder = 3.5;
  }
}
/** How much of it stays in the middle of the opening, and how far from you that begins to end and ends, in tiles. */
const LOOK_IN = { stays: 0.2, clear: 1.1, solid: 2.7 } as const;
/** The same for a figure that is solid and only opens softly around whoever stands behind it, such as a huge boss that hides you. Gives back what opens it, from 0 to 1, around a point `at`, seen along `from`, the way to the camera. Its parts that are drawn by themselves are part of it.
 * flash: what lights it up when it is hit. It is drawn over the see-through body then, or blows would not show at all, and it leaves the opening free too. */
export function fading(figure: THREE.Object3D, line: THREE.Material, flash: THREE.Material): (open: number, at: THREE.Vector3, from: THREE.Vector3) => void {
  const uIn = { value: new THREE.Vector4() }, uAway = { value: new THREE.Vector3(0, 1, 0) };
  const paints: (THREE.Material | null)[] = [fill, line, flash], flashes = [flash, paintForParts(flash)], fused = paints.map(p => paintForParts(p as THREE.Material)), parts: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
  figure.traverse(o => { if (o instanceof THREE.Mesh && (o instanceof Fused ? fused.includes(o.material) : !resting.has(o) && o.layers.mask !== 0 && paints.includes(o.material as THREE.Material))) parts.push(o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>); });
  const all = parts.map(part => {
    const own = part.material as THREE.ShaderMaterial, white = flashes.includes(own), like = (more: Partial<THREE.ShaderMaterial>) => { const paint = own.clone(); paint.uniforms = own.uniforms; paint.transparent = true; return Object.assign(paint, more); };
    const only = like({ colorWrite: false }), near = part instanceof Fused ? part.again(only) : new THREE.Mesh(part.geometry, only), faint = like({ blending: THREE.NormalBlending, depthWrite: false });
    faint.uniforms = { ...own.uniforms, uIn, uAway };
    faint.fragmentShader = `uniform vec4 uIn; uniform vec3 uAway;\n${own.fragmentShader.replace('void main()', 'void inked()')}
void main() { inked(); vec3 d = vAt - uIn.xyz; o.a ${white ? '*=' : '='} 1. - uIn.w*${(1 - LOOK_IN.stays).toFixed(2)}*(1. - smoothstep(${LOOK_IN.clear.toFixed(2)}, ${LOOK_IN.solid.toFixed(2)}, length(d - uAway*dot(d, uAway)))); }`;
    near.renderOrder = 3.4; near.frustumCulled = part.frustumCulled; near.visible = false; if (near instanceof Fused) near.on = false;
    if (!white) (part instanceof Fused ? figure : part.parent!).add(near);
    return { part, own, near, faint, order: part.renderOrder, over: white ? 3.6 : 3.5 };
  });
  return (open, at, from) => {
    const clear = open > 0.005; uIn.value.set(at.x, at.y, at.z, open); uAway.value.copy(from);
    for (const { part, own, near, faint, order, over } of all) { if (near instanceof Fused) near.on = clear; else near.visible = clear; part.material = clear ? faint : own; part.renderOrder = clear ? over : order; }
  };
}
