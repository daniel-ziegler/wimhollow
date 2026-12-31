// Makes the Spirit Mount's body once: one smooth skin around all its parts, and which bones move each point of it. Run: node src/client/steed/bake.mjs
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), S2 = [-1, 1];
/** Every bone: its parent, and where it turns. */
export const BONES = [
  ['body', -1, [0, 1.02, -0.1]], ['hips', 0, [0, 1.04, -0.26]], ['chest', 0, [0, 1.02, 0.12]], ['neck', 2, [0, 1.14, 0.46]], ['nape', 3, [0, 1.5, 0.68]], ['head', 4, [0, 1.83, 0.8]],
  ['tail1', 1, [0, 1.1, -0.72]], ['tail2', 6, [0, 1.2, -0.98]], ['tail3', 7, [0, 1.16, -1.25]],
  ...S2.flatMap((s, i) => [[`arm${i}`, 2, [s * 0.15, 0.96, 0.4]], [`knee${i}`, 9 + i * 3, [s * 0.165, 0.56, 0.43]], [`toe${i}`, 10 + i * 3, [s * 0.165, 0.2, 0.41]]]),
  ...S2.flatMap((s, i) => [[`thigh${i}`, 1, [s * 0.16, 1.0, -0.48]], [`hock${i}`, 15 + i * 3, [s * 0.2, 0.72, -0.4]], [`heel${i}`, 16 + i * 3, [s * 0.19, 0.46, -0.62]]]),
  ...S2.map((s, i) => [`ear${i}`, 5, [s * 0.1, 1.95, 0.78]]), ...S2.map((s, i) => [`lobe${i}`, 21 + i, [s * 0.265, 1.84, 0.74]]),
];
const id = n => BONES.findIndex(b => b[0] === n);
const parts = [];
/** pts, radii, how soft it flows into the rest, and the bones along it: [how far along, bone]. */
const tube = (pts, radii, bones, { n = 10, k = 0.08, flat = null, face = null } = {}) => {
  n = Math.round(n * 1.8); const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), P = Array.from({ length: n + 1 }, (_, i) => c.getPoint(i / n)), R = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * (radii.length - 1), j = Math.min(radii.length - 2, Math.floor(t)), u = t - j; return radii[j] + (radii[j + 1] - radii[j]) * u * u * (3 - 2 * u); });
  const side = flat && P.slice(1).map((p, i) => face ? V(...face).projectOnPlane(p.clone().sub(P[i]).normalize()).normalize() : V(0, 1, 0).cross(p.clone().sub(P[i])).normalize().add(V(0, flat[0], 0)).normalize()), mid = P.reduce((a, p) => a.add(p), V(0, 0, 0)).divideScalar(n + 1), far = Math.max(...P.map((p, i) => p.distanceTo(mid) + R[i] * (flat ? flat[1] : 1)));
  parts.push({ k, mid, far, bones, d(p) { let best = 1e9, at = 0; for (let i = 0; i < n; i++) { const a = P[i], e = b.copy(P[i + 1]).sub(a), q = w.copy(p).sub(a), h = Math.max(0, Math.min(1, q.dot(e) / e.lengthSq())); q.addScaledVector(e, -h); if (side) q.addScaledVector(side[i], -q.dot(side[i]) * (1 - 1 / flat[1])); const t = q.length() - R[i] - (R[i + 1] - R[i]) * h; if (t < best) { best = t; at = (i + h) / n; } } this.at = at; return best; } });
};
const b = V(0, 0, 0), w = V(0, 0, 0);
const egg = (at, r, bones, k) => { const c = V(...at); parts.push({ k, mid: c, far: Math.max(...r), bones, d(p) { const x = p.x - c.x, y = p.y - c.y, z = p.z - c.z, a = Math.hypot(x / r[0], y / r[1], z / r[2]), g = Math.hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2); this.at = 0; return a * (a - 1) / Math.max(g, 1e-4); } }); };

