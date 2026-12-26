import * as THREE from 'three';
import { ducking } from '../../rules/hollow';
import type { ItemId } from '../../rules/items';
import type { Blade, Person, Pose } from '../game';
import { shieldOnArm, straps } from './acorn-shield';
import { Cloth } from './cloth';
import { ahead } from './ahead';
import { cutFor, Dress } from './dress';
import { HOOD_IDS } from './hoods';
import { closedEyes, type explorer, FIST, JOINTS, outfitOf, PARTS, type Part } from './explorer';
import { inkFill, inkFlash, inkGhost, inkGlow, inkLine, marks, PERSON, paintForParts, shadow, shadowOnRock, SOLID } from './ink';
import { Joined, type Piece } from './joined';
import { gripOf, ITEM_SHAPES, sheath } from './items';
import { COLORS } from './palette';
import { formed } from './outfits/shade';
import { clothes, isReady } from './wear';

const REST = { up: 0, out: 0 };
/** Where an arm that holds something is joined on: a little further forward, so that it can reach across the chest. */
const SHOULDER = [-6.2, 21, 2] as const;
const SIZE = 0.03; // makes the explorer 1.26 tall
const DEEP = 0.24; // how far the water comes up at its deepest

interface Figure { /** All of their own shape at once, or null for those who are drawn part by part. */ joined: Joined | null; /** Their usual arm and the one that holds a sword, of which one shows. */ arms: readonly THREE.Object3D[]; group: THREE.Group; up: THREE.Group; parts: Record<Part, THREE.Group>; label: HTMLElement; /** Whether they stand on the rock by the waterfall. */ perched: boolean; /** What part of their health the label shows. */ well: number; stride: number; sway: number; /** Where they were, and which way they go, smoothed. */ was: { x: number; z: number }; way: { x: number; z: number }; /** How far they duck, from 0 to 1. */ duck: number; held: Held | null; carried: Carried | null; shield: Strapped | null; flash: THREE.ShaderMaterial; flashes: THREE.Mesh[]; lids: THREE.Mesh; /** Only of someone who chose their own colors. */ dress: Dress | null; /** The outfit they wear in place of their own clothes, with the color of their skin. */ wears: string; cloth: Cloth; /** The arm of the sword while it hangs down, and with a sword in hand. */ swordArms: readonly [THREE.BufferGeometry, THREE.BufferGeometry] }
/** A weapon with its sheath. The two shining copies show only while it charges. */
interface Held { item: ItemId; ethereal: boolean; joint: THREE.Group; back: THREE.Group; shine: THREE.Group; paints: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial] }

/** Anything else from the item bar, in the other fist. turn: how it lies in the hand. */
interface Carried { item: ItemId; joint: THREE.Group; turn: THREE.Quaternion }

/** A shield on the forearm of the arm that holds no weapon, and its straps. */
interface Strapped { joint: THREE.Group; straps: THREE.Group }
/** The way an arm points and the way its outer side faces, as one turn. The arm's own shape hangs down like `HANGS`. */
const along = (way: readonly [number, number, number], out: readonly [number, number, number]) => {
  const y = new THREE.Vector3(...way).normalize(), x = new THREE.Vector3(...out), z = new THREE.Vector3();
  x.addScaledVector(y, -x.dot(y)).normalize(); z.crossVectors(x, y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
};
const HANGS = along([FIST[0], FIST[1], FIST[2]], [1, 0, 0]);
/** Where the shield sits: so far down the arm and out from it, how big it is, and the arm in front of the chest while it is raised. `roll` keeps the acorn's tip up, hanging and raised. */
const SHIELD = { down: 5.6, out: 5, size: 0.86, shoulder: new THREE.Vector3(5.6, 20.5, 4.6), raised: along([-0.9, 0.16, 0.42], [0.1, 0, 1]).multiply(HANGS.clone().invert()), roll: [0.38, Math.PI / 2] } as const;
/** Turns the shield's face to the outer side of the arm and its tip toward the shoulder. */
const OUTWARD = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0)));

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
/** A blade that is only light: clear in the middle and bright where it turns away. */
const spirit = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 vN, vAt; void main() { vN = normalize(normalMatrix*normal); vec4 v = modelViewMatrix*vec4(position, 1.); vAt = v.xyz; gl_Position = projectionMatrix*v; }',
  fragmentShader: `varying vec3 vN, vAt; void main() {
    vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt))); n = length(vN) > .1 ? normalize(vN) : n;
    float rim = 1. - abs(n.z); gl_FragColor = vec4(mix(vec3(.66, 1., .6), vec3(.97, 1., .93), smoothstep(.2, .7, rim)), .55 + .45*smoothstep(.15, .75, rim)); }`,
});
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
  // A blade in line with the arm is held a little nearer the end of its grip, or its knob would be inside the sleeve.
  thing.position.copy(away).applyQuaternion(arm.quaternion).addScaledVector(fold3.copy(AHEAD).applyQuaternion(aim), 1.4 * Math.max(0, Math.cos(wrist))).add(arm.position);
  thing.quaternion.copy(aim).multiply(fold.setFromEuler(angles.set(-wrist, 0, roll, 'XYZ'))).multiply(UPRIGHT);
}
/** An item as big as the figure is before it is shrunk, held at the middle. */
const fitted = (shape: THREE.BufferGeometry) => shape.translate(0, -GRIP, 0).scale(1 / SIZE, 1 / SIZE, 1 / SIZE);
const fittedItem = (item: ItemId) => { const { solid } = ITEM_SHAPES[item](); return solid ? fitted(solid) : null; };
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

