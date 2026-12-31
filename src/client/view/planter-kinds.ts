// Planters with a frame of the forest, the Hollow or the mountain, the arch on top of it, and the trinkets that hang from their corners. What they do is in rules/planters.ts.
// The left and right corner are those that people see: the camera looks from +x and +z.
import * as THREE from 'three';
import { bare, join, part, put } from './shapes';
import type { HomeId, TrinketId } from '../../rules/planters';
import { board, petal, soft, times, TONES, tube, turned, veined, toward, type Corner, type Three, type Tones } from './soft';

type G = THREE.BufferGeometry;
type Kind = HomeId;
const LIGHT: Tones = [0x9a6a48, 0xe6bd86, 0xffe3b4], PURPLE: Tones = [0x3c2a58, 0x7a5f9c, 0xa88cc0], SLATE: Tones = [0x6b6a92, 0xb9c0da, 0xe8eefa];
const SILVER: Tones = [0x6d7ea6, 0xd5e4f4, 0xffffff], SNOW: Tones = [0xa9bfe0, 0xf4f9ff, 0xffffff], NUT: Tones = [0xb8743c, 0xf6b850, 0xffdf86], CUP: Tones = [0x7a4636, 0xb87048, 0xd89a68];
const CAP: Tones = [0x8f3f78, 0xe07fae, 0xffb9d2], MOSS: Tones = [0x3f6f8c, 0x86c2c4, 0xcdeee0], PALE: Tones = [0xb8a8c8, 0xf4e8f0, 0xffffff];
const AUTUMN: Tones = [0xb8743c, 0xf2b63d, 0xffdf86], RUST: Tones = [0x8f3352, 0xe8674a, 0xff9a68];
const WOODS: Record<Kind, Tones> = { forest: LIGHT, hollow: PURPLE, mountain: SLATE };
/** Shines by itself, in one color. */
const shining = (shape: G, at: Three, color: number, turn: Three = [0, 0, 0], k = 1) => { for (const name of ['aLocal', 'uv']) shape.deleteAttribute(name); return bare(part(put(shape, at, turn, k), color)); };
const quarter = (parts: G[], i: number) => parts.map(p => put(p, [0, 0, 0], [0, i * Math.PI / 2, 0]));
const ball = (at: Three, size: Three | number, tones: Tones) => soft(put(new THREE.SphereGeometry(1, 18, 13), at, [0, 0, 0], size), tones);

const acorn = ([x, y, z]: Three, k: number) => [
  soft(put(turned([[0, 0], [0.075, 0.015], [0.108, 0.09], [0.1, 0.17], [0, 0.18]]), [x, y, z], [0, 0, 0], k), NUT),
  soft(put(turned([[0.02, 0], [0.118, 0.0], [0.12, 0.025], [0.075, 0.07], [0, 0.082]]), [x, y + 0.15 * k, z], [0, 0, 0], k * 1.02), CUP),
  soft(put(tube([[0, 0, 0], [0.005, 0.05, 0], [0.025, 0.085, 0]], () => 0.014, 4, 6), [x, y + 0.24 * k, z], [0, 0, 0], k), CUP)];
const mushroom = ([x, y, z]: Three, k: number, tones: Tones = CAP) => [
  soft(put(turned([[0, 0], [0.05, 0], [0.042, 0.09], [0.05, 0.14], [0, 0.15]]), [x, y, z], [0, 0, 0], k), PALE),
  soft(put(turned([[0, 0.0], [0.12, -0.02], [0.145, 0.015], [0.11, 0.09], [0, 0.13]]), [x, y + 0.12 * k, z], [0, 0, 0], k), tones)];
