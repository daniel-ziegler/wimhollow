// Draws the bag pictures of items from their own shapes, with the game's light and lines. paint.mjs opens it.
import * as THREE from 'three';
import type { ItemId } from '../../src/rules/items';
import { INK_VALUES, inkDream, inkFill, inkGlow, inkLine } from '../../src/client/view/ink';
import { ITEM_SHAPES } from '../../src/client/view/items';
import { handLantern } from '../../src/client/view/furniture';
import { lilyPail, pail } from '../../src/client/view/planter';
import { silkPicture } from '../../src/client/view/gear/silk';
import { harvestSickle } from '../../src/client/view/gear/worn';
import { CAN_BE_ROSE } from '../../src/rules/features/rose';
import { MATERIALS } from '../../src/client/makings/matter';
import { roseOf } from '../../src/client/rose';
import { remade } from '../../src/client/view/gear/remade';
import { POSES } from './poses';
import { GEAR_ITEMS, GEAR_RECIPES } from '../../src/rules/gear-items';

/** What has a picture in the bag's style although it is no item. */
const OTHERS: Record<string, () => { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }> = { 'lent-lantern': () => handLantern(true) };

const SIZE = 256, BIG = 4, ROOM = 0.93;
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // The shaders have already made them screen colors.
renderer.setSize(SIZE * BIG, SIZE * BIG, false); renderer.setClearColor(0, 0);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50), fill = inkFill(), dream = inkDream(1), glow = inkGlow(), line = inkLine(), clear = new THREE.MeshBasicMaterial({ colorWrite: false }), chalk = inkLine();
chalk.fragmentShader = chalk.fragmentShader.replace(/void main\(\) \{[^]*$/, 'void main() { o = vec4(1.); }');

/** Pictures of an item that looks different at times, by the name of their file. */
const MORE: Record<string, () => { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }> = {
  pale_silk: () => silkPicture('pale'), blue_silk: () => silkPicture('blue'), violet_silk: () => silkPicture('violet'), golden_silk: () => silkPicture('golden'),
  'harvest_sickle-amber': () => harvestSickle('whet_amber'), 'harvest_sickle-silver': () => harvestSickle('whet_silver'), 'pail-full': () => ({ solid: pail(1) }), 'pail_lily-full': () => ({ solid: lilyPail(1) }) };
// Weapons of rose quartz, recolored as in people's hands (`madeOf` in view/people.ts).
for (const item of CAN_BE_ROSE) MORE[`${item}-rose`] = () => { const { solid, glow } = ITEM_SHAPES[item](), of = (shape?: THREE.BufferGeometry) => shape && remade(shape, item !== 'harvest_sickle' && item !== 'ramhorn_bow', MATERIALS[roseOf(item)].colors, item === 'ramhorn_bow'); return { solid: of(solid), glow: of(glow) }; };
const shapeOf = (item: ItemId) => (OTHERS[item] ?? MORE[item] ?? ITEM_SHAPES[item])();

/** `outlined`: only white lines, for a recipe that nobody has made yet. */
function draw(item: ItemId, outlined: boolean, /** Lying flat with its handle on the left, for the patchwork. */ flat = false): string {
  const { solid, glow: bright } = shapeOf(item), { turn = [0, 0, 0], from = 0.3 } = POSES[item] ?? POSES[item.split('-')[0] as ItemId] ?? {}, group = new THREE.Group(), scene = new THREE.Scene();
  for (const [shape, paint] of [[solid, item === 'moonwood_lantern' ? dream : fill], [bright, glow]] as const) if (shape) group.add(new THREE.Mesh(shape, outlined ? clear : paint), new THREE.Mesh(shape, outlined ? chalk : line));
  group.rotation.set(flat ? 0 : turn[0], flat ? 0.2 : turn[1], flat ? -Math.PI / 2 : turn[2], 'ZXY'); scene.add(group); group.updateMatrixWorld(true);
  camera.position.set(0, Math.sin(from), Math.cos(from)).multiplyScalar(10); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  // As big as fits.
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const shape of [solid, bright]) if (shape) { const at = shape.getAttribute('position'); for (let i = 0; i < at.count; i++) box.expandByPoint(v.fromBufferAttribute(at, i).applyMatrix4(group.matrixWorld).applyMatrix4(camera.matrixWorldInverse)); }
  const { x: w, y: h } = box.getSize(v), half = Math.max(w, h) / 2 / ROOM, { x, y } = box.getCenter(new THREE.Vector3());
  Object.assign(camera, { left: x - half, right: x + half, top: y + half, bottom: y - half }); camera.updateProjectionMatrix();
  INK_VALUES.uLine.value = half * 2 / SIZE * (outlined ? 4 : 2.3);
  renderer.render(scene, camera);
  let from2: HTMLCanvasElement = renderer.domElement;
  if (flat) {
    // Only as high as it is, and 480 points long.
    const all = document.createElement('canvas'), n = all.width = all.height = SIZE * BIG, g = all.getContext('2d')!; g.drawImage(from2, 0, 0);
    const { data } = g.getImageData(0, 0, n, n); let left = n, right = 0, top = n, bottom = 0;
    for (let i = 0; i < n * n; i++) if (data[i * 4 + 3]! > 8) { const px = i % n, py = Math.floor(i / n); left = Math.min(left, px); right = Math.max(right, px + 1); top = Math.min(top, py); bottom = Math.max(bottom, py + 1); }
    const out = document.createElement('canvas'); out.width = 480; out.height = Math.round((bottom - top) / (right - left) * 480);
    const to = out.getContext('2d')!; to.imageSmoothingQuality = 'high'; to.drawImage(all, left, top, right - left, bottom - top, 0, 0, out.width, out.height);
    return out.toDataURL('image/webp', 0.9);
  }
  for (let s = SIZE * BIG / 2; s >= SIZE; s /= 2) { const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(from2, 0, 0, s, s); from2 = c; }
  return from2.toDataURL('image/webp', 0.9);
}
Object.assign(window, { draw, weigh: (item: ItemId) => { const t = performance.now(), { solid, glow } = shapeOf(item); return [Math.round(performance.now() - t), ((solid?.index?.count ?? 0) + (glow?.index?.count ?? 0)) / 3]; } });

Object.assign(window, { all: [GEAR_ITEMS, GEAR_RECIPES] });
