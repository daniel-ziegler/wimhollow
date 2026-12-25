// Concept art: six oaks close to the game's own, with richer bark. Not part of the game.
import * as THREE from 'three';
import { seeded } from '../../rules/map';
import type { Blob } from '../view/forest/shapes';

interface Root { turn: number; long: number; wide: number }
export interface Oak {
  name: string; about: string;
  roots: Root[]; high: number; flare: number;
  /** Width at the foot, the share of it left at the top, how tall the trunk is, how strong its ridges are, and how many. */
  wide: number; narrow: number; tall: number; ridge: number; ridges: number;
  /** How far the top is moved across the screen, in tiles, and how early it bends. */
  lean: number; bend: number;
  /** Treetop: how much higher, wider and taller than the game's. */
  up: number; spread: number; stretch: number; seed: number;
  /** A second limb that leaves the trunk under the leaves: how high, how far it goes across, how thick. */
  limbs: { from: number; across: number; toward: number; wide: number; to: number }[];
  /** Climbing plants: where each starts around the trunk (0 faces you, + is right), how high it goes, how thick with leaves. */
  vines: { turn: number; to: number; sway: number; leaves: number }[];
  /** deepest, dark, middle, light, sunniest, and the thin line of a crack. */
  colors: [number, number, number, number, number, number];
  grain: number; patch: number; plate: number; twist: number;
  moss: number; mossHigh: number; gold: number; lichen: number;
  /** Where the shade under the leaves begins. */
  shade: number;
  /** Whether trunk and branches are one smooth shape that grows out of the ground, with lines in the bark's own color, see whole.ts. */
  whole?: boolean;
}
const r = (turn: number, long: number, wide: number): Root => ({ turn, long, wide });
const plain = { high: 0.95, flare: 0.25, wide: 0.42, narrow: 0.6, tall: 3.4, ridge: 0.015, ridges: 7, lean: 0, bend: 1.5, up: 0, spread: 1, stretch: 1, limbs: [], vines: [], grain: 0, patch: 0, plate: 0, twist: 0, moss: 0, mossHigh: 0.5, gold: 0, lichen: 0, shade: 9 };

