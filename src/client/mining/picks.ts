// The three pickaxes of the page for trying to mine. A better one is a little bigger, needs fewer blows and stays in the rock a moment longer.
import * as THREE from 'three';
import type { ItemId } from '../../rules/items';
import { ITEM_SHAPES } from '../view/items';
import { COLORS } from '../view/palette';
import { bare, boulder, crystal, join, part, put } from '../view/shapes';
import { faceted, soft } from '../view/soft';

const { woods, golds, teals } = COLORS;

export interface Pick {
  name: string; item: ItemId;
  /** Blows that a rock takes without any skill, and good blows for each way to mine. */
  plain: number; crack: number; beat: number; big: number;
  /** How much heavier than the first one it feels. */
  heavy: number;
}
const id = (name: string) => name as ItemId; // only this page knows them, so they are in no bag and no save
export const PICKS = {
  stone: { name: 'Stone', item: id('pick_stone'), plain: 6, crack: 3, beat: 4, big: 2, heavy: 1 },
  amber: { name: 'Amber', item: id('pick_amber'), plain: 5, crack: 3, beat: 3, big: 2, heavy: 1.12 },
  iron: { name: 'Iron', item: id('pick_iron'), plain: 4, crack: 2, beat: 3, big: 1, heavy: 1.28 },
} as const satisfies Record<string, Pick>;
export type PickName = keyof typeof PICKS;

/** How far the head is from the hand, and its points from the handle, in tiles. */
export const HEAD = 0.76, POINT = 0.36;
const AT = HEAD + 0.16;

/** One curved half of the head, with four sides that run to a point. */
function horn(side: number, light: number, dark: number, size: number) {
  const rows = [[0, 0, 0.075, 0.06], [0.14, 0.012, 0.066, 0.052], [0.26, -0.025, 0.045, 0.038], [POINT + 0.02, -0.1, 0.004, 0.004]] as const, top: number[] = [], under: number[] = [];
  const corners = rows.map(([x, y, tall, deep]) => [[x, y + tall, 0], [x, y, deep], [x, y - tall, 0], [x, y, -deep]].map(([a, b, c]) => new THREE.Vector3(a! * side * size, b! * size, c! * size)));
  for (let i = 0; i + 1 < corners.length; i++) for (let k = 0; k < 4; k++) {
    const a = corners[i]![k]!, b = corners[i]![(k + 1) % 4]!, c = corners[i + 1]![(k + 1) % 4]!, d = corners[i + 1]![k]!, out = k === 0 || k === 3 ? top : under;
    for (const v of side > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) out.push(v.x, v.y + AT, v.z);
  }
  return [top, under].map((at, i) => part(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), i ? dark : light));
}
function pick(light: number, dark: number, band: number, size: number) {
  return join([
    part(put(new THREE.CylinderGeometry(0.036, 0.03, AT + 0.08, 9), [0, (AT + 0.08) / 2, 0]), woods[2]),
    part(put(new THREE.CylinderGeometry(0.042, 0.042, 0.16, 9), [0, 0.16, 0]), teals[1]), part(put(new THREE.CylinderGeometry(0.046, 0.04, 0.05, 9), [0, 0.02, 0]), woods[0]),
    ...horn(1, light, dark, size), ...horn(-1, light, dark, size),
    part(put(new THREE.BoxGeometry(0.13 * size, 0.17 * size, 0.14 * size), [0, AT, 0]), band),
    bare(part(put(new THREE.BoxGeometry(0.135 * size, 0.03, 0.145 * size), [0, AT + 0.03, 0]), golds[2])),
  ]);
}
/** Dawnsilver: a lump of pale rose silver with a few smooth fingers, as if the sun were just coming up on it. */
function dawnsilver() {
  const tones = [0xb794bd, 0xf3c3c4, 0xfff0dc] as const, side = (shape: THREE.BufferGeometry) => soft(faceted(shape), tones);
  return join([
    side(boulder(0.15, 9, 1).applyMatrix4(new THREE.Matrix4().makeScale(1.2, 0.75, 0.95)).translate(0, 0.11, 0)),
    ...([[-0.06, 0.3, 0.3, 0.052], [0.05, 0.38, -0.12, 0.06], [0.13, 0.25, -0.55, 0.045]] as const).map(([x, tall, lean, wide], i) => side(put(put(crystal(wide, tall), [0, 0, 0], [0, i, lean]), [x, 0.12, 0.02 * i]))),
  ]);
}
/** Call once, before anyone holds one. */
export function makePicks() {
  const shapes = ITEM_SHAPES as Record<string, () => { solid: THREE.BufferGeometry }>;
  shapes.dawnsilver = () => ({ solid: dawnsilver() });
  shapes[PICKS.stone.item] = () => ({ solid: pick(0xc9bda6, 0x8d8497, woods[1], 1) });
  shapes[PICKS.amber.item] = () => ({ solid: pick(0xffcf62, 0xe08a2a, woods[1], 1.08) });
  shapes[PICKS.iron.item] = () => ({ solid: pick(0xd3def4, 0x66739f, 0x3b3566, 1.18) });
}
