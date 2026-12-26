// Water that runs over the ground and over rocks, and the foam where it lands.
import * as THREE from 'three';
import { INK_VALUES, marks, SOLID } from '../src/client/view/ink';
import { GRAIN_GLSL, SKY_GLSL } from '../src/client/view/sky';
import { chance as roll } from '../src/rules/forest';
import { STYLE } from '../src/client/view/forest/style';
import { HIGH, HIGH_GLSL } from './rocks.js';

const chance = (i, k) => roll(i, k, 41);
const col = hex => ({ value: new THREE.Color(hex) }), w = STYLE.water;
/** 0 is one long blend of the water's colors. With ?clear=1 they change over a shorter way, and with ?clear=2 the steps are nearly clean, with only a narrow soft edge. */
export const CLEAR = +(new URLSearchParams(location.search).get('clear') ?? 0);
export const BLEND = `float m = (a + b)*.5, h = (b - a)*.5*${['1.', '.32', '.11'][CLEAR]}; return smoothstep(m - h, m + h, v);`;
export const TIME = { value: 3.2 };
const COLORS = { uPale: { value: 0 }, uShallow: col(w.shallow), uMiddle: col(w.middle), uDeep: col(w.deep), uGlint: col(w.glint), uWhite: col(0xf2fbf2) };
/** Other colors for all flowing water and foam. */
export const recolor = (c, white = 0) => { COLORS.uPale.value = white; COLORS.uShallow.value.set(c.shallow); COLORS.uMiddle.value.set(c.middle); COLORS.uDeep.value.set(c.deep); COLORS.uGlint.value.set(c.glint); };
export const COLOR = COLORS;
export const HEAD = `precision highp float; uniform sampler2D uMap; uniform vec4 uMapBox; uniform vec3 uToSun, uShallow, uMiddle, uDeep, uGlint, uWhite; uniform float uTime, uPale;${SKY_GLSL}
vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)) + GRAIN; }
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float over(float v, float at) { float a = fwidth(v)*.7 + 1e-5; return smoothstep(at - a, at + a, v); }
float blend(float a, float b, float v) { ${BLEND} }
float sun(vec2 p) { vec4 g = texture(uMap, (p - uMapBox.xy)*uMapBox.zw); return smoothstep(.4, .46, g.r + (ns(p*5.) - .5)*.18); }`;

