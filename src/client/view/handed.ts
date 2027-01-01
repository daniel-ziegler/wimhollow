// How shapes go from a worker to the page: their lists of numbers are handed over without copying them again.
import * as THREE from 'three';

/** A shape's lists of numbers. */
export interface Packed { packed: true; parts: Record<string, { list: Float32Array; size: number }>; index: Uint16Array | Uint32Array | null }

/** Posts something with shapes in it, or lists and objects with shapes in them. `as` puts what was packed into the message. */
export function handOver(made: unknown, as: (packed: unknown) => unknown) {
  const lists = new Set<ArrayBuffer>();
  // Some shapes are kept in the worker and wanted again, so their lists are copied and not given away.
  const list = <T extends Float32Array | Uint8Array | Uint16Array | Uint32Array>(of: T) => { const own = of.slice() as T; lists.add(own.buffer as ArrayBuffer); return own; };
  const pack = (it: unknown): unknown => {
    if (it instanceof THREE.BufferGeometry) return { packed: true, parts: Object.fromEntries(Object.entries(it.attributes as THREE.NormalBufferAttributes).map(([name, a]) => [name, { list: list(a.array as Float32Array), size: a.itemSize }])), index: it.index && list(it.index.array as Uint16Array | Uint32Array) } satisfies Packed;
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
  for (const [name, { list, size }] of Object.entries(parts)) shape.setAttribute(name, new THREE.BufferAttribute(list, size));
  if (index) shape.setIndex(new THREE.BufferAttribute(index, 1));
  return shape;
}
