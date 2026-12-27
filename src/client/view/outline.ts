// A thin white line around whatever E would use right now, just outside its ink line, that fades outward like a faint glow.
// Only what you can really see of it gets one, and it has no filling, so it never looks like the pale shapes of forest/unseen.ts, which mean that something hidden stops you.
import * as THREE from 'three';
import { linesOf } from './fused';
import { INK_LINE, INK_VALUES, PERSON, type Batch } from './ink';

/** What to put a line around: a thing by its number, or a figure that isn't one, such as an animal. */
export type Pointed = { thing: number } | { figure: THREE.Object3D };

/** All in points of the screen, outward from the ink line: how wide the clear line is, how strong its white, how far the glow reaches and how strong it begins. */
const LINE = 1.1, STRENGTH = 0.7, REACH = 12, GLOW = 0.46;
/** How much of the white the line and the glow lose at night, when they stand out more. */
const LINE_AT_NIGHT = 0.15, GLOW_AT_NIGHT = 0.35;
/** The glow is drawn as this many rings, each a little wider and fainter than the last: close enough together that none of them shows. */
const RINGS = 14;
/** The milliseconds it takes to come up. */
const COMES_MS = 140;
/** How strong the white is that far out. */
const strengthAt = (out: number) => out <= LINE ? STRENGTH : GLOW * (1 - (out - LINE) / (REACH - LINE)) ** 2;
/** Drawn this much closer to you than it is, in tiles, so that the grass at its foot doesn't swallow the line. */
const NEARER = 0.12;
/** Marks what the thing itself covers in the picture. */
const COVERED = 64;

// Outward as the picture shows it, so that it is as wide on every side and never sinks into the ground.
const VERTEX = /* glsl */`precision highp float; in vec3 aOut; uniform float uLine, uWide;
void main() { vec2 n = (mat3(viewMatrix)*(mat3(modelMatrix)*aOut)).xy; vec4 v = viewMatrix*(modelMatrix*vec4(position, 1.)); v.xy += n/max(length(n), 1e-4)*uLine*uWide*step(.1, dot(aOut, aOut));
  gl_Position = projectionMatrix*v; gl_Position.z += projectionMatrix[2][2]*${NEARER.toFixed(2)}; }`;
/** wide: in points, together with the ink line. */
const paint = (wide: number, show: { value: number }, strength: number, atNight: number, extra: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: 'precision highp float; uniform float uShow, uStrength, uAtNight, uDark; out vec4 o; void main() { o = vec4(1., 1., 1., uShow*uStrength*(1. - uAtNight*uDark)); }',
  uniforms: { ...INK_VALUES, uWide: { value: wide / INK_LINE }, uShow: show, uStrength: { value: strength }, uAtNight: { value: atNight } },
  side: THREE.DoubleSide, transparent: true, depthWrite: false, stencilWrite: true, stencilWriteMask: COVERED, ...extra });

/** What a part has until it follows something. With normals, as things have them, because without them it would be another shader. */
const ANY = new THREE.PlaneGeometry(1, 1);

export class Outline {
  readonly group = new THREE.Group();
  /** How tall the thing is, once it was drawn. */
  top: number | null = null;
  private wanted: Pointed | null = null;
  private used = 0;
  private readonly show = { value: 0 };
  /** First what the thing covers itself, then the rings from the inside out. Each point of the picture is painted by the first ring that reaches it, which turns its mark over. */
  private readonly paints = [
    paint(INK_LINE, this.show, 0, 0, { colorWrite: false, depthTest: false, stencilRef: COVERED, stencilZPass: THREE.ReplaceStencilOp }),
    ...Array.from({ length: RINGS + 1 }, (_, i) => {
      const step = (REACH - LINE) / RINGS, out = LINE + step * i;
      return paint(INK_LINE + out, this.show, strengthAt(i ? out - step / 2 : out), i ? GLOW_AT_NIGHT : LINE_AT_NIGHT, { stencilRef: 0, stencilFuncMask: COVERED | PERSON, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.InvertStencilOp });
    }),
  ];
  private readonly parts: THREE.Mesh[][] = [];

  constructor() { this.part(0); }

  point(to: Pointed | null) {
    const { wanted } = this, same = to && wanted && ('thing' in to ? 'thing' in wanted && to.thing === wanted.thing : 'figure' in wanted && to.figure === wanted.figure);
    this.wanted = to; this.hushed = false;
    if (!same) { this.top = null; this.show.value = 0; }
  }

  /** Draws no line around this one, because it has another already. Call it after `point`. */
  hush(shape: Pointed) { const { wanted } = this; this.hushed = wanted !== null && ('thing' in shape ? 'thing' in wanted && wanted.thing === shape.thing : 'figure' in wanted && wanted.figure === shape.figure); }
  private hushed = false;

  /** Call before each picture, then `see` for every batch in it. */
  begin(elapsedMs: number) {
    this.show.value = Math.min(1, this.show.value + elapsedMs / COMES_MS);
    this.used = 0;
    for (const part of this.parts) for (const mesh of part) mesh.visible = false;
    if (!this.wanted || !('figure' in this.wanted)) return;
    // Every part of a figure is drawn a few times. The one that draws its ink line is the one to follow.
    linesOf(this.wanted.figure, (shape, place) => this.add(shape, place));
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

  private part(i: number): THREE.Mesh[] {
    return this.parts[i] ??= this.paints.map((paint, k) => {
      const mesh = new THREE.Mesh(ANY, paint);
      mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = mesh.visible = false;
      mesh.renderOrder = 4 + k / 100; // after everything solid, and each ring around all parts before the next one
      this.group.add(mesh);
      return mesh;
    });
  }
  private add(shape: THREE.BufferGeometry, place: THREE.Matrix4) {
    for (const mesh of this.part(this.used++)) { mesh.geometry = shape; mesh.matrixWorld.copy(place); mesh.visible = !this.hushed; }
  }
}
const TALL = new THREE.Vector3();