const flowing = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...INK_VALUES, ...COLORS, uTime: TIME }, side: THREE.DoubleSide, ...marks(SOLID),
  vertexShader: `in vec4 aFlow; in vec3 aMore; in vec4 aRock; out vec4 vFlow, vRock; out vec3 vAt, vMore; void main() { vRock = aRock; vAt = position; vFlow = aFlow; vMore = aMore; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`,
  // vRock: how far to a rock, how much the water runs straight at it, foam it sheds, how sheltered the water is behind it.
  // vFlow: how many seconds the water took to get here, across, how steep, foam. vMore: how far to the edge, how far to where it starts, how far past where it lands.
  fragmentShader: `${GRAIN_GLSL}${HEAD} in vec4 vFlow; in vec3 vAt, vMore; in vec4 vRock; out vec4 o;
void main() { float s = vFlow.x, t = vFlow.y, steep = clamp(vFlow.z, 0., 1.), foam = vFlow.w;
  float run = s - uTime, side = sign(t)*7., m = vMore.y;
  // The banks stand still. Only the water between them moves.
  float edge = vMore.x + (ns(vec2(m*1.7, side)) - .5)*.2 + (ns(vec2(m*6., side + 3.)) - .5)*.05;
  if (edge < .05) discard;
  if (m < .1 + .35*ns(vec2(t*4., 2.))) discard;
  if (vMore.z > .16) discard;
  // Long strands along the way it runs, which part around rocks and join again below them.
  float bend = (ns(vec2(t*1.3, m*.5 + 3.)) - .5)*.12, a = ns(vec2((t + bend)*6., run*.7)), b = ns(vec2((t + bend)*13., run*1.1 + 20.)), strand = a*.6 + b*.4;
  float shallow = .27 + (ns(vec2(m*1.1, side + 9.)) - .5)*.16;
  vec3 calm = mix(uShallow, uMiddle, blend(shallow - .2, shallow + .16, edge)); calm = mix(calm, uDeep, blend(shallow, shallow + .55, edge)*.8);
  // Open water is smooth: broad, soft changes of tone that drift along, and now and then a small glint.
  float swell = ns(vec2((t + bend)*3.6, run*.9))*.65 + ns(vec2((t + bend)*8., run*1.9 + 50.))*.35; calm = mix(calm, uShallow, blend(.45, .85, swell)*.6); calm *= 1.04 - ${['.22', '.1', '.05'][CLEAR]}*(1. - blend(.2, .55, swell));
  calm = mix(calm, uMiddle*.86, vRock.w*smoothstep(.25, .75, vRock.w + (a - .5)*.3));
  // The same water bends over an edge. As it gets steeper, its strands show one by one, each from a place of its own, so no line runs across.
  float falls = smoothstep(.12, .62, steep + (b - .5)*.3), late = (1. - falls)*.55; vec3 color = calm;
  color = mix(color, mix(uMiddle, uShallow, .6), over(strand, .46 + late)); color = mix(color, uShallow*1.05, over(strand, .61 - uPale + late)); color = mix(color, uGlint, over(strand, .73 - uPale + late));
  // The shadow of the bank, and beside it a thin line of light that breaks up as the water passes.
  float lap = abs(edge - .15 - .012*sin(m*5. - uTime*2.)); color = mix(color, uGlint, (1. - over(lap, .016))*over(ns(vec2(run*1.7, side)), .36)); color = mix(color, uDeep*.8, (1. - smoothstep(.05, .13, edge))*(1. - falls)*.8); color = mix(color, uGlint, (1. - over(edge + (b - .5)*.08, .085))*falls);
  // White only where the water hits something: a ledge, the pond, or the side of a rock that it runs into.
  float churn = (ns(vec2(t*8., run*2.3)) - .5)*.72 + (ns(vec2(t*19. + uTime*.8, run*8.)) - .5)*.3, f = foam + (churn + (strand - .5)*.3)*smoothstep(.02, .3, foam); color = mix(color, uGlint, over(f, .36)); color = mix(color, uWhite, over(f, .54));
  // Against a rock it piles up in a cushion that swells and sinks. Along the sides only a thin line is left.
  float beat = .8 + .2*sin(uTime*3.1 + t*9.) + churn*.5, hit = vRock.y, wide = mix(.03, .25, hit)*beat; color = mix(color, uGlint, 1. - over(vRock.x, wide)); color = mix(color, uWhite, (1. - over(vRock.x, wide*.66))*step(.12, hit));
  // What it sheds trails off both sides, breaks up and closes behind the rock.
  float trail = vRock.z*(1. - .75*falls), shed = trail + churn*.75*smoothstep(.0, .3, trail); color = mix(color, uGlint, over(shed, .5)); color = mix(color, uWhite, over(shed, .74));
  vec3 lit = mix(vec3(.62, .77, .88), vec3(1.05), sun(vAt.xz));
  o = vec4(screen(inMist(inLight(color*lit, lightOn(vAt)), mistOn(vAt))), 1.); }` });

