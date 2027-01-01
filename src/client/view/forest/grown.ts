// The forest's shapes, which a worker makes while the page loads (crop-worker.ts). The forest picks them up here, and makes them itself where there is no worker.
import * as THREE from 'three';
import type { Stamped } from './hidden';
import type { Blob, Shape } from './shapes';

/** From where the forest is seen: 40 degrees down and turned 42, as in the chosen sketch. */
export const fromAbove = () => new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(50), THREE.MathUtils.degToRad(42));

/** opens: which versions have a second shape, without what nobody sees behind closed leaves. */
export interface Trees { shapes: Record<Shape, THREE.BufferGeometry[]>; crowns: { oak: Blob[][]; hollowtree: Blob[][] }; opens: Record<Shape, boolean[]> }
/** Has the second shape of one version made. Null if that failed: the first one looks the same and only costs more. */
type Second = (shape: Shape, version: number, stamped: Stamped) => Promise<THREE.BufferGeometry | null>;
interface Brought extends Trees { second: Second }
let brought: Brought | null = null, asked = false;

/** Whether a worker is at it. A forest that begins meanwhile gets its trees a little later, see `standTrees`. */
export const coming = () => asked && !brought;
export const expect = (is: boolean) => { asked = is; };

export function bring(trees: Trees, second: Second) { brought = { ...trees, second }; }
/** They are given only once, because each forest keeps its shapes to itself. */
export function pickUp(): Brought | null { const had = brought; brought = null; return had; }
