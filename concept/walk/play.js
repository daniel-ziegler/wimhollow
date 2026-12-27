// Walks the game's own explorer through a place that bake.js has drawn ahead of time.
import * as THREE from 'three';
import { INK_VALUES, lightFrom, setLine } from '../../src/client/view/ink';
import { PeopleView } from '../../src/client/view/people';
import { kitelets } from './kitelets.js';
import { GRID, PICTURE, SWAY } from '../picture.js';

const { left, right, top, bottom, px, cols, rows, pad } = PICTURE, DEG = Math.PI / 180, SIN = Math.sin(40 * DEG), COS = Math.cos(40 * DEG), YAW = 42 * DEG;
const TALL = 14, NARROW = 9.5, SPEED = 4.4, WIDE = .28, AWAY = 50, START = [-14, 33.6];
const find = id => document.getElementById(id), canvas = find('world'), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), soon = (rate, s) => 1 - Math.exp(-rate * s);
/** From tiles right and down on the screen to the world. */
const RIGHT = [Math.cos(YAW), -Math.sin(YAW)], DOWN = [Math.sin(YAW), Math.cos(YAW)], at = (u, v) => [RIGHT[0] * u + DOWN[0] * v, RIGHT[1] * u + DOWN[1] * v];

// ---- the pictures ----
let loaded = 0; const files = cols * rows * 4 + 1;
async function fetched(name) {
  const from = await fetch(`./${name}`); if (!from.ok) throw new Error(`${name}: ${from.status}`);
  const data = await from.blob(); find('bar').firstElementChild.style.transform = `scaleX(${++loaded / files})`;
  return data;
}
const unpacked = (data, premultiplyAlpha = 'none') => createImageBitmap(data, { colorSpaceConversion: 'none', premultiplyAlpha });

// ---- the wind: now and then a breeze goes over the land from left to right ----
/** How hard it blows, `x` seconds after it came to a place. The same formula is in the shader. */
const blows = x => x <= 0 ? 0 : (t => t * t * (3 - 2 * t))(Math.min(1, x / 1.1)) * Math.exp(-Math.max(0, x - 2.6) * .8) * (.74 + .26 * Math.cos((x - 1.1) * 3.4));
const BLOWS = 'float blows(float x) { return x <= 0. ? 0. : smoothstep(0., 1.1, x)*exp(-max(0., x - 2.6)*.8)*(.74 + .26*cos((x - 1.1)*3.4)); }', LATE = .07;

// ---- the ground: how high, how far from anything solid, and whether the sun is on it ----
function groundFrom(image) {
  const { wide, deep, each, left: from, back } = GRID, c = document.createElement('canvas'); c.width = wide; c.height = deep * 2;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0); const d = g.getImageData(0, 0, wide, deep * 2).data, n = wide * deep, high = new Float32Array(n), room = new Float32Array(n), sun = new Float32Array(n), snow = new Uint8Array(n);
  for (let k = 0; k < n; k++) { high[k] = (d[k * 4] * 256 + d[k * 4 + 1]) / 1000 - 12; room[k] = d[k * 4 + 2] / 200; sun[k] = d[(k + n) * 4] / 255; snow[k] = d[(k + n) * 4 + 1] > 128 ? 1 : 0; }
  const read = (list, u, v) => { const a = clamp((u - from) / each - .5, 0, wide - 1.001), b = clamp((v - back) / each - .5, 0, deep - 1.001), i = a | 0, j = b | 0, x = a - i, y = b - j, k = j * wide + i; return (list[k] * (1 - x) + list[k + 1] * x) * (1 - y) + (list[k + wide] * (1 - x) + list[k + wide + 1] * x) * y; };
  return { high: (u, v) => read(high, u, v), room: (u, v) => read(room, u, v), sun: (u, v) => read(sun, u, v), snow: (u, v) => read(snow, u, v) > .9 };
}

