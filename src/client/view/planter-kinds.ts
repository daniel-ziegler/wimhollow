// Sketches for upgraded planters: one kind for each biome, in two steps, with charms that hang from their corners. Only for the proposal's picture.
import * as THREE from 'three';
import { bare, join, part, put } from './shapes';
import { board, petal, soft, times, TONES, tube, turned, veined, type Three, type Tones } from './soft';

type G = THREE.BufferGeometry;
export type Kind = 'forest' | 'hollow' | 'mountain';
const LIGHT: Tones = [0x9a6a48, 0xe6bd86, 0xffe3b4], PURPLE: Tones = [0x3c2a58, 0x7a5f9c, 0xa88cc0], SLATE: Tones = [0x6b6a92, 0xb9c0da, 0xe8eefa];
const SILVER: Tones = [0x6d7ea6, 0xd5e4f4, 0xffffff], SNOW: Tones = [0xa9bfe0, 0xf4f9ff, 0xffffff], NUT: Tones = [0xb8743c, 0xf6b850, 0xffdf86], CUP: Tones = [0x7a4636, 0xb87048, 0xd89a68];
const CAP: Tones = [0x8f3f78, 0xe07fae, 0xffb9d2], MOSS: Tones = [0x3f6f8c, 0x86c2c4, 0xcdeee0], PALE: Tones = [0xb8a8c8, 0xf4e8f0, 0xffffff];
const WOODS: Record<Kind, Tones> = { forest: LIGHT, hollow: PURPLE, mountain: SLATE };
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

/** One side with its boards, between two posts. `tall`: how much higher than the plain one. */
const side = (kind: Kind, tall: number) => {
  const w = WOODS[kind], rows = tall > 0 ? 3 : 2, all: G[] = [], step = (0.29 + tall) / rows;
  for (let i = 0; i < rows; i++) all.push(soft(put(board(0.84, step * 0.94, 0.08, 0.02), [0, 0.015 + step * (i + 0.5), -0.455 - (i % 2 ? 0.006 : 0)]), w, c => times(c, i % 2 ? 0.92 : 1.02)));
  if (kind === 'mountain') all.push(soft(put(board(0.86, 0.045, 0.12, 0.02), [0, 0.32 + tall, -0.455]), SNOW));
  return all;
};
const post = (kind: Kind, tall: number, i: number): { solid: G[]; glow: G[] } => {
  const x = -0.44, z = -0.44, top = 0.36 + tall, glow: G[] = [];
  const solid = [soft(put(board(0.15, top, 0.15, 0.03), [x, top / 2, z]), kind === 'mountain' ? SILVER : kind === 'forest' ? TONES.bark : PURPLE, c => times(c, kind === 'hollow' ? 0.8 : 1))];
  if (kind === 'forest') solid.push(...acorn([x, top, z], 1 + tall));
  if (kind === 'hollow') { solid.push(...mushroom([x, top - 0.02, z], 1 + tall * 1.4)); glow.push(...spots([x, top - 0.02, z], 1 + tall * 1.4)); }
  if (kind === 'mountain') { solid.push(ball([x, top + 0.01, z], [0.1, 0.045, 0.1], SNOW), shaft([x, top + 0.03, z], 0.9 + tall), ice([x, top + 0.03, z], 0.9 + tall), shaft([x + 0.05, top + 0.02, z + 0.04], 0.55, [0.3, i, -0.4]), ice([x + 0.05, top + 0.02, z + 0.04], 0.55, [0.3, i, -0.4])); }
  return { solid, glow };
};

