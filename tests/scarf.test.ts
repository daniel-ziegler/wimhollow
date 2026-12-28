import { expect, it } from 'vitest';
import * as THREE from 'three';
import { Cloth } from '../src/client/view/cloth';
import { explorer, outfitOf } from '../src/client/view/explorer';

it.each([33.3, 16.7, 8.3, 6.94, 4.17, 1.5])('the scarf hangs still soon after they stop, with a picture every %f ms', ms => {
  const shapes = explorer(outfitOf(0xff5533)), dt = ms / 1000;
  for (const turns of [0, 3, -3, 15]) {
    const group = new THREE.Group(), up = new THREE.Group(), cloth = new Cloth(shapes, 'pointed');
    group.scale.setScalar(0.03); group.add(up);
    let turn = 0, sway = 0, stride = 0;
    const go = (seconds: number, walks: boolean) => {
      let far = 0;
      for (let left = seconds; left > 0; left -= dt) {
        const was = cloth.ends.map(end => end.clone());
        sway += ((walks ? 1 : 0) - sway) * Math.min(1, dt * 12); stride += dt * 13 * sway;
        if (walks) { group.position.x += 3.4 * dt; turn += turns * dt; }
        up.rotation.y = turn; cloth.move(group, up, { seconds: dt, stride, sway, ahead: walks ? 1 : 0, side: 0, turn });
        far += Math.max(...cloth.ends.map((end, i) => end.distanceTo(was[i]!)));
      }
      return far;
    };
    go(0.5, false); go(1, true); go(1.2, false);
    expect(go(1, false)).toBeLessThan(1); // of the 42 that they are tall
  }
});
