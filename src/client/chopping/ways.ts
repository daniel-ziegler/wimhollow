// Three ways for a rare tree to show how much time is left and to get away, to choose from: `rareWay` in the page says which one is shown, and 0 is how the game does it. Only for making pictures of them. Once one is chosen, the others go.
// In all three the trunk turns to gold from the cut on as people chop, and only the crown or the whole tree shows the time.
// 1: light runs up out of the crown, from the top down. 2: twelve butterflies of leaves come out of the crown, one after the other, and carry the tree off. 3: the tree climbs out of the ground.
import * as THREE from 'three';
import type { RareWood } from '../../rules/chopping';
import { clamp, out3, smooth } from '../../rules/numbers';
import { TO_CAMERA } from '../mining/rock';
import { petal } from '../view/face';
import { Batch } from '../view/ink';
import { bare, join, part, put } from '../view/shapes';
import { tube } from '../view/soft';
import { LOOKS } from './trees';

export const wayNow = () => (globalThis as { rareWay?: number }).rareWay ?? 0;
/** When each is over, in milliseconds. pops: when a tree that people won turns into wood. */
export const ENDS = { flees: 2300, gives: 2500, pops: 900 } as const;
const MANY = 12, LIGHT = 0xfff3c0;
/** up: how far off the ground. wide, tall: how much it is stretched. fade: from 0 to 1 how much time is over, and from 1 to 2 how far it has gone. work: from 0 to 1 how far the trunk is gold, and to 2 the crown. */
export interface Stance { up: number; wide: number; tall: number; fade: number; work: number }
/** One tree. flown: how far each butterfly is out. */
export interface Own { x: number; y: number; z: number; r: number; size: number; wood: RareWood; faded: number; knock: number; work: number; gives: number | null; flees: number | null; flown: number[]; crown: readonly (readonly number[])[]; popped?: boolean }
const RIGHT = new THREE.Vector3(TO_CAMERA.z, 0, -TO_CAMERA.x).normalize(), HIGHER = new THREE.Vector3().crossVectors(TO_CAMERA, RIGHT).normalize();

export function stanceOf(o: Own, now: number): Stance {
  const way = wayNow(), s: Stance = { up: 0, wide: 1, tall: 1, fade: o.faded, work: Math.min(1, o.work) }, held = o.faded * (1 - 0.6 * o.knock);
  if (way === 1) s.fade = held;
  if (way > 3) s.fade = clamp(o.faded - 0.05 * o.knock);
  if (way === 2) s.fade = o.flown.reduce((n, k) => n + (k > 0.05 ? 1 : 0), 0) / MANY;
  if (way === 3) { s.fade = 0; s.up = 1.75 * held + (held > 0.05 ? 0.05 * Math.sin(now / 260) : 0); s.tall = 1 - 0.09 * o.knock; s.wide = 1 + 0.05 * o.knock; }
  if (o.gives !== null) {
    const t = now - o.gives, down = smooth(clamp(t / 260)), pop = clamp((t - ENDS.pops) / 170), squat = Math.sin(Math.PI * clamp((t - ENDS.pops + 280) / 420));
    s.up *= 1 - down; s.fade *= 1 - down; s.work = 1 + clamp((t - 150) / 550);
    s.tall = (1 + 0.05 * Math.sin(clamp(t / 500) * Math.PI) - 0.2 * squat) * Math.max(0.001, 1 - pop * pop); s.wide = (1 + 0.13 * squat) * Math.max(0.001, 1 - pop * pop);
  }
  if (o.flees !== null) {
    const t = now - o.flees, squat = Math.sin(Math.PI * clamp(t / 420)), off = clamp((t - 340) / 1500);
    if (way > 3) { s.fade = 1 + clamp(t / 1300); s.tall = 1 + 0.06 * Math.sin(Math.PI * clamp(t / 1000)); }
    if (way === 1) { s.fade = 1 + clamp((t - 200) / 1100); s.tall = 1 + 0.07 * Math.sin(Math.PI * clamp(t / 1300)); }
    if (way === 2) { s.up = 0.12 * squat + 17 * off ** 2.2; s.tall = 1 + 0.05 * squat + 0.05 * clamp(off * 4); s.wide = 1 - 0.04 * clamp(off * 4); s.fade = 1; }
    if (way === 3) { s.up = 1.75 * (1 - squat * 0.75) + 22 * off ** 2; s.tall = 1 - 0.2 * squat + 0.3 * smooth(clamp(off * 3)); s.wide = 1 + 0.12 * squat - 0.14 * smooth(clamp(off * 3)); }
  }
  return s;
}