const spots = ([x, y, z]: Three, k: number) => [0, 1, 2, 3, 4].map(i => { const a = i * 1.26 + 0.4; return bare(part(put(new THREE.SphereGeometry(0.021 * k, 8, 6), [x + Math.sin(a) * 0.105 * k, y + 0.193 * k, z + Math.cos(a) * 0.105 * k]), 0x9ff4e6)); });
const ice = ([x, y, z]: Three, k: number, lean: Three = [0, 0, 0]) => soft(put(new THREE.CylinderGeometry(0, 0.05, 0.12, 5).translate(0, 0.17, 0).toNonIndexed(), [x, y, z], lean, k), [0x4f86c4, 0xa8dcf4, 0xf0fcff]);
const shaft = ([x, y, z]: Three, k: number, lean: Three = [0, 0, 0]) => soft(put(new THREE.CylinderGeometry(0.05, 0.035, 0.12, 5).translate(0, 0.05, 0).toNonIndexed(), [x, y, z], lean, k), [0x4f86c4, 0x8fcdee, 0xd8f4ff]);
const leafAt = (at: Three, turn: Three, long: number, tones: Tones) => soft(put(petal({ long, wide: long * 0.62, thick: 0.014, bend: 0.5 }), at, turn), tones, veined);

/** One side with its boards, along x at the far side. `tall`: how much higher than the plain one. */
const side = (kind: Kind, tall: number, from = -0.42, to = 0.42) => {
  const wide = to - from, x = (from + to) / 2, w = WOODS[kind], rows = tall > 0 ? 3 : 2, all: G[] = [], step = (0.29 + tall) / rows;
  for (let i = 0; i < rows; i++) all.push(soft(put(board(wide, step * 0.94, 0.08, 0.02), [x, 0.015 + step * (i + 0.5), -0.455 - (i % 2 ? 0.006 : 0)]), w, c => times(c, i % 2 ? 0.92 : 1.02)));
  if (kind === 'mountain') all.push(soft(put(board(wide + 0.02, 0.045, 0.092, 0.02), [x, 0.32 + tall, -0.452]), SNOW));
  return all;
};
/** How far from the middle the posts stand, in tiles. */
const EDGE = 0.425;
const post = (kind: Kind, tall: number, i: number): { solid: G[]; glow: G[] } => {
  // Nothing on it reaches over to the next planter.
  const x = -EDGE, z = -EDGE, top = 0.36 + tall, glow: G[] = [];
  const solid = [soft(put(board(0.14, top, 0.14, 0.03), [x, top / 2, z]), kind === 'mountain' ? SILVER : kind === 'forest' ? TONES.bark : PURPLE, c => times(c, kind === 'hollow' ? 0.8 : 1))];
  if (kind === 'forest') solid.push(...acorn([x + 0.02, top, z + 0.02], 0.78));
  if (kind === 'hollow') { const at: Three = [x + 0.03, top - 0.02, z + 0.03]; solid.push(...mushroom(at, 0.72)); glow.push(...spots(at, 0.72)); }
  if (kind === 'mountain') { solid.push(ball([x, top + 0.01, z], [0.08, 0.045, 0.08], SNOW), shaft([x, top + 0.03, z], 0.9 + tall), ice([x, top + 0.03, z], 0.9 + tall), shaft([x + 0.05, top + 0.02, z + 0.04], 0.55, [0.3, i, -0.4]), ice([x + 0.05, top + 0.02, z + 0.04], 0.55, [0.3, i, -0.4])); }
  return { solid, glow };
};

