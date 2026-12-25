// A faint white line around whatever E would use right now, drawn just outside its ink line.
// Only what you can really see of it gets one, and it has no filling, so it never looks like the pale shapes of forest/unseen.ts, which mean that something hidden stops you.
import * as THREE from 'three';
import { INK_VALUES, PERSON, type Batch } from './ink';

/** What to put a line around: a thing by its number, or a figure that isn't one, such as an animal. */
export type Pointed = { thing: number } | { figure: THREE.Object3D };

/** How wide the line and the ink line inside it are together, in ink lines, how strong the white is, and the milliseconds it takes to come up. */
const WIDE = 2.7, STRENGTH = 0.62, COMES_MS = 140;
/** Drawn this much closer to you than it is, in tiles, so that the grass at its foot doesn't swallow the line. */
const NEARER = 0.12;
/** Marks what the thing itself covers in the picture. */
const COVERED = 64;

const VERTEX = /* glsl */`precision highp float; in vec3 aOut; uniform float uLine, uWide;
void main() { vec3 n = mat3(modelMatrix)*aOut; vec4 w = modelMatrix*vec4(position, 1.); w.xyz += n/max(length(n), 1e-4)*uLine*uWide*step(.1, dot(aOut, aOut));
  gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z += projectionMatrix[2][2]*${NEARER.toFixed(2)}; }`;
const paint = (wide: number, extra: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: 'precision highp float; uniform float uShow; out vec4 o; void main() { o = vec4(1., 1., 1., uShow); }',
  uniforms: { ...INK_VALUES, uWide: { value: wide }, uShow: { value: 0 } },
  side: THREE.DoubleSide, transparent: true, depthWrite: false, stencilWrite: true, stencilWriteMask: COVERED, ...extra });

export class Outline {
  readonly group = new THREE.Group();
  /** How tall the thing is, once it was drawn. */
  top: number | null = null;
  private wanted: Pointed | null = null;
  private used = 0;
  private readonly cover = paint(1, { colorWrite: false, depthTest: false, stencilRef: COVERED, stencilZPass: THREE.ReplaceStencilOp });
  // Turning the mark over keeps two parts of the line from adding up where they cross.
  private readonly line = paint(WIDE, { stencilRef: 0, stencilFuncMask: COVERED | PERSON, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.InvertStencilOp });
  private readonly pairs: [THREE.Mesh, THREE.Mesh][] = [];

  constructor() { this.pair(0); }

  point(to: Pointed | null) {
    const { wanted } = this, same = to && wanted && ('thing' in to ? 'thing' in wanted && to.thing === wanted.thing : 'figure' in wanted && to.figure === wanted.figure);
    this.wanted = to;
    if (!same) { this.top = null; this.line.uniforms.uShow!.value = 0; }
  }

  /** Call before each picture, then `see` for every batch in it. */
  begin(elapsedMs: number) {
    const { uShow } = this.line.uniforms;
    uShow!.value = Math.min(STRENGTH, uShow!.value + STRENGTH * elapsedMs / COMES_MS);
    this.used = 0;
    for (const pair of this.pairs) for (const mesh of pair) mesh.visible = false;
    if (!this.wanted || !('figure' in this.wanted)) return;
    // Every part of a figure is drawn a few times. The one that draws its ink line is the one to follow.
    this.wanted.figure.traverseVisible(o => { if (o instanceof THREE.Mesh && o.material.side === THREE.BackSide) this.add(o.geometry, o.matrixWorld); });
  }
  see(batch: Batch) {
    if (!this.wanted || !('thing' in this.wanted)) return;
    const place = batch.placeOf(this.wanted.thing);
    if (!place) return;
    this.add(batch.shape, place);
    if (!batch.shape.boundingBox) batch.shape.computeBoundingBox();
    // Without how high it floats right now, so that what hangs over it keeps still.
    this.top = Math.max(this.top ?? 0, batch.shape.boundingBox!.max.y * TALL.setFromMatrixColumn(place, 1).length());
  }

  private pair(i: number): [THREE.Mesh, THREE.Mesh] {
    const make = (paint: THREE.Material, k: number) => {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), paint);
      mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = mesh.visible = false;
      mesh.renderOrder = 4 + k / 10; // after everything solid, and all covers before the first line
      this.group.add(mesh);
      return mesh;
    };
    return this.pairs[i] ??= [make(this.cover, 0), make(this.line, 1)];
  }
  private add(shape: THREE.BufferGeometry, place: THREE.Matrix4) {
    for (const mesh of this.pair(this.used++)) { mesh.geometry = shape; mesh.matrixWorld.copy(place); mesh.visible = true; }
  }
}
const TALL = new THREE.Vector3();
