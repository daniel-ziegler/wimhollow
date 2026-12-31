// The banks around the Mushroom Hollow and down to the Birch Grove: slopes of grass that people walk up and down anywhere (`bank` in rules/divided-land.ts).
// Everyone walks on flat ground there, so it is only painted: `turf` in forest/paint.ts makes the grass darker where it goes down, and with it every tuft that grows there.
import * as THREE from 'three';
import type { Wild } from '../../../rules/forest';
import { DOWN, rimsOf } from './drops';

const DOTS = 3, REACH = 3.4, ROUND = 6;
/** How far it goes out from its rim, for how much its front faces the camera. */
const wideAt = (front: number) => 1.7 + 1.7 * Math.max(0, front);
const ss = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How far down the bank each place near it lies (from -0.5 above its rim to 1.5 past its foot), and how clearly it shows. */
export function bankMap({ drops, coast }: Wild): { map: THREE.Texture; box: THREE.Vector4 } {
  const banks = drops?.filter(d => d.bank) ?? [], all = banks.flatMap(d => d.rim);
  if (!all.length) { const map = new THREE.DataTexture(new Uint8Array(4), 1, 1); map.needsUpdate = true; return { map, box: new THREE.Vector4(0, 0, 1, 1) }; }
  const west = Math.floor(Math.min(...all.map(p => p[0]))) - ROUND, north = Math.floor(Math.min(...all.map(p => p[1]))) - ROUND, wide = (Math.ceil(Math.max(...all.map(p => p[0]))) + ROUND - west) * DOTS, tall = (Math.ceil(Math.max(...all.map(p => p[1]))) + ROUND - north) * DOTS;
  const data = new Uint8Array(wide * tall * 4), nearest = new Float32Array(wide * tall).fill(REACH);
  for (const drop of banks) {
    const rims = rimsOf(drop);
    for (const [n, r] of rims.entries()) {
      const front = r.nx * DOWN.x + r.nz * DOWN.z, u = (r.x - west) * DOTS, v = (r.z - north) * DOTS, far = REACH * DOTS;
      // It is lost toward its ends and the sea, and makes room for its stairs.
      const ends = ss(0, 24, Math.min(n, rims.length - 1 - n)) * (coast ? ss(0.6, 3, coast.land(r.x, r.z)) : 1);
      const shown = drop.stairs.reduce((least, s) => (Math.hypot(r.x - s.x, r.z - s.z) < 5 ? Math.min(least, ss(1.7, 2.3, Math.abs((r.x - s.x) * s.dz - (r.z - s.z) * s.dx))) : least), ends);
      for (let j = Math.ceil(v - far); j < v + far; j++) for (let i = Math.ceil(u - far); i < u + far; i++) {
        const dx = (i + 0.5) / DOTS + west - r.x, dz = (j + 0.5) / DOTS + north - r.z, off = Math.hypot(dx, dz), at = j * wide + i;
        if (off >= nearest[at]!) continue;
        nearest[at] = off;
        const down = (dx * r.nx + dz * r.nz < 0 ? -off : off) / wideAt(front);
        data[at * 4] = Math.min(255, Math.max(0, (down + 0.5) * 127.5)); data[at * 4 + 1] = shown * 255; data[at * 4 + 2] = ss(0.9, 0.2, front) * 255;
      }
    }
  }
  const map = new THREE.DataTexture(data, wide, tall, THREE.RGBAFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  return { map, box: new THREE.Vector4(west, north, DOTS / wide, DOTS / tall) };
}
/** What the grass becomes there: a light lip along the rim, bare earth right below it in long uneven patches, and shade in three tones that gets lighter toward the foot, all with ragged edges. */
export const BANK_GLSL = /* glsl */`uniform sampler2D uBank; uniform vec4 uBankBox;
/** down: 0 at the rim and 1 at the foot. bare: above 0 where its earth shows. */
bool onBank(vec2 p, out float down, out vec4 b, out float bare) { b = texture(uBank, (p - uBankBox.xy)*uBankBox.zw); bare = -1.; if (b.g < .01 || b.r > .98 || b.r < .02) return false;
  down = b.r*2. - .5; float broad = ns(p*.33 + 21.), rag = (ns(p*2.6 + 7.) - .5)*.34 + (ns(p*6.5 + 3.) - .5)*.2;
  bare = min(down - .1 + rag*.55, .1 + .62*smoothstep(.24, .5, broad) - down + rag)*step(.6, b.g); return true; }
float bareBank(vec2 p) { float down, bare; vec4 b; return onBank(p, down, b, bare) ? bare : -1.; }
vec3 banked(vec2 p, vec3 c, float dusk) { float down, bare; vec4 b; if (!onBank(p, down, b, bare)) return c;
  float n = (ns(p*.8 + 4.) - .5)*.3 + (ns(p*3.1) - .5)*.2, lip = down + (ns(p*2.3 + 7.) - .5)*.2, dark = step(.04, lip)*(.4*step(down + n, .4) + .34*step(down + n, .72) + .26*step(down + n, 1.));
  vec3 grass = c*mix(vec3(1.), vec3(.42, .5, .68), dark*b.g*(.66 + .3*b.b))*(1. + .16*step(-.22, lip)*(1. - step(.04, lip))*b.g);
  if (bare <= 0.) return grass;
  // Right under the lip it lies in shade. Its lower edge is lit, and here and there a darker layer shows.
  float layer = ns(vec2(down*7. + ns(p*.7)*2., ns(p*.5)*6.)), tone = down + n*.9 - .28*b.b; vec3 soil = mix(vec3(.36, .215, .115), vec3(.25, .17, .26), dusk);
  soil *= tone < .16 ? .5 : tone < .36 ? .76 : 1.; soil *= layer > .62 ? 1.13 : layer < .3 ? .87 : 1.;
  return mix(soil*.62, soil, step(.035, bare)); }`;
