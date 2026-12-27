// Draws how Wim brings someone back beside the waterfall: its spark swirls up into the large Wim, its light runs down into them, and they float up in it and stand.
// It also lets whoever loses their last heart sink down softly. When each part comes is in rules/features/revive.ts.
import * as THREE from 'three';
import { REVIVE } from '../../../rules/features/revive';
import { between as smooth } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game, Person } from '../../game';
import { revivedFor } from '../../revive';
import { INK_VALUES, ON_GROUND } from '../ink';
import { RIGHT, UP } from '../ruin/picture';
import { LAMPLIGHT, SKY, type Lamp } from '../sky';
import { BLOBS, SMALL, SPARK, SparkBody } from '../spark';
import type { FeatureView, Scene } from './scene';
import { BLUE, BODY, card, FACING, GLOW, LIGHT, own, PAINT, PALE, PIECES, POOL, rgb, setPieces, SIZES, WIM, WINGS, WISPS, type Loose } from './wim';

const { sin, cos, min, max, PI, atan2 } = Math;
/** Where Wim is while it brings someone back, for what it says. */
export const WIM_AT = new Map<number, { x: number; y: number; z: number }>();
/** They lie with their head to the left on the screen. */
const YAW = atan2(RIGHT.x, RIGHT.z), wrap = (a: number) => atan2(sin(a), cos(a));
/** The way they turn to look at Wim. */
const TO_WIM = -PI * 0.72;
const bump = (t: number, at: number, wide: number) => Math.exp(-(((t - at) / wide) ** 2));
/** Seconds it takes for the spark to become the large Wim, and how much faster it turns back. */
const SWIRL = 2.3, FASTER = 1.35;
const ROUND = 6;

class Light {
  readonly group = new THREE.Group();
  readonly lamp: Lamp & { color: [number, number, number] } = { x: 0, y: 1, z: 0, wide: 2, color: [0, 0, 0] };
  private readonly time = { uT: { value: 0 }, uBeat: { value: 0 }, uBend: { value: 0 } };
  private readonly flame = new THREE.Group();
  private readonly wings; private readonly body; private readonly swirl; private readonly flow; private readonly rise;
  private readonly spark; private readonly blob; private readonly long; private readonly blobs = { value: 0 };
  private readonly pool; private readonly aura; private readonly shine = { value: 0 }; private readonly under;
  private living = new SparkBody();

