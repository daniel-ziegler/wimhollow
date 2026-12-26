import * as THREE from 'three';
import { ducking } from '../../rules/hollow';
import type { ItemId } from '../../rules/items';
import type { Blade, Person, Pose } from '../game';
import { inkFill, inkFlash, inkGhost, inkGlow, inkLine, marks, PERSON, shadow, SOLID } from './ink';
import { gripOf, ITEM_SHAPES, sheath } from './items';
import { COLORS, INK } from './palette';
import { bare, join, part, put } from './shapes';

const PARTS = ['left', 'right', 'body', 'tail', 'armL', 'armR', 'head'] as const;
type Part = (typeof PARTS)[number];
/** Where each part is joined on, before the figure is shrunk to size. Things turn around this point. */
const JOINTS: Record<Part, [number, number, number]> = { left: [-3.2, 0, 0], right: [3.2, 0, 0], body: [0, 0, 0], tail: [2.4, 25.5, -4.6], armL: [-7, 21, 1.5], armR: [7, 21, 1.5], head: [0, 34, 0] };
const REST = { up: 0, out: 0 };
/** Where an arm that holds something is joined on: a little further forward, so that it can reach across the chest. */
const SHOULDER = [-6.2, 21, 2] as const;
const SIZE = 0.03; // makes the explorer 1.26 tall
const DEEP = 0.24; // how far the water comes up at its deepest

interface Figure { group: THREE.Group; up: THREE.Group; parts: Record<Part, THREE.Group>; label: HTMLElement; stride: number; sway: number; /** Where they were, and which way they go, smoothed. */ was: { x: number; z: number }; way: { x: number; z: number }; /** How far they duck, from 0 to 1. */ duck: number; held: Held | null; carried: Carried | null; flash: THREE.ShaderMaterial; flashes: THREE.Mesh[]; lids: THREE.Mesh }
/** A weapon with its sheath. The two shining copies show only while it charges. */
interface Held { item: ItemId; joint: THREE.Group; back: THREE.Group; shine: THREE.Group; paints: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial] }

/** Anything else from the item bar, in the other fist. turn: how it lies in the hand. */
interface Carried { item: ItemId; joint: THREE.Group; turn: THREE.Quaternion }

const ball = (r: number, a = 18, b = 14) => new THREE.SphereGeometry(r, a, b);
const lathe = (points: [number, number][]) => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), 40);
const mixed = (a: number, b: number, share: number) => new THREE.Color(a).lerp(new THREE.Color(b), share).getHex();

