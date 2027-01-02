// Keeps the lists of numbers of finished shapes in less room. A page has hundreds of megabytes of them, mostly of things that nobody has met yet, and Three.js
// wants each only when the graphics chip gets it: the first time it is drawn, and again after the browser lost the picture. Until then a list lies packed,
// or isn't there at all where it can be put together from others. Reading `array` brings back exactly the same numbers.
// Such a list is only for reading. What somebody writes into it is forgotten, so never keep one this way that changes later. A clone is an ordinary list again.
import * as THREE from 'three';
import { gently } from './ahead';

type List = Float32Array | Uint16Array | Uint32Array;
/** Each different corner once, and which of them every corner is. */
export interface Small { each: Float32Array; which: Uint8Array | Uint16Array; size: number }
/** Shorter lists aren't worth it. */
const LEAST = 300;

/** From now on `make` brings the list whenever somebody reads it. The browser forgets it again once nobody holds it. */
function brought<A extends THREE.BufferAttribute>(attribute: A, make: () => List): A {
  let last: WeakRef<List> | null = null;
  Object.defineProperty(attribute, 'array', { configurable: true, enumerable: true, get: () => { let list = last?.deref(); if (!list) last = new WeakRef(list = make()); return list; } });
  return attribute;
}
/** A list that `make` puts together when it is wanted. count: of corners, each with `size` numbers. */
export function madeLater(count: number, size: number, make: () => List): THREE.BufferAttribute {
  const attribute = new THREE.BufferAttribute(new Float32Array(0), size);
  (attribute as { count: number }).count = count;
  return brought(attribute, make);
}

/** Many corners of a shape say the same, above all about colors. Null where packing hardly gains anything. */
export function small(list: Float32Array, size: number): Small | null {
  const count = list.length / size;
  if (list.length < LEAST || !Number.isInteger(count)) return null;
  const bits = new Uint32Array(list.buffer, list.byteOffset, list.length), which = new Uint16Array(count), most = Math.min(65536, Math.floor(count * 0.6)), firsts = new Uint32Array(most);
  let room = 1, found = 0;
  while (room < most * 2) room *= 2;
  const table = new Int32Array(room);
  for (let i = 0; i < count; i++) {
    const at = i * size;
    let hash = 0;
    for (let k = 0; k < size; k++) { hash = Math.imul(hash ^ bits[at + k]!, 0x9e3779b1); hash ^= hash >>> 15; }
    let slot = hash & (room - 1), n = table[slot]! - 1;
    for (; n >= 0; slot = (slot + 1) & (room - 1), n = table[slot]! - 1) {
      const from = firsts[n]! * size;
      let k = 0;
      while (k < size && bits[from + k] === bits[at + k]) k++;
      if (k === size) break;
    }
    if (n < 0) { if (found === most) return null; n = found++; firsts[n] = i; table[slot] = n + 1; }
    which[i] = n;
  }
  const each = new Uint32Array(found * size);
  for (let n = 0; n < found; n++) for (let k = 0; k < size; k++) each[n * size + k] = bits[firsts[n]! * size + k]!;
  const out: Small = { each: new Float32Array(each.buffer), which: found <= 256 ? Uint8Array.from(which) : which, size };
  return out.each.byteLength + out.which.byteLength < list.byteLength * 0.75 ? out : null;
}
function whole({ each, which, size }: Small): Float32Array {
  // As whole numbers, because some lists hold what isn't a number, and that has more than one way to be written.
  const out = new Uint32Array(which.length * size), from = new Uint32Array(each.buffer, each.byteOffset, each.length);
  for (let i = 0, to = 0; i < which.length; i++) for (let k = 0, at = which[i]! * size; k < size; k++) out[to++] = from[at + k]!;
  return new Float32Array(out.buffer);
}
/** A packed list that came from a worker. */
export const fromSmall = (packed: Small) => madeLater(packed.which.length, packed.size, () => whole(packed));

const packedAlready = new WeakSet<object>(), waiting: THREE.BufferGeometry[] = [];
let busy = false;
/** Packs a finished shape in a quiet moment. Everyone who has it goes on with the same shape. */
export function keepSmall(shape: THREE.BufferGeometry) {
  if (packedAlready.has(shape)) return;
  packedAlready.add(shape); waiting.push(shape);
  if (!busy) { busy = true; gently(pack(), () => { busy = false; }, () => false); }
}
function* pack(): Generator<void> {
  for (let shape = waiting.shift(); shape; shape = waiting.shift()) for (const a of Object.values(shape.attributes)) {
    // One that was ever sent again changes while people play. Parts of a list that several share stay as they are.
    if (!(a instanceof THREE.BufferAttribute) || a instanceof THREE.InstancedBufferAttribute || packedAlready.has(a) || a.version || a.usage !== THREE.StaticDrawUsage || Object.getOwnPropertyDescriptor(a, 'array')?.get) continue;
    packedAlready.add(a);
    const list = a.array;
    if (!(list instanceof Float32Array) || list.byteLength !== list.buffer.byteLength) continue;
    const packed = small(list, a.itemSize);
    if (packed) brought(a, () => whole(packed));
    yield;
  }
}
