// @ts-nocheck
// The Shared Loaf, the sign of Alodine's followers, in every form it has in the ruins. Its outline is in marks.js.
import * as THREE from 'three';
import { MARKS } from './marks.js';
import { seeded } from '../src/rules/map';
const { sin, cos } = Math, E = Math.PI / 2;
/** Old red paint left in the cut, the pale ground that was chiseled for it, the stone around. KEEP: how well it has lasted (1 not at all, 1.14 best). */
export const RED = 0xc64a2c, FIELD = 0xdccfb8, KEEP = 1.12, PALE = [0xcbc2b0, 0xbfb5a5, 0xd3cab8];
const cutIn = (k, dx = 0) => (g, w, h, c) => { for (const q of [g, c]) { q.fillStyle = q === c ? '#' + new THREE.Color(RED).getHexString() : '#000'; for (const p of MARKS.loaf) { q.beginPath(); for (const [x, y] of p) q.lineTo(dx + x * k, h / 2 + y * k); q.closePath(); q.fill(); } } };
export function loafs(S) {
  /** Draws without using up the scene's random numbers, so nothing else moves. */
  const quiet = f => { const kept = S.rnd; S.rnd = seeded(2929); try { f(); } finally { S.rnd = kept; } };
  const disc = (x, y, z, k, how) => S.disc('loaf' + k, k, cutIn(k * .84), x, y, z, FIELD, how, undefined, KEEP);
  /** A round field with the mark, on an upright face. k is its radius. */
  const face = (x, y, z, k, turn = 0) => quiet(() => S.in(0, 0, turn, 0, () => disc(x, y, z + .012, k, 'up')));
  const plaque = k => { S.shape(new THREE.CylinderGeometry(k * 1.16, k * 1.2, .3, 20).rotateX(E), PALE[0], 0, 0, 0); disc(0, 0, .165, k, 'up'); };
  return { quiet, face,
    /** A round plaque on a round wall: angle, height, radius. */
    onWall: (rad, a, y, k) => quiet(() => S.in(sin(a) * rad, cos(a) * rad, a, y, () => plaque(k))),
    /** The same on the inner side of a round wall. */
    inside: (rad, a, y, k) => quiet(() => S.in(sin(a) * (rad - .72), cos(a) * (rad - .72), a + Math.PI, y, () => plaque(k))),
    /** Cut into a round floor, read from the viewer's side. */
    floor: (y, k) => quiet(() => disc(0, y, 0, k, 0)),
    slab: (h, k) => { S.round(.8); S.box(0, h / 2, 0, k * 2.5, h, .46, PALE, { cut: .1 }); disc(0, h - k * 1.2, .262, k, 'up'); },
    block: k => { S.round(k); S.box(0, k, 0, k * 2.6, k * 2.4, .6, PALE, { cut: .08 }); disc(0, k, .332, k, 'up'); },
    /** An old standing stone with a wheel of knots, whose middle was chiseled away for the new mark. */
    great: (KNOT, tint) => { S.round(1.4); S.box(0, .16, 0, 3.5, .34, 1.1, PALE); S.box(0, 2.05, 0, 3, 3.6, .5, PALE[0], { cut: .16 }); S.disc('loafwheel', 1.34, KNOT.wheel(1.34, tint, 0, { n: 9, hole: .86 }), 0, 2.25, .272, PALE[0], 'up', undefined, 1.08); disc(0, 2.25, .285, .98, 'up'); },
    /** A block that broke through the middle of the mark. */
    half: k => { S.round(.9); const s = new THREE.Shape([[-1, -.75], [.2, -.75], [.34, -.35], [.12, -.02], [.31, .33], [.16, .75], [-1, .75]].map(([x, y]) => new THREE.Vector2(x * k, y * k))); S.shape(new THREE.ExtrudeGeometry(s, { depth: .42, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 1 }).translate(0, .72 * k, -.42), PALE[0], 0, 0, 0);
      const [u0, v0, u1, v1] = S.sheet.add('loafhalf' + k, 2 * k, 1.5 * k, cutIn(.66 * k, .04 * k)), P = new THREE.ShapeGeometry(s).toNonIndexed().getAttribute('position').array, N = [], U = []; for (let i = 0; i < P.length; i += 3) { N.push(0, 0, 1); U.push(u0 + (u1 - u0) * (P[i] / k + 1) / 2, v0 + (v1 - v0) * (P[i + 1] / k + .75) / 1.5, KEEP); } S.put(P, N, null, FIELD, U, () => [1, 0, 0], new THREE.Matrix4().makeTranslation(0, .72 * k, .045)); },
  };
}