/** A sword in hand between two cuts: the arm hangs beside the hip, and the point is up and leans a little outward. `roll` turns its flat side to the body, so that neither edge points there. */
export const CARRY: Blade = { yaw: -0.95, elev: -1.05, wrist: 2.25, roll: -0.2, far: 1, loose: 1 };
/** Where a sword is worn: across the back, with its grip over the shoulder of the sword arm. */
const WORN = { at: new THREE.Vector3(-9.5, 30.5, -7), turn: new THREE.Quaternion() };
{
  const down = new THREE.Vector3(0.56, -0.79, -0.24).normalize(), behind = new THREE.Vector3(0, 0, -1), side = new THREE.Vector3().crossVectors(down, behind).normalize();
  WORN.turn.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, down, new THREE.Vector3().crossVectors(side, down)));
}
/** White light over a blade. push: how far it stands out from it, in the figure's own units. */
function shining(push: number, side: THREE.Side): THREE.MeshBasicMaterial {
  const paint = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side });
  paint.onBeforeCompile = shader => { shader.vertexShader = `attribute vec3 aOut;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += aOut*${push.toFixed(2)};`); };
  paint.customProgramCacheKey = () => `shine ${push}`;
  return paint;
}
/** How far up an item it is held, in tiles, and how long a sword is from there. */
const GRIP = 0.16; export const BLADE = 1.1;
const AHEAD = new THREE.Vector3(0, 0, 1), SIDEWAYS = new THREE.Vector3(1, 0, 0), UPRIGHT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
const angles = new THREE.Euler(), aim = new THREE.Quaternion(), fold = new THREE.Quaternion(), rest = new THREE.Quaternion(), away = new THREE.Vector3();
/** The arm that holds something, inside a body turned by `body`. The arm always starts at the shoulder. The held thing stands along its own y. */
function reach({ yaw, elev, wrist, roll, far }: Blade, body: THREE.Quaternion, arm: THREE.Object3D, thing: THREE.Object3D) {
  aim.setFromEuler(angles.set(-elev, yaw, 0, 'YXZ')).premultiply(fold.copy(body).invert());
  arm.scale.set(1.08, far, 1.08);
  away.set(-0.4 * 1.08, -8.4 * far, 3.4 * 1.08);
  arm.quaternion.copy(aim).multiply(rest.setFromUnitVectors(fold3.copy(away).normalize(), AHEAD));
  thing.position.copy(away).applyQuaternion(arm.quaternion).add(arm.position);
  thing.quaternion.copy(aim).multiply(fold.setFromEuler(angles.set(-wrist, 0, roll, 'XYZ'))).multiply(UPRIGHT);
}
/** An item as big as the figure is before it is shrunk, held at the middle. */
const fitted = (shape: THREE.BufferGeometry) => shape.translate(0, -GRIP, 0).scale(1 / SIZE, 1 / SIZE, 1 / SIZE);
const fittedItem = (item: ItemId) => { const { solid } = ITEM_SHAPES[item](); return solid ? fitted(solid) : null; };
/** The middle of the free fist, on an arm that hangs down. See `arm` in explorer. */
const FIST = [0.4, -8.4, 3.4] as const;
/** How big an item is in the hand, next to one that lies in the world. */
const IN_HAND = 0.78;
/** An item leans forward in the hand, and the wrist takes up part of what the arm turns. */
const LEAN = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, 0, -0.18)), WRIST = 0.6;
const calmArm = new THREE.Quaternion(), fold3 = new THREE.Vector3(), body = new THREE.Object3D(), arm = new THREE.Object3D(), sword = new THREE.Object3D();
body.add(sword);
/** Where a point on someone's blade is, `along` tiles from the hand, for a pose. For the streak behind it. */
export function onBlade(at: { x: number; z: number }, pose: Pose, along: number, out: THREE.Vector3): THREE.Vector3 {
  const { turn = 0, twist = 0, lean = 0, drop = 0, blade = CARRY } = pose;
  body.position.set(0, -drop, 0); body.rotation.set(lean, twist, 0); arm.position.set(...SHOULDER);
  reach(blade, body.quaternion, arm, sword);
  body.updateMatrixWorld(true);
  out.set(0, along / SIZE, 0).applyMatrix4(sword.matrixWorld).multiplyScalar(SIZE).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
  out.x += at.x; out.z += at.z;
  return out;
}

