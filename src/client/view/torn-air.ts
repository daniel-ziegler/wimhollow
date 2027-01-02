// The air behind whoever shoots forward: a dash, or the rush of the spear. It tears open in streaks and comes apart by itself.
import * as THREE from 'three';
import { Ether, GUST_LASTS } from './ether';
import { FACING } from './features/combat';

/** In seconds: how long it takes to come apart. */
const AGES = 0.34;
/** In tiles: its strip ends so far in front of them, because it fades toward its end (view/ether.ts) and is to be bright right behind their back. */
const AHEAD = 0.8;
const eye = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3();
/** Those that nobody uses at the moment. */
const spare: Ether[] = [];

/** wide: to each side, in tiles. much: how strongly it shows, from 0 to 1. over: how far it is gone, from 0 to 1. speed: of the person, in tiles a second. glow and core: its two colors. */
export interface Tearing { wide: number; much: number; over: number; now: number; speed: number; glow: string; core: string; high?: number }

export class TornAir {
  private readonly air = spare.pop() ?? new Ether('gust', 1);
  private readonly seed = Math.random() * 50;
  constructor(private readonly group: THREE.Group) { group.add(this.air.mesh); }
  hide() { this.air.mesh.visible = false; }
  /** One picture of it, from where they began to where they are. */
  show(began: { x: number; z: number }, is: { x: number; z: number }, { wide, much, over, now, speed, glow, core, high = 0.45 }: Tearing) {
    const dx = is.x - began.x, dz = is.z - began.z, far = Math.hypot(dx, dz);
    this.hide(); if (far <= 0.1) return;
    // Each part of it tears and fades by how long ago they came through there, and at the end all of it does so quickly.
    this.air.show(from.set(began.x, high, began.z), to.set(is.x + dx / far * AHEAD, high, is.z + dz / far * AHEAD), wide, eye.set(0, 0, -1).applyQuaternion(FACING), { much: much * (1 - over), seed: this.seed, now, on: far, speed: Math.max(0.5, speed) * (1 - 0.5 * over) * AGES / GUST_LASTS, glow, core });
  }
  end() { this.hide(); this.group.remove(this.air.mesh); spare.push(this.air); }
}
