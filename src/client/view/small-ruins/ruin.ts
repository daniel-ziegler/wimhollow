// One small ruin, as the camera sees it: a flat card with its painted picture and a second one of how near each point is, so that people walk in front of its stones and behind them. The boxes are only for its shadows.
// The stone with the words has a sharper picture of its own, which fades in over it while somebody reads. scripts/small-ruins/ paints all of it.
import * as THREE from 'three';
import type { SmallRuin } from '../../../rules/small-ruins';
import { decoded, onChip } from '../decoded';
import { inkPicture, marks, shadow, SOLID } from '../ink';
import { heightAt } from '../mountain/ground';
import { awaited } from '../pictures';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import all from './drawing.json';
import { NEAR } from './near';

export interface Drawing {
  /** How far the picture reaches from the ruin's middle, in tiles on the screen: left, bottom, right and top. */
  readonly frame: readonly number[]; readonly turn: number; readonly at: readonly number[]; readonly mound: number; readonly seed: number; readonly shades: readonly (readonly number[])[]; readonly feet: readonly (readonly number[])[];
  /** The same for the picture of the stone from close by, then its four corners, its middle, how high its top is, and which way it looks. */
  readonly close: readonly number[]; readonly front: readonly (readonly number[])[]; readonly middle: readonly number[]; readonly high: number; readonly facing: readonly number[];
}
export const DRAWINGS = all as unknown as Readonly<Record<string, Drawing>>;
const FILES: Record<string, string> = import.meta.glob('./*.webp', { eager: true, query: '?url', import: 'default' });
type Frame = readonly [number, number, number, number];
/** The corners of a box as they are in drawing.json: x, then y, then z. */
const SIDES = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
/** The time for the water in them, in seconds. features/small-ruins.ts sets it. */
export const FLOWS = { value: 0 };
const flat = (points: readonly (readonly number[])[]) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points.flat().map(v => v / 100), 3));

export class Ruin {
  readonly group = new THREE.Group();
  readonly drawing: Drawing;
  private readonly pictures: THREE.Texture[] = [];
  private readonly paints: THREE.ShaderMaterial[] = [];
  private readonly words: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private gone = false;
  /** Has water, and so a third picture of how far each point of it is from the edge. */
  private get wet() { return FILES[`./${this.of.id}-water.webp`] !== undefined; }
  private asked = false;
  constructor(readonly of: SmallRuin) {
    const { group } = this, { id, x, z } = of, d = this.drawing = DRAWINGS[id]!, [left, low, right, high] = d.frame as Frame;
    group.position.set(x, heightAt(x, z), z); group.visible = false;
    const card = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([[left, low], [right, low], [right, high], [left, high]].flatMap(([a, b]) => new THREE.Vector3().addScaledVector(RIGHT, a!).addScaledVector(UP, b!).toArray()), 3)).setIndex([0, 1, 2, 0, 2, 3]);
    const paint = inkPicture({ right: RIGHT, up: UP, middle: group.position, frame: d.frame as Frame }, { ...marks(SOLID), defines: { NEAR, ...(this.wet && { WATER: 1 }) } });
    Object.assign(paint.uniforms, { uNear: { value: null }, uFrom: { value: LOOK_FROM }, uWater: { value: null }, uTime: FLOWS });
    const shade = new THREE.Mesh(flat(d.shades.flatMap(box => SIDES.map(i => box.slice(i * 3, i * 3 + 3)))), shadow);
    this.words = new THREE.Mesh(flat(d.front).setIndex([0, 1, 2, 0, 2, 3]), inkPicture({ right: RIGHT, up: UP, middle: group.position, frame: d.close as Frame }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: { FADES: 1 } }));
    this.words.material.uniforms.uShow = { value: 0 }; this.words.visible = false; this.words.renderOrder = 1;
    // Closer to the camera, which looks the same from there, because the card counts as a little nearer than its stones are.
    this.words.position.copy(LOOK_FROM).multiplyScalar(0.3);
    group.add(new THREE.Mesh(card, paint), shade, this.words); this.paints.push(paint, this.words.material);
    void this.load(paint);
  }
  private async fetch(what: 'color' | 'near' | 'read' | 'water') { const t = await decoded(FILES[`./${this.of.id}-${what}.webp`]!, what === 'color' || what === 'read', true); if (what === 'near' || what === 'water') { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; } this.pictures.push(t); return t; }
  private async load(paint: THREE.ShaderMaterial) {
    const [color, near, water] = await awaited(this.of.id, Promise.all([this.fetch('color'), this.fetch('near'), this.wet ? this.fetch('water') : null]));
    await onChip(water ? [color, near, water] : [color, near]);
    if (this.gone) { this.dispose(); return; }
    paint.uniforms.uPicture!.value = color; paint.uniforms.uNear!.value = near; paint.uniforms.uWater!.value = water; this.group.visible = true;
  }
  /** Fetches the sharp picture, once somebody comes close. */
  async prepare() {
    if (this.asked) return;
    this.asked = true;
    const read = await this.fetch('read');
    await onChip([read]);
    if (this.gone) this.dispose(); else this.words.material.uniforms.uPicture!.value = read;
  }
  /** How far the words have faded in, from 0 to 1. */
  show(share: number) { const { uniforms } = this.words.material; this.words.visible = share > 0 && uniforms.uPicture!.value !== null; uniforms.uShow!.value = share; }
  dispose() { this.gone = true; for (const t of this.pictures) t.dispose(); for (const p of this.paints) p.dispose(); this.group.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }
}
