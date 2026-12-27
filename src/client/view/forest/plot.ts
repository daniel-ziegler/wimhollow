// The ground of a fence garden, in the look of the land around it: beds of the same grass, and between them the earth of the dirt paths.
import * as THREE from 'three';
import { chance, CHUNK } from '../../../rules/forest';
import { NUMBERS, plantCode, type Solid } from './plants';

type Point = readonly [x: number, z: number];
export interface Plot {
  /** The middle of the garden. */
  x: number; z: number;
  /** Where a fence can go, and the corners around the whole garden, all in tiles of the land. */
  lanes: readonly (readonly Point[])[]; rim: readonly Point[];
  /** Who sits in the beds. Grass leaves them room. */
  sitting: readonly Solid[];
}

/** How high every garden lies. The mountain's painted ground makes room for one only here (`makeRoom`): any higher, and the square that a garden is painted on would show. */
export const GARDEN_HEIGHT = 0;
/** Half the width of the earth where a fence can go, and how far around the garden it reaches, up to the palisade. */
export const LANE = 0.155, AROUND = 0.36;
const PER = 20; // points of the picture along each tile
const NEAR = 0.75, OUT = 2; // the picture holds distances up to these, in tiles
const REACH = 1.4; // from the rim until all of it is the land's own ground
const TALL = 0.36; // how tall grass is here, as a share of what grows elsewhere
const UP: Point = [-0.6691, -0.7431]; // up the screen, along the ground
const EVERY = 0.17; // tiles between tufts

/** What the paint needs to know about one garden, the shape to paint, and its grass. painted: the grass around it is in the mountain's picture, so it grows none of its own there. */
export function layOut({ x, z, lanes, rim, sitting }: Plot, painted = false) {
  const wide = Math.ceil(2 * (Math.max(...rim.map(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - z)))) + REACH)), side = wide * PER, x0 = x - wide / 2, z0 = z - wide / 2;
  const toLane = new Float32Array(side * side).fill(NEAR), toRim = new Float32Array(side * side).fill(OUT);
  /** Only what is close to each piece of line is looked at, which is far quicker than asking every point about every line. */
  const near = (into: Float32Array, [ax, az]: Point, [bx, bz]: Point, far: number) => {
    const from = (v: number, start: number) => Math.max(0, Math.floor((v - far - start) * PER)), to = (v: number, start: number) => Math.min(side - 1, Math.ceil((v + far - start) * PER));
    const dx = bx - ax, dz = bz - az, long = dx * dx + dz * dz || 1, i0 = from(Math.min(ax, bx), x0), i1 = to(Math.max(ax, bx), x0), j1 = to(Math.max(az, bz), z0);
    for (let j = from(Math.min(az, bz), z0); j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + (i + 0.5) / PER - ax, pz = z0 + (j + 0.5) / PER - az, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / long)), n = j * side + i;
      const away = Math.sqrt((px - t * dx) ** 2 + (pz - t * dz) ** 2);
      if (away < into[n]!) into[n] = away;
    }
  };
  for (const lane of lanes) lane.forEach((p, i) => { if (i) near(toLane, lane[i - 1]!, p, NEAR); });
  rim.forEach((p, i) => near(toRim, p, rim[(i + 1) % rim.length]!, OUT));
  const data = new Uint8Array(side * side * 2);
  for (let j = 0; j < side; j++) {
    // Where the rim crosses this row. A point is inside when an odd number of crossings lies to its right.
    const pz = z0 + (j + 0.5) / PER, crossings: number[] = [];
    rim.forEach(([ax, az], i) => { const [bx, bz] = rim[(i + 1) % rim.length]!; if (az > pz !== bz > pz) crossings.push(ax + ((pz - az) / (bz - az)) * (bx - ax)); });
    for (let i = 0; i < side; i++) {
      const n = j * side + i, px = x0 + (i + 0.5) / PER;
      let inside = false;
      for (const crossing of crossings) if (px < crossing) inside = !inside;
      if (inside) toRim[n]! *= -1;
      data[n * 2] = (toLane[n]! / NEAR) * 255; data[n * 2 + 1] = (toRim[n]! / OUT * 0.5 + 0.5) * 255;
    }
  }
  const picture = new THREE.DataTexture(data, side, side, THREE.RGFormat);
  picture.minFilter = picture.magFilter = THREE.LinearFilter; picture.unpackAlignment = 1; picture.needsUpdate = true;

  // Its short grass, and white flowers, because yellow ones look like the seeds from afar. It never hides the earth behind it, so that you see where a fence can go.
  const at = (from: Float32Array, a: number, b: number) => from[Math.min(side - 1, Math.max(0, Math.floor((b - z0) * PER))) * side + Math.min(side - 1, Math.max(0, Math.floor((a - x0) * PER)))]!;
  const grass: number[] = [], cx = x - CHUNK / 2, cz = z - CHUNK / 2, rows = Math.floor(CHUNK / EVERY);
  for (let j = 0; j < rows; j++) for (let i = 0; i < rows; i++) {
    const roll = (salt: number) => chance(i + Math.floor(x) * 100, j + Math.floor(z) * 100, 700 + salt), a = cx + (i + roll(0)) * EVERY, b = cz + (j + roll(1)) * EVERY, out = at(toRim, a, b), flower = roll(2) > 0.935;
    const free = (far: number, up: number) => at(toLane, a, b) > far && at(toLane, a + UP[0] * up, b + UP[1] * up) > LANE;
    if (out < 0 ? !free(flower ? 0.3 : LANE + 0.02, flower ? 0.3 : 0.19) || sitting.some(s => Math.hypot(a - s.x, b - s.z) < s.r + (flower ? 0.22 : 0))
      : painted || flower || out < AROUND + 0.1 || at(toRim, a + UP[0] * 0.2, b + UP[1] * 0.2) < AROUND + 0.04 || roll(3) > (out - AROUND) * 1.6) continue;
    grass.push(((a - cx) / CHUNK) * 65535, ((b - cz) / CHUNK) * 65535, flower ? plantCode('daisy', 0) : plantCode('grass', 0), roll(4) * 65535);
  }
  return { picture, box: new THREE.Vector4(x0, z0, 1 / wide, 1 / wide), wide, grass: Uint16Array.from(grass), corner: new THREE.Vector3(cx, 0, cz), count: grass.length / NUMBERS };
}

