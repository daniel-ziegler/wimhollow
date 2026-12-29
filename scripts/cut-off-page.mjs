// Runs in the page of the game, for scripts/cut-off.mjs. Finds effects that are still visible where the shape they are drawn on ends, which looks like the edge of an invisible box.
// It draws each thing by itself twice: as it is, and as nothing but the area it covers. Where that area ends, the first one has to be gone.
// It takes whatever the game shows at that moment, so a new effect needs nothing here.

/** Counts as visible: this much light, or this much of what is behind hidden. */
const LIGHT = 0.03, COVER = 0.07;
/** So many points along the edges are needed. A few are only the last soft points of something round. */
const POINTS = 10; // twice as many in a picture of heat
/** Shapes with more of their outline visible than this are meant to end there, like a leaf made of triangles. */
const SOLID = 0.55;
/** In a picture of heat only its sum shows, from about here on: one body of fire (one-flame.ts), and the puffs of the others. */
const BURNS = 0.95, GLOWS = 0.12;
/** How much finer than the page it is looked at, so that the soft edge of something small isn't taken for a cut. */
const FINE = 2;

/** Shapes that are at most this thick are left out, in points of the finer picture. */
const THIN = 8;

export function cutOffPage() {
  const found = new Map(), seen = new Set(), covers = new WeakMap(), pictures = new Map(), wrapped = new WeakSet();
  let all = null;
  const short = text => { let h = 5381; for (let i = 0; i < text.length; i++) h = (h * 33 ^ text.charCodeAt(i)) >>> 0; return h.toString(36); };
  const drawn = o => (o.isMesh || o.isSprite || o.isPoints || o.isLine) && !Array.isArray(o.material) && o.material?.visible;
  /** Only what is see-through somewhere can be cut off. */
  const soft = m => !(m.isMeshBasicMaterial && !m.map && !m.alphaMap && !/discard|smoothstep/.test(String(m.onBeforeCompile))) && (m.transparent || m.alphaTest > 0 || m.alphaMap || m.blending !== 1 || (m.isShaderMaterial && /\bdiscard\b/.test(m.fragmentShader)));
  const nameOf = o => { const m = o.material, names = []; for (let p = o; p; p = p.parent) if (p.name) names.unshift(p.name); return `${[...names, m.name].filter(Boolean).join('/')}${m.isShaderMaterial ? `shader ${short(m.fragmentShader + m.vertexShader)}` : `${m.type}${m.map ? ' with a picture' : ''} on ${o.geometry?.getAttribute?.('position')?.count ?? 0} corners`}`; };
  /** Bodies without a hole, like a stone or an enemy, end where they end. Only sheets can be cut off. */
  const bodies = new WeakMap(), body = g => {
    if (!g?.getAttribute('position')) return false; if (bodies.has(g)) return bodies.get(g);
    const at = g.getAttribute('position'), index = g.index, count = index ? index.count : at.count; let is = count >= 12 && count < 90000;
    if (is) {
      const ids = new Map(), id = n => { const i = index ? index.getX(n) : n, key = `${at.getX(i).toFixed(4)},${at.getY(i).toFixed(4)},${at.getZ(i).toFixed(4)}`; if (!ids.has(key)) ids.set(key, ids.size); return ids.get(key); }, sides = new Map();
      for (let n = 0; n + 2 < count; n += 3) { const t = [id(n), id(n + 1), id(n + 2)]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = a < b ? `${a}-${b}` : `${b}-${a}`; sides.set(key, (sides.get(key) ?? 0) + 1); } }
      let open = 0; for (const n of sides.values()) if (n % 2) open++; is = open < sides.size * 0.04;
    }
    bodies.set(g, is); return is;
  };
  /** The same shape with a paint that shows all of it. */
  const coverOf = m => {
    let c = covers.get(m); if (c) return c;
    if (m.isShaderMaterial) {
      c = new all.ShaderMaterial({ glslVersion: m.glslVersion, vertexShader: m.vertexShader, fragmentShader: m.glslVersion ? 'precision highp float; out vec4 whole; void main() { whole = vec4(1.); }' : 'void main() { gl_FragColor = vec4(1.); }', defines: m.defines, side: m.side });
      c.uniforms = m.uniforms; if (m.isRawShaderMaterial) c.isRawShaderMaterial = true;
    } else {
      c = m.clone(); c.alphaTest = 0; c.opacity = 1; c.map = m.map;
      const own = m.onBeforeCompile;
      c.onBeforeCompile = function (s, r) { own?.call(m, s, r); s.fragmentShader = `${s.fragmentShader.replace(/\bdiscard\b/g, '').replace(/void\s+main\s*\(\s*\)/, 'void painted()')}\nvoid main() { painted(); gl_FragColor = vec4(1.); }`; };
      c.customProgramCacheKey = () => `whole ${m.customProgramCacheKey()}`;
    }
    c.blending = 0; c.transparent = false; c.depthTest = c.depthWrite = false;
    covers.set(m, c); return c;
  };
  /** Draws one thing by itself and reads the picture. */
  const read = (scene, camera, o, w, h, others, part = [0, 0, w, h]) => {
    const { renderer } = all, was = renderer.getRenderTarget(); let to = pictures.get(`${w}x${h}`);
    if (!to) pictures.set(`${w}x${h}`, to = new all.WebGLRenderTarget(w, h, { depthBuffer: false }));
    to.scissorTest = true; to.scissor.set(...part); // read by setRenderTarget
    for (const [each] of others) each.layers.mask = 0;
    if (o) o.layers.mask = 0xffffffff | 0; else for (const [each, mask] of others) each.layers.mask = mask;
    const back = scene.background, color = renderer.getClearColor({ copy(c) { this.c = c.getHex(); return this; } }), alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.autoUpdate, clears = renderer.autoClear;
    scene.background = null; renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; renderer.setRenderTarget(to); renderer.setClearColor(0, 0); renderer.clear();
    const px = new Uint8Array(part[2] * part[3] * 4);
    try { all.render.call(renderer, scene, camera); renderer.readRenderTargetPixels(to, ...part, px); } finally {
      scene.background = back; renderer.setRenderTarget(was); renderer.setClearColor(color.c, alpha); renderer.shadowMap.autoUpdate = shadows; renderer.autoClear = clears;
      for (const [each, mask] of others) each.layers.mask = mask;
    }
    return px;
  };
  /** Where it is in the picture, with a little room: left, bottom, width, height. Found in a small picture, which is quick. */
  const partOf = (scene, camera, o, w, h, others) => {
    const by = 4, sw = Math.ceil(w / by), sh = Math.ceil(h / by), px = read(scene, camera, o, sw, sh, others); let l = sw, r = -1, b = sh, t = 0;
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) if (px[(j * sw + i) * 4]) { if (i < l) l = i; if (i > r) r = i; if (j < b) b = j; t = j; }
    if (r < 0) return null; const x = Math.max(0, (l - 2) * by), y = Math.max(0, (b - 2) * by); return [x, y, Math.min(w, (r + 3) * by) - x, Math.min(h, (t + 3) * by) - y];
  };
  /** Whether the game would leave it out of the picture although part of it still shows. */
  const vanishes = (o, camera, px, W, H, [left, low, w, h]) => {
    if (!o.frustumCulled || o.isSprite) return 0;
    if (o.boundingSphere === null) o.computeBoundingSphere?.(); if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const s = (o.boundingSphere ?? o.geometry.boundingSphere).clone().applyMatrix4(o.matrixWorld), at = s.center.clone().project(camera), x = (at.x * 0.5 + 0.5) * W - left, y = (at.y * 0.5 + 0.5) * H - low, r = s.radius * H / (camera.top - camera.bottom) * camera.zoom + 3;
    let far = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4; if (px[k] + px[k + 1] + px[k + 2] + px[k + 3] > 24) { const d = Math.hypot(i - x, j - y) - r; if (d > far) far = d; } }
    return far;
  };
  const jpeg = (px, whole, w, h, edge) => {
    let l = w, r = 0, b = h, t = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (whole[(j * w + i) * 4]) { l = Math.min(l, i); r = Math.max(r, i); b = Math.min(b, j); t = Math.max(t, j); }
    l = Math.max(0, l - 8); b = Math.max(0, b - 8); r = Math.min(w - 1, r + 8); t = Math.min(h - 1, t + 8);
    const c = document.createElement('canvas'); c.width = r - l + 1; c.height = t - b + 1; const g = c.getContext('2d'), d = g.createImageData(c.width, c.height);
    for (let j = b; j <= t; j++) for (let i = l; i <= r; i++) { const k = (j * w + i) * 4, n = ((t - j) * c.width + i - l) * 4, base = whole[k] ? 70 : 35; for (let z = 0; z < 3; z++) d.data[n + z] = Math.min(255, base * (1 - px[k + 3] / 255) + 255 * (px[k + z] / 255) ** 0.45); d.data[n + 3] = 255; }
    for (const k of edge) { const i = k % w, j = k / w | 0, n = ((t - j) * c.width + i - l) * 4; d.data[n] = 255; d.data[n + 1] = 0; d.data[n + 2] = 255; }
    g.putImageData(d, 0, 0);
    const small = document.createElement('canvas'), by = Math.min(4, 420 / Math.max(c.width, c.height)); small.width = Math.max(8, c.width * by); small.height = Math.max(8, c.height * by); const s = small.getContext('2d'); s.imageSmoothingEnabled = false; s.drawImage(c, 0, 0, small.width, small.height);
    return small.toDataURL('image/jpeg', 0.85);
  };
  /** Whether the fire shows here and nothing goes on with it right outside of this shape. */
  const ends = (sum, k, whole, w, hot) => sum[k] >= hot && [k - 4, k + 4, k - w * 4, k + w * 4].some(n => !whole[n] && sum[n] < hot);
  /** Whether the shape is thick enough here for an edge that anybody sees. Drops, flakes and thin streaks of a few points are not. */
  const wide = (whole, k, by) => { let n = 1; for (let i = 1; n <= THIN && whole[k + by * i]; i++) n++; for (let i = 1; n <= THIN && whole[k - by * i]; i++) n++; return n > THIN; };
  /** Leaves out where a sheet folds over: its front and its back both end there, and it goes on behind itself. Where it is cut off, only one of them does. */
  const unfolded = (scene, camera, o, W, H, others, part, edge) => {
    const m = o.material, paint = coverOf(m), { side } = paint; if (side !== 2 || !o.isMesh) return edge;
    let sides; try { o.material = paint; sides = [0, 1].map(s => { paint.side = s; return read(scene, camera, o, W, H, others, part); }); } finally { paint.side = side; o.material = m; }
    const w = part[2], near = (px, n) => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (px[(n + j * w + i) * 4]) return true; return false; };
    return edge.filter(n => !sides.every(px => near(px, n)));
  };
  const look = (scene, camera, W, H, heat) => {
    const things = [], others = [], often = new Map();
    scene.traverse(o => { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) others.push([o, o.layers.mask]); });
    scene.traverseVisible(o => { if (drawn(o) && o.layers.mask && soft(o.material) && !(o.isMesh && body(o.geometry))) things.push(o); });
    for (const o of things) {
      const m = o.material, name = `${heat ? 'heat of ' : ''}${nameOf(o)}`; seen.add(name); often.set(name, (often.get(name) ?? 0) + 1); if (often.get(name) > 3) continue;
      if ((found.get(name)?.times ?? 0) > 12 || !(o.geometry?.instanceCount !== 0) || o.count === 0) continue;
      const paint = coverOf(m), { depthTest, depthWrite } = m;
      let real, whole, part;
      try {
        o.material = paint; part = partOf(scene, camera, o, W, H, others); if (!part) continue; o.material = m;
        m.depthTest = m.depthWrite = false; real = read(scene, camera, o, W, H, others, part); m.depthTest = depthTest; m.depthWrite = depthWrite;
        if (!real.some(v => v > 7)) continue;
        o.material = paint; whole = read(scene, camera, o, W, H, others, part);
      } finally { m.depthTest = depthTest; m.depthWrite = depthWrite; o.material = m; }
      let edge = []; const [, , w, h] = part, all1 = heat ? read(scene, camera, null, W, H, others, part) : null, hot = heat && /exp\(6/.test(m.fragmentShader) ? BURNS : GLOWS; let around = 0, worst = 0;
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
        const n = j * w + i, k = n * 4; if (!whole[k] || (whole[k - 4] && whole[k + 4] && whole[k - w * 4] && whole[k + w * 4])) continue;
        if (!wide(whole, k, 4) || !wide(whole, k, w * 4)) continue;
        around++; const a = real[k + 3] / 255, light = Math.max(real[k], real[k + 1], real[k + 2]) / 255, much = heat ? (light > 0.05 && ends(all1, k, whole, w, hot * 255 * 1.25) ? Math.max(1, light / hot) : 0) : Math.max(light / LIGHT, a / COVER);
        if (much >= 1) { edge.push(n); worst = Math.max(worst, much); }
      }
      if (edge.length >= POINTS) edge = unfolded(scene, camera, o, W, H, others, part, edge);
      const was = found.get(name) ?? { name, times: 0, points: 0, share: 0, worst: 0, gone: 0, picture: '', solid: 0, says: m.isShaderMaterial ? m.fragmentShader.slice(m.fragmentShader.indexOf('void main')).slice(0, 220) : '' }, share = edge.length / Math.max(1, around);
      const gone = heat ? 0 : vanishes(o, camera, real, W, H, part);
      if (gone > was.gone) was.gone = gone;
      if (edge.length >= (heat ? POINTS * 2 : POINTS)) { was.times++; if (share > SOLID) was.solid++; if (edge.length * worst > was.points * was.worst) { was.points = edge.length; was.share = share; was.worst = worst; was.at = window.cutOff.at; was.picture = jpeg(real, whole, w, h, edge); } }
      if (was.times || was.gone > 4) found.set(name, was);
    }
  };
  window.cutOff = { at: '', now: false, took: 0, found: () => [...found.values()], seen: () => [...seen] };
  window.drawnFor = given => {
    all = { ...given, render: all?.render }; const { renderer, scene, camera } = given;
    if (!wrapped.has(renderer)) { wrapped.add(renderer); all.render = renderer.render; window.cutOff.others = new Map(); renderer.render = function (s, c) { const to = this.getRenderTarget(); if (to && s !== scene) window.cutOff.others.set(s, [c, to.width, to.height]); return all.render.call(this, s, c); }; }
    if (!window.cutOff.now) return;
    window.cutOff.now = false; const { clientWidth: w, clientHeight: h } = renderer.domElement;
    look(scene, camera, w * FINE, h * FINE, false);
    const others = [...window.cutOff.others]; window.cutOff.others.clear();
    for (const [s, [c, wide, tall]] of others) if (s.children.length && c === camera) look(s, c, wide * FINE, tall * FINE, true);
  };
}
