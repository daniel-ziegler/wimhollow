// How the Whirligill looks and moves: a little chanterelle that hops on its one point and spins like a top. From the concept art.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { TOPS } from '../../../rules/features/kinds/lighter';
import { REMADE } from '../../../rules/features/kinds/remade';
import { WHIRL, WHIRL_WITH_GEAR, WHIRLIGILL } from '../../../rules/features/kinds/whirl';
import { softBrow, even, eye, MARK, onEgg, piece, spot, type Egg } from '../face';
import { reactsFor, springOf, whiteAt } from './reacts';
import type { SeenImp } from '../../fight';
import { flashOf, litPart } from './lit';
import { COLORS } from '../palette';
import { bare, join, put } from '../shapes';
import { SIGNS } from '../../../rules/features/kinds/dread';
import { Model, tube } from '../model';
import { clamp, out3, smooth } from '../../../rules/numbers';

const TAU = Math.PI * 2, FLESH = 0xe8a868, GILL = 0xc9834e, PALE = 0xf7d9a4, BROW = 0x9c5a34;
type P = readonly [number, number, number];
const O: P = [0, 0, 0];
/** The wavy rim: a sheet from the neck out, seen from above or, `under`, from below. `open` from 0 to 1 stretches its waves into blades. */
function rim(under: boolean, open: number) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 84, 6, true), at = g.getAttribute('position'), uv = g.getAttribute('uv'), order = g.getIndex()!;
  for (let i = 0; i < at.count; i++) {
    const t = uv.getY(i), a = uv.getX(i) * TAU, wave = Math.sin(a * 6) * 0.034 * t * t, blade = open * 0.18 * t ** 1.5 * (0.5 + 0.5 * Math.sin(a * 6)) ** 1.4, r = 0.2 + 0.17 * t ** 1.3 + wave * 0.35 + blade - (under ? 0 : 0.018);
    // The blades trail behind the way it turns.
    const b = a - blade * 1.5;
    at.setXYZ(i, Math.sin(b) * r, 0.5 + 0.13 * t - 0.05 * t ** 4 + wave + (under ? 0 : 0.024), Math.cos(b) * r);
  }
  if (!under) for (let i = 0; i < order.count; i += 3) { const a = order.getX(i); order.setX(i, order.getX(i + 2)); order.setX(i + 2, a); }
  g.computeVertexNormals();
  return g;
}
/** How far the blades are out in each of the rim's shapes. */
const OPEN = [0, 0.25, 0.5, 0.75, 1];
type Look = 'calm' | 'angry' | 'dizzy';
function face(look: Look) {
  const egg: Egg = { at: [0, 0.33, 0], size: [0.226, 0.2, 0.226] }, w = 0.057, h = 0.068, dizzy = look === 'dizzy';
  const both = (fn: (s: number) => THREE.BufferGeometry[]) => [-1, 1].flatMap(fn);
  const open = eye(w * 1.08, h * 1.08);
  const line = (turn: number, at: P = O) => bare(piece(new THREE.CapsuleGeometry(0.011, 0.075, 3, 6), MARK, at, [0, 0, turn]));
  const mouth = look === 'calm' ? both(s => onEgg(egg, s * 0.013, -0.066, 0.003, [bare(piece(new THREE.CapsuleGeometry(0.007, 0.026, 3, 6), MARK, O, [0, 0, -s * 1.1]))]))
    : onEgg(egg, 0, -0.07, 0, [spot(0x5a1f48, O, [0.042, dizzy ? 0.026 : 0.034, 0.012]), spot(COLORS.pinks[2], [0, -0.014, 0.005], [0.025, 0.013, 0.01])]);
  return join([
    ...mouth,
    ...both(s => [
      ...onEgg(egg, s * 0.095, 0.004, dizzy ? 0.006 : -0.003, dizzy ? [line(0.8), line(-0.8)] : open.map(g => g.clone())),
      ...onEgg(egg, s * 0.095, 0.004, 0, [softBrow(w * 1.08, h * 1.08, s, BROW, look === 'angry')]),
      ...onEgg(egg, s * 0.158, -0.055, 0, [spot(0xf08a94, O, [0.032, 0.018, 0.006])]),
    ]),
  ]);
}
function shapes() {
  const body = new Model();
  body.add(new THREE.LatheGeometry(([[0, 0], [0.035, 0.02], [0.075, 0.09], [0.16, 0.18], [0.215, 0.29], [0.225, 0.38], [0.21, 0.46], [0.2, 0.5]] as const).map(p => new THREE.Vector2(...p)), 40), FLESH); even(body.parts[0]!, 0.4);
  const rims = OPEN.map(open => join(new Model().mark(rim(true, open), FLESH).mark(rim(false, open), PALE).parts));
  body.mark(new THREE.SphereGeometry(1, 22, 6, 0, TAU, 0, Math.PI / 2), PALE, [0, 0.5, 0], O, [0.215, 0.035, 0.215]);
  // Gills run down its sides, but not over the face.
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU, x = Math.sin(a), z = Math.cos(a);
    if (z <= 0.52) body.mark(tube([[x * 0.1, 0.12, z * 0.1], [x * 0.218, 0.3, z * 0.218], [x * 0.226, 0.42, z * 0.226], [x * 0.27, 0.55, z * 0.27]], t => 0.009 + 0.008 * t, 8, 5), GILL);
  }
  const arm = (s: number) => new Model().add(tube([O, [s * 0.09, -0.03, 0.03], [s * 0.15, -0.09, 0.07]], () => 0.026, 6), FLESH).blob(PALE, [s * 0.15, -0.09, 0.07], 0.042);
  // Pale streaks that go round with it.
  const streaks = [0, 1, 2].map(i => put(new THREE.TorusGeometry(0.36 + i * 0.05, 0.013, 4, 14, 1.3), [0, 0.12 + i * 0.13, 0], [Math.PI / 2, 0, i * 2.2]));
  return { body: join(body.parts), rims, calm: face('calm'), angry: face('angry'), dizzy: face('dizzy'), arms: [-1, 1].map(s => join(arm(s).parts)), streaks };
}
let made: ReturnType<typeof shapes> | null = null;