/** The hooded explorer from the style guide, in the colors of one person. */
function explorer(cloakColor: number): Record<Part, THREE.BufferGeometry> {
  const red = cloakColor, dark = mixed(red, 0x5a2050, 0.28), trim = mixed(red, COLORS.golds[2], 0.42);
  const { h } = new THREE.Color(red).getHSL({ h: 0, s: 0, l: 0 }), cool = h > 0.35 && h < 0.6; // a teal cloak gets a gold scarf
  const [scarf, tail] = cool ? [COLORS.golds[1], COLORS.golds[0]] : [COLORS.teals[2], COLORS.teals[1]];
  const boot = () => join([part(put(ball(1), [0, 1.9, 1.2], [0, 0, 0], [2.9, 2.5, 4]), COLORS.iron), part(new THREE.CylinderGeometry(2, 2.2, 6, 12), COLORS.iron, 0, 5)]);
  const arm = (side: number) => join([part(put(new THREE.CapsuleGeometry(2, 7, 5, 12), [0, -4, 1.6], [-0.4, 0, side * 0.12]), dark), part(put(ball(2), [side * 0.4, -8.4, 3.4]), COLORS.skin)]);

  const cloak = lathe([[9.6, 5], [9.2, 5.6], [7.2, 14], [4.8, 22], [3.4, 27], [0, 28]]), p = cloak.getAttribute('position');
  for (let i = 0; i < p.count; i++) { // folds along the hem
    const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), k = Math.max(0, 1 - (y - 5) / 16);
    p.setXYZ(i, p.getX(i) * (1 + Math.sin(a * 6) * 0.1 * k), y + Math.cos(a * 6) * 0.8 * k, p.getZ(i) * (0.88 + Math.sin(a * 6) * 0.1 * k) - k * 1.2);
  }
  const hem = lathe([[9.5, 5.2], [9.9, 5.4], [9.3, 7.3], [8.9, 7.2]]).scale(1.03, 1, 0.92);
  const hood = ball(1, 32, 24), q = hood.getAttribute('position');
  for (let i = 0; i < q.count; i++) { // drawn out to a point behind, and open in front
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = Math.max(0, -z * 0.8 + y * 0.5) ** 2.6;
    q.setXYZ(i, x * 8.4 * (1 - k * 0.32), (y + k * 0.3) * 8.2, Math.min((z - k * 1.05) * 7.8, 4.6));
  }
  return {
    left: boot(), right: boot(), armL: arm(-1), armR: arm(1), tail: part(put(new THREE.BoxGeometry(4.6, 11, 1.4), [0, -5, 0]), tail),
    body: join([part(cloak, red), part(put(hem, [0, -0.2, -1]), trim), part(put(new THREE.TorusGeometry(4.4, 2, 9, 24), [0, 25.4, 0.4], [Math.PI / 2 - 0.12, 0, 0], [1, 1, 0.95]), scarf)]),
    head: join([
      part(hood, red), part(new THREE.TorusGeometry(6.3, 1.1, 8, 32), trim, 0, -0.6, 4.6), bare(part(put(ball(1, 24, 18), [0, -1, 3.4], [0, 0, 0], [6.1, 6.2, 5.4]), COLORS.skin)),
      ...[-1, 1].flatMap(s => [
        bare(part(put(ball(1), [s * 2.6, -1.4, 8.2], [0, 0, 0], [1.25, 2, 0.8]), INK)), bare(part(put(ball(0.5, 8, 6), [s * 2.6 - 0.4, -0.4, 8.9]), 0xe9fff4)),
        bare(part(put(ball(1), [s * 4, -3.8, 7.2], [0, 0, 0], [1.1, 0.7, 0.5]), COLORS.blush))]),
    ]),
  };
}

/** Closed eyes, for over the open ones. */
const closed = () => join([-1, 1].flatMap(s => [
  bare(part(put(ball(1), [s * 2.6, -1.3, 8.1], [0, 0, 0], [1.6, 2.35, 1.35]), COLORS.skin)),
  bare(part(put(new THREE.TorusGeometry(1.35, 0.3, 6, 12, Math.PI), [s * 2.6, -1.1, 9.3], [Math.PI, 0, 0]), INK)),
]));

/** Hooded explorers with a name above. */
export class PeopleView {
  readonly group = new THREE.Group();
  private readonly figures = new Map<number, Figure>();
  private readonly fill = inkFill(marks(PERSON | SOLID));
  private readonly line = inkLine(marks(PERSON | SOLID));
  /** Drawn only where something else stands in front, so you can see people behind trees. */
  private readonly hidden = inkGhost(COLORS.golds[3], { ...marks(PERSON), stencilFuncMask: PERSON, stencilFunc: THREE.NotEqualStencilFunc });
  private readonly looks = new Map<number, Record<Part, THREE.BufferGeometry>>();
  private readonly items = new Map<ItemId, THREE.BufferGeometry>();
  private readonly glow = inkGlow(marks(PERSON | SOLID));
  private readonly carried = new Map<ItemId, { shape: THREE.BufferGeometry; bright: boolean }[]>();
  private cover: THREE.BufferGeometry | null = null;
  private lids: THREE.BufferGeometry | null = null;
  private readonly at = new THREE.Vector3();
  private time = 0;