const SIX: readonly Oak[] = [
  { ...plain, name: 'Patchwork', about: 'Broad grey and brown patches with a little moss',
    roots: [r(-1.25, 1.3, 0.3), r(-0.25, 0.8, 0.33), r(0.75, 1.15, 0.28), r(2.1, 1, 0.3), r(3.7, 1.1, 0.32)], wide: 0.47, narrow: 0.68, tall: 4, up: 0.7, lean: 0.22, seed: 3,
    colors: [0x3a2c3c, 0x57434a, 0x7c6560, 0x9c8578, 0xbfa88f, 0x33253a], patch: 1, moss: 0.5, mossHigh: 1.1, shade: 2.3, vines: [{ turn: -0.75, to: 1.5, sway: 0.25, leaves: 0.5 }] },
  { ...plain, name: 'Golden grain', about: 'Taller and straighter, with long grain and gold light',
    roots: [r(-1, 1, 0.26), r(0.15, 0.75, 0.3), r(1.25, 1.2, 0.27), r(2.9, 1, 0.3), r(4.2, 1, 0.3)], wide: 0.43, narrow: 0.74, tall: 4.5, high: 0.85, ridge: 0.022, ridges: 11, up: 1.05, spread: 0.94, stretch: 1.06, seed: 5,
    colors: [0x33202f, 0x57352f, 0x8a5636, 0xb97c3e, 0xe6b455, 0x351d2c], grain: 1, gold: 1, moss: 0.3, mossHigh: 0.5, shade: 2.9 },
  { ...plain, name: 'Mossy foot', about: 'Moss climbs from wide roots into brown grain',
    roots: [r(-1.45, 1.25, 0.3), r(-0.55, 1, 0.26), r(0.4, 1.15, 0.28), r(1.3, 1.2, 0.28), r(2.6, 1.1, 0.3), r(4, 1.2, 0.32)], wide: 0.46, narrow: 0.6, tall: 4.1, high: 1.1, flare: 0.36, ridge: 0.02, ridges: 9, up: 0.75, spread: 1.05, lean: -0.15, seed: 8,
    colors: [0x33243a, 0x4f3638, 0x76503f, 0x9c6e4b, 0xc49458, 0x2e1c30], grain: 0.8, moss: 0.82, mossHigh: 1.2, shade: 2.4 },
  { ...plain, name: 'Climbing leaves', about: 'Young leaves wind up a patched trunk',
    roots: [r(-1.1, 1.05, 0.3), r(0.1, 0.95, 0.31), r(1.3, 0.9, 0.3), r(2.7, 1, 0.3), r(4.1, 1.2, 0.3)], wide: 0.44, narrow: 0.66, tall: 4.3, up: 1, lean: 0.12, seed: 11,
    colors: [0x38283a, 0x583f40, 0x7f5d4d, 0xa58061, 0xc9a677, 0x32213a], patch: 0.7, grain: 0.35, moss: 0.35, mossHigh: 0.7, shade: 2.7,
    vines: [{ turn: -0.95, to: 2.5, sway: 0.5, leaves: 1.1 }, { turn: 0.1, to: 1.7, sway: -0.45, leaves: 0.9 }, { turn: 0.95, to: 2.3, sway: -0.5, leaves: 0.9 }] },
  { ...plain, name: 'Forked', about: 'Splits low into heavy limbs, bark in long plates',
    roots: [r(-1.2, 1.2, 0.33), r(0, 0.9, 0.3), r(1.1, 1.15, 0.32), r(2.5, 1, 0.33), r(3.9, 1, 0.33)], wide: 0.52, narrow: 0.42, tall: 4.2, high: 0.85, up: 0.95, spread: 1.1, lean: -0.95, bend: 1.25, seed: 14,
    limbs: [{ from: 0.7, across: 1.55, toward: 0.15, wide: 0.3, to: 4 }],
    colors: [0x33253a, 0x503a40, 0x735449, 0x967258, 0xbd9668, 0x2c1c32], plate: 1, moss: 0.35, mossHigh: 0.8, shade: 2.6 },
  { ...plain, name: 'Old leaner', about: 'Thick, leaning and twisted, with pale lichen',
    roots: [r(-1.4, 1.45, 0.32), r(-0.35, 1, 0.3), r(0.65, 0.9, 0.3), r(1.7, 1.1, 0.33), r(3.2, 1, 0.34), r(4.4, 1.1, 0.3)], wide: 0.56, narrow: 0.6, tall: 4.1, high: 1, flare: 0.3, ridge: 0.045, ridges: 6, up: 0.7, spread: 1.06, lean: 0.75, bend: 1.25, seed: 17,
    colors: [0x352a40, 0x554650, 0x7a6764, 0x9b887a, 0xbdab93, 0x2d2238], grain: 1, twist: 0.13, lichen: 1, moss: 0.4, mossHigh: 0.7, shade: 2.4 },
];
/** Golden grain's shape and shading in Mossy foot's browns, brought closer together, with no moss. */
const brown: Oak = { ...SIX[1]!, name: 'Brown grain', about: 'Golden grain in brown, no moss. Soft lines, and roots that push up the soil', colors: [0x4f373d, 0x60423c, 0x785240, 0x906548, 0xa67a56, 0x4c3237], moss: 0, whole: true };
export const OAKS: readonly Oak[] = [...SIX, brown];

/** Which way is right on the screen and toward you, along the ground. */
const RIGHT = { x: 0.743, z: -0.669 }, NEAR = { x: 0.669, z: 0.743 };
/** Turns "0 faces you, + is right" into an angle of the trunk. */
const facing = (turn: number) => { const s = Math.sin(turn), c = Math.cos(turn); return Math.atan2(NEAR.z * c + RIGHT.z * s, NEAR.x * c + RIGHT.x * s); };
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const BLUNT = 0.17, BELOW = 0.12, SIDES = 48, ROWS = 16;

export function wideAt(o: Oak, y: number, a: number) {
  const low = Math.min(1, Math.max(0, 1 - (y > 0 ? Math.hypot(y, BLUNT) - BLUNT * 0.6 : BLUNT * 0.4) / o.high));
  const root = Math.max(0, ...o.roots.map(t => t.long * Math.exp(-((apart(a, facing(t.turn)) / t.wide) ** 3))));
  const ridge = o.ridge * Math.cos((a + o.twist * 6.283 * y) * o.ridges + 1) + o.ridge * 0.5 * Math.cos(a * (o.ridges + 4) - y);
  return o.wide * (1 - ((1 - o.narrow) * Math.max(0, y)) / o.tall) * (1 + 0.03 * Math.cos(a * 3 + y * 1.7) + ridge + o.flare * low ** 2.3 + 1.2 * root * low ** 2.8);
}
const leanAt = (o: Oak, y: number) => o.lean * (Math.max(0, y) / o.tall) ** o.bend;

