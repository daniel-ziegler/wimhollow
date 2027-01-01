// The outline of the first room (rules/features/first-room.ts): a frame for each floor, wall and door that is still missing, in Wim's blue like everything else that a goal is about.
// Whatever comes next is clear, and the rest is faint. A piece that stands has no frame any more.
import * as THREE from 'three';
import { firstRoom, roomNow } from '../../first-room';
import type { Game } from '../../game';
import type { RoomPiece } from '../../../rules/features/first-room';
import { groundAt, yours } from '../mountain/ground';
import { join, part } from '../shapes';
import { ON_GROUND } from '../ink';
import { BLUE, PALE } from './wim';

type Kind = RoomPiece['kind'];
const KINDS = ['floor', 'wall', 'door'] as const satisfies readonly Kind[];
/** How thick a line is, how far each frame stays inside its piece, and how high walls and doors are, in tiles. */
const LINE = 0.045, IN = 0.05, HIGH = 1.6, DOOR = 1.35;
/** How clear lines and what is between them are, for what comes next and for the rest. */
const CLEAR = { line: 0.95, fill: 0.2 }, FAINT = { line: 0.34, fill: 0.03 };

/** A frame standing along x. */
const frame = (wide: number, high: number) => {
  const bar = (w: number, h: number, x: number, y: number) => new THREE.BoxGeometry(w, h, LINE).translate(x, y, 0);
  return [bar(wide, LINE, 0, LINE / 2), bar(wide, LINE, 0, high - LINE / 2), bar(LINE, high, -(wide - LINE) / 2, high / 2), bar(LINE, high, (wide - LINE) / 2, high / 2)];
};
const flat = (wide: number, deep: number, x = 0, z = 0) => new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).translate(x, 0.02, z);
const lines: Record<Kind, () => THREE.BufferGeometry[]> = {
  floor: () => { const w = 1 - IN * 2, at = (w - LINE) / 2; return [flat(w, LINE, 0, at), flat(w, LINE, 0, -at), flat(LINE, w - LINE * 2, at), flat(LINE, w - LINE * 2, -at)]; },
  wall: () => frame(1 - IN * 2, HIGH),
  // A smaller frame in it, and a knob.
  door: () => [...frame(1 - IN * 2, HIGH), ...frame(0.68, DOOR), new THREE.SphereGeometry(0.06, 10, 8).translate(0.2, 0.68, 0)],
};
const fills: Record<Kind, () => THREE.BufferGeometry> = { floor: () => flat(1 - IN * 2, 1 - IN * 2), wall: () => new THREE.PlaneGeometry(1 - IN * 2, HIGH).translate(0, HIGH / 2, 0), door: () => new THREE.PlaneGeometry(0.68, DOOR).translate(0, DOOR / 2, 0) };

export function roomOutline(game: Game): { group: THREE.Group; frame(now: number): void } {
  const group = new THREE.Group(); group.visible = false;
  const made = KINDS.map(kind => {
    const paint = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...(kind === 'floor' && ON_GROUND) });
    const line = new THREE.InstancedMesh(join(lines[kind]().map(shape => part(shape, 0xffffff))), paint(kind === 'floor' ? PALE : BLUE), 12), fill = new THREE.InstancedMesh(fills[kind](), paint(PALE), 12);
    for (const mesh of [line, fill]) { mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = kind === 'floor' ? 1.9 : 2.5; group.add(mesh); }
    return { kind, line, fill };
  });
  let key = '', next: Kind | null = null;
  const at = new THREE.Matrix4();
  return {
    group,
    frame(now) {
      const { outline } = firstRoom;
      group.visible = outline !== null;
      if (!outline) { key = ''; return; }
      const so = roomNow(game.land)!, word = `${outline.x},${outline.z} ${so.left.map(p => `${p.kind}${p.x},${p.z}`).join()}`;
      if (word !== key) {
        key = word; next = so.next;
        for (const { kind, line, fill } of made) {
          const own = so.left.filter(p => p.kind === kind);
          line.count = fill.count = own.length;
          own.forEach(({ x, z, turn }, i) => { at.makeRotationY(turn * Math.PI / 2).setPosition(x, groundAt(x, z) - yours.lift, z); line.setMatrixAt(i, at); fill.setMatrixAt(i, at); });
          line.instanceMatrix.needsUpdate = fill.instanceMatrix.needsUpdate = true;
        }
      }
      const beat = 0.5 + Math.sin(now / 420) * 0.5;
      for (const { kind, line, fill } of made) {
        const { line: a, fill: b } = kind === next ? CLEAR : FAINT;
        (line.material as THREE.MeshBasicMaterial).opacity = a; (fill.material as THREE.MeshBasicMaterial).opacity = b * (kind === next ? 0.7 + beat * 0.6 : 1);
      }
    },
  };
}