// ---- the arch ----
/** It stands at the back left. half: how far it reaches to both sides, and it is higher over a plot. */
const crown = (kind: Kind, half = 0.42): { solid: G[]; glow: G[] } => {
  const solid: G[] = [], glow: G[] = [], B = -0.41, plot = half > 0.5, H = plot ? 1.5 : 1.16, many = plot ? 27 : 15;
  if (kind === 'mountain') {
    for (const z of [half, -half]) solid.push(soft(put(board(0.11, H - 0.36, 0.11, 0.03), [B, (H + 0.34) / 2, z]), SILVER));
    solid.push(soft(put(board(0.14, 0.1, half * 2 + 0.18, 0.03), [B, H - 0.02, 0]), SLATE), soft(put(board(0.17, 0.05, half * 2 + 0.22, 0.025), [B, H + 0.05, 0]), SNOW));
    const icicles = plot ? 12 : 6;
    for (let i = 0; i < icicles; i++) { const z = (i / (icicles - 1) - 0.5) * (half * 2 - 0.16), k = 0.55 + 0.35 * ((i * 0.62) % 1); solid.push(ice([B, H - 0.06, z], k, [Math.PI, 0, 0]), shaft([B, H - 0.06, z], k, [Math.PI, 0, 0])); }
    return { solid, glow };
  }
  const arch: Three[] = [[B, 0.4, half], [B - 0.02, H * 0.73, half * 0.91], [B, H, half * 0.36], [B, H + 0.04, 0], [B, H, -half * 0.36], [B - 0.02, H * 0.73, -half * 0.91], [B, 0.4, -half]];
  solid.push(soft(tube(arch, () => 0.045, plot ? 40 : 26, 8), kind === 'forest' ? TONES.bark : PURPLE));
  const curve = new THREE.CatmullRomCurve3(arch.map(p => new THREE.Vector3(...p)));
  for (let i = 0; i < many; i++) {
    const p = curve.getPoint(0.06 + 0.88 * i / (many - 1)), a = i * 2.4;
    if (kind === 'forest') { solid.push(leafAt([p.x + 0.03, p.y, p.z], [0.5, a, 0.7], 0.19, i % 3 ? AUTUMN : RUST)); if (i % 4 === 1) solid.push(...acorn([p.x + 0.07, p.y - 0.12, p.z], 0.5)); continue; }
    if (i % 2) solid.push(ball([p.x, p.y + 0.02, p.z], 0.065, MOSS));
    if (i % 4 !== 2) continue;
    solid.push(soft(tube([[p.x + 0.05, p.y, p.z], [p.x + 0.05, p.y - 0.12, p.z]], () => 0.01, 3, 5), PURPLE));
    glow.push(shining(turned([[0, 0], [0.075, 0.0], [0.08, 0.03], [0.05, 0.085], [0, 0.1]]), [p.x + 0.05, p.y - 0.2, p.z], 0x8ff0e0));
  }
  return { solid, glow };
};

