// Concept art, not used by the game yet: the Grumblehive and the Bellstilt, in tiles, facing +z.
import * as THREE from 'three';
import { COLORS, INK } from '../view/palette';
import { face } from './imps';
import { ball, lathe, Model, O, spike, tube, type P } from './model';
const { golds, woods } = COLORS, TAU = Math.PI * 2;
const AMBER = 0xf5a51f;
const wrap = (n: number, fn: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) fn(i / n * TAU, i); };

function bee(m: Model, at: P, turn: P, s = 1) {
  m.in(at, turn, s, () => {
    m.blob(golds[1], O, [0.062, 0.058, 0.085]);
    m.add(new THREE.TorusGeometry(0.056, 0.014, 6, 14), INK, [0, 0, -0.012]); m.mark(new THREE.TorusGeometry(0.044, 0.014, 6, 14), INK, [0, 0, -0.05]);
    for (const q of [-1, 1]) { m.add(spike(), 0xeaf7ff, [q * 0.02, 0.045, 0], [0.1, 0, -q * 0.9], [0.045, 0.14, 0.012]); m.spot(INK, [q * 0.028, 0.015, 0.075], 0.014); }
  });
}

/** A fallen beehive that got up and grew legs. */
export function hive(pose: 'idle' | 'throw') {
  const m = new Model(), up = pose === 'throw';
  const straw = [0xe9ad3e, 0xd9952f, 0xf2be55], rings: [number, number][] = [[0.36, 0.3], [0.44, 0.41], [0.475, 0.53], [0.47, 0.65], [0.43, 0.77], [0.36, 0.88], [0.265, 0.975], [0.15, 1.04]];
  const feet: P[] = [[-0.2, 0, 0.14], [0.2, 0, 0.14], [-0.17, 0, -0.18], [0.17, 0, -0.18]];
  feet.forEach(([x, , z], i) => { const k = up && i === 1 ? 0.12 : 0; m.add(tube([[x * 0.8, 0.34, z * 0.8], [x * 1.45, 0.2, z * 1.4 + k], [x * 1.25, 0.02, z * 1.5 + k]], t => 0.058 - 0.012 * t), woods[1]); m.blob(woods[0], [x * 1.25, 0.03, z * 1.5 + 0.05 + k], [0.075, 0.04, 0.1]); });
  m.in([0, up ? 0.02 : 0, 0], [up ? -0.24 : -0.08, up ? 0.25 : 0, up ? 0.08 : -0.05], 1, () => {
    m.add(lathe([[0, 0.22], [0.34, 0.26], [0.44, 0.45], [0.46, 0.62], [0.41, 0.8], [0.3, 0.93], [0, 1.06]]), straw[1]!);
    rings.forEach(([r, y], i) => m.add(new THREE.TorusGeometry(r, 0.068, 9, 36).rotateX(Math.PI / 2), straw[i % 2 ? 2 : 0]!, [0, y, 0]));
    // bindings
    wrap(9, (a, i) => { if (Math.cos(a) > 0.55) return; const [r, y] = rings[1 + i % 5]!; m.add(new THREE.CapsuleGeometry(0.022, 0.1, 4, 6), woods[1], [Math.sin(a) * (r + 0.065), y, Math.cos(a) * (r + 0.065)], [0, a, 0.25]); });
    // the doorway, with its face inside: amber eyes, brows like drops of wax
    m.add(new THREE.TorusGeometry(0.25, 0.048, 9, 34), woods[2], [0, 0.61, 0.43], [-0.16, 0, 0], [1.24, 1.08, 1]);
    m.in([0, 0.61, 0.375], [-0.16, 0, 0], 1, () => { const R: P = [0.32, 0.29, 0.21]; m.mark(ball(30, 20), 0xf3cf94, O, O, R);
      face(m, R, { x: 0.44, y: 0.08, w: 0.083, h: 0.098, iris: 0xc8661a, glint: 0xffc75a, brow: woods[1], angry: up, mouth: up ? 'open' : 'tiny', my: -0.5, mw: 0.062, blush: 0xec8f6a, bx: 0.76, by: -0.32 }); });
    // honey running over the top and out of the door
    m.add(lathe([[0.27, 0.985], [0.3, 1.02], [0.24, 1.08], [0.12, 1.125], [0, 1.14]]), AMBER);
    ([[-0.95, 0.36, 0.055], [0.98, 0.42, 0.06], [2.2, 0.3, 0.05], [3.3, 0.4, 0.06], [4.4, 0.25, 0.05]] as const).forEach(([a, long, w]) => {
      const p = (t: number): P => { const y = 1.03 - t * long, r = y > 0.97 ? 0.26 : 0.26 + Math.min(0.29, Math.sqrt(0.97 - y) * 0.52); return [Math.sin(a) * r, y, Math.cos(a) * r]; };
      m.add(tube([p(0), p(0.33), p(0.66), p(1)], t => w * (0.8 + 0.5 * t ** 3), 14), AMBER); m.blob(AMBER, p(1), w * 1.35); const q = p(0.97); m.spot(golds[3], [q[0] * 1.13 - 0.015, q[1] + 0.02, q[2] * 1.13], w * 0.32);
    });
    m.spot(golds[3], [-0.12, 1.1, 0.12], [0.05, 0.016, 0.03], [0.5, 0, 0]);
    m.add(tube([[0, 0.395, 0.5], [0.02, 0.3, 0.52], [0.02, 0.24, 0.51]], t => 0.035 + 0.02 * t, 8), AMBER);
    // twig arms and the honey dipper
    const arm = (a: P, b: P, c: P) => { m.add(tube([a, b, c], t => 0.05 - 0.01 * t), woods[1]); m.blob(woods[2], c, 0.065); };
    const hand: P = up ? [-0.62, 1.02, -0.18] : [-0.7, 0.5, 0.32];
    arm([-0.4, 0.62, 0.08], up ? [-0.66, 0.72, -0.02] : [-0.64, 0.6, 0.16], hand);
    arm([0.4, 0.62, 0.08], [0.62, 0.52, 0.2], up ? [0.74, 0.74, 0.42] : [0.55, 0.34, 0.4]);
    m.in(hand, up ? [-0.75, 0.2, 0.25] : [0.25, 0, 0.25], 1, () => {
      m.bar([0, -0.26, 0], [0, 0.5, 0], 0.03, 0.032, woods[3]);
      for (let i = 0; i < 5; i++) m.add(new THREE.CylinderGeometry(0.115 - Math.abs(i - 2) * 0.018, 0.115 - Math.abs(i - 2) * 0.018, 0.035, 16), woods[3], [0, 0.46 + i * 0.056, 0]);
      m.blob(AMBER, [0, 0.62, 0], [0.15, 0.17, 0.15]); m.spot(golds[3], [-0.05, 0.69, 0.115], [0.035, 0.045, 0.02]);
      if (!up) { m.add(tube([[0.04, 0.5, 0.08], [0.05, 0.38, 0.11], [0.05, 0.3, 0.11]], t => 0.03 + 0.012 * t, 8), AMBER); }
    });
  });
  bee(m, up ? [0.6, 1.3, 0.2] : [0.62, 1.05, 0.25], [0, -0.6, 0.2]); bee(m, [-0.32, 1.42, 0.2], [0.1, 0.7, 0]); bee(m, up ? [0.15, 1.5, -0.3] : [0.3, 1.36, -0.15], [0, 2, 0.1]);
  return m;
}