  /** The middle of the Hollow, on land with its low arch that people duck under. */
  hollowAt: { readonly x: number; readonly z: number } | undefined;
  /** How deep someone stands in water here, from 0 to 1. */
  wading: (x: number, z: number) => number = () => 0;
  /** How high the ground is that someone stands on. */
  footing: (x: number, z: number) => number = () => 0;

  constructor(private readonly labels: HTMLElement) {}

  /** People are drawn after everything that can hide them, and the see-through version last. */
  private paint(joint: THREE.Group, shape: THREE.BufferGeometry, bright = false) {
    for (const [paint, order] of [[bright ? this.glow : this.fill, 1], [this.line, 1], [shadow, 0], [this.hidden, 2]] as const) {
      const mesh = new THREE.Mesh(shape, paint);
      mesh.renderOrder = order; mesh.castShadow = paint === this.fill;
      joint.add(mesh);
    }
  }
  /** Puts a weapon on someone's back, or takes it away. */
  private hold(figure: Figure, item: ItemId | null) {
    if ((figure.held?.item ?? null) === item) return;
    if (figure.held) { figure.up.remove(figure.held.joint, figure.held.back); for (const paint of figure.held.paints) paint.dispose(); }
    figure.held = null;
    const shape = item && (this.items.get(item) ?? fittedItem(item));
    if (!item || !shape) return;
    this.items.set(item, shape);
    const joint = new THREE.Group(), back = new THREE.Group(), shine = new THREE.Group(), paints: Held['paints'] = [shining(0.12, THREE.FrontSide), shining(1.5, THREE.BackSide)];
    this.cover ??= fitted(sheath());
    this.paint(joint, shape); this.paint(back, this.cover);
    for (const paint of paints) { const mesh = new THREE.Mesh(shape, paint); mesh.renderOrder = 3; shine.add(mesh); }
    shine.visible = false; joint.add(shine);
    back.position.copy(WORN.at); back.quaternion.copy(WORN.turn);
    figure.up.add(joint, back);
    figure.held = { item, joint, back, shine, paints };
  }