// ---- trinkets ----
const GOLD: Tones = [0xd98a2b, 0xffd25a, 0xfff3b8], CREAM: Tones = [0xd9c3b0, 0xfff3dc, 0xffffff], INK: Tones = [0x2b2140, 0x4a3a63, 0x6d5a88], STRAW: Tones = [0xb98232, 0xf0c765, 0xffeaa6];
const plate = (points: readonly (readonly [number, number])[], thick: number, tones: Tones, at: Three = [0, 0, 0]) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 10 }); return soft(put(g, [at[0], at[1], at[2] - thick / 2]), tones); };
const starry = (n: number, big: number, small: number, turn = Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n + turn, r = i % 2 ? small : big; return [Math.cos(a) * r, Math.sin(a) * r] as const; });
/** One around 0,0,0, facing +z and about 0.3 across. */
function trinket(what: TrinketId): G[] {
  const eye = (x: number, y: number, z: number, r = 0.012) => ball([x, y, z], r, INK);
  switch (what) {
    case 'sun_catcher': return [plate(starry(10, 0.165, 0.112), 0.03, [0xd9642b, 0xffa63e, 0xffd27a]), ball([0, 0, 0.012], [0.098, 0.098, 0.045], GOLD), eye(-0.032, 0.012, 0.055), eye(0.032, 0.012, 0.055), soft(tube([[-0.025, -0.025, 0.056], [0, -0.038, 0.056], [0.025, -0.025, 0.056]], () => 0.006, 8, 5), INK)];
    case 'moonlight': {
      const out: [number, number][] = [], back: [number, number][] = [];
      for (let i = 0; i <= 18; i++) { const a = 0.9 + i / 18 * 4.48; out.push([Math.cos(a) * 0.15, Math.sin(a) * 0.15]); }
      for (let i = 0; i <= 14; i++) { const a = 5.05 - i / 14 * 3.82; back.push([0.058 + Math.cos(a) * 0.112, Math.sin(a) * 0.112]); }
      return [plate([...out, ...back], 0.045, [0x6f7fc4, 0xc9d8ff, 0xffffff], [0.02, 0, 0]), plate(starry(5, 0.048, 0.021), 0.016, GOLD, [0.075, -0.005, 0])];
    }
    case 'giant_melon': return [soft(put(new THREE.SphereGeometry(1, 40, 20), [0, -0.015, 0], [0, 0, 0], [0.15, 0.128, 0.13]), [0x2f7d4a, 0x7ccf5e, 0xc9f08a], c => { if (Math.cos(Math.atan2(c.p.x, c.p.z) * 9) > 0.15) times(c, 0.42, 0.62, 0.62); }), soft(tube([[0, 0.1, 0], [0.005, 0.135, 0], [0.035, 0.16, 0]], () => 0.013, 6, 7), [0x3f6b3a, 0x7fae4a, 0xbfe07e]), leafAt([0.01, 0.11, 0.02], [0.8, 0, -1.2], 0.1, [0x3f7d3a, 0x86bf4d, 0xc8e88a])];
    case 'butterfly': {
      const WING: Tones = [0xc2477e, 0xff8fb8, 0xffd3e2], LOW: Tones = [0xd9642b, 0xffb05a, 0xffe0a8];
      return [...[-1, 1].flatMap(s => [leafAt([s * 0.012, 0.0, 0], [0, 0, -s * 0.85], 0.2, WING), leafAt([s * 0.012, 0.0, 0.004], [0, 0, -s * 2.25], 0.15, LOW), ball([s * 0.095, 0.082, 0.014], [0.026, 0.026, 0.01], CREAM), soft(tube([[s * 0.006, 0.07, 0.01], [s * 0.025, 0.12, 0.015], [s * 0.055, 0.14, 0.015]], () => 0.006, 6, 5), INK)]), ball([0, -0.01, 0.01], [0.02, 0.085, 0.022], INK), ball([0, 0.075, 0.01], 0.027, INK)];
    }
    case 'falling_star': return [plate(starry(5, 0.135, 0.062), 0.04, GOLD, [0.03, 0.035, 0]), ...[[-0.1, -0.075, 0.5], [-0.065, -0.115, 0.15], [-0.13, -0.03, 0.85]].map(([x, y, t]) => soft(put(new THREE.CapsuleGeometry(0.015, 0.1, 4, 8), [x!, y!, 0], [0, 0, -0.8]), t! > 0.4 && t! < 0.6 ? [0xd9642b, 0xffa63e, 0xffd27a] : [0x5f8fd8, 0xa9d8ff, 0xf0fbff]))];
    case 'tortoise': {
      const SKIN: Tones = [0x6b8f4a, 0xb9d878, 0xe8f7b4];
      return [soft(turned([[0, 0], [0.128, 0.0], [0.13, 0.02], [0.1, 0.085], [0.05, 0.125], [0, 0.135]]).translate(0, -0.045, 0), [0x8a4a3a, 0xc98450, 0xf0bd84]), ...[[0, 0.03], [-0.062, 0.02], [0.062, 0.02]].map(([x, y]) => ball([x!, y!, 0.098 - Math.abs(x!) * 0.55 - (y! - 0.02) * 0.6], [0.026, 0.026, 0.014], [0x6d3328, 0x9c5a3c, 0xc98450])), ball([0.158, 0.0, 0.01], [0.048, 0.044, 0.042], SKIN), eye(0.172, 0.012, 0.05), ball([0.12, -0.035, 0.01], [0.04, 0.03, 0.03], SKIN), ...[[-0.075, 0.06], [0.07, 0.06], [-0.075, -0.05], [0.07, -0.05]].map(([x, z]) => ball([x!, -0.07, z!], [0.032, 0.04, 0.03], SKIN)), ball([-0.138, -0.04, 0], [0.03, 0.014, 0.014], SKIN)];
    }
    case 'scarecrow': return [soft(put(turned([[0, 0], [0.12, 0.0], [0.125, 0.012], [0.07, 0.022], [0.055, 0.09], [0, 0.11]]), [0, 0.065, 0], [0, 0, 0.12]), STRAW), ball([0, 0.02, 0], [0.078, 0.076, 0.07], CREAM), eye(-0.028, 0.025, 0.066, 0.013), eye(0.028, 0.025, 0.066, 0.013), soft(tube([[-0.03, -0.012, 0.064], [0, -0.024, 0.068], [0.03, -0.012, 0.064]], () => 0.006, 8, 5), [0x9c2f4c, 0xd9455a, 0xff9a80]), soft(put(turned([[0, 0], [0.085, 0], [0.075, 0.05], [0.04, 0.1], [0, 0.11]]), [0, -0.15, 0]), [0x3d6fa8, 0x6fb0e0, 0xb9e0ff]), ...[-1, 1].map(s => soft(put(new THREE.CapsuleGeometry(0.02, 0.07, 4, 8), [s * 0.085, -0.085, 0], [0, 0, s * 1.2]), [0x3d6fa8, 0x6fb0e0, 0xb9e0ff])), ...[-1, 1].map(s => ball([s * 0.135, -0.07, 0], 0.022, STRAW))];
  }
}
const REED: Tones = [0x9c7a3e, 0xe0c27a, 0xfff0bd], WEFT = new THREE.Color(0x7fae6a);
/** Paints the reeds of woven cloth: over and under, a little green in between. */
const woven = (c: Corner, fine = 26) => { const over = Math.sin(c.p.x * fine * 2) * Math.sin(c.p.z * fine * 2 + c.p.y * fine * 2); times(c, 0.93 + 0.13 * (over > 0 ? 1 : 0)); if (Math.abs(Math.sin(c.p.x * fine / 3)) < 0.2) toward(c, WEFT, 0.7); };
/** Where a trinket hangs, from the middle of its square: just inside the left corner of what people see, or the right one, so that it never reaches over to the next planter. */
export const hangsAt = (right: boolean, arch: boolean): Three => { const s = right ? 1 : -1; return [s * HANGS, 0.5 + (arch ? 0.1 : 0), -s * HANGS]; };
const HANGS = 0.36;
/** One on a crook that stands on the corner post, in a strip of cloth. */
function hung(what: TrinketId, tall: number, right: boolean, kind: Kind): G[] {
  const s = right ? 1 : -1, h = 0.34 + tall, [x, y, z] = hangsAt(right, tall > 0), at = (out: number, up: number): Three => [s * (EDGE + out), up, -s * (EDGE + out)];
  return [soft(tube([at(0.02, h - 0.02), at(0.03, h + 0.2), at(0.015, h + 0.37), at(-0.03, h + 0.43), at(-0.065, h + 0.37)], () => 0.017, 16, 7), kind === 'mountain' ? SILVER : [0x4a3a4c, 0x8a7484, 0xc4b0b8]),
    soft(put(board(0.045, 0.1, 0.014, 0.006), [x, y + 0.2, z], [0, Math.PI / 4, 0]), REED),
    ...trinket(what).map(g => put(g, [x, y, z], [0, Math.PI / 4, 0], 0.95))];
}

