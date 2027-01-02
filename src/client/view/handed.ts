// How shapes go from a worker to the page: their lists of numbers are handed over without copying them again.
import * as THREE from 'three';
import { fromSmall, small, type Small } from './kept';

/** A shape's lists of numbers. */
export interface Packed { packed: true; parts: Record<string, { list: Float32Array; size: number } | Small>; index: Uint16Array | Uint32Array | null }

/** Posts something with shapes in it, or lists and objects with shapes in them. `as` puts what was packed into the message.
 * tight: for shapes that the page only reads, and many of which it may never draw: they lie there in less room (kept.ts). */
export function handOver(made: unknown, as: (packed: unknown) => unknown, tight = false) {
  const lists = new Set<ArrayBuffer>();
  // Some shapes are kept in the worker and wanted again, so their lists are copied and not given away.
  const list = <T extends Float32Array | Uint8Array | Uint16Array | Uint32Array>(of: T) => { const own = of.slice() as T; lists.add(own.buffer as ArrayBuffer); return own; };
  const numbers = (of: Float32Array, size: number) => { const less = tight ? small(of, size) : null; if (!less) return { list: list(of), size }; lists.add(less.each.buffer as ArrayBuffer); lists.add(less.which.buffer as ArrayBuffer); return less; };
  const pack = (it: unknown): unknown => {
    if (it instanceof THREE.BufferGeometry) return { packed: true, parts: Object.fromEntries(Object.entries(it.attributes as THREE.NormalBufferAttributes).map(([name, a]) => [name, numbers(a.array as Float32Array, a.itemSize)])), index: it.index && list(it.index.array as Uint16Array | Uint32Array) } satisfies Packed;
    if (Array.isArray(it)) return it.map(pack);
    if (ArrayBuffer.isView(it)) return list(it as Float32Array);
    return it && typeof it === 'object' ? Object.fromEntries(Object.entries(it).map(([name, part]) => [name, pack(part)])) : it;
  };
  postMessage(as(pack(made)), { transfer: [...lists] });
}

export function unpack(it: unknown): unknown {
  if (Array.isArray(it)) return it.map(unpack);
  if (!it || typeof it !== 'object' || ArrayBuffer.isView(it)) return it;
  if (!('packed' in it)) return Object.fromEntries(Object.entries(it).map(([name, part]) => [name, unpack(part)]));
  const { parts, index } = it as Packed, shape = new THREE.BufferGeometry();
  for (const [name, part] of Object.entries(parts)) shape.setAttribute(name, 'which' in part ? fromSmall(part) : new THREE.BufferAttribute(part.list, part.size));
  if (index) shape.setIndex(new THREE.BufferAttribute(index, 1));
  return shape;
}
