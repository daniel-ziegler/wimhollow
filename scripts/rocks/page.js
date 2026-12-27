// The pictures of rocks: every clump of the forest, the stones along the shore, the bag's picture of stones to pick up, the path's flat stones, the stones of the ruin, and the rocks and water of the waterfall.
import * as THREE from 'three';
import { ACROSS_SHEET, CLUMPS, DOWN_SHEET, GREATS, HALF, HOLLOW_CLUMPS, MIDDLE_UP, SHORE } from '../../src/client/view/forest/rocks';
import { falls, fallsDepth, spring, springDepth, water } from './falls.js';
import { boulders, feet } from './feet.js';
import { BLUE, GREEN, paintRock, SMALL } from './rock.js';
import { ring } from './ring.js';
import { floor, tablet, walls } from './ruin.js';
import { ids, slabs } from './slab.js';

const from = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(50), THREE.MathUtils.degToRad(42)), TWICE = 2;
/** Draws groups, each in a box of the picture. wide and tall say how many tiles a box shows, and lift how far up its middle is. */
function sheet(boxes, columns, rows, [w, h], [wide, tall], lift) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), camera = new THREE.OrthographicCamera(-wide / 2, wide / 2, tall / 2, -tall / 2, 0.1, 100);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shader has already made them screen colors
  renderer.setSize(columns * w * TWICE, rows * h * TWICE, false); renderer.setClearColor(0, 0); renderer.setScissorTest(true);
  camera.position.copy(from).multiplyScalar(20); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); camera.position.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), lift);
  boxes.forEach((group, i) => {
    const scene = new THREE.Scene(), box = [(i % columns) * w * TWICE, (rows - 1 - Math.floor(i / columns)) * h * TWICE, w * TWICE, h * TWICE];
    scene.add(group); renderer.setViewport(...box); renderer.setScissor(...box); renderer.render(scene, camera);
  });
  const small = document.createElement('canvas'); small.width = columns * w; small.height = rows * h;
  const g = small.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, small.width, small.height);
  return small;
}
const group = parts => { const all = new THREE.Group(); all.add(...parts); return all; };
const clump = (rocks, moss) => group(rocks.map(r => paintRock(r, { moss, spread: 0.06, beside: rocks.filter(b => b !== r) })));
/** Lies under a picture without holes, in the color of stone in the shade. */
const backed = canvas => { const g = canvas.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#716a7a'; g.fillRect(0, 0, canvas.width, canvas.height); return canvas; };

const PILE = [{ size: [0.3, 0.27, 0.26], seed: 427, turn: 1.4, chips: 4, ledges: 0, x: -0.08, z: -0.12, moss: 0.29 }, { size: [0.19, 0.17, 0.17], seed: 440, turn: 3, chips: 4, ledges: 0, x: 0.3, z: 0.02 }, { size: [0.14, 0.12, 0.13], seed: 453, turn: 5, chips: 3, ledges: 0, x: 0.02, z: 0.31 }];
window.pictures = {
  slabs, ids, walls, floor, tablet, falls, fallsDepth, spring, springDepth, water, feet, boulders, ring,
  rocks: () => backed(sheet([...CLUMPS.map(c => clump(c, GREEN)), ...HOLLOW_CLUMPS.map(i => clump(CLUMPS[i], BLUE)), ...GREATS.map(c => clump(c, GREEN))], ACROSS_SHEET, DOWN_SHEET, [512, 512], [HALF * 2, HALF * 2], MIDDLE_UP)),
  shore: () => sheet(SHORE.map(r => paintRock(r, { rim: 0.008 })), 4, 1, [192, 176], [0.6, 0.55], 0.06),
  stone: () => sheet([group(PILE.map(r => paintRock(r, { look: SMALL, rim: 0.007, beside: PILE.filter(b => b !== r) })))], 1, 1, [256, 256], [0.8, 0.8], 0.05),
};