/** Marked like people, so that nobody's see-through version shows on top of it. */
/** It is drawn a little larger than the concept, and looks up at the camera. */
const SIZE = 1.2, UP = -0.26;
/** How fast it goes round, in radians a second. Slower than a real top, so that the eye can follow the face. */
const TURNS = 12;

export class WhirlFigure {
  readonly group = new THREE.Group();
  /** `lean` tips it over, and `body` turns inside that around its own middle. */
  private readonly lean = new THREE.Group(); private readonly body = new THREE.Group(); private readonly streaks = new THREE.Group();
  private readonly flash = flashOf();
  private readonly faces; private readonly arms; private readonly rims;
  private hop = 0; private turned = 0; private whir = 0; /** How fast it goes round, from 0 to 1. It follows how fast it moves, because a run begins slowly (WHIRL_RISE). */ private pace = 0; private blades = 0; private grown = 1;
  /** Which way it leans as it spins, and how far it still has to turn to the front as it runs down. */ private readonly tips = { x: 0, z: 0 }; private went = false; private runsDown = 0;

  constructor() {
    const s = made ??= shapes();
    const add = (shape: THREE.BufferGeometry, to: THREE.Object3D) => {
      const whole = litPart(shape, this.flash);
      to.add(whole);
      return whole;
    };
    this.group.add(this.lean); this.lean.add(this.body, this.streaks); this.lean.scale.setScalar(SIZE);
    add(s.body, this.body);
    this.rims = s.rims.map(shape => add(shape, this.body));
    this.faces = { calm: add(s.calm, this.body), angry: add(s.angry, this.body), dizzy: add(s.dizzy, this.body) };
    this.arms = s.arms.map((shape, i) => { const arm = add(shape, this.body); arm.position.set(i ? 0.2 : -0.2, 0.33, 0.03); return arm; });
    for (const shape of s.streaks) { const m = new THREE.Mesh(shape, STREAK); m.renderOrder = 2; this.streaks.add(m); }
  }
  get bare() { return Object.values(this.faces); }
  dispose() { this.flash.dispose(); }

