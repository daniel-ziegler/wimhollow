// The Windhorn Heights, second version: cliffs in one piece instead of rows of stones, worn steps, ice that ran, and firs grown branch by branch.
import { add, at, ball, blend, clamp, crown, G, glow, latheG, leaf, lin, mat, MODE, mul, newId, ns, P3, pick, r01, ramp, RIGHT, rock, rr, seed, shade, ss, SUN, T, TOCAM, tube, tubeG, un, UPS, V } from './engine.js';
import { blades, boards, flower, poppies, rosette, scatter } from './things.js';
import { person } from './person.js';
import { cliff, fir as grow, iceWall, rubble, slab, snowOn } from './crag.js';
export function make() {
  seed(41);
  const SLATE = '#8d96ab', HORN = '#b3aebb', SLATE2 = '#a2a5b4', DARK = '#737d99', DEEP = -9;
  const wob = u => (ns(u * .35 + 4, 2) - .5) * 1.6 + (ns(u * .9, 7) - .5) * .5;
  // Where each step of the mountain begins, as seen: further up the screen than this.
  const E1 = u => mixAt([[-15, 1.2], [-9, .2], [-5, -1.6], [-1, -2.0], [3, -1.7], [7, -.6], [15, .4]], u) + wob(u) * .4, E2 = u => mixAt([[-15, -5.6], [-8, -7.2], [-3, -8.4], [1, -7.6], [5, -6.4], [9, -5.2], [15, -4.6]], u) + wob(u + 30) * .4;
  const H1 = 2.0, H2 = 4.3;
  function mixAt(list, u) { for (let i = 1; i < list.length; i++) if (u <= list[i][0]) { const [a, b] = list[i - 1], [c, d] = list[i]; return b + (d - b) * ss(a, c, u); } return list[list.length - 1][1]; }
  const EDGE = [[-15, 7.0], [-9, 8.2], [-4, 9.4], [0, 8.4], [3.4, 5.8], [6, 4.8], [9, 5.2], [15, 4.6]];
  /** Below 0 where the mountain falls away, in front. */
  const brink = (u, v) => { const line = lineAt(u); const isle = 1 - Math.hypot((u - 8.6) / 3.3, (v - 11.2) / 2.3); return Math.max(line - v, isle * 2.3); }, front = u => { let v = 13; while (v > -2 && lineAt(u) - v < .16) v -= .05; return v; }, lineAt = u => mixAt(EDGE, u) + wob(u + 60) * .5;
  const height = (x, z) => { const [u, v] = un(x, z); const b0 = brink(u, v); if (b0 < -.02) return Math.max(DEEP, (b0 + .02) * 60); const n = (ns(x * .5, z * .5) - .5) * .25; let y = n * .8; y += (H1 + ss(0, 5, E1(u) - v) * .3) * ss(0, .42, E1(u) - v); y += (H2 - H1) * ss(0, .42, E2(u) - v); const st = stairs(u, v); return st ?? y; };
  // A flight of steps cut between the lower and the middle ledge.
  const SU = -1.5, S0 = E1(SU) + 1.45, S1 = S0 - 3.2, N = 9, bendOf = v => .16 * Math.sin((v - S1) * 1.1), stairs = (u, v) => { if (Math.abs(u - SU - bendOf(v)) < 1.12 && v < S0 && v > S1) return clamp((S0 - v) / 3.2) * (H1 + .12) - .3; return null; };
  const on = (u, v) => { const [x, z] = at(u, v); return V(x, height(x, z), z); };
  const ice = (u, v) => 1 - Math.hypot((u - 4.6) / 2.6, (v + 3.4) / 1.25) + (ns(u * 1.3, v * 1.6) - .5) * .28;
  // ---- cliffs ----
  const STONE = [SLATE, SLATE2, DARK], line = (E, a, b, off = 0) => { const L = []; for (let u = a; u <= b + .01; u += .8) L.push([u, E(u) + off]); return L; };
  const e1 = E1(SU), quiet = u => ss(.1, 1.4, Math.abs(u - SU) - .9);
  cliff([...line(E1, -16, SU - 2.0, -.35), [SU - 1.35, e1 - .2], [SU - 1.12, e1 - .55], [SU - 1.08, e1 - 1.3], [SU - 1.05, S1 - .1]], { foot: 0, top: H1 + .12, seed: 3, color: SLATE, calm: u => .15 + .85 * quiet(u), inward: 1.3, cap: .12 });
  cliff([[SU + 1.2, S1 - .1], [SU + 1.17, e1 - 1.3], [SU + 1.2, e1 - .5], [SU + 1.5, e1 - .1], ...line(E1, SU + 2.2, 16, -.35)], { foot: 0, top: H1 + .12, seed: 8, color: SLATE, calm: u => .15 + .85 * quiet(u), inward: 1.3, cap: .12 });
  const back = u => 1 - .9 * ss(2.0, .9, Math.abs(u - 4.6));
  cliff(line(u => E2(u) - .35 - .75 * ss(1.7, .9, Math.abs(u - 4.6)), -16, 16), { foot: H1, top: H2 + .1, seed: 12, color: SLATE, out: 1.1, rim: [-.25, .6], calm: back, inward: 2.0, cap: .36 });
  cliff(line(u => front(u) + .02, -16, 16), { foot: -9, top: .07, seed: 21, color: '#838da6', out: .9, rim: [-.06, .1], inward: .8, lean: .8, cap: -.1, each: .065 });
  cliff([...Array(16)].map((_, i) => { const a = -i / 16 * 6.283, k = rr(.93, 1.06); return [8.6 + Math.cos(a) * 3.0 * k, 11.2 + Math.sin(a) * 2.02 * k]; }), { foot: -9, top: .07, seed: 27, color: '#838da6', closed: true, lid: false, out: .45, rim: [-.06, .1], inward: .8, lean: -.7, cap: -.1, each: .065 });
  for (const [u, v, s] of [[-9.3, E1(-9.3) + 1.5, .62], [-4.6, E1(-4.6) + 1.35, .4], [2.6, E1(2.6) + 1.4, .7], [9.6, E1(9.6) + 1.45, .5], [-7.2, E2(-7.2) + 1.7, .5], [7.4, E2(7.4) + 1.5, .7]]) rubble(on, u, v, s, STONE, .24);
  for (const [a, b, k] of [[-1.28, 1.32, .3], [-1.45, 1.75, .17], [1.32, 1.62, .24]]) rock(on(SU + a, e1 + b), [k * 1.1, k * 1.2, k], pick(STONE), { cap: .15, crack: 0 });
  // ---- stone steps, worn and uneven ----
  { const d = 3.2 / N; for (let i = 0; i < N; i++) { const v = S0 - (i + .5) * d, y = (i + 1) / N * (H1 + .12), w = 2.02 + rr(-.08, .12) + (i === 0 ? .35 : i === 1 ? .15 : 0), parts = i === 2 ? [.64] : i === 5 ? [.3] : i === 7 ? [.58] : [], cutsAt = [0, ...parts, 1], u0 = SU + bendOf(v) + rr(-.05, .05) + .05; for (let k = 0; k < cutsAt.length - 1; k++) { const a = u0 - w / 2 + cutsAt[k] * w + .012, b = u0 - w / 2 + cutsAt[k + 1] * w - .012, [x, z] = at((a + b) / 2, v - .05 + rr(-.03, .03)); const tint = rr(.94, 1.05), sn = rr(0, 40), snowy = q => { const [uu, vv] = un(q.x, q.z), near = w / 2 - Math.abs(uu - u0); return near < .10 + .5 * ns(vv * 1.5 + (uu > u0 ? 30 : 3), 4) + .16 * (ns(uu * 6, vv * 7 + sn) - .5); }; slab(x, y - .13 + rr(-.018, .018), z, [(b - a) / 2, .14, d * .72], .733 + rr(-.05, .05), (q, n) => lin(n.y > .8 ? snowy(q) ? '#f6faff' : mul('#cfccd0', tint) : mul('#7a8098', tint)), { rz: rr(-.018, .018), rx: rr(-.02, .03) }); }
    } }
  // ---- the horn ----
  const HB = on(-6.0, -3.6), hx = (r, y) => V(HB.x, HB.y + y * .88, HB.z).addScaledVector(RIGHT, r * .92), id = newId();
  // It is narrow at its foot, bends over, and opens like a trumpet toward the valley.
  const horn = [hx(-1.7, -.5), hx(-2.1, 1.3), hx(-1.75, 3.0), hx(-.6, 4.2), hx(.65, 4.45), hx(1.75, 4.1).addScaledVector(V(.669, 0, .743), .8), hx(2.35, 3.5).addScaledVector(V(.669, 0, .743), 2.1)], wideAt = t => .62 + .22 * Math.exp(-t * 7) + .1 * t + 1.12 * Math.pow(t, 5.5);
  tube(horn, wideAt, HORN, { n: 150, m: 60, mode: MODE.rock, extra: .22, uv: [3, 0], id, closed: false, shape: (t, a) => 1 + .05 * Math.sin(a * 3 + t * 5) + .03 * Math.sin(a * 7 - t * 9) - .1 * Math.exp(-1 * Math.pow(((t * 9) % 1 - .5) / .1, 2)) * (t < .84 ? 1 : 0) });
  { const c = new T.CatmullRomCurve3(horn), e = c.getPointAt(1), d = c.getTangentAt(1), Q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), d), R = wideAt(1), put = (g, k, col, o) => add(g, new T.Matrix4().compose(e.clone().addScaledVector(d, k), Q, V(1, 1, 1)), col, o); put(new T.TorusGeometry(R, .17, 14, 60), 0, HORN, { mode: MODE.rock, uv: [5, 0], extra: .1 }); const inner = latheG([[R, 0], [R * .74, -.35], [.62, -.8], [.5, -1.3]], 50).rotateX(Math.PI / 2); put(inner, 0, q => ramp(['#2c2a48', '#4b4a6c', '#77738e', '#a39aa6'], .98 - q.distanceTo(e) * .12 - clamp(-q.clone().sub(e).dot(d) / 1.1) * .95), { mode: MODE.glow, line: .5 }); put(new T.CircleGeometry(.52, 30), -1.25, '#25233f', { mode: MODE.glow, line: 0 }); shade(HB.x - RIGHT.x * 1.7, HB.z - RIGHT.z * 1.7, 1.8, .6); }
  // Bells hang from its neck.
  for (const [r, y, l, c] of [[-.75, 3.3, .6, 1], [-.1, 3.6, 1.05, 1.2], [.62, 3.5, .6, .95]]) { const p = hx(r, y).addScaledVector(TOCAM, .1), q = p.clone().add(V(0, -l, 0)); tube([p, V().lerpVectors(p, q, .5), q], .022, '#5f4a55', { n: 3, m: 5, line: .5 }); add(latheG([[0, 0], [.09, -.02], [.14, -.16], [.17, -.32], [.21, -.38]], 20), mat(q.x, q.y, q.z, 0, 0, 0, c * 1.15), '#e3b04b', { mode: MODE.soft }); ball(q.clone().add(V(0, -.46 * c, 0)), .06 * c, '#b87a3c', { d: 8 }); }
  for (const [a, b, s] of [[-2.8, .5, .8], [-.4, .7, .7], [-1.9, 1.1, .5]]) rock(on(-6.0 + a, -3.6 + b), [s, s * .95, s * .85], pick([SLATE, SLATE2]), { cap: .3, crack: 0 });
  // ---- the frozen fall: it ran over the edge, over a ledge, and on into the pool ----
  { const f = E2(4.6), lineOf = (a, b, v, bow) => [...Array(7)].map((_, i) => { const k = i / 6; return [a + (b - a) * k, v + bow * Math.sin(k * 3.14)]; });
    iceWall(lineOf(3.25, 6.0, f - .75, .2), H1 - .05, H2 + .22, { seed: 4, color: '#5c9fc0', strands: 30, ends: .35, lean: .55, bulge: .25, cap: .2, wideTo: .3 });
    iceWall(lineOf(3.45, 5.75, f - .35, .22), H1 + .35, H2 + .2, { seed: 9, strands: 30, ends: .3, lean: .25, tips: 30, each: .012, bulge: .3, cap: .26, wideTo: .26 });
    iceWall(lineOf(3.0, 5.0, f + .15, .35), H1 - .05, H1 + 1.05, { seed: 13, strands: 20, ends: .2, lean: .75, bulge: .35, cap: .3, wideTo: .36, dome: .6 });
    iceWall(lineOf(4.7, 6.1, f + .05, .25), H1 - .05, H1 + .7, { seed: 17, strands: 14, ends: .2, lean: .6, bulge: .3, cap: .3, wideTo: .3, dome: .4 });
    for (const [u, v, s] of [[2.75, -4.5, .6], [6.5, -4.5, .42], [6.95, -4.0, .2], [2.2, -3.8, .26], [6.9, -2.9, .5], [2.35, -2.5, .2], [6.3, -2.2, .22]]) rock(on(u, v), [s, s * .85, s * .8], pick([SLATE, SLATE2]), { cap: .4, crack: 0 }); }
  // ---- crags behind ----
  for (const [u, v, w, h, k] of [[-10.2, -7.6, 2.1, 4.6, 31], [-7.9, -8.6, 1.2, 3.2, 32], [9.6, -7.4, 2.5, 5.8, 33], [7.3, -8.0, 1.2, 3.5, 34], [-1.6, -10.4, 1.9, 3.8, 35]]) cliff([...Array(10)].map((_, i) => { const a = i / 10 * 6.283, q = rr(.8, 1.15); return [u + Math.cos(a) * w * q, v + Math.sin(a) * w * .8 * q]; }).reverse(), { foot: H1 + .5, top: H1 + h, seed: k, color: pick([SLATE, '#858fa8']), closed: true, out: .5, rim: [-.5, .9], inward: w * .25, lean: .5, taper: w * .5, cap: .2 });
  // ---- firs ----
  for (const [u, v, s, k, w] of [[-11.7, 4.1, 1.32, .5, 1.06], [-13.6, 1.9, 1.05, .5, .92], [-9.9, 4.9, .55, .55, 1.1], [-11.4, -2.4, 1.18, .72, .9], [-13.4, -3.4, 1.35, .75, 1.05], [11.7, 1.8, 1.4, .5, 1.02], [13.6, 3.2, 1.05, .5, .95], [10.2, 3.1, .5, .5, 1.1], [10.2, -2.6, .95, .75, .95], [12.7, -2.9, 1.25, .75, 1.05], [2.4, -11.2, .95, .85, 1], [-5.4, -10.6, 1.1, .85, .95], [5.9, -10.6, 1.05, .85, .95], [-13.0, -9.9, 1.2, .8, 1], [1.5, -5.6, .82, .75, .95], [-3.2, -6.4, 1.0, .75, .88], [2.5, -4.9, .42, .7, 1.1]]) grow(on(u, v), s, { snow: k, slim: w, many: Math.round(50 + 24 * s) });
  // ---- heather, gold grass, blue bells ----
  const HEATH = ['#5a2f63', '#87417f', '#b4609a', '#d98ab5', '#f0b5cf'];
  const heather = (u, v, s) => { const p = on(u, v); crown([[p.x, p.y + .12 * s, p.z, .5 * s], [p.x + .38 * s, p.y + .06 * s, p.z - .2 * s, .36 * s], [p.x - .32 * s, p.y + .06 * s, p.z + .2 * s, .38 * s]], HEATH, { size: .17, kind: 'round', squash: .8, line: .5, hang: -.2, dense: .9 }); shade(p.x, p.z, .8 * s, .4); };
  for (const [u, v, s] of [[-7.6, 3.1, 1.1], [-6.6, 3.7, .8], [-8.9, 4.6, .9], [4.6, 2.5, 1], [5.5, 3.1, .75], [3.8, 1.2, .7], [-3.7, 6.8, .9], [-10.6, .9, .8], [8.7, 2.2, .9], [-4.4, -3.6, .7], [9.4, 10.6, .9], [7.2, 11.6, .7], [.8, 5.7, .75], [-9.2, -3.9, .7]]) heather(u, v, s);
  for (const [cu, cv, n] of [[-5.0, 5.4, 9], [2.2, 3.6, 8], [-9.4, 2.4, 6], [7.3, 1.2, 6], [8.4, 11.9, 5], [-1.0, -4.4, 5]]) for (const [u, v] of scatter(n, () => [cu + rr(-1.1, 1.1), cv + rr(-.8, .8)], .3)) flower(on(u, v), rr(.2, .34), .16, pick(['#4a6fd0', '#5f86e0', '#7ea3ee']), '#fff3c0', { stem: '#7d8a55' });
  for (const [u, v, s] of [[-6.2, 1.6, .55], [2.9, 5.0, .5], [-2.2, 3.9, .3], [7.9, 3.4, .6], [-10.0, 6.4, .5], [1.6, .6, .4], [-4.6, .4, .65], [.2, -5.4, .5], [9.9, 11.6, .45], [6.3, .3, .3]]) rock(on(u, v), [s, s * .85, s * .85], pick([SLATE, SLATE2]), { cap: .1, crack: 0 });
  // ---- the rope bridge ----
  { const a = on(4.1, 4.9), b = on(6.8, 9.75); a.y = .12; b.y = .12; const way = [a, V().lerpVectors(a, b, .25).add(V(0, -.36, 0)), V().lerpVectors(a, b, .5).add(V(0, -.5, 0)), V().lerpVectors(a, b, .75).add(V(0, -.36, 0)), b], c = boards(way, 1.05, ['#a3795f', '#8d6650', '#b78d6c'], { each: .33 }), d = b.clone().sub(a).setY(0).normalize(), s = V(-d.z, 0, d.x); for (const k of [-1, 1]) { const line = [0, .2, .4, .6, .8, 1].map(t => c.getPointAt(t).addScaledVector(s, k * .56).add(V(0, .82 - .22 * Math.sin(t * 3.14), 0))); tube(line, .032, '#e0c48e', { n: 30, m: 6, line: .7 }); for (let i = 1; i < 10; i++) { const q = c.getPointAt(i / 10).addScaledVector(s, k * .52), r = new T.CatmullRomCurve3(line).getPointAt(i / 10); tube([q, r], .018, '#e0c48e', { n: 1, m: 5, line: .5 }); } for (const e of [a, b]) { const q = e.clone().addScaledVector(s, k * .58); tube([q.clone().add(V(0, -.4, 0)), q.clone().add(V(0, 1.02, 0))], .1, '#7d5648', { n: 2, m: 10 }); ball(q.clone().add(V(0, 1.03, 0)), .13, '#c4524a', { d: 12 }); } } }
  const open = (u, v) => brink(u, v) > .6 && !(v < E1(u) + 1.5 && v > E1(u) - 1.3);
  for (const [u, v, a, b, n] of [[-3.4, 3.2, 1.5, .8, 17], [-5.6, 7.4, 1.9, .8, 20], [6.4, 1.9, 1.2, .6, 12], [-8.6, 1.9, .9, .5, 8], [2.4, 6.0, .9, .7, 9], [-2.6, -3.9, .8, .45, 7], [9.6, 11.5, 1.0, .6, 9], [10.6, 4.1, .9, .5, 8], [-.9, 5.6, .8, .5, 6]]) poppies(on, u, v, a, b, n, open);
  person(.75, 2.2, on(.75, 2.2).y, .15);
  return { tall: 17.5, middle: [0, -1.0], mist: ['#dbe6f4', -1.6, -7], height, sun: [1.12, 1.07, .97], shade: [.50, .60, .84], step: .06, landCasts: false, cap: '#f7fafd', capShade: '#bccbe8', front: 6, back: 4, sky: ['#c9d9ec', '#dfe9f5'],
    aux: (x, z) => { const [u, v] = un(x, z); const lvl = v < E2(u) ? 2 : v < E1(u) ? 1 : 0; return [brink(u, v), lvl, v < E1(u) + .5 && v > E2(u) ? ice(u, v) : -1, Math.min(9, Math.hypot((u - .2) * .55, (v - 2.2)))]; },
    ground: `vec4 ground(vec3 P, vec3 n, vec4 a) { vec2 p = P.xz, q = seen(p);
      if (a.x < 0.) { float k = clamp((-P.y - 2.)/6., 0., 1.); vec3 c = mix(${G('#a9bfde')}, ${G('#dfe9f5')}, smoothstep(.2, .9, k)); return vec4(P.y > -5.5 ? mix(${G('#66708c')}, c, smoothstep(-1.5, -5.5, P.y)) : c, 1.6); }
      if (a.z > 0.) { float d = a.z + (ns(q*1.4) - .5)*.1; vec3 c = mix(${G('#b9e4e8')}, ${G('#7fc4d4')}, edge(.22, d)); c = mix(c, ${G('#5cabc4')}, edge(.55, d)); float cr = abs(ns(q*vec2(.8, 1.7) + 12.) - .5); c = mix(c, ${G('#e6f8f7')}, (1. - edge(.014, cr))*.8); c = mix(c, ${G('#e6f8f7')}, edge(.72, ns(q*vec2(.6, 4.)))*.7); c = mix(c, ${G('#f4fbfb')}, 1. - edge(.06, a.z)); return vec4(c, 2.); }
      float t = ns(p*.36 + 9.)*.6 + ns(p*1.0)*.3 + ns(p*3.1)*.1, f = ns(q*vec2(16., 5.)); vec3 c = t > .6 ? ${G('#cdb872')} : t > .42 ? ${G('#aeaa68')} : t > .3 ? ${G('#8d9a66')} : ${G('#75895f')}; c *= .95 + .1*f;
      float stone = ns(p*.6 + 30.)*.65 + ns(p*2.2 + 3.)*.35; float bare = smoothstep(2.4, .4, a.w)*.3 + (a.x < .9 ? .22 : 0.); if (a.y < .5 && stone + bare > .74) c = mix(${G('#a4a5ae')}, ${G('#8e93a4')}, edge(.5, ns(p*1.7)));
      float s = ns(p*.33 + 50.)*.6 + ns(p*.95 + 8.)*.3 + ns(p*3.7)*.1 + (a.y > 1.5 ? .27 : a.y > .5 ? .10 : -.17); if (n.y < .85) s = 0.; if (s > .56) { c = mix(${G('#dfe8f6')}, ${G('#f8fbfe')}, edge(.62 + .05*ns(p*2.), s)); c = mix(c, ${G('#ccd9ef')}, edge(.7, ns(q*vec2(.5, 2.4) + 4.))*.7); return vec4(c, 1.); }
      if (n.y < .8) c = mix(${G('#666f8a')}, ${G('#7c849c')}, edge(.5, ns(q*vec2(3., 1.) + P.y))); return vec4(c, 1.); }`,
    tufts: { many: 15000, tall: .3, where: (x, z) => { const [u, v] = un(x, z); if (brink(u, v) < .35 || v < E2(u) + .2 || (Math.abs(u - 4.6) < 2 && v < E2(u) + 2.6) || (v < E1(u) + .3 && v > E1(u) - 1.35) || stairs(u, v) !== null || (v < E1(u) + .5 && ice(u, v) > -.12)) return 0; const lvl = v < E1(u) ? 1 : 0, s = ns(x * .33 + 50, z * .33 + 50) * .6 + ns(x * .95 + 8, z * .95 + 8) * .3 + ns(x * 3.7, z * 3.7) * .1 + (lvl ? .1 : -.17); return s > .54 ? 0 : .25 + .75 * ss(.4, .65, ns(x * .8, z * .8)); }, tint: () => pick([[1, 1, 1], [1.08, 1.02, .85]]) },
    haze: ['#cfdcf0', .3], haze2: ['#e6eef8', .25],
    over: o => { const { g, px, spot } = o; } };
}
