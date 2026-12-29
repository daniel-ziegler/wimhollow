// @ts-nocheck
// Makes the furniture that the game loads, from the shapes in this folder: fewer corners, small numbers, one file for each set.
// Run it with `npm run furniture`. It writes src/client/view/home-furniture/<set>.bin and src/rules/furniture-room.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer';
import { join } from './kit';
import stone from './set-stone'; import leaf from './set-leaf'; import spirit from './set-spirit'; import mush from './set-mush'; import shore from './set-shore'; import second from './second';

const RAW = { stone, leaf, spirit, mush, shore }, TOP = { stone: 0.595, leaf: 0.62, spirit: 0.605, mush: 0.605, shore: 0.61 };
const KEYS = ['bed', 'night', 'desk', 'light', 'table', 'seat', 'store', 'small', 'rug', 'deco', 'special'];
/** The most triangles of one piece. */
const MOST = { desk: 3000, small: 3500, night: 4500, light: 5000, seat: 6000, rug: 5000 }, LARGE = 8000;
const NAMES = ['position', 'normal', 'aOut', 'aDeep', 'color', 'aPale'];
const round = n => Math.round(n * 1000) / 1000;
await MeshoptSimplifier.ready;

/** The same shape with fewer corners. */
function fewer(g, most) {
  for (const name of Object.keys(g.attributes)) if (!NAMES.includes(name)) g.deleteAttribute(name);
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
function packed({ index, count, lists }) {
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

const room = {}, only = process.argv[2];
mkdirSync('src/client/view/home-furniture', { recursive: true });
for (const set of Object.keys(RAW)) {
  const pieces = {}, parts = []; let at = 0, all = 0;
  const lay = a => { const from = at, bytes = Buffer.from(a.buffer, a.byteOffset, a.byteLength); parts.push(bytes); at += bytes.length; const gap = (4 - at % 4) % 4; if (gap) { parts.push(Buffer.alloc(gap)); at += gap; } return from; };
  for (const key of KEYS) {
    const d = second[set][key] ?? RAW[set][key], m = d.make(), solid = join(m.out), glow = m.glow?.length ? join(m.glow) : null, box = new THREE.Box3().setFromBufferAttribute(solid.getAttribute('position'));
    if (glow) box.union(new THREE.Box3().setFromBufferAttribute(glow.getAttribute('position')));
    const cx = d.wall ? 0 : (box.min.x + box.max.x) / 2, cz = d.wall ? 0 : (box.min.z + box.max.z) / 2, entry = pieces[key] = {};
    const out = room[`${set}_${key}`] = { name: d.name, x: round(Math.max(box.max.x - cx, cx - box.min.x)), z: round(Math.max(box.max.z - cz, cz - box.min.z)), low: round(box.min.y), high: round(box.max.y) };
    for (const g of [solid, glow]) g?.translate(-cx, 0, -cz);
    if (key === 'table' || key === 'night') {
      const top = d.top ?? TOP[set], p = solid.getAttribute('position'); let x = 0, z = 0, corner = 0;
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - top) < 0.03) { x = Math.max(x, Math.abs(p.getX(i))); z = Math.max(z, Math.abs(p.getZ(i))); }
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - top) < 0.03) corner = Math.max(corner, Math.min(Math.abs(p.getX(i)) / x, Math.abs(p.getZ(i)) / z));
      out.top = { y: top, x: round(x), z: round(z), round: corner < 0.87 };
    }
    if (d.wall) out.back = round(-box.min.z);
    const lamp = m.lights?.filter(l => l.k > 0).sort((a, b) => b.r * b.k - a.r * a.k)[0];
    if (lamp) out.lamp = { x: round(lamp.p[0] - cx), y: round(lamp.p[1]), z: round(lamp.p[2] - cz), color: `#${new THREE.Color(lamp.c).getHexString()}` };
    let said = '';
    for (const [layer, g] of [['solid', solid], ['glow', glow]]) if (g) { const before = (g.index?.count ?? g.getAttribute('position').count) / 3, small = fewer(g, layer === 'glow' ? 1200 : MOST[key] ?? LARGE), { place, small: rest, index } = packed(small); entry[layer] = { corners: small.count, place: lay(place), rest: lay(rest), index: [lay(index), index.length] }; all += index.length / 3; said += ` ${layer} ${before} > ${index.length / 3}`; }
    console.log(`${set}_${key}`.padEnd(14), d.name.padEnd(24), JSON.stringify([out.x, out.z, out.low, out.high]), said, out.top ? JSON.stringify(out.top) : '', out.back ?? '');
  }
  const head = Buffer.from(JSON.stringify(pieces).padEnd(Math.ceil(JSON.stringify(pieces).length / 4) * 4)), long = Buffer.alloc(4); long.writeUInt32LE(head.length);
  writeFileSync(`src/client/view/home-furniture/${set}.bin`, Buffer.concat([long, head, ...parts]));
  console.log(set, all, 'triangles', at, 'bytes');
}
writeFileSync('src/rules/furniture-room.json', `{\n${Object.entries(room).map(([id, r]) => `  "${id}": ${JSON.stringify(r)}`).join(',\n')}\n}\n`);
