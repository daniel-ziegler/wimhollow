// The dirt paths: warm earth in soft washes, with small crumbled spots and half-buried stones, that fades into the grass. Becca chose this look.
import * as THREE from 'three';
import { chance } from '../../../rules/forest';

const SIDE = 512, UNITS = 32; // the picture of clouds repeats after this many units

/** Soft clouds, two kinds that have nothing to do with each other. Reading them from a picture costs far less than working them out for every point. */
export function clouds() {
  const data = new Uint8Array(SIDE * SIDE * 2);
  for (let kind = 0; kind < 2; kind++) {
    const sum = new Float32Array(SIDE * SIDE);
    [0.5, 0.25, 0.15, 0.1].forEach((share, octave) => {
      const cells = UNITS << octave, step = SIDE / cells, spots = Float32Array.from({ length: cells * cells }, (_, i) => chance(i % cells, Math.floor(i / cells), 900 + kind * 10 + octave));
      const ease = Float32Array.from({ length: step }, (_, i) => { const t = i / step; return t * t * (3 - 2 * t); });
      for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
        const i = Math.floor(x / step), j = Math.floor(y / step), u = ease[x % step]!, v = ease[y % step]!, i2 = (i + 1) % cells, j2 = ((j + 1) % cells) * cells, j1 = j * cells;
        const top = spots[j1 + i]! * (1 - u) + spots[j1 + i2]! * u, low = spots[j2 + i]! * (1 - u) + spots[j2 + i2]! * u;
        sum[y * SIDE + x]! += (top * (1 - v) + low * v) * share;
      }
    });
    sum.forEach((v, i) => { data[i * 2 + kind] = v * 255; });
  }
  const picture = new THREE.DataTexture(data, SIDE, SIDE, THREE.RGFormat);
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping; picture.magFilter = THREE.LinearFilter; picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.generateMipmaps = true; picture.needsUpdate = true;
  return picture;
}

/** How far from the middle of a path its green edge is looked for, in tiles. The place map holds this distance. */
export const FADE = 4;
/** Near water a path runs out into the bank little by little. Never below 0, because the map can't hold that and would show grass there. */
export const fromPath = (path: number, shore: number) => Math.min(1, Math.max(0, path, 2 - (shore - 0.9) * 1.6) / FADE);

