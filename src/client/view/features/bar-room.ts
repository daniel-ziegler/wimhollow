// Health bars of enemies in a heap: which is in front, and how they make room for each other so that each can be read. Those of enemies that are after you come first.
import * as THREE from 'three';
import type { SeenImp } from '../../fight';
import { barHeight } from './bar-height';
import { FACING } from './combat';

/** left, right, high: how far it reaches from its middle, in tiles, with the signs beside it. */
export interface Bar { imp: SeenImp; shows: boolean; yours: boolean; left: number; right: number; high: number }
/** In tiles: the gap between two bars, and how far one is moved up at most, so that it stays with its enemy. In milliseconds: how quickly it gets there. */
const GAP = 0.05, MOST = 0.75, QUICK = 80;
/** The one that is higher up changes only when another is higher by this many tiles. Otherwise two side by side would keep trading places. */
const KEEPS = 0.2;

/** When what belongs to a bar in front is drawn: after every other bar and its sign (5 and 6), and before the "!" (6.95) and numbers (7). */
export const orderOf = (front: number) => { const at = 6.1 + front * 0.6; return { glow: at, bar: at + 0.001, badge: at + 0.002, sign: 6.8 + front * 0.1 }; };

/** Across and up the screen. */
const RIGHT = new THREE.Vector3(), UP = new THREE.Vector3(), AT = new THREE.Vector3();
interface Placed { bar: Bar; x: number; y: number; at: number }

/** Sets `raised` and `front` of every enemy. The bar that is lowest on the screen stays, and those it would cover move up over it. */
export function makeRoom(bars: readonly Bar[], passed: number) {
  const all: Placed[] = [], placed: Placed[] = [];
  RIGHT.set(1, 0, 0).applyQuaternion(FACING); UP.set(0, 1, 0).applyQuaternion(FACING);
  for (const bar of bars) {
    const { imp } = bar, was = imp.raised ?? 0;
    if (!bar.shows) { imp.raised = 0; imp.front = undefined; continue; }
    AT.set(imp.x, barHeight(imp) - was, imp.z); const y = AT.dot(UP);
    all.push({ bar, x: AT.dot(RIGHT), y, at: y + Math.min(KEEPS, was * UP.y) });
  }
  all.sort((a, b) => a.at - b.at || a.bar.imp.id - b.bar.imp.id);
  for (const one of all) {
    const { imp, left, right, high } = one.bar, from = one.y, was = imp.raised ?? 0;
    // From the lowest up: whatever is in its way moves it over that.
    for (const { bar, x, y } of placed) if (one.x - left < x + bar.right && one.x + right > x - bar.left && Math.abs(one.y - y) < high + bar.high + GAP) one.y = y + high + bar.high + GAP;
    one.y = Math.min(one.y, from + MOST * UP.y); placed.push(one); placed.sort((a, b) => a.y - b.y);
    imp.raised = was + ((one.y - from) / UP.y - was) * (1 - Math.exp(-Math.min(100, passed) / QUICK));
  }
  const yours = all.filter(one => one.bar.yours);
  for (const one of all) one.bar.imp.front = undefined;
  // The lower on the screen, the further in front.
  yours.forEach((one, i) => { one.bar.imp.front = 1 - (i + 1) / (yours.length + 1); });
}
