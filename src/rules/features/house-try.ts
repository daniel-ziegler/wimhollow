// A house with two rooms that is ready at once, for trying how its walls open around whoever they hide. A server never calls this.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { CURVE, DIAGONAL, LARGE_CURVE } from '../wall-forms';
import { STONE_SHAPES } from './building';
import { noFirstBench } from './crafting';
import { openGround } from './raid-try';

export function tryHouse(adventure: Adventure, player: Player) {
  const at = openGround(adventure, player, 4, 3, 4);
  if (!at) return;
  const { x, z } = at;
  for (let tz = -3; tz <= 4; tz++) for (let tx = -4; tx <= 4; tx++) adventure.clearGround(x + tx, z + tz);
  for (let i = -3; i <= 3; i++) {
    adventure.add('wall', x + i, z - 2.5, { turn: 0 });
    adventure.add(i === -1 ? 'door' : 'wall', x + i, z + 1.5, { turn: 0 });
    for (let j = -2; j <= 1; j++) adventure.add('floor', x + i, z + j);
  }
  for (let j = -2; j <= 1; j++) {
    adventure.add('wall', x - 3.5, z + j, { turn: 1 }); adventure.add('wall', x + 3.5, z + j, { turn: 1 });
    // The way between the rooms has no door.
    if (j) adventure.add('wall', x + 0.5, z + j, { turn: 1 });
  }
  adventure.add('workbench', x - 2, z - 1.6);
  adventure.add('storage_chest', x + 2, z - 1.5, { branch: 2 });
  adventure.add('storage_chest', x - 3, z + 1, {});
  adventure.moveTo(player, x - 1, z + 3);
  adventure.give(player, { builders_wand: 1, branch: 40 });
}

/** A round wooden house and a yard of stone with slanting and curved corners, with plenty in the bag to build more. A server never calls this. */
export function tryWalls(adventure: Adventure, player: Player) {
  const at = openGround(adventure, player, 6, 3, 4);
  noFirstBench(adventure, player);
  adventure.give(player, { builders_wand: 1, stone_wall: 80, branch: 80, lantern: 2 });
  if (!at) return;
  const { x, z } = at;
  for (let tz = -4; tz <= 4; tz += 2) for (let tx = -6; tx <= 6; tx += 2) adventure.clearGround(x + tx, z + tz);
  // The house: large curves around a tile that all four walls go on from, 5 tiles across.
  const hx = x - 3, hz = z - 1;
  for (const [dx, dz, turn] of [[1.5, 1.5, 0], [1.5, -1.5, 1], [-1.5, -1.5, 2], [-1.5, 1.5, 3]] as const) adventure.add('wall', hx + dx, hz + dz, { form: LARGE_CURVE, turn });
  adventure.add('wall', hx, hz - 2.5, { turn: 0 }); adventure.add('door', hx, hz + 2.5, { turn: 0 });
  for (const side of [-2.5, 2.5]) adventure.add('wall', hx + side, hz, { turn: 1 });
  for (let tz = -2; tz <= 2; tz++) for (let tx = -2; tx <= 2; tx++) if (Math.abs(tx) + Math.abs(tz) < 3) adventure.add('floor', hx + tx, hz + tz);
  // The yard, 4 by 4: two corners slant and two are round.
  const yx = x + 3.5, yz = z - 0.5, shape = () => Math.floor(adventure.random() * STONE_SHAPES);
  for (const [dx, dz, turn, form] of [[1.5, 1.5, 0, CURVE], [1.5, -1.5, 1, DIAGONAL], [-1.5, -1.5, 2, CURVE], [-1.5, 1.5, 1, DIAGONAL]] as const) adventure.add('stone_wall', yx + dx, yz + dz, { form, turn, shape: shape() });
  for (const i of [-0.5, 0.5]) {
    adventure.add('stone_wall', yx + i, yz - 2, { turn: 0, shape: shape() });
    if (i < 0) adventure.add('stone_gate', yx + i, yz + 2, { turn: 0 }); else adventure.add('stone_wall', yx + i, yz + 2, { turn: 0, shape: shape() });
    for (const side of [-2, 2]) adventure.add('stone_wall', yx + side, yz + i, { turn: 1, shape: shape() });
  }
  adventure.add('lantern', yx, yz);
  adventure.moveTo(player, x, z + 3);
}

/** A house that stands at 45 degrees, beside a few turned floors and a straight one to build on from. A server never calls this. */
export function tryTurned(adventure: Adventure, player: Player) {
  const at = openGround(adventure, player, 6, 5, 5);
  adventure.give(player, { builders_wand: 1, branch: 90, stone_wall: 20 });
  if (!at) return;
  const x = Math.floor(at.x), z = Math.floor(at.z), hx = x - 2, hz = z - 2;
  for (let tz = -6; tz <= 6; tz++) for (let tx = -6; tx <= 6; tx++) adventure.clearGround(x + tx, z + tz);
  const slant = (kind: 'wall' | 'door', wx: number, wz: number, turn: number) => adventure.add(kind, wx, wz, { form: DIAGONAL, turn });
  // Three by three floors. i goes down the screen and j to the right.
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) adventure.add('floor', hx + i + j, hz + i - j, { form: DIAGONAL, turn: 0 });
  for (let n = -1; n <= 1; n++) {
    slant('wall', hx - 1.5 + n, hz - 1.5 - n, 0); slant(n ? 'wall' : 'door', hx + 1.5 + n, hz + 1.5 - n, 0);
    slant('wall', hx + 1.5 + n, hz - 1.5 + n, 1); slant('wall', hx - 1.5 + n, hz + 1.5 + n, 1);
  }
  adventure.add('workbench', hx - 0.9, hz - 0.9);
  adventure.add('floor', hx + 6, hz, { form: DIAGONAL, turn: 0 }); adventure.add('floor', hx + 7, hz + 1, { form: DIAGONAL, turn: 0 });
  adventure.add('floor', hx + 6.5, hz + 2.5);
  adventure.moveTo(player, hx + 3.2, hz + 3.2);
}
