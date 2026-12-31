// A small hand, like the pointer of a mouse, that shows how to drag the fence of the first puzzle (`show` in client/fencing.ts).
import * as THREE from 'three';

const SIZE = 96, WIDE = 0.72;
/** Light of the old spirits and a little see-through, so that nobody takes it for their own pointer. */
const INK = '#2b7fa8', SKIN = '#d9f7ff', FAINT = 0.72;
/** Fingers closed around something, or open and about to take it. */
function drawn(holds: boolean) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const g = c.getContext('2d')!; g.scale(SIZE / 32, SIZE / 32); g.lineJoin = g.lineCap = 'round';
  const top = holds ? 11 : 5, fingers = [[9.4, top + 1.4], [13.4, top], [17.4, top + 0.5], [21.4, top + 2.4]] as const;
  // All of it once wide in ink, and once in the color of the hand on top.
  const shape = (grow: number, color: string) => {
    g.strokeStyle = g.fillStyle = color; g.lineWidth = 3.6 + grow;
    for (const [x, y] of fingers) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, 18); g.stroke(); }
    g.beginPath(); g.moveTo(holds ? 7 : 4.8, holds ? 18.5 : 16.5); g.lineTo(10, 21.5); g.stroke();
    g.lineWidth = 2 + grow; g.beginPath(); g.roundRect(8.6, 15, 13.8, 11.5, 4.5); g.fill(); g.stroke();
  };
  shape(2.6, INK); shape(0, SKIN);
  g.strokeStyle = INK; g.globalAlpha = 0.55; g.lineWidth = 0.9;
  for (const x of [11.4, 15.4, 19.4]) { g.beginPath(); g.moveTo(x, top + 3.5); g.lineTo(x, 17); g.stroke(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map;
}
let pictures: { open: THREE.Texture; closed: THREE.Texture } | null = null;
export class Hand {
  private readonly material = new THREE.SpriteMaterial({ map: (pictures ??= { open: drawn(false), closed: drawn(true) }).open, transparent: true, depthTest: false, depthWrite: false });
  readonly sprite = new THREE.Sprite(this.material);
  constructor() { this.sprite.renderOrder = 15; this.sprite.visible = false; this.sprite.center.set(0.45, 0.6); }
  hide() { this.sprite.visible = false; }
  place(x: number, y: number, z: number, shown: number, holds: boolean) {
    this.sprite.visible = shown > 0.01; this.material.opacity = shown * FAINT; this.material.map = holds ? pictures!.closed : pictures!.open;
    this.sprite.position.set(x, y, z); this.sprite.scale.setScalar(WIDE * (holds ? 0.94 : 1.04));
  }
}
