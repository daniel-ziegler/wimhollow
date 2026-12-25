import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Batch, cullBatches } from '../src/client/view/ink';
import { part } from '../src/client/view/shapes';
import { SKY } from '../src/client/view/sky';

const at = (x: number, z: number, y = 0) => new THREE.Matrix4().makeTranslation(x, y, z);

/** A picture 20 tiles wide and 10 high, seen straight from above, so that x goes right and z goes down. */
function picture() {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-10, 10, 5, -5, 1, 100), batch = new Batch(part(new THREE.BoxGeometry(1, 1, 1), 0xffffff));
  camera.position.set(0, 50, 0); camera.up.set(0, 0, -1); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  scene.add(batch.group);
  const drawn = () => {
    scene.updateMatrixWorld(); cullBatches(scene, camera);
    const mesh = batch.group.children[0] as THREE.InstancedMesh, m = new THREE.Matrix4();
    return mesh.visible ? Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return [m.elements[12], m.elements[14]]; }) : [];
  };
  return { batch, drawn };
}

describe('leaving out what is off the picture', () => {
  it('draws only the copies that show, in their order', () => {
    const { batch, drawn } = picture();
    batch.place([at(0, 0), at(40, 0), at(-9, 4), at(0, 30), at(10.3, 0)]);
    expect(drawn()).toEqual([[0, 0], [-9, 4], [expect.closeTo(10.3), 0]]);
  });

  it('brings a copy back when its group or the copy itself moves into the picture', () => {
    const { batch, drawn } = picture();
    batch.place([at(40, 0)]);
    expect(drawn()).toEqual([]);
    batch.group.position.x = -40;
    expect(drawn()).toEqual([[40, 0]]);
    batch.group.position.x = 0;
    expect(drawn()).toEqual([]);
    batch.place([at(3, 0)]);
    expect(drawn()).toEqual([[3, 0]]);
  });

  it('keeps something high up whose shadow falls into the picture', () => {
    const { batch, drawn } = picture(), sun = SKY.uToSun.value, high = 12;
    // Off the left or right edge, on the side of the sun, so that its shadow lands in the middle.
    const x = sun.x / sun.y * high, z = sun.z / sun.y * high;
    batch.place([at(x * 2, z * 2, high * 2), at(-x * 2, -z * 2, high * 2)]);
    expect(Math.max(Math.abs(x * 2) - 10, Math.abs(z * 2) - 5)).toBeGreaterThan(1);
    expect(drawn()).toHaveLength(1);
  });

  it('has room for more copies later', () => {
    const { batch, drawn } = picture();
    batch.place([at(0, 0)]); drawn();
    batch.place(Array.from({ length: 50 }, (_, i) => at((i % 10) - 5, Math.floor(i / 10) - 2)));
    expect(drawn()).toHaveLength(50);
  });
});