  constructor() {
    const whole = { value: new THREE.Vector2(1, 1) }, box = new THREE.PlaneGeometry(1.7, 1.6).translate(0, 0.52, 0), round = new THREE.PlaneGeometry(2, 2), wide = new THREE.PlaneGeometry(4, 4);
    for (const shape of [box, round, wide]) shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
    const add = (to: THREE.Group, shape: THREE.BufferGeometry, paint: THREE.ShaderMaterialParameters, order: number) => { const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ ...PAINT, ...paint })); mesh.renderOrder = order; to.add(mesh); return mesh; };
    const list = (many = PIECES): Loose => ({ value: Array.from({ length: many }, () => new THREE.Vector4()) });
    const colors = { ...FACING, ...this.time, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uA: rgb(PALE), uB: rgb(BLUE) };
    const glow = (to: THREE.Group, strong: { value: number }) => add(to, round, { uniforms: { ...FACING, uShape: whole, uDark: SKY.uDark, uC: rgb(GLOW), uK: strong }, vertexShader: card('.4'), fragmentShader: LIGHT }, 4);
    const stuff = (look: string, near: string, order: number, to: THREE.Group, shape: THREE.BufferGeometry) => {
      const pos = list(), form = list(), count = { value: 0 }, uShape = { value: new THREE.Vector2(1, 1) };
      return { pos, form, count, shape: uShape.value, mesh: add(to, shape, { uniforms: { ...colors, uShape, uPos: pos, uForm: form, uPieces: count }, vertexShader: card(near), fragmentShader: look }, order) };
    };
    const onGround = () => {
      const mesh = add(this.group, round, { uniforms: { uC: rgb(GLOW), uDark: SKY.uDark }, vertexShader: 'out vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }', fragmentShader: POOL, ...ON_GROUND }, 3);
      mesh.rotation.x = -PI / 2; return mesh;
    };
    for (const [x, y, size, strong] of [[0, 0, 0.65, 0.28], [0, 0.16, 0.7, 0.32], [0, 0.38, 0.6, 0.24], [0.24, 0.05, 0.52, 0.24], [-0.24, 0.05, 0.52, 0.24]] as const) {
      const mesh = glow(this.flame, { value: strong }); mesh.position.copy(RIGHT).multiplyScalar(x).addScaledVector(UP, y); mesh.scale.setScalar(size);
    }
    this.wings = stuff(WINGS, '.28', 8, this.flame, box); this.body = stuff(BODY, '.32', 9, this.flame, box);
    this.swirl = stuff(WISPS, '.2', 7, this.group, wide); this.flow = stuff(WISPS, '.6', 11, this.group, wide); this.rise = stuff(WISPS, '-.35', 6, this.group, wide);
    this.blob = list(BLOBS); this.long = list(BLOBS);
    this.spark = add(this.group, wide, { uniforms: { ...colors, uShape: whole, uPos: list(), uForm: list(), uPieces: { value: 0 }, uBlob: this.blob, uLong: this.long, uBlobs: this.blobs }, vertexShader: card('.32'), fragmentShader: SPARK }, 9);
    this.pool = onGround(); this.under = onGround(); this.aura = glow(this.group, this.shine);
    this.group.add(this.flame);
  }
  begin() { this.living = new SparkBody(); }

  /** s: seconds since they lay down. lift: how high they float. */
  frame({ x, z }: { x: number; z: number }, s: number, now: number, lift: number) {
    const V = REVIVE, time = now / 1000, t = time % ROUND, up = smooth(V.rise, V.rise + 1.5, s), leaves = smooth(V.back + SWIRL / FASTER, V.gone, s);
    this.time.uT.value = t / ROUND; this.time.uBeat.value = t * 2 * PI / ROUND * 5; this.time.uBend.value = 0.04 * sin(t * 2 * PI / ROUND);
    // Over them while they lie there, and then beside them. In the end the spark rises and is gone.
    const at = new THREE.Vector3(x, 1.6 - 0.55 * up + 0.07 * sin(time * 2.3) + 0.025 * sin(time * 5.1 + 1) + 1.5 * leaves, z).addScaledVector(RIGHT, -0.72 - 0.55 * up + 0.5 * leaves * sin(leaves * 4));
    // How far it has changed, in seconds. It goes backwards at the end.
    const a = s < V.back ? min(SWIRL, max(0, s - V.change)) : max(0, SWIRL - (s - V.back) * FASTER), hide = smooth(0.05, 0.4, a), show = smooth(1.05, 1.9, a), large = a > 0.7, open = smooth(1.4, 2.2, a), clear = 1 - leaves, lit = max(1 - hide, show, 0.5) * clear;
    this.flame.position.copy(at); this.flame.scale.setScalar(max(0.001, large ? WIM.size * (show + 0.1 * sin(PI * smooth(1.5, 2.3, a))) : SMALL * (1 - hide) * clear));
    this.body.mesh.visible = large; this.wings.mesh.visible = large && open > 0.01; this.wings.shape.set(open, 0.35 + 0.65 * open);
    // Its own pieces wait until its light has gone into them, or there would be too many at once.
    const loose = smooth(SWIRL - 0.5, SWIRL, a) * smooth(V.land - 0.3, V.land + 1, s);
    this.wings.count.value = setPieces(t, 6, 3, true, this.wings.pos, this.wings.form, loose); this.body.count.value = setPieces(t, 15, 4.2, false, this.body.pos, this.body.form, loose);
    this.spark.visible = !large && clear > 0.02;
    if (this.spark.visible) { this.spark.position.copy(at); this.spark.scale.setScalar(max(0.001, SMALL * (1 - hide))); this.blobs.value = this.living.move(at, time, clear, this.blob.value, this.long.value); }
    this.pool.position.set(at.x, 0.03, at.z); this.pool.scale.setScalar(0.01 + (large ? 1.3 : 0.55) * lit);

    // Wisps that wind around the spark and draw together into the large Wim.
    this.pieces(this.swirl, 13, i => (a > 0 && a < 2.05 ? (a - 0.06 - i * 0.045) / (1.35 + 0.3 * own(i, 5)) : 0), (i, k) => {
      const th = i * 2.399 + k * 5.2, r = 0.78 * sin(PI * k ** 0.75) ** 0.8 * (0.45 + 0.75 * own(i, 8));
      return { x: r * cos(th), y: r * sin(th) * 0.62 + 0.42 * k * smooth(0, 1, k) };
    }, (i, k) => ({ size: smooth(0, 0.2, k) * (1 - 0.4 * smooth(0.8, 1, k)) * (0.6 + 0.6 * SIZES[i]!), clear: smooth(0, 0.1, k) * (1 - smooth(0.9, 1, k)), long: 0.16, thick: 0.066 }), time);
    this.swirl.mesh.position.copy(at); this.swirl.mesh.scale.setScalar(SMALL);

    // The middle of whoever lies there, and then stands.
    const stands = smooth(V.rise, V.land, s), heart = new THREE.Vector3(x, 0.28 + 0.3 * stands + lift, z).addScaledVector(RIGHT, -0.62 * (1 - stands)), shines = smooth(V.flow + 0.3, V.flow + 1.1, s) * (1 - smooth(V.land - 0.1, V.land + 1.1, s));
    this.aura.visible = this.under.visible = shines > 0.01;
    this.aura.position.copy(heart); this.aura.scale.setScalar(1.15 + 0.06 * sin(time * 3)); this.shine.value = 0.62 * shines;
    this.under.position.set(heart.x, 0.03, heart.z); this.under.scale.setScalar(0.01 + 1.7 * shines);
    // Its light runs down into them, bending to one side and the other.
    const way = heart.clone().sub(at), across = way.dot(RIGHT), down = way.dot(UP);
    this.pieces(this.flow, 26, i => (s - V.flow - i * 0.075) / 1.05, (i, k) => {
      const e = k * k * (3 - 2 * k);
      return { x: across * e + (own(i, 3) - 0.5) * 0.95 * sin(PI * k) + (own(i, 6) - 0.5) * 0.5 * e, y: down * k ** 1.25 + 0.12 * sin(PI * k) };
    }, (i, k) => ({ size: (0.7 + 0.5 * SIZES[i % SIZES.length]!) * smooth(0, 0.2, k) * (1 - 0.55 * smooth(0.75, 1, k)), clear: smooth(0, 0.12, k) * (1 - smooth(0.68, 0.95, k)), long: 0.1, thick: 0.062 }), time);
    this.flow.mesh.position.copy(at);
    // As they come up, wisps wind around them and drift off.
    this.pieces(this.rise, 24, i => (s - V.rise + 0.3 - i * 0.11) / 1.5, (i, k) => {
      const th = i * 2.4 + k * 4.2, r = 0.5 + 0.16 * own(i, 2);
      return { x: r * cos(th), y: r * 0.38 * sin(th) - 0.3 + 1.05 * k };
    }, (i, k) => ({ size: (0.55 + 0.45 * SIZES[(i + 4) % SIZES.length]!) * smooth(0, 0.2, k) * (1 - 0.6 * smooth(0.6, 1, k)), clear: smooth(0, 0.15, k) * (1 - smooth(0.7, 1, k)), long: 0.09, thick: 0.05 }), time);
    this.rise.mesh.position.copy(heart);

    const { lamp } = this; lamp.x = at.x; lamp.y = at.y; lamp.z = at.z; lamp.wide = large ? 2.6 : 1.5; LAMPLIGHT.blue.forEach((c, i) => { lamp.color[i] = c * (large ? 1 : 0.75) * lit; });
    return at;
  }

  /** Sets the pieces of one kind that are on their way now. far: how much of its way each has behind it, from 0 to 1. */
  private pieces({ pos, form, count, mesh }: { pos: Loose; form: Loose; count: { value: number }; mesh: THREE.Mesh }, many: number, far: (i: number) => number, path: (i: number, k: number) => { x: number; y: number }, look: (i: number, k: number) => { size: number; clear: number; long: number; thick: number }, time: number) {
    let n = 0;
    for (let i = 0; i < many && n < PIECES; i++) {
      const k = far(i); if (k <= 0 || k >= 1) continue;
      const at = path(i, k), next = path(i, min(1, k + 0.02)), { size, clear, long, thick } = look(i, k);
      pos.value[n]!.set(at.x, at.y, atan2(next.x - at.x, next.y - at.y) + PI, clear); form.value[n++]!.set(long * size + 0.004, thick * size, sin(time * 2.6 + i * 2.7) * 0.045 * size, i + 80);
    }
    count.value = n; mesh.visible = n > 0;
  }
}