// ---- the second step: something that grows up at the back ----
const crown = (kind: Kind): { solid: G[]; glow: G[] } => {
  const solid: G[] = [], glow: G[] = [], B = -0.44, H = 1.16;
  const arch: Three[] = [[B, 0.4, 0.44], [B - 0.02, 0.85, 0.4], [B, H, 0.16], [B, H + 0.04, 0], [B, H, -0.16], [B - 0.02, 0.85, -0.4], [B, 0.4, -0.44]];
  if (kind === 'mountain') {
    solid.push(soft(put(board(0.11, 0.8, 0.11, 0.03), [B, 0.75, 0.44]), SILVER), soft(put(board(0.11, 0.8, 0.11, 0.03), [B, 0.75, -0.44]), SILVER), soft(put(board(0.14, 0.1, 1.06, 0.03), [B, 1.14, 0]), SLATE), soft(put(board(0.17, 0.05, 1.1, 0.025), [B, 1.21, 0]), SNOW));
    for (let i = 0; i < 6; i++) { const z = -0.36 + i * 0.145, k = 0.55 + 0.35 * ((i * 0.62) % 1); solid.push(ice([B, 1.1, z], k, [Math.PI, 0, 0]), shaft([B, 1.1, z], k, [Math.PI, 0, 0])); }
  } else {
    solid.push(soft(tube(arch, () => 0.045, 26, 8), kind === 'forest' ? TONES.bark : PURPLE));
    const curve = new THREE.CatmullRomCurve3(arch.map(p => new THREE.Vector3(...p)));
    for (let i = 0; i < 15; i++) {
      const p = curve.getPoint(0.06 + 0.88 * i / 14), a = i * 2.4;
      if (kind === 'forest') { solid.push(leafAt([p.x + 0.03, p.y, p.z], [0.5, a, 0.7], 0.19, i % 3 ? [0xb8743c, 0xf2b63d, 0xffdf86] : [0x8f3352, 0xe8674a, 0xff9a68])); if (i % 4 === 1) solid.push(...acorn([p.x + 0.07, p.y - 0.12, p.z], 0.5)); }
      else { if (i % 2) solid.push(ball([p.x, p.y + 0.02, p.z], 0.065, MOSS)); if (i % 4 === 2) { const hang: Three = [p.x + 0.05, p.y - 0.2, p.z]; solid.push(soft(tube([[p.x + 0.05, p.y, p.z], [p.x + 0.05, p.y - 0.12, p.z]], () => 0.01, 3, 5), PURPLE)); const bell = turned([[0, 0], [0.075, 0.0], [0.08, 0.03], [0.05, 0.085], [0, 0.1]]); bell.deleteAttribute('aLocal'); glow.push(bare(part(put(bell, hang), 0x8ff0e0))); } }
    }
  }
  return { solid, glow };
};

