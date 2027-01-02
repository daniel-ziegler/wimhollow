// Wim, the small spark, with its glow and the light under it. Becca wants it to be this small one everywhere.
// view/features/revive.ts uses it for bringing people back, and view/features/companion.ts for the Wim that goes along with you.
import * as THREE from 'three';
import { known } from './settle';
import { BEHIND, INK_VALUES, ON_GROUND } from './ink';
import { BLUE, card, cardPart, FACING, GLOW, LIGHT, Only, PAINT, PALE, PIECES, POOL, rgb, type Loose } from './features/wim';
import { RIGHT, UP } from './ruin/picture';
import { LAMPLIGHT, SKY, type Lamp } from './sky';
import { AROUND, BLOBS, SMALL, SPARK, SparkBody } from './spark';

const { sin, min, max, PI, atan2 } = Math;
const ROUND = 6;
/** Pieces of one kind, such as wisps. */
export interface Stuff { pos: Loose; form: Loose; count: { value: number }; shape: THREE.Vector2; only: Only; mesh: THREE.Mesh }

export class WimBody {
  readonly group = known(new THREE.Group(), 'Wim');
  readonly lamp: Lamp & { color: [number, number, number] } = { x: 0, y: 1, z: 0, wide: 2, color: [0, 0, 0] };
  private readonly time = { uT: { value: 0 }, uBeat: { value: 0 }, uBend: { value: 0 } };
  private readonly flame = new THREE.Group();
  private readonly whole = { value: new THREE.Vector2(1, 1) };
  private readonly colors = { ...FACING, ...this.time, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uA: rgb(PALE), uB: rgb(BLUE) };
  private readonly round = new THREE.PlaneGeometry(2, 2);
  protected readonly wide = new THREE.PlaneGeometry(4, 4);
  private readonly spark; private readonly blob; private readonly long; private readonly blobs = { value: 0 };
  private readonly only = new Only();
  private readonly pool;
  private living = new SparkBody();

  constructor() {
    const { flame, wide } = this;
    for (const shape of [this.round, wide]) shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
    for (const [x, y, size, strong] of [[0, 0, 0.65, 0.28], [0, 0.16, 0.7, 0.32], [0, 0.38, 0.6, 0.24], [0.24, 0.05, 0.52, 0.24], [-0.24, 0.05, 0.52, 0.24]] as const) {
      const mesh = this.glow(flame, { value: strong }); mesh.position.copy(RIGHT).multiplyScalar(x).addScaledVector(UP, y); mesh.scale.setScalar(size);
    }
    this.blob = this.list(BLOBS); this.long = this.list(BLOBS);
    const paint = { uniforms: { ...this.colors, uShape: this.whole, uPos: this.list(), uForm: this.list(), uPieces: { value: 0 }, uBlob: this.blob, uLong: this.long, uBlobs: this.blobs, uOnly: this.only }, vertexShader: cardPart('.32'), fragmentShader: SPARK };
    this.spark = this.add(this.group, wide, paint, 9);
    // It shows through whatever is in front of it and doesn't open, such as a ruin or a wall, but not through people and creatures.
    this.spark.add(this.add(this.group, wide, { ...paint, defines: { FAINT: '' }, ...BEHIND }, 9));
    this.pool = this.onGround();
    this.group.add(flame);
  }

  private add(to: THREE.Group, shape: THREE.BufferGeometry, paint: THREE.ShaderMaterialParameters, order: number) { const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ ...PAINT, ...paint })); mesh.renderOrder = order; to.add(mesh); return mesh; }
  private list(many = PIECES): Loose { return { value: Array.from({ length: many }, () => new THREE.Vector4()) }; }
  protected glow(to: THREE.Group, strong: { value: number }) { return this.add(to, this.round, { uniforms: { ...FACING, uShape: this.whole, uDark: SKY.uDark, uC: rgb(GLOW), uK: strong }, vertexShader: card('.4'), fragmentShader: LIGHT }, 4); }
  protected stuff(look: string, near: string, order: number): Stuff {
    const pos = this.list(), form = this.list(), count = { value: 0 }, only = new Only(), uShape = { value: new THREE.Vector2(1, 1) };
    return { pos, form, count, shape: uShape.value, only, mesh: this.add(this.group, this.wide, { uniforms: { ...this.colors, uShape, uPos: pos, uForm: form, uPieces: count, uOnly: only }, vertexShader: cardPart(near), fragmentShader: look }, order) };
  }
  protected onGround() {
    const mesh = this.add(this.group, this.round, { uniforms: { uC: rgb(GLOW), uDark: SKY.uDark }, vertexShader: 'out vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }', fragmentShader: POOL, ...ON_GROUND }, 3);
    mesh.rotation.x = -PI / 2; return mesh;
  }

  /** It starts somewhere new, so nothing trails behind it from where it was. */
  begin() { this.living = new SparkBody(); }

  /** at: its middle. clear: how much of it is there. size: how much larger than usual it is. */
  show(at: THREE.Vector3, time: number, clear: number, size = 1) {
    const t = time % ROUND;
    this.time.uT.value = t / ROUND; this.time.uBeat.value = t * 2 * PI / ROUND * 5; this.time.uBend.value = 0.04 * sin(t * 2 * PI / ROUND);
    this.flame.position.copy(at); this.flame.scale.setScalar(max(0.001, SMALL * size * clear));
    this.spark.visible = clear > 0.02;
    if (this.spark.visible) { this.spark.position.copy(at); this.spark.scale.setScalar(max(0.001, SMALL * size)); 
      const n = this.blobs.value = this.living.move(at, time, clear, this.blob.value, this.long.value); this.only.none();
      for (let i = 0; i < n; i++) { const b = this.blob.value[i]!, l = this.long.value[i]!; this.only.add(b.x, b.y, Math.hypot(l.x, l.y) + b.z + AROUND); }
    }
    this.pool.position.set(at.x, 0.03, at.z); this.pool.scale.setScalar(0.01 + 0.55 * size * clear);
    const { lamp } = this; lamp.x = at.x; lamp.y = at.y; lamp.z = at.z; lamp.wide = 1.5 * size; LAMPLIGHT.blue.forEach((c, i) => { lamp.color[i] = c * 0.75 * clear; });
  }

  /** Sets the pieces of one kind that are on their way now. far: how much of its way each has behind it, from 0 to 1. */
  protected pieces({ pos, form, count, only, mesh }: Stuff, many: number, far: (i: number) => number, path: (i: number, k: number) => { x: number; y: number }, look: (i: number, k: number) => { size: number; clear: number; long: number; thick: number }, time: number) {
    let n = 0; only.none();
    for (let i = 0; i < many && n < PIECES; i++) {
      const k = far(i); if (k <= 0 || k >= 1) continue;
      const at = path(i, k), next = path(i, min(1, k + 0.02)), { size, clear, long, thick } = look(i, k);
      const f = form.value[n]!; f.set(long * size + 0.004, thick * size, sin(time * 2.6 + i * 2.7) * 0.045 * size, i + 80);
      pos.value[n++]!.set(at.x, at.y, atan2(next.x - at.x, next.y - at.y) + PI, clear);
      // As far as `loose` looks.
      only.add(at.x, at.y, f.x + f.y * 1.5 + Math.abs(f.z) + 0.09);
    }
    count.value = n; mesh.visible = n > 0;
  }
}
