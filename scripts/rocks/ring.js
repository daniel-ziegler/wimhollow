// The stones of a shrine, with the paint of the ruin's: every stone of client/view/shrine/ring.ts as it stands and as it lies later, each in a cell of its own, and all of them again with the blue moss of the Hollow.
import * as THREE from 'three';
import { LOOK_FROM, RIGHT, UP } from '../../src/client/view/ruin/picture';
import { ROUND } from '../../src/client/view/ruin/stones';
import { CELL, COLUMNS, markShape, ringStones, ROWS, SHARP } from '../../src/client/view/shrine/ring';
import { BLUE, GREEN, LOOK, V } from './rock.js';
import { cracksOf, paint, surface } from './ruin.js';

const TWICE = 2;
export function ring() {
  const side = Math.round(CELL * SHARP), px = side * TWICE, renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), stones = ringStones();
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shader has already made them screen colors
  renderer.setSize(COLUMNS * px, ROWS * px, false); renderer.setClearColor(0, 0); renderer.setScissorTest(true);
  const placeOf = ({ stone }, pose) => stone.spot.clone().applyMatrix4(pose), sizeOf = ({ half }) => Math.cbrt(half.x * half.y * half.z);
  stones.forEach((one, i) => one.views.forEach(({ pose, cell: [column, row, wide] }, view) => {
    const { cut, half, look } = one.stone, q = new THREE.Quaternion().setFromRotationMatrix(pose), at = placeOf(one, pose), turned = list => list.map(([x, y, z, d]) => [...V(x, y, z).applyQuaternion(q).toArray(), d]);
    const big = Math.max(0.12, sizeOf(one.stone) * 0.65 + Math.max(half.x, half.z) * 0.35), shape = { planes: turned(cut.planes), ledges: cut.ledges.map(l => turned(l)) }, g = surface(shape, half, q, 34, ROUND / big), splits = cracksOf(shape, big, look.rolls ?? []);
    // Its neighbors keep the sun off it, as far as round shapes of their size do.
    const near = view ? [] : stones.filter(s => s !== one && s.at !== null).map(s => ({ at: placeOf(s, s.views[0].pose).sub(at), far: placeOf(s, s.views[0].pose).distanceTo(at), size: V(1, 1, 1).multiplyScalar(sizeOf(s.stone) * 0.78) })).filter(n => n.far < 0.95).sort((a, b) => a.far - b.far).slice(0, 5);
    const camera = new THREE.OrthographicCamera(-CELL * wide / 2, CELL * wide / 2, CELL / 2, -CELL / 2, 0.1, 40);
    camera.matrixAutoUpdate = false; camera.matrix.makeBasis(RIGHT, UP, LOOK_FROM).setPosition(LOOK_FROM.clone().multiplyScalar(20)); camera.updateMatrixWorld(true);
    [GREEN, BLUE].forEach((green, k) => {
      const scene = new THREE.Scene();
      for (const p of paint(shape, { big, up: at.y, seed: look.seed, moss: look.moss, splits, own: look.tone, lift: 0.03, look: LOOK, solid: false, green, near })) scene.add(new THREE.Mesh(g, p));
      // The mark, cut into its front. The light of the ring fills it.
      if (one.mark) for (const [size, color, out] of [[1.28, 0xcdbfae, 0.004], [1.16, 0x453f50, 0.006]]) {
        const cutIn = new THREE.Mesh(new THREE.ShapeGeometry(markShape(size)), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHex(color, THREE.LinearSRGBColorSpace) })), holder = new THREE.Group();
        holder.matrixAutoUpdate = false; holder.matrix.makeTranslation(-at.x, -at.y, -at.z).multiply(pose).multiply(one.mark); cutIn.position.set(size > 1.2 ? 0.004 : 0, size > 1.2 ? -0.005 : 0, out); holder.add(cutIn); scene.add(holder);
      }
      const box = [column * px, (ROWS - 1 - row - k * ROWS / 2) * px, wide * px, px];
      renderer.setViewport(...box); renderer.setScissor(...box); renderer.render(scene, camera);
    });
  }));
  const small = document.createElement('canvas'); small.width = COLUMNS * side; small.height = ROWS * side;
  const g = small.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, small.width, small.height);
  return small;
}
