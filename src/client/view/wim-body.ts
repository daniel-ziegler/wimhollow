// Wim in both of its forms and on the way between them: a small spark, which wisps wind around until it is the large Wim, and back.
// view/features/revive.ts uses it for bringing people back, and view/features/companion.ts for the Wim that goes along with you.
import * as THREE from 'three';
import { between as smooth } from '../../rules/numbers';
import { INK_VALUES, ON_GROUND } from './ink';
import { BLUE, BODY, card, FACING, GLOW, LIGHT, own, PAINT, PALE, PIECES, POOL, rgb, setPieces, SIZES, WIM, WINGS, WISPS, type Loose } from './features/wim';
import { RIGHT, UP } from './ruin/picture';
import { LAMPLIGHT, SKY, type Lamp } from './sky';
import { BLOBS, SMALL, SPARK, SparkBody } from './spark';

const { sin, cos, min, max, PI, atan2 } = Math;
/** Seconds it takes for the spark to become the large Wim, and how much faster it turns back. */
export const SWIRL = 2.3, FASTER = 1.35;
const ROUND = 6;
/** Pieces of one kind, such as wisps. */
export interface Stuff { pos: Loose; form: Loose; count: { value: number }; shape: THREE.Vector2; mesh: THREE.Mesh }

export class WimBody {
  readonly group = new THREE.Group();
  readonly lamp: Lamp & { color: [number, number, number] } = { x: 0, y: 1, z: 0, wide: 2, color: [0, 0, 0] };
  private readonly time = { uT: { value: 0 }, uBeat: { value: 0 }, uBend: { value: 0 } };
  private readonly flame = new THREE.Group();
  private readonly whole = { value: new THREE.Vector2(1, 1) };
  private readonly colors = { ...FACING, ...this.time, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uA: rgb(PALE), uB: rgb(BLUE) };
  private readonly round = new THREE.PlaneGeometry(2, 2);
  protected readonly wide = new THREE.PlaneGeometry(4, 4);
  private readonly wings; private readonly body; private readonly swirl;
  private readonly spark; private readonly blob; private readonly long; private readonly blobs = { value: 0 };
  private readonly pool;
  private living = new SparkBody();

  constructor() {
    const { flame, wide } = this, box = new THREE.PlaneGeometry(1.7, 1.6).translate(0, 0.52, 0);
    for (const shape of [box, this.round, wide]) shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
    for (const [x, y, size, strong] of [[0, 0, 0.65, 0.28], [0, 0.16, 0.7, 0.32], [0, 0.38, 0.6, 0.24], [0.24, 0.05, 0.52, 0.24], [-0.24, 0.05, 0.52, 0.24]] as const) {
      const mesh = this.glow(flame, { value: strong }); mesh.position.copy(RIGHT).multiplyScalar(x).addScaledVector(UP, y); mesh.scale.setScalar(size);
    }
    this.wings = this.stuff(WINGS, '.28', 8, flame, box); this.body = this.stuff(BODY, '.32', 9, flame, box);
    this.swirl = this.stuff(WISPS, '.2', 7);
    this.blob = this.list(BLOBS); this.long = this.list(BLOBS);
    this.spark = this.add(this.group, wide, { uniforms: { ...this.colors, uShape: this.whole, uPos: this.list(), uForm: this.list(), uPieces: { value: 0 }, uBlob: this.blob, uLong: this.long, uBlobs: this.blobs }, vertexShader: card('.32'), fragmentShader: SPARK }, 9);
    this.pool = this.onGround();
    this.group.add(flame);
  }