// ---- all of it ----
export interface Framed { home: HomeId; arch: boolean; /** Which corner of a garden plot this is, how a row lies, or null for one by itself. */ turn: number | null; /** How long its row is, and which square of it this is. */ row?: { long: number; nth: number } | undefined; left?: TrinketId | undefined; right?: TrinketId | undefined; /** Not for a square in the middle: whether these corners are on it. */ corners?: { left: boolean; right: boolean } }
/** One square of a planter with a frame, without its soil. Those of a plot and a row are drawn turned, so what faces the camera is turned back. */
export function framedPlanter({ home, arch, turn, row, left, right, corners = { left: true, right: true } }: Framed): { solid: G; glow?: G } {
  const tall = arch ? 0.1 : 0, solid: G[] = [], glow: G[] = [], back = (parts: G[]) => (turn ? quarter(parts, -turn) : parts);
  const posts = (i: number, along = 0) => { const p = post(home, tall, i), to = (parts: G[]) => quarter(parts, i).map(g => put(g, [along, 0, 0])); solid.push(...to(p.solid)); glow.push(...to(p.glow)); };
  const arches = (half: number, to: Three, i = 0) => { const c = crown(home, half); for (const [from, all] of [[c.solid, solid], [c.glow, glow]] as const) all.push(...quarter(from, i).map(g => put(g, to))); };
  if (row) {
    // Along x. An arch stands across each end, and across the middle of the long one.
    const { long, nth } = row, first = nth === 0, last = nth === long - 1, middle = long > 4 && nth === long / 2 - 1, from = first ? -0.42 : -0.5, to = last ? 0.42 : 0.5;
    solid.push(...side(home, tall, from, to), ...quarter(side(home, tall, -to, -from), 2));
    if (first) { solid.push(...quarter(side(home, tall), 1)); posts(0); posts(1); if (arch) arches(0.42, [0, 0, 0]); }
    if (last) { solid.push(...quarter(side(home, tall), 3)); posts(2); posts(3); if (arch) arches(0.42, [0, 0, 0], 2); }
    if (middle) { posts(2, 0.5 - EDGE); posts(3, 0.5 - EDGE); if (arch) arches(0.42, [0.91, 0, 0]); }
  } else if (turn === null) {
    for (let i = 0; i < 4; i++) { solid.push(...quarter(side(home, tall), i)); posts(i); }
    if (arch) arches(0.42, [0, 0, 0]);
  } else {
    const p = post(home, tall, turn);
    solid.push(...side(home, tall, -0.42, 0.5), ...quarter(side(home, tall, -0.5, 0.42), 1), ...p.solid); glow.push(...p.glow);
    if (arch && !turn) arches(0.92, [0, 0, 0.5]);
  }
  const lies: G[] = [];
  if (home === 'forest') for (let i = 0; i < 3; i++) lies.push(leafAt([-0.3 + i * 0.07, 0.3 + tall, 0.42], [0.9, i * 0.9 - 0.8, 0], 0.13, i % 2 ? RUST : AUTUMN));
  if (home === 'hollow') lies.push(...[[-0.3, 0.31, 0.44, 0.055], [-0.22, 0.32, 0.45, 0.04]].map(([x, y, z, r]) => ball([x!, y! + tall, z!], r!, MOSS)));
  if (corners.left) solid.push(...back(lies), ...(left ? back(hung(left, tall, false, home)) : []));
  if (corners.right && right) solid.push(...back(hung(right, tall, true, home)));
  return { solid: join(solid), ...(glow.length && { glow: join(glow) }) };
}