/** A stream along points [u, v, half its width], from the top down. ground and rocks say how high the land is. It falls freely where they drop away faster than water does. */
const RING = [0, .05, .1, .15, .2, .28, .38, .5].flatMap(d => Array.from({ length: d ? 12 : 1 }, (_, i) => [i / 12 * 6.283, d]));
export function stream({ points, at, un, ground, rocks, wide = 40, pull = 13, pool = 0, start = 0, soft = 1.8 }) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), long = curve.getLength(), rows = Math.ceil(long / .045), line = curve.getSpacedPoints(rows);
  const pos = [], flow = [], more = [], index = [], landed = [], hits = [], stones = [], n = wide + 1, ys = Array(n).fill(null), falls = Array(n).fill(0), along = Array(n).fill(0), time = Array(n).fill(0), hold = [], past = Array(n).fill(0), fresh = Array(n).fill(0), last = Array(n);
  for (let i = 0; i <= rows; i++) { const p = line[i], a = line[Math.max(0, i - 2)], b = line[Math.min(rows, i + 2)], l = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l;
    for (let j = 0; j < n; j++) { const t = (j / wide * 2 - 1) * p.z, q = at(p.x + nx * t, p.y + ny * t), land = ground(q.x, q.z), step = last[j] ? Math.hypot(q.x - last[j].x, q.z - last[j].z) : 0;
      let y = ys[j], foam = 0; const near = rocks.filter(r => Math.hypot(r.o.x - q.x, r.o.z - q.z) < Math.max(r.o.size[0], r.o.size[2]) * 1.25);
      let floor = land + .03 + .06 * Math.min(1, Math.max(0, land - .3) * 3) * Math.min(1, Math.max(0, Math.abs(t) / p.z - .55) * 4), poke = 0, lift = .15; for (const r of near) { const h = r.top(q.x, q.z); if (h === null) continue; if (r.o.sill && (y === null || h < y + .45)) { floor = Math.max(floor, h + .035); lift = 1.6; } else if (y !== null && h > y) poke = 1; }
      if (y === null) y = floor; else { const free = y - falls[j] * step; falls[j] += pull * step;
        if (free <= floor) { const slope = Math.max(0, (y - floor) / Math.max(step, 1e-4)); if (falls[j] > soft && slope < 1.3) { fresh[j] = Math.min(1, falls[j] / (soft * 2.5)); if (y > pool + .2 && fresh[j] > .45 && p.z - Math.abs(t) > .16) hits.push({ o: i * n + j, x: q.x, y: floor, z: q.z, hard: fresh[j] }); } falls[j] = Math.min(falls[j], Math.min(slope, 1.1)); along[j] += Math.hypot(step, y - floor); y = Math.min(floor, y + step * lift); } else { along[j] += Math.hypot(step, y - free); y = free; } }
      time[j] += Math.hypot(step, (ys[j] ?? y) - y) / (.85 + Math.min(2.6, 1.3 * Math.max(0, (ys[j] ?? y) - y) / Math.max(step, .01)));
      foam = fresh[j]; fresh[j] = Math.max(0, fresh[j] - step * 1.9);
      if (y < pool + .05 && i > 5) { if (past[j] === 0) landed.push({ x: q.x, y: pool + .02, z: q.z, hard: Math.min(1, .35 + foam) }); past[j] += step; }
      const drop = ys[j] === null ? 0 : (ys[j] - y) / Math.max(step, .01); ys[j] = y; last[j] = q;
      pos.push(q.x, y, q.z); 
      let rocky = .6, hit = 0, inside = -1; const down = at(b.x, b.y), up = at(a.x, a.y), dl = Math.hypot(down.x - up.x, down.z - up.z) || 1, dx = (down.x - up.x) / dl, dz = (down.z - up.z) / dl;
      rocks.forEach((r, which) => { if (r.o.sill || Math.hypot(r.o.x - q.x, r.o.z - q.z) > r.o.size[0] + .75) return;
        for (const [k, d] of RING) { if (d >= rocky) continue; const h = r.top(q.x + Math.cos(k) * d, q.z + Math.sin(k) * d); if (h !== null && h > y - .02) { rocky = d; if (!d) inside = which; const wx = r.o.x - q.x, wz = r.o.z - q.z, l_ = Math.hypot(wx, wz) || 1; hit = Math.max(0, (wx * dx + wz * dz) / l_); } } });
      hold.push(inside); stones.push(rocky, hit, 0, 0);
      flow.push(time[j], t, Math.min(1, drop / 2.4), foam * .75); more.push(p.z - Math.abs(t), i / rows * long - start, past[j]);
      if (i && j) { const k = i * n + j; index.push(k, k - 1, k - n, k - 1, k - n - 1, k - n); } } }
  // The water parts around every rock and closes again behind it: each strand keeps the same share of the stream, as in a real one.
  const share = hold.map((_, o) => o % n / wide * 2 - 1), fixed = hold.map((_, o) => o % n === 0 || o % n === wide), mean = line.reduce((sum, p) => sum + p.z, 0) / line.length, shape = rocks.map(() => ({ from: 1e9, to: -1, left: 1e9, right: -1, side: 0 }));
  hold.forEach((r, o) => { if (r < 0) return; const s = shape[r], i = Math.floor(o / n), j = o % n; s.from = Math.min(s.from, i); s.to = Math.max(s.to, i); s.left = Math.min(s.left, j); s.right = Math.max(s.right, j); });
  hold.forEach((r, o) => { if (r < 0) return; const s = shape[r]; share[o] = s.left < 2 ? -1 : s.right > wide - 2 ? 1 : (s.left + s.right) / wide - 1; fixed[o] = true; });
  for (let turn = 0; turn < 260; turn++) for (let i = 0; i <= rows; i++) { const c = (2 * line[i].z / wide / .045) ** 2; for (let j = 1; j < wide; j++) { const o = i * n + j; if (fixed[o]) continue; const up = share[i ? o - n : o], down = share[i < rows ? o + n : o]; share[o] += 1.7 * ((share[o - 1] + share[o + 1] + c * (up + down)) / (2 + 2 * c) - share[o]); } }
  // Foam trails from both sides of a rock and meets behind it. In between lies sheltered water.
  const step = long / rows; for (const s of shape) { if (s.to < 0 || s.right - s.left < 3) continue; const mid = (s.left + s.right) / 2, start_ = Math.round((s.from + s.to) / 2);
    for (let i = start_; i <= rows; i++) { const cell = 2 * line[i].z / wide, half = (s.right - s.left) / 2 * cell, reach = half * 3.1, gone = (i - s.to) * step / reach; if (gone > 2) break;
      for (let j = 0; j < n; j++) { const o = (i * n + j) * 4, across = Math.abs(j - mid) * cell, rim = half * Math.sqrt(Math.max(0, 1 - Math.max(0, gone))) + .03, band = .05 + .05 * Math.max(0, Math.min(1, gone)), fade = Math.max(0, gone < 0 ? .55 : .85 - gone * .43);
        stones[o + 2] = Math.max(stones[o + 2], fade * Math.exp(-(((across - rim) / band) ** 2))); if (gone > 0 && gone < 1) stones[o + 3] = Math.max(stones[o + 3], Math.min(1, Math.max(0, (rim - across) / .1)) * (1 - gone * .5)); } } }
  // How steep it is changes slowly, so that water starts to stretch before an edge.
  { const old = flow.slice(); for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) { let sum = 0, all = 0; for (let k = -7; k <= 9; k++) { const r = i + k; if (r < 0 || r > rows) continue; const w = 10 - Math.abs(k - 1); sum += old[(r * n + j) * 4 + 2] * w; all += w; } flow[(i * n + j) * 4 + 2] = sum / all; } }
  // Only where it lands on something level does it turn white. Down a slope it just slides on.
  const level = hold.map((_, o) => { let sum = 0; for (let k = 1; k <= 7; k++) sum += flow[Math.min(o + k * n, (rows + 1) * n - n + o % n) * 4 + 2]; const from = pos[Math.max(o % n, o - 14 * n) * 3 + 1] - pos[o * 3 + 1]; return Math.max(0, 1 - sum / 7 * 2.4) * Math.max(0, Math.min(1, (from - .1) / .15)); });
  level.forEach((l, o) => { flow[o * 4 + 3] *= l; }); const lands = hits.filter(h => level[h.o] > .55);
  // It turns white a little before it lands, and it swells up in front of a rock.
  for (let j = 0; j < n; j++) { let near = 0; for (let i = rows; i >= 0; i--) { const o = i * n + j, was = flow[o * 4 + 3]; near = Math.max(was, near - (i < rows ? Math.hypot(step, pos[o * 3 + 1] - pos[(o + n) * 3 + 1]) : 0) * 3.6); flow[o * 4 + 3] = Math.max(was, near * .95); flow[o * 4 + 1] = share[o] * mean;
    pos[o * 3 + 1] += .09 * stones[o * 4 + 1] * Math.exp(-((stones[o * 4] / .2) ** 2)); } }
  // Side by side strands move together, so the sheet has no jags.
  const g = new THREE.BufferGeometry(), smooth = (list, size, k, times) => { for (let r = 0; r < times; r++) { const old = list.slice(); for (let i = 0; i <= rows; i++) for (let j = 1; j < n - 1; j++) { const o = (i * n + j) * size + k; list[o] = (old[o - size] + old[o] * 2 + old[o + size]) / 4; } } };
  for (const k of [0, 1, 2, 3]) smooth(stones, 4, k, 2); smooth(pos, 3, 1, 2); smooth(flow, 4, 0, 5); smooth(flow, 4, 2, 3); smooth(flow, 4, 3, 2); smooth(more, 3, 2, 3);
  // Landings on the way down, for the foam in a basin.
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aRock', new THREE.Float32BufferAttribute(stones, 4)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 4)); g.setAttribute('aMore', new THREE.Float32BufferAttribute(more, 3)); g.setIndex(index);
  const mesh = new THREE.Mesh(g, flowing); mesh.frustumCulled = false; return { mesh, landed, hits: lands };
}