/** They sink back softly instead of dropping. ms: since their last heart. */
function sinks(person: Person, ms: number) {
  const t = ms / 1000, sag = smooth(0, 0.75, t), fall = smooth(0.3, 1.45, t);
  person.pose = { turn: person.pose?.turn ?? person.shown.facing, asleep: t > 0.75, lie: fall, lean: -0.35 * bump(t, 0.1, 0.13), drop: 5 * sag * (1 - 0.8 * fall), bend: 0.28 * sag * (1 - fall), lift: 0.2 * fall };
}
/** They lie there, float up in the light, stand and look at Wim. */
function rises(person: Person, s: number) {
  const V = REVIVE, up = smooth(V.rise + 0.25, V.rise + 1.4, s), lies = 1 - up, floats = smooth(V.rise, V.rise + 0.95, s) * (1 - smooth(V.rise + 1.15, V.land, s)), lands = bump(s, V.land + 0.08, 0.12), over = smooth(V.back - 0.4, V.back + 0.3, s);
  const nods = bump(s, V.says + 2.8, 0.2) + bump(s, V.says + 3.35, 0.2), arm = { up: 0.4 * floats, out: 0 }, turn = YAW + TO_WIM * smooth(V.land - 0.35, V.land + 0.45, s);
  person.pose = {
    turn: turn + wrap(person.shown.facing - turn) * over, asleep: s < V.rise + 1.35, lie: lies, lean: 0.12 * lands + 0.16 * nods + 0.02 * sin(s * 2) * lies, drop: lies + 2.2 * lands,
    bend: -0.22 * smooth(V.rise, V.rise + 0.7, s) * (1 - smooth(V.rise + 1, V.land, s)), arms: [arm, arm], lift: 0.55 * floats + 0.2 * lies, glow: 0.36 * smooth(V.flow + 0.4, V.flow + 1.2, s) * (1 - smooth(V.land - 0.5, V.land + 0.5, s)),
  };
}

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), spare: Light[] = [new Light()], lights = new Map<number, { light: Light; at: { x: number; z: number } }>(), lamps: Lamp[] = [];
  group.add(spare[0]!.group); spare[0]!.group.visible = false;
  const done = (id: number) => { const { light } = lights.get(id)!; light.group.visible = false; spare.push(light); lights.delete(id); WIM_AT.delete(id); };
  return {
    group, early: true, lamps,
    welcome() { for (const id of [...lights.keys()]) done(id); },
    frame(now) {
      lamps.length = 0;
      for (const id of [...lights.keys()]) if (!game.people.has(id) || fight.down.has(id) || revivedFor(fight, id, now) > REVIVE.gone) done(id);
      for (const [id, person] of game.people) {
        if (fight.down.has(id)) { sinks(person, now - (fight.fell.get(id) ?? -Infinity)); person.drawn = 0; continue; }
        const s = revivedFor(fight, id, now);
        if (s > REVIVE.gone) continue;
        let own = lights.get(id);
        if (!own) { const light = spare.pop() ?? new Light(); light.begin(); light.group.visible = true; group.add(light.group); lights.set(id, own = { light, at: { x: 0, z: 0 } }); }
        // Wim stays where they lay, also when they walk away.
        if (s < REVIVE.land) { own.at.x = person.shown.x; own.at.z = person.shown.z; person.drawn = 0; }
        if (s < REVIVE.land || (s < REVIVE.back + 0.3 && !person.walking && !fight.busy(id, now))) rises(person, s);
        WIM_AT.set(id, own.light.frame(own.at, s, now, s < REVIVE.land ? person.pose?.lift ?? 0 : 0));
        lamps.push(own.light.lamp);
      }
    },
  };
}

export const revive = { live } satisfies FeatureView;