const star = (at: Three, k: number) => shining(new THREE.ExtrudeGeometry(new THREE.Shape(starry(5, 0.1, 0.045).map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), at, 0xffe27a, [-0.5, 0.73, 0], k);
/** One that circles whoever ate a Shooting Star Pie. */
/** The golden moon of the Harvest Moon Crêpes, a third of a tile wide. */
export function harvestMoon(): G {
  const out: [number, number][] = [], back: [number, number][] = [];
  for (let i = 0; i <= 26; i++) { const a = 0.75 + i / 26 * 4.78; out.push([Math.cos(a) * 0.17, Math.sin(a) * 0.17]); }
  for (let i = 0; i <= 18; i++) { const a = 5.0 - i / 18 * 3.72; back.push([0.062 + Math.cos(a) * 0.122, Math.sin(a) * 0.122]); }
  return plate([...out, ...back], 0.05, [0xe89a30, 0xffd667, 0xfff8d8], [0, 0, 0]);
}
export const littleStar = () => star([0, 0, 0], 2);
/** What a ripe plant with a starlit fruit has on top: a few gold stars that shine by themselves. */
export const starlit = () => join([star([0.1, 1.0, 0.1], 1.5), star([-0.25, 0.75, 0.3], 0.7), star([0.4, 0.8, -0.1], 0.6)]);
/** A wreath of golden leaves on the soil around a golden plant. */
export const goldenWreath = () => join(Array.from({ length: 11 }, (_, i) => { const a = i / 11 * Math.PI * 2; return leafAt([Math.sin(a) * 0.27, 0.015, Math.cos(a) * 0.27], [1.15, a + 0.5, 0], 0.19, i % 2 ? GOLD : [0xc9822c, 0xf7b83c, 0xffe594]); }));

// ---- as items ----
const item = (g: { solid: G; glow?: G }, k: number, y = 0) => ({ solid: put(g.solid, [0, y, 0], [0, 0, 0], k), ...(g.glow && { glow: put(g.glow, [0, y, 0], [0, 0, 0], k) }) });
const frame = (home: HomeId) => () => item(framedPlanter({ home, arch: false, turn: null }), 0.6);
export const archShape = (home: HomeId) => { const { solid, glow } = crown(home); return { solid: join(solid), ...(glow.length && { glow: join(glow) }) }; };
const archItem = (home: HomeId) => () => { const { solid, glow } = archShape(home), to: Three = [0.24, -0.2, 0]; return { solid: put(solid, to, [0, 0, 0], 0.55), ...(glow && { glow: put(glow, to, [0, 0, 0], 0.55) }) }; };
const hanging = (what: TrinketId) => () => ({ solid: join([...trinket(what).map(g => put(g, [0, 0.27, 0], [0, 0, 0], 1.45)), soft(tube([[0, 0.3, -0.05], [0, 0.5, -0.05]], () => 0.008, 3, 5), REED), soft(put(board(0.06, 0.13, 0.016, 0.006), [0, 0.55, -0.05]), REED)]) });
export const GARDEN_ITEMS = {
  forest_frame: frame('forest'), hollow_frame: frame('hollow'), mountain_frame: frame('mountain'), forest_arch: archItem('forest'), hollow_arch: archItem('hollow'), mountain_arch: archItem('mountain'),
  sun_catcher: hanging('sun_catcher'), moonlight: hanging('moonlight'), butterfly: hanging('butterfly'), falling_star: hanging('falling_star'), tortoise: hanging('tortoise'), scarecrow: hanging('scarecrow'), giant_melon: hanging('giant_melon'),
  /** Folded twice, with a fringe. */
  reed_cloth: () => { const cloth = (y: number, k: number) => soft(put(new THREE.BoxGeometry(0.46 * k, 0.05, 0.34 * k, 46, 2, 34), [0, y, 0]), REED, c => woven(c)); return { solid: join([cloth(0.03, 1), cloth(0.085, 0.97), cloth(0.14, 0.94), ...Array.from({ length: 13 }, (_, i) => soft(put(new THREE.CapsuleGeometry(0.009, 0.05, 3, 6), [-0.21 + i * 0.035, 0.03, 0.19], [1.35, 0, 0]), REED))]) }; },
  /** A round fruit that shines, with a star where its flower was. */
  starlit_fruit: () => ({ solid: join([soft(tube([[0, 0.38, 0], [0.01, 0.45, 0], [0.04, 0.5, 0]], () => 0.016, 5, 7), TONES.bark), leafAt([0.01, 0.41, 0], [0.9, 0.6, 0], 0.2, TONES.leaf), leafAt([0, 0.41, 0], [0.9, -1.8, 0], 0.16, TONES.leaf)]),
    glow: join([soft(put(new THREE.SphereGeometry(1, 40, 28), [0, 0.2, 0], [0, 0, 0], [0.21, 0.2, 0.21]), [0xe08a2c, 0xffd45a, 0xfff6c4], c => { const a = Math.atan2(c.p.x, c.p.z), five = Math.cos(a * 5); times(c, 0.95 + 0.08 * five); }), plate(starry(5, 0.1, 0.045), 0.02, [0xffe9a0, 0xfffbe0, 0xffffff], [0, 0.2, 0.2])]) }),
  /** A large golden seed with a curl on it. */
  heirloom_seed: () => ({ solid: join([soft(put(turned([[0, -0.2], [0.1, -0.17], [0.155, -0.05], [0.13, 0.07], [0.06, 0.17], [0, 0.23]], 20, 28), [0, 0.22, 0], [0, 0, -0.35], [1, 1, 0.72]), GOLD), soft(tube(Array.from({ length: 22 }, (_, i): Three => { const k = i / 21, a = k * 9, r = 0.075 * (1 - k * 0.85); return [Math.cos(a) * r, 0.2 + Math.sin(a) * r, 0.112 + 0.004 * k]; }), () => 0.008, 40, 6), [0xa85a24, 0xd98a2b, 0xffd25a])]) }),
};