/** Needs the paint's TURF and VIEW, and a uBlades. */
export const EARTH = /* glsl */`uniform sampler2D uClouds; uniform vec3 uEarth[12];
vec2 clouds(vec2 p) { return texture(uClouds, p/${UNITS}.).rg; }
float cloud(vec2 p) { return clouds(p).r; }
/** Tiles to the middle of the nearest dirt path. */
float fromPath(vec2 p) { return texture(uPlace, (p - uMapBox.xy)*uMapBox.zw).b*${FADE}.; }
vec2 onScreen(vec2 p) { return vec2(dot(p, uRight.xz), dot(p, uUp.xz)); }
vec2 swept(vec2 q) { return q + (clouds(q*.9) - .5)*.9; }
/** How far the grass has come back, from 0 on bare earth to 1. w is the swept place on the screen, and far how far the path is. */
float greenAt(vec2 w, float far) {
  float edge = far + (cloud(w*.75 + 9.) - .5)*1.1 + (cloud(w*vec2(1., 2.4) + 13.) - .5)*.35, patches = smoothstep(.5, .74, cloud(w*vec2(.62, .95) + 24.) + (far - 1.)*.12);
  return max(smoothstep(.27, 1.9, edge), patches*.6); }
/** Small hollows where the earth has crumbled, in loose groups. 1 is the bottom of one. */
float crumbled(vec2 q, float group) { return smoothstep(.55, .72, cloud(q*vec2(5.2, 9.) + 3.) + (group - 1.)*.34); }
/** As if a path were near, for patches of earth away from one: worn is 0 on grass and 1 in the middle of a patch. */
float fromPatch(float worn) { return worn < .02 ? 9. : 2.6 - 2.3*worn; }
/** The earth of a path or patch in rgb, and in a how much it covers what grows there. far says how close its middle is. */
vec4 earth(vec2 p, vec3 grass, float stroke, float far) {
  if (far > 3.) return vec4(0.);
  // The Hollow has earth of its own, and the one turns into the other within a few steps.
  float dusk = smoothstep(.1, .9, texture(uPlace, (p - uMapBox.xy)*uMapBox.zw).r + (cloud(p*.8 + 31.) - .5)*.5); vec3 soil[6]; for (int i = 0; i < 6; i++) soil[i] = mix(uEarth[i], uEarth[i + 6], dusk);
  vec2 q = onScreen(p), w = swept(q); float dabs = cloud(w*vec2(1., 2.4) + 13.), fine = cloud(q*vec2(3.5, 9.) + 8.), worn = smoothstep(1.2, .2, far + (dabs - .5)*.8);
  // Broad washes: paler where feet go, warmer and greener ones elsewhere, and soft smudges.
  vec3 c = mix(soil[0], soil[1], smoothstep(.42, .62, cloud(w*vec2(.36, .62) + 3.)*.55 + dabs*.25 + worn*.2)); vec2 washes = clouds(w*vec2(.45, .85) + 19.);
  c = mix(c, soil[4], smoothstep(.55, .72, washes.r)*.55); c = mix(c, soil[3], smoothstep(.5, .72, washes.g + (1. - worn)*.16)*.5);
  c *= 1. + (dabs - .5)*.22 + (fine - .5)*.13; c = mix(c, soil[2], smoothstep(.55, .75, cloud(q*vec2(1.7, 2.8) + 5.))*.32);
  // A few flat stones, mostly under the earth.
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 cell = floor(q/1.25) + vec2(i, j); if (hash(cell + 19.) > .3) continue;
    vec2 at = (cell + .2 + .6*vec2(hash(cell), hash(cell + 41.)))*1.25, e = q - at; if (dot(e, e) > .3 || fromPath(at.x*uRight.xz/dot(uRight.xz, uRight.xz) + at.y*uUp.xz/dot(uUp.xz, uUp.xz)) > 1.) continue;
    float own = hash(cell + 7.), t = own*.63 - .3; e.y *= 1.75; e = mat2(cos(t), sin(t), -sin(t), cos(t))*e;
    float a = atan(e.y, e.x), l = length(e) - (.13 + .17*own*own)*(1. + .13*sin(a*2. + own*6.3) + .09*sin(a*3. + own*12.6)), buried = max(0., cloud(q*2.6 + own*30.) - .5 + e.y*1.1);
    c *= 1. - .2*smoothstep(.07, 0., abs(l + .01))*step(e.y, .06); c = mix(c, mix(soil[5]*(.93 + .22*smoothstep(-.03, .06, e.y + (dabs - .5)*.12)), c, .22 + .25*own), smoothstep(.02, -.025, l + buried*.45)); }
  // Crumbled spots are dark toward the light, with a pale lip on the far side.
  float group = smoothstep(.5, .72, cloud(q*vec2(.8, 1.3) + 21.)), low = crumbled(q, group), lip = crumbled(q + vec2(-.035, .04), group), show = smoothstep(1.5, .7, far)*.8;
  c = mix(c, soil[2], low*.62*show); c = mix(c, soil[1]*1.1, clamp(lip - low, 0., 1.)*.6*show);
  // Grass comes back little by little: a green breath over the earth, then thin strokes of it, then all of it.
  float green = greenAt(w, far), column = ns(vec2(q.x*24., q.y*2.4))*.6 + ns(vec2(q.x*47. + 5., q.y*4.))*.4 - .5;
  c = mix(c, mix(soil[3], grass, .45 + .4*green), smoothstep(0., .8, green + (dabs - .5)*.25)*.78);
  return vec4(c, 1. - max(smoothstep(.5, .57, green + stroke*.32 + column*.55 - .06)*smoothstep(.1, .8, green + .15), smoothstep(.86, 1., green))); }`;
