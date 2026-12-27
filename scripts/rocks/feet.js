// Where people bump into rocks: circles that fill the outline of each rock as it is drawn, up to about the height of a person. src/rules/solid-rocks.ts puts them on the land.
// "node scripts/rocks/paint.mjs feet" works them out again. Do that only together with a new land name, because saved worlds hold what stands there now.
import { CLUMPS, cut, GREATS, reach, wideOf } from '../../src/client/view/forest/rocks';
import { fallsRocks } from './falls.js';
import { V } from './rock.js';

// Land looks for solid spots one tile around, so none may be wider. A clump is drawn up to LARGEST times its size.
const WIDEST = 0.7, LARGEST = 1.4;
const WAYS = 72, LOWEST = 0.1, HIGHEST = 1.2; // tiles above the ground
const LOW = 0.18; // people step over stones that are lower than this
const STEP = 0.04, LEFT = 0.07; // how finely it is filled, and how far a circle may stay from the outline
/** How far a rock reaches in each direction at the height of someone who walks by. */
function outline(rock, lowest = LOWEST, highest = HIGHEST) {
  const shape = cut(rock), sharp = 34 / wideOf(rock), y0 = rock.y ?? 0, way = V(0, 0, 0);
  return Array.from({ length: WAYS }, (_, i) => {
    const a = i / WAYS * 6.2832; let far = 0;
    for (let tilt = -0.6; tilt < 1.4; tilt += 0.05) {
      way.set(Math.cos(a) * Math.cos(tilt), Math.sin(tilt), Math.sin(a) * Math.cos(tilt));
      const t = reach(shape, way, sharp), y = way.y * t + y0;
      if (y >= lowest && y <= highest) far = Math.max(far, Math.cos(tilt) * t);
    }
    return [(rock.x ?? 0) + Math.cos(a) * far, (rock.z ?? 0) + Math.sin(a) * far];
  });
}
const inside = (ring, x, z) => { let odd = false; ring.forEach(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length]; if ((az > z) !== (bz > z) && x < ax + (z - az) / (bz - az) * (bx - ax)) odd = !odd; }); return odd; };
const apart = (ring, x, z) => Math.min(...ring.map(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); }));
/** The fewest circles inside some outlines that come close to all of what they hold. `mid` is where [x, z] of the circles are measured from. */
function fill(rings, widest, [mx, mz] = [0, 0]) {
  const spots = [];
  for (const ring of rings) {
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += STEP) for (let z = Math.min(...zs); z <= Math.max(...zs); z += STEP) if (inside(ring, x, z)) spots.push([x, z, Math.min(widest, apart(ring, x, z))]);
  }
  const circles = []; let open = spots;
  while (open.length) {
    let best = null, most = 0;
    for (const c of spots) { if (c[2] < 0.07) continue; let n = 0; for (const p of open) if (Math.hypot(p[0] - c[0], p[1] - c[1]) < c[2] + LEFT) n++; if (n > most) { most = n; best = c; } }
    if (!best || most < 4) break;
    circles.push([best[0] - mx, best[1] - mz, best[2]].map(n => Math.round(n * 100) / 100));
    open = open.filter(p => Math.hypot(p[0] - best[0], p[1] - best[1]) >= best[2] + LEFT);
  }
  return circles;
}
export const feet = () => {
  const falls = list => list.map(({ rock, sill }) => (sill ? [] : fill([outline(rock)], WIDEST, [rock.x, rock.z])));
  return { clumps: CLUMPS.map(rocks => fill(rocks.filter(r => r.size[1] >= LOW).map(outline), WIDEST / LARGEST)), falls: falls(fallsRocks().falls), spring: falls(fallsRocks().spring) };
};
/** The same for the great boulders, which are drawn up to six times as large: people walk by their lowest part, and solid-rocks.ts fills circles that are too wide with smaller ones. */
export const boulders = () => GREATS.map(rocks => fill(rocks.filter(r => r.size[1] >= LOW).map(r => outline(r, 0.02, 0.4)), 1));
