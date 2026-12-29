// @ts-nocheck
import * as K from './kit';
const { THREE, S, M, P, Bx, Ball, Ring, Turn, Rope, Pad, move, range, rnd, T, times, toward, tint, put, PI, O, S2, bare, gear, gem, line, arc, warp, turned, board, book } = K;
const ST = T.pale, DK = [0x545878, 0x8d93ae, 0xc6c9d2], BR = T.bronze, NV = T.navy, L = T.light, DOME = [0x245a72, 0x3f8a9c, 0x7cc0c4];
export const drum = (r0, r1, h, y, tones = ST, n = 48) => S(new THREE.CylinderGeometry(r1, r0, h, n), tones, [0, y + h / 2, 0]);
export const disc = (r, y, tones = L) => bare(S(new THREE.CylinderGeometry(r, r, 0.012, 48), tones, [0, y, 0]));
export const glowRing = (R, r, at = O, turn = O, size = 1) => bare(Ring(R, r, L, at, turn, size));
const flatTurn = [PI / 2, 0, 0];
const moon = (r, at, turn, tones = L) => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0.5, PI * 2 - 0.5, false); s.absarc(r * 0.52, 0, r * 0.6, PI * 2 - 0.9, 0.9, true); return bare(S(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false, curveSegments: 40 }), tones, at, turn)); };
const star = (r, at, turn) => { const s = new THREE.Shape(range(8).map(i => { const q = i % 2 ? r * 0.36 : r, a = i * PI / 4; return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q); })); return bare(S(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), T.butter, at, turn)); };
export const lamp = (p, r = 1.8, k = 0.5, halo = 0.5, glow = 0.4) => [{ p, c: 0x58b8ff, r, k }, { p, c: 0x4fb4ff, r: 0.1, k: 0, halo, glow }];
/** Square path with round corners, for lines on a front. */
const frame = (w, h, r, z = 0) => { const c = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]]; const pts = c.flatMap(([x, y, q]) => range(4).map(i => { const a = (q + i / 3) * PI / 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; })); return [...pts, pts[0]]; };
const tubeOf = (pts, r, tones) => bare(S(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), pts.length * 5, r, 6), tones));
export default {
  bed: { name: 'Floating Bed', note: 'A stone slab that hovers on spirit light, inside a bronze ring.', make: () => {
    const out = [], w = 1.2, l = 1.9; 
    out.push(Bx(w * 0.86, 0.08, l * 0.86, [0, -0.1, 0.05], DK), Bx(w + 0.06, 0.15, l, [0, 0.36, 0], ST, O, 0.06), Bx(w + 0.11, 0.05, l + 0.05, [0, 0.36, 0], BR, O, 0.024));
    out.push(Pad(w - 0.1, 0.22, l - 0.12, T.white, [0, 0.52, 0], O, { r: 0.09 }), Pad(0.82, 0.16, 0.38, DOME, [0, 0.68, -0.66], [0.2, 0, 0], { puff: 0.5 }), Pad(0.44, 0.13, 0.24, T.butter, [0, 0.76, -0.47], [0.45, 0, 0], { puff: 0.4 }));
    out.push(Pad(w + 0.0, 0.32, 1.16, NV, [0, 0.56, 0.31], O, { r: 0.12, puff: 0.1, n: 120 }, c => { const { x, z } = c.p, r = Math.hypot(x, z + 0.02), near = v => Math.abs(v) < 0.011; if (near(r - 0.3) || near(r - 0.38) || near(z + 0.52) || r < 0.2 && Math.hypot(x - 0.075, z - 0.02) > 0.15) tint(c, [0x7fc8ec, 0xa8e4fa, 0xdcf8ff], 1); if (z < -0.53) tint(c, T.white, 1); for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.39; if (Math.hypot(x - Math.cos(a) * 0.47, z + 0.02 - Math.sin(a) * 0.47) < 0.022) tint(c, T.butter, 1); } }));
    // The ring at the head, with a crystal.
    out.push(Ring(0.68, 0.045, BR, [0, 0.82, -0.93]), Ring(0.54, 0.022, BR, [0, 0.82, -0.93], [0, 0.0, 0]), M(new THREE.CylinderGeometry(0.54, 0.54, 0.05, 50), DOME, [0, 0.82, -0.94], flatTurn), ...range(7).map(i => { const a = PI * (0.06 + i * 0.147); return Rope([[Math.cos(a) * 0.2, 0.82 + Math.sin(a) * 0.2, -0.9], [Math.cos(a) * 0.52, 0.82 + Math.sin(a) * 0.52, -0.905]], 0.012, BR, 4, 6); }), ...S2.map(s => Turn([[0, 0], [0.05, 0.02], [0.06, 0.07], [0.03, 0.12], [0, 0.15]], BR, [s * 0.68, 0.76, -0.93])));
    const glow = [bare(Bx(w * 0.8, 0.03, l * 0.81, [0, -0.045, 0.05], L, O, 0.012)), gem(0.11, 0.34, [0, 1.62, -0.93]), glowRing(0.6, 0.012, [0, 0.82, -0.9]), bare(Bx(w + 0.07, 0.02, l + 0.01, [0, 0.31, 0], L, O, 0.008))];
    out.push(...S2.map(s => Rope([[s * 0.12, 1.48, -0.93], [s * 0.17, 1.62, -0.93], [s * 0.1, 1.76, -0.93]], t => 0.018 - 0.008 * t, BR, 10, 8)));
    const up = [0, 0.14, 0]; return { out: move(out, up), glow: move(glow, up), lights: [{ p: [0.55, 0.22, 0.9], c: 0x58b8ff, r: 1.5, k: 0.8 }, ...lamp([0, 1.76, -0.75], 1.4, 0.4, 0.45)] };
  } },
  seat: { name: 'Ring Chair', note: 'You sit inside a bronze hoop, and the seat floats.', make: () => {
    const out = [drum(0.24, 0.18, 0.07, 0, DK), Turn([[0, 0], [0.2, 0.03], [0.3, 0.1], [0.31, 0.14], [0, 0.14]], ST, [0, 0.26, 0]), Ring(0.31, 0.022, BR, [0, 0.4, 0], flatTurn), M(turned([[0, 0], [0.27, 0], [0.31, 0.06], [0.27, 0.12], [0, 0.14]], 18, 44), DOME, [0, 0.41, 0])];
    out.push(Ring(0.4, 0.035, BR, [0, 0.72, -0.2], [-0.12, 0, 0]), M(turned([[0, -0.03], [0.25, -0.03], [0.28, 0], [0.25, 0.05], [0, 0.07]], 16, 44), NV, [0, 0.76, -0.22], [PI / 2 - 0.12, 0, 0]), Ball(0.03, T.butter, [0, 0.77, -0.145], [1, 1, 0.5]), Ball(0.05, BR, [0, 1.13, -0.25]));
    return { out, glow: [disc(0.15, 0.08), glowRing(0.33, 0.01, [0, 0.72, -0.17], [-0.12, 0, 0]), glowRing(0.2, 0.012, [0, 0.075, 0], flatTurn)], lights: [{ p: [0, 0.18, 0.15], c: 0x58b8ff, r: 0.9, k: 0.8 }] };
  } },
  table: { name: 'Moonwell Table', note: 'A ring of spirit light in the stone, with a moon in the middle.', make: () => {
    const out = [drum(0.42, 0.36, 0.08, 0, DK), drum(0.17, 0.13, 0.36, 0.08), Ring(0.17, 0.025, BR, [0, 0.12, 0], flatTurn), Turn([[0, 0], [0.14, 0], [0.3, 0.09], [0.32, 0.11], [0, 0.11]], ST, [0, 0.4, 0]), Turn([[0, 0], [0.7, 0], [0.74, 0.03], [0.74, 0.07], [0.71, 0.09], [0, 0.09]], ST, [0, 0.51, 0], O, 1, undefined, 26, 60), Ring(0.745, 0.022, BR, [0, 0.555, 0], flatTurn)];
    out.push(...gear(0.27, 12, 0.05, BR, [0, 0.3, 0], flatTurn));
    return { out, glow: [glowRing(0.5, 0.014, [0, 0.61, 0], flatTurn), glowRing(0.3, 0.008, [0, 0.61, 0], flatTurn), moon(0.17, [0, 0.612, 0], [-PI / 2, 0, 0.7]), ...range(8).map(i => { const a = i * PI / 4; return line([[Math.cos(a) * 0.34, 0.609, Math.sin(a) * 0.34], [Math.cos(a) * 0.46, 0.609, Math.sin(a) * 0.46]], 0.007); })], lights: [...lamp([0, 0.7, 0], 0.9, 0.35, 0.6, 0.1)] };
  } },
  store: { name: 'Rune Cabinet', note: 'The drawers slide out by themselves when you come near.', make: () => {
    const out = [Bx(1.14, 0.12, 0.5, [0, 0.06, 0], DK), Bx(1.04, 1.26, 0.42, [0, 0.74, 0], ST, O, 0.05), Bx(1.12, 0.07, 0.5, [0, 0.16, 0], BR), Bx(1.12, 0.07, 0.5, [0, 1.37, 0], BR)], glow = [];
    // A half dome on top like the old city's roofs.
    out.push(M(new THREE.SphereGeometry(0.4, 40, 16, 0, PI * 2, 0, PI / 2), DOME, [0, 1.4, 0], O, [1.15, 0.72, 0.52]), Ring(0.4, 0.024, BR, [0, 1.41, 0], flatTurn, [1.15, 0.52, 1]), ...range(5).map(i => { const a = -PI / 2 + (i + 0.5) * PI / 5 + 0; return Rope(range(8).map(j => { const t = j / 7 * PI / 2; return [Math.sin(a) * Math.cos(t) * 0.465, 1.41 + Math.sin(t) * 0.293, Math.cos(a) * Math.cos(t) * 0.212]; }), 0.011, BR, 14, 6); }), Turn([[0, 0], [0.07, 0], [0.05, 0.05], [0, 0.05]], BR, [0, 1.67, 0]));
    glow.push(gem(0.06, 0.18, [0, 1.81, 0]));
    // Four drawers in the left, a tall door in the right.
    range(4).forEach(i => { const y = 0.33 + i * 0.275, o = [0, 0.16, 0, 0.07][i]; out.push(Bx(0.48, 0.24, 0.2, [-0.25, y, 0.14 + o], i % 2 ? DK : ST, O, 0.03), S(new THREE.TorusGeometry(0.04, 0.01, 8, 24), BR, [-0.25, y, 0.25 + o])); glow.push(tubeOf(frame(0.38, 0.15, 0.04, 0.244 + o).map(([a, b, c]) => [a - 0.25, b + y, c]), 0.0065, L)); });
    out.push(Bx(0.46, 1.06, 0.05, [0.26, 0.745, 0.215], NV, O, 0.03)); glow.push(tubeOf(frame(0.38, 0.96, 0.06, 0.243).map(([a, b, c]) => [a + 0.26, b + 0.745, c]), 0.009, L));
    out.push(...gear(0.13, 10, 0.03, BR, [0.26, 0.42, 0.255])); glow.push(line([[0.26, 0.56, 0.245], [0.26, 0.8, 0.245]], 0.008), glowRing(0.09, 0.009, [0.26, 0.92, 0.245]), gem(0.045, 0.13, [0.26, 0.92, 0.25]), line([[0.26, 1.02, 0.245], [0.26, 1.13, 0.245]], 0.008), ...S2.map(s => line([[0.26, 0.68, 0.245], [0.26 + s * 0.1, 0.76, 0.245], [0.26 + s * 0.1, 0.8, 0.245]], 0.007)));
    return { out, glow, lights: [{ p: [0.1, 0.85, 0.6], c: 0x58b8ff, r: 1.1, k: 0.35 }, ...lamp([0, 1.8, 0.05], 0.8, 0.3, 0.3)] };
  } },
  light: { name: 'Claw Lamp', note: 'Three bronze claws around a crystal, as on the city’s towers.', make: () => {
    const out = [drum(0.21, 0.17, 0.08, 0, DK), drum(0.12, 0.085, 0.76, 0.08), Ring(0.125, 0.02, BR, [0, 0.12, 0], flatTurn), Ring(0.095, 0.017, BR, [0, 0.8, 0], flatTurn), Turn([[0, 0], [0.08, 0], [0.15, 0.06], [0.16, 0.09], [0, 0.08]], BR, [0, 0.83, 0]), ...range(3).map(i => { const a = i * PI * 2 / 3 + 0.5, q = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]; return Rope([q(0.13, 0.9), q(0.2, 1.03), q(0.2, 1.2), q(0.12, 1.36), q(0.05, 1.43)], t => 0.026 - 0.016 * t, BR, 24, 9); })];
    return { out, glow: [gem(0.105, 0.38, [0, 1.15, 0], [0, 0.2, 0]), disc(0.12, 0.925), ...range(3).map(i => { const a = i * PI * 2 / 3 + 0.02; return line([[Math.sin(a) * 0.124, 0.14, Math.cos(a) * 0.124], [Math.sin(a) * 0.093, 0.76, Math.cos(a) * 0.093]], 0.008); }), gem(0.022, 0.07, [0.24, 1.42, 0.05]), gem(0.018, 0.06, [-0.21, 1.33, 0.12])], lights: [{ p: [0, 1.15, 0.35], c: 0x58b8ff, r: 2.2, k: 0.8 }, ...lamp([0, 1.15, 0], 0.1, 0, 0.7, 0.45)] };
  } },
  rug: { name: 'Night-Sky Rug', note: 'A moon and its stars, stitched in thread that glows a little.', make: () => { const at = [], g = turned([[0, 0], [0.98, 0], [1.0, 0.014], [0.98, 0.028], [0, 0.028]], 150, 150);
    const pos = g.getAttribute('position'); return { out: [M(g, NV, O, O, 1, c => { const { x, z } = c.p, r = Math.hypot(x, z), a = Math.atan2(z, x); if (r > 0.93) tint(c, BR, 1);  }), ...range(12).map(i => star(i % 2 ? 0.05 : 0.075, [Math.sin(i * PI / 6) * 0.72, 0.036, Math.cos(i * PI / 6) * 0.72], [-PI / 2, 0, i * PI / 6]))], glow: [glowRing(0.87, 0.009, [0, 0.03, 0], flatTurn), moon(0.36, [0, 0.03, 0.02], [-PI / 2, 0, 0.7], [0x8fd6f4, 0xb8ecfc, 0xdcf8ff]), glowRing(0.54, 0.009, [0, 0.03, 0], flatTurn), ...[[0.16, -0.1], [0.24, 0.1], [0.08, 0.05]].map(([x, z]) => bare(Ball(0.018, L, [x, 0.03, z], [1, 0.3, 1])))] }; } },
  deco: { name: 'Story Panel', note: 'A picture drawn in light, like the signs in the old city.', wall: true, at: [2.68, 1.3, -2.52], make: () => { const z = 0.052;
    const out = [Bx(0.6, 0.84, 0.06, O, BR, O, 0.02), Bx(0.52, 0.76, 0.07, [0, 0, 0.008], NV, O, 0.015), P(0.7, 0.06, 0.12, [0, 0.45, 0.01], T.wood), ...gear(0.075, 8, 0.03, BR, [0, 0.53, 0.02])];
    const hill = (y, h, k) => line(range(9).map(i => { const x = -0.22 + i * 0.055; return [x, y + h * Math.sin((x + 0.22) / 0.44 * PI * k) , z]; }), 0.007);
    return { out, glow: [moon(0.09, [0.08, 0.2, 0.045], [0, 0, 0.6]), hill(-0.2, 0.07, 1), hill(-0.29, 0.045, 2), line([[-0.12, -0.14, z], [-0.12, 0.02, z]], 0.007), bare(Ring(0.055, 0.007, L, [-0.12, 0.07, z])), line([[-0.17, -0.02, z], [-0.12, -0.07, z], [-0.07, -0.02, z]], 0.006), ...[[-0.16, 0.26], [-0.04, 0.3], [0.19, 0.05], [0.02, 0.06]].map(([x, y]) => bare(Ball(0.012, L, [x, y, z], [1, 1, 0.4])))], lights: [...lamp([0, 0, 0.3], 0.8, 0.25, 0.6, 0.15)] }; } },
  special: { name: 'Spirit Orrery', note: 'Gears turn the moons around a crystal, and it hums you to sleep.', make: () => {
    const out = [drum(0.52, 0.48, 0.12, 0, DK), Ring(0.5, 0.025, BR, [0, 0.12, 0], flatTurn), drum(0.32, 0.26, 0.2, 0.12), ...gear(0.44, 16, 0.07, BR, [0, 0.36, 0], flatTurn), ...gear(0.2, 9, 0.07, BR, [0.55, 0.36, 0.12], [PI / 2, 0, 0.2]), Rope([[0.55, 0.33, 0.12], [0.55, 0.0, 0.12]], 0.035, DK, 4, 10), drum(0.1, 0.06, 0.28, 0.4), Turn([[0, 0], [0.06, 0], [0.13, 0.05], [0.14, 0.08], [0, 0.07]], BR, [0, 0.67, 0])];
    out.push(Ring(0.52, 0.026, BR, [0, 1.08, 0], [0.5, 0.3, 0]), Ring(0.42, 0.02, BR, [0, 1.08, 0], [-0.7, 0.5, 0.4]), Ring(0.62, 0.016, BR, [0, 1.08, 0], [1.25, 0.2, 0.1]));
    const on = (R, t, a) => new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0).applyEuler(new THREE.Euler(...t, 'YXZ')).add(new THREE.Vector3(0, 1.08, 0)).toArray();
    out.push(Ball(0.085, T.butter, on(0.52, [0.5, 0.3, 0], 0.3)), Ball(0.065, DOME, on(0.42, [-0.7, 0.5, 0.4], 3.0)), Ball(0.075, T.lilac, on(0.62, [1.25, 0.2, 0.1], 4.3)), Ring(0.115, 0.011, BR, on(0.62, [1.25, 0.2, 0.1], 4.3), [1.2, 0, 0.3]), Ball(0.05, ST, on(0.62, [1.25, 0.2, 0.1], 1.6)));
    return { out, glow: [gem(0.15, 0.5, [0, 1.08, 0], [0, 0.3, 0]), glowRing(0.29, 0.012, [0, 0.24, 0], flatTurn), glowRing(0.51, 0.011, [0, 0.06, 0], flatTurn), disc(0.12, 0.755)], lights: [{ p: [0.1, 1.05, 0.55], c: 0x58b8ff, r: 2.2, k: 0.8 }, ...lamp([0, 1.08, 0], 0.1, 0, 0.85, 0.42)] };
  } },
};