tube([[0, 1.04, -0.56], [0, 0.99, -0.12], [0, 1.0, 0.28], [0, 1.1, 0.48]], [0.25, 0.235, 0.26, 0.2], [[0.2, 'hips'], [0.42, 'body'], [0.65, 'chest']], { n: 8 });
tube([[0, 1.08, 0.42], [0, 1.33, 0.6], [0, 1.6, 0.72], [0, 1.8, 0.78]], [0.21, 0.155, 0.115, 0.11], [[0.02, 'chest'], [0.3, 'neck'], [0.7, 'nape'], [0.98, 'head']], { n: 8, k: 0.12 });
egg([0, 1.87, 0.87], [0.185, 0.165, 0.2], [[0, 'head']], 0.08); tube([[0, 1.83, 0.96], [0, 1.795, 1.1], [0, 1.78, 1.17]], [0.105, 0.075, 0.06], [[0, 'head']], { n: 4, k: 0.07 });
tube([[0, 1.62, 0.6], [0, 1.52, 0.42], [0, 1.6, 0.26]], [0.09, 0.055, 0.004], [[0, 'nape']], { n: 6, k: 0.1 }); tube([[0, 1.38, 0.46], [0, 1.27, 0.3], [0, 1.36, 0.16]], [0.09, 0.05, 0.004], [[0, 'neck']], { n: 6, k: 0.1 });
S2.forEach((s, i) => {
  const H = [[0, 'head']];
  // Long soft ears that hang down beside the face.
  tube([[s * 0.08, 1.94, 0.79], [s * 0.19, 1.95, 0.76], [s * 0.265, 1.84, 0.74], [s * 0.285, 1.68, 0.76], [s * 0.265, 1.53, 0.8]], [0.032, 0.034, 0.038, 0.036, 0.012], [[0.04, 'head'], [0.24, `ear${i}`], [0.45, `ear${i}`], [0.7, `lobe${i}`]], { n: 10, k: 0.04, flat: [0, 2.5], face: [s * 0.55, 0, -0.8] });
  tube([[s * 0.07, 1.97, 0.82], [s * 0.17, 2.14, 0.72], [s * 0.36, 2.3, 0.62], [s * 0.44, 2.54, 0.62], [s * 0.34, 2.78, 0.7], [s * 0.38, 2.95, 0.66]], [0.056, 0.054, 0.052, 0.046, 0.034, 0.003], H, { n: 14, k: 0.05 });
  tube([[s * 0.17, 2.13, 0.72], [s * 0.2, 2.27, 0.84], [s * 0.15, 2.42, 0.9]], [0.048, 0.038, 0.003], H, { n: 6, k: 0.06 }); tube([[s * 0.35, 2.29, 0.62], [s * 0.54, 2.38, 0.56], [s * 0.6, 2.58, 0.52]], [0.048, 0.038, 0.003], H, { n: 7, k: 0.06 }); tube([[s * 0.43, 2.53, 0.62], [s * 0.57, 2.66, 0.62], [s * 0.57, 2.84, 0.58]], [0.042, 0.032, 0.003], H, { n: 6, k: 0.06 });
  tube([[s * 0.15, 0.96, 0.4], [s * 0.165, 0.56, 0.43], [s * 0.165, 0.2, 0.41], [s * 0.165, 0.03, 0.45]], [0.155, 0.085, 0.064, 0.058], [[0.1, 'chest'], [0.2, `arm${i}`], [0.34, `arm${i}`], [0.46, `knee${i}`], [0.68, `knee${i}`], [0.82, `toe${i}`]], { n: 9, k: 0.1 });
  tube([[s * 0.16, 0.98, -0.48], [s * 0.2, 0.72, -0.4], [s * 0.19, 0.46, -0.62], [s * 0.19, 0.22, -0.58], [s * 0.19, 0.03, -0.5]], [0.21, 0.125, 0.074, 0.06, 0.058], [[0.05, 'hips'], [0.16, `thigh${i}`], [0.24, `thigh${i}`], [0.38, `hock${i}`], [0.48, `hock${i}`], [0.62, `heel${i}`]], { n: 9, k: 0.1 });
});
// Only the root of its tail, which runs out of its back in one line and thins out along the feathers: tail.ts has those.
tube([[0, 1.08, -0.56], [0, 1.18, -0.76], [0, 1.34, -0.95], [0, 1.47, -1.12], [0, 1.55, -1.28]], [0.19, 0.125, 0.082, 0.05, 0.012], [[0, 'hips'], [0.4, 'tail1']], { n: 9, k: 0.16 });

