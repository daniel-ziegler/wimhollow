// What the figures of enemies share: how each part is drawn, and how it lights up when it is hit.
import * as THREE from 'three';
import { BossWorn } from '../../pack/worn';
import { BIG_BOSS, legible } from '../../legible';
import { resting } from '../fused';
import { fill, flashParts, HIDDEN, inkFill, inkFlash, inkGhost, inkHalo, inkLine, marks, PERSON, shadow, SOLID } from '../ink';

/** Marked like people, so that nobody's see-through version shows on top of them. */
const FILL = inkFill(marks(PERSON | SOLID)), LINE = inkLine(marks(PERSON | SOLID), true);
/** One color all over a small enemy, for when it is hit or about to attack. Each has its own. */
export const flashOf = (color = 0xffffff) => flashParts(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, color }));
/** A part of a small enemy, with its shadow, ink line and flash. Move or hide the whole of it, never one of the four. */
export function litPart(shape: THREE.BufferGeometry, flash: THREE.Material): THREE.Group {
  const whole = new THREE.Group();
  for (const [paint, order] of [[shadow, 0], [FILL, 1], [LINE, 1], [flash, 2]] as const) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; resting.add(m); whole.add(m); }
  return whole;
}

const RED = new THREE.Color(0xe0322e), WHITE = new THREE.Color(0xfff8e4);
export const BOSS_LINE = inkLine(marks(SOLID), true);
const GHOST = inkGhost(0xe0322e, { stencilWrite: true, stencilRef: 0, stencilFunc: THREE.EqualStencilFunc, stencilFuncMask: SOLID | PERSON | HIDDEN, stencilWriteMask: HIDDEN, stencilZPass: THREE.InvertStencilOp }, 0.1);
/** The parts of a boss: red behind trees and rocks, so you always see where it is, and white for a moment when it is hit. Out in the open it has no red. */
export class BossLight {
  /** What elements leave on its body. */
  readonly worn = new BossWorn();
  private readonly red: THREE.Mesh[] = []; private readonly flashes: THREE.Mesh[] = [];
  /** What lights it up when it is hit. */ readonly flash = inkFlash(0xfff8e4); /** How white it is now. */ white = 0; private readonly outline = inkHalo(0xe0322e, 4.9);
  /** Milliseconds since the last blow, and how strong it was. */
  private since = 1e9; private strong = 0; private bright = 0; /** Since your own last one, which is the only bright kind. */ private yours = 1e9;
  /** clear: for a part of see-through light, which has a paint of its own (spirit-light.ts). It gets everything but its color and its ink line. */
  add(to: THREE.Object3D, shape: THREE.BufferGeometry, clear = false) {
    // After everything that can hide it: first its shape behind trees, then the outline around what is hidden.
    for (const [paint, order] of [[fill, 0], [BOSS_LINE, 0], [shadow, 0], [GHOST, 1], [this.outline, 2]] as const) { if (clear && (paint === fill || paint === BOSS_LINE)) continue; const m = new THREE.Mesh(shape, paint); m.renderOrder = order; m.frustumCulled = false; to.add(m); if (order) this.red.push(m); }
    const white = new THREE.Mesh(shape, this.flash); white.renderOrder = clear ? 3.2 : 3; white.frustumCulled = false; white.visible = false; to.add(white); this.flashes.push(white);
    this.worn.add(to, shape);
  }
  /** Whether it shows red at all. */
  shows(red: boolean) { for (const m of this.red) m.visible = red; }
  /** A blow landed. strong: 1 for most, and more for a heavy one. bright: how white it gets. */
  hurt(strong: number, bright: number) {
    if (bright > 0.5) { if (legible.big) bright *= this.yours < BIG_BOSS.rests ? BIG_BOSS.quick : BIG_BOSS.first; this.yours = 0; }
    if (bright < this.bright && this.since < 150) return; this.strong = strong; this.bright = bright; this.since = 0;
  }
  /** Goes on while the picture holds still. Its outline is white for a moment too, which shows behind trees. */
  shine(ms: number) {
    this.since += ms; this.yours += ms;
    const white = this.white = Math.max(0, 1 - (this.since / ((150 + 60 * this.strong) * (legible.big ? BIG_BOSS.snap : 1))) ** 3) * this.bright;
    this.flash.uniforms.uFlash!.value = white;
    for (const m of this.flashes) m.visible = white > 0.01;
    this.outline.uniforms.uColor!.value.copy(RED).lerp(WHITE, white);
  }
}