// ---- charms ----
export type Charm = 'sun' | 'moon' | 'dandelion' | 'melon' | 'butterfly' | 'star' | 'tortoise' | 'egg' | 'bell' | 'scarecrow';
export const CHARMS: readonly Charm[] = ['sun', 'moon', 'dandelion', 'melon', 'butterfly', 'star', 'tortoise', 'egg', 'bell', 'scarecrow'];
const GOLD: Tones = [0xd98a2b, 0xffd25a, 0xfff3b8], CREAM: Tones = [0xd9c3b0, 0xfff3dc, 0xffffff], INK: Tones = [0x2b2140, 0x4a3a63, 0x6d5a88], STRAW: Tones = [0xb98232, 0xf0c765, 0xffeaa6];
const plate = (points: readonly (readonly [number, number])[], thick: number, tones: Tones, at: Three = [0, 0, 0]) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 10 }); return soft(put(g, [at[0], at[1], at[2] - thick / 2]), tones); };
const starry = (n: number, big: number, small: number, turn = Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n + turn, r = i % 2 ? small : big; return [Math.cos(a) * r, Math.sin(a) * r] as const; });
/** A charm around 0,0,0, facing +z and about 0.3 across. */
export function charm(what: Charm): G[] {
  const eye = (x: number, y: number, z: number, r = 0.012) => ball([x, y, z], r, INK);
  switch (what) {
    case 'sun': return [plate(starry(10, 0.165, 0.112), 0.03, [0xd9642b, 0xffa63e, 0xffd27a]), ball([0, 0, 0.012], [0.098, 0.098, 0.045], GOLD), eye(-0.032, 0.012, 0.055), eye(0.032, 0.012, 0.055), soft(tube([[-0.025, -0.025, 0.056], [0, -0.038, 0.056], [0.025, -0.025, 0.056]], () => 0.006, 8, 5), INK)];
    case 'moon': {
      const out: [number, number][] = [], back: [number, number][] = [];
      for (let i = 0; i <= 18; i++) { const a = 0.9 + i / 18 * 4.48; out.push([Math.cos(a) * 0.15, Math.sin(a) * 0.15]); }
      for (let i = 0; i <= 14; i++) { const a = 5.05 - i / 14 * 3.82; back.push([0.058 + Math.cos(a) * 0.112, Math.sin(a) * 0.112]); }
      return [plate([...out, ...back], 0.045, [0x6f7fc4, 0xc9d8ff, 0xffffff], [0.02, 0, 0]), plate(starry(5, 0.048, 0.021), 0.016, GOLD, [0.075, -0.005, 0])];
    }
    case 'dandelion': {
      const parts = [soft(tube([[0, -0.17, 0], [0.012, -0.09, 0], [0, 0.03, 0]], () => 0.012, 8, 6), [0x3f7d3a, 0x86bf4d, 0xc8e88a]), ball([0, 0.045, 0], 0.035, [0x8a6a3a, 0xc9a35c, 0xf0d79a])];
      for (let i = 0; i < 64; i++) { const y = 1 - (i + 0.5) / 64 * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; const d: Three = [Math.cos(a) * r, y, Math.sin(a) * r]; parts.push(ball([d[0] * 0.105, 0.045 + d[1] * 0.105, d[2] * 0.105], 0.021, [0xb9c6dc, 0xf6f9ff, 0xffffff])); }
      parts.push(leafAt([0, -0.15, 0], [0, 0, 0.9], 0.11, [0x3f7d3a, 0x86bf4d, 0xc8e88a]), leafAt([0, -0.15, 0], [0, 0, -0.9], 0.11, [0x3f7d3a, 0x86bf4d, 0xc8e88a]));
      return parts;
    }
    case 'melon': return [soft(put(new THREE.SphereGeometry(1, 40, 20), [0, -0.015, 0], [0, 0, 0], [0.15, 0.128, 0.13]), [0x2f7d4a, 0x7ccf5e, 0xc9f08a], c => { if (Math.cos(Math.atan2(c.p.x, c.p.z) * 9) > 0.15) times(c, 0.42, 0.62, 0.62); }), soft(tube([[0, 0.1, 0], [0.005, 0.135, 0], [0.035, 0.16, 0]], () => 0.013, 6, 7), [0x3f6b3a, 0x7fae4a, 0xbfe07e]), leafAt([0.01, 0.11, 0.02], [0.8, 0, -1.2], 0.1, [0x3f7d3a, 0x86bf4d, 0xc8e88a])];
    case 'butterfly': {
      const WING: Tones = [0xc2477e, 0xff8fb8, 0xffd3e2], LOW: Tones = [0xd9642b, 0xffb05a, 0xffe0a8];
      return [...[-1, 1].flatMap(s => [leafAt([s * 0.012, 0.0, 0], [0, 0, -s * 0.85], 0.2, WING), leafAt([s * 0.012, 0.0, 0.004], [0, 0, -s * 2.25], 0.15, LOW), ball([s * 0.095, 0.082, 0.014], [0.026, 0.026, 0.01], CREAM), soft(tube([[s * 0.006, 0.07, 0.01], [s * 0.025, 0.12, 0.015], [s * 0.055, 0.14, 0.015]], () => 0.006, 6, 5), INK)]), ball([0, -0.01, 0.01], [0.02, 0.085, 0.022], INK), ball([0, 0.075, 0.01], 0.027, INK)];
    }
    case 'star': return [plate(starry(5, 0.135, 0.062), 0.04, GOLD, [0.03, 0.035, 0]), ...[[-0.1, -0.075, 0.5], [-0.065, -0.115, 0.15], [-0.13, -0.03, 0.85]].map(([x, y, t]) => soft(put(new THREE.CapsuleGeometry(0.015, 0.1, 4, 8), [x!, y!, 0], [0, 0, -0.8]), t! > 0.4 && t! < 0.6 ? [0xd9642b, 0xffa63e, 0xffd27a] : [0x5f8fd8, 0xa9d8ff, 0xf0fbff]))];
    case 'tortoise': {
      const SKIN: Tones = [0x6b8f4a, 0xb9d878, 0xe8f7b4];
      return [soft(turned([[0, 0], [0.128, 0.0], [0.13, 0.02], [0.1, 0.085], [0.05, 0.125], [0, 0.135]]).translate(0, -0.045, 0), [0x8a4a3a, 0xc98450, 0xf0bd84]), ...[[0, 0.03], [-0.062, 0.02], [0.062, 0.02]].map(([x, y]) => ball([x!, y!, 0.098 - Math.abs(x!) * 0.55 - (y! - 0.02) * 0.6], [0.026, 0.026, 0.014], [0x6d3328, 0x9c5a3c, 0xc98450])), ball([0.158, 0.0, 0.01], [0.048, 0.044, 0.042], SKIN), eye(0.172, 0.012, 0.05), ball([0.12, -0.035, 0.01], [0.04, 0.03, 0.03], SKIN), ...[[-0.075, 0.06], [0.07, 0.06], [-0.075, -0.05], [0.07, -0.05]].map(([x, z]) => ball([x!, -0.07, z!], [0.032, 0.04, 0.03], SKIN)), ball([-0.138, -0.04, 0], [0.03, 0.014, 0.014], SKIN)];
    }
    case 'egg': return [ball([0, -0.005, 0], [0.105, 0.14, 0.1], [0x4f8fa0, 0xa6e0dc, 0xecfffa]), ...[[-0.05, 0.05, 0.026], [0.045, 0.02, 0.02], [-0.015, -0.05, 0.028], [0.05, -0.075, 0.017], [0.015, 0.095, 0.015], [-0.07, -0.03, 0.014]].map(([x, y, r]) => { const z = 0.1 * Math.sqrt(Math.max(0, 1 - (x! / 0.105) ** 2 - ((y! + 0.005) / 0.14) ** 2)); return ball([x!, y!, z], [r!, r!, 0.008], [0x7a4636, 0xb87048, 0xd89a68]); })];
    case 'bell': return [soft(turned([[0, -0.1], [0.135, -0.1], [0.128, -0.07], [0.088, 0.0], [0.07, 0.07], [0.03, 0.115], [0, 0.12]]), [0xb8743c, 0xf6b850, 0xffe594]), soft(put(new THREE.TorusGeometry(0.128, 0.014, 8, 28), [0, -0.092, 0], [Math.PI / 2, 0, 0]), [0xb8743c, 0xffd98a, 0xfff6cf]), ball([0, -0.12, 0], 0.033, [0x7a4636, 0xb87048, 0xd89a68]), ...[-1, 1].map(s => ball([s * 0.045, 0.125, 0.01], [0.045, 0.028, 0.02], [0x9c2f4c, 0xf0634a, 0xff9a80])), ball([0, 0.125, 0.018], 0.02, [0x9c2f4c, 0xf0634a, 0xff9a80])];
    case 'scarecrow': return [soft(put(turned([[0, 0], [0.12, 0.0], [0.125, 0.012], [0.07, 0.022], [0.055, 0.09], [0, 0.11]]), [0, 0.065, 0], [0, 0, 0.12]), STRAW), ball([0, 0.02, 0], [0.078, 0.076, 0.07], CREAM), eye(-0.028, 0.025, 0.066, 0.013), eye(0.028, 0.025, 0.066, 0.013), soft(tube([[-0.03, -0.012, 0.064], [0, -0.024, 0.068], [0.03, -0.012, 0.064]], () => 0.006, 8, 5), [0x9c2f4c, 0xd9455a, 0xff9a80]), soft(put(turned([[0, 0], [0.085, 0], [0.075, 0.05], [0.04, 0.1], [0, 0.11]]), [0, -0.15, 0]), [0x3d6fa8, 0x6fb0e0, 0xb9e0ff]), ...[-1, 1].map(s => soft(put(new THREE.CapsuleGeometry(0.02, 0.07, 4, 8), [s * 0.085, -0.085, 0], [0, 0, s * 1.2]), [0x3d6fa8, 0x6fb0e0, 0xb9e0ff])), ...[-1, 1].map(s => ball([s * 0.135, -0.07, 0], 0.022, STRAW))];
  }
}
/** A charm on a hook at the left corner of what people see, or at the right one. */
function hung(what: Charm, tall: number, right: boolean, kind: Kind): G[] {
  const s = right ? 1 : -1, h = 0.31 + tall, at = (out: number, y: number): Three => [s * (0.44 + out / Math.SQRT2), y, -s * (0.44 + out / Math.SQRT2)], K = 1.06;
  return [soft(tube([at(0.06, h - 0.02), at(0.15, h + 0.12), at(0.27, h + 0.13), at(0.3, h + 0.09)], () => 0.017, 14, 7), kind === 'mountain' ? SILVER : [0x4a3a4c, 0x8a7484, 0xc4b0b8]),
    soft(tube([at(0.3, h + 0.095), at(0.3, h - 0.01)], () => 0.009, 4, 5), CREAM),
    ...charm(what).map(g => put(g, at(0.3, h - 0.125), [0, Math.PI / 4, 0], K))];
}