const smin = (a, c, k) => { const h = Math.max(k - Math.abs(a - c), 0) / k; return Math.min(a, c) - h * h * k * 0.25; };
const field = p => { let d = 1; for (const q of parts) { if (p.distanceTo(q.mid) - q.far > d + q.k) continue; d = smin(d, q.d(p), q.k); } return d; };
// One point in each cell that the skin goes through, and two triangles over each edge that crosses it.
const H = 0.028, lo = [-0.8, -0.08, -1.75], n = [58, 111, 112], ix = (x, y, z) => x + n[0] * (y + n[1] * z), g = new Float32Array(n[0] * n[1] * n[2]), p = V(0, 0, 0);
for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) g[ix(x, y, z)] = field(p.set(lo[0] + x * H, lo[1] + y * H, lo[2] + z * H));
const at = new Map(), pos = [], idx = [];
const C = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1, i >> 1 & 1, i >> 2]), E = []; for (let a = 0; a < 8; a++) for (const m of [1, 2, 4]) if (!(a & m)) E.push([a, a | m]);
for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
  const v = C.map(([a, c, e]) => g[ix(x + a, y + c, z + e)]); if (v.every(q => q > 0) || v.every(q => q <= 0)) continue;
  let m = 0; const s = [0, 0, 0]; for (const [a, c] of E) if (v[a] > 0 !== v[c] > 0) { const t = v[a] / (v[a] - v[c]); for (let i = 0; i < 3; i++) s[i] += C[a][i] + (C[c][i] - C[a][i]) * t; m++; }
  at.set(ix(x, y, z), pos.length / 3); pos.push(lo[0] + (x + s[0] / m) * H, lo[1] + (y + s[1] / m) * H, lo[2] + (z + s[2] / m) * H);
}
for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) for (let a = 0; a < 3; a++) {
  const o = [[1, 0, 0], [0, 1, 0], [0, 0, 1]][a], v0 = g[ix(x, y, z)] > 0, v1 = g[ix(x + o[0], y + o[1], z + o[2])] > 0; if (v0 === v1) continue;
  const [u, w2] = [[[0, 1, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0]], [[1, 0, 0], [0, 1, 0]]][a], q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => at.get(ix(x - u[0] * i - w2[0] * j, y - u[1] * i - w2[1] * j, z - u[2] * i - w2[2] * j)));
  if (q.some(i => i === undefined)) continue; const [A, B, D, F] = q; idx.push(...(v0 ? [A, D, B, A, F, D] : [A, B, D, A, D, F]));
}
const count = pos.length / 3, nor = [], bone = [], weight = [], e = 0.006;
for (let i = 0; i < count; i++) {
  p.fromArray(pos, i * 3); const grad = () => V(field(V(p.x + e, p.y, p.z)) - field(V(p.x - e, p.y, p.z)), field(V(p.x, p.y + e, p.z)) - field(V(p.x, p.y - e, p.z)), field(V(p.x, p.y, p.z + e)) - field(V(p.x, p.y, p.z - e))).normalize();
  let N = grad(); for (let r = 0; r < 2; r++) { p.addScaledVector(N, -field(p) * 0.9); N = grad(); } p.toArray(pos, i * 3); nor.push(N.x, N.y, N.z);
  const all = parts.map(q => (p.distanceTo(q.mid) - q.far > 0.3 ? null : { d: q.d(p), at: q.at, q })).filter(Boolean), low = Math.min(...all.map(o => o.d)), sum = new Map();
  for (const { d, at: t, q } of all) { const much = Math.exp(-(d - low) / 0.028); if (much < 0.01) continue; const B = q.bones; let j = 0; while (j < B.length - 1 && t > B[j + 1][0]) j++; const add = (name, m) => sum.set(id(name), (sum.get(id(name)) ?? 0) + m * much); if (j === B.length - 1 || t <= B[0][0]) add(B[t <= B[0][0] ? 0 : j][1], 1); else { let u = (t - B[j][0]) / (B[j + 1][0] - B[j][0]); u = u * u * (3 - 2 * u); add(B[j][1], 1 - u); add(B[j + 1][1], u); } }
  const top = [...sum].sort((a, c) => c[1] - a[1]).slice(0, 4), whole = top.reduce((a, c) => a + c[1], 0); for (let j = 0; j < 4; j++) { bone.push(top[j]?.[0] ?? 0); weight.push(Math.round((top[j]?.[1] ?? 0) / whole * 255)); }
}
const P16 = Int16Array.from(pos, v => Math.round(v * 8000)), N8 = Int8Array.from(nor, v => Math.round(v * 127)), b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
writeFileSync(new URL('./bones.ts', import.meta.url), `// Made by bake.mjs.\nexport const BONES: readonly (readonly [string, number, readonly [number, number, number]])[] = ${JSON.stringify(BONES)};\n`);
writeFileSync(new URL('./body.json', import.meta.url), JSON.stringify({ at: b64(P16), out: b64(N8), bones: b64(Uint8Array.from(bone)), weights: b64(Uint8Array.from(weight)), order: b64(Uint16Array.from(idx)) }));
console.log(count, 'points', idx.length / 3, 'triangles');
