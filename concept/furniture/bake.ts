// @ts-nocheck
// Makes the furniture that the game loads, from the shapes in this folder: fewer corners, small numbers, one file for each set.
// Run it with `npm run furniture`. It writes src/client/view/home-furniture/<set>.bin and src/rules/furniture-room.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { join } from './kit';
import { fewer, packed } from './pack';
import stone from './set-stone'; import leaf from './set-leaf'; import spirit from './set-spirit'; import mush from './set-mush'; import shore from './set-shore'; import second from './second'; import plain from './set-plain';

const RAW = { stone, leaf, spirit, mush, shore, ...plain }, TOP = { stone: 0.595, leaf: 0.62, spirit: 0.605, mush: 0.605, shore: 0.61 };
const KEYS = ['bed', 'night', 'desk', 'light', 'table', 'seat', 'store', 'small', 'rug', 'deco', 'special'];
/** The most triangles of one piece. */
const MOST = { desk: 3000, small: 3500, night: 4500, light: 5000, seat: 6000, rug: 5000, stool: 1500, round: 3000, bench: 3000, flowerbox: 3000, pot: 2200, shrub: 2600, trough: 3800, barrel: 3200 }, LARGE = 8000, SIMPLE = 4000;
const round = n => Math.round(n * 1000) / 1000;
const room = {}, only = process.argv[2];
mkdirSync('src/client/view/home-furniture', { recursive: true });
for (const set of Object.keys(RAW)) {
  const pieces = {}, parts = []; let at = 0, all = 0;
  const lay = a => { const from = at, bytes = Buffer.from(a.buffer, a.byteOffset, a.byteLength); parts.push(bytes); at += bytes.length; const gap = (4 - at % 4) % 4; if (gap) { parts.push(Buffer.alloc(gap)); at += gap; } return from; };
  for (const key of plain[set] ? Object.keys(plain[set]) : KEYS) {
    const d = second[set]?.[key] ?? RAW[set][key], m = d.make(), solid = join(m.out), glow = m.glow?.length ? join(m.glow) : null, box = new THREE.Box3().setFromBufferAttribute(solid.getAttribute('position'));
    if (glow) box.union(new THREE.Box3().setFromBufferAttribute(glow.getAttribute('position')));
    const cx = d.wall ? 0 : (box.min.x + box.max.x) / 2, cz = d.wall ? 0 : (box.min.z + box.max.z) / 2, entry = pieces[key] = {};
    const out = room[`${set}_${key}`] = { name: d.name, x: round(Math.max(box.max.x - cx, cx - box.min.x)), z: round(Math.max(box.max.z - cz, cz - box.min.z)), low: round(box.min.y), high: round(box.max.y) };
    for (const g of [solid, glow]) g?.translate(-cx, 0, -cz);
    if (key === 'table' || key === 'night' || key === 'round') {
      const top = d.top ?? TOP[set], p = solid.getAttribute('position'); let x = 0, z = 0, corner = 0;
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - top) < 0.03) { x = Math.max(x, Math.abs(p.getX(i))); z = Math.max(z, Math.abs(p.getZ(i))); }
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - top) < 0.03) corner = Math.max(corner, Math.min(Math.abs(p.getX(i)) / x, Math.abs(p.getZ(i)) / z));
      out.top = { y: top, x: round(x), z: round(z), round: corner < 0.87 };
    }
    if (d.wall) out.back = round(-box.min.z);
    const lamp = m.lights?.filter(l => l.k > 0).sort((a, b) => b.r * b.k - a.r * a.k)[0];
    if (lamp) out.lamp = { x: round(lamp.p[0] - cx), y: round(lamp.p[1]), z: round(lamp.p[2] - cz), color: `#${new THREE.Color(lamp.c).getHexString()}` };
    let said = '';
    for (const [layer, g] of [['solid', solid], ['glow', glow]]) if (g) { const before = (g.index?.count ?? g.getAttribute('position').count) / 3, small = fewer(g, layer === 'glow' ? (plain[set] ? 400 : 1200) : Math.min(MOST[key] ?? LARGE, plain[set] ? SIMPLE : LARGE)), { place, small: rest, index } = packed(small); entry[layer] = { corners: small.count, place: lay(place), rest: lay(rest), index: [lay(index), index.length] }; all += index.length / 3; said += ` ${layer} ${before} > ${index.length / 3}`; }
    console.log(`${set}_${key}`.padEnd(14), d.name.padEnd(24), JSON.stringify([out.x, out.z, out.low, out.high]), said, out.top ? JSON.stringify(out.top) : '', out.back ?? '');
  }
  const head = Buffer.from(JSON.stringify(pieces).padEnd(Math.ceil(JSON.stringify(pieces).length / 4) * 4)), long = Buffer.alloc(4); long.writeUInt32LE(head.length);
  writeFileSync(`src/client/view/home-furniture/${set}.bin`, Buffer.concat([long, head, ...parts]));
  console.log(set, all, 'triangles', at, 'bytes');
}
writeFileSync('src/rules/furniture-room.json', `{\n${Object.entries(room).map(([id, r]) => `  "${id}": ${JSON.stringify(r)}`).join(',\n')}\n}\n`);