const fist = new THREE.Vector3(), fistTurn = new THREE.Euler();
/** Where the free hand is in a pose. */
export function freeFist(at: { x: number; z: number; facing: number }, pose: Pose | null): { x: number; y: number; z: number } {
  const { turn = at.facing, twist = 0, lean = 0, drop = 0, arms } = pose ?? {}, { up, out } = arms?.[1] ?? { up: 0, out: 0 }, far = Math.max(0, out), back = Math.max(0, -out);
  fist.set(...FIST).multiply(away.set(1 + far * 0.2, 1 + far * 0.4, 1 + far * 0.2)).applyEuler(fistTurn.set(-(1.75 - far * 0.25) * (1 - back * 1.1) * up, -0.35 * up * (1 - far) - twist * Math.min(1, far), 0, 'YXZ'));
  fist.add(away.set(7 - up * 1.4, 21, 1.5 - up * 0.7)).applyEuler(fistTurn.set(lean, twist, 0, 'XYZ')); fist.y -= drop;
  fist.multiplyScalar(SIZE).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
  return { x: fist.x + at.x, y: fist.y, z: fist.z + at.z };
}

/** The outfit that someone is drawn in. Until it is ready they are in their own clothes. */
const shownIn = ({ wears, picking }: Person) => (wears && !picking && isReady(wears) ? wears : null);
const wearsOf = (person: Person) => { const id = shownIn(person); return id ? `${id} ${person.outfit?.skin ?? ''}` : ''; };

/** Hooded explorers with a name above. */
export class PeopleView {
  readonly group = new THREE.Group();
  private readonly figures = new Map<number, Figure>();
  private readonly fill = inkFill(marks(PERSON | SOLID));
  private readonly line = inkLine(marks(PERSON | SOLID));
  /** Drawn only where something else stands in front, so you can see people behind trees. */
  private readonly hidden = inkGhost(COLORS.golds[3], { ...marks(PERSON), stencilFuncMask: PERSON, stencilFunc: THREE.NotEqualStencilFunc });
  private readonly looks = new Map<number, ReturnType<typeof explorer>>();
  private readonly items = new Map<ItemId, THREE.BufferGeometry>();
  private readonly glow = inkGlow(marks(PERSON | SOLID));
  private readonly carried = new Map<ItemId, { shape: THREE.BufferGeometry; bright: boolean }[]>();
  private cover: THREE.BufferGeometry | null = null;
  private shield: readonly [THREE.BufferGeometry, THREE.BufferGeometry] | null = null;
  private lids: THREE.BufferGeometry | null = null;
  private readonly at = new THREE.Vector3();
  private time = 0;

  /** The middle of the Hollow, on land with its low arch that people duck under. */
  hollowAt: { readonly x: number; readonly z: number } | undefined;
  /** How deep someone stands in water here, from 0 to 1. */
  wading: (x: number, z: number) => number = () => 0;
  /** How high the ground is that someone stands on. */
  footing: (x: number, z: number) => number = () => 0;
  /** How high the top of the rock is that someone stands on there, or null anywhere else. */
  perch: (x: number, z: number) => number | null = () => null;