/** A shade over the back half, like the hood of a cradle, so that people still see what grows. It rests on the arch of a grand planter, and on two sticks of its own before that. */
function hood(kind: Kind, tall: number): G[] {
  const top = tall ? 1.27 : 1.12, foot = top - 0.5, arc = (r: number) => Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI; return [Math.cos(a) * (0.5 + r), foot + Math.sin(a) ** 0.85 * (0.5 + r)] as const; });
  const shape = new THREE.Shape([...arc(0.02), ...arc(-0.015).reverse()].map(([x, y]) => new THREE.Vector2(x, y)));
  const cloth: Tones = [0x2c3a78, 0x4f63ae, 0x8a9be0], g = put(new THREE.ExtrudeGeometry(shape, { depth: 0.56, bevelEnabled: false }), [-0.5, 0, 0], [0, Math.PI / 2, 0]);
  const hem = (x: number) => soft(tube(arc(0.005).map(([z, y]) => [x, y, z] as Three), () => 0.022, 40, 7), [0xb9a58c, 0xfff0cc, 0xffffff]);
  const stars = [[0.35, -0.3], [0.52, -0.08], [0.72, -0.32], [0.3, -0.05], [0.88, -0.12]].map(([t, x]) => { const a = t! * Math.PI; return ball([x!, foot + Math.sin(a) ** 0.85 * 0.522, -Math.cos(a) * -0.522], 0.024, GOLD); });
  const sticks = tall ? [] : [-1, 1].map(s => soft(tube([[-0.44, 0.25, s * 0.44], [-0.46, foot + 0.05, s * 0.49]], () => 0.03, 4, 7), kind === 'mountain' ? SILVER : kind === 'forest' ? TONES.bark : PURPLE));
  return [soft(g, cloth), hem(-0.5), hem(0.06), ...stars, ...sticks];
}