  private add(to: THREE.Group, shape: THREE.BufferGeometry, paint: THREE.ShaderMaterialParameters, order: number) { const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ ...PAINT, ...paint })); mesh.renderOrder = order; to.add(mesh); return mesh; }
  private list(many = PIECES): Loose { return { value: Array.from({ length: many }, () => new THREE.Vector4()) }; }
  protected glow(to: THREE.Group, strong: { value: number }) { return this.add(to, this.round, { uniforms: { ...FACING, uShape: this.whole, uDark: SKY.uDark, uC: rgb(GLOW), uK: strong }, vertexShader: card('.4'), fragmentShader: LIGHT }, 4); }
  protected stuff(look: string, near: string, order: number, to: THREE.Group = this.group, shape: THREE.BufferGeometry = this.wide): Stuff {
    const pos = this.list(), form = this.list(), count = { value: 0 }, uShape = { value: new THREE.Vector2(1, 1) };
    return { pos, form, count, shape: uShape.value, mesh: this.add(to, shape, { uniforms: { ...this.colors, uShape, uPos: pos, uForm: form, uPieces: count }, vertexShader: card(near), fragmentShader: look }, order) };
  }
  protected onGround() {
    const mesh = this.add(this.group, this.round, { uniforms: { uC: rgb(GLOW), uDark: SKY.uDark }, vertexShader: 'out vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }', fragmentShader: POOL, ...ON_GROUND }, 3);
    mesh.rotation.x = -PI / 2; return mesh;
  }

  /** It starts somewhere new, so nothing trails behind it from where it was. */
  begin() { this.living = new SparkBody(); }

  /** at: its middle. a: how far it has changed, in seconds from 0, the spark, to SWIRL, the large Wim. clear: how much of it is there. loose: how many of its own pieces drift off the large one. size: how much larger than usual the spark is. */
  show(at: THREE.Vector3, a: number, time: number, clear: number, loose = 1, size = 1) {
    const t = time % ROUND, hide = smooth(0.05, 0.4, a), show = smooth(1.05, 1.9, a), large = a > 0.7, open = smooth(1.4, 2.2, a), lit = max(1 - hide, show, 0.5) * clear;
    this.time.uT.value = t / ROUND; this.time.uBeat.value = t * 2 * PI / ROUND * 5; this.time.uBend.value = 0.04 * sin(t * 2 * PI / ROUND);
    this.flame.position.copy(at); this.flame.scale.setScalar(max(0.001, large ? WIM.size * (show + 0.1 * sin(PI * smooth(1.5, 2.3, a))) : SMALL * size * (1 - hide) * clear));
    this.body.mesh.visible = large; this.wings.mesh.visible = large && open > 0.01; this.wings.shape.set(open, 0.35 + 0.65 * open);
    // Its own pieces wait until its light has gone into them, or there would be too many at once.
    const drift = smooth(SWIRL - 0.5, SWIRL, a) * loose;
    this.wings.count.value = setPieces(t, 6, 3, true, this.wings.pos, this.wings.form, drift); this.body.count.value = setPieces(t, 15, 4.2, false, this.body.pos, this.body.form, drift);
    this.spark.visible = !large && clear > 0.02;
    if (this.spark.visible) { this.spark.position.copy(at); this.spark.scale.setScalar(max(0.001, SMALL * size * (1 - hide))); this.blobs.value = this.living.move(at, time, clear, this.blob.value, this.long.value); }
    this.pool.position.set(at.x, 0.03, at.z); this.pool.scale.setScalar(0.01 + (large ? 1.3 : 0.55 * size) * lit);
    // Wisps that wind around the spark and draw together into the large Wim.
    this.pieces(this.swirl, 13, i => (a > 0 && a < 2.05 ? (a - 0.06 - i * 0.045) / (1.35 + 0.3 * own(i, 5)) : 0), (i, k) => {
      const th = i * 2.399 + k * 5.2, r = 0.78 * sin(PI * k ** 0.75) ** 0.8 * (0.45 + 0.75 * own(i, 8));
      return { x: r * cos(th), y: r * sin(th) * 0.62 + 0.42 * k * smooth(0, 1, k) };
    }, (i, k) => ({ size: smooth(0, 0.2, k) * (1 - 0.4 * smooth(0.8, 1, k)) * (0.6 + 0.6 * SIZES[i]!), clear: smooth(0, 0.1, k) * (1 - smooth(0.9, 1, k)), long: 0.16, thick: 0.066 }), time);
    this.swirl.mesh.position.copy(at); this.swirl.mesh.scale.setScalar(SMALL);
    const { lamp } = this; lamp.x = at.x; lamp.y = at.y; lamp.z = at.z; lamp.wide = large ? 2.6 : 1.5 * size; LAMPLIGHT.blue.forEach((c, i) => { lamp.color[i] = c * (large ? 1 : 0.75) * lit; });
  }

  /** Sets the pieces of one kind that are on their way now. far: how much of its way each has behind it, from 0 to 1. */
  protected pieces({ pos, form, count, mesh }: Stuff, many: number, far: (i: number) => number, path: (i: number, k: number) => { x: number; y: number }, look: (i: number, k: number) => { size: number; clear: number; long: number; thick: number }, time: number) {
    let n = 0;
    for (let i = 0; i < many && n < PIECES; i++) {
      const k = far(i); if (k <= 0 || k >= 1) continue;
      const at = path(i, k), next = path(i, min(1, k + 0.02)), { size, clear, long, thick } = look(i, k);
      pos.value[n]!.set(at.x, at.y, atan2(next.x - at.x, next.y - at.y) + PI, clear); form.value[n++]!.set(long * size + 0.004, thick * size, sin(time * 2.6 + i * 2.7) * 0.045 * size, i + 80);
    }
    count.value = n; mesh.visible = n > 0;
  }
}
