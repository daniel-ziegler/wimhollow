// Only for a page made for trying the building tray (/?test=tray): beside the wooden house of furnish-try.ts, one of two stories with windows, stairs and a roof in a style of a pack, and a thatched cottage with its garden. A server never calls this.
import { ALL_GARDENS } from './puzzle-places';
import { fenceText } from './puzzle-board';
import type { Adventure } from '../adventure';
import type { ThingState } from '../things';
import type { Player } from '../world';
import { OFFERED } from '../house';
import { hungOn, type PieceId } from '../furniture';
import { openGround } from './raid-try';

/** byWall: people begin in front of a row of thatched walls with windows and doors, instead of in the wooden house. */
export function tryTray(adventure: Adventure, player: Player, by: 'walls' | 'doors' | 'floors' | 'upstairs' | 'corners' | 'terrace' | 'puzzle' | 'materials' | 'slanted' | 'halfway' | null = null) {
  adventure.give(player, { stone_wall: 60 });
  const at = [[-1, -9], [1, -9], [-3, -10], [2, -11], [8, 0], [-9, 0], [0, 9], [9, 7], [-9, 7]].map(([x, z]) => openGround(adventure, { x: player.x + x!, z: player.z + z! }, 3, 3, 4)).find(spot => spot && [...adventure.thingsOf('floor')].every(f => Math.hypot(f.x - spot.x, f.z - spot.z) > 4));
  if (at) tryStone(adventure, at);
  const home = tryCottage(adventure, player);
  if (home && by === 'walls') tryRow(adventure, player, home);
  if (home && by === 'doors') tryDoors(adventure, player, home);
  if (home && by === 'floors') tryRoom(adventure, player, home);
  if (home && by === 'upstairs') tryUpstairs(adventure, player, home);
  if (home && (by === 'slanted' || by === 'halfway')) tryUpstairs(adventure, player, home, true, by === 'halfway');
  if (home && by === 'corners') tryCorners(adventure, player, home);
  if (home && by === 'terrace') tryCorners(adventure, player, home, true);
  if (home && by === 'materials') tryMaterials(adventure, player, home);
  // One that is still under the grass, whose ground stays closed.
  if (home && by === 'puzzle') { const garden = ALL_GARDENS.find(g => g.id === 'hogs-small')!; adventure.add('garden', Math.floor(home.x) + 0.5, Math.floor(home.z) + 9.5, { board: garden.id, fence: fenceText([garden.board.start]), solved: false, up: false, waits: false }); adventure.moveTo(player, Math.floor(home.x) + 4, Math.floor(home.z) + 13); }
}
function tryRow(adventure: Adventure, player: Player, { x, z }: { x: number; z: number }) {
  for (let tx = -5; tx <= 5; tx += 2) for (const tz of [5, 7]) adventure.clearGround(x + tx, z + tz);
  for (const [i, cut] of ['', 'arched', '', 'arch', 'lattice', 'shut', 'round', 'archpanel', 'arched'].entries()) adventure.add(cut === 'arch' || cut === 'archpanel' ? 'door' : 'wall', x - 4 + i, z + 5.5, { style: 'thatch', turn: 0, ...(cut && { cut, ...(!cut.startsWith('arch') || cut === 'arched' ? { pane: true } : {}) }) });
  adventure.moveTo(player, x - 3.5, z + 8);
}
/** Every material that the tray offers, in two rows that look straight on the screen, and behind them the same with a window and beside a bend. */
function tryMaterials(adventure: Adventure, player: Player, home: { x: number; z: number }) {
  const x = Math.floor(home.x) - 1, z = Math.floor(home.z) + 11;
  // a to the right and b to the front, in squares.
  const at = (a: number, b: number) => ({ x: x + a + b, z: z - a + b });
  for (let a = -1; a <= 8; a++) for (let b = -5; b <= 4; b++) { const spot = at(a, b); adventure.clearGround(spot.x, spot.z); }
  for (const [i, style] of OFFERED.entries()) {
    const a = (i % 5) * 1.5, row = i < 5 ? 0 : 2, put = (b: number, state: ThingState) => { const spot = at(a, b); adventure.add('wall', Math.floor(spot.x) + 0.5, Math.floor(spot.z) + 0.5, { style, form: 1, turn: 0, ...state }); };
    put(row, {}); put(row - 4, i % 2 ? { pane: true } : { form: 2 });
  }
  const { x: px, z: pz } = at(3, 4.4); adventure.moveTo(player, px, pz);
}
/** A row with each of the newer doors, and at its end two that open together. */
function tryDoors(adventure: Adventure, player: Player, { x, z }: { x: number; z: number }) {
  const from = Math.floor(x) - 8.5, row = Math.floor(z) + 7;
  for (let tx = 0; tx <= 14; tx += 2) for (const tz of [-1, 1, 3]) adventure.clearGround(from + tx, row + tz);
  for (const [i, [style, cut]] of ([['thatch'], ['thatch', 'flower'], ['birch', 'moon'], ['thatch', 'stained'], ['cedar', 'curtain'], ['oak', 'leaves'], ['thatch'], ['thatch', 'stained'], ['thatch', 'stained'], ['thatch']] as const).entries()) adventure.add(cut ? 'door' : 'wall', from + i, row, { style, turn: 0, ...(cut && { cut }) });
  adventure.moveTo(player, from + 5, row + 2.5);
}
/** A room of slanting walls with its corners cut off, where turned floors never fit on all sides, and a part of its floor. */
function tryRoom(adventure: Adventure, player: Player, home: { x: number; z: number }) {
  const x = Math.floor(home.x) - 4, z = Math.floor(home.z) + 11, style = 'thatch';
  // Along the walls: u goes to the front and v to the right.
  const at = (u: number, v: number) => ({ x: x + (u + v) / 2, z: z + (u - v) / 2 });
  for (let u = -1; u <= 7; u += 2) for (let v = -2; v <= 14; v += 2) { const spot = at(u, v); adventure.clearGround(spot.x, spot.z); }
  const wall = (u: number, v: number, state: ThingState, kind: 'wall' | 'door' = 'wall') => { const spot = at(u, v); adventure.add(kind, spot.x, spot.z, { style, ...state }); };
  for (let v = 1; v < 12; v += 2) { wall(0, v, { form: 1, turn: 0 }); if (v === 5 || v === 7) wall(6, v, { form: 1, turn: 0, cut: 'arch' }, 'door'); else wall(6, v, { form: 1, turn: 0, ...(v === 11 && { pane: true, cut: 'arched' }) }); }
  for (const u of [2, 4]) for (const v of [-1, 13]) wall(u, v, { form: 1, turn: 1 });
  for (const [u, v, turn] of [[0.5, -0.5, 1], [5.5, -0.5, 0], [0.5, 12.5, 0], [5.5, 12.5, 1]] as const) wall(u, v, { turn });
  for (const u of [1, 3, 5]) for (const v of [-1, 1, 3]) { const spot = at(u, v); adventure.add('floor', spot.x, spot.z, { style, form: 1, turn: 0 }); }
  const { x: px, z: pz } = at(3, 6); adventure.moveTo(player, px, pz);
}
/** A turned room whose four corners are still open, each for one slanting wall. upstairs: it is the upper room of a larger house with a stone floor around it, and people begin in it. */
function tryCorners(adventure: Adventure, player: Player, home: { x: number; z: number }, upstairs = false) {
  const x = Math.floor(home.x) - 5, z = Math.floor(home.z) + 11, style = 'cedar';
  // Along the walls, in squares: a to the right and b to the front.
  const at = (a: number, b: number) => ({ x: x + a + b, z: z - a + b }), wide = 5, deep = 4;
  for (let a = -1; a <= wide + 1; a++) for (let b = -1; b <= deep + 1; b++) { const spot = at(a, b); adventure.clearGround(spot.x, spot.z); }
  for (let a = 0.5; a < wide; a++) for (let b = 0.5; b < deep; b++) { const spot = at(a, b); adventure.add('floor', spot.x, spot.z, { style, form: 1, turn: 0 }); }
  let story = 0;
  const wall = (a: number, b: number, turn: number, kind: 'wall' | 'door' = 'wall') => { const spot = at(a, b); adventure.add(kind, spot.x, spot.z, { style, form: 1, turn, ...(story && { story }) }); };
  if (upstairs) {
    for (let a = -0.5; a < wide + 1; a++) for (let b = -0.5; b < deep + 1; b++) {
      const spot = at(a, b), inside = a > 0 && a < wide && b > 0 && b < deep;
      if (!inside) adventure.add('floor', spot.x, spot.z, { style, form: 1, turn: 0 });
      adventure.add('floor', spot.x, spot.z, { style: inside ? 'walnut' : 'clay', form: 1, turn: 0, story: 1 });
    }
    for (let a = -0.5; a < wide + 1; a++) { wall(a, -1, 0); wall(a, deep + 1, 0, a === 2.5 ? 'door' : 'wall'); }
    for (let b = -0.5; b < deep + 1; b++) { wall(-1, b, 1); wall(wide + 1, b, 1); }
    story = 1;
  }
  for (let a = 1.5; a < wide - 1; a++) { wall(a, 0, 0); wall(a, deep, 0, a === 2.5 ? 'door' : 'wall'); }
  for (let b = 1.5; b < deep - 1; b++) { wall(0, b, 1); wall(wide, b, 1); }
  const middle = at(wide / 2, deep / 2); adventure.moveTo(player, middle.x, middle.z);
  if (upstairs) Object.assign(player, middle, { story });
}
/** A house without a second floor yet: its stairs end right at the back wall, and people begin at their foot. slanted: turned by 45 degrees, as people also build them. halfway: two stairs that lie half a tile off from the floor, as they could be built at first, and the beginning of a floor behind one. */
function tryUpstairs(adventure: Adventure, player: Player, home: { x: number; z: number }, slanted = false, halfway = false) {
  const x = Math.floor(home.x) - 1, z = Math.floor(home.z) + 11, style = 'clay', form = slanted ? 1 : 0;
  // From the corner at the back on the left: a tiles to the right and b to the front.
  const at = (a: number, b: number) => (slanted ? { x: x + a + b - 5, z: z - a + b } : { x: x + a - 3, z: z + b - 2 });
  for (let a = -1; a <= 7; a += 1) for (let b = -1; b <= 6; b += 1) { const spot = at(a, b); adventure.clearGround(spot.x, spot.z); }
  const add = (kind: 'wall' | 'door' | 'floor' | 'stairs', a: number, b: number, state: ThingState) => { const spot = at(a, b); adventure.add(kind, spot.x, spot.z, { style, form, ...state }); };
  for (let a = 0.5; a < 6; a++) { add('wall', a, 0, { turn: 0 }); add(a === 3.5 ? 'door' : 'wall', a, 5, { turn: 0 }); for (let b = 0.5; b < 5; b++) add('floor', a, b, { style: 'cream', turn: 0 }); }
  for (let b = 0.5; b < 5; b++) for (const a of [0, 6]) add('wall', a, b, { turn: 1 });
  if (halfway) { for (const a of [1, 5]) add('stairs', a, 2.5, { style: 'cedar', turn: 0, tall: true }); for (const a of [4.5, 5.5]) add('floor', a, 0.5, { style: 'cream', turn: 0, story: 1 }); }
  else add('stairs', 5.5, slanted ? 1 : 1.5, { style: 'cedar', turn: 0, tall: true });
  const { x: px, z: pz } = halfway ? at(5, 4.2) : at(5.5, slanted ? 2.6 : 3.6); adventure.moveTo(player, px, pz);
}
/** A stone house of two stories. */
export function tryStone(adventure: Adventure, at: { x: number; z: number }) {
  const { x, z } = at, style = 'gray';
  for (let tz = -3; tz <= 4; tz += 2) for (let tx = -3; tx <= 3; tx += 2) adventure.clearGround(x + tx, z + tz);
  // Two stories: the stairs go up along the left wall, and the rest of the upper floor is a room.
  for (const story of [0, 1]) {
    const piece: ThingState = { style, ...(story && { story }) };
    for (let i = -2; i <= 2; i++) {
      adventure.add('wall', x + i, z - 2.5, { ...piece, turn: 0, pane: i === 0, ...(!i && { cut: 'twin' }) });
      adventure.add(i === 0 && !story ? 'door' : 'wall', x + i, z + 2.5, { ...piece, turn: 0, ...(i || story ? { pane: i % 2 !== 0 || story === 1, cut: story ? (i ? 'tall' : 'round') : i % 2 ? 'shut' : '' } : { cut: 'glass' }) });
      adventure.add('wall', x - 2.5, z + i, { ...piece, turn: 1, pane: i === 2 }); adventure.add('wall', x + 2.5, z + i, { ...piece, turn: 1, pane: i % 2 !== 0, ...(i % 2 && { cut: 'wide' }) });
      for (let j = -2; j <= 2; j++) {
        if (!story || i > -2 || Math.abs(j) > 1) adventure.add('floor', x + i, z + j, piece);
        if (story) adventure.add('roof', x + i, z + j, { ...piece, gable: true, turn: 0 });
      }
    }
  }
  adventure.add('stairs', x - 2, z, { turn: 0, style, tall: true });
}
/** Everything that the thatched cottage of the concept art needs. */
function tryCottage(adventure: Adventure, player: Player) {
  const at = [[9, 0], [8, -3], [9, 4], [10, 7], [11, -6], [0, 10], [-10, 5], [-11, -3]].map(([x, z]) => openGround(adventure, { x: player.x + x!, z: player.z + z! }, 3, 3, 4)).find(spot => spot && [...adventure.thingsOf('floor')].every(f => Math.hypot(f.x - spot.x, f.z - spot.z) > 5));
  if (!at) return null;
  const { x, z } = at, style = 'thatch', wall = (px: number, pz: number, turn: number, cut?: string) => adventure.add('wall', x + px, z + pz, { style, turn, ...(cut && { pane: true, cut }) });
  for (let tz = -3; tz <= 4; tz += 2) for (let tx = -3; tx <= 3; tx += 2) adventure.clearGround(x + tx, z + tz);
  for (let i = -2; i <= 2; i++) {
    wall(i, -2.5, 0, i % 2 ? 'arched' : undefined);
    if (i) wall(i, 1.5, 0, i % 2 ? 'arched' : undefined); else adventure.add('door', x, z + 1.5, { style, turn: 0, cut: 'arch' });
    for (let j = -2; j <= 1; j++) { adventure.add('floor', x + i, z + j, { style }); adventure.add('roof', x + i, z + j, { style, gable: true, turn: 0, ...(j === 1 && Math.abs(i) === 1 ? { cut: 'dormer' } : j === -1 && i === 2 ? { cut: 'chimney' } : {}) }); }
  }
  for (let j = -2; j <= 1; j++) for (const side of [-2.5, 2.5]) wall(side, j, 1, j === 0 ? 'arched' : undefined);
  for (const i of [-1, 1]) { const box = hungOn(adventure.land, 'oak_flowerbox', { x: x + i, z: z + 1.6 }, 0); if (box) adventure.add('furniture', box.x, box.z, { piece: box.piece, way: box.way, on: 0 }); }
  for (const [px, pz, piece] of [[-0.75, 1.95, 'oak_pot'], [0.75, 1.95, 'cream_pot'], [2.1, 2, 'birch_trough'], [-2.2, 2, 'oak_barrel'], [2.95, 1.2, 'sage_shrub']] as const satisfies readonly (readonly [number, number, PieceId])[]) adventure.add('furniture', x + px, z + pz, { piece, way: 0, on: 0 });
  return at;
}