  /** Outfits have a tone more of light than the usual clothes. */
  private readonly formed: THREE.ShaderMaterial;
  /** `studio`: light of its own, for drawing people on a screen instead of in the world. */
  constructor(private readonly labels: HTMLElement, private readonly studio: Record<string, THREE.IUniform> | null = null) {
    this.formed = inkFill(marks(PERSON | SOLID)); this.formed.fragmentShader = formed(this.formed.fragmentShader);
    if (!studio) for (const hood of HOOD_IDS) ahead(() => { cutFor(hood); });
    if (studio) for (const paint of [this.fill, this.formed, this.line, this.glow]) paint.uniforms = { ...paint.uniforms, ...studio };
  }

  figureOf(who: number): THREE.Object3D | null { return this.figures.get(who)?.group ?? null; }

  /** People are drawn after everything that can hide them, and the see-through version last. */
  private paint(joint: THREE.Group, shape: THREE.BufferGeometry, bright = false, fill = this.fill) {
    for (const [paint, order] of [[bright ? this.glow : fill, 1], [this.line, 1], [shadow, 0], [this.hidden, 2]] as const) {
      if (this.studio && order !== 1) continue;
      const mesh = new THREE.Mesh(shape, paint);
      mesh.renderOrder = order; mesh.castShadow = paint === fill;
      joint.add(mesh);
    }
  }
  /** The light over a blade, which is made with the first weapon in a hand. */
  first() { this.cover ??= fitted(sheath()); return [shining(0.12, THREE.FrontSide), shining(1.5, THREE.BackSide)].map(paint => new THREE.Mesh(this.cover!, paint)); }
  /** Puts a weapon on someone's back, or takes it away. */
  private hold(figure: Figure, item: ItemId | null, ethereal: boolean) {
    if ((figure.held?.item ?? null) === item && (!item || figure.held?.ethereal === ethereal)) return;
    if (figure.held) { figure.up.remove(figure.held.joint, figure.held.back); for (const paint of figure.held.paints) paint.dispose(); }
    figure.held = null;
    const shape = item && (this.items.get(item) ?? fittedItem(item));
    if (!item || !shape) return;
    this.items.set(item, shape);
    const joint = new THREE.Group(), back = new THREE.Group(), shine = new THREE.Group(), paints: Held['paints'] = [shining(0.12, THREE.FrontSide), shining(1.5, THREE.BackSide)];
    this.cover ??= fitted(sheath());
    if (ethereal) { const mesh = new THREE.Mesh(shape, spirit); mesh.renderOrder = 3; joint.add(mesh); } else this.paint(joint, shape);
    // Only the sword has a sheath. Anything else hangs on the back as it is.
    if (item === 'thorn_sword') this.paint(back, this.cover);
    for (const paint of paints) { const mesh = new THREE.Mesh(shape, paint); mesh.renderOrder = 3; shine.add(mesh); }
    shine.visible = false; joint.add(shine);
    back.position.copy(WORN.at); back.quaternion.copy(WORN.turn);
    figure.up.add(joint, back);
    figure.held = { item, ethereal, joint, back, shine, paints };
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

  /** Straps a shield to someone's arm, or takes it off. */
  private strap(figure: Figure, has: boolean) {
    if ((figure.shield !== null) === has) return;
    if (figure.shield) figure.up.remove(figure.shield.joint, figure.shield.straps);
    figure.shield = null;
    if (!has) return;
    const [shape, bands] = this.shield ??= [shieldOnArm().scale(SHIELD.size / SIZE, SHIELD.size / SIZE, SHIELD.size / SIZE), straps()], joint = new THREE.Group(), around = new THREE.Group();
    this.paint(joint, shape); this.paint(around, bands);
    figure.up.add(joint, around);
    figure.shield = { joint, straps: around };
  }

  private create(person: Person): Figure {
    const look = person.look % COLORS.cloaks.length, wears = shownIn(person), worn = wears ? clothes(wears, person.outfit ?? outfitOf(COLORS.cloaks[look]!)) : null, dress = person.outfit && !worn ? new Dress(person.outfit) : null, shapes = worn?.shapes ?? dress?.shapes ?? this.looks.get(look) ?? new Dress(outfitOf(COLORS.cloaks[look]!)).shapes;
    if (!dress && !worn) this.looks.set(look, shapes);
    const group = new THREE.Group(), up = new THREE.Group(), parts = {} as Record<Part, THREE.Group>;
    const flash = inkFlash(0xfff8e4), flashes: THREE.Mesh[] = [], lids = new THREE.Mesh(worn?.lids ?? dress?.lids ?? (this.lids ??= closedEyes(outfitOf(COLORS.cloaks[0]))), this.fill);
    const cloth = new Cloth(shapes, worn?.hood ?? dress?.hood ?? 'pointed'), own = { ...shapes, ...cloth.shapes };
    group.scale.setScalar(SIZE); group.add(up);
    // On a screen there is only one, and outfits have a paint of their own, so those stay in parts.
    const pieces: Piece[] | null = this.studio || worn ? null : [], arms: THREE.Object3D[] = [];
    for (const name of PARTS) {
      const joint = parts[name] = new THREE.Group();
      joint.position.set(...JOINTS[name]);
      if (pieces) {
        if (name === 'armL') for (const shape of [shapes.armL, shapes.armSword]) { const arm = new THREE.Group(); joint.add(arm); arms.push(arm); pieces.push({ joint: arm, shape }); } else pieces.push({ joint, shape: own[name] });
        (name === 'left' || name === 'right' ? group : up).add(joint);
        continue;
      }
      this.paint(joint, own[name], false, worn ? this.formed : this.fill);
      if (worn && name === 'tail') joint.visible = false; // No scarf ends on these.
      const over = new THREE.Mesh(own[name], flash);
      over.renderOrder = 3; over.visible = false; joint.add(over); flashes.push(over);
      (name === 'left' || name === 'right' ? group : up).add(joint);
    }
    lids.renderOrder = 1; lids.visible = false; parts.head.add(lids);
    const joined = pieces && new Joined(pieces, new THREE.Sphere(new THREE.Vector3(0, 20, 0), 62));
    if (joined) {
      const over = joined.mesh(flash, 3, true); over.visible = false; flashes.push(over);
      group.add(joined.mesh(this.fill, 1), joined.mesh(this.line, 1), joined.mesh(shadow, 0), joined.mesh(this.hidden, 2), over);
    }
    const label = document.createElement('span');
    label.textContent = person.name;
    this.labels.append(label); this.group.add(group);
    return { joined, arms, group, up, parts, label, perched: false, well: 1, stride: 0, sway: 0, was: { x: person.shown.x, z: person.shown.z }, way: { x: 0, z: 0 }, duck: 0, held: null, carried: null, shield: null, flash, flashes, lids, dress, wears: wearsOf(person), cloth, swordArms: [shapes.armL, shapes.armSword] };
  }

  update(people: Map<number, Person>, you: number, seconds: number, camera: THREE.Camera, width: number, height: number) {
    this.time += seconds;
    let made = 0;
    // Someone who picked their look, or puts on another hood or outfit, gets a new figure.
    for (const [id, figure] of this.figures) if (!people.has(id) || figure.wears !== wearsOf(people.get(id)!) || (!figure.wears && figure.dress?.hood !== people.get(id)!.outfit?.hood)) {
      figure.label.remove(); this.group.remove(figure.group); figure.flash.dispose(); figure.cloth.dispose(); figure.joined?.dispose(); figure.dress?.dispose(); this.figures.delete(id);
    }
    for (const person of people.values()) {
      let figure = this.figures.get(person.id);
      if (!figure) {
        // When a whole group arrives, each picture brings one of them, so that it doesn't stop.
        if (made && !this.studio && person.id !== you) continue;
        this.figures.set(person.id, figure = this.create(person)); made++;
      }
      if (person.outfit) figure.dress?.wear(person.outfit, seconds);
      const { x, z, facing } = person.shown;
      const ground = this.footing(x, z);
      figure.group.position.set(x, ground - DEEP * this.wading(x, z), z);
      // The usual shadow never falls on rocks.
      const high = this.perch(x, z), perch = high !== null, from = perch ? shadow : shadowOnRock, to = perch ? shadowOnRock : shadow;
      if (perch) shadowOnRock.uniforms.uHigh!.value = high;
      if (perch || figure.perched) figure.group.traverse(o => { if (!(o instanceof THREE.Mesh)) return; if (o.material === from) o.material = to; else if (o.material === paintForParts(from)) o.material = paintForParts(to)!; });
      figure.perched = perch;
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
      this.hold(figure, person.holds, !!person.ethereal);
      this.carry(figure, person.hand && person.hand !== person.holds ? person.hand : person.lantern ? 'glow_lantern' : null);
      this.strap(figure, person.shield !== null);
      const fights = person.holds !== null && person.drawn > 0, swordArm = figure.swordArms[fights ? 1 : 0];
      if (figure.joined) figure.arms.forEach((arm, i) => { arm.visible = fights === (i === 1); });
      else for (const mesh of figure.parts.armL.children) (mesh as THREE.Mesh).geometry = swordArm;
      this.pose(figure, this.time + person.id * 1.7, person.pose, person.drawn, Math.cos(go), Math.sin(go), person.shield);
      this.at.set(x, 1.5 + ground, z).project(camera);
      // Clothes move only on people in the picture, or so near its edge that their shadow could be.
      if (Math.abs(this.at.x) < 1.4 && Math.abs(this.at.y) < 1.4) figure.cloth.move(figure.group, { seconds, stride: figure.stride, sway: figure.sway, ahead: Math.cos(go), side: Math.sin(go), turn });
      else figure.cloth.rest();
      figure.joined?.follow();
      const seen = Math.abs(this.at.x) < 1.1 && Math.abs(this.at.y) < 1.1;
      figure.label.hidden = !seen;
      figure.label.classList.toggle('you', person.id === you);
      // A friend who is hurt shows how much health they have left, so that whoever heals sees who needs it.
      const well = person.id === you ? 1 : Math.round(person.well * 50) / 50;
      if (well !== figure.well) { figure.well = well; figure.label.classList.toggle('hurt', well < 1); figure.label.style.setProperty('--well', String(well)); }
      if (seen) figure.label.style.transform = `translate(-50%, -100%) translate(${((this.at.x + 1) / 2 * width).toFixed(1)}px, ${((1 - this.at.y) / 2 * height).toFixed(1)}px)`;
    }
  }
  /** Steps while walking. ahead and side: which way they go, seen from the way they look: 1, 0 is straight ahead and -1, 0 backwards. Standing still, they breathe and look around. Arms are put up for a fight. */
  private pose({ up, parts, stride, sway, duck, held: thing, carried, shield }: Figure, time: number, held: Pose | null, drawn: number, ahead: number, side: number, guard: Person['shield']) {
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
    if (shield && guard) {
      // Raised, the forearm lies across the chest, whichever way the body has turned. A blow pushes it back toward them.
      const arm = parts.armR, k = guard.up * guard.up * (3 - 2 * guard.up);
      aim.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -twist).multiply(SHIELD.raised);
      arm.quaternion.slerp(aim, k); arm.position.lerp(away.copy(SHIELD.shoulder), k); arm.position.z -= guard.hit * 2.2;
      arm.scale.lerp(away.set(1, 1, 1), k);
      // The shield and its straps are fixed to the arm. Only the straps' hold turns a little, so that the tip stays up.
      aim.copy(arm.quaternion).multiply(HANGS);
      for (const [part, out] of [[shield.joint, SHIELD.out], [shield.straps, 0]] as const) part.position.set(out, SHIELD.down, 0).applyQuaternion(aim).add(arm.position);
      shield.straps.quaternion.copy(aim);
      shield.joint.quaternion.copy(aim).multiply(fold.setFromAxisAngle(SIDEWAYS, SHIELD.roll[0] + (SHIELD.roll[1] - SHIELD.roll[0]) * k)).multiply(OUTWARD);
    }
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
      if (glow > 0.01) for (const paint of thing.paints) paint.color.set(held?.blade?.light ?? 0xffffff);
      thing.paints[0].opacity = glow * 0.85; thing.paints[1].opacity = glow * 0.4;
    }
    parts.head.rotation.set(-0.12 - lean * 0.5 - duck * 0.2, -twist * 0.75 + (1 - sway) * Math.sin(time * 0.8) * 0.25, 0);
  }
}