/** The paint for a garden's ground. Needs the ground's p, q, stroke and grass, and the earth. */
export const PLOT = /* glsl */`uniform sampler2D uPlot; uniform vec4 uPlotBox;
/** Tiles to the nearest place for a fence, and to the edge of the garden, below 0 inside it. */
vec2 plotAt(vec2 p) { vec2 t = texture(uPlot, (p - uPlotBox.xy)*uPlotBox.zw).rg; return vec2(t.r*${NEAR.toFixed(2)}, (t.g*2. - 1.)*${OUT.toFixed(2)}); }
/** How far the dirt path would be that this earth belongs to. Around the palisade the grass comes back over it, as beside a path. */
float fromPlot(float beyond) { return .2 + max(0., beyond - ${AROUND.toFixed(2)})*2.6; }
/** 1 on the grass of a bed. Its edge is made of blades. */
float bedAt(vec2 p, float ragged) { vec2 at = plotAt(p); return at.y > 0. ? 0. : smoothstep(-.014, .014, at.x - ${LANE.toFixed(3)} + ragged); }
/** The beds on the earth between them. A strip of dark soil shows under the edge that faces you, so that they lie a little higher. */
vec3 planted(vec3 c, vec3 grass, vec2 p, vec2 q, float stroke) {
  float ragged = (ns(vec2(q.x*24., q.y*3.))*.6 + ns(vec2(q.x*47. + 5., q.y*5.))*.4 - .5)*.07 + stroke*.02; vec2 up = normalize(uUp.xz);
  c = mix(c, uEarth[2], .3*bedAt(p + up*.13, ragged)); c = mix(c, uEarth[2]*.8, bedAt(p + up*.055, ragged)); return mix(c, grass, bedAt(p, ragged)); }`;
export const SHORT = TALL.toFixed(2);