  /** Where its step on the ladder shows. */
  get spots(): Spots[] {
    const { flash, body } = this;
    return [{ own: { body: this.body }, flash, size: 0.8, head: { on: body, at: [0, 0.56, 0], wide: 0.2 }, brow: { on: body, at: [0.1, 0.38, 0.215], turn: 0.4 }, neck: { on: body, at: [0, 0.13, 0], wide: 0.13 }, back: { on: body, at: [0, 0.42, -0.2], wide: 0.17 },
      hands: this.arms.map((on, i) => ({ on, at: [i ? 0.16 : -0.16, -0.09, 0.08], way: [i ? 0.6 : -0.6, 0, 1] })) }];
  }
  get core(): Core { return { on: this.body, at: [0, 0.34, 0], wide: 0.27 }; }
  pose(top: SeenImp, now: number, seconds: number) {
    const { state, t } = top, time = now / 1000 + top.id * 1.7, sinceHit = (now - top.hitAt) / 1000, reacts = reactsFor(top), walk = clamp(top.speed / WHIRLIGILL.speed), spins = state === 'rush' || state === 'slash';
    // It hops along on its point, and never stands quite still.
    this.hop += seconds * (3.2 + 9 * walk);
    const jump = Math.abs(Math.sin(this.hop));
    const pace = state === 'slash' ? 1 : spins ? clamp(top.speed / WHIRL_WITH_GEAR.speed) : 0;
    // A short hop back doesn't stop it from turning.
    this.pace += (pace - this.pace) * Math.min(1, seconds * (!spins || state === 'slash' ? 20 : pace > this.pace ? 8 : 1.5));
    let y = jump * (0.03 + 0.15 * walk), tall = 1 - (1 - jump) * 0.09 * (0.3 + walk), pitch = UP + 0.12 * walk, roll = Math.sin(time * 2.3) * 0.09, arms = 0.15 + 0.5 * jump * walk, size = 1, extra = 0, whir = 0, blades = 0;
    // It goes on round the same way as it gets tired, one turn or nearly two, until it looks ahead again.
    if (this.went && !spins) this.runsDown = TAU * 2 - (((this.turned - top.facing) % TAU) + TAU) % TAU;
    switch (state) {
      // It winds itself up the wrong way, low on its point, and then it goes.
      case 'wind': { const q = clamp(t / WHIRLIGILL.wind), e = out3(Math.min(1, q * 1.4)); y = 0; tall = 1 - 0.16 * e; extra = -2.3 * e; blades = 0.7 * q; roll = Math.sin(now * 0.07) * 0.05 * q; pitch = UP; arms = 1.1 * e; break; }
      case 'rush': case 'slash': whir = this.pace; blades = 0.7 + 0.3 * this.pace; y = state === 'slash' ? 0.35 * Math.sin(clamp(t / (REMADE.on ? TOPS.flight : WHIRL.fly.time)) * Math.PI) : 0.03; tall = 1.05; arms = 1.35; break;
      case 'tired': {
        // Slower and slower in wide circles, and then it finds its balance again.
        const q = clamp(t / WHIRLIGILL.tired), wide = 0.42 * (1 - smooth(clamp((q - 0.6) / 0.4))); y = 0; whir = 0;
        pitch = UP * (1 - wide) + Math.sin(time * 7) * wide; roll = Math.cos(time * 7) * wide; extra = -((1 - q) ** 2) * this.runsDown; arms = 0.9 * (1 - q); break;
      }
      case 'hurt': { const e = reacts.bend * (1 - smooth(clamp(t / WHIRLIGILL.hurt))); pitch = UP - 0.5 * e; roll = Math.sin(t / 40) * 0.2 * e; arms = 1.2 * e; break; }
      case 'dead': { const q = clamp(t / 280); y = Math.sin(q * Math.PI) * 0.5 * reacts.fling; pitch = UP - 1.2 * q; extra = q * 9 * reacts.fling; size = 1 - q * 0.3; arms = 1.3; break; }
      case 'sprout': { const e = out3(clamp(t / WHIRLIGILL.sprout)); y = -0.8 * (1 - e); extra = (1 - e) * 9; break; }
    }
    this.whir += (whir - this.whir) * Math.min(1, seconds * 14);
    this.blades += (blades - this.blades) * Math.min(1, seconds * 10);
    const shape = Math.round(this.blades * (OPEN.length - 1));
    this.rims.forEach((r, i) => { r.visible = i === shape; });
    // It goes on from how far it wound itself up. Which way it goes changes at once as it hops back, and its face doesn't turn with that.
    if (spins) this.turned = (this.went ? this.turned : top.facing + this.turned) + TURNS * (0.35 + 0.65 * this.pace) * seconds; else this.turned = state === 'wind' ? extra : 0;
    this.went = spins;
    const squash = springOf(top, sinceHit, 0.24);
    tall *= 1 + squash;
    const wide = 1 / Math.sqrt(tall);
    this.group.visible = !(state === 'dead' && t > 300);
    this.group.position.set(top.x, 0, top.z); this.group.rotation.y = spins ? 0 : top.facing; this.group.scale.setScalar(size);
    // An Elite gets wider with everybody it hits in a run.
    this.grown += ((spins ? 1 + SIGNS.whirl.wider * top.form : 1) - this.grown) * Math.min(1, seconds * 9);
    this.lean.position.y = y; this.lean.scale.set(SIZE * wide * this.grown, SIZE * tall * (0.5 + 0.5 * this.grown), SIZE * wide * this.grown);
    // A top leans into the way it goes.
    const tip = spins ? 0.26 * (0.3 + 0.7 * this.pace) : 0, soon = 1 - Math.exp(-seconds * 11);
    this.tips.x += (Math.cos(top.facing) * tip - this.tips.x) * soon; this.tips.z += (-Math.sin(top.facing) * tip - this.tips.z) * soon;
    if (spins) this.lean.rotation.set(this.tips.x, 0, this.tips.z); else this.lean.rotation.set(pitch, 0, roll);
    this.body.rotation.y = spins ? this.turned : extra;
    this.arms.forEach((arm, i) => { arm.rotation.z = (i ? 1 : -1) * arms * 0.75; });
    this.streaks.visible = this.whir > 0.05; this.streaks.rotation.y = this.turned * 1.35; this.streaks.scale.setScalar(0.6 + 0.4 * this.whir);
    const dizzy = state === 'hurt' || state === 'dead' || state === 'slash' || (state === 'tired' && t < WHIRLIGILL.tired * 0.85) || sinceHit < 0.2 || !!top.wince, angry = !dizzy && (state === 'wind' || state === 'rush');
    this.faces.dizzy.visible = dizzy; this.faces.angry.visible = angry; this.faces.calm.visible = !dizzy && !angry;
    const white = whiteAt(top, now);
    this.flash.color.set(COLORS.golds[3]); this.flash.opacity = clamp(white); this.flash.visible = white > 0.01;
  }
}
const STREAK = new THREE.MeshBasicMaterial({ color: COLORS.golds[3] });
