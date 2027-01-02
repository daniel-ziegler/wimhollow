// Draws the Mender in the Glowing Deeps, her broken statue in the ruined market, her yarn for whoever still looks for it, and the light that she gives. Their shapes come in files of their own once someone is near.
import * as THREE from 'three';
import type { Game } from '../../game';
import { isTalking, menderIn, showMender, statueIn, yarnLeft } from '../../mender';
import { mistOf } from '../../mist';
import { YARN_AT } from '../../../rules/mender';
import { footingAt } from '../forest/soil';
import { Mender, pieceOf, SIZE, TURNED } from '../mender';
import { LAMPLIGHT, type Lamp } from '../sky';
import { RollingLights } from './mender-light';
import type { FeatureView, Near, Scene } from './scene';

/** In tiles: how close someone is when a file is fetched, how far the shapes reach with their shadow, and from how close she looks up. */
const COMES = 60, REACH = 5, LOOKS = 7.5;
/** Toward the camera, and how her feet are turned. Her figure stands this far in front of the middle of what people walk around, along her own way. */
const FACING = Math.atan2(0.6691, 0.7431), FEET = FACING + TURNED, FORWARD = 0.45, ON = { x: Math.sin(FEET) * FORWARD, z: Math.cos(FEET) * FORWARD };
/** The middle of her shell's coil, which glows a little, from her place. */
const COIL = { x: ON.x - 1.15 * Math.cos(FEET) - 0.67 * Math.sin(FEET), z: ON.z + 1.15 * Math.sin(FEET) - 0.67 * Math.cos(FEET) };

/** How large her lost yarn is. Taking one: how long its hop to you takes, in milliseconds, and from how far away it still hops, in tiles. */
const YARN = 1.25, HOP_MS = 420, NEAR_YOU = 7;

class MenderScene implements Scene {
  readonly group = new THREE.Group();
  readonly grounded = true;
  lamps: readonly Lamp[] = [];
  private readonly her = new Mender(); private statue: THREE.Group | null = null; private readonly yarn: (THREE.Group | null)[] = YARN_AT.map(() => null);
  /** Since when each strand is on its way to you. */
  private readonly hops: (number | null)[] = YARN_AT.map(() => null);
  private readonly lights: RollingLights;
  constructor(private readonly game: Game) {
    const { group } = this.her; group.rotation.y = FEET; group.scale.setScalar(SIZE); group.visible = false; this.lights = new RollingLights(game);
    this.group.add(group, this.lights.group); showMender(game, group);
  }
  frame(now: number, elapsedMs: number, near?: Near) {
    const { game, her } = this, at = menderIn(game), me = game.position, far = (spot: { x: number; z: number }) => Math.hypot(spot.x - me.x, spot.z - me.z), sees = (spot: { x: number; z: number }) => near?.(spot.x, spot.z, REACH) ?? true;
    const stand = (one: THREE.Group, x: number, z: number, by = { x: 0, z: 0 }) => one.position.set(x + by.x, footingAt(game.land.map, x, z), z + by.z);
    this.lamps = []; this.lights.group.visible = at !== null;
    if (!at) { her.group.visible = false; if (this.statue) this.statue.visible = false; return; }
    this.lights.frame(mistOf(game), now, elapsedMs);
    const shows = her.group.visible = far(at) < COMES && her.load() && sees(at);
    if (shows) {
      stand(her.group, at.x, at.z, ON);
      const way = Math.atan2(me.x - her.group.position.x, me.z - her.group.position.z) - FEET, talks = isTalking(game);
      her.frame(now, far(at) < LOOKS || talks ? Math.atan2(Math.sin(way), Math.cos(way)) : null, talks);
      this.lamps = [{ x: at.x + COIL.x, y: 1.2, z: at.z + COIL.z, wide: 3.4, color: LAMPLIGHT.gold }];
    }
    const spot = statueIn(game), comes = far(spot) < COMES;
    if (comes && !this.statue) { this.statue = pieceOf('statue', 'statue'); if (this.statue) { this.statue.rotation.y = FEET; this.statue.scale.setScalar(SIZE); this.group.add(this.statue); } }
    if (this.statue) { this.statue.visible = comes && sees(spot); if (this.statue.visible) stand(this.statue, spot.x, spot.z, ON); }
    const left = yarnLeft(game);
    YARN_AT.forEach((place, i) => {
      const lies = left.some(y => y.i === i) && far(place) < COMES;
      if (lies && !this.yarn[i]) { const one = this.yarn[i] = pieceOf('yarn', 'yarn'); if (one) { one.rotation.y = FACING + i * 2.1; one.scale.setScalar(YARN); this.group.add(one); } }
      const one = this.yarn[i];
      if (!one) return;
      // Taken, it hops to you like everything else that people pick up.
      if (one.visible && !lies && !this.hops[i] && far(place) < NEAR_YOU) this.hops[i] = now;
      const s = this.hops[i] ? (now - this.hops[i]!) / HOP_MS : 1;
      if (s < 1) {
        const from = footingAt(game.land.map, place.x, place.z), to = footingAt(game.land.map, me.x, me.z), k = s * s;
        one.position.set(place.x + (me.x - place.x) * k, from + (to - from) * k + Math.sin(s * Math.PI * 0.75) * 0.95, place.z + (me.z - place.z) * k);
        one.rotation.y = FACING + i * 2.1 + s * 5; one.scale.setScalar(YARN * (1 - k * 0.7)); one.visible = true;
        return;
      }
      one.visible = lies && sees(place); if (one.visible) stand(one, place.x, place.z);
    });
  }
}
const nothing = { look: () => null, draw: () => ({}) };
export const mender = { shapes: { mender: nothing, mender_statue: nothing }, live: game => new MenderScene(game) } satisfies FeatureView;
