// Lets a figure go from one move into the next without a jump. Each move of an enemy is drawn by itself, from its own beginning, so wherever one was broken off
// or the next begins in another pose, every part was somewhere else from one picture to the next. Here each part keeps how far off it was and loses that
// within a few pictures, so no figure has to care what came before.
import * as THREE from 'three';

interface Part { node: THREE.Object3D; /** As the figure itself set it, without what is added here. */ at: THREE.Vector3; turn: THREE.Euler; size: THREE.Vector3; /** How far off it still is. */ off: THREE.Vector3; twist: THREE.Quaternion; grow: THREE.Vector3; /** Only just added. */ fresh?: boolean; was: boolean }
const NONE = new THREE.Quaternion(), Q = new THREE.Quaternion();
/** After this many times `soft` nothing of it is left to see. */
const OVER = 5;

export class Settle {
  private readonly parts: Part[] = [];
  private key = ''; private t = 0; private age = Infinity; private soft = 1; private known = false; /** Whether its parts stand somewhere else just now than the figure put them. */ private moved = false;
  /** figure: with all its parts, before anything that isn't a part of it is added. */
  constructor(private readonly figure: THREE.Object3D, /** Whether the pose sets the figure itself too. */ itself = true, /** Only these, if not all of it. */ only?: readonly THREE.Object3D[], /** What did this for the same figure until now, while it held something else. */ before?: Settle) {
    const add = (node: THREE.Object3D) => void this.parts.push({ node, at: new THREE.Vector3(), turn: new THREE.Euler(), size: new THREE.Vector3(), off: new THREE.Vector3(), twist: new THREE.Quaternion(), grow: new THREE.Vector3(), was: false });
    if (only) only.forEach(add); else figure.traverse(node => { if (node.matrixAutoUpdate && (itself || node !== figure)) add(node); });
    if (before) this.goesOn(before);
  }
  /** Goes on from where the other one left the parts that both have. What is new begins where it should. */
  private goesOn(before: Settle) {
    for (const old of before.parts) {
      const i = this.parts.findIndex(p => p.node === old.node);
      if (i >= 0) this.parts[i] = old; else if (before.moved) { old.node.position.copy(old.at); old.node.rotation.copy(old.turn); old.node.scale.copy(old.size); }
    }
    for (const p of this.parts) if (!before.parts.includes(p)) { p.at.copy(p.node.position); p.turn.copy(p.node.rotation); p.size.copy(p.node.scale); p.twist.identity(); p.fresh = true; }
    this.key = before.key; this.t = before.t; this.age = before.age; this.soft = before.soft; this.known = before.known; this.moved = before.moved;
  }
  /** key: what it does, and t for how long, in milliseconds. soft: how long most of the way takes then, in milliseconds. pose: sets the figure as it should be. */
  pose(key: string, t: number, soft: number, seconds: number, pose: () => void) {
    const begins = this.known && (key !== this.key || t < this.t - 40), { moved } = this;
    this.key = key; this.t = t; this.known = true;
    if (!begins && !moved) { pose(); return; }
    // Where they were seen last, and then back to what the figure knows, because some of it goes on from there.
    if (begins) for (const p of this.parts) { p.off.copy(p.node.position); p.twist.copy(p.node.quaternion); p.grow.copy(p.node.scale); p.was = p.node.visible && !p.fresh; p.fresh = false; }
    if (moved) for (const { node, at, turn, size } of this.parts) { node.position.copy(at); node.rotation.copy(turn); node.scale.copy(size); }
    pose();
    if (begins) { this.age = 0; this.soft = soft; }
    this.age += seconds * 1000; this.moved = this.age < OVER * this.soft;
    if (!this.moved) return;
    const left = Math.exp(-this.age / this.soft);
    for (const p of this.parts) {
      const { node, at, turn, size, off, twist, grow } = p;
      at.copy(node.position); turn.copy(node.rotation); size.copy(node.scale);
      if (begins) {
        // Whatever was hidden begins where it should.
        if (p.was && node.visible) { off.sub(node.position); twist.multiply(Q.copy(node.quaternion).invert()); grow.sub(node.scale); } else { off.set(0, 0, 0); twist.identity(); grow.set(0, 0, 0); }
        // Where the whole figure stands in the world is up to the rules.
        if (node === this.figure) off.x = off.z = 0;
      }
      node.position.addScaledVector(off, left); node.scale.addScaledVector(grow, left);
      node.quaternion.premultiply(Q.slerpQuaternions(NONE, twist, left));
    }
  }
}

/** A turn that is worked out anew in each picture and can suddenly come out quite different, such as a hand that lets go of one thing and takes another. It goes there within a few pictures instead. */
export class Steady {
  private readonly goal = new THREE.Quaternion(); private readonly shown = new THREE.Quaternion(); private readonly off = new THREE.Quaternion(); private left = 0; private known = false;
  /** most: what it may turn from one picture to the next before that counts as sudden, in radians. soft: how long most of the way takes then, in milliseconds. */
  constructor(private readonly most = 0.6, private readonly soft = 35) {}
  /** Changes `turn` to what should show. */
  to(turn: THREE.Quaternion, seconds: number) {
    if (this.known && this.goal.angleTo(turn) > this.most) { this.off.copy(this.shown).multiply(Q.copy(turn).invert()); this.left = 1; }
    this.goal.copy(turn); this.known = true; this.left *= Math.exp(-seconds * 1000 / this.soft);
    if (this.left > 0.01) turn.premultiply(Q.slerpQuaternions(NONE, this.off, this.left));
    this.shown.copy(turn); return turn;
  }
}

/** Says who a figure is, so that `npm run stirs` can follow it. bones: what moves a skin, if it isn't made of parts. */
export function known<T extends THREE.Object3D>(figure: T, who: string, bones?: readonly THREE.Object3D[]): T { figure.userData.moves = who; if (bones) figure.userData.bones = bones; return figure; }
