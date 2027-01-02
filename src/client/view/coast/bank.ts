// The banks around the Mushroom Hollow and down to the Birch Grove: slopes of grass that people walk up and down anywhere (`bank` in rules/divided-land.ts).
// Everyone walks on flat ground there, so it is only painted: `turf` in forest/paint.ts makes the grass darker where it goes down, and with it every tuft that grows there.
import { finished } from '../ahead';
import * as THREE from 'three';
import type { Drop } from '../../../rules/divided-land';
import type { Wild } from '../../../rules/forest';
import { DOWN, rimsOf } from './drops';
import type { Rim } from './line';

const DOTS = 3, REACH = 3.4, ROUND = 6;
/** How far it goes out from its rim, for how much its front faces the camera. */
const wideAt = (front: number) => 1.7 + 1.7 * Math.max(0, front);
const ss = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Where the front of a rock face is turned aside or away, the camera sees next to nothing of it. There its edge is painted into the ground too: so many tiles above its rim and below it. */
const ABOVE = 1.4, BELOW = 3.4, RIGHT = { x: 0.743, z: -0.669 };
/** From 0 where a rock face shows well by itself to 1 where it runs up the screen or is turned away. */
export const unseen = (front: number) => ss(0.6, 0.3, front);

/** How far down the bank each place near it lies (from -0.5 above its rim to 1.5 past its foot), and how clearly it shows. Along the rock faces it is how many tiles each place lies past the rim instead, how clearly that shows, and how far to the right the face looks. The last number tells the two apart. */
export const bankMap = (wild: Wild): { map: THREE.Texture; box: THREE.Vector4 } => finished(bankSlowly(wild));
/** The same in small parts. */
export function* bankSlowly({ drops, coast }: Wild): Generator<void, { map: THREE.Texture; box: THREE.Vector4 }> {
  const all = (drops ?? []).flatMap(d => d.rim);
  if (!all.length) { const map = new THREE.DataTexture(new Uint8Array(4), 1, 1); map.needsUpdate = true; return { map, box: new THREE.Vector4(0, 0, 1, 1) }; }
  const west = Math.floor(Math.min(...all.map(p => p[0]))) - ROUND, north = Math.floor(Math.min(...all.map(p => p[1]))) - ROUND, wide = (Math.ceil(Math.max(...all.map(p => p[0]))) + ROUND - west) * DOTS, tall = (Math.ceil(Math.max(...all.map(p => p[1]))) + ROUND - north) * DOTS;
  const data = new Uint8Array(wide * tall * 4), nearest = new Float32Array(wide * tall).fill(REACH);
  const shownBy = ({ stairs }: Drop, r: Rim, whole: number) => stairs.reduce((least, s) => (Math.hypot(r.x - s.x, r.z - s.z) < 5 ? Math.min(least, ss(1.7, 2.3, Math.abs((r.x - s.x) * s.dz - (r.z - s.z) * s.dx))) : least), whole * (coast ? ss(0.6, 3, coast.land(r.x, r.z)) : 1));
  for (const drop of drops!) {
    const rims = rimsOf(drop);
    for (const [n, r] of rims.entries()) {
      if (n % 16 === 0) yield;
      const front = r.nx * DOWN.x + r.nz * DOWN.z, u = (r.x - west) * DOTS, v = (r.z - north) * DOTS, far = REACH * DOTS;
      // It is lost toward its ends and the sea, and makes room for its stairs.
      const end = Math.min(n, rims.length - 1 - n), shown = shownBy(drop, r, drop.bank ? ss(0, 24, end) : ss(0, 6, end) * unseen(front)), side = (r.nx * RIGHT.x + r.nz * RIGHT.z + 1) * 127.5;
      if (!drop.bank && shown <= 0) continue;
      for (let j = Math.ceil(v - far); j < v + far; j++) for (let i = Math.ceil(u - far); i < u + far; i++) {
        const dx = (i + 0.5) / DOTS + west - r.x, dz = (j + 0.5) / DOTS + north - r.z, off = Math.hypot(dx, dz), at = j * wide + i;
        if (off >= nearest[at]!) continue;
        nearest[at] = off;
        if (!drop.bank) {
          const past = dx * r.nx + dz * r.nz < 0 ? -off : off;
          data[at * 4] = Math.min(255, Math.max(0, (past + ABOVE) / (ABOVE + BELOW) * 255)); data[at * 4 + 1] = shown * ss(BELOW, BELOW - 0.7, past) * ss(-ABOVE, 0.4 - ABOVE, past) * 255; data[at * 4 + 2] = side; data[at * 4 + 3] = 255;
          continue;
        }
        const down = (dx * r.nx + dz * r.nz < 0 ? -off : off) / wideAt(front);
        data[at * 4] = Math.min(255, Math.max(0, (down + 0.5) * 127.5)); data[at * 4 + 1] = shown * 255; data[at * 4 + 2] = ss(0.9, 0.2, front) * 255; data[at * 4 + 3] = 0;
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
bool onBank(vec2 p, out float down, out vec4 b, out float bare) { b = texture(uBank, (p - uBankBox.xy)*uBankBox.zw); bare = -1.; if (b.a > .5 || b.g < .01 || b.r > .98 || b.r < .02) return false;
  down = b.r*2. - .5; float broad = ns(p*.33 + 21.), rag = (ns(p*2.6 + 7.) - .5)*.34 + (ns(p*6.5 + 3.) - .5)*.2;
  bare = min(down - .1 + rag*.55, .1 + .62*smoothstep(.24, .5, broad) - down + rag)*step(.6, b.g); return true; }
/** past: how many tiles past the rim of a rock face. rock: above 0 where bare stone shows. side: -1 where the face looks to the left, 1 to the right. */
bool onEdge(vec2 p, out float past, out float side, out float much, out float rock) { vec4 b = texture(uBank, (p - uBankBox.xy)*uBankBox.zw); rock = -1.; if (b.a < .5 || b.g < .01) return false;
  past = b.r*${(ABOVE + BELOW).toFixed(2)} - ${ABOVE.toFixed(2)}; side = b.b*2. - 1.; much = b.g; float rag = (ns(p*.8 + 11.) - .5)*1.1 + (ns(p*2.9 + 2.) - .5)*.5;
  // Seen from the side it is a broad strip, turned away only the broken stone of its rim.
  rock = min(past + .16 + (ns(p*1.7 + 23.) - .5)*.5, mix(.18, .84, smoothstep(.35, .85, abs(side))) - past + rag*.62)*step(.35, much); return true; }
float bareBank(vec2 p) { float a, c, d, rock; if (onEdge(p, a, c, d, rock)) return rock; float down, bare; vec4 b; return onBank(p, down, b, bare) ? bare : -1.; }
/** The edge of a rock face: a light lip, chipped stone below it, and the shade of the step on the lower ground. The sun stands at the left, so that shade is long where the face looks to the right. */
vec3 edged(vec2 p, vec3 c, float dusk, float past, float side, float much, float rock) {
  float n = (ns(p*.9 + 4.) - .5)*.9 + (ns(p*3.1) - .5)*.35, right = smoothstep(-.5, .5, side), far = (past + n)/mix(1.4, 3.1, right);
  float dark = past < 0. ? 0. : .45*step(far, .42) + .33*step(far, .72) + .22*step(far, 1.);
  vec3 grass = c*mix(vec3(1.), vec3(.34, .37, .58), dark*much*mix(.55, 1., right))*(1. + .2*step(-.55 + n*.3, past)*step(past, 0.)*much);
  if (rock <= 0.) return grass;
  // Flat broken-off faces, long in the way the rock falls on the screen. Only the lip is lit, and the rest falls into the dark toward the foot: with even tones and lines between its stones it looked like a paved path.
  vec2 q = vec2(dot(p, vec2(.743, -.669))*1.9, dot(p, vec2(.669, .743))*.62) + (ns(p*1.9) - .5)*.35, cell = floor(q); float one = 9., own = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 at = cell + vec2(i, j), to = at + .1 + .8*vec2(hash(at), hash(at + 41.)) - q; float d = dot(to, to); if (d < one) { one = d; own = hash(at + 83.); } }
  float down = past + (own - .5)*.5 + (ns(p*5.) - .5)*.12 - .22*(1. - right);
  vec3 stone = mix(vec3(.46, .40, .35), vec3(.34, .26, .40), dusk); stone *= down < .02 ? 1.2 : down < .3 ? .74 : down < .55 ? .44 : .27;
  return mix(stone*.6, stone, step(.04, rock)); }
vec3 banked(vec2 p, vec3 c, float dusk) { float past, side, much, rock; if (onEdge(p, past, side, much, rock)) return edged(p, c, dusk, past, side, much, rock);
  float down, bare; vec4 b; if (!onBank(p, down, b, bare)) return c;
  float n = (ns(p*.8 + 4.) - .5)*.3 + (ns(p*3.1) - .5)*.2, lip = down + (ns(p*2.3 + 7.) - .5)*.2, dark = step(.04, lip)*(.4*step(down + n, .4) + .34*step(down + n, .72) + .26*step(down + n, 1.));
  vec3 grass = c*mix(vec3(1.), vec3(.42, .5, .68), dark*b.g*(.66 + .3*b.b))*(1. + .16*step(-.22, lip)*(1. - step(.04, lip))*b.g);
  if (bare <= 0.) return grass;
  // Right under the lip it lies in shade. Its lower edge is lit, and here and there a darker layer shows.
  float layer = ns(vec2(down*7. + ns(p*.7)*2., ns(p*.5)*6.)), tone = down + n*.9 - .28*b.b; vec3 soil = mix(vec3(.36, .215, .115), vec3(.25, .17, .26), dusk);
  soil *= tone < .16 ? .5 : tone < .36 ? .76 : 1.; soil *= layer > .62 ? 1.13 : layer < .3 ? .87 : 1.;
  return mix(soil*.62, soil, step(.035, bare)); }`;
