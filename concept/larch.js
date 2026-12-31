// The larches of the Golden Larches: dark near the trunk and light at the tips, and no two kinds in quite the same color, height or lean.
import { clamp, leaf, MODE, newId, ramp, RIGHT, rr, shade, ss, SUN, T, TOCAM, tube, V } from './engine.js';
/** Shade to light. Every tree gets one, so that no two neighbors have the same color. */
export const TONES = {
  gold: ['#7a452b', '#b06e2c', '#dda035', '#f3c447', '#fbe07c'], honey: ['#74402b', '#a9632b', '#d58f30', '#edb03f', '#f8d06c'], lemon: ['#7a5a2c', '#ae8732', '#dcb23f', '#f2d358', '#fbeb95'],
  amber: ['#6d322a', '#a44e2a', '#d2752e', '#ea9a42', '#f7bf66'], rust: ['#622b2c', '#97402b', '#c65f32', '#e08048', '#f1a969'], moss: ['#5c5a30', '#8a873a', '#b8b045', '#d9c95a', '#eee083'],
};
const FLAT = V(TOCAM.x, 0, TOCAM.z).normalize();
function base(p, s, o) { const { bend = 0, H = 5.3 } = o, h = H * s, trunk = t => V(p.x, p.y - .15 + h * t, p.z).addScaledVector(RIGHT, bend * s * t * t); tube([trunk(0), trunk(.35), trunk(.65), trunk(.95)], t => .17 * s * (1 - t * .93) + .13 * s * Math.exp(-t * 26), '#8a5f4c', { n: 20, m: 12, mode: MODE.bark, line: .6 }); shade(p.x, p.z, 1.7 * s, .6); return trunk; }
/** Where the branches start: [height 0..1, angle], from the lowest up, never in rows. */
const spread = (n, pow = 1.15) => [...Array(n)].map((_, i) => [Math.pow((i + .5) / n, pow), i * 2.39996 + rr(-.5, .5)]);

/** Short dark twigs near the trunk, so that no long bare stem shows. */
function inner(trunk, s, slim, tones, many) { for (let i = 0; i < many; i++) { const t = Math.pow((i + .5) / many, 1.1), a = i * 2.39996 + rr(-.4, .4), out = V(Math.cos(a), 0, Math.sin(a)); if (out.dot(FLAT) < -.3) continue; const R = (1.72 * Math.pow(1 - t, .82) + .12) * s * slim, q = trunk(.18 + t * .8).addScaledVector(out, R * rr(.08, .42)).add(V(0, rr(-.1, .06) * R, 0)), l = rr(.28, .42) * s * (1 - .45 * t); leaf('oval', q, out.clone().multiplyScalar(.8).add(V(rr(-.5, .5), -.55, rr(-.5, .5))).normalize(), V(0, .7, 0).addScaledVector(TOCAM, .8).normalize(), l, l * .52, ramp(tones, rr(.04, .2) + .16 * Math.max(0, out.dot(SUN))), { bend: .15, line: .1 }); } }
/** One larch. o: tones, slim, H (how high at size 1), bend (how far its top leans). */
export function larch(p, s, o) {
  const { tones, slim = 1 } = o, trunk = base(p, s, o), gone = rr(0, 6.28); inner(trunk, s, slim, tones, 380);
  for (const [t, a] of spread(80, 1.18)) { const out = V(Math.cos(a), 0, Math.sin(a)); if (out.dot(FLAT) < -.72) continue;
    const R = (1.72 * Math.pow(1 - t, .82) + .12) * s * slim * rr(.7, 1.16) * (1 - .28 * Math.max(0, Math.cos(a - gone)) * ss(0, .3, t) * ss(.8, .5, t)), root = trunk(.15 + t * .82), side = V(-out.z, 0, out.x), drop = Math.min((.42 - .36 * t) * R * rr(.8, 1.25), root.y - p.y - .3 * s), c = new T.CatmullRomCurve3([root.clone(), root.clone().addScaledVector(out, R * .4).add(V(0, -drop * .32, 0)), root.clone().addScaledVector(out, R * .78).addScaledVector(side, rr(-.08, .08) * R).add(V(0, -drop * .95, 0)), root.clone().addScaledVector(out, R).addScaledVector(side, rr(-.1, .1) * R).add(V(0, -drop, 0))]), sun = out.dot(SUN), n = Math.max(4, Math.round(R / (.15 * s))), id = newId(), hue = rr(-.13, .1);
    for (let i = n; i >= 1; i--) { const f = .16 + .84 * i / n, q = c.getPoint(f), d = c.getTangent(f), L = (.40 * (1 - .5 * f) + .08) * Math.min(s, R * 1.1) * rr(.85, 1.15) * (.7 + .5 * (1 - t)), li = .1 + .3 * sun + .58 * Math.pow(f, 1.5) + hue + .06 * t; for (const k of [-1, 1]) leaf('oval', q, d.clone().multiplyScalar(.85).addScaledVector(side, k * .8).add(V(0, -.22, 0)).normalize(), V(0, 1, 0).addScaledVector(out, .35).addScaledVector(TOCAM, .35).normalize(), L, L * .5, ramp(tones, li), { bend: .16, line: .35, id, fold: -.1, halves: [1.03, .95] }); }
    leaf('oval', c.getPoint(.96), c.getTangent(.96), V(0, 1, 0).addScaledVector(TOCAM, .5).normalize(), .26 * s * (1 - .4 * t), .12 * s, ramp(tones, .66 + .28 * sun + hue), { line: .35, id }); }
  tip(trunk, s, tones);
}
function tip(trunk, s, tones) { const id = newId(); for (let i = 0; i < 9; i++) { const a = i * 2.4, k = i / 9; leaf('long', trunk(.92 + .08 * k), V(Math.cos(a) * .7, .5 + k, Math.sin(a) * .7).normalize(), TOCAM, .3 * s * (1 - .4 * k), .12 * s, ramp(tones, .4 + .4 * k), { line: .35, id }); } }

