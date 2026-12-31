// The many small lights, leaves and tails of an effect, drawn together. A group that heals each other has a hundred of them in the air, and one by one they were a third of all that was drawn in a fight.
// Whoever has one lays it again in each picture (`Bit.lay`, `Tail.show`). `begin` forgets those of the last picture, so whoever doesn't show or is over needs to do nothing.
// They are drawn in the order in which they are laid, as single things are in the order in which they were made.
import * as THREE from 'three';
import { isQuiet } from '../others';
import type { Stuff } from './look';
import { bitPaint } from './skins';
import { ribbonPaint, ribbonShape, spread, TAIL } from './vine';

type Three = THREE.Vector3Like;
type Make = <T>(run: () => T) => T;
const corners = new THREE.PlaneGeometry(1, 1);
/** How many there is room for at first. It doubles as often as it has to. */
const ROOM = { bits: 32, tails: 16 } as const;
/** Three.js sends only what is in use. */
function send(part: THREE.BufferAttribute, values: number) { part.clearUpdateRanges(); part.addUpdateRange(0, values); part.needsUpdate = true; }

/** Small things that all look the same: one element, with one set of colors. */
class Bits {
  private readonly shape = new THREE.InstancedBufferGeometry(); readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private parts!: { at: THREE.InstancedBufferAttribute; a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute }; private room = 0; private many = 0;
  constructor(element: Stuff | null, colors: readonly string[] | undefined, order: number) {
    // Copies of its own: Three.js throws the buffers away with the first shape that goes, also for all others that share them.
    this.shape.setAttribute('position', corners.getAttribute('position').clone()); this.shape.setAttribute('uv', corners.getAttribute('uv').clone()); this.shape.setIndex(corners.index!.clone());
    this.grow(ROOM.bits); this.shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.shape, bitPaint(element, colors)); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  private grow(room: number) {
    const was = this.parts, wider = (size: number, old?: THREE.InstancedBufferAttribute) => { const all = new Float32Array(room * size); if (old) all.set(old.array as Float32Array); const part = new THREE.InstancedBufferAttribute(all, size); part.setUsage(THREE.DynamicDrawUsage); return part; };
    // A buffer on the graphics chip can't grow, so it gets others, and the old ones go.
    if (was) this.shape.dispose();
    this.parts = { at: wider(4, was?.at), a: wider(4, was?.a), b: wider(3, was?.b) }; this.room = room;
    this.shape.setAttribute('iAt', this.parts.at); this.shape.setAttribute('iA', this.parts.a); this.shape.setAttribute('iB', this.parts.b);
  }
  begin() { this.many = this.shape.instanceCount = 0; this.mesh.visible = false; }
  add(at: Three, a: Three, b: Three, near: number, seed: number) {
    if (this.many === this.room) this.grow(this.room * 2);
    const { parts } = this, i = this.many++;
    parts.at.setXYZW(i, at.x, at.y, at.z, near); parts.a.setXYZW(i, a.x, a.y, a.z, seed); parts.b.setXYZ(i, b.x, b.y, b.z);
    send(parts.at, this.many * 4); send(parts.a, this.many * 4); send(parts.b, this.many * 3);
    this.shape.instanceCount = this.many; this.mesh.visible = true;
  }
  dispose() { this.shape.dispose(); this.mesh.material.dispose(); }
}
/** The tails that they draw behind them, all in the same colors. */
class Tails {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private room = 0; private many = 0; private at!: THREE.BufferAttribute;
  constructor(private readonly make: Make, private readonly colors: readonly string[], order: number) { this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), ribbonPaint()); this.grow(ROOM.tails); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; }
  private grow(room: number) {
    const was = this.at as THREE.BufferAttribute | undefined; this.mesh.geometry.dispose();
    this.mesh.geometry = ribbonShape(this.colors, TAIL, room); this.at = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute; if (was) (this.at.array as Float32Array).set(was.array); this.room = room; this.shows();
  }
  private shows() { this.mesh.geometry.setDrawRange(0, this.mesh.geometry.index!.count / this.room * this.many); this.mesh.visible = this.many > 0; }
  begin() { this.many = 0; this.shows(); }
  add(path: (t: number) => THREE.Vector3, wide: (t: number) => number, eye: THREE.Vector3) {
    if (this.many === this.room) this.make(() => this.grow(this.room * 2));
    spread(this.at, this.many++, TAIL, path, 0, 1, wide, eye);
    send(this.at, this.at.array.length / this.room * this.many); this.shows();
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** One small thing. */
export interface Bit { /** Where it is in this picture, and which way its x and its y go. Their length is its size. */ lay(at: Three, a: Three, b: Three): void }
/** The line behind one, from its end to the thing itself. */
export interface Tail { show(path: (t: number) => THREE.Vector3, wide: (t: number) => number, eye: THREE.Vector3): void }
export class Many {
  readonly group = new THREE.Group();
  private readonly bits = new Map<string, Bits>(); private readonly tails = new Map<string, Tails>();
  /** make: runs what makes something of three.js, which draws random numbers. */
  constructor(private readonly make: Make) {}
  begin() { for (const b of this.bits.values()) b.begin(); for (const t of this.tails.values()) t.begin(); }
  /** near: how far it is drawn toward the camera. seed: from 0 to 1. `look` tells apart what an element looks like now, which people can change while they try it. */
  bit(element: Stuff | null, colors: readonly string[] | undefined, look: string, order: number, near: number, seed: number): Bit {
    const key = `${element} ${colors?.join()} ${look} ${order} ${isQuiet()}`, all = this.bits.get(key) ?? this.make(() => { const made = new Bits(element, colors, order); this.group.add(made.mesh); this.bits.set(key, made); return made; }), own = Math.floor(seed * 97) % 97;
    return { lay: (at, a, b) => all.add(at, a, b, near, own) };
  }
  tail(colors: readonly string[], order: number): Tail {
    const key = `${colors.join()} ${order} ${isQuiet()}`, all = this.tails.get(key) ?? this.make(() => { const made = new Tails(this.make, colors, order); this.group.add(made.mesh); this.tails.set(key, made); return made; });
    return { show: (path, wide, eye) => all.add(path, wide, eye) };
  }
  /** Once nothing is left of an effect, so that looks that people only tried don't pile up. */
  tidy(most = 12) { for (const all of [this.bits, this.tails]) if (all.size > most) { for (const one of all.values()) { this.group.remove(one.mesh); one.dispose(); } all.clear(); } }
}