  /** Puts anything else in someone's fist, or takes it away. */
  private carry(figure: Figure, item: ItemId | null) {
    if ((figure.carried?.item ?? null) === item) return;
    if (figure.carried) figure.up.remove(figure.carried.joint);
    figure.carried = null;
    if (!item) return;
    const { at, turn = [0, 0, 0], size = 1 } = gripOf(item), scale = IN_HAND * size / SIZE;
    let shapes = this.carried.get(item);
    if (!shapes) {
      const { solid, glow } = ITEM_SHAPES[item]();
      shapes = [solid && { shape: solid, bright: false }, glow && { shape: glow, bright: true }].filter(s => !!s);
      for (const { shape } of shapes) shape.translate(-at[0], -at[1], -at[2]).scale(scale, scale, scale);
      this.carried.set(item, shapes);
    }
    const joint = new THREE.Group();
    for (const { shape, bright } of shapes) this.paint(joint, shape, bright);
    figure.up.add(joint);
    figure.carried = { item, joint, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)) };
  }

  private create(person: Person): Figure {
    const look = person.look % COLORS.cloaks.length, shapes = this.looks.get(look) ?? explorer(COLORS.cloaks[look]!);
    this.looks.set(look, shapes);
    const group = new THREE.Group(), up = new THREE.Group(), parts = {} as Record<Part, THREE.Group>;
    const flash = inkFlash(0xfff8e4), flashes: THREE.Mesh[] = [], lids = new THREE.Mesh(this.lids ??= closed(), this.fill);
    group.scale.setScalar(SIZE); group.add(up);
    for (const name of PARTS) {
      const joint = parts[name] = new THREE.Group();
      joint.position.set(...JOINTS[name]);
      this.paint(joint, shapes[name]);
      const over = new THREE.Mesh(shapes[name], flash);
      over.renderOrder = 3; over.visible = false; joint.add(over); flashes.push(over);
      (name === 'left' || name === 'right' ? group : up).add(joint);
    }
    lids.renderOrder = 1; lids.visible = false; parts.head.add(lids);
    const label = document.createElement('span');
    label.textContent = person.name;
    this.labels.append(label); this.group.add(group);
    return { group, up, parts, label, stride: 0, sway: 0, was: { x: person.shown.x, z: person.shown.z }, way: { x: 0, z: 0 }, duck: 0, held: null, carried: null, flash, flashes, lids };
  }

  update(people: Map<number, Person>, you: number, seconds: number, camera: THREE.Camera, width: number, height: number) {
    this.time += seconds;
    for (const [id, figure] of this.figures) if (!people.has(id)) {
      figure.label.remove(); this.group.remove(figure.group); figure.flash.dispose(); this.figures.delete(id);
    }
    for (const person of people.values()) {
      let figure = this.figures.get(person.id);
      if (!figure) this.figures.set(person.id, figure = this.create(person));
      const { x, z, facing } = person.shown;
      const ground = this.footing(x, z);
      figure.group.position.set(x, ground - DEEP * this.wading(x, z), z);
      const { turn = facing, lie = 0 } = person.pose ?? {};
      figure.group.rotation.set(-1.4 * lie, turn, 0, 'YXZ');
      figure.sway += ((person.walking ? 1 : 0) - figure.sway) * Math.min(1, seconds * 12);
      figure.stride += seconds * 13 * figure.sway;
      const { was, way } = figure, dx = x - was.x, dz = z - was.z, gone = Math.hypot(dx, dz), soon = Math.min(1, seconds * 14);
      if (person.walking && gone > 1e-4) { way.x += (dx / gone - way.x) * soon; way.z += (dz / gone - way.z) * soon; }
      was.x = x; was.z = z;
      const go = way.x || way.z ? Math.atan2(way.x, way.z) - turn : 0;
      figure.duck += ((this.hollowAt ? ducking(this.hollowAt, x, z) : 0) - figure.duck) * Math.min(1, seconds * 10);
      figure.flash.uniforms.uFlash!.value = person.flash;
      for (const over of figure.flashes) over.visible = person.flash > 0.01;
      figure.lids.visible = person.pose?.asleep ?? false;
      this.hold(figure, person.holds);
      this.carry(figure, person.hand === person.holds ? null : person.hand);
      this.pose(figure, this.time + person.id * 1.7, person.pose, person.drawn, Math.cos(go), Math.sin(go));
      this.at.set(x, 1.5 + ground, z).project(camera);
      const seen = Math.abs(this.at.x) < 1.1 && Math.abs(this.at.y) < 1.1;
      figure.label.hidden = !seen;
      figure.label.classList.toggle('you', person.id === you);
      if (seen) figure.label.style.transform = `translate(-50%, -100%) translate(${((this.at.x + 1) / 2 * width).toFixed(1)}px, ${((1 - this.at.y) / 2 * height).toFixed(1)}px)`;
    }
  }
  /** Steps while walking. ahead and side: which way they go, seen from the way they look: 1, 0 is straight ahead and -1, 0 backwards. Standing still, they breathe and look around. Arms are put up for a fight. */
  private pose({ up, parts, stride, sway, duck, held: thing, carried }: Figure, time: number, held: Pose | null, drawn: number, ahead: number, side: number) {
    const { lean = 0, twist = 0, drop = 0, stride: stance = 0, arms = [REST, REST] } = held ?? {}, set = stance * 4.5 * (1 - sway);
    const swing = Math.sin(stride) * sway, lift = Math.cos(stride) * sway;
    // Sideways the feet close and open instead of passing each other, and they point a little that way.
    parts.left.position.set(-3.2 + swing * side * 2, Math.max(0, -lift) * 2.6, swing * ahead * 4.4 + set);
    parts.right.position.set(3.2 - swing * side * 2, Math.max(0, lift) * 2.6, -swing * ahead * 4.4 - set);
    parts.left.rotation.y = parts.right.rotation.y = side * (ahead < -0.2 ? -0.6 : 0.6) * sway;
    up.position.y = -drop + Math.abs(swing) * 1.6 + (1 - sway) * Math.sin(time * 2) * 0.35;
    up.scale.y = 1 - duck * 0.2;
    up.rotation.set(0.07 * sway * ahead + lean + duck * 0.45, twist, swing * 0.05 - 0.07 * sway * side);
    arms.forEach(({ up: raised, out }, i) => {
      const side = i ? 1 : -1, arm = i ? parts.armR : parts.armL, far = Math.max(0, out), back = Math.max(0, -out);
      // The arm always starts at the shoulder. It stretches to throw a fist, which goes straight ahead however far the body has turned, and swings down and back to draw one.
      arm.rotation.set(side * swing * ahead * 0.4 * (1 - raised) - (1.75 - far * 0.25) * (1 - back * 1.1) * raised, side * -0.35 * raised * (1 - far) - twist * Math.min(1, far), 0, 'YXZ');
      arm.position.set(side * (7 - raised * 1.4), 21, 1.5 - raised * 0.7);
      arm.scale.set(1 + far * 0.2, 1 + far * 0.4, 1 + far * 0.2);
    });
    if (carried) {
      // Placed after the arm in the same frame, so that it never leaves the fist. It isn't a part of the arm, which would stretch it in a punch.
      const { joint, turn } = carried, { position, quaternion, scale } = parts.armR;
      joint.position.set(...FIST).multiply(scale).applyQuaternion(quaternion).add(position);
      joint.quaternion.identity().slerp(quaternion, WRIST).multiply(LEAN).multiply(turn);
    }
    if (thing && drawn <= 0) { thing.joint.position.copy(WORN.at); thing.joint.quaternion.copy(WORN.turn); thing.shine.visible = false; }
    if (thing && drawn > 0) {
      const usual = calmArm.copy(parts.armL.quaternion), { yaw, elev, wrist, roll, far, loose: calm = 0 } = held?.blade ?? CARRY;
      parts.armL.position.set(...SHOULDER);
      reach({ yaw, elev: elev + Math.sin(time * 2) * 0.02 * calm, wrist: wrist + lift * 0.05 * calm, roll, far }, up.quaternion, parts.armL, thing.joint);
      if (calm > 0) {
        // The arm swings as in any walk, and the wrist takes up part of it.
        fold.setFromAxisAngle(SIDEWAYS, -swing * ahead * 0.4 * calm);
        parts.armL.quaternion.premultiply(fold);
        thing.joint.position.sub(parts.armL.position).applyQuaternion(fold).add(parts.armL.position);
        thing.joint.quaternion.premultiply(aim.identity().slerp(fold, WRIST));
      }
      if (drawn < 1) {
        // On its way between the back and the hand: over the shoulder, with the arm reaching for the grip.
        const { position: at, quaternion: way } = thing.joint;
        at.lerpVectors(WORN.at, away.copy(at), drawn); at.y += Math.sin(drawn * Math.PI) * 9; at.x -= Math.sin(drawn * Math.PI) * 4;
        way.slerpQuaternions(WORN.turn, fold.copy(way), drawn);
        const to = away.copy(at).sub(parts.armL.position), long = Math.min(1.7, Math.max(0.8, to.length() / 9.1));
        parts.armL.scale.set(1.08, long, 1.08);
        aim.setFromUnitVectors(fold3.set(-0.43, -8.4 * long, 3.67).normalize(), to.normalize());
        parts.armL.quaternion.copy(usual).slerp(aim, Math.min(1, drawn * 4));
      }
      const glow = held?.blade?.glow ?? 0;
      thing.shine.visible = glow > 0.01;
      thing.paints[0].opacity = glow * 0.85; thing.paints[1].opacity = glow * 0.4;
    }
    parts.tail.rotation.x = 0.5 + sway * (0.45 * ahead + Math.abs(swing) * 0.2); parts.tail.rotation.z = -0.5 * sway * side;
    parts.head.rotation.set(-0.12 - lean * 0.5 - duck * 0.2, -twist * 0.75 + (1 - sway) * Math.sin(time * 0.8) * 0.25, 0);
  }
}
