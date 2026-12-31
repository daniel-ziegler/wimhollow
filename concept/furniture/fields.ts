// @ts-nocheck
// Small helpers for the shapes of the furniture.
import * as THREE from 'three';
import { blend } from '../../src/client/view/soft';
const F = [0, 0, 0], col = c => new THREE.Color(c);
export const ell = (c, r, turn = F) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)).invert(), v = new THREE.Vector3(); return p => { v.set(p.x - c[0], p.y - c[1], p.z - c[2]).applyQuaternion(q); const a = Math.hypot(v.x / r[0], v.y / r[1], v.z / r[2]), b = Math.hypot(v.x / r[0] ** 2, v.y / r[1] ** 2, v.z / r[2] ** 2); return b < 1e-6 ? -Math.min(...r) : a * (a - 1) / b; }; };
export const cap = (a, b, ra, rb) => p => { const d = [0, 1, 2].map(i => b[i] - a[i]), e = [p.x - a[0], p.y - a[1], p.z - a[2]], h = Math.max(0, Math.min(1, (e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return Math.hypot(e[0] - d[0] * h, e[1] - d[1] * h, e[2] - d[2] * h) - ra - (rb - ra) * h; };
export const all = (k, ...f) => p => { const q = { ...p }; let d = f[0](p); for (let i = 1; i < f.length; i++) d = blend(d, f[i](p), k); return d; };
export const box = (c, h, r, bulge = 0) => p => { const x = p.x - c[0], y = p.y - c[1], z = p.z - c[2], b = bulge * (1 - Math.min(1, (y / h[1]) ** 2)), q = [Math.abs(x) - h[0] - b + r, Math.abs(y) - h[1] + r, Math.abs(z) - h[2] - b + r]; return Math.hypot(...q.map(v => Math.max(0, v))) + Math.min(0, Math.max(...q)) - r; };
export const clean = g => { const a = g.getAttribute('aPale').array; for (let i = 0; i < a.length; i += 3) a[i] += 4; return g; };
export const tint = (c, [d, m, p], k) => { c.deep.lerp(col(d), k); c.main.lerp(col(m), k); c.pale.lerp(col(p), k); };
export const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