/** Foam, rings and the wet edge of stones on all still water. It reads how far each point is from a stone and from a landing. */
export function surface({ middle, rocks, landed, reach = 15, level = 0, foam = 1 }) {
  const N = 420, data = new Float32Array(N * N * 4), step = reach * 2 / N, feet = rocks.map(r => ({ x: r.o.x, z: r.o.z, far: Math.max(...r.foot.map(f => Math.hypot(...f))), foot: r.foot }));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = middle.x - reach + (i + .5) * step, z = middle.z - reach + (j + .5) * step; let d = 3, s = 6;
    for (const f of feet) { const dx = x - f.x, dz = z - f.z, l = Math.hypot(dx, dz); if (l - f.far > d) continue; const a = (Math.atan2(dz, dx) / 6.2832 + 1) % 1 * 40, k = Math.floor(a), p = Math.hypot(...f.foot[k % 40]), q = Math.hypot(...f.foot[(k + 1) % 40]); d = Math.min(d, l - (p + (q - p) * (a - k))); }
    for (const l of landed) s = Math.min(s, Math.hypot(x - l.x, z - l.z) / (.45 + .55 * l.hard));
    const o = (j * N + i) * 4; data[o] = d; data[o + 1] = s; }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const paint = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...INK_VALUES, ...COLORS, ...HIGH, uTime: TIME, uLanding: { value: new THREE.Vector2(landed.reduce((n, l) => n + l.x, 0) / (landed.length || 1), landed.reduce((n, l) => n + l.z, 0) / (landed.length || 1)) }, uLevel: { value: level }, uFoam: { value: foam }, uFar: { value: tex }, uFarBox: { value: new THREE.Vector4(middle.x - reach, middle.z - reach, .5 / reach, .5 / reach) } }, transparent: true, depthWrite: false,
    vertexShader: `${HIGH_GLSL} out vec3 vAt; out float vTilt; void main() { vAt = position; vTilt = abs(high(vAt.xz + vec2(.09, 0.)) - high(vAt.xz - vec2(.09, 0.))) + abs(high(vAt.xz + vec2(0., .09)) - high(vAt.xz - vec2(0., .09))); vAt.y = high(vAt.xz) + .008; gl_Position = projectionMatrix*viewMatrix*vec4(vAt, 1.); }`,
    fragmentShader: `${GRAIN_GLSL}${HEAD} uniform vec2 uLanding; uniform float uLevel, uFoam; uniform sampler2D uFar; uniform vec4 uFarBox; in vec3 vAt; in float vTilt; out vec4 o;
void main() { if (vTilt > .06) discard; vec2 p = vAt.xz; float shore = texture(uMap, (p - uMapBox.xy)*uMapBox.zw).a*8. - 4.; if (shore > -.1) discard;
  vec2 q = vec2(dot(p, vec2(.743, -.669)), dot(p, vec2(.669, .743))), wave = vec2(sin(q.y*5. + uTime), sin(q.x*3. + uTime*.7)*.4)*.03; float rough = (ns(p*4. + uTime*.2) - .5)*.1 + (ns(p*11.) - .5)*.04;
  vec2 far = texture(uFar, (p - uFarBox.xy)*uFarBox.zw).rg; float d = far.x + rough*.5, s = far.y;
  // A stone darkens the water around and below it, most at its foot.
  float tear = (ns(vec2(q.x*1.5, q.y*16.)) - .5)*.34, under = min(d, texture(uFar, (p + vec2(-.669, -.743)*(.3 + tear) - uFarBox.xy)*uFarBox.zw).r);
  vec4 c = vec4(uDeep*.62, (1. - blend(-.12, .34, under))*.72*step(vAt.y, uLevel + .1));
  float line = (1. - over(abs(d - .055), .022))*step(.38, ns(p*2.3 + uTime*.15)); c = mix(c, vec4(uWhite, .92), line);
  // Rings run out from where water lands, torn and thinner the further they go.
  float torn = ns(p*2.2 - uTime*.2), k = s + rough*1.2, ring = fract(k*1.55 - uTime*.35), thin = .2*(1. - s/2.7);
  c = mix(c, vec4(uGlint, .85), step(.6, k)*(1. - over(abs(ring - .5), max(thin, .001)))*step(s, 2.6)*over(torn, .27 + s*.1));
  // White water boils up where it lands, is carried outward, breaks into pieces and dissolves.
  vec2 e = p - uLanding.xy; float way = atan(e.y, e.x), out_ = length(e);
  float lumps = ns(vec2(way*5., out_*3.6 - uTime*1.15))*.55 + ns(vec2(way*13. + 5., out_*8. - uTime*1.7))*.3 + ns(p*9. + vec2(sin(uTime*1.3), cos(uTime*1.1))*.5)*.15, beat = .06*sin(uTime*2.1 + way*3.) + .05*sin(uTime*3.4 - way*5.);
  float thin2 = smoothstep(.05, 1.25 + beat*2., s) + (1. - uFoam)*9.; c = mix(c, vec4(uShallow, .85), over(lumps - thin2*.62, .06)*step(s, 1.5)); c = mix(c, vec4(uGlint, .95), over(lumps - thin2*.85, .1)); c = mix(c, vec4(uWhite, 1.), over(lumps - thin2*1.05, .2));
  if (c.a < .02) discard; vec3 lit = mix(vec3(.62, .77, .88), vec3(1.05), sun(p)); o = vec4(screen(inMist(inLight(c.rgb*lit, lightOn(vAt)), mistOn(vAt))), c.a); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(reach * 2, reach * 2, 200, 200).rotateX(-Math.PI / 2).translate(middle.x, 0, middle.z), paint); mesh.frustumCulled = false; mesh.renderOrder = -.5; return mesh;
}

/** Foam that wells up in lumps where water lands, and drops that jump out of it. Each lump and drop lives a moment and then begins again. */
export function splash({ landed, hits, away }) {
  const spots = [], every = (list, n, big) => { for (let i = 0; i < n && list.length; i++) { const l = list[Math.floor((i + chance(i, 1)) / n * list.length)]; spots.push([l.x, l.y ?? .02, l.z, big * (.55 + .75 * chance(i, 2)) * (.6 + .4 * l.hard), chance(i, 3), i % 3 === 2 ? 1 : 0]); } };
  every(landed, 130, .2); every(hits, Math.min(40, Math.floor(hits.length / 6)), .085);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = spots.length;
  g.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(s => s.slice(0, 4))), 4)); g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(s => s.slice(4))), 2));
  const paint = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...INK_VALUES, ...COLORS, uTime: TIME, uOut: { value: new THREE.Vector2(away.x, away.z) } }, ...marks(SOLID),
    vertexShader: `in vec4 aSpot; in vec2 aOwn; uniform float uTime; uniform vec2 uOut; out vec2 vUv; out vec3 vAt; out float vSeed, vLife; float h(float n) { return fract(sin(n*91.7)*4375.5); }
