// Draws the Mender in the Glowing Deeps, her broken statue in the ruined market, and her yarn for whoever still looks for it.
import * as THREE from 'three';
import type { Game } from '../../game';
import { menderIn, statueIn, yarnLeft } from '../../mender';
import { YARN_AT } from '../../../rules/mender';
import { footingAt } from '../forest/soil';
import { standIn } from '../mender';
import type { FeatureView, Near, Scene } from './scene';

const REACH = 4, FACING = Math.atan2(0.6691, 0.7431);

class MenderScene implements Scene {
  readonly group = new THREE.Group();
  readonly grounded = true;
  private readonly her = standIn('mender'); private readonly statue = standIn('statue'); private readonly yarn = YARN_AT.map(() => standIn('yarn'));
  constructor(private readonly game: Game) { for (const one of [this.her, this.statue, ...this.yarn]) { one.visible = false; one.rotation.y = FACING; this.group.add(one); } }
  frame(now: number, _elapsedMs: number, near?: Near) {
    const { game } = this, at = menderIn(game), left = new Set(yarnLeft(game).map(y => y.i));
    const put = (one: THREE.Group, spot: { x: number; z: number } | null, shows = true) => {
      one.visible = spot !== null && shows && (near?.(spot.x, spot.z, REACH) ?? true);
      if (spot && one.visible) one.position.set(spot.x, footingAt(game.land.map, spot.x, spot.z), spot.z);
    };
    put(this.her, at); put(this.statue, at && statueIn(game));
    this.yarn.forEach((one, i) => put(one, at && YARN_AT[i]!, left.has(i)));
    this.her.scale.y = 1 + 0.015 * Math.sin(now / 700);
  }
}
const nothing = { look: () => null, draw: () => ({}) };
export const mender = { shapes: { mender: nothing, mender_statue: nothing }, live: game => new MenderScene(game) } satisfies FeatureView;
