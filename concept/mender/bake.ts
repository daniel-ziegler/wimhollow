// @ts-nocheck
// Writes src/client/view/mender.bin, mender-statue.bin and mender-yarn.bin from art.ts, in the same form as the furniture (concept/furniture/bake.ts). Run it with `npm run mender`.
import { writeFileSync } from 'node:fs';
import { fewer, packed } from '../furniture/pack';
import { join } from '../stump-spirit/kit';
import { parts, statue, yarn } from './art';

for (const [file, list] of [['mender', parts()], ['mender-statue', statue()], ['mender-yarn', yarn()]]) {
  const all = {}, bytes = []; let at = 0, sum = 0;
  const lay = a => { const from = at, b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); bytes.push(b); at += b.length; const gap = (4 - at % 4) % 4; if (gap) { bytes.push(Buffer.alloc(gap)); at += gap; } return from; };
  for (const [name, { shapes, at: turns, most }] of Object.entries(list)) {
    const g = join(shapes).translate(-turns[0], -turns[1], -turns[2]), before = (g.index?.count ?? g.getAttribute('position').count) / 3, small = fewer(g, most), { place, small: rest, index } = packed(small);
    all[name] = { at: turns.map(v => Math.round(v * 1e4) / 1e4), solid: { corners: small.count, place: lay(place), rest: lay(rest), index: [lay(index), index.length] } }; sum += index.length / 3;
    console.log(name, before, '>', index.length / 3);
  }
  const text = JSON.stringify(all), head = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4)), long = Buffer.alloc(4); long.writeUInt32LE(head.length);
  writeFileSync(`src/client/view/${file}.bin`, Buffer.concat([long, head, ...bytes]));
  console.log(file, sum, 'triangles', at, 'bytes');
}