/** The whole planter without its soil. step 1 is the biome's planter, step 2 the grand one. charms: one on the left corner, then one on the right. */
export function planterKind(kind: Kind, step: number, charms: readonly Charm[], lit = false, covered = false): { solid: G; glow?: G } {
  const tall = step > 1 ? 0.1 : 0, solid: G[] = [], glow: G[] = [];
  for (let i = 0; i < 4; i++) { const p = post(kind, tall, i); solid.push(...quarter([...side(kind, tall), ...p.solid], i)); glow.push(...quarter(p.glow, i)); }
  if (kind === 'forest') for (let i = 0; i < 3; i++) solid.push(leafAt([-0.3 + i * 0.07, 0.3 + tall, 0.47], [0.9, i * 0.9 - 0.8, 0], 0.13, i % 2 ? [0x8f3352, 0xe8674a, 0xff9a68] : [0xb8743c, 0xf2b63d, 0xffdf86]));
  if (kind === 'hollow') solid.push(...[[-0.3, 0.31, 0.46, 0.055], [-0.22, 0.32, 0.47, 0.04], [0.47, 0.31, 0.28, 0.05], [0.46, 0.3, 0.2, 0.038]].map(([x, y, z, r]) => ball([x!, y! + tall, z!], r!, MOSS)));
  if (step > 1) { const c = crown(kind); solid.push(...c.solid); glow.push(...c.glow); }
  if (covered) solid.push(...hood(kind, tall));
  if (lit) glow.push(starlit().glow);
  charms.forEach((c, i) => solid.push(...hung(c, tall, i > 0, kind)));
  return { solid: join(solid), ...(glow.length && { glow: join(glow) }) };
}
/** What a starlit plant has on top: a few gold stars that shine by themselves. */
export function starlit(): { glow: G } {
  const star = (at: Three, k: number) => { const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.045 : 0.1; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); })); return bare(part(put(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }).deleteAttribute('uv'), at, [-0.5, 0.73, 0], k), 0xffe27a)); };
  return { glow: join([star([0.1, 1.0, 0.1], 1.5), star([-0.25, 0.75, 0.3], 0.7), star([0.4, 0.8, -0.1], 0.6)]) };
}
