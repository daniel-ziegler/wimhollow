// The small line over an enemy with a tier or traits that says what it is, such as "Beefy Veteran Imp".
import * as THREE from 'three';

/** In tiles, and how finely it is painted. */
const HIGH = 0.28, PIXELS = 48;
const known = new Map<string, { shape: THREE.PlaneGeometry; paint: THREE.MeshBasicMaterial }>();

/** Everyone with the same name shares its picture. */
export function nameLine(text: string): THREE.Mesh {
  let line = known.get(text);
  if (!line) {
    const canvas = document.createElement('canvas'), font = `800 ${PIXELS * 0.72}px Nunito, ui-rounded, sans-serif`, pen = canvas.getContext('2d')!;
    pen.font = font; canvas.width = Math.ceil(pen.measureText(text).width) + 16; canvas.height = PIXELS;
    // A canvas forgets its pen when its size changes.
    pen.font = font; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
    pen.lineWidth = 9; pen.strokeStyle = '#1d1830'; pen.strokeText(text, canvas.width / 2, PIXELS * 0.53);
    pen.fillStyle = '#fff3d6'; pen.fillText(text, canvas.width / 2, PIXELS * 0.53);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    known.set(text, line = { shape: new THREE.PlaneGeometry(HIGH * canvas.width / PIXELS, HIGH), paint: new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }) });
  }
  const mesh = new THREE.Mesh(line.shape, line.paint);
  mesh.renderOrder = 6;
  return mesh;
}
