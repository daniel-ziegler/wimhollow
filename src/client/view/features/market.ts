// The moon door in the cliff: once somebody puts the moon piece into it, the moon lights up and the slab sinks into the ground. What lies behind it is drawn by view/market/.
import { hasMender } from '../../../rules/mender';
import * as THREE from 'three';
import { doorSpot } from '../../market-place';
import { clamp } from '../../../rules/numbers';
import type { Game } from '../../game';
import { moonDoor } from '../../market';
import { mistOf } from '../../mist';
import { Slab, SINKS } from '../market/door';
import { hasMarketGround } from '../market/heights';
import { TempleWay } from '../market/temple-way';
import { LAMPLIGHT, type Lamp } from '../sky';
import type { FeatureView, Near, Scene } from './scene';

/** Milliseconds: how long the moon takes to light up, when the slab begins to sink, and how long that takes. */
const LIGHTS = 500, WAITS = 700, TAKES = 2200;
const REACH = 5;

class MoonDoorScene implements Scene {
  readonly group = new THREE.Group();
  readonly grounded = true;
  lamps: readonly Lamp[] = [];
  readonly nudge = { x: 0, z: 0 };
  private slab: Slab | null = null;
  /** When it was opened, if you saw that, and whether it was shut when you last looked. */
  private opened: number | null = null;
  private shut = false;
  private get spot() { return doorSpot(); }
  private way: TempleWay | null = null;
  constructor(private readonly game: Game) {}
  welcome() { this.opened = null; this.shut = false; }
  frame(now: number, _elapsedMs: number, near?: Near) {
    const door = moonDoor(this.game), { spot, nudge } = this, shows = door !== null && (near?.(spot.x, spot.z, REACH) ?? true);
    this.lamps = []; nudge.x = nudge.z = 0; if (this.slab) this.slab.mesh.visible = shows;
    const { market } = this.game.land.map;
    if (market === 'large' && door?.state.open === true) { if (!this.way) this.group.add((this.way = new TempleWay()).group); this.way.frame(now, this.game.me?.shown, hasMarketGround(), mistOf(this.game).waits && !hasMender(this.game.land.map)); } else if (this.way) this.way.group.visible = false;
    if (!door) return;
    if (door.state.open !== true) { this.shut = true; this.opened = null; } else if (this.shut) { this.shut = false; this.opened = now; }
    if (!shows) return;
    if (!this.slab) { this.slab = new Slab(); this.group.add(this.slab.mesh); }
    const ms = door.state.open !== true ? 0 : this.opened === null ? Infinity : now - this.opened, t = clamp((ms - WAITS) / TAKES), glow = clamp(ms / LIGHTS);
    // It starts slowly, and shakes a little all the way.
    this.slab.set(SINKS * t * t * (2 - t), glow);
    if (t > 0 && t < 1) { nudge.x = Math.sin(now / 21) * 0.018; nudge.z = Math.sin(now / 17) * 0.018; }
    if (glow > 0 && t < 1) this.lamps = [{ x: spot.x + 0.8, y: 1.6 * (1 - t), z: spot.z + 0.9, wide: 4 * glow * (1 - t), color: LAMPLIGHT.gold }];
  }
}
/** The slab isn't drawn as a thing, because it is a picture of its own. */
export const market = { shapes: { moon_door: { look: () => null, draw: () => ({}) } }, live: game => new MoonDoorScene(game) } satisfies FeatureView;