async function begin(kept) {
  const names = [...Array(cols * rows).keys()], KINDS = ['color', 'depth', 'plant', 'move'], [ground, ...data] = await Promise.all([fetched('ground.png').then(d => unpacked(d)).then(groundFrom), ...names.map(i => Promise.all(KINDS.map(k => fetched(`${k}-${i}.webp`))))]);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, alpha: false }); renderer.autoClear = false; renderer.setClearColor(0xdfe9f5);
  const land = new THREE.Scene(), folk = new THREE.Scene(), view = { value: new THREE.Vector4() }, near = 1, far = 99, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, near, far), most = renderer.capabilities.getMaxAnisotropy();
  const W = (right - left) / cols, H = (top - bottom) / rows;
  const wind = { value: new THREE.Vector4(0, -99, 0, 1) }, calm = matchMedia('(prefers-reduced-motion: reduce)');
  // Each part of the picture takes a lot of memory, so only those near what is shown are kept ready.
  const tiles = names.map(i => {
    const x = left + (i % cols) * W, y = top - Math.floor(i / cols) * H, uniforms = { uView: view, uWind: wind, uTile: { value: new THREE.Vector4(x, y, W, H) } }; for (const k of KINDS) uniforms[k] = { value: null };
    // uView: the middle of what is shown, and half its size. The pictures say how far each spot stands in front of flat ground, which gives its depth.
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthFunc: THREE.AlwaysDepth, uniforms,
      vertexShader: `precision highp float; in vec2 uv; uniform vec4 uView, uTile; out vec2 vUv, vAt; out float vUp; void main() { vec2 q = vec2(uv.x, 1. - uv.y); vAt = vec2(uTile.x + q.x*uTile.z, uTile.y - q.y*uTile.w); vUv = (q*uTile.zw*${px}. + vec2(${pad}., 0.))/(uTile.zw*${px}. + vec2(${pad * 2}., 0.)); vec2 p = vAt - uView.xy; vUp = p.y; gl_Position = vec4(p/uView.zw, 0., 1.); }`,
      fragmentShader: `precision highp float; uniform sampler2D color, depth, plant, move; uniform vec4 uTile, uWind; in vec2 vUv, vAt; in float vUp; out vec4 o; ${BLOWS}
        void main() { vec3 m = texture(move, vUv).rgb; vec4 leaf = vec4(0.); vec2 d = texture(depth, vUv).rg;
          if (m.r + m.g > 0.) { // trees and flowers bend: this spot shows the part of them that the wind has carried here
            float t = uWind.x, gust = blows(uWind.x - uWind.y - (vAt.x - uWind.z)*${LATE}), far = m.b*${SWAY}; far *= 1.7 - 1.4*far; float to = far*(gust + .07*sin(t*1.1 + vAt.x*.7 + vAt.y*.2)) + min(far, .1)*(gust*.9 + .06)*.45*sin(t*7. + vAt.x*4.1 + vAt.y*6.3);
            vec2 from = vUv - vec2(to*uWind.w*${px}./(uTile.z*${px}. + ${pad * 2}.), 0.); leaf = texture(plant, from); if (leaf.a > .5) { vec2 q = texture(move, from).rg; if (q.r + q.g > 0.) d = q; } }
          d = floor(d*255. + .5); float r = (d.x*256. + d.y - 2000.)/100., z = ${AWAY}. - r + vUp*${(COS / SIN).toFixed(7)}; gl_FragDepth = clamp((z - ${near}.)/${far - near}., 0., 1.); o = vec4(leaf.rgb + texture(color, vUv).rgb*(1. - leaf.a), 1.); }` }));
    mesh.frustumCulled = false; mesh.visible = false; land.add(mesh);
    const texture = (image, kind) => { const t = new THREE.Texture(image), painted = kind === 'color' || kind === 'plant'; t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.unpackAlignment = 1; t.generateMipmaps = painted; t.minFilter = painted ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; t.magFilter = painted ? THREE.LinearFilter : THREE.NearestFilter; if (painted) t.anisotropy = Math.min(2, most); if (kind === 'depth') t.format = THREE.RGFormat; t.needsUpdate = true; t.onUpdate = () => { t.image.close?.(); t.onUpdate = null; }; return t; };
    let ready = null;
    return { x, y, mesh, isReady: () => !!uniforms.color.value,
      load: () => ready ??= Promise.all(KINDS.map((k, n) => unpacked(data[i][n], k === 'plant' ? 'premultiply' : 'none'))).then(images => { KINDS.forEach((k, n) => { uniforms[k].value = texture(images[n], k); }); for (const k of KINDS) renderer.initTexture(uniforms[k].value); }),
      drop() { if (!uniforms.color.value) return; for (const k of KINDS) { uniforms[k].value.dispose(); uniforms[k].value = null; } ready = null; } };
  });
  /** How far a part of the picture is from what is shown, in tiles. */
  const off = (t, [u, s, a, b]) => Math.max(t.x - u - a, u - a - t.x - W, s - b - t.y, t.y - H - s - b);

  const light = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); light.needsUpdate = true; lightFrom({ texture: light, box: new THREE.Vector4(0, 0, 0, 0) });
  const people = new PeopleView(find('labels')); folk.add(people.group);
  const me = { id: 1, name: '', look: 0, samples: [], shown: { x: 0, z: 0, facing: YAW }, walking: false, pose: null, hand: null, holds: null, drawn: 0, flash: 0, aims: false }, all = new Map([[1, me]]);
  const p = { u: START[0], v: START[1], y: ground.high(...START), sun: 1 }, eye = { u: p.u, s: 0, zoom: 1 }, keys = new Set(); let goal = null, held = null, stuck = 0, moved = 0, size = [0, 0, 1], shown = [0, 0];
  const lift = () => (p.y + .55) * COS - p.v * SIN;

  // ---- what people press ----
  const WAYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  addEventListener('keydown', e => { if (!WAYS[e.code] || e.metaKey || e.ctrlKey || e.altKey) return; keys.add(e.code); goal = null; e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); held = null; });
  const aim = e => { const s = view.value, u = s.x + (e.clientX / size[0] * 2 - 1) * s.z, h = s.y + (1 - e.clientY / size[1] * 2) * s.w; goal = [u, (p.y * COS - h) / SIN]; stuck = 0; }, fingers = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { canvas.focus({ preventScroll: true }); fingers.set(e.pointerId, e); if (fingers.size > 1) { held = goal = null; pinch = 0; return; } canvas.setPointerCapture(e.pointerId); held = e; aim(e); });
  canvas.addEventListener('pointermove', e => { if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, e); if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) zoom(pinch / d); pinch = d; } else if (held) held = e; });
  for (const kind of ['pointerup', 'pointercancel']) canvas.addEventListener(kind, e => { fingers.delete(e.pointerId); held = null; pinch = 0; });
  const zoom = k => { eye.zoom = clamp(eye.zoom * k, .6, 1.7); }; canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -80, 80) * .0016)); }, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // ---- one step ----
  const free = () => { for (let i = 0; i < 4; i++) { const d = ground.room(p.u, p.v); if (d >= WIDE) return; const e = .1, a = ground.room(p.u + e, p.v) - ground.room(p.u - e, p.v), b = ground.room(p.u, p.v + e) - ground.room(p.u, p.v - e), l = Math.hypot(a, b); if (l < 1e-5) return; p.u += a / l * (WIDE - d); p.v += b / l * (WIDE - d); } };
  function walk(seconds) {
    let a = 0, b = 0; for (const k of keys) { a += WAYS[k][0]; b += WAYS[k][1]; }
    if (held && !keys.size) aim(held);
    if (!a && !b && goal) { a = goal[0] - p.u; b = goal[1] - p.v; if (Math.hypot(a, b) < .12) { a = b = 0; goal = null; } }
    const l = Math.hypot(a, b); me.walking = l > 0;
    if (l) {
      const was = [p.u, p.v]; for (let gone = 0, all = Math.min(seconds * SPEED, goal ? l : 9); gone < all;) { const s = Math.min(.08, all - gone), old = [p.u, p.v]; gone += s; p.u += a / l * s; p.v += b / l * s; free(); if (ground.room(p.u, p.v) < WIDE * .5) [p.u, p.v] = old; }
      const du = p.u - was[0], dv = p.v - was[1], far = Math.hypot(du, dv); moved += far; if (far < seconds * SPEED * .2) { stuck += seconds; if (stuck > .25) { me.walking = false; if (!held) goal = null; } } else stuck = 0;
      const [x, z] = at(a, b), want = Math.atan2(x, z), f = me.shown.facing; me.shown.facing = f + Math.atan2(Math.sin(want - f), Math.cos(want - f)) * soon(14, seconds);
    }
    p.y += (ground.high(p.u, p.v) - p.y) * soon(16, seconds); p.sun += (ground.sun(p.u, p.v) - p.sun) * soon(9, seconds); [me.shown.x, me.shown.z] = at(p.u, p.v);
  }

  // ---- drawing ----
  function draw(seconds, jump = false) {
    const w = canvas.clientWidth, h = canvas.clientHeight, dots = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return;
    if (w !== size[0] || h !== size[1] || dots !== size[2]) { size = [w, h, dots]; renderer.setPixelRatio(dots); renderer.setSize(w, h, false); flakes.fit(w, h, dots); }
    let tall = Math.max(TALL, NARROW * h / w) * eye.zoom; tall = Math.min(tall, top - bottom, (right - left) * h / w); const wide = tall * w / h;
    const k = jump ? 1 : soon(6, seconds); eye.u += (p.u - eye.u) * k; eye.s += (lift() - eye.s) * k;
    const u = clamp(eye.u, left + wide / 2, right - wide / 2), s = clamp(eye.s, bottom + tall / 2, top - tall / 2); view.value.set(u, s, wide / 2, tall / 2);
    for (const t of tiles) { const d = off(t, [u, s, wide / 2, tall / 2]); if (d < 5) t.load(); else if (d > 9) t.drop(); t.mesh.visible = d < 0 && t.isReady(); }
    // The explorer always stands at height 0, as the game's shadows expect, and the camera comes down as far as the ground there is up.
    const [x, z] = at(u, -s / SIN); cam.left = -wide / 2; cam.right = wide / 2; cam.top = tall / 2; cam.bottom = -tall / 2; cam.updateProjectionMatrix();
    cam.position.set(x + DOWN[0] * COS * AWAY, SIN * AWAY - p.y, z + DOWN[1] * COS * AWAY); cam.lookAt(x, -p.y, z); cam.updateMatrixWorld();
    setLine(tall / h); light.image.data[0] = Math.round(255 * (.3 + .3 * p.sun)); light.needsUpdate = true;
    air(seconds, u - wide / 2);
    flock.update(seconds, p, view.value.toArray()); people.update(all, 1, seconds, cam, w, h); renderer.clear(); renderer.render(land, cam); renderer.render(folk, cam);
    flakes.draw(seconds, [u - shown[0], s - shown[1]], h / tall, clamp((26 - p.v) / 34, .12, 1)); shown = [u, s];
  }

  // ---- the breeze ----
  let clock = 0, next = 3.5; const gustAt = u => calm.matches ? 0 : blows(clock - wind.value.y - (u - wind.value.z) * LATE);
  function air(seconds, from) { clock += seconds; if (clock > next) { wind.value.y = clock; wind.value.z = from; next = clock + 9 + Math.random() * 8; } wind.value.x = clock; wind.value.w = calm.matches ? 0 : 1; }

  const flock = kitelets({ ground, at, gustAt, lean: { cos: COS, sin: SIN } }); folk.add(flock.group);

  // ---- snow in the air, more of it further up ----
  const flakes = (() => {
    const c = find('snow'), g = c.getContext('2d'), list = [...Array(170)].map((_, i) => ({ x: Math.random(), y: Math.random(), s: .6 + Math.random() * .8, n: i / 90, t: Math.random() * 6 })), puffs = []; let w = 1, h = 1;
    return { fit(a, b, dots) { w = a; h = b; c.width = a * dots; c.height = b * dots; g.setTransform(dots, 0, 0, dots, 0, 0); g.fillStyle = '#ffffff'; }, draw(seconds, [du, ds], px, many) { g.clearRect(0, 0, w, h); if (calm.matches) return; const count = many * Math.min(1, w * h / 700000 + .3), [mu, ms, mw, mh] = view.value.toArray(), sx = u => (u - mu + mw) * px, sy = s => (ms + mh - s) * px;
      // A breeze carries the flakes along and brings more of them.
      for (const f of list) { const blow = gustAt(mu - mw + f.x * mw * 2); f.t += seconds; f.x += (seconds * (.55 + .25 * Math.sin(f.t * .9) + blow * 4.6) * f.s - du) * px / w; f.y += (seconds * (.95 + blow * .3) * f.s + ds) * px / h; f.x -= Math.floor(f.x); f.y -= Math.floor(f.y); if (f.n > count * (1 + blow * .9)) continue; g.globalAlpha = .85; g.beginPath(); g.ellipse(f.x * w, f.y * h, f.s * (.034 + blow * .03) * px + .5, f.s * .034 * px + .5, .15, 0, 7); g.fill(); }
      // It also lifts loose snow off the snowfields, in low wisps that drift away and thin out.
      if (gustAt(mu) > .35) for (let i = 0; i < 5 && puffs.length < 70; i++) { const u = mu + (Math.random() * 2.3 - 1.3) * mw, v = p.v + (Math.random() * 2 - 1) * mh / SIN * 1.1; if (ground.snow(u, v)) puffs.push({ u, s: ground.high(u, v) * COS - v * SIN + .08, t: 0, long: .9 + Math.random() * .9, size: .5 + Math.random() * .7, wave: Math.random() * 6, grains: [...Array(9)].map(() => [Math.random() * 1.6 - .8, Math.random() * .34 - .05, .5 + Math.random()]) }); }
      for (let i = puffs.length - 1; i >= 0; i--) { const f = puffs[i], blow = gustAt(f.u); f.t += seconds / f.long; f.u += seconds * (1 + blow * 3.4); f.s += seconds * .12; if (f.t >= 1) { puffs.splice(i, 1); continue; } const k = Math.sin(f.t * Math.PI), x = sx(f.u), y = sy(f.s + .05 * Math.sin(f.t * 5 + f.wave));
        for (let q = 0; q < 3; q++) { g.globalAlpha = k * .2; g.beginPath(); g.ellipse(x - q * .22 * f.size * px, y + q * .035 * px, (.55 - q * .1) * f.size * px * (.6 + f.t * .6), .075 * f.size * px, -.05, 0, 7); g.fill(); } g.globalAlpha = k * .9; for (const [a, b, r] of f.grains) { g.beginPath(); g.arc(x + a * f.size * px, y - b * f.size * px, .022 * r * px + .3, 0, 7); g.fill(); } } } };
  })();

  if (Number.isFinite(kept?.u) && Number.isFinite(kept?.v) && ground.room(kept.u, kept.v) >= WIDE) { p.u = kept.u; p.v = kept.v; p.y = ground.high(p.u, p.v); } walk(0);
  window.claude?.hot?.snapshot?.(() => ({ u: p.u, v: p.v }));
  draw(0, true); await Promise.all(tiles.filter(t => off(t, [view.value.x, view.value.y, view.value.z, view.value.w]) < 0).map(t => t.load())); draw(0, true); canvas.classList.add('on'); find('wait').classList.add('gone'); canvas.focus({ preventScroll: true });
  const hint = find('hint'); hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Hold a finger where you want to go' : 'Walk with W A S D, the arrow keys, or by holding the mouse'; hint.classList.add('on');
  let last = performance.now(), auto = true; const frame = now => { if (!auto) return; const seconds = Math.min(.1, (now - last) / 1000); last = now; walk(seconds); draw(seconds); if (moved > 2.5) hint.classList.remove('on'); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
  // For trying it out from a script: put someone at a spot, or let them walk to one, without waiting.
  window.region = { breathe: s => air(s, 0), wind(at) { next = clock + 60; wind.value.y = clock - at; wind.value.z = view.value.x - view.value.z; }, async settle() { draw(0, true); await Promise.all(tiles.filter(t => off(t, view.value.toArray()) < 0).map(t => t.load())); draw(0, true); }, p, eye, ground, flock, stop: () => { auto = false; }, put(u, v) { p.u = u; p.v = v; p.y = ground.high(u, v); p.sun = ground.sun(u, v); goal = null; walk(0); }, to(u, v, limit = 30) { goal = [u, v]; stuck = 0; let t = 0; while (goal && t < limit) { walk(1 / 60); t += 1 / 60; } return [+p.u.toFixed(2), +p.v.toFixed(2), +p.y.toFixed(2), Math.hypot(p.u - u, p.v - v) < .3]; }, draw };
}
const start = kept => begin(kept).catch(error => { console.error(error); find('said').textContent = 'The mountain didn\'t load. Please reload the page.'; find('bar').remove(); });
// A new version of the page goes on where they stood.
const hot = window.claude?.hot; if (hot?.ready) hot.ready(start); else start(hot?.data);
