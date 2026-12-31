// @ts-nocheck
// Makes shapes small enough for a file: fewer corners and small numbers. `unpack` in src/client/view/packed.ts reads them.
import { Float32BufferAttribute } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer';

const NAMES = ['position', 'normal', 'aOut', 'aDeep', 'color', 'aPale'];
await MeshoptSimplifier.ready;

/** The same shape with fewer corners. */
export function fewer(g, most) {
  for (const name of Object.keys(g.attributes)) if (!NAMES.includes(name)) g.deleteAttribute(name);
  // Marks like eyes have no shades of their own.
  for (const name of NAMES) if (!g.getAttribute(name)) g.setAttribute(name, new Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 3), 3));
  g = mergeVertices(g, 1e-4);
  const p = g.getAttribute('position').array, index = new Uint32Array(g.index.array), count = p.length / 3, more = new Float32Array(count * 9);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) { more[i * 9 + k] = g.getAttribute('normal').array[i * 3 + k]; more[i * 9 + 3 + k] = Math.sqrt(g.getAttribute('color').array[i * 3 + k]); more[i * 9 + 6 + k] = Math.sqrt(g.getAttribute('aDeep').array[i * 3 + k]); }
  const goal = Math.min(index.length, most * 3);
  let [out] = MeshoptSimplifier.simplifyWithAttributes(index, new Float32Array(p), 3, more, 9, [0.35, 0.35, 0.35, 0.6, 0.6, 0.6, 0.3, 0.3, 0.3], null, goal, 0.02, ['ErrorAbsolute']);
  if (out.length > goal * 1.15) [out] = MeshoptSimplifier.simplifySloppy(index, new Float32Array(p), 3, null, goal, 0.02);
  const used = new Map(), order = [], short = new Uint32Array(out.length);
  out.forEach((v, i) => { let n = used.get(v); if (n === undefined) { used.set(v, n = order.length); order.push(v); } short[i] = n; });
  const lists = Object.fromEntries(NAMES.map(name => { const from = g.getAttribute(name).array, to = new Float32Array(order.length * 3); order.forEach((v, i) => { for (let k = 0; k < 3; k++) to[i * 3 + k] = from[v * 3 + k]; }); return [name, to]; }));
  return { index: short, count: order.length, lists };
}
/** position as 16 bits in thousandths of 4 tiles, directions as 8, colors as the root of what they are, and what soft.ts and shapes.ts add on top of the pale tone in a byte of its own. */
export function packed({ index, count, lists }) {
  const place = new Int16Array(count * 3), small = new Uint8Array(count * 16), face = new Int8Array(small.buffer);
  for (let i = 0; i < count; i++) {
    let extra = 0;
    for (let k = 0; k < 3; k++) {
      place[i * 3 + k] = Math.round(lists.position[i * 3 + k] * 8000);
      face[i * 16 + k] = Math.round(lists.normal[i * 3 + k] * 127); face[i * 16 + 3 + k] = Math.round(Math.max(-1, Math.min(1, lists.aOut[i * 3 + k])) * 127);
      const pale = lists.aPale[i * 3 + k], add = Math.floor(pale / 2 + 0.45) * 2; if (pale > 1.5) extra |= (add / 2) << (k * 2);
      small[i * 16 + 6 + k] = Math.round(Math.sqrt(Math.max(0, Math.min(1, lists.aDeep[i * 3 + k]))) * 255);
      small[i * 16 + 9 + k] = Math.round(Math.sqrt(Math.max(0, Math.min(1, lists.color[i * 3 + k]))) * 255);
      small[i * 16 + 12 + k] = Math.round(Math.sqrt(Math.max(0, Math.min(1, pale > 1.5 ? pale - add : pale))) * 255);
    }
    small[i * 16 + 15] = extra;
    if (lists.aDeep[i * 3] > 0 && !small[i * 16 + 6]) small[i * 16 + 6] = 12;
  }
  if (count > 65535) throw new Error('too many corners');
  return { place, small, index: new Uint16Array(index) };
}