const wingOf = (wood: RareWood) => { const [, a, b, c, d] = LOOKS[wood].leaves as readonly number[]; const wing = (long: number, wide: number, up: number, turn: number, z: number, color: number, from = 0.02) => bare(part(new THREE.ShapeGeometry(wingShape(long, wide)).rotateX(-Math.PI / 2).rotateY(turn).translate(from * Math.cos(turn), up, z - from * Math.sin(turn)), color)); return join([wing(0.44, 0.36, 0, -0.6, 0.06, d!), wing(0.36, 0.26, 0.012, -0.6, 0.06, b!, 0.05), wing(0.62, 0.42, 0.02, 0.5, 0, d!), wing(0.53, 0.31, 0.032, 0.5, 0, a!, 0.06), wing(0.2, 0.09, 0.044, 0.5, 0, LIGHT, 0.26), wing(0.12, 0.08, 0.024, -0.6, 0.06, c!, 0.2)]); };
/** A leaf that lies flat, from its stem at 0 to its tip. */
function wingShape(long: number, wide: number) { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(long * 0.25, wide * 0.75, long * 0.8, wide * 0.7, long, wide * 0.08); s.bezierCurveTo(long * 0.85, -wide * 0.5, long * 0.35, -wide * 0.55, 0, 0); return s; }
const bodyOf = (wood: RareWood) => join([part(put(petal(8, 6), [0, 0, 0.2], [-Math.PI / 2, 0, 0], [0.05, 0.42, 0.05]), LOOKS[wood].bark)]);
const rootOf = (wood: RareWood, i: number) => part(tube([[0, 0.15, 0], [0.16, -0.12, 0], [0.3, -0.42, 0.05 * (i ? 1 : -1)], [0.24 + 0.16 * i, -0.78 - 0.12 * i, 0]], t => 0.17 * (1 - t) ** 0.8 + 0.02, 8, 7), LOOKS[wood].bark);
const ring = (r: number, thick: number) => bare(part(new THREE.TorusGeometry(r, thick, 5, 36).rotateX(Math.PI / 2).scale(1, 0.3, 1), LIGHT));

