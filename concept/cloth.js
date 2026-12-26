// A little life in the hood and the skirt: the tip of the hood trails behind and swings, and the hem follows the legs. Everything else stays still.
import * as THREE from 'three';

/** How far things move, in the figure's own units. The figure is 42 tall. */
export const SWAY = { hood: 1.7, hoodTrail: 1.8, hoodBob: 0.7, hem: 0.8, hemLegs: 1.1, hemTrail: 0.9, hemBob: 0.35, turn: 0.35 };
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How loose a corner is, from 0 to 1. The hood is loosest at its tip, the cloak at its hem. */
const LOOSE = { head: (x, y, z) => smooth(5, 17, y * 0.55 - z * 0.83) ** 1.3, body: (x, y) => (1 - smooth(4, 19, y)) ** 1.2 };

/** A copy of a shape whose corners can move. It shares everything else with the first. */
export function loosen(shape, name) {
  if (!LOOSE[name]) return shape;
  const out = new THREE.BufferGeometry(), at = shape.getAttribute('position'), which = [], much = [];
  for (const [key, a] of Object.entries(shape.attributes)) out.setAttribute(key, key === 'position' ? a.clone().setUsage(THREE.DynamicDrawUsage) : a);
  out.setIndex(shape.index);
  for (let i = 0; i < at.count; i++) { const w = LOOSE[name](at.getX(i), at.getY(i), at.getZ(i)); if (w > 0.005) { which.push(i); much.push(w); } }
  out.userData = { rest: at.array, which, much };
  return out;
}

/** A weight on a spring: it goes after `to`, a little late, and swings past it once or twice when it stops. */
const spring = (s, to, seconds, stiff, calm) => { for (let left = seconds; left > 0; left -= 0.008) { const t = Math.min(left, 0.008); s.v += ((to - s.at) * stiff * stiff - s.v * 2 * calm * stiff) * t; s.at += s.v * t; } return s.at; };

/** Call after the pose. ahead and side: which way they go, seen from the way they look. */
export function swing(figure, seconds, ahead, side, turn) {
  const { parts, stride, sway } = figure, c = figure.cloth ??= { x: { at: 0, v: 0 }, z: { at: 0, v: 0 }, hx: { at: 0, v: 0 }, hz: { at: 0, v: 0 }, turn };
  const spun = seconds > 0 ? Math.max(-8, Math.min(8, Math.atan2(Math.sin(turn - c.turn), Math.cos(turn - c.turn)) / seconds)) : 0; c.turn = turn;
  const step = Math.sin(stride) * sway, bob = Math.cos(stride * 2) * sway;
  const x = spring(c.x, step * SWAY.hood - side * sway * SWAY.hoodTrail + spun * SWAY.turn, seconds, 15, 0.35), z = spring(c.z, -ahead * sway * SWAY.hoodTrail, seconds, 12, 0.35);
  const hx = spring(c.hx, step * SWAY.hem - side * sway * SWAY.hemTrail - spun * SWAY.turn * 0.4, seconds, 18, 0.4), hz = spring(c.hz, -ahead * sway * SWAY.hemTrail, seconds, 14, 0.4);
  move(parts.head, (at, w) => { at[0] += x * w; at[1] += (bob * SWAY.hoodBob + z * 0.25) * w; at[2] += z * w; });
  // Each side of the skirt goes along with the leg behind it.
  move(parts.body, (at, w, px, pz) => { const legs = -Math.max(-1, Math.min(1, px / 4)) * step * ahead * SWAY.hemLegs, front = smooth(-4, 4, pz); at[0] += hx * w; at[1] += bob * SWAY.hemBob * w; at[2] += (hz * (1 - front * 0.7) + legs * (0.8 + front * 0.8)) * w; });
}
const spot = [0, 0, 0];
function move(part, by) {
  const shape = part.children[0].geometry, { rest, which, much } = shape.userData, p = shape.getAttribute('position'), a = p.array;
  if (!which) return;
  for (let k = 0; k < which.length; k++) { const i = which[k] * 3; spot[0] = rest[i]; spot[1] = rest[i + 1]; spot[2] = rest[i + 2]; by(spot, much[k], rest[i], rest[i + 2]); a[i] = spot[0]; a[i + 1] = spot[1]; a[i + 2] = spot[2]; }
  p.needsUpdate = true;
}