/** The trunk and its limbs. uv holds where around the trunk a point is, which the shader needs for the bark. */
export function growOak(o: Oak) {
  const at: number[] = [], uv: number[] = [], index: number[] = [];
  const tube = (rows: number, sides: number, point: (i: number, a: number) => [number, number, number]) => {
    const first = at.length / 3;
    for (let i = 0; i <= rows; i++) for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2; at.push(...point(i / rows, a)); uv.push(Math.cos(a), Math.sin(a)); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) { const a = first + i * sides + j, b = first + i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; index.push(a, c, b, c, d, b); }
  };
  tube(ROWS, SIDES, (t, a) => { const y = -BELOW + (o.tall + BELOW) * t ** 1.8, w = wideAt(o, y, a), l = leanAt(o, y); return [Math.cos(a) * w + RIGHT.x * l, y, Math.sin(a) * w + RIGHT.z * l]; });
  for (const limb of o.limbs) tube(9, 20, (t, a) => {
    const y = limb.from + (limb.to - limb.from) * t, out = limb.across * t ** 0.85, near = limb.toward * t, w = limb.wide * (1 - 0.35 * t) * (1 + 0.35 * (1 - t) ** 4 + 0.05 * Math.cos(a * 4 + t * 5)), l = leanAt(o, limb.from);
    // Rings stand square to the way the limb goes, more or less.
    const across = Math.cos(a) * w, deep = Math.sin(a) * w, tip = across * 0.55;
    return [RIGHT.x * (l + out + across * 0.86) + NEAR.x * (near + deep), y - tip, RIGHT.z * (l + out + across * 0.86) + NEAR.z * (near + deep)];
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals();
  return shape;
}

/** Where climbing plants run: their stems, and where each bunch of leaves sits. */
export function growVines(o: Oak) {
  const random = seeded(o.seed * 7), stems: THREE.Vector3[][] = [], leaves: { at: THREE.Vector3; out: THREE.Vector3; size: number; turn: number }[] = [];
  for (const v of o.vines) {
    const stem: THREE.Vector3[] = [], steps = Math.round(v.to / 0.13), start = random() * 6;
    for (let i = 0; i <= steps; i++) {
      const y = 0.04 + (v.to * i) / steps, a = facing(v.turn + v.sway * (y / v.to) + 0.13 * Math.sin(start + y * 4.2)), w = wideAt(o, y, a), l = leanAt(o, y), out = new THREE.Vector3(Math.cos(a), 0.12, Math.sin(a)).normalize();
      const at = new THREE.Vector3(Math.cos(a) * w + RIGHT.x * l, y, Math.sin(a) * w + RIGHT.z * l);
      stem.push(at.clone().addScaledVector(out, 0.012));
      if (i && random() < v.leaves * 0.8) {
        const aside = facing(v.turn + v.sway * (y / v.to) + (random() - 0.5) * 0.75), s = wideAt(o, y, aside);
        leaves.push({ at: new THREE.Vector3(Math.cos(aside) * s + RIGHT.x * l, y + (random() - 0.5) * 0.08, Math.sin(aside) * s + RIGHT.z * l).addScaledVector(out, 0.07), out, size: 0.2 + random() * 0.16, turn: random() * 6.283 });
      }
    }
    stems.push(stem);
  }
  return { stems, leaves };
}

/** The round parts of the treetop, like the game's, moved to where the trunk ends. */
export function crownOf(o: Oak, middle: number): Blob[] {
  const random = seeded(o.seed), wobble = (n: number) => (random() - 0.5) * n, y0 = middle + o.up, side = o.limbs.length ? 0 : o.lean * 0.9, dx = RIGHT.x * side, dz = RIGHT.z * side;
  const ring = Array.from({ length: 7 }, (_, i): Blob => { const a = i * 0.898 + wobble(0.5), d = (1.4 + wobble(0.4)) * o.spread; return [Math.cos(a) * d + dx, y0 - 0.4 + wobble(1), Math.sin(a) * d + dz, 0.85 + random() * 0.4]; });
  return [[dx, y0 + 0.2, dz, 1.6], [wobble(1) + dx, y0 + 1.2 * o.stretch + wobble(0.4), wobble(1) + dz, 1.15], ...ring];
}
/** What the foot covers, at size 1, so that nothing grows through it. */
export function coversOf(o: Oak) {
  const spots = [{ x: 0, z: 0, r: o.wide * (1 + o.flare) + (o.whole ? 0.42 : 0.12) }];
  for (const root of o.roots) { const a = facing(root.turn), tip = wideAt(o, 0, a); for (const back of o.whole ? [0.2] : [0.12, 0.36]) if (tip - back > o.wide) spots.push({ x: Math.cos(a) * (tip - back), z: Math.sin(a) * (tip - back), r: o.whole ? 0.36 : 0.2 }); }
  return spots;
}

const list = (from: readonly number[]) => from.map(c => new THREE.Color(c));
export const oakValues = {
  uRich: { value: OAKS.flatMap(o => list(o.colors)) }, uMoss: { value: list([0x2a443f, 0x4c6a3c, 0x7d9142, 0xb3b755]) },
  uBarkA: { value: OAKS.map(o => new THREE.Vector4(o.grain, o.patch, o.plate, o.twist)) }, uBarkB: { value: OAKS.map(o => new THREE.Vector4(o.moss, o.mossHigh, o.gold, o.lichen)) }, uBarkC: { value: OAKS.map(o => new THREE.Vector2(o.shade, o.whole ? 1 : 0)) },
  /** How much closer the lines around leaves are to the leaf's own color, from 0 to 1. */
  uLeafSoft: { value: 0 },
};
/** calm is 1 where a branch leaves the trunk, so that only the light shows there and no grain ends. */
/** Bark in flat pieces of color with thin cracks. Needs hash, edge and uToSun. around is a point on a circle, high the height, kind the design. */
export const RICH = /* glsl */`uniform vec3 uRich[${OAKS.length * 6}], uMoss[4]; uniform vec4 uBarkA[${OAKS.length}], uBarkB[${OAKS.length}]; uniform vec2 uBarkC[${OAKS.length}];
/** An edge between two tones of bark, which runs over softly on the smooth kinds. */
float tone(float d, float soft) { return soft > .5 ? smoothstep(-.075, .075, d) : edge(d); }
float pick(vec2 i, float n) { return hash(vec2(mod(i.x, n), i.y)); }
/** Smooth noise that meets itself around the trunk, n times around. */
float pn(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(pick(i, n), pick(i + vec2(1, 0), n), f.x), mix(pick(i + vec2(0, 1), n), pick(i + 1., n), f.x), f.y); }
vec3 rich(vec3 way, vec2 around, float high, float tree, int kind, float calm) {
  vec4 A = uBarkA[kind], B = uBarkB[kind]; int at = kind*6; float soft = uBarkC[kind].y, lines = 1. - .55*soft; float light = dot(way, uToSun), own = floor(tree*37.);
  // On a branch the grain runs along it, with fewer lines around it.
  bool limb = length(around) > 1.5; float u = atan(around.y, around.x)/6.28318 + A.w*high, y = (limb ? length(around)*1.4 : high) + own*3.7;
  float n1 = limb ? 7. : 20., n2 = limb ? 14. : 46., n3 = limb ? 9. : 30., n4 = limb ? 11. : 34.;
  float wide = pn(vec2(u*7., y*1.3), 7.) - .5, g = pn(vec2(u*n1 + wide*2.2, y*.95), n1) - .5, fine = pn(vec2(u*n2 + wide*3., y*2.3 + 7.), n2) - .5, crumb = pn(vec2(u*n3, y*9.), n3) - .5;
  // The edges between light and shade break up along the grain.
  float busy = 1. - calm, rough = (1. - .42*soft)*(A.x*(g*.62 + fine*.42) + (1. - A.x)*(wide*.45 + crumb*.2))*busy, l = light + rough - (B.x > 0. ? .75 : .2)*smoothstep(-.02 - .3*soft, .02 + .3*soft, high - uBarkC[kind].x + rough*.9);
  vec3 c = mix(uRich[at], mix(uRich[at + 1], mix(uRich[at + 2], uRich[at + 3], tone(l - .46, soft)), tone(l - .02, soft)), tone(l + .42, soft));
  if (B.z > 0.) c = mix(c, uRich[at + 4], tone(l - .74 + .1*smoothstep(1.2, 2.2, high), soft)*B.z);
  else c = mix(c, uRich[at + 4], edge(l - .86)*.8);
  float crack = 0.;
  if (A.x > 0.) { float broken = pn(vec2(u*9., y*1.7 + 3.), 9.); crack = max(crack, edge(.05*A.x*busy - .01*calm - abs(g + .06))*edge(broken - .36));
    float thin = pn(vec2(u*n4 + wide*2.6, y*1.25 + 21.), n4) - .5, gone = pn(vec2(u*17. + 5., y*2.1 + 13.), 17.);
    crack = max(crack, edge(.05*busy - .01*calm - abs(thin - .04))*edge(gone - .5)*.62*A.x);
    c = mix(c, light > -.1 ? uRich[at + 4] : uRich[at + 2], edge(.04*busy - .01*calm - abs(thin + .16))*edge(.46 - gone)*edge(l + .3)*.55*A.x*lines); }
  if (A.y > 0.) {
    // Broad pieces of older and younger bark, one over the other.
    float warp = pn(vec2(u*13. + 2., y*3.6), 13.) - .5, p = pn(vec2(u*8. + warp*1.1, y*1.9 + warp*.7), 8.) + crumb*.12, pale = p - .56, old = .38 - p;
    c = mix(c, mix(c, light > -.15 ? uRich[at + 4] : uRich[at + 2], .5), edge(pale)*A.y); c = mix(c, mix(c, uRich[at], .5), edge(old)*A.y);
    crack = max(crack, max(edge(.018 - abs(pale + .012)), edge(.016 - abs(old + .012)))*edge(wide + .12)*A.y);
    float fleck = pn(vec2(u*26., y*11. + 5.), 26.); c = mix(c, uRich[at + 1], edge(fleck - .8)*step(-.2, light)*.7*A.y);
  }
  if (A.z > 0.) {
    // Long plates, each a little lighter or darker, with a deep gap around it.
    vec2 q = vec2(u*13. + wide*.9 + crumb*.12, y*1.45 + crumb*.1); vec2 home = floor(q); float near = 9., next = 9., mine = 0.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 cell = home + vec2(i, j), d = cell + .2 + .6*vec2(pick(cell, 13.), pick(cell + 40., 13.)) - q; float far = length(d); if (far < near) { next = near; near = far; mine = pick(cell + 9., 13.); } else next = min(next, far); }
    float gap = next - near + crumb*.16 + fine*.12; c *= mine > .66 ? 1.16 : mine < .3 ? .86 : 1.;
    c = mix(c, c*1.22, edge(.2 - gap)*step(0., light)); crack = max(crack, edge(.075 - gap));
  }
  c = mix(c, mix(uRich[at + 5], c, .18), crack*.9*lines);
  if (B.w > 0.) { float spot = pn(vec2(u*12., y*3.4 + 11.), 12.) + crumb*.22 - .7; c = mix(c, mix(uRich[at + 4], vec3(.5, .62, .5), .55)*(light > .1 ? 1. : .55), edge(spot)*B.w*.85); }
  // Moss: thick at the foot and on what faces up, thinner higher, and more of it away from the sun.
  float m = (pn(vec2(u*9. + 4., y*2.2), 9.) - .5)*.9 + (pn(vec2(u*34., y*11.), 34.) - .5)*.5 + (1. - smoothstep(0., B.y*1.7, high))*.95 - .5*smoothstep(.16, .0, high) - light*.16 + way.y*.35 - (1.22 - B.x*.62);
  float ml = light + crumb*.5 + way.y*.3; vec3 moss = mix(uMoss[0], mix(uMoss[1], mix(uMoss[2], uMoss[3], edge(ml - .95)), edge(ml - .25)), edge(ml + .3));
  if (B.x <= 0.) return c;
  c = mix(c, uRich[at]*.8, edge(m + .05)*.75); return mix(c, moss, edge(m)); }`;