export class Ways {
  readonly group = new THREE.Group(); private last = 0;
  private made: Record<'left' | 'right' | 'body' | 'root0' | 'root1' | 'ring' | 'hole', Batch> | null = null; private wood: RareWood | null = null;
  /** Where the butterfly with this number has its place: all around the crown as people see it, like the hours of a clock. */
  private spot(o: Own, i: number, now: number) { const a = i / MANY * Math.PI * 2, r = o.size * (2.75 + 0.08 * Math.sin(now / 380 + i * 2.1)); return new THREE.Vector3(o.x, o.y + 4.1 * o.size, o.z).addScaledVector(RIGHT, Math.sin(a) * r).addScaledVector(HIGHER, Math.cos(a) * r * 0.92 + 0.06 * Math.sin(now / 270 + i)).addScaledVector(TO_CAMERA, 2.4); }
  draw(all: readonly Own[], now: number) {
    const o = all[0], way = wayNow(), seconds = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (!o || !way) { this.group.visible = false; return; }
    this.group.visible = true;
    if (this.wood !== o.wood) { this.group.clear(); this.wood = o.wood; const w = wingOf(o.wood); this.made = { right: new Batch(w, true), left: new Batch(w.clone().scale(-1, 1, 1), true), body: new Batch(bodyOf(o.wood)), root0: new Batch(rootOf(o.wood, 0)), root1: new Batch(rootOf(o.wood, 1)), ring: new Batch(ring(1, 0.07), true), hole: new Batch(bare(part(new THREE.CylinderGeometry(1, 1.12, 0.05, 28), 0x4a2f2a))) };
      // The other wing is turned inside out by that.
      const l = this.made.left.shape.index; if (l) { const a = l.array; for (let i = 0; i < a.length; i += 3) { const k = a[i]!; a[i] = a[i + 1]!; a[i + 1] = k; } } else for (const name of Object.keys(this.made.left.shape.attributes)) { const at = this.made.left.shape.getAttribute(name), n = at.itemSize, a = at.array; for (let i = 0; i < a.length; i += 3 * n) for (let k = 0; k < n; k++) { const v = a[i + k]!; a[i + k] = a[i + n + k]!; a[i + n + k] = v; } }
      this.group.add(...Object.values(this.made).map(b => b.group)); }
    const m = this.made!, out: Record<string, THREE.Matrix4[]> = { left: [], right: [], body: [], root0: [], root1: [], ring: [], hole: [] }, s = stanceOf(o, now), M = () => new THREE.Matrix4();
    if (way === 5) this.edge(o, s, now); else if (this.line) this.line.visible = false;
    if (way === 2) this.flock(o, s, now, seconds, out);
    const circle = (y: number, r: number, k = 1) => { if (r > 0.02) out.ring!.push(M().makeTranslation(o.x, o.y + y, o.z).scale(new THREE.Vector3(r, k, r))); };
    if (way === 3 && s.up > 0.03) {
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.3, kick = 0.22 * Math.sin(now / (o.flees !== null ? 60 : 150) + i * 1.9) * Math.min(1, s.up * 2); out[`root${i % 2}`]!.push(M().makeTranslation(o.x + Math.sin(a) * o.r * 0.55, o.y + s.up, o.z + Math.cos(a) * o.r * 0.55).multiply(M().makeRotationY(a - Math.PI / 2)).multiply(M().makeRotationZ(kick)).scale(new THREE.Vector3(1, clamp(0.4 + s.up), 1).multiplyScalar(o.size))); }
      const k = clamp(s.up * 3); out.hole!.push(M().makeTranslation(o.x, o.y + 0.02, o.z).scale(new THREE.Vector3(o.r * 1.5 * k, 1, o.r * 1.5 * k)));
      // It stands on rings of light, which rise under it.
      if (s.up < 3) for (let i = 0; i < 3; i++) { const q = (now / 1100 + i / 3) % 1; circle(0.08 + q * s.up * 0.8, o.r * (1.7 - 0.7 * q) * Math.min(1, s.up * 3) * Math.min(1, (1 - q) * 4), 1 - 0.6 * q); }
    }
    const since = o.flees !== null ? now - o.flees - (way === 1 || way > 3 ? 200 : 340) : o.gives !== null ? now - o.gives - ENDS.pops : -1;
    // Where it stood, the ground answers.
    if (since > 0 && since < 520) { const q = since / 520; circle(0.4, 0.6 + 2.2 * out3(q), 2.2 * (1 - q)); }
    if ((way === 2 || way === 3) && o.knock > 0.02) circle(0.3, 0.5 + 1.5 * (1 - o.knock) * (way === 3 ? 1 : 0), 1.6 * o.knock * (way === 3 ? 1 : 0) + 0.001);
    for (const [key, places] of Object.entries(out)) m[key as keyof typeof m].place(places);
  }
  private line: THREE.Mesh | null = null; private lineOf: Own | null = null;
  /** A line of light around the crown, where it ended before it began to go. It runs out from the top down as the time does. */
  private edge(o: Own, s: Stance, now: number) {
    if (this.lineOf !== o) {
      this.lineOf = o; if (this.line) this.group.remove(this.line);
      const flat = o.crown.map(([x, y, z, r]) => { const at = new THREE.Vector3(x, y, z); return [at.dot(RIGHT), at.dot(HIGHER), r! * 1.12] as const; }), mid = [flat.reduce((n, b) => n + b[0], 0) / flat.length, flat.reduce((n, b) => n + b[1], 0) / flat.length] as const, many = 320;
      const far = Array.from({ length: many }, (_, i) => { const a = i / many * Math.PI * 2, ux = Math.sin(a), uy = Math.cos(a); return Math.max(0.2, ...flat.map(([x, y, r]) => { const dx = x - mid[0], dy = y - mid[1], along = dx * ux + dy * uy, off = Math.abs(dx * uy - dy * ux); return off < r ? along + Math.sqrt(r * r - off * off) : 0; })); });
      const round = far.map((_, i) => [-7, -5, -3, -1, 1, 3, 5, 7].reduce((n, k) => n + far[(i + k + many) % many]! / 8, 0)), at: number[] = [], add = (i: number, k: number) => { const a = (i % many) / many * Math.PI * 2, r = (round[i % many]! + 0.12 + k * 0.075) * o.size, p = new THREE.Vector3().addScaledVector(RIGHT, mid[0] * o.size + Math.sin(a) * r).addScaledVector(HIGHER, mid[1] * o.size + Math.cos(a) * r); at.push(p.x, p.y, p.z); };
      // From the bottom up on both sides, so that it can be drawn only as far as there is time left.
      for (let j = 0; j < many; j++) { const i = j % 2 ? many / 2 - (j + 1) / 2 : many / 2 + j / 2; add(i, -1); add(i + 1, -1); add(i + 1, 1); add(i, -1); add(i + 1, 1); add(i, 1); }
      this.line = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), new THREE.MeshBasicMaterial({ color: LIGHT, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false })); this.line.frustumCulled = false; this.line.renderOrder = 11;
    }
    const line = this.line!; if (!line.parent) this.group.add(line); const k = o.gives !== null ? 1 - clamp((now - o.gives) / 300) : o.flees !== null ? 1 - clamp((now - o.flees) / 350) : clamp(o.faded * 12);
    line.geometry.setDrawRange(0, Math.round(160 * (o.gives !== null ? 1 : 1 - clamp(o.faded))) * 12);
    line.position.set(o.x, o.y, o.z); line.visible = k > 0.01; (line.material as THREE.MeshBasicMaterial).opacity = 0.96 * k * (s.fade > 0.75 ? 0.75 + 0.25 * Math.sin(now / 60) : 1);
  }
  private flock(o: Own, s: Stance, now: number, seconds: number, out: Record<string, THREE.Matrix4[]>) {
    const left = o.gives !== null ? 0 : Math.min(MANY, Math.floor(o.faded * MANY + 0.35)), M = () => new THREE.Matrix4();
    for (let i = 0; i < MANY; i++) {
      const wants = i < left || o.flees !== null ? 1 : 0; o.flown[i] = clamp((o.flown[i] ?? 0) + (wants ? 1 / 0.7 : -1 / 0.38) * seconds);
      const k = o.flown[i]!; let at: THREE.Vector3, size = 1, beats = 95;
      if (o.gives !== null && now - o.gives > ENDS.pops) {
        // Won: all of them burst out of the crown, to every side.
        const t = (now - o.gives - ENDS.pops) / 1000, a = i / MANY * Math.PI * 2 + 0.2; if (t > 1.5) continue;
        at = new THREE.Vector3(o.x, o.y + 3.9 * o.size, o.z).addScaledVector(RIGHT, Math.sin(a) * 3.6 * out3(clamp(t / 1.2))).addScaledVector(HIGHER, Math.cos(a) * 3 * out3(clamp(t / 1.2)) + 0.25 * Math.sin(t * 7 + i)).addScaledVector(TO_CAMERA, 2.4); size = 1 - smooth(clamp((t - 0.9) / 0.6)); beats = 70;
      } else {
        if (k <= 0.01) continue;
        const home = new THREE.Vector3(o.x, o.y + 4.1 * o.size, o.z).addScaledVector(TO_CAMERA, 1.6), to = this.spot(o, i, now), q = smooth(k);
        if (o.flees !== null) { // They take hold of the crown, beat hard and go up with it.
          const pull = smooth(clamp((now - o.flees) / 300)); to.lerp(home.clone().addScaledVector(to.clone().sub(home), 0.8), pull); to.y += s.up + 0.35 * pull; beats = 48;
        }
        at = home.lerp(to, q); at.addScaledVector(HIGHER, Math.sin(q * Math.PI) * 0.5); size = Math.min(1, k * 2.2);
      }
      const flap = 0.25 + 0.85 * (0.5 + 0.5 * Math.sin(now / beats + i * 1.3)), whole = M().makeTranslation(at.x, at.y, at.z).multiply(M().makeBasis(RIGHT, TO_CAMERA, HIGHER.clone().negate())).multiply(M().makeRotationY(0.3 * Math.sin(now / 600 + i * 2.4) - (Math.sin(i / MANY * Math.PI * 2)) * 0.5)).scale(new THREE.Vector3().setScalar(1.6 * size * o.size + 0.001));
      out.body!.push(whole); out.right!.push(whole.clone().multiply(M().makeRotationZ(flap))); out.left!.push(whole.clone().multiply(M().makeRotationZ(-flap)));
    }
  }
}