export function honey(m = new Model(), at: P = O, r = 0.17) {
  m.blob(AMBER, at, [r, r * 0.92, r * 1.12]); m.spot(golds[3], [at[0] - r * 0.4, at[1] + r * 0.55, at[2] + r * 0.6], r * 0.2);
  m.add(tube([[at[0], at[1], at[2] - r * 0.8], [at[0] + 0.02, at[1] - r * 0.1, at[2] - r * 1.8], [at[0], at[1] - r * 0.5, at[2] - r * 2.7]], t => r * 0.5 * (1 - t * 0.85), 10), AMBER);
  return m;
}

export function puddle(color: number, lit: number, rim: number | null, r: number, seed = 1) {
  const m = new Model(), shape = (k: number) => { const s = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, q = r * k * (1 + 0.13 * Math.sin(a * 3 + seed) + 0.09 * Math.sin(a * 5 + seed * 2.3)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } return new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false }).rotateX(-Math.PI / 2); };
  if (rim !== null) m.add(shape(1.07), rim); 
  m.add(shape(1), color, [0, rim === null ? 0.01 : 0.02, 0]);
  for (const [a, d, q] of [[2.4, 0.5, 0.2], [2.9, 0.62, 0.1], [5.6, 0.45, 0.13]] as const) m.mark(new THREE.CylinderGeometry(1, 1, 0.01, 18), lit, [Math.cos(a) * r * d, 0.062, Math.sin(a) * r * d], [0, 0.733, 0], [r * q * 1.7, 1, r * q * 0.7]);
  return m;
}

