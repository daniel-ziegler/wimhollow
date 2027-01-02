// Draws Ondalo at the end of the river. Its shape is made a little at a time once someone comes toward it, and it only moves while it shows.
import * as THREE from 'three';
import type { Game } from '../../game';
import { showTrader, traderIn } from '../../trader';
import { footingAt } from '../forest/soil';
import { GLASS_AT, Ondalo, sample } from '../ondalo';
import type { Lamp } from '../sky';
import type { FeatureView, Near, Scene } from './scene';

/** The light of Ondalo's sea glass: mint, but so pale that the red robe is still red at night. */
const SEAFOAM = [0.84, 1.06, 0.84] as const;
/** How close someone is when its shape begins to be made, in tiles, and for how many milliseconds of each picture. A canoe takes four seconds from there. */
const COMES = 60, MAKES_MS = 4;
/** It looks down the screen. */
const FACING = Math.atan2(0.6691, 0.7431);
/** How far it reaches around its middle, with its shadow. */
const REACH = 4;

class TraderScene implements Scene {
  readonly group = new THREE.Group();
  /** footingAt has the height of the ground in it. */
  readonly grounded = true;
  lamps: readonly Lamp[] = [];
  private readonly figure = new Ondalo();
  constructor(private readonly game: Game) { this.group.add(this.figure.group); this.figure.group.rotation.y = FACING; this.figure.group.visible = false; showTrader(game, this.figure.group); }
  first() { return sample(); }
  frame(now: number, _elapsedMs: number, near?: Near) {
    const at = traderIn(this.game), { figure } = this, { group } = figure, me = this.game.position;
    if (at && !figure.whole && Math.hypot(at.x - me.x, at.z - me.z) < COMES) figure.make(MAKES_MS);
    group.visible = at !== null && figure.whole && (near?.(at.x, at.z, REACH) ?? true);
    if (!at || !group.visible) { this.lamps = []; return; }
    group.position.set(at.x, footingAt(this.game.land.map, at.x, at.z), at.z);
    figure.frame(now);
    const c = Math.cos(FACING), s = Math.sin(FACING);
    this.lamps = [{ x: at.x + GLASS_AT.x * c + GLASS_AT.z * s, y: 1.2, z: at.z + GLASS_AT.z * c - GLASS_AT.x * s, wide: 3, color: SEAFOAM }];
  }
}

export const trader = { shapes: { trader: { look: () => null, draw: () => ({}) } }, live: game => new TraderScene(game) } satisfies FeatureView;