void main() { float drop = aOwn.y, beat = uTime*(drop > .5 ? 1.5 : .8 + .5*h(aOwn.x)) + aOwn.x*7., turn = floor(beat), life = fract(beat); vSeed = h(aOwn.x*13. + turn); vLife = life; vUv = position.xy;
  float turnTo = (vSeed - .5)*2.2, big = aSpot.w*(drop > .5 ? .2*(1. - life*.6) : pow(sin(3.1416*pow(life, .6)), .8)); vec2 way = mat2(cos(turnTo), sin(turnTo), -sin(turnTo), cos(turnTo))*uOut;
  vec3 at = aSpot.xyz; at.xz += way*(drop > .5 ? life*(.35 + .5*h(vSeed)) : life*.4 + (vSeed - .5)*.16); at.y += drop > .5 ? life*(1. - life)*(1.1 + 1.3*vSeed)*(aSpot.w*4.) : big*.35; vAt = at;
  vec4 eye = viewMatrix*vec4(at, 1.); eye.xy += position.xy*big*vec2(1.15, .85); gl_Position = projectionMatrix*eye; }`,
    fragmentShader: `${GRAIN_GLSL}${HEAD} in vec2 vUv; in vec3 vAt; in float vSeed, vLife; out vec4 o;
void main() { float a = atan(vUv.y, vUv.x), r = length(vUv) + .09*sin(a*3. + vSeed*40.) + .06*sin(a*5. - vSeed*70.); if (r > .88) discard;
  vec3 c = mix(uGlint, uWhite, over(vUv.y*.8 + vUv.x*-.35 + .25*sin(vUv.x*4. + vSeed*20.), -.22)); vec3 lit = mix(vec3(.62, .77, .88), vec3(1.05), sun(vAt.xz)); o = vec4(screen(inMist(inLight(c*lit, lightOn(vAt)), mistOn(vAt))), 1.); }` });
  const mesh = new THREE.Mesh(g, paint); mesh.frustumCulled = false; return mesh;
}