/** A bellflower on three long stilts. */
export function stilts(pose: 'walk' | 'drop') {
  const m = new Model(), drop = pose === 'drop', petal = 0x8fd0ec, deep = 0x4f9ccb, pale = 0xe4f6fb, stem = 0x9c4a5a, joint = 0xd9776a, leaves = 0x3f7f7c;
  const size = 0.8, top = drop ? 1.5 : 1.72;
  // The legs grow out of the crown and arch over the bell. Knees and feet stay farther out than the bell is wide (0.66), so nothing touches.
  const leg = (a: number, knee: number, out: number, up = 0, side = 0) => { const at = (r: number, y: number, more = 0): P => [Math.sin(a + more) * r, y, Math.cos(a + more) * r], lift = drop ? 0.3 : 0.2;
    m.add(tube([at(0.05, top + 0.06), at(knee * 0.42, top + lift + 0.1), at(knee * 0.86, top + lift), at(knee + 0.12, top * 0.66, side * 0.5), at(out, up + 0.07, side)], t => 0.055 - 0.03 * t, 34, 9), stem);
    m.blob(joint, at(knee * 0.87, top + lift - 0.005), [0.07, 0.07, 0.07]); m.blob(joint, at(out, up + 0.045, side), [0.075, 0.05, 0.085]); };
  leg(-1.2, 0.84, drop ? 1.02 : 0.9, 0, drop ? 0 : 0.22); leg(1.2, 0.84, drop ? 1.02 : 0.98, drop ? 0 : 0.3, drop ? 0 : -0.3); leg(2.75, 0.84, drop ? 1.02 : 0.92);
  m.in([0, top, 0], [drop ? 0 : -0.16, 0, 0], [size * (drop ? 1.06 : 1), size * (drop ? 0.92 : 1), size * (drop ? 1.06 : 1)], () => {
    const six = (g: THREE.BufferGeometry) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), low = Math.max(0, (-y - 0.35) / 0.55), w = Math.cos(a * 6); p.setXYZ(i, x * (1 + 0.05 * w + low * 0.12 * w), y - low * low * 0.17 * w, z * (1 + 0.05 * w + low * 0.12 * w)); } return g; };
    m.add(six(new THREE.LatheGeometry([[0.7, -0.98], [0.58, -0.84], [0.5, -0.64], [0.47, -0.4], [0.4, -0.16], [0.24, 0.02], [0, 0.07]].map(p => new THREE.Vector2(...(p as [number, number]))), 48)), petal);
    m.add(six(new THREE.LatheGeometry([[0, -0.25], [0.3, -0.3], [0.42, -0.62], [0.52, -0.84], [0.67, -0.975]].map(p => new THREE.Vector2(...(p as [number, number]))), 48)), deep);
    wrap(6, (a, i) => { if (i) m.mark(tube([[Math.sin(a) * 0.42, -0.16, Math.cos(a) * 0.42], [Math.sin(a) * 0.5, -0.42, Math.cos(a) * 0.5], [Math.sin(a) * 0.54, -0.65, Math.cos(a) * 0.54], [Math.sin(a) * 0.68, -0.88, Math.cos(a) * 0.68]], t => 0.017 * (1.2 - t), 12, 5), deep); });
    // the crown of leaves leaves the face free
    wrap(7, a => { const front = Math.cos(a) > 0.4; m.add(spike(), leaves, [Math.sin(a) * 0.08, 0.06, Math.cos(a) * 0.08], [front ? 1.75 : 1.95, a, 0], [0.1, front ? 0.34 : 0.46, 0.035]); });
    m.add(tube([[0, 0.02, 0], [0, 0.2, 0], [0.08, 0.36, 0], [0.24, 0.4, 0], [0.3, 0.27, 0], [0.2, 0.22, 0]], t => 0.06 * (1 - t * 0.6), 24), leaves);
    // violet eyes, and leaves of its crown for brows
    m.in([0, -0.42, 0], O, 1, () => face(m, [0.5, 1.15, 0.565], { x: 0.4, y: -0.01, w: 0.125, h: 0.148, iris: 0x8a4fb8, glint: 0xd9b0f5, brow: leaves, angry: drop, mouth: drop ? 'open' : 'tiny', my: -0.2, mw: 0.095, blush: 0xe9a0c4, bx: 0.68, by: -0.16 }));
    if (!drop) { m.bar([0, -0.4, 0], [0.03, -0.98, 0.06], 0.03, 0.03, golds[0]); m.blob(golds[1], [0.03, -1.1, 0.07], [0.17, 0.19, 0.17]); m.spot(golds[3], [-0.03, -1.02, 0.21], [0.04, 0.05, 0.02]); }
    m.spot(pale, [-0.3, -0.12, 0.2], [0.05, 0.09, 0.03], [-0.6, -0.9, 0]);
  });
  return m;
}

/** The poison cloud it drops: round puffs on the ground, purple so that they show on grass. */
export function cloud(r = 1) {
  const m = new Model();
  wrap(11, (a, i) => m.blob([0x7a4fa3, 0x9a6bc4, 0x8659b3][i % 3]!, [Math.sin(a) * r * 0.72, 0.13 + (i % 2) * 0.05, Math.cos(a) * r * 0.72], [0.3 * r, 0.2 * r, 0.3 * r]));
  wrap(6, (a, i) => m.blob([0xb48ad8, 0x9a6bc4][i % 2]!, [Math.sin(a + 0.4) * r * 0.36, 0.26, Math.cos(a + 0.4) * r * 0.36], [0.31 * r, 0.24 * r, 0.31 * r]));
  wrap(7, (a, i) => m.glow(ball(10, 8), 0xc8f27a, [Math.sin(a * 2 + 1) * r * 0.55, 0.42 + (i % 3) * 0.13, Math.cos(a * 2 + 1) * r * 0.55], O, 0.035 + (i % 2) * 0.015));
  return m;
}
