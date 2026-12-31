// @ts-nocheck
import { GRANDS } from '../../../rules/areas-map';
const S = Math.sin(42 * Math.PI / 180), C = Math.cos(42 * Math.PI / 180);
/** [r, u, color, size]: right on the screen and toward the viewer, in tiles from the person. */
const BIG = [[-4.9, -2.6, 0, 1], [-9.6, -5.6, 1, 1], [-10.4, 1.6, 3, 1], [-3.6, 5.2, 2, 1], [4.9, 4.2, 1, 1], [10.8, 7.6, 2, 1.05], [3.2, 10.6, 0, 1.05], [-8, 9.6, 3, 1.05], [-13.4, 7, 1, 1], [9.6, 12.6, 3, 1], [-3, 15, 1, 1], [-13.8, 14.4, 2, 1], [13.2, -2.8, 0, 1], [-10, -11.6, 2, 1], [15.6, 13.4, 0, 1], [3.6, -12.6, 3, .95]];
const SMALL = [[-7.2, -.9, 0, 1], [-6.4, -5.2, 0, .9], [-12.4, -3.4, 1, 1], [-7.6, 3.4, 3, .9], [-12.8, 3.4, 3, 1], [-1, 6.4, 2, .95], [-5.9, 7, 2, 1], [7.6, 5.8, 1, .95], [2.4, 5.4, 1, 1], [8, 9.6, 2, 1], [12.9, 5.6, 2, .9], [5.8, 11.6, 0, .95], [.6, 9, 0, 1], [-10.6, 11, 3, 1], [-5.4, 11.8, 3, .95], [6.6, 14.6, 3, 1], [.2, 13.4, 1, 1], [9.2, -4.6, 0, .9], [-12.6, -9, 2, 1], [-7.6, -9.8, 2, .9], [1.6, -9.6, 3, .85], [6.9, 1.9, 1, .85]];
const COLORS = { mounds: ['pink', 'blue', 'white', 'coral'], hanging: ['heart', 'blue', 'bell', 'lamp'], spires: ['rose', 'blue', 'cream', 'plum'], queens2: ['pink'], queens3: ['pink'], queens4: ['pink'], queens5: ['pink'], queens6: ['pink'], queens7: ['pink'], queens8: ['pink'], queens9: ['pink'], queens10: ['pink'],
  queens: ['pink', 'white', 'gold', 'blue'] };
export function remix(land) {
  const opt = new URLSearchParams(location.search).get('opt'), wild = land.map.wild; if (!COLORS[opt] || !wild) return;
  const [px, pz] = new URLSearchParams(location.search).get('at').split(',').map(Number), look = key => GRANDS.findIndex(g => g.area === opt && g.key === key), names = COLORS[opt];
  let id = 990000; const fresh = [], put = (r, u, key, size) => { const n = look(key); if (n >= 0) fresh.push({ id: id++, kind: 'grand', x: px + r * C + u * S, z: pz - r * S + u * C, radius: .3, size, look: n }); };
  if (opt.startsWith('queens')) {
    for (const [r, u, key, s] of [[-7, -.6, 'pink1', 1.05], [6.6, 6.2, 'white1', 1], [-7.6, 11.4, 'gold1', 1], [12.6, -3, 'gold1', .8], [-12.8, -8.6, 'white1', .85], [15, 14, 'pink1', .9]]) put(r, u, key, s);
    for (const [r, u, key] of [[-3.2, -3.6, 'pink2'], [-10.4, -3.6, 'pink3'], [-3.4, 2.4, 'pink3'], [-10.8, 3, 'pink2'], [3, 3.6, 'white2'], [10.4, 5, 'white2'], [3.4, 9.2, 'white2'], [9.8, 9.4, 'blue2'], [-2.8, 7.6, 'blue2'], [-.2, 11.8, 'gold3'], [-3.6, 11.6, 'gold2'], [-12, 9, 'gold2'], [-13.4, 5.8, 'blue2'], [9.2, -4.9, 'gold3'], [-6.6, -7.6, 'white2'], [-9.2, -10.6, 'blue2'], [5.4, 13.4, 'pink2'], [.8, -9.8, 'pink3']]) put(r, u, key, 1.05);
  } else { for (const [r, u, c, s] of BIG) put(r, u, names[c] + '1', s); for (const [r, u, c, s] of SMALL) put(r, u, opt === 'spires' && c === 3 ? 'white2' : names[c] + '2', s); }
  const stays = s => !(s.kind === 'grand' && GRANDS[s.look].area === 'flowers' && !GRANDS[s.look].key.includes('ruin')), CH = 16, old = wild.scenery.bind(wild), known = new Map();
  land.map.scenery = [...land.map.scenery.filter(stays), ...fresh];
  wild.scenery = (a, b) => { const k = a + ',' + b; let all = known.get(k); if (!all) known.set(k, all = [...old(a, b).filter(stays), ...fresh.filter(s => Math.floor(s.x / remix.CHUNK) === a && Math.floor(s.z / remix.CHUNK) === b)]); return all; };
}
